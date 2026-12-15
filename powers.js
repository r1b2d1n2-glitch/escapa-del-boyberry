(() => {
  'use strict';
  // Los nombres son etiquetas de dispositivos de fantasía arcade; ninguna
  // habilidad representa síntomas, prevención o tratamiento reales.
  const definitions = Object.freeze({
    turbo: Object.freeze({ name:'GONORREA TURBO', short:'TURBO', icon:'bolt', color:'#ffb347', duration:6, weight:1.0 }),
    magnet: Object.freeze({ name:'SÍFILIS MAGNÉTICA', short:'IMÁN', icon:'magnet', color:'#f876b5', duration:10, weight:1.25 }),
    bounce: Object.freeze({ name:'CLAMIDIA REBOTE', short:'REBOTE', icon:'bounce', color:'#b6f34b', duration:8, weight:1.05 }),
    double: Object.freeze({ name:'HERPES X2', short:'X2', icon:'double', color:'#ba94ff', duration:10, weight:1.1 }),
    shield: Object.freeze({ name:'VPH ESCUDO', short:'ESCUDO', icon:'shield', color:'#68e5ef', duration:12, weight:1.2 }),
    jetpack: Object.freeze({ name:'TRICOMONIASIS JETPACK', short:'JETPACK', icon:'jetpack', color:'#65b5ff', duration:7, weight:.85 })
  });
  const config = Object.freeze({
    definitions, speedBonus:.25, turboResponse:5.5, jumpHeightMultiplier:1.4,
    magnetRadius:7.7, magnetForward:10, magnetTravel:.34,
    firstDistance:65, spawnSecondsMin:7.5, spawnSecondsMax:11.5,
    flightHeight:3.13, flightResponse:5.2, landingDuration:.78,
    landingGrace:.32, flightCoinSpacing:2.8, maxFlightCoins:64,
    maxParticles:48, nearExpiry:2
  });
  const ids = Object.freeze(Object.keys(definitions));
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const smooth=(a,b,g,dt)=>b+(a-b)*Math.exp(-g*dt);

  function create({onStart=()=>{},onEnd=()=>{},onBlock=()=>{}}={}) {
    const remaining=Object.fromEntries(ids.map(id=>[id,0]));
    let turboBlend=0, clock=0;
    const has=id=>remaining[id]>0;
    function end(id,reason='expired') {
      if(!has(id))return;
      remaining[id]=0;
      onEnd(id,reason);
    }
    function activate(id) {
      if(!definitions[id])return false;
      if(id==='turbo')end('jetpack','replaced');
      if(id==='jetpack')end('turbo','replaced');
      const refreshed=has(id);
      remaining[id]=definitions[id].duration;
      onStart(id,refreshed);
      return true;
    }
    function step(dt) {
      if(!Number.isFinite(dt) || dt<=0)return;
      clock+=dt;
      for(const id of ids){
        if(!has(id))continue;
        // Guardamos un epsilon solamente en la comparación, nunca añadimos tiempo.
        if(remaining[id]<=dt+1e-8)end(id);
        else remaining[id]-=dt;
      }
      turboBlend=smooth(turboBlend,has('turbo')?1:0,config.turboResponse,dt);
      if(turboBlend<.0001)turboBlend=0;
    }
    function modifiers() {
      const flying=has('jetpack');
      return {
        speed:1+(flying?0:turboBlend*config.speedBonus),
        jump:!flying && has('bounce')?Math.sqrt(config.jumpHeightMultiplier):1,
        score:has('double')?2:1, flying, magnet:has('magnet'),
        protected:has('turbo')||flying, turboBlend
      };
    }
    function block(kind) {
      // Prioridad: turbo no gasta el escudo. El vuelo solo evade obstáculos;
      // un proyectil realmente intersectado aún necesita turbo o escudo.
      if(has('turbo') || kind==='obstacle' && has('jetpack')){
        onBlock(kind,has('turbo')?'turbo':'jetpack');
        return true;
      }
      if(has('shield')){
        end('shield','impact');
        onBlock(kind,'shield');
        return true;
      }
      return false;
    }
    function reset() {
      // El reinicio no ejecuta aterrizajes ni sonidos de finalización.
      for(const id of ids)remaining[id]=0;
      turboBlend=clock=0;
    }
    function snapshot() {
      return {active:ids.filter(has).map(id=>({id,remaining:remaining[id],duration:definitions[id].duration})),
        remaining:{...remaining},...modifiers(),clock};
    }
    return {activate,end,step,has,block,modifiers,reset,snapshot};
  }

  function createSpawner(seed,randomFor,spacing=1) {
    const random=randomFor((seed^0x51f1a9bd)>>>0);
    let next=config.firstDistance, index=0;
    const total=ids.reduce((sum,id)=>sum+definitions[id].weight,0);
    return {
      reserve(row,speed){
        if(row.distance<next)return null;
        let selection=random()*total, id=ids[ids.length-1];
        for(const candidate of ids){selection-=definitions[candidate].weight;if(selection<=0){id=candidate;break;}}
        next=row.distance+Math.max(14,speed)*spacing*(config.spawnSecondsMin+random()*(config.spawnSecondsMax-config.spawnSecondsMin));
        return {id,lane:row.safe,distance:row.distance+1.15,index:index++};
      },
      get next(){return next;}
    };
  }

  function icon(id) {
    const paths={
      bolt:'<path d="M14 2 5 13h6l-1 9 9-12h-6z"/>',
      magnet:'<path d="M5 4v9a7 7 0 0 0 14 0V4h-5v9a2 2 0 0 1-4 0V4z"/><path class="cut" d="M5 8h5m4 0h5"/>',
      bounce:'<path d="m4 15 8-7 8 7M7 20h10M12 8V3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
      double:'<path d="m3 8 6 8m0-8-6 8M14 8c0-5 8-5 7 0 0 3-7 4-7 8h7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
      shield:'<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6z"/><path class="cut" d="m8 11 3 3 5-6"/>',
      jetpack:'<path d="M5 5h5v11H5zM14 5h5v11h-5zM10 8h4v5h-4z"/><path d="m5 18 2.5 5 2.5-5m4 0 2.5 5 2.5-5"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[definitions[id]?.icon || 'bolt']+'</svg>';
  }
  function makeHUD(container,notice) {
    const cards=new Map();
    let noticeLeft=0;
    if(container){
      container.innerHTML='';
      for(const id of ids){
        const definition=definitions[id], card=document.createElement('div');
        card.className='power-card';card.hidden=true;
        card.style.setProperty('--power-color',definition.color);
        card.innerHTML='<span class="power-icon">'+icon(id)+'</span><span class="power-copy"><b>'+definition.name+'</b><small></small></span><strong class="power-time"></strong><i class="power-meter"></i>';
        container.append(card);
        cards.set(id,{card,label:card.querySelector('small'),time:card.querySelector('.power-time'),meter:card.querySelector('i')});
      }
    }
    return {
      announce(id,refreshed){
        if(!notice)return;
        notice.textContent=definitions[id].name+(refreshed?' · RENOVADO':' · ACTIVADO');
        notice.style.setProperty('--power-color',definitions[id].color);
        notice.hidden=false;noticeLeft=1.8;
      },
      step(dt){noticeLeft=Math.max(0,noticeLeft-dt);if(notice && noticeLeft===0)notice.hidden=true;},
      render(snapshot,visible){
        for(const id of ids){
          const item=cards.get(id);if(!item)continue;
          const left=snapshot.remaining[id];
          item.card.hidden=!visible || left<=0;
          if(left<=0)continue;
          const displayed=Math.ceil(left*10)/10;
          item.time.textContent=displayed.toFixed(1)+' s';
          item.card.classList.toggle('power-ending',left<=config.nearExpiry);
          item.meter.style.transform='scaleX('+left/definitions[id].duration+')';
          item.label.textContent=id==='bounce'&&snapshot.flying?'En espera durante el vuelo':left<=config.nearExpiry?'TERMINANDO':id==='shield'?'Absorbe 1 impacto':'ACTIVO';
        }
        if(!visible && notice)notice.hidden=true;
      },
      reset(){noticeLeft=0;if(notice)notice.hidden=true;for(const {card} of cards.values())card.hidden=true;}
    };
  }

  // Un único conjunto de geometrías/materiales, coleccionables reciclados y
  // partículas acotadas. Ni los materiales ni el rig se crean por fotograma.
  function makeVisuals(T,scene,runner) {
    const root=new T.Group();root.name='Arcade laboratorio';scene.add(root);
    const fx=new T.Group();root.add(fx);
    const shapes={box:new T.BoxGeometry(1,1,1),orb:new T.IcosahedronGeometry(1,0),
      tube:new T.CylinderGeometry(1,1,1,10),cone:new T.ConeGeometry(1,1,8),
      ring:new T.TorusGeometry(1,.13,5,16),sphere:new T.SphereGeometry(1,12,8)};
    const materials={steel:new T.MeshStandardMaterial({color:0xe8f1f0,roughness:.36,metalness:.55}),
      dark:new T.MeshStandardMaterial({color:0x263645,roughness:.7}),
      glass:new T.MeshStandardMaterial({color:0xd9fff7,transparent:true,opacity:.22,roughness:.3,depthWrite:false})};
    for(const id of ids)materials[id]=new T.MeshStandardMaterial({color:definitions[id].color,emissive:definitions[id].color,emissiveIntensity:.42,roughness:.4});
    function part(parent,shape,material,x,y,z,a,b,c){
      const mesh=new T.Mesh(shapes[shape],materials[material]);mesh.position.set(x,y,z);mesh.scale.set(a,b,c);parent.add(mesh);return mesh;
    }
    const pools=Object.fromEntries(ids.map(id=>[id,[]])), all=[];
    function construct(id){
      const group=new T.Group();group.name=definitions[id].name;
      const core=new T.Group();group.add(core);
      part(core,'tube','steel',0,-.34,0,.29,.12,.29);
      const microbe=part(core,'orb',id,0,0,0,.27,.27,.27);
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5;
        const spine=part(core,'box',id,Math.sin(a)*.33,Math.cos(a)*.33,0,.11,.21,.11);spine.rotation.z=-a;
      }
      const halo=part(group,'ring',id,0,0,0,.57,.57,.57);halo.rotation.x=Math.PI*.5;
      if(id==='turbo'){
        part(core,'tube','glass',0,0,0,.44,.74,.44);
        for(const x of [-.35,.35]){part(core,'cone','steel',x,.26,0,.18,.37,.18);part(core,'cone',id,x,-.5,0,.17,.4,.17).rotation.z=Math.PI;}
      }else if(id==='magnet'){
        for(const x of [-.34,.34]){part(core,'box',id,x,.1,0,.18,.7,.25);part(core,'box','steel',x,.43,0,.19,.19,.26);}
        part(core,'box',id,0,-.24,0,.8,.2,.26);
      }else if(id==='bounce'){
        for(let i=0;i<4;i++){const coil=part(core,'ring',i%2?'steel':id,0,-.25+i*.16,0,.38,.38,.38);coil.rotation.x=Math.PI/2;}
        part(core,'box','steel',0,.38,0,.87,.13,.55);
      }else if(id==='double'){
        const crystal=part(core,'orb',id,0,.12,0,.45,.64,.33);crystal.rotation.z=.55;
        for(const x of [-.23,.23])part(core,'box','steel',x,.1,.31,.12,.47,.09);
      }else if(id==='shield'){
        part(core,'sphere','glass',0,.02,0,.54,.60,.44);
        const ring=part(core,'ring',id,0,0,.11,.45,.52,.45);ring.rotation.z=.3;
        part(core,'box','steel',0,.05,.38,.11,.40,.09);
      }else{
        for(const x of [-.32,.32]){part(core,'tube',id,x,0,0,.18,.73,.18);part(core,'cone','steel',x,.45,0,.20,.25,.20);part(core,'cone',id,x,-.55,0,.14,.4,.14).rotation.x=Math.PI;}
        part(core,'box','steel',0,.08,0,.4,.28,.2);
      }
      group.userData={id,core,microbe,halo};root.add(group);all.push(group);return group;
    }
    function take(id){const group=pools[id].pop()||construct(id);group.visible=true;group.userData.pooled=false;group.scale.setScalar(1);return group;}
    function release(id,group){if(!group || group.userData.pooled)return;group.visible=false;group.userData.pooled=true;pools[id].push(group);}
    const aura=new T.Group();runner.root.add(aura);
    const bubbleMat=new T.MeshBasicMaterial({color:definitions.shield.color,transparent:true,opacity:.13,wireframe:true,depthWrite:false});
    const bubble=new T.Mesh(shapes.sphere,bubbleMat);bubble.position.y=1.03;bubble.scale.set(.79,1.18,.70);aura.add(bubble);
    const magnetRing=part(aura,'ring','magnet',0,.25,0,.94,.94,.94);magnetRing.rotation.x=Math.PI/2;
    const jumpRing=part(aura,'ring','bounce',0,.06,0,.53,.53,.53);jumpRing.rotation.x=Math.PI/2;
    const pack=new T.Group();pack.position.set(0,1.42,.48);
    (runner.rig?.body || runner.root).add(pack);
    for(const x of [-.25,.25]){
      part(pack,'tube','steel',x,0,0,.12,.6,.13);
      part(pack,'tube','jetpack',x,.1,0,.128,.16,.135);
      const flame=part(pack,'cone','jetpack',x,-.48,0,.105,.39,.105);flame.rotation.x=Math.PI;
    }
    const particles=[];let poolCursor=0,trailClock=0;
    function particle(id,x,y,z,vx,vy,vz,lifetime=.5){
      let p=particles.find(item=>item.left<=0);
      if(!p && particles.length<config.maxParticles){const node=new T.Mesh(shapes.orb,materials[id]);fx.add(node);p={node,left:0};particles.push(p);}
      if(!p){p=particles[poolCursor++%particles.length];}
      p.node.material=materials[id];p.node.position.set(x,y,z);p.node.visible=true;
      Object.assign(p,{vx,vy,vz,left:lifetime,max:lifetime});
    }
    function burst(id,x,y,z,reduced=false){
      for(let i=0;i<(reduced?3:12);i++){
        const angle=i*2.399963;
        particle(id,x,y,z,Math.sin(angle)*2.1,Math.cos(angle)*1.6+1,Math.cos(angle*.7)*1.7,.45);
      }
    }
    function step(dt,state,snapshot){
      for(const model of all){
        if(!model.visible)continue;
        const time=snapshot.clock;
        model.userData.core.rotation.y=time*1.1;
        model.userData.core.position.y=Math.sin(time*2.7+model.position.z)*.07;
        model.userData.halo.rotation.z=time*.8;
      }
      bubble.visible=snapshot.remaining.shield>0;
      bubble.rotation.y=snapshot.clock*.7;
      magnetRing.visible=snapshot.remaining.magnet>0;
      magnetRing.rotation.z=snapshot.clock*2;
      jumpRing.visible=snapshot.remaining.bounce>0&&!snapshot.flying;
      pack.visible=snapshot.flying||state.powerLanding>0;
      if(pack.visible)pack.scale.y=.98+Math.sin(snapshot.clock*18)*.025;
      trailClock+=dt;
      if(trailClock>=.05){
        trailClock=0;
        if(snapshot.remaining.turbo>0&&!state.reducedFlashes){
          for(const x of [-.26,.26])particle('turbo',state.x+x,state.y+.6,.3,0,.2,6,.42);
        }
        if(snapshot.flying&&!state.reducedFlashes)particle('jetpack',state.x,state.y+.4,.3,0,-1.8,2,.3);
      }
      for(const p of particles){
        p.left-=dt;p.node.visible=p.left>0;if(!p.node.visible)continue;
        p.node.position.x+=p.vx*dt;p.node.position.y+=p.vy*dt;p.node.position.z+=p.vz*dt;
        p.node.scale.setScalar(.095*Math.max(0,p.left/p.max));
      }
    }
    function reset(){
      for(const model of all)release(model.userData.id,model);
      for(const p of particles){p.left=0;p.node.visible=false;}
      bubble.visible=magnetRing.visible=jumpRing.visible=pack.visible=false;
      trailClock=0;
    }
    function dispose(){reset();root.removeFromParent();aura.removeFromParent();pack.removeFromParent();for(const geometry of Object.values(shapes))geometry.dispose();for(const material of Object.values(materials))material.dispose();bubbleMat.dispose();}
    reset();
    return {take,release,burst,step,reset,dispose,stats:()=>({collectibles:all.length,particles:particles.length})};
  }
  window.boyberryPowers={config,definitions,ids,create,createSpawner,icon,makeHUD};
  window.makeBoyberryPowerVisuals=makeVisuals;
})();
