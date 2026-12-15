(() => {
  'use strict';
  const caches=new WeakMap();
  const tau=Math.PI*2;
  function resources(T){
    if(caches.has(T))return caches.get(T);
    const cache={
      geometry:{box:new T.BoxGeometry(1,1,1),round:new T.IcosahedronGeometry(1,1),
        tube:new T.CylinderGeometry(.94,1,1,10),cone:new T.ConeGeometry(1,1,8),
        ring:new T.TorusGeometry(1,.09,6,16),disc:new T.CylinderGeometry(1,1,1,12),
        wedge:new T.CylinderGeometry(.55,1,1,4)},materials:new Map()
    };
    caches.set(T,cache);
    return cache;
  }
  function fabric(T,palette){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const c=canvas.getContext('2d');
    c.fillStyle=palette.main;c.fillRect(0,0,64,64);
    c.strokeStyle=c.fillStyle=palette.trim;c.lineWidth=2;c.globalAlpha=.35;
    for(let y=0;y<64;y+=16)for(let x=0;x<64;x+=16){
      c.beginPath();
      switch(palette.pattern){
        case 'stripe':c.fillRect(x,y+3,16,3);break;
        case 'check':if((x+y)%32===0)c.fillRect(x,y,16,16);break;
        case 'blocks':c.fillRect(x+3,y+3,5,11);break;
        case 'dots':c.arc(x+8,y+8,3,0,tau);c.fill();break;
        case 'diamonds':c.moveTo(x+8,y+2);c.lineTo(x+14,y+8);c.lineTo(x+8,y+14);c.lineTo(x+2,y+8);c.closePath();c.stroke();break;
        case 'orbit':c.ellipse(x+8,y+8,7,3,-.6,0,tau);c.stroke();break;
        case 'circuit':c.moveTo(x,y+12);c.lineTo(x+5,y+12);c.lineTo(x+10,y+4);c.lineTo(x+16,y+4);c.stroke();break;
        default:c.moveTo(x,y+12);c.lineTo(x+8,y+4);c.lineTo(x+16,y+12);c.stroke();
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  function acquire(T,cache,palette){
    const key=JSON.stringify(palette);
    let result=cache.materials.get(key);
    if(!result){
      const standard=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.72,flatShading:true,...options});
      const texture=fabric(T,palette);
      const mats={
        main:standard(palette.main,{metalness:palette.metal?.37:.02}),
        cloth:standard('#ffffff',{map:texture}),secondary:standard(palette.secondary),
        trim:standard(palette.trim,{emissive:palette.trim,emissiveIntensity:palette.glow,metalness:.25,roughness:.45}),
        dark:standard(palette.dark),white:standard('#eef1eb'),metal:standard('#a3b6c0',{metalness:.7,roughness:.33}),
        lens:standard('#234c68',{metalness:.56,roughness:.22}),
        skin:standard('#c88969')
      };
      result={key,mats,texture,count:0};cache.materials.set(key,result);
    }
    result.count++;
    return result;
  }
  function release(cache,resource){
    if(--resource.count>0)return;
    for(const material of Object.values(resource.mats))material.dispose();
    resource.texture.dispose();cache.materials.delete(resource.key);
  }
  // Every item is parented to one of the ORIGINAL animation pivots. There are
  // no world-space followers, duplicated skeletons, hitboxes or per-frame scans.
  window.dressBoyberryRunner=function(T,rig,skin){
    if(!skin?.recipe||skin.target!=='orslok')throw new Error('Receta de Orslok inválida');
    const cache=resources(T),resource=acquire(T,cache,skin.recipe.materials);
    const m=resource.mats,g=cache.geometry,groups=[],pulses=[];
    const layer=(parent,name)=>{const a=new T.Group();a.name='orslok:'+name;a.userData.skinId=skin.id;a.userData.anchor=name;parent.add(a);groups.push(a);return a;};
    const body=layer(rig.body,'body'),head=layer(rig.head,'head');
    const limbs=rig.joints.map((j,i)=>({side:j.side,
      shoulder:layer(j.shoulder,(i?'right':'left')+'.shoulder'),
      elbow:layer(j.elbow,(i?'right':'left')+'.elbow'),
      hip:layer(j.hip,(i?'right':'left')+'.hip'),
      knee:layer(j.knee,(i?'right':'left')+'.knee'),
      foot:layer(j.foot,(i?'right':'left')+'.foot')}));
    function piece(parent,shape,material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
      const mesh=new T.Mesh(g[shape],m[material]);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.rotation.set(rx,ry,rz);
      mesh.name='garment:'+shape;mesh.userData.cosmetic=true;parent.add(mesh);return mesh;
    }
    const box=(parent,material,...args)=>piece(parent,'box',material,...args);
    const round=(parent,material,...args)=>piece(parent,'round',material,...args);
    const tube=(parent,material,...args)=>piece(parent,'tube',material,...args);
    const ring=(parent,material,x,y,z,sx,sz,sy=.3)=>piece(parent,'ring',material,x,y,z,sx,sz,sy,Math.PI/2);
    const cone=(parent,material,...args)=>piece(parent,'cone',material,...args);
    const strip=(parent,material,x,y,z,sx,sy,sz,angle=0)=>box(parent,material,x,y,z,sx,sy,sz,0,0,angle);
    const {top,pants,head:hat,signature,shoe,shoeFinish}=skin.recipe.garments;
    tube(body,'secondary',0,1.10,0,.235,.17,.155);
    const chest=(kind='tube',width=.245,height=.61,depth=.17,material='cloth')=>piece(body,kind,material,0,1.455,0,width,height,depth);
    const seam=()=>box(body,'trim',0,1.465,-.174,.018,.55,.018);
    function sleeves(length=.27,material='main',width=.10){
      for(const limb of limbs){
        tube(limb.shoulder,material,0,-length*.5,0,width,length,.105);
        if(length>.29)tube(limb.elbow,material,0,-.116,0,.079,.245,.079);
      }
    }
    function lapels(){
      for(const side of [-1,1])box(body,'trim',side*.083,1.606,-.177,.075,.27,.03,0,0,-side*.25);
    }
    function coatTails(material='main',length=.32){
      for(const limb of limbs)box(limb.hip,material,limb.side*.018,-length*.37,.075,.258,length,.18,0,0,-limb.side*.07);
    }
    function shoulderArmor(material='metal',size=.15){
      for(const limb of limbs)round(limb.shoulder,material,limb.side*.028,-.016,0,size,.13,.16);
    }
    function buttons(material='trim',count=4){
      for(let i=0;i<count;i++)round(body,material,0,1.28+i*.1,-.185,.018,.018,.014);
    }
    switch(top){
      case 'hoodie':chest('tube',.264,.64,.19);sleeves(.36);round(body,'main',0,1.742,.135,.17,.17,.145);box(body,'main',0,1.30,-.192,.29,.12,.038);break;
      case 'varsity':chest('tube',.255,.62,.18);sleeves(.36,'white',.11);seam();buttons();ring(body,'trim',0,1.17,0,.25,.18,.12);break;
      case 'oversize':chest('tube',.285,.68,.197);sleeves(.25,'cloth',.13);break;
      case 'utility':chest('tube',.251,.59,.18);sleeves(.22);for(const s of [-1,1])box(body,'secondary',s*.136,1.49,-.185,.16,.22,.055);seam();break;
      case 'bomber':chest('round',.30,.345,.20);body.children.at(-1).position.y=1.44;sleeves(.36,'secondary',.115);seam();break;
      case 'singlet':chest('tube',.223,.58,.161);for(const s of [-1,1])box(body,'trim',s*.16,1.71,-.09,.046,.16,.10);break;
      case 'jersey':chest('tube',.254,.59,.174);sleeves(.20);box(body,'trim',0,1.48,-.177,.07,.22,.012);break;
      case 'basket':chest('tube',.26,.68,.18);box(body,'white',0,1.45,-.185,.14,.18,.018);break;
      case 'polo':chest();sleeves(.19);lapels();box(body,'trim',0,1.67,-.175,.025,.13,.02);break;
      case 'racing':chest('tube',.244,.61,.173);sleeves(.36);for(const s of [-1,1])box(body,'white',s*.15,1.46,-.162,.063,.59,.029);break;
      case 'tracksuit':chest('tube',.267,.64,.18);sleeves(.36,'secondary',.11);for(const s of [-1,1])box(body,'trim',s*.13,1.56,-.174,.055,.34,.025,0,0,s*.6);break;
      case 'denim':chest('tube',.27,.63,.184);sleeves(.36);lapels();seam();for(const s of [-1,1])box(body,'secondary',s*.14,1.59,-.18,.13,.12,.026);break;
      case 'arcade':chest('box',.49,.62,.33);sleeves(.22);box(body,'dark',0,1.52,-.177,.30,.23,.04);for(const s of [-1,0,1])box(body,'trim',s*.082,1.52,-.204,.048,.12,.02);break;
      case 'pixel':chest('box',.52,.62,.36);sleeves(.22);for(const s of [-1,1])box(body,'trim',s*.20,1.70,-.06,.12,.13,.33);break;
      case 'disco':chest('tube',.235,.60,.16);sleeves(.36,'cloth',.102);lapels();for(const limb of limbs)tube(limb.elbow,'trim',0,-.22,0,.095,.12,.095);break;
      case 'cyber-coat':chest('tube',.258,.64,.19);sleeves(.36);coatTails('main',.38);box(body,'dark',0,1.68,.04,.45,.16,.29);seam();break;
      case 'cyborg':chest('box',.45,.60,.32,'metal');sleeves(.36,'metal');shoulderArmor();for(let i=0;i<3;i++)box(body,'trim',0,1.34+i*.12,-.18,.30,.035,.04);break;
      case 'space':chest('round',.30,.34,.235,'white');sleeves(.36,'white',.12);ring(body,'metal',0,1.78,0,.19,.17,.4);box(body,'secondary',0,1.47,-.22,.25,.19,.05);break;
      case 'flight':chest('tube',.251,.61,.18);sleeves(.36);box(body,'dark',0,1.43,-.19,.31,.25,.055);seam();break;
      case 'neon-armor':chest('box',.48,.61,.34,'main');sleeves(.36,'dark');shoulderArmor('main');for(const s of [-1,1])box(body,'trim',s*.14,1.48,-.19,.035,.44,.03,0,0,-s*.2);break;
      case 'ninja':chest('tube',.24,.60,.17);sleeves(.36);box(body,'trim',0,1.24,0,.49,.10,.35);strip(body,'dark',.035,1.52,-.184,.08,.51,.025,.44);break;
      case 'samurai':chest('tube',.26,.62,.19,'dark');sleeves(.24,'main');shoulderArmor('main',.17);for(let i=0;i<4;i++)box(body,'main',0,1.26+i*.12,-.18,.47,.085,.09);coatTails('main',.25);break;
      case 'pirate':chest('tube',.25,.62,.18,'white');sleeves(.36,'white');for(const s of [-1,1])box(body,'main',s*.17,1.47,-.13,.14,.63,.23);lapels();coatTails('main',.24);break;
      case 'wizard':chest('tube',.27,.64,.20);sleeves(.36,'cloth',.12);coatTails('cloth',.52);lapels();break;
      case 'knight':chest('round',.286,.33,.20,'metal');sleeves(.36,'dark');shoulderArmor('metal',.165);box(body,'main',0,1.37,-.215,.31,.32,.028);break;
      case 'labcoat':chest('tube',.268,.64,.19,'white');sleeves(.36,'white');coatTails('white',.36);lapels();buttons('dark');for(const s of [-1,1])box(body,'white',s*.145,1.35,-.195,.12,.15,.035);break;
      case 'overalls':chest('tube',.25,.60,.18,'secondary');sleeves(.20,'dark');box(body,'main',0,1.42,-.19,.30,.37,.045);for(const s of [-1,1])strip(body,'main',s*.14,1.65,-.15,.065,.30,.06,-s*.1);break;
      case 'chef':chest('tube',.27,.64,.19,'white');sleeves(.36,'white');box(body,'cloth',0,1.22,-.19,.37,.42,.045);for(const s of [-1,1])for(let i=0;i<3;i++)round(body,'dark',s*.07,1.46+i*.1,-.199,.015,.015,.011);break;
      case 'firefighter':chest('tube',.28,.65,.20);sleeves(.36,'main',.12);for(const y of [1.27,1.58])ring(body,'trim',0,y,0,.28,.20,.2);seam();break;
      case 'delivery':chest('tube',.25,.61,.18);sleeves(.20);for(const s of [-1,1])strip(body,'trim',s*.16,1.50,-.13,.045,.58,.10,-s*.12);break;
      case 'dinosaur':chest('round',.33,.40,.25,'main');sleeves(.36,'main',.12);round(body,'trim',0,1.44,-.22,.23,.31,.06);break;
      case 'robot':chest('box',.61,.64,.45,'main');sleeves(.36,'metal',.115);shoulderArmor('secondary');box(body,'dark',0,1.46,-.235,.36,.25,.03);for(let i=0;i<3;i++)round(body,'trim',-.10+i*.1,1.46,-.26,.028,.028,.014);break;
      case 'banana':chest('round',.34,.57,.27,'main');sleeves(.20,'main');for(const s of [-1,1])box(body,'trim',s*.25,1.65,.03,.17,.45,.18,0,0,-s*.35);break;
      case 'pumpkin':chest('round',.43,.39,.33,'main');sleeves(.20,'main');for(const s of [-1,1])cone(body,'dark',s*.13,1.53,-.30,.075,.09,.04,0,0,Math.PI);box(body,'dark',0,1.34,-.32,.22,.06,.025);break;
      case 'snowman':chest('round',.38,.42,.28,'main');sleeves(.36,'main',.13);for(let i=0;i<3;i++)round(body,'dark',0,1.22+i*.18,-.265,.032,.032,.03);break;
      default:chest();sleeves(.22);
    }
    // Leg panels are separate at hip and knee so the original walk/jump/slide
    // articulation never drags a rigid full leg through a bent knee.
    for(const limb of limbs){
      const short=pants==='shorts'||pants==='long-shorts';
      const baggy=['baggy','cargo','costume','space','fire'].includes(pants);
      const armored=pants==='armor'||pants==='robot';
      const width=baggy?.162:armored?.15:.145;
      const thighLength=short?(pants==='long-shorts'?.38:.29):.51;
      const mat=pants==='space'?'white':armored?'metal':'secondary';
      piece(limb.hip,pants==='pixel'||pants==='robot'?'box':'tube',mat,0,-thighLength/2,0,
        pants==='pixel'||pants==='robot'?width*2:width,thighLength,pants==='pixel'||pants==='robot'?.29:.145);
      if(!short){
        if(pants==='flare')cone(limb.knee,mat,0,-.25,0,.175,.48,.16,0,0,Math.PI);
        else piece(limb.knee,pants==='pixel'||pants==='robot'?'box':'tube',mat,0,-.224,0,
          pants==='pixel'||pants==='robot'?.26:baggy?.14:.127,.48,pants==='pixel'||pants==='robot'?.27:.126);
      }else tube(limb.knee,'white',0,-.32,0,.106,.23,.107);
      if(pants==='cargo')box(limb.hip,'main',limb.side*.146,-.23,.015,.075,.19,.18);
      if(pants==='track'||pants==='fire')box(limb.hip,'trim',limb.side*.151,-.23,0,.02,.43,.09);
      if(pants==='wrap')for(let i=0;i<3;i++)tube(limb.knee,'trim',0,-.12-i*.105,0,.13,.04,.129);
      if(armored)round(limb.knee,'main',0,-.02,-.10,.14,.14,.08);
      const chunky=['boot','armor','space','robot','claw','platform','pixel'].includes(shoe);
      box(limb.foot,'dark',0,-.093,-.064,chunky?.24:.21,shoe==='platform'?.10:.05,chunky?.35:.32);
      piece(limb.foot,shoe==='pixel'||shoe==='robot'?'box':'round','main',0,-.045,-.07,
        shoe==='pixel'||shoe==='robot'?.23:chunky?.14:.12,.085,shoe==='pixel'||shoe==='robot'?.32:.17);
      if(['boot','armor','space','high'].includes(shoe))tube(limb.foot,'main',0,.045,0,.12,.19,.12);
      if(shoe==='claw')for(let i=0;i<3;i++)cone(limb.foot,'white',(i-1)*.067,-.05,-.24,.035,.10,.035,Math.PI/2);
      if(shoe==='cleat')for(const s of [-1,1])box(limb.foot,'trim',s*.065,-.127,-.12,.025,.035,.03);
      switch(shoeFinish){
        case 'flat':box(limb.foot,'trim',0,-.048,-.20,.17,.032,.025);break;
        case 'ankle':tube(limb.foot,'trim',0,.065,0,.124,.05,.123);break;
        case 'toe':box(limb.foot,'metal',0,-.035,-.19,.19,.05,.08);break;
        case 'heel':box(limb.foot,'trim',0,.012,.06,.19,.11,.08);break;
        case 'lace':for(let i=0;i<3;i++)box(limb.foot,'trim',0,.024,-.06-i*.04,.12,.012,.016);break;
        case 'plate':box(limb.foot,'metal',0,.045,-.07,.15,.045,.11);break;
        case 'wing':box(limb.foot,'trim',limb.side*.13,.01,-.02,.08,.05,.14);break;
        case 'double':for(const y of [-.08,-.035])box(limb.foot,'trim',0,y,-.10,.24,.018,.25);break;
        case 'spike':cone(limb.foot,'trim',0,.095,-.08,.04,.12,.04);break;
        case 'halo':ring(limb.foot,'trim',0,.035,0,.14,.13,.18);break;
      }
    }
    const cap=(reverse=false)=>{round(head,'main',0,.36,.004,.165,.085,.146);box(head,'trim',0,.323,reverse?.15:-.14,.24,.027,.17);};
    const goggles=(y=.265)=>{for(const s of [-1,1]){box(head,'trim',s*.068,y,-.132,.115,.065,.035);box(head,'lens',s*.068,y,-.155,.087,.043,.018);}box(head,'dark',0,y,-.139,.04,.025,.03);};
    const helmet=(material='main')=>{round(head,material,0,.365,.035,.192,.13,.17);for(const s of [-1,1])box(head,material,s*.164,.22,.025,.055,.21,.21);};
    switch(hat){
      case 'cap':cap();break;case 'cap-back':cap(true);break;
      case 'beanie':round(head,'main',0,.365,.012,.172,.12,.16);tube(head,'trim',0,.30,.01,.17,.05,.15);break;
      case 'bucket':tube(head,'main',0,.372,.01,.168,.13,.15);ring(head,'trim',0,.32,.01,.21,.19,.25);break;
      case 'visor':tube(head,'trim',0,.315,0,.167,.04,.15);box(head,'main',0,.321,-.155,.27,.025,.18);break;
      case 'headband':tube(head,'trim',0,.30,0,.164,.042,.15);break;
      case 'race-helmet':helmet();box(head,'trim',0,.075,-.12,.26,.055,.075);break;
      case 'headphones':for(const s of [-1,1])round(head,'trim',s*.18,.21,0,.047,.085,.065);piece(head,'ring','dark',0,.27,0,.19,.18,.35);break;
      case 'pixel-cap':box(head,'main',0,.37,0,.34,.15,.30);box(head,'trim',0,.31,-.17,.29,.04,.18);break;
      case 'afro-band':for(const s of [-1,0,1])round(head,'dark',s*.10,.37,.035,.105,.13,.13);tube(head,'trim',0,.30,0,.171,.035,.155);break;
      case 'cyber-ear':box(head,'metal',-.173,.23,.015,.055,.14,.13);box(head,'trim',-.18,.35,.04,.022,.15,.022);break;
      case 'space-helmet':helmet('white');ring(head,'metal',0,-.025,.02,.22,.20,.5);break;
      case 'drone-goggles':goggles(.31);box(head,'metal',.17,.35,.02,.033,.15,.04);break;
      case 'neon-helmet':helmet('dark');for(const s of [-1,1])box(head,'trim',s*.17,.26,-.04,.025,.13,.055);break;
      case 'ninja-band':tube(head,'trim',0,.29,0,.165,.05,.145);for(const s of [-1,1])box(head,'trim',s*.07,.23,.16,.055,.21,.025,0,0,-s*.3);break;
      case 'kabuto':helmet('main');for(const s of [-1,1])cone(head,'trim',s*.15,.46,-.08,.045,.22,.04,0,0,-s*.5);break;
      case 'tricorn':round(head,'main',0,.37,.015,.19,.11,.17);for(const s of [-1,1])box(head,'trim',s*.13,.34,.01,.22,.045,.30,0,0,s*.34);break;
      case 'wizard-hat':ring(head,'trim',0,.33,.01,.25,.22,.25);cone(head,'cloth',0,.55,.025,.17,.43,.15,0,0,-.11);break;
      case 'knight-helmet':helmet('metal');box(head,'main',0,.46,.045,.045,.19,.22);break;
      case 'lab-goggles':goggles(.31);break;
      case 'toque':tube(head,'white',0,.373,0,.158,.15,.15);for(const s of [-1,0,1])round(head,'white',s*.08,.49,0,.09,.095,.105);break;
      case 'fire-helmet':helmet('main');ring(head,'trim',0,.315,.04,.23,.23,.25);box(head,'white',0,.37,-.16,.08,.08,.027);break;
      case 'bike-helmet':helmet('main');for(const s of [-1,1])box(head,'dark',s*.07,.458,0,.038,.025,.22);break;
      case 'dino-hood':helmet('main');for(const s of [-1,1]){round(head,'white',s*.15,.43,-.07,.065,.06,.05);round(head,'dark',s*.15,.43,-.115,.025,.025,.02);}break;
      case 'robot-cap':box(head,'main',0,.37,.025,.38,.15,.32);box(head,'metal',.16,.50,.02,.022,.16,.022);round(head,'trim',.16,.59,.02,.045,.045,.045);break;
      case 'banana-tip':cone(head,'main',0,.49,.05,.14,.35,.14,0,0,.12);box(head,'dark',-.018,.67,.05,.075,.06,.07);break;
      case 'pumpkin-stem':round(head,'main',0,.36,.015,.19,.09,.16);box(head,'secondary',0,.47,.03,.065,.16,.07,0,0,-.2);break;
      case 'top-hat':tube(head,'dark',0,.435,.01,.145,.25,.14);ring(head,'dark',0,.32,.01,.23,.20,.25);tube(head,'trim',0,.34,.01,.148,.055,.143);break;
    }
    // Readable set-specific silhouettes, kept when changing its ten editions.
    const pack=(kind='box',material='main',width=.36,height=.43,depth=.20)=>piece(body,kind,material,0,1.48,.22,width,height,depth);
    switch(signature){
      case 'hood':break;
      case 'letter':box(body,'trim',-.12,1.57,-.19,.09,.15,.02);box(body,'trim',-.09,1.51,-.19,.09,.03,.02);break;
      case 'skateboard':box(body,'dark',0,1.48,.23,.21,.68,.055,0,0,.2);for(const y of [1.25,1.69])for(const s of [-1,1])round(body,'trim',s*.105,y,.28,.038,.038,.038);break;
      case 'cargo':for(const s of [-1,1])box(body,'main',s*.15,1.24,-.17,.12,.12,.075);break;
      case 'spray':pack('round','secondary',.23,.27,.16);for(const s of [-1,1]){tube(body,'metal',s*.15,1.27,.32,.045,.17,.045);box(body,'trim',s*.15,1.37,.32,.055,.035,.055);}break;
      case 'race-number':box(body,'white',0,1.45,-.17,.25,.18,.025);box(body,'dark',0,1.45,-.187,.035,.11,.012);break;
      case 'football':for(const limb of limbs)tube(limb.knee,'main',0,-.30,0,.115,.30,.115);break;
      case 'basketball':for(const s of [-1,1])box(body,'trim',s*.22,1.42,-.06,.03,.56,.14);break;
      case 'racket':piece(body,'ring','trim',.07,1.65,.25,.20,.27,.30,0,.1,.2);box(body,'dark',0,1.25,.24,.045,.33,.045,0,0,.2);break;
      case 'race':for(const limb of limbs)box(limb.shoulder,'white',limb.side*.09,-.12,-.04,.04,.20,.12);break;
      case 'boombox':pack('box','dark',.45,.27,.19);for(const s of [-1,1])piece(body,'disc','trim',s*.13,1.48,.33,.082,.022,.082,Math.PI/2);break;
      case 'cassette':box(body,'dark',.20,1.19,-.10,.10,.15,.07);for(const y of [1.16,1.22])round(body,'trim',.20,y,-.14,.02,.02,.012);break;
      case 'arcade':box(body,'dark',0,1.22,-.20,.30,.075,.10);round(body,'trim',-.09,1.27,-.23,.025,.04,.025);for(const s of [0,1])round(body,'white',s*.07,1.26,-.23,.018,.018,.018);break;
      case 'pixel':for(const s of [-1,1])box(body,'secondary',s*.29,1.59,.01,.12,.19,.21);break;
      case 'disco':for(const s of [-1,1])box(body,'trim',s*.12,1.54,-.17,.045,.15,.03,0,0,-s*.3);break;
      case 'cyber':box(body,'dark',0,1.47,.23,.33,.42,.10);for(const s of [-1,1])box(body,'trim',s*.10,1.49,.29,.03,.30,.018);break;
      case 'cyborg':for(const limb of limbs){round(limb.elbow,'metal',0,0,0,.095,.095,.10);box(limb.elbow,'trim',0,-.12,-.08,.045,.15,.025);}break;
      case 'oxygen':for(const s of [-1,1])tube(body,'white',s*.12,1.48,.28,.095,.42,.09);break;
      case 'drone':box(body,'metal',0,1.54,.26,.28,.17,.12);for(const s of [-1,1]){box(body,'dark',s*.22,1.54,.26,.22,.035,.035);piece(body,'ring','trim',s*.31,1.54,.26,.105,.105,.25,Math.PI/2);}break;
      case 'neon':for(const limb of limbs)box(limb.knee,'trim',0,-.22,-.13,.04,.31,.025);break;
      case 'ninja':for(const s of [-1,1])box(body,'dark',s*.04,1.47,.23,.045,.72,.045,0,0,s*.35);break;
      case 'samurai':for(const limb of limbs)for(let i=0;i<3;i++)box(limb.hip,'main',limb.side*.05,-.07-i*.09,-.12,.25,.065,.055);break;
      case 'pirate':box(body,'trim',0,1.18,-.17,.13,.08,.045);box(body,'dark',.25,1.30,.03,.06,.35,.06,0,0,-.18);break;
      case 'spellbook':box(body,'trim',.23,1.18,.02,.075,.23,.18,0,0,-.1);box(body,'white',.23,1.18,-.002,.08,.19,.13);break;
      case 'knight':box(body,'main',0,1.49,.24,.35,.46,.07);for(const s of [-1,1])box(body,'trim',s*.07,1.49,.285,.025,.32,.02);break;
      case 'flasks':for(const s of [-1,1]){tube(body,'secondary',s*.14,1.38,-.22,.027,.10,.027);tube(body,'trim',s*.14,1.445,-.22,.015,.04,.015);}break;
      case 'tools':for(const s of [-1,1]){box(body,'metal',s*.24,1.15,.03,.035,.27,.035);box(body,'dark',s*.24,1.30,.03,.10,.06,.05);}break;
      case 'chef':box(body,'dark',.19,1.25,-.21,.06,.17,.03);break;
      case 'tank':pack('box','dark',.25,.40,.15);tube(body,'trim',0,1.48,.31,.12,.44,.11);break;
      case 'delivery':pack('box','main',.50,.48,.33);box(body,'white',0,1.48,.393,.25,.18,.02);box(body,'trim',0,1.72,.24,.52,.035,.35);break;
      case 'dinosaur':cone(body,'main',0,1.03,.37,.15,.61,.14,-1.1);for(let i=0;i<4;i++)cone(body,'trim',0,1.28+i*.16,.28,.045,.12,.07,Math.PI/2);break;
      case 'robot':pack('box','dark',.36,.40,.13);for(const s of [-1,1])tube(body,'metal',s*.14,1.51,.34,.04,.30,.04);break;
      case 'banana':box(body,'dark',0,1.12,-.26,.10,.08,.03);break;
      case 'pumpkin':for(const s of [-1,1])box(body,'trim',s*.28,1.41,-.22,.035,.42,.04,0,0,s*.12);break;
      case 'snowman':ring(body,'secondary',0,1.77,0,.20,.17,.4);box(body,'secondary',.10,1.59,-.21,.10,.33,.04);break;
    }
    // Two independently modelled accessory changes for EVERY edition, in
    // addition to its footwear, palette and fabric. No metadata-only variants.
    for(const module of skin.recipe.modules)switch(module){
      case 'wrist-bands':for(const limb of limbs)tube(limb.elbow,'trim',0,-.19,0,.077,.075,.078);break;
      case 'ankle-straps':for(const limb of limbs)tube(limb.knee,'trim',0,-.37,0,.14,.052,.13);break;
      case 'elbow-pads':for(const limb of limbs)round(limb.elbow,'dark',0,0,.07,.095,.11,.06);break;
      case 'knee-pads':for(const limb of limbs)round(limb.knee,'trim',0,-.016,-.12,.12,.13,.035);break;
      case 'forearm-wraps':for(const limb of limbs)for(let i=0;i<3;i++)tube(limb.elbow,'trim',0,-.07-i*.055,0,.082,.025,.081);break;
      case 'epaulettes':for(const limb of limbs)box(limb.shoulder,'trim',limb.side*.025,.055,0,.15,.035,.19);break;
      case 'gloves':for(const limb of limbs)round(limb.elbow,'secondary',0,-.25,0,.075,.092,.068);break;
      case 'boot-collars':for(const limb of limbs)tube(limb.knee,'trim',0,-.37,0,.151,.12,.14);break;
      case 'twin-pouches':for(const s of [-1,1])box(body,'dark',s*.235,1.17,-.045,.13,.17,.14);break;
      case 'brow-goggles':goggles(.335);break;
      case 'crossbody':strip(body,'trim',0,1.49,-.22,.055,.65,.035,.51);box(body,'secondary',-.17,1.32,-.24,.22,.16,.08);break;
      case 'wrist-display':box(limbs[0].elbow,'metal',-.065,-.12,-.045,.09,.12,.045);box(limbs[0].elbow,'trim',-.065,-.12,-.071,.065,.083,.012);break;
      case 'scarf':ring(body,'trim',0,1.79,0,.175,.15,.4);box(body,'trim',.13,1.62,.22,.10,.31,.035,0,0,-.2);break;
      case 'shoulder-badges':for(const limb of limbs)round(limb.shoulder,'trim',limb.side*.118,-.07,0,.025,.085,.085);break;
      case 'utility-vest':for(const s of [-1,1])box(body,'dark',s*.14,1.48,-.21,.13,.43,.065);box(body,'trim',0,1.40,-.245,.34,.04,.02);break;
      case 'calf-packs':for(const limb of limbs)box(limb.knee,'secondary',limb.side*.13,-.23,.025,.075,.19,.15);break;
      case 'shoulder-plate':round(limbs[0].shoulder,'trim',-.045,.01,0,.19,.15,.19);break;
      case 'shin-guards':for(const limb of limbs)box(limb.knee,'metal',0,-.23,-.145,.16,.32,.055);break;
      case 'collar-crest':for(const s of [-1,1])cone(body,'trim',s*.14,1.80,.05,.055,.21,.07,0,0,-s*.27);break;
      case 'hip-canisters':for(const s of [-1,1]){tube(body,'metal',s*.26,1.23,.08,.065,.23,.065);round(body,'trim',s*.26,1.37,.08,.07,.045,.07);}break;
    }
    if(skin.recipe.animation.accent!=='none'){
      // One small anchored light, no particles or new lights. Local animation
      // never touches shared materials, rig transforms or gameplay state.
      const jewel=round(body,'trim',0,1.60,.31,.045,.065,.035);
      pulses.push({mesh:jewel,scale:jewel.scale.clone()});
    }
    let disposed=false;
    function cleanup(){if(disposed)return;disposed=true;for(const group of groups)group.removeFromParent();release(cache,resource);}
    cleanup.update=phase=>{if(disposed)return;for(const {mesh,scale} of pulses){const s=1+Math.sin(phase*.8)*.10;mesh.scale.copy(scale).multiplyScalar(s);}};
    cleanup.groups=groups;
    cleanup.meshCount=groups.reduce((sum,group)=>sum+group.children.length,0);
    cleanup.recipeId=skin.recipe.id;
    return cleanup;
  };
  window.boyberryRunnerWardrobeStats=T=>{
    const cache=caches.get(T);
    return {sharedGeometries:cache?Object.keys(cache.geometry).length:0,materialRecipes:cache?.materials.size||0,
      liveReferences:cache?[...cache.materials.values()].reduce((sum,r)=>sum+r.count,0):0};
  };
})();
