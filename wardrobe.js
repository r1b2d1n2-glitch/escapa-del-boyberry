(() => {
  const tau = Math.PI * 2;
  let geometry;
  const cuts = {
    boxer: ['Bóxer', 868, 8], brief: ['Calzoncillo', 811, 6], thong: ['Tanga', 0, 0],
    swim: ['Bañador', 918, 15], sport: ['Short deportivo', 889, 12],
    biker: ['Malla corta', 970, 6], cargo: ['Pantalón cargo', 1095, 15],
    track: ['Chándal', 1095, 10], pants: ['Pantalón largo', 1095, 11]
  };
  const topNames = {
    bare: 'Torso descubierto', tank: 'Camiseta sin mangas', tee: 'Camiseta', crop: 'Top corto',
    pajama: 'Camisa de pijama', hoodie: 'Sudadera con capucha', apron: 'Delantal',
    vest: 'Chaleco', armor: 'Armadura', suit: 'Chaqueta', coat: 'Abrigo', harness: 'Arnés'
  };
  const accessoryNames = {
    wrist: 'Muñequeras', collar: 'Collar', headband: 'Cinta', glasses: 'Gafas', belt: 'Hebilla',
    visor: 'Visera', flower: 'Flor', fin: 'Aleta', cap: 'Gorra', sleep: 'Antifaz de dormir',
    slippers: 'Zapatillas', snorkel: 'Máscara de buceo', medal: 'Medalla', pack: 'Mochila',
    tricorn: 'Sombrero pirata', ears: 'Orejas de gato', gloves: 'Guantes de boxeo',
    headphones: 'Auriculares', chef: 'Gorro de chef', legwarmers: 'Calentadores',
    rabbit: 'Orejas de conejo', pauldrons: 'Hombreras', wings: 'Alas', helmet: 'Casco',
    wizard: 'Sombrero de mago', halo: 'Halo', horns: 'Cuernos', mask: 'Máscara',
    antenna: 'Antenas', crown: 'Corona'
  };

  function fabric(T, skin) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    c.fillStyle = skin.base;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = c.strokeStyle = skin.trim;
    c.lineWidth = 2.8 + skin.weave * .9;
    c.globalAlpha = [.45, .55, .55, .7, .8][skin.weave];
    const rect = (x, y, w, h) => c.fillRect(x, y, w, h);
    const line = (points) => {
      c.beginPath();
      points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.stroke();
    };
    const oval = (x, y, a, b, angle = 0, fill = true) => {
      c.beginPath();
      c.ellipse(x, y, a, b, angle, 0, tau);
      if (fill) c.fill();
      else c.stroke();
    };
    const step = [32, 32, 16, 32, 32][skin.weave];
    for (let row = -1; row < 128 / step + 1; row++) {
      for (let col = -1; col < 128 / step + 1; col++) {
        const x = col * step + (row % 2 && skin.weave === 1 ? step/2 : 0);
        const y = row * step;
        const w = step;
        switch (skin.pattern) {
          case 'stripe':
            line([[x, y + w], [x + w, y]]);
            if (skin.weave >= 3) line([[x + w/2, y + w], [x + w, y + w/2]]);
            break;
          case 'check':
            if ((row + col) % 2 === 0) rect(x, y, w, w);
            break;
          case 'wave':
            c.beginPath(); c.moveTo(x, y+w/2);
            c.bezierCurveTo(x+w*.33, y-w*.22, x+w*.67, y+w*1.22, x+w, y+w/2); c.stroke();
            break;
          case 'zigzag':
            line([[x, y+w*.7], [x+w*.48, y+w*.23], [x+w, y+w*.7]]);
            break;
          case 'leopard':
            oval(x+w*.37, y+w*.38, w*.22, w*.16, .6, false);
            oval(x+w*.76, y+w*.78, w*.08, w*.12, -.3);
            break;
          case 'dots':
            oval(x+w*.52, y+w*.5, w*.13, w*.13);
            if (skin.weave > 1) oval(x+w*.23, y+w*.23, 1.6, 1.6);
            break;
          case 'leaf':
          case 'feather':
            oval(x+w*.44, y+w*.46, w*.29, w*.11, -.75, false);
            line([[x+w*.19, y+w*.77], [x+w*.79, y+w*.2]]);
            break;
          case 'blocks':
            rect(x+w*.15, y+w*.17, w*.34, w*.64); rect(x+w*.51, y+w*.48, w*.27, w*.32);
            break;
          case 'diamonds':
            line([[x+w*.5, y+w*.12],[x+w*.85, y+w*.5],[x+w*.5, y+w*.88],[x+w*.15, y+w*.5],[x+w*.5, y+w*.12]]);
            break;
          case 'triangles':
            line([[x+w*.1,y+w*.77],[x+w*.5,y+w*.19],[x+w*.9,y+w*.77],[x+w*.1,y+w*.77]]);
            break;
          case 'stars':
            line([[x+w*.48,y+w*.25],[x+w*.48,y+w*.75]]);
            line([[x+w*.23,y+w*.5],[x+w*.73,y+w*.5]]);
            oval(x+w*.81,y+w*.16,1.3,1.3);
            break;
          case 'coral':
            line([[x+w*.46,y+w*.9],[x+w*.46,y+w*.28],[x+w*.68,y+w*.12]]);
            line([[x+w*.46,y+w*.63],[x+w*.2,y+w*.37],[x+w*.2,y+w*.2]]);
            line([[x+w*.46,y+w*.74],[x+w*.77,y+w*.59],[x+w*.82,y+w*.36]]);
            break;
          case 'scales':
            c.beginPath(); c.arc(x+w/2,y+w*.39,w*.43,0,Math.PI); c.stroke();
            break;
          case 'orbit':
            oval(x+w*.49,y+w*.49,w*.35,w*.15,-.6,false);
            oval(x+w*.49,y+w*.49,w*.11,w*.11);
            break;
          case 'circuit':
            line([[x,y+w*.7],[x+w*.25,y+w*.7],[x+w*.6,y+w*.29],[x+w,y+w*.29]]);
            oval(x+w*.24,y+w*.72,2,2);
            break;
        }
      }
    }
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  }

  window.describeBoyberrySkin = skin => skin
    ? [cuts[skin.cut][0], topNames[skin.top], accessoryNames[skin.accessory]].join(' · ')
    : 'Pantalón corto negro · Atuendo original';

  window.dressBoyberryChaser = function (T, rig, skin) {
    // Mallas primitivas compartidas. Solo se crea textura para el atuendo mostrado.
    geometry ||= {
      ring: new T.TorusGeometry(1, .10, 8, 24),
      tube: new T.CylinderGeometry(.93, 1, 1, 24),
      dome: new T.IcosahedronGeometry(1, 2),
      point: new T.ConeGeometry(1, 1, 14),
      box: new T.BoxGeometry(1, 1, 1),
      panel: (() => {
        const shape = new T.Shape();
        shape.moveTo(-.25,.13); shape.lineTo(.25,.13); shape.lineTo(.12,-.06);
        shape.lineTo(.046,-.22); shape.lineTo(-.046,-.22); shape.lineTo(-.12,-.06);
        shape.closePath();
        return new T.ShapeGeometry(shape);
      })()
    };
    const groups = [];
    function layer(parent) {
      const group = new T.Group();
      parent.add(group);
      groups.push(group);
      return group;
    }
    const torso = layer(rig.body);
    const head = layer(rig.head);
    const limbs = rig.joints.map(joint => ({
      ...joint,
      thigh: layer(joint.hip), shin: layer(joint.knee),
      shoe: layer(joint.foot), sleeve: layer(joint.upperArm), wrist: layer(joint.forearm)
    }));
    const sleeveLayers = new Set(limbs.map(joint => joint.sleeve));
    const texture = fabric(T, skin);
    const metal = skin.tier.id === 'legend' || skin.tier.id === 'myth';
    const luminous = skin.tier.id === 'myth';
    const cloth = new T.MeshStandardMaterial({ map: texture, roughness: .8, side: T.DoubleSide });
    const main = new T.MeshStandardMaterial({ color: skin.base, metalness: metal ? .34 : .03, roughness: .58 });
    const trim = new T.MeshStandardMaterial({
      color: skin.trim, emissive: skin.trim, emissiveIntensity: luminous ? .5 : metal ? .22 : .05,
      metalness: metal ? .42 : .08, roughness: .45
    });
    const dark = new T.MeshStandardMaterial({ color: '#151923', roughness: .55 });
    const lens = new T.MeshStandardMaterial({ color: '#263b50', emissive: skin.trim, emissiveIntensity: .12, metalness: .55, roughness: .27 });
    function mesh(parent, shape, material, x,y,z, a,b,c) {
      const item = new T.Mesh(geometry[shape], material);
      if (parent === torso) {
        const {width, depth} = rig.torsoDimensions(y);
        const outward = Math.abs(z) > .17 ? Math.sign(z)*.072*(depth-1) : 0;
        x *= width;
        z = z*depth + outward;
        a *= width;
        if (shape === 'ring') b *= depth;
        else c *= depth;
      } else if (sleeveLayers.has(parent)) {
        a *= 1.26;
        c *= 1.26;
      }
      item.position.set(x,y,z);
      item.scale.set(a,b,c);
      parent.add(item);
      return item;
    }
    const tube = (parent,...args) => mesh(parent, 'tube', ...args);
    const box = (parent,...args) => mesh(parent, 'box', ...args);
    const dome = (parent,...args) => mesh(parent, 'dome', ...args);
    function belt(parent, material, x,y,z, a,b,c) {
      const item = mesh(parent, 'ring', material, x,y,z,a,b,c);
      item.rotation.x = Math.PI / 2;
      return item;
    }
    function spike(parent, material, x,y,z, a,b,c, tilt = 0) {
      const item = mesh(parent, 'point', material,x,y,z,a,b,c);
      item.rotation.z = tilt;
      return item;
    }

    const [, hem, padding] = cuts[skin.cut];
    if (!hem) {
      belt(torso, main, 0,1.69,0,.32,.222,.17);
      mesh(torso, 'panel', cloth, 0,1.59,-.224,.98,.98,1);
      mesh(torso, 'panel', cloth, 0,1.59,.224,.49,.96,1);
    } else {
      rig.fitCloth(torso,'pelvis',667,809,padding,cloth);
      rig.fitCloth(torso,'pelvis',667,693,padding+2,trim);
      for (const joint of limbs) {
        rig.fitCloth(joint.thigh,'thigh',728,hem,padding,cloth,joint.index);
        if (hem < 1095) rig.fitCloth(joint.thigh,'thigh',hem-12,hem,padding+1,main,joint.index);
        if (hem >= 1095) {
          rig.fitCloth(joint.shin,'shin',1053,1398,padding,cloth,joint.index);
          rig.fitCloth(joint.shin,'shin',1376,1398,padding+2,trim,joint.index);
        }
        if (skin.cut === 'cargo') {
          box(joint.thigh, main,joint.side*.177,-.27,.035,.086,.20,.184);
          box(joint.thigh, trim,joint.side*.186,-.18,.045,.085,.044,.183);
        }
        if (skin.cut === 'swim') {
          box(joint.thigh, trim,joint.side*.15,-.027,-.015,.026,.29,.118);
        }
      }
    }

    const vest = ['tank','tee','crop','pajama','hoodie','vest','armor','suit','coat'].includes(skin.top);
    if (vest) {
      const long = skin.top === 'coat';
      const cropped = skin.top === 'crop';
      const armored = skin.top === 'armor';
      rig.fitCloth(torso,'torso',skin.top === 'tank' ? 294 : 288,cropped ? 544 : 669,armored ? 11 : 8,cloth);
      if (long) {
        const left = box(torso, cloth,-.15,1.604,.112,.29,.57,.275);
        const right = box(torso, cloth,.15,1.604,.112,.29,.57,.275);
        left.rotation.z = -.14; right.rotation.z = .14;
        box(torso, trim,0,1.346,.25,.58,.033,.026);
      }
      if (['tee','pajama','hoodie','armor','suit','coat'].includes(skin.top)) {
        for (const joint of limbs) {
          const full = ['hoodie','coat','suit'].includes(skin.top);
          rig.fitCloth(joint.sleeve,'upperArm',312,full ? 575 : 449,armored ? 17 : 10,
            armored ? main : cloth,joint.index);
          if (full) rig.fitCloth(joint.wrist,'lowerArm',531,751,11,cloth,joint.index);
        }
      }
      if (skin.top === 'hoodie') dome(torso, main,0,2.60,.159,.165,.179,.17);
      if (armored) {
        for (const side of [-1,1]) {
          const plate = dome(torso, main,side*.174,2.32,-.219,.205,.152,.113);
          plate.rotation.z = side*.16;
          box(torso, trim,side*.157,2.285,-.322,.135,.023,.02).rotation.z = side*.25;
        }
      }
      if (['pajama','suit','coat','vest'].includes(skin.top)) {
        box(torso, trim,0,2.119,-.248,.021,.579,.028);
        for (let i=0; i<4; i++) dome(torso, trim,0,1.904+i*.104,-.271,.017,.017,.012);
      }
    }
    if (skin.top === 'apron' || skin.top === 'harness') {
      for (const side of [-1,1]) {
        const strap = box(torso, main,side*.166,2.284,-.204,.054,.626,.23);
        strap.rotation.z = side * -.24;
      }
    }
    if (skin.top === 'apron') box(torso, cloth,0,1.804,-.224,.47,.628,.055);
    if (skin.top === 'harness') tube(torso, main,0,2.023,0,.278,.077,.247);

    const glasses = (size = .073, mask = false) => {
      for (const side of [-1,1]) {
        box(head, trim,side*.072,.235,-.151,size*1.68,size,.037).rotation.z = side*.075;
        box(head, lens,side*.072,.235,-.174,size*1.44,size*.74,.015).rotation.z = side*.075;
        if (mask) box(head, main,side*.155,.236,-.014,.028,.034,.225);
      }
      box(head, main,0,.239,-.165,.054,.027,.039);
    };
    const cap = () => {
      dome(head, main,0,.424,.012,.175,.094,.17);
      box(head, trim,0,.371,-.117,.277,.038,.187).rotation.x = -.105;
    };
    switch (skin.accessory) {
      case 'wrist': for (const joint of limbs) tube(joint.wrist, trim,0,-.44,0,.075,.075,.083); break;
      case 'collar':
      case 'medal': {
        belt(torso, trim,0,2.619,0,.126,.118,.075);
        if (skin.accessory === 'medal') dome(torso, trim,0,2.352,-.241,.074,.091,.029);
        break;
      }
      case 'headband': tube(head, cloth,0,.316,.025,.166,.057,.161); break;
      case 'glasses': glasses(); break;
      case 'belt': box(torso, main,0,1.739,-.233,.13,.087,.038); break;
      case 'visor': belt(head, main,0,.336,.021,.163,.148,.096); box(head, trim,0,.337,-.193,.296,.039,.152); break;
      case 'flower':
        for (let i=0;i<5;i++) {
          const angle = i*tau/5;
          dome(head, trim,.142+.039*Math.cos(angle),.285+.039*Math.sin(angle),-.062,.031,.029,.017);
        }
        dome(head, main,.142,.285,-.083,.021,.021,.017);
        break;
      case 'fin': spike(torso, main,0,2.295,.326,.07,.45,.24,.14).rotation.x = .55; break;
      case 'cap': cap(); break;
      case 'sleep': glasses(.078,true); box(head, cloth,0,.239,-.197,.277,.064,.021); break;
      case 'slippers':
        for (const joint of limbs) dome(joint.shoe, main,0,-.184,-.117,.142,.084,.234);
        break;
      case 'snorkel':
        glasses(.082,true); box(head, main,.184,.333,-.039,.039,.29,.049);
        tube(head, trim,.184,.491,-.039,.037,.048,.036);
        break;
      case 'pack':
        dome(torso, main,0,2.204,.302,.233,.31,.152);
        box(torso, trim,0,2.145,.441,.294,.038,.04);
        break;
      case 'tricorn':
        dome(head, main,0,.447,0,.197,.133,.18);
        for (const side of [-1,1]) box(head, trim,side*.145,.417,-.011,.233,.053,.31).rotation.z = side*.44;
        break;
      case 'ears':
      case 'rabbit':
        for (const side of [-1,1]) {
          const rabbit = skin.accessory === 'rabbit';
          spike(head, main,side*.111,rabbit?.527:.475,.029,.061,rabbit?.272:.162,.058,-side*.22);
          spike(head, trim,side*.11,rabbit?.524:.478,-.014,.03,rabbit?.193:.105,.024,-side*.22);
        }
        break;
      case 'gloves':
        for (const joint of limbs) {
          dome(joint.wrist, main,0,-.632,-.018,.105,.147,.105);
          tube(joint.wrist, trim,0,-.52,0,.077,.071,.085);
        }
        break;
      case 'headphones':
        belt(head, main,0,.399,0,.178,.128,.11).rotation.x = .09;
        for (const side of [-1,1]) dome(head, trim,side*.179,.236,.009,.06,.10,.079);
        break;
      case 'chef':
        tube(head, cloth,0,.411,0,.154,.118,.153);
        for (const side of [-1,0,1]) dome(head, trim,side*.093,.511,.014,.098,.107,.115);
        break;
      case 'legwarmers':
        for (const joint of limbs) tube(joint.shin, cloth,joint.side*.028,-.509,0,.106,.386,.092);
        break;
      case 'pauldrons':
        for (const joint of limbs) {
          dome(joint.sleeve, main,joint.side*.027,.029,0,.155,.14,.164);
          spike(joint.sleeve, trim,joint.side*.077,.147,0,.059,.14,.057,joint.side*-.49);
        }
        break;
      case 'wings':
        for (const side of [-1,1]) {
          for (let feather=0;feather<5;feather++) {
            const wing = dome(torso, feather%2 ? cloth : trim,side*(.33 + feather*.085),2.31-feather*.095,.27,
              .07,.34-feather*.026,.042);
            wing.rotation.z = side*-.74;
          }
        }
        break;
      case 'helmet':
        dome(head, main,0,.341,.036,.184,.215,.177);
        glasses(.089,true);
        break;
      case 'wizard':
        belt(head, trim,0,.382,.01,.256,.215,.096);
        spike(head, cloth,0,.596,.027,.172,.475,.151,-.13);
        break;
      case 'halo':
        belt(head, trim,0,.543,.018,.185,.154,.124).rotation.z = .18;
        break;
      case 'horns':
        for (const side of [-1,1]) spike(head, trim,side*.126,.469,.021,.052,.23,.053,side*-.44);
        break;
      case 'mask':
        glasses(.08,true); dome(head, dark,0,.181,-.118,.149,.106,.056);
        break;
      case 'antenna':
        for (const side of [-1,1]) {
          box(head, main,side*.113,.464,.018,.019,.174,.022).rotation.z = side*-.3;
          dome(head, trim,side*.14,.55,.018,.035,.037,.031);
        }
        break;
      case 'crown':
        tube(head, trim,0,.402,.011,.171,.09,.16);
        for (let i=0;i<7;i++) spike(head, trim,.153*Math.sin(i*tau/7),.471,.145*Math.cos(i*tau/7),.034,.137,.04);
        break;
    }
    switch (skin.ornament) {
      case 'seam': box(torso, dark,0,1.746,-.236,.085,.038,.029); break;
      case 'anklet': tube(limbs[0].shoe, trim,0,-.016,0,.095,.063,.078); break;
      case 'wrap': tube(limbs[1].wrist, trim,0,-.305,0,.103,.172,.103); break;
      case 'patch': box(torso, trim,-.176,2.226,-.255,.093,.092,.032).rotation.z = -.24; break;
      case 'chain':
        for (let i=0;i<4;i++) dome(torso, trim,(i-1.5)*.032,2.432-Math.sin(i*.9)*.081,-.244,.018,.025,.015);
        break;
    }
    if (metal) belt(torso, trim,0,1.785,0,.309,.226,.083);
    if (luminous) {
      for (const side of [-1,1]) {
        const jewel = dome(torso, trim,side*.237,2.405,-.191,.046,.078,.045);
        jewel.rotation.z = side*.38;
      }
    }

    return () => {
      groups.forEach(group => group.removeFromParent());
      for (const material of [cloth, main, trim, dark, lens]) material.dispose();
      texture.dispose();
    };
  };
})();
