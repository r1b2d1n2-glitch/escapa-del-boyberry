(() => {
  const config = Object.freeze({
    firstDistance:82, intervalStart:148, intervalEnd:96,
    shotSpeed:23, warning:.7, approach:.30, nozzleLead:4.7,
    innerNozzleX:3.42, lowHeight:.49, highHeight:1.41, shotRadius:.19,
    duration:3.5, entrance:.12, fade:.5, immunity:1,
    coverage:.8, opacity:.94, reducedOpacity:.52
  });
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const eligible=new Set(['bar','lounge','arcade','neon','storage','bathroom','ambient','dance']);
  const zones=window.boyberryRoute;
  const runnerRules=window.boyberryRules.rules;

  // Segmento en el espacio relativo al jugador contra una caja ampliada por el radio.
  function crossesPlayer(x0,y0,z0,x1,y1,z1,height,radius) {
    let start=0, end=1;
    const axes=[
      [x0,x1,-.29-radius,.29+radius],
      [y0,y1,-radius,height+radius],
      [z0,z1,-.24-radius,.24+radius]
    ];
    for(const [from,to,min,max] of axes){
      const delta=to-from;
      if(Math.abs(delta)<1e-8){
        if(from<min || from>max)return false;
      }else{
        const t0=(min-from)/delta, t1=(max-from)/delta;
        start=Math.max(start,Math.min(t0,t1));
        end=Math.min(end,Math.max(t0,t1));
        if(start>end)return false;
      }
    }
    return true;
  }

  function makePlanner(){
    let next=config.firstDistance, attackIndex=0;
    return function plan(row,route){
      const room=route.zoneAt(Math.floor((row.distance+config.nozzleLead)/zones.span));
      if(row.distance<next||!eligible.has(room))return null;
      const index=attackIndex++;
      const lane=row.safe===1?(index%2?2:0):1;
      const side=lane===1?(row.safe===0?1:-1):lane===0?-1:1;
      const high=index%2===1;
      const difficulty=clamp((window.boyberryRules.speedAt(row.distance)-runnerRules.initialSpeed)/
        (runnerRules.maxSpeed-runnerRules.initialSpeed),0,1);
      next=row.distance+mix(config.intervalStart,config.intervalEnd,difficulty);
      return {lane,side,high};
    };
  }
  window.makeBoyberryMilkPlanner=makePlanner;

  window.makeBoyberryMilk = function ({view,lens,warning,sound,blockHit=()=>false,onHit=()=>{}}) {
    const nozzles=[];
    const shots=[];
    let plan=makePlanner(), notice=null;
    function setWarning(attack){
      if(notice===attack)return;
      notice=attack;
      warning.hidden=!attack;
      if(attack){
        const lane=['IZQUIERDA','CENTRO','DERECHA'][attack.lane];
        warning.textContent=lane+' · '+(attack.high ? 'AGÁCHATE O CAMBIA DE CARRIL' : 'SALTA O CAMBIA DE CARRIL');
      }
    }

    function reserve(row,route,currentDistance){
      if(nozzles.length>=3)return false;
      const planned=plan(row,route);
      if(!planned)return false;
      const {lane,side,high}=planned;
      const model=view.takeProp('milk-nozzle');
      const x=config.innerNozzleX*side;
      const height=high ? config.highHeight : config.lowHeight;
      const distance=row.distance+config.nozzleLead;
      const marker=lane===1 ? .57 : .49;
      model.position.set(x,0,currentDistance-distance);
      model.userData.aim(view.LANES[lane]-x,height,config.nozzleLead,marker,0);
      nozzles.push({lane,side,high,height,model,x,distance,row:row.distance,marker,clock:0,phase:'ready'});
      return true;
    }

    function fire(n,state){
      const target=view.LANES[n.lane];
      const aim=Math.atan2(target-n.x,config.nozzleLead);
      const x=n.x+.47*Math.sin(aim);
      const origin=n.distance-.47*Math.cos(aim);
      const travel=Math.max(.12,(origin-state.distance)/(config.shotSpeed+state.speed));
      const model=view.takeProp('milk-shot');
      model.position.set(x,n.height,state.distance-origin);
      model.rotation.set(0,Math.atan2(target-x,config.shotSpeed*travel),0);
      shots.push({model,x,origin,target,side:n.side,height:n.height,travel,age:0});
      sound('milk-fire');
    }

    function step(dt,state,previousX,previousY,previousDistance){
      lens.advance(dt);
      let activeWarning=null;
      for(let i=nozzles.length-1;i>=0;i--){
        const n=nozzles[i];
        const z=state.distance-n.distance;
        if(z>13){
          view.releaseProp('milk-nozzle',n.model);
          nozzles.splice(i,1);
          continue;
        }
        n.model.position.set(n.x,0,z);
        if(n.phase==='ready' && n.row-state.distance<=state.speed*(config.warning+config.approach)){
          n.phase='charging';
          sound('milk-charge');
        }
        if(n.phase==='charging'){
          n.clock+=dt;
          if(n.clock>=config.warning){
            n.phase='spent';
            fire(n,state);
          }else activeWarning=n;
        }
        const charge=n.phase==='charging' ? n.clock/config.warning : 0;
        n.model.userData.aim(view.LANES[n.lane]-n.x,n.height,config.nozzleLead,n.marker,charge);
      }
      setWarning(activeWarning);

      for(let i=shots.length-1;i>=0;i--){
        const shot=shots[i];
        const previousAge=shot.age;
        shot.age+=dt;
        const oldX=mix(shot.x,shot.target,Math.min(1,previousAge/shot.travel));
        const x=mix(shot.x,shot.target,Math.min(1,shot.age/shot.travel));
        const oldZ=previousDistance-shot.origin+config.shotSpeed*previousAge;
        const z=state.distance-shot.origin+config.shotSpeed*shot.age;
        const height=state.slide>0 ? .78 : 1.94;
        const hit=crossesPlayer(oldX-previousX,shot.height-previousY,oldZ,
          x-state.x,shot.height-state.y,z,height,config.shotRadius);
        if(hit || z>11 || shot.age>1.5){
          if(hit) impact(shot.side);
          view.releaseProp('milk-shot',shot.model);
          shots.splice(i,1);
        }else{
          shot.model.position.set(x,shot.height,z);
          shot.model.userData.flow(shot.age);
        }
      }
    }

    function impact(side){
      // Se resuelve antes de pintar: un escudo consumido no deja ni un frame
      // de salpicadura. Turbo conserva el escudo cuando ambos están activos.
      if(blockHit('projectile'))return true;
      onHit();
      sound('milk-splat');
      lens.hit(side);
      return false;
    }
    function reset(){
      for(const nozzle of nozzles)view.releaseProp('milk-nozzle',nozzle.model);
      for(const shot of shots)view.releaseProp('milk-shot',shot.model);
      nozzles.length=shots.length=0;
      plan=makePlanner();
      setWarning(null);
      lens.reset();
    }
    return {reserve,step,reset,impact,
      injectShot(state,lane=state.lane,high=false){
        fire({lane,x:-config.innerNozzleX,distance:state.distance+config.nozzleLead,
          height:high?config.highHeight:config.lowHeight,side:-1},state);
      },
      snapshot:()=>({shots:shots.length,nozzles:nozzles.length})
    };
  };

  window.makeBoyberryMilkLens = function (canvas) {
    const ctx=canvas.getContext('2d');
    const anchors=[
      [-.015,.09,.282,.289],[.29,.015,.254,.251],[.59,.015,.245,.224],[.92,.107,.301,.285],
      [.009,.42,.245,.263],[.963,.482,.239,.253],[.067,.809,.289,.292],[.37,.992,.309,.249],
      [.709,.972,.317,.257],[.99,.786,.265,.293],[.265,.514,.179,.205],[.723,.565,.174,.196]
    ];
    let age=config.duration, protectedFor=0, splashes=[], droplets=[], holes=[], rivulets=[];
    let direction=1, reduced=false, paintedAge=-1;
    const random=(lo,hi)=>mix(lo,hi,Math.random());
    const growth=age=>1-Math.pow(1-clamp(age/config.entrance,0,1),3);
    const footprint=1.045*Math.sqrt(config.coverage/.8);

    function scatter(side,initial){
      direction=side;
      paintedAge=-1;
      if(initial){
        splashes=anchors.map(([x,y,a,b])=>({
          x:x+random(-.025,.025),y:y+random(-.027,.027),a:a*footprint,b:b*footprint,
          ridges:Array.from({length:13},()=>random(.74,1.12))
        }));
        holes=Array.from({length:12},()=>({x:random(.08,.92),y:random(.12,.9),a:random(.014,.036),b:random(.016,.043)}));
        rivulets=[.13,.24,.34,.62,.75,.91].map((x,i)=>({
          x:x+random(-.027,.027),y:i%2 ? random(.20,.29) : random(.39,.57),
          width:random(.008,.015),length:random(.10,.19)
        }));
      }
      droplets=Array.from({length:25},(_,i)=>({
        x:clamp(random(.025,.975)+(i<8 ? side*.13 : 0),.02,.98),
        y:random(.13,.96),radius:random(.005,.022),drift:random(.026,.12),
        stretch:i%3===0 ? random(.21,1) : 0,born:age
      }));
    }

    function hit(side){
      if(age<config.duration){
        scatter(side,false);
        return;
      }
      if(protectedFor>0)return;
      age=0;
      scatter(side,true);
      canvas.hidden=false;
    }

    function advance(dt){
      if(age<config.duration){
        age+=dt;
        if(age+1e-7>=config.duration){
          const spill=Math.max(0,age-config.duration);
          age=config.duration;
          protectedFor=Math.max(0,config.immunity-spill);
          canvas.hidden=true;
        }
      }else protectedFor=Math.max(0,protectedFor-dt);
    }

    function shape(splash,w,h,expansion){
      const {x,y,a,b,ridges}=splash;
      const pinch=mix(.15,1,expansion);
      const cx=mix(direction<0?.03:.97,x,.24+.76*expansion)*w;
      const cy=mix(.52,y,.35+.65*expansion)*h;
      const points=ridges.map((scale,i)=>{
        const angle=i*Math.PI*2/ridges.length;
        return [cx+Math.cos(angle)*a*w*scale*pinch,cy+Math.sin(angle)*b*h*scale*pinch];
      });
      const last=points.at(-1),first=points[0];
      ctx.beginPath();
      ctx.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
      for(let i=0;i<points.length;i++){
        const point=points[i],next=points[(i+1)%points.length];
        ctx.quadraticCurveTo(point[0],point[1],(point[0]+next[0])/2,(point[1]+next[1])/2);
      }
      ctx.closePath();
      ctx.fill();
    }

    function paint(){
      if(canvas.hidden || !ctx)return;
      const scale=Math.min(1,800/Math.max(canvas.clientWidth,canvas.clientHeight,1));
      const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));
      if(canvas.width===w && canvas.height===h && paintedAge===age)return;
      paintedAge=age;
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      ctx.globalCompositeOperation='source-over';
      ctx.clearRect(0,0,w,h);
      const limit=Math.min(w,h);
      const progress=growth(age);
      const color=ctx.createLinearGradient(0,0,w*.16,h);
      color.addColorStop(0,'#ffffff');
      color.addColorStop(.63,'#fffcf4');
      color.addColorStop(1,'#e6f4f3');
      ctx.fillStyle=color;
      for(const splash of splashes)shape(splash,w,h,progress);
      ctx.strokeStyle=color;
      ctx.lineCap='round';
      for(const run of rivulets){
        const x=run.x*w, y=run.y*h;
        const length=run.length*h*clamp(age/2.5,0,1)*progress;
        ctx.lineWidth=run.width*limit*progress;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.bezierCurveTo(x,y+length*.28,x+direction*length*.12,y+length*.70,x+direction*length*.10,y+length);
        ctx.stroke();
      }

      for(const drop of droplets){
        const time=clamp((age-drop.born)/config.duration,0,1),py=(drop.y+time*drop.drift)*h;
        const radius=drop.radius*limit*progress;
        ctx.beginPath();
        ctx.ellipse(drop.x*w,py,radius,radius*(1+drop.stretch*time*6),0,0,Math.PI*2);
        ctx.fill();
      }

      ctx.globalCompositeOperation='destination-out';
      ctx.fillStyle='rgba(0,0,0,.92)';
      for(const hole of holes){
        ctx.beginPath();
        ctx.ellipse(hole.x*w,hole.y*h,hole.a*w*progress,hole.b*h*progress,.26,0,Math.PI*2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(w*.5,h*.53);
      ctx.scale(w,h);
      const center=ctx.createRadialGradient(0,0,.036,0,0,.29);
      center.addColorStop(0,'rgba(0,0,0,.82)');
      center.addColorStop(.48,'rgba(0,0,0,.62)');
      center.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=center;
      ctx.fillRect(-.3,-.3,.6,.6);
      ctx.restore();
      ctx.globalCompositeOperation='source-over';
      canvas.style.opacity=String((reduced ? config.reducedOpacity : config.opacity)*
        clamp((config.duration-age)/config.fade,0,1));
    }

    return {
      hit,advance,paint,
      snapshot:()=>({age,protectedFor,visible:!canvas.hidden}),
      setReduced(value){reduced=value;paintedAge=-1;},
      reset(){
        age=config.duration;
        protectedFor=0;
        paintedAge=-1;
        splashes=[];
        droplets=[];
        holes=[];
        rivulets=[];
        canvas.hidden=true;
        canvas.style.opacity='0';
      }
    };
  };

  window.boyberryMilkConfig=config;
})();
