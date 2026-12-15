(() => {
  const { span, zones } = window.boyberryRoute;
  const rainbow = [0xe94256,0xff8840,0xffd85b,0x52dc86,0x428cff,0xae6aff];

  window.makeBoyberryClub = function ({ T, texture, piece, box, sphere, group, plane, cylinder, cone, posterMaterial, signMaterial }) {
    const standard = (color, roughness=.8, metalness=0) => new T.MeshStandardMaterial({ color, roughness, metalness, flatShading:true });
    const luminous = color => new T.MeshBasicMaterial({ color });
    const dark = standard(0x15181c);
    const metal = standard(0x535b62,.36,.78);
    const leather = standard(0x26171e,.46,.12);
    const cherry = standard(0x733848,.61);
    const oak = standard(0x8e532e,.59);
    const walnut = standard(0x472d25,.57);
    const tile = standard(0x628784,.39,.2);
    const porcelain = standard(0xd0ece4,.36);
    const glass = standard(0x8bc9c2,.24,.52);
    const leaf = standard(0x24432b);
    const frame = standard(0x232821,.44,.29);
    const bottle = [0x258b66,0xe29b49,0x376f9d,0xaf426e].map(color=>standard(color,.27,.25));
    const skins = [0xbb815c,0x7d4a39,0xbd9677].map(color=>standard(color));
    const jackets = [standard(0x28272f),standard(0x814392),standard(0x2b997e)];
    const lights = rainbow.map(luminous);
    const tube = (g,m,x,y,z,a,b,c) => piece(g,cylinder,m,x,y,z,a,b,c);
    const quad = (g,m,x,y,z,w,h) => piece(g,plane,m,x,y,z,w,h,1);
    const { Vector3 } = T;
    const axis = new Vector3(0,1,0);
    function rail(g,m,start,end,radius) {
      const a = new Vector3(...start), b = new Vector3(...end);
      const delta = b.clone().sub(a);
      const middle = a.addScaledVector(delta,.5);
      const mesh = tube(g,m,middle.x,middle.y,middle.z,radius,delta.length(),radius);
      mesh.quaternion.setFromUnitVectors(axis,delta.normalize());
    }

    function plaque(message, color, size=94) {
      const map = texture(768,220,(ctx,w,h)=>{
        ctx.fillStyle = '#100d18';
        ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = '#'+color.toString(16).padStart(6,'0');
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 17;
        ctx.lineWidth = 3;
        ctx.strokeRect(17,17,w-34,h-34);
        ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.font='900 '+size+'px Arial, sans-serif';
        ctx.fillStyle=ctx.strokeStyle;
        ctx.fillText(message,w/2,h/2+5,w-64);
      });
      return new T.MeshBasicMaterial({ map });
    }

    function flag(stripes, progress=false) {
      const map = texture(240,150,(ctx,w,h)=>{
        const css = n => '#'+n.toString(16).padStart(6,'0');
        stripes.forEach((color,index)=>{
          ctx.fillStyle=css(color);
          ctx.fillRect(0,h*index/stripes.length,w,h/stripes.length+1);
        });
        if (progress) {
          [0x161319,0x7d4938,0x82d6ef,0xffa4c6,0xfffaff].forEach((color,i)=>{
            const x=114-i*14;
            ctx.fillStyle=css(color);
            ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(x,h*.5); ctx.lineTo(0,h); ctx.closePath(); ctx.fill();
          });
        }
      });
      return new T.MeshBasicMaterial({map,side:T.DoubleSide});
    }
    const pride = flag(rainbow);
    const progressFlag = flag(rainbow,true);
    const trans = flag([0x76ceec,0xffa8c6,0xffffff,0xffa8c6,0x76ceec]);
    const bi = flag([0xe93686,0xe93686,0xa765bd,0x5761df,0x5761df]);
    const heartMap = texture(128,128,(c)=>{
      c.fillStyle='#ff69a7'; c.shadowColor='#ff3e90'; c.shadowBlur=14;
      c.beginPath(); c.moveTo(64,106);
      c.bezierCurveTo(57,98,19,72,17,50); c.bezierCurveTo(15,26,43,18,64,43);
      c.bezierCurveTo(85,18,113,26,111,50); c.bezierCurveTo(109,72,71,98,64,106);
      c.closePath(); c.fill();
    });
    const heart = new T.MeshBasicMaterial({map:heartMap,transparent:true,depthWrite:false,alphaTest:.02});
    const silhouetteMap = texture(256,210,(c)=>{
      c.fillStyle='#25132b'; c.fillRect(0,0,256,210);
      for(const [x,color,tilt] of [[63,'#e688c0',-.2],[160,'#ae88ec',.16]]) {
        c.save(); c.translate(x,63); c.rotate(tilt); c.fillStyle=color;
        c.beginPath(); c.ellipse(0,0,19,22,0,0,Math.PI*2); c.fill();
        c.beginPath(); c.moveTo(-44,66); c.lineTo(-27,37); c.lineTo(-10,26); c.lineTo(13,26);
        c.lineTo(30,40); c.lineTo(44,76); c.lineTo(25,118); c.lineTo(-27,118); c.closePath(); c.fill();
      }
      c.lineWidth=3; c.strokeStyle='#fa92c9'; c.strokeRect(10,10,236,190);
      c.fillStyle='#ffe0f4'; c.font='900 22px Arial'; c.textAlign='center'; c.fillText('LOS CHICOS DEL CLUB',128,178);
    });
    const silhouettes = new T.MeshBasicMaterial({map:silhouetteMap});
    const glowMap = texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,63);
      g.addColorStop(0,'rgba(255,255,255,.82)'); g.addColorStop(.28,'rgba(255,255,255,.31)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g; c.fillRect(0,0,128,128);
    });
    const shadow = new T.MeshBasicMaterial({map:glowMap,color:0x030507,transparent:true,opacity:.58,depthWrite:false});
    const mosaic = texture(256,128,(c,w,h)=>{
      for(let y=0;y<16;y++) for(let x=0;x<32;x++) {
        const brightness=78+(x*53+y*89+x*y*7)%167;
        c.fillStyle='rgb('+brightness+','+Math.min(255,brightness+9)+','+Math.min(255,brightness+20)+')';
        c.fillRect(x*8,y*8,7.2,7.2);
      }
    });
    const mirrorBall = new T.MeshStandardMaterial({map:mosaic,emissive:0x304364,emissiveIntensity:.74,metalness:.61,roughness:.24,flatShading:true});
    const discoSphere = new T.SphereGeometry(1,16,12);
    const arcadeScreen = plaque('1UP',0x95ffe0,108);
    const arcadeMarquee = plaque('FINAL BOSS',0xff8ad5,87);
    const streetSigns = [plaque('CALLE DE VALVERDE',0xffe6ad,77),plaque('ÚLTIMA RONDA',0x7dff9c,91)];
    const doorSign = plaque('NO PASES DE LARGO',0xf893bd,73);
    const obstacleSign = plaque('AGÁCHATE, GUAPO',0xffda73,83);
    const ribbons = [0xff3965,0xffcb59,0x88fa72].map(luminous);
    const welcome = plaque('BIENVENIDOS, GUAPOS',0xc9ff7b,71);
    const sayings = {
      entry:welcome, bar:plaque('¿LO QUIERES DOBLE?',0xff8eca,79), dance:plaque('MUCHO DRAMA, MUCHO BAILE',0x69ffd3,63),
      neon:plaque('EL MISTERIO DA MORBO',0xff627c,74), stairs:plaque('EL CHISME SUBE CONTIGO',0x91abff,72),
      lounge:plaque('AQUÍ SE GUARDA EL SECRETO',0xffafd9,65), storage:plaque('SOLO STOCK Y SALSEO',0xffd38b,76),
      bathroom:plaque('RETOQUE Y PERREO',0xabffee,88), arcade:plaque('INSERTA DRAMA',0xeb99fa,80), street:streetSigns[0], ambient:plaque('EL DRAMA QUEDA FUERA',0xf0acff,77)
    };

    function onWall(g,m,side,x,y,z,w,h) {
      const art=quad(g,m,side*x,y,z,w,h);
      art.rotation.y=-side*Math.PI/2;
      return art;
    }
    function banner(g,m,x,y,z,w,h) {
      quad(g,m,x,y,z,w,h);
      box(g,metal,x,y+h/2+.033,z,w+.14,.045,.045);
      for(const s of [-1,1]) box(g,metal,x+s*w*.39,y+h/2+.26,z,.027,.47,.027);
    }
    function stool(g,x,z,m=cherry) {
      tube(g,metal,x,.045,z,.28,.09,.28);
      tube(g,metal,x,.34,z,.048,.62,.048);
      tube(g,metal,x,.29,z,.18,.04,.18);
      tube(g,m,x,.685,z,.31,.14,.31);
    }
    function highTable(g,x,z) {
      tube(g,metal,x,.06,z,.38,.12,.38);
      tube(g,metal,x,.58,z,.055,1.08,.055);
      tube(g,oak,x,1.18,z,.54,.105,.54);
      tube(g,glass,x+.15,1.31,z,.075,.16,.075);
    }
    function barrel(g,x,z) {
      tube(g,oak,x,.43,z,.39,.86,.39);
      for(const y of [.13,.68]) tube(g,metal,x,y,z,.407,.085,.407);
      tube(g,walnut,x,.86,z,.37,.025,.37);
    }
    function crate(g,x,y,z) {
      box(g,walnut,x,y,z,.97,.43,.69);
      for(const dz of [-.358,.358]) {
        for(const dy of [-.14,.135]) box(g,oak,x,y+dy,z+dz,1,.081,.035);
      }
      for(const dx of [-.4,.4]) box(g,oak,x+dx,y,z+.356,.095,.43,.04);
    }
    function sofa(g,x,z,side) {
      box(g,dark,x,.315,z,1.14,.54,3.8);
      box(g,leather,x,.62,z,1.25,.25,3.95);
      box(g,cherry,x+side*.51,.93,z,.31,.67,3.95);
      for(const offset of [-1.85,1.85]) box(g,leather,x,.82,z+offset,1.18,.44,.24);
      for(const offset of [-1,0,1]) box(g,metal,x+side*.347,1.04,z+offset,.028,.052,.054);
    }
    function shadowAt(g,x,z,radius) {
      const plane=quad(g,shadow,x,.012,z,radius*2,radius*2);
      plane.rotation.x=-Math.PI/2;
      return plane;
    }
    function privacy(g,side,w,z,theme) {
      const outer=w-.24, inner=w-2.03;
      box(g,dark,side*(inner+outer)/2,1.68,z-1.42,outer-inner,.05+3.26,.15);
      box(g,leather,side*inner,1.48,z,.18,2.95,2.81);
      box(g,metal,side*(inner+.02),1.5,z,.20,3.04,1.67);
      box(g,cherry,side*(inner-.096),1.46,z,.055,2.75,1.46);
      const panelX=side*(inner-.14);
      for (let rib=-2;rib<=2;rib++) box(g,leather,panelX,1.45,z+.26*rib,.02,2.68,.015);
      box(g,metal,panelX-side*.025,1.26,z+.54,.11,.24,.05);
      box(g,theme,panelX,2.88,z,.04,.037,1.61);
      onWall(g,doorSign,side,inner-.15,2.34,z,1.18,.32);
    }

    const layout = {
      entry(g,w,lit) {
        for(const side of [-1,1]){
          box(g,frame,side*(w-1.10),1.85,5.1,.19,3.7,1.95);
          box(g,glass,side*(w-1.20),1.82,5.1,.02,3.48,1.64);
          box(g,lit,side*(w-1.24),3.62,5.1,.05,.058,1.95);
          box(g,metal,side*(w-1.28),1.31,5.54,.09,.32,.052);
        }
        banner(g,progressFlag,-3.85,4.35,-3,1.52,.85);
      },
      bar(g,w,lit) {
        const x=5.24;
        box(g,walnut,x,.54,-.9,1.22,1.09,12.5);
        box(g,oak,x,1.14,-.9,1.46,.17,12.86);
        box(g,lit,x-.64,.31,-.9,.05,.055,12.38);
        rail(g,metal,[x-.75,.25,-7],[x-.75,.25,5.3],.038);
        for(let i=0;i<5;i++) {
          const z=4.2-i*2.35;
          stool(g,4.18,z);
          tube(g,glass,x-.36,1.305,z+.65,.072,.16,.072);
          if(i%2===0) tube(g,bottle[i%4],x+.1,1.39,z-.42,.105,.32,.105);
        }
        for(const y of [1.47,2.12,2.77]) {
          box(g,walnut,w-.49,y,-1,.88,.13,11.3);
          box(g,lit,w-.94,y-.075,-1,.04,.036,10.96);
          for(let i=0;i<18;i++) {
            const z=-6.22+.61*i;
            const height=.22+((i*3+Math.round(y*10))%4)*.06;
            tube(g,bottle[i%4],w-.52,y+.063+height/2,z,.085,height,.085);
            tube(g,bottle[i%4],w-.52,y+.06+height+.07,z,.043,.15,.043);
            tube(g,metal,w-.52,y+.064+height+.158,z,.046,.039,.046);
          }
        }
        for(const z of [-4,3]){
          highTable(g,-5.27,z);
          stool(g,-5.7,z+.84,leather);
          stool(g,-5.04,z-.88,leather);
        }
        for(const z of [-4.3,3.3]) {
          box(g,dark,w-.61,4.61,z,.35,.92,1.62).rotation.z=.22;
          const screen=onWall(g,signMaterial,1,w-.80,4.59,z,1.5,.80);
          screen.rotation.z=-.20;
          box(g,porcelain,4.61,5.10,z,.76,.32,1.36);
          for(let blade=0;blade<5;blade++) box(g,dark,4.21,5.1,z-.48+blade*.24,.021,.10,.018);
        }
        onWall(g,heart,-1,w-.23,3.64,-2.2,1.36,1.36);
      },
      dance(g,w,lit,accent) {
        for(const side of [-1,1]) {
          box(g,dark,side*5.7,.31,-2,2.1,.62,8.0);
          box(g,lit,side*4.65,.45,-2,.052,.083,8.0);
          for(let index=0;index<6;index++) {
            box(g,lights[index],side*(w-.29),2.52-index*.31,2,.08,.07,6.1);
            box(g,lights[index],side*(4.04+index*.17),.025,-3,.084,.044,9.1);
          }
          onWall(g,silhouettes,side,w-.22,3.06,-4.32,2.68,2.18);
          onWall(g,heart,side,w-.21,3.99,4.98,1.33,1.33);
          box(g,accent,side*3.94,3.32,4,.075,.075,2.6);
        }
        banner(g,pride,-4.38,4.05,3,2.0,1.19);
        banner(g,progressFlag,4.38,4.05,-2.9,2.18,1.27);
      },
      neon(g,w,lit,accent) {
        for(const side of [-1,1]) {
          for(const z of [-6,-2,2,6]){
            box(g,leather,side*(w-.31),1.62,z,.34,3.21,3.78);
            box(g,lit,side*(w-.50),2.73,z,.035,.057,3.6);
            box(g,accent,side*(w-.50),.50,z,.035,.045,3.6);
            box(g,metal,side*(w-.52),1.06,z,.09,.09,3.5);
          }
          privacy(g,side,w,2.05,lit);
        }
      },
      stairs(g,w,lit,accent) {
        for(const side of [-1,1]){
          for(let step=0;step<11;step++){
            const h=.19*(step+1), z=3.0-step*.62;
            box(g,dark,side*5.04,h*.5,z,1.60,h,.64);
            box(g,lit,side*5.04,h+.012,z+.29,1.61,.026,.046);
            if(step%2===0) tube(g,metal,side*4.21,h+.37,z,.037,.79,.037);
          }
          rail(g,metal,[side*4.21,.97,3],[side*4.21,2.86,-3.2],.062);
          rail(g,metal,[side*5.88,.97,3],[side*5.88,2.86,-3.2],.062);
          box(g,frame,side*5.04,1.06,-5.3,1.63,2.12,3.7);
          box(g,accent,side*(w-.27),3.68,-2,.045,.06,8);
          for(let i=0;i<9;i++){
            const z=5.8-i*1.35;
            for(let pair=0;pair<2;pair++){
              const blade=sphere(g,leaf,side*(4.52+Math.sin(i)*.59+pair*.36),4.97-Math.abs(Math.sin(i))*.26-pair*.13,z,.57,.11,.29);
              blade.rotation.z=side*(.35+i%3*.15+pair*.48);
            }
          }
        }
      },
      lounge(g,w,lit) {
        for(const side of [-1,1]){
          sofa(g,side*5.38,-4.0,side);
          sofa(g,side*5.38,3.1,side);
          privacy(g,side,w,-.15,lit);
          onWall(g,heart,side,w-.22,3.84,4.25,1.48,1.48);
        }
        banner(g,bi,4.6,4.12,-4.7,1.75,.95);
      },
      storage(g,w,lit) {
        for(const side of [-1,1]){
          for(const z of [-5.8,-1.7,3.4]){
            for(const py of [.12,1.0,1.9]) box(g,metal,side*(w-.73),py,z,1.22,.11,3.58);
            for(const dz of [-1.67,1.67]) box(g,metal,side*(w-1.35),1.02,z+dz,.09,2.10,.09);
            for(const dz of [-1,0,1]) crate(g,side*(w-.78),1.25,z+dz);
            barrel(g,side*(w-1.7),z-.10);
          }
          box(g,lit,side*(w-.24),3.8,-.4,.035,.07,12.2);
        }
      },
      bathroom(g,w,lit,accent) {
        for(const side of [-1,1]){
          for(let row=0;row<8;row++) {
            const z=6.7-row*1.84;
            box(g,tile,side*(w-.22),1.23,z,.09,2.4,1.8);
            box(g,porcelain,side*(w-.27),.23,z,.022,.043,1.81);
          }
          privacy(g,side,w,-4.25,accent);
          box(g,porcelain,side*(w-.55),1.11,2.4,.93,.21,4.8);
          for(const z of [.8,2.4,4]){
            sphere(g,porcelain,side*(w-.64),1.23,z,.34,.12,.37);
            tube(g,metal,side*(w-.27),1.43,z,.041,.32,.042);
            onWall(g,glass,side,w-.28,2.20,z,1.34,1.32);
            box(g,lit,side*(w-.29),2.93,z,.055,.05,1.34);
          }
        }
      },
      arcade(g,w,lit,accent) {
        for(const side of [-1,1]){
          for(let index=0;index<4;index++){
            const z=-5.85+index*3.18;
            const x=side*(w-1.09);
            box(g,dark,x,1.15,z,.88,2.24,1.47);
            box(g,metal,x,2.28,z,.91,.14,1.52);
            box(g,cherry,x-side*.36,.68,z,.40,.96,1.46);
            box(g,lit,x-side*.47,1.91,z,.043,.039,1.34);
            onWall(g,arcadeScreen,side,w-1.56,1.56,z,1.09,.67);
            onWall(g,arcadeMarquee,side,w-1.57,2.13,z,1.36,.31);
            box(g,leather,x-side*.48,1.105,z,.31,.11,1.44);
            for(const dz of [-.25,.25])tube(g,accent,x-side*.57,1.19,z+dz,.052,.092,.052);
            if(index%2===0)stool(g,side*(w-2.37),z,leather);
          }
        }
        banner(g,progressFlag,-4.18,4.14,-3.3,1.85,1.0);
      },
      street(g,w,lit,accent) {
        for(const side of [-1,1]){
          box(g,frame,side*(w-1.5),.075,0,2.96,.15,span);
          box(g,metal,side*(w-2.97),.13,0,.13,.16,span);
          for(const z of [-5.4,1.5,6.45]){
            box(g,walnut,side*(w-.24),2.02,z,.18,4.03,3.8);
            for(let slat=0;slat<10;slat++)box(g,metal,side*(w-.38),.53+slat*.25,z,.065,.028,3.58);
            box(g,dark,side*(w-.40),3.49,z,.12,.43,3.68);
            for(const col of [-.75,.75]){
              box(g,leather,side*(w-.18),5.08,z+col,.035,1.41,.907);
              box(g,accent,side*(w-.207),5.08,z+col,.017,.97,.68);
            }
          }
          for(const z of [-5,4.55]){
            tube(g,metal,side*5.31,2.20,z,.07,4.38,.07);
            box(g,metal,side*5.02,4.34,z,.65,.065,.069);
            box(g,lit,side*4.74,4.23,z,.442,.17,.40);
          }
        }
        onWall(g,streetSigns[1],1,w-.44,3.97,1.5,2.59,.66);
        banner(g,pride,-5.22,3.82,-2,1.64,.87);
      },
      ambient(g,w,lit) {
        for(const side of [-1,1]){
          sofa(g,side*5.42,-3.85,side);
          highTable(g,side*4.65,2.95);
          for(const z of [-5.9,-1.4,3.3])
            onWall(g,silhouettes,side,w-.21,2.94,z,2.5,2.03);
          box(g,lit,side*(w-.19),4.17,-1,.05,.067,11.5);
        }
        banner(g,trans,-4.45,4.14,3.8,1.9,1.03);
      }
    };

    function build(g,id) {
      const zone=zones[id];
      const w=zone.width;
      const wall=standard(zone.wall);
      const ceiling=standard(zone.ceiling);
      const lit=luminous(zone.light);
      const accent=luminous(zone.accent);
      const board=id === 'entry' ? signMaterial : plaque(zone.sign,zone.light);
      const number=(id === 'entry' || id === 'neon') ? 4 : id === 'bar' ? 3 : 2;
      const height=id === 'neon' ? 3.04 : 2.77;
      const poster=posterMaterial.map.image;
      for(const side of [-1,1]){
        // Gálibo para el jetpack (pies a 3,13 m + sombrero máximo 2,60 m).
        const heightWall=id==='street' ? 7.15 : 6.84;
        box(g,wall,side*w,heightWall*.5,0,.35,heightWall,span+.036);
        box(g,frame,side*6.37,2.56,8.88,2.92,5.12,.28);
        box(g,ceiling,side*(w-.47),.31,0,1.1,.60,span);
        if(id!=='street')box(g,accent,side*(w-.98),.17,0,.045,.062,span);
        box(g,lit,side*3.78,.022,0,.047,.03,span);
        box(g,frame,side*4.55,3.34,8.37,.7,6.72,.56);
        box(g,lit,side*4.178,3.42,8.63,.045,6.1,.041);
        for(let index=0;index<number;index++){
          const z=-6.6+index*(number === 4 ? 3.2 : 4.0);
          const posterTop=id === 'bar' && side === 1 ? 4.31 : 3.05;
          const h=id === 'bar' && side === 1 ? 1.53 : height;
          if(id === 'neon') onWall(g,posterMaterial,side,w-.51,3.45,z,h*poster.width/poster.height,h);
          else onWall(g,posterMaterial,side,w-.187,posterTop,z,h*poster.width/poster.height,h);
        }
        onWall(g,sayings[id],side,w-.209,3.95,5.46,3.2,.92);
        for(const z of id==='street' ? [] : [-5,1.85,7.5]) {
          box(g,dark,side*3.62,6.54,z,.46,.23,.42);
          tube(g,lit,side*3.62,6.39,z,.16,.07,.16);
        }
      }
      if(id!=='street'){
        box(g,ceiling,0,6.92,0,w*2+.48,.24,span);
        for(const side of [-1,1])box(g,accent,side*3.76,6.46,-3.4,.058,.043,8.6);
      }
      box(g,frame,0,6.43,8.37,9.7,.44,.56);
      box(g,lit,0,6.414,8.65,8.37,.058,.038);
      box(g,dark,0,6.16,8.49,3.65,.71,.29);
      quad(g,board,0,6.16,8.66,3.52,id==='entry'?.74:.64);
      layout[id](g,w,lit,accent);
    }
    function dancer(g,index=0) {
      const root=group(g);
      const torso=group(root,0,.91,0);
      const jacket=jackets[index%jackets.length];
      const complexion=skins[index%skins.length];
      box(torso,jacket,0,.27,0,.48,.54,.31);
      sphere(torso,complexion,0,.75,-.06,.168,.188,.144);
      sphere(torso,dark,0,.841,-.037,.174,.115,.143);
      box(torso,metal,0,.41,-.165,.115,.028,.021);
      const limbs=[];
      for(const side of [-1,1]){
        const arm=group(torso,side*.284,.445,0);
        tube(arm,jacket,0,-.139,0,.086,.291,.081);
        sphere(arm,complexion,0,-.302,0,.072,.082,.065);
        const leg=group(root,side*.144,.91,0);
        box(leg,dark,0,-.39,0,.184,.77,.193);
        box(leg,porcelain,0,-.81,-.066,.201,.16,.31);
        limbs.push({arm,leg,side});
      }
      return { root, pose(t) {
        torso.rotation.z=.10*Math.sin(t);
        torso.rotation.y=.17*Math.cos(t*.7);
        torso.position.y=.91+.046*Math.abs(Math.sin(t*1.22));
        for(const {arm,leg,side} of limbs){
          arm.rotation.set(Math.sin(t+side)*.78,0,side*(.54+.34*Math.sin(t*1.14)));
          leg.rotation.x=side*.19*Math.sin(t*1.27);
        }
      }};
    }

    const fxLayout = {
      entry: [], bar:[[-5.48,2.4,1]], dance:[[-5.5,-1.5,0],[5.49,1.1,2],[-5.62,4.5,1]],
      neon:[[-4.5,-2,1]], stairs:[], lounge:[[5.08,-1.3,0]], storage:[], bathroom:[], arcade:[[-5.41,-5.4,0],[5.12,2.5,1]], street:[[6.19,-1.7,2]], ambient:[[-5.25,.38,2],[5.32,-3,1]]
    };

    function makeEffects(scene) {
      const pools=Array.from({length:3},(_,index)=>{
        const root=group(scene);
        const ball=piece(root,discoSphere,mirrorBall,0,6.30,-1.8,.44,.44,.44);
        const hanger=box(root,metal,0,6.63,-1.80,.029,.33,.029);
        const glowMaterial=new T.SpriteMaterial({map:glowMap,blending:T.AdditiveBlending,depthWrite:false,opacity:.36});
        const glow=new T.Sprite(glowMaterial);
        glow.position.set(0,6.28,-1.77); glow.scale.set(3.2,2.9,1); root.add(glow);
        const beamMaterial=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.07,depthWrite:false,
          side:T.DoubleSide,blending:T.AdditiveBlending});
        const beams=[-1,1].map(side=>piece(root,cone,beamMaterial,side*2.45,3.09,-2,1.15,3.58,1.15));
        const sparklePositions=new Float32Array(24*3);
        for(let n=0;n<24;n++){
          sparklePositions[n*3]=Math.sin(n*2.23)*(1+n%5)*.81;
          sparklePositions[n*3+1]=.9+((n*13)%41)*.081;
          sparklePositions[n*3+2]=-6+((n*17)%47)*.247;
        }
        const sparksGeometry=new T.BufferGeometry();
        sparksGeometry.setAttribute('position',new T.BufferAttribute(sparklePositions,3));
        const sparksMaterial=new T.PointsMaterial({map:glowMap,transparent:true,depthWrite:false,
          size:.115,opacity:.65,blending:T.AdditiveBlending,color:0xffe6c6});
        const sparks=new T.Points(sparksGeometry,sparksMaterial); root.add(sparks);
        const hazeMaterial=new T.SpriteMaterial({map:glowMap,blending:T.AdditiveBlending,depthWrite:false,opacity:.052});
        const haze=new T.Sprite(hazeMaterial);
        haze.position.set(0,.84,-4.9); haze.scale.set(11,2.35,1); root.add(haze);
        const people=[0,1,2].map(n=>dancer(root,(n+index)%3));
        people.forEach(person=>shadowAt(person.root,0,0,.54));
        return {root,ball,hanger,glow,glowMaterial,beams,beamMaterial,sparks,sparksMaterial,haze,hazeMaterial,people};
      });
      function update(rooms,advance,time,beat,quality,event,reduced) {
        for(let i=0;i<pools.length;i++) {
          const fx=pools[i];
          const id=rooms[i+1];
          fx.root.visible=i<=quality.nearEffects+1;
          if(!fx.root.visible) continue;
          fx.root.position.z=advance-(i+.5)*span;
          const room=zones[id];
          const active=['dance','stairs','ambient','neon'].includes(id);
          fx.ball.visible=active;
          fx.hanger.visible=active;
          fx.glow.visible=active && quality.glow && !reduced && i<=quality.nearEffects;
          fx.ball.rotation.y=time*.43+i;
          const flash=event && i===0 ? .22 : 0;
          fx.glowMaterial.color.setHex(room.accent);
          fx.glowMaterial.opacity=.26+beat*.28+flash;
          fx.beamMaterial.color.setHex(id==='dance' ? rainbow[Math.floor(time*.7)%rainbow.length] : room.light);
          fx.beamMaterial.opacity=.038+beat*.031+flash*.25;
          fx.beams.forEach((beam,side)=>{
            beam.visible=active && quality.beams && !reduced && i<=quality.nearEffects;
            beam.rotation.z=Math.sin(time*1.08+side*2)*(side ? .51 : -.51);
            beam.rotation.x=Math.cos(time*.83+i+side)*.41;
          });
          fx.sparks.visible=active && quality.beams && !reduced && i<=quality.nearEffects;
          fx.sparks.rotation.y=Math.sin(time*.49)*.16;
          fx.sparksMaterial.color.setHex(room.accent);
          fx.sparksMaterial.opacity=.24+beat*.49;
          fx.haze.visible=quality.glow && id!=='entry' && !reduced;
          fx.haze.position.x=Math.sin(time*.39+i)*.94;
          fx.hazeMaterial.color.setHex(room.light);
          fx.hazeMaterial.opacity=.045+beat*.019;
          const queue=fxLayout[id];
          fx.people.forEach((person,index)=>{
            const position=queue[index];
            person.root.visible=Boolean(position) && index<quality.dancers;
            if(!person.root.visible) return;
            person.root.position.set(position[0],id==='dance'?.63:0,position[1]);
            person.root.rotation.y=position[0] < 0 ? -1.32 : 1.38;
            person.pose(time*(3.6+beat*.6)+index*1.78);
          });
        }
      }
      return { update };
    }

    function obstacle(g, variant) {
      switch (variant) {
        case 'stool':
          for (const x of [-.57,.57]) stool(g,x,0);
          box(g,ribbons[0],0,.09,.24,1.93,.044,.035);
          return 1.19;
        case 'table':
          for (const x of [-.78,.78]) box(g,metal,x,.34,0,.13,.68,.67);
          box(g,oak,0,.76,0,2.14,.186,.91);
          box(g,ribbons[1],0,.758,.467,2.02,.049,.026);
          tube(g,glass,.58,.875,-.13,.061,.092,.061);
          return 1.32;
        case 'barrel':
          for (const x of [-.49,.49]) barrel(g,x,0);
          box(g,ribbons[1],0,.05,.43,1.78,.045,.039);
          return 1.19;
        case 'crate':
          for(const x of [-.51,.51]) crate(g,x,.24,0);
          crate(g,.15,.65,-.04);
          box(g,ribbons[1],0,.47,.384,2,.034,.029);
          return 1.30;
        case 'seat':
          box(g,leather,0,.36,0,2.11,.45,.99);
          box(g,cherry,0,.73,-.37,2.15,.28,.27);
          for(const x of [-.94,.94]) box(g,leather,x,.62,0,.25,.32,.94);
          box(g,ribbons[0],0,.43,.506,1.82,.036,.022);
          return 1.32;
        case 'puddle':
          for(const [x,z,r] of [[-.48,.16,.50],[.35,-.11,.64],[-.04,.04,.65]]) {
            const spill=quad(g,puddleMaterial,x,.017,z,r*2,r*1.35);
            spill.rotation.x=-Math.PI/2;
          }
          box(g,ribbons[2],0,.029,.53,1.88,.037,.046);
          box(g,metal,.84,.19,-.48,.13,.38,.22).rotation.z=.15;
          return 1.22;
        case 'ribbon':
        case 'sign':
          for(const x of [-1.04,1.04]) {
            tube(g,metal,x,.73,0,.065,1.46,.065);
            tube(g,dark,x,.039,0,.15,.078,.15);
          }
          box(g,dark,0,1.52,0,2.05,.26,.115);
          if(variant==='sign') quad(g,obstacleSign,0,1.52,.071,1.91,.236);
          else for(let band=0;band<3;band++) box(g,ribbons[band],0,1.432+band*.082,.075,1.96,.053,.025);
          return 1.34;
        case 'door':
          box(g,frame,0,1.41,0,2.15,2.81,.57);
          box(g,leather,0,1.39,.302,1.90,2.55,.09);
          box(g,ribbons[0],0,2.71,.31,2.07,.049,.052);
          for (const x of [-.71,.71]) box(g,metal,x,1.46,.352,.062,2.36,.063);
          box(g,metal,.47,1.39,.39,.09,.30,.103);
          quad(g,doorSign,0,2.21,.354,1.72,.47);
          return 1.32;
        case 'dancer': {
          const duo=[dancer(g,0),dancer(g,2)];
          duo.forEach((person,index)=>{
            const x=index === 0 ? -.48 : .48;
            person.root.position.x=x;
            person.root.rotation.y=Math.PI+(index === 0 ? -.24 : .24);
            shadowAt(person.root,0,0,.57);
          });
          box(g,ribbons[0],0,.021,.55,1.97,.027,.049);
          g.userData.animate=phase=>duo.forEach((person,index)=>person.pose(phase*.42+index*1.87));
          return 1.15;
        }
        default: return 0;
      }
    }

    const puddleMaterial = new T.MeshBasicMaterial({map:glowMap,color:0x55ded4,transparent:true,opacity:.67,depthWrite:false});
    return { build, makeEffects, obstacle, shadowAt };
  };
})();
