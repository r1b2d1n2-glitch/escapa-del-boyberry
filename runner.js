(() => {
  window.makeBoyberryRunner = function (T, scene, reference) {
    const cube = new T.BoxGeometry(1,1,1);
    const poly = new T.IcosahedronGeometry(1,1);
    const cylinder = new T.CylinderGeometry(.87,1,1,9);
    const canvasTexture = (size, draw) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      draw(canvas.getContext('2d'));
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      return map;
    };
    const source = new T.Texture(reference);
    source.colorSpace = T.SRGBColorSpace;
    source.needsUpdate = true;

    const matte = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .8, flatShading: true, ...options });
    const tee = matte('#201e1d');
    const cargo = matte('#2c292b');
    const panel = matte('#3c3634');
    const sole = matte('#e4d7c8');
    const sneaker = matte('#242222');
    const skin = matte('#c88969');
    const chain = matte('#e8ded4', { metalness: .67, roughness: .34 });
    const bag = matte('#1d382b');
    const bagTrim = matte('#45b96d');
    const tattoo = matte('#ffffff', { map: canvasTexture(128, ctx => {
      ctx.fillStyle = '#c98c6d';
      ctx.fillRect(0,0,128,128);
      ctx.drawImage(reference, 399,467,182,65, 0,0,128,128);
    }) });
    const waist = matte('#ffffff', { map: canvasTexture(64, ctx => {
      ctx.drawImage(reference, 423,750,142,18,0,0,64,64);
    }) });
    const originalClothes=[];
    const clothingMaterials=new Set([tee,cargo,panel,sole,sneaker,bag,bagTrim,waist]);

    function group(parent, x=0, y=0, z=0) {
      const node = new T.Group();
      node.position.set(x,y,z);
      parent.add(node);
      return node;
    }
    function part(parent, shape, material, x,y,z,a,b,c) {
      const object = new T.Mesh(shape,material);
      object.position.set(x,y,z);
      object.scale.set(a,b,c);
      parent.add(object);
      if(clothingMaterials.has(material))originalClothes.push(object);
      return object;
    }

    // La cara y el tatuaje del cuello se proyectan desde el retrato original.
    // La parte posterior usa colores de piel y cabello interpolados en la malla.
    function makeHead(parent) {
      const contours = [
        [20,473,536,32], [34,436,563,57], [57,420,593,76], [85,404,602,85],
        [113,407,604,89], [137,414,602,88], [164,412,600,89],
        [193,420,584,85], [219,429,573,75], [242,451,555,65],
        [254,452,545,61], [279,434,546,63], [305,430,549,61], [311,453,529,51]
      ];
      const positions = [], uv = [], colors = [], weights = [], indices = [];
      const slices = 16;
      const factor = .00147;
      const skinColor = new T.Color('#b78266');
      const hairColor = new T.Color('#24201d');
      contours.forEach(([y,min,max,depth], ring) => {
        for (let side = 0; side < slices; side++) {
          const angle = side * Math.PI * 2 / slices + (ring%2)*.13;
          const forward = Math.cos(angle);
          const x = (min+max)/2 + Math.sin(angle)*(max-min)/2;
          const nose = 17 * Math.max(0, forward) * Math.exp(-((x-517)**2)/512-((y-162)**2)/745);
          positions.push((503-x)*factor, (288-y)*factor, (-depth*forward-nose)*factor);
          uv.push(Math.max(min+6, Math.min(max-6,x))/reference.width, 1-y/reference.height);
          const color = y < (forward < 0 ? 221 : 84) ? hairColor : skinColor;
          const d = 1 + .11*Math.sin(ring*6.23+side*2.7);
          colors.push(color.r*d,color.g*d,color.b*d);
          weights.push(Math.min(1, Math.max(0, forward/.72)));
          if (ring < contours.length-1) {
            const a = ring*slices+side;
            const b = ring*slices+(side+1)%slices;
            indices.push(a,a+slices,b,b,a+slices,b+slices);
          }
        }
      });
      for (let i=1;i<slices-1;i++) indices.push(0,i,i+1);
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setAttribute('refWeight',new T.Float32BufferAttribute(weights,1));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const material = matte('#ffffff', { map: source, vertexColors: true });
      material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>',
          '#include <common>\nattribute float refWeight;\nvarying float vRefWeight;'
        ).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRefWeight = refWeight;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
          '#include <common>\nvarying float vRefWeight;'
        ).replace('#include <map_fragment>', `vec3 referenceColor = texture2D(map, vMapUv).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, referenceColor * .86, vRefWeight);`
        ).replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += referenceColor * vRefWeight * .13;');
      };
      parent.add(new T.Mesh(geometry,material));
    }

    const root = group(scene);
    const body = group(root);
    const head = group(body,0,1.81,-.038);
    makeHead(head);
    part(body,cylinder,tee,0,1.461,0,.219,.62,.148).rotation.x = -.025;
    part(body,poly,tee,0,1.68,0,.278,.176,.153);
    part(body,cylinder,waist,0,1.168,0,.214,.06,.153);
    part(body,poly,cargo,0,1.073,.003,.257,.16,.157);
    function necklace(points) {
      const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
      body.add(new T.Mesh(new T.TubeGeometry(curve,12,.006,5,false),chain));
    }
    necklace([[-.125,1.763,-.115],[-.086,1.677,-.151],[0,1.615,-.168],[.082,1.685,-.153],[.12,1.765,-.116]]);
    necklace([[-.105,1.759,-.12],[-.072,1.643,-.155],[.006,1.562,-.169],[.093,1.659,-.153],[.135,1.76,-.119]]);
    const pendant = canvasTexture(64, ctx => {
      ctx.fillStyle = '#e9e4d8';
      ctx.font = '900 55px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('$',32,50);
    });
    const pendantMesh = new T.Mesh(new T.PlaneGeometry(.062,.066),new T.MeshBasicMaterial({map:pendant,transparent:true}));
    pendantMesh.position.set(.006,1.543,-.177);
    pendantMesh.rotation.y = Math.PI;
    body.add(pendantMesh);

    const satchel = group(body,.035,1.403,.193);
    satchel.rotation.z = -.16;
    part(satchel,poly,bag,0,0,.026,.267,.276,.181);
    part(satchel,cube,bagTrim,0,.134,.138,.275,.023,.09);
    part(satchel,poly,bag,0,.218,.048,.101,.085,.068);
    const medicalMark = canvasTexture(64, ctx => {
      ctx.fillStyle = '#e8b4db';
      ctx.fillRect(25,11,14,42);
      ctx.fillRect(11,25,42,14);
    });
    const label = new T.Mesh(new T.PlaneGeometry(.157,.157),new T.MeshBasicMaterial({map:medicalMark,transparent:true}));
    label.position.set(0,-.021,.205);
    satchel.add(label);
    part(body,cube,bagTrim,-.178,1.536,-.147,.033,.488,.025).rotation.z = -.165;

    const joints = [-1,1].map(side => {
      const shoulder = group(body,side*.244,1.638,0);
      const elbow = group(shoulder,0,-.285,0);
      part(shoulder,poly,tee,0,-.049,0,.115,.152,.117);
      part(shoulder,cylinder,tattoo,0,-.19,0,.084,.217,.078);
      part(elbow,cylinder,tattoo,0,-.109,0,.067,.236,.065);
      part(elbow,poly,skin,0,-.249,0,.058,.081,.05);

      const hip = group(body,side*.142,1.08,.015);
      const knee = group(hip,0,-.47,0);
      const foot = group(knee,0,-.465,0);
      part(hip,cylinder,cargo,side*.015,-.23,0,.142,.535,.143);
      part(hip,cube,panel,side*.112,-.232,.008,.072,.195,.192);
      part(hip,cube,cargo,side*.151,-.145,.009,.04,.055,.198);
      part(knee,cylinder,cargo,side*.009,-.224,0,.122,.499,.124);
      part(knee,poly,panel,side*.01,-.367,-.023,.113,.132,.113);
      part(foot,cube,sole,0,-.102,-.065,.205,.046,.314);
      part(foot,poly,sneaker,0,-.047,-.073,.116,.081,.166);
      part(foot,poly,sole,0,-.048,-.175,.095,.051,.081);
      for (let lace=0;lace<3;lace++) part(foot,cube,sole,0,.014,-.073-lace*.031,.096,.011,.013);
      return {side,shoulder,elbow,hip,knee,foot};
    });

    // Skin underneath shorts and sleeveless garments; the original outfit is
    // restored exactly when a cosmetic is removed. These use the same pivots.
    const underlayers=[];
    for(const joint of joints){
      underlayers.push(part(joint.shoulder,cylinder,skin,0,-.10,0,.074,.21,.073));
      underlayers.push(part(joint.hip,cylinder,skin,0,-.235,0,.104,.49,.108));
      underlayers.push(part(joint.knee,cylinder,skin,0,-.23,0,.091,.47,.093));
    }
    underlayers.forEach(mesh=>{mesh.visible=false;});
    const rig={body,head,joints};
    let dressed=null,currentSkin=null,disposed=false;
    function setSkin(next){
      if(disposed)return;
      if(next?.target!=='orslok')next=null;
      if((next?.id||null)===(currentSkin?.id||null))return;
      dressed?.();dressed=null;currentSkin=next;
      for(const mesh of originalClothes)mesh.visible=!next;
      satchel.visible=!next;
      for(const mesh of underlayers)mesh.visible=!!next;
      if(next)dressed=window.dressBoyberryRunner(T,rig,next);
      root.userData.skinId=next?.id||null;
      root.userData.recipeId=next?.recipe.id||null;
    }

    function pose(phase, slide=0, inAir=false, portrait=false, defeated=false) {
      const wave = portrait ? 0 : Math.sin(phase);
      body.position.y = portrait ? Math.sin(phase*.45)*.016 : -.64 * slide + (inAir ? 0 : .065*Math.abs(wave)*(1-slide));
      body.rotation.set(portrait ? 0 : .076+.90*slide,wave*.073,wave*.036);
      head.rotation.set(portrait ? .03 : -.06-.47*slide,portrait ? .09 : 0,0);
      for (const {side,shoulder,elbow,hip,knee,foot} of joints) {
        const swing = wave*side;
        hip.rotation.x = slide*.98+(1-slide)*(inAir ? .35*side+.28 : swing*.76);
        knee.rotation.x = portrait ? 0 : -(slide*.9+(1-slide)*(inAir ? .55 : .13+.67*Math.max(0,swing)));
        foot.rotation.x = -.4*hip.rotation.x-.7*knee.rotation.x;
        shoulder.rotation.set(portrait ? .04 : (inAir ? .38 : -.79*swing)*(1-slide),0,side*(portrait ? .14 : .085));
        elbow.rotation.x = portrait ? .08 : .58+.29*Math.max(0,-swing)*(1-slide);
      }
      if(defeated){
        // The lean is around the original body pivot; a small lift keeps the
        // lowest boot above the floor when both knees bend.
        body.position.y=.05;
        body.rotation.set(.22,0,-.12);
        head.rotation.set(.23,.05,-.05);
        for(const {side,shoulder,elbow,hip,knee,foot} of joints){
          shoulder.rotation.set(.18,0,side*.16);
          elbow.rotation.x=.20;hip.rotation.x=.15;knee.rotation.x=-.30;
          foot.rotation.x=.15;
        }
      }
      dressed?.update(phase);
    }

    function dispose(){
      if(disposed)return;disposed=true;dressed?.();dressed=null;
      const geometries=new Set(),materials=new Set(),textures=new Set();
      root.traverse(mesh=>{if(!mesh.isMesh)return;geometries.add(mesh.geometry);
        for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
          materials.add(material);if(material.map)textures.add(material.map);
        }});
      for(const texture of textures)texture.dispose();
      for(const material of materials)material.dispose();
      for(const geometry of geometries)geometry.dispose();
      root.removeFromParent();
    }
    return { root, pose, setSkin, dispose, rig,
      get skin(){return currentSkin;},get garmentMeshCount(){return dressed?.meshCount||0;} };
  };
})();
