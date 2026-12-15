(() => {
  const T = window.THREE;
  const LANE = 2.45;
  const LANES = [-LANE, 0, LANE];
  const FOG = 0x0b1c12;
  const framing = window.boyberryRules.rules.camera;

  window.makeBoyberryScene = function (mount) {
    const scene = new T.Scene();
    scene.background = new T.Color(FOG);
    scene.fog = new T.FogExp2(FOG, 0.036);
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(FOG);
    mount.append(renderer.domElement);
    const camera = new T.PerspectiveCamera(51, 1, 0.06, 135);
    const mirror = camera.clone();
    const reflection = new T.WebGLRenderTarget(1, 1);
    const renderSize = new T.Vector2();
    const viewTarget = new T.Vector3();
    const mirrorTarget = new T.Vector3();
    const introCamera = new T.Vector3();
    const introTarget = new T.Vector3();

    const cube = new T.BoxGeometry(1, 1, 1);
    const ball = new T.SphereGeometry(1, 10, 7);
    const cylinder = new T.CylinderGeometry(1, 1, 1, 8);
    const cone = new T.CylinderGeometry(0.57, 1, 1, 7);
    const plane = new T.PlaneGeometry(1, 1);
    const materials = {};
    function matte(name, color, options = {}) {
      materials[name] = new T.MeshStandardMaterial({ color, roughness: 0.76, flatShading: true, ...options });
    }
    function neon(name, color) {
      materials[name] = new T.MeshBasicMaterial({ color });
    }
    matte('wall', 0x173125);
    matte('recess', 0x0a180f);
    matte('pillar', 0x34493e, { metalness: 0.32 });
    matte('steel', 0x456655, { metalness: 0.48 });
    matte('seat', 0x155237);
    matte('tile', 0x374840);
    matte('limeWall', 0x566e19, { emissive: 0x324805, emissiveIntensity: 0.46 });
    matte('glass', 0x223838, { metalness: 0.34, roughness: 0.33, emissive: 0x06252c, emissiveIntensity: 0.65 });
    matte('plant', 0x476d24);
    matte('khakiDark', 0x695343);
    matte('black', 0x101715);
    matte('movingSignal',0xe4ae43,{emissive:0x9b560c,emissiveIntensity:.75});
    neon('acid', 0x39ff14);
    neon('mint', 0x75ffd0);
    neon('green', 0x22c55e);
    neon('greenDull', 0x1b8c48);
    neon('lime', 0xa6fa65);
    neon('red', 0xff306d);
    neon('redCore', 0xffb3bc);

    function piece(parent, geo, material, x, y, z, sx, sy, sz) {
      const mesh = new T.Mesh(geo, typeof material === 'string' ? materials[material] : material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      parent.add(mesh);
      return mesh;
    }
    const box = (p, m, x, y, z, a, b, c) => piece(p, cube, m, x, y, z, a, b, c);
    const sphere = (p, m, x, y, z, a, b, c) => piece(p, ball, m, x, y, z, a, b, c);
    function group(parent, x = 0, y = 0, z = 0) {
      const g = new T.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    }

    function texture(width, height, paint) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      paint(canvas.getContext('2d'), width, height);
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return map;
    }

    const signMap = texture(768, 224, (ctx, w, h) => {
      ctx.fillStyle = '#101d17';
      ctx.fillRect(0, 0, w, h);
      for (let x = 20; x < w; x += 22) {
        for (let y = 15; y < h; y += 22) {
          ctx.fillStyle = x % 3 === 0 ? '#a7dc8a' : '#49734e';
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, 7);
          ctx.fill();
        }
      }
      ctx.font = 'italic 900 142px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#10281e';
      ctx.strokeText('boyberry', w / 2, h / 2 - 3);
      ctx.shadowColor = '#7dff5c';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#d6ffbe';
      ctx.fillText('boyberry', w / 2, h / 2 - 3);
    });

    const dotsMap = texture(256, 384, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, 'rgba(24,56,48,.15)');
      gradient.addColorStop(0.65, 'rgba(53,76,77,.86)');
      gradient.addColorStop(1, '#252530');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 50; i++) {
        const x = (i * 47 + 13) % w;
        const y = 53 + (i * 29) % 152;
        ctx.fillStyle = i % 2 ? '#829d8b8b' : '#8bb0a857';
        ctx.beginPath();
        ctx.arc(x, y, 5 + i % 11, 0, 7);
        ctx.fill();
      }
    });
    const signMaterial = new T.MeshBasicMaterial({ map: signMap });
    const dotsMaterial = new T.MeshBasicMaterial({ map: dotsMap, transparent: true, depthWrite: false });
    const poster = window.boyberryWantedPoster;
    const posterMap = new T.Texture(poster);
    posterMap.colorSpace = T.SRGBColorSpace;
    posterMap.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    posterMap.needsUpdate = true;
    const posterMaterial = new T.MeshBasicMaterial({ map: posterMap, color: 0xdfd5c7 });

    const floorMaterial = new T.ShaderMaterial({
      uniforms: {
        mirrorImage: { value: reflection.texture },
        size: { value: renderSize },
        travel: { value: 0 },
        advance: { value: 0 },
        roomFloor: { value: Array.from({length:7},()=>new T.Vector4()) },
        fogColor: { value: new T.Color(FOG) }
      },
      vertexShader: `
        varying vec3 worldPos;
        varying float viewDepth;
        void main() {
          worldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          viewDepth = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform sampler2D mirrorImage;
        uniform vec2 size;
        uniform float travel;
        uniform float advance;
        uniform vec4 roomFloor[7];
        uniform vec3 fogColor;
        varying vec3 worldPos;
        varying float viewDepth;
        void main() {
          vec2 uv = gl_FragCoord.xy / size;
          uv.y = 1.0 - uv.y;
          vec3 shine = texture2D(mirrorImage, uv).rgb * .42;
          shine += texture2D(mirrorImage, uv + vec2(.003,.008)).rgb * .24;
          shine += texture2D(mirrorImage, uv - vec2(.003,.008)).rgb * .24;
          shine += texture2D(mirrorImage, uv + vec2(.006,-.015)).rgb * .1;
          float section = clamp(floor((advance-worldPos.z)/18.0)+1.0,0.0,6.0);
          vec4 surface = roomFloor[0];
          for (int i=1;i<7;i++) {
            if (section == float(i)) surface = roomFloor[i];
          }
          float along = worldPos.z-travel;
          float wood = surface.a;
          float boards = worldPos.x * mix(.56,2.7,wood);
          vec2 tile = fract(vec2(boards,along*mix(.36,.44,wood)+floor(boards)*.37*wood));
          vec2 edge = min(tile, 1.0 - tile);
          float seam = smoothstep(.004,.035,min(edge.x,edge.y));
          float grain = .92 + wood*(.08*sin(worldPos.x*252.0+sin(along*.74)*1.3)+.09*sin(floor(boards)*7.31));
          float laneGlow = exp(-7.0*abs(abs(worldPos.x)-3.78));
          vec3 floorColor = surface.rgb * mix(.54,1.08,seam) * grain;
          floorColor += shine * (.20+.22*seam-.10*wood) + surface.rgb*laneGlow*.8;
          float haze = 1.0-exp(-pow(viewDepth*.036,2.0));
          gl_FragColor = vec4(mix(floorColor, fogColor, haze), 1.0);
          #include <colorspace_fragment>
        }`
    });
    const floor = piece(scene, plane, floorMaterial, 0, 0, -44, 18, 123, 1);
    floor.rotation.x = -Math.PI / 2;

    scene.add(new T.HemisphereLight(0xf0fdf4, 0x4a8064, 1.78));
    const key = new T.DirectionalLight(0xfff1de, 2.05);
    key.position.set(1, 6, 8);
    scene.add(key);
    const rim = new T.DirectionalLight(0x51ff8a, 1.5);
    rim.position.set(5, 3, -6);
    scene.add(rim);
    const point = new T.PointLight(0x39f1b1, 125, 22, 2);
    point.position.set(-5.4, 3.8, -8);
    scene.add(point);
    const greenPoint = new T.PointLight(0x34e943, 85, 19, 2);
    greenPoint.position.set(5.2, 4.2, -3);
    scene.add(greenPoint);

    const { span: SPAN, zones, create: createRoute } = window.boyberryRoute;
    const menuRoute = createRoute(41);
    const club = window.makeBoyberryClub({
      T, texture, piece, box, sphere, group, plane, cylinder, cone, posterMaterial, signMaterial
    });
    const tunnel = group(scene);
    const slots = 7;
    const templates = new Map();
    const batches = new Map();
    const instanceMatrix = new T.Matrix4();
    for (const id of Object.keys(zones)) {
      const room = new T.Group();
      club.build(room,id);
      const placements = [];
      const counts = new Map();
      for (const mesh of room.children) {
        const key = mesh.geometry.id + '/' + mesh.material.id;
        if (!batches.has(key)) batches.set(key,{ geometry:mesh.geometry, material:mesh.material, capacity:0 });
        const batch = batches.get(key);
        const size = (counts.get(batch) || 0)+1;
        counts.set(batch,size);
        batch.capacity = Math.max(batch.capacity,size);
        mesh.updateMatrix();
        placements.push({batch, matrix:mesh.matrix.clone()});
      }
      templates.set(id,placements);
    }
    for (const batch of batches.values()) {
      const mesh = new T.InstancedMesh(batch.geometry,batch.material,batch.capacity*slots);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      batch.mesh = mesh;
      tunnel.add(mesh);
    }
    let previousChunk;
    let previousRoute;
    const rooms = Array(slots);
    const floorColors = floorMaterial.uniforms.roomFloor.value;
    function putRooms(route, chunk) {
      if (previousChunk === chunk && previousRoute === route) return;
      previousChunk = chunk;
      previousRoute = route;
      for (const {mesh} of batches.values()) mesh.count = 0;
      for (let slot = 0; slot < slots; slot++) {
        const id = route.zoneAt(chunk+slot-1);
        rooms[slot] = id;
        floorColors[slot].fromArray(zones[id].floor);
        if(slot>=quality.rooms)continue;
        for (const {batch,matrix} of templates.get(id)) {
          instanceMatrix.copy(matrix);
          instanceMatrix.elements[14] -= (slot-.5)*SPAN;
          batch.mesh.setMatrixAt(batch.mesh.count++,instanceMatrix);
        }
      }
      for (const {mesh} of batches.values()) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    }
    const effectLayer=group(scene);
    const effects = club.makeEffects(effectLayer);
    const runnerShadow = club.shadowAt(scene,0,0,.62);
    const chaserShadow = club.shadowAt(scene,0,0,.86);
    const hazeColors = Object.fromEntries(Object.entries(zones).map(([id,room]) => [
      id,new T.Color(FOG).lerp(new T.Color(room.wall).multiplyScalar(.35),.52)
    ]));
    floorMaterial.uniforms.fogColor.value = scene.fog.color;

    // La entrada reproduce los elementos visibles en las fotos de referencia.
    const entrance = group(scene, 3.66, 0, -8.85);
    for (const x of [-2.7, 2.7]) {
      box(entrance, 'tile', x, 2.4, -.05, .66, 4.8, .45);
      box(entrance, 'limeWall', x * .87, 2.1, .22, .39, 4.2, .28);
      for (let y = .55; y < 4.8; y += .72) box(entrance, 'recess', x, y, .185, .67, .027, .015);
    }
    box(entrance, 'tile', 0, 4.95, -.05, 6.05, .44, .45);
    box(entrance, 'limeWall', 0, 3.53, .14, 4.71, .31, .24);
    box(entrance, 'recess', 0, 4.13, .2, 4.8, 1.35, .18);
    piece(entrance, plane, signMaterial, 0, 4.13, .31, 4.48, 1.3, 1);
    box(entrance, 'lime', 0, 3.465, .32, 4.46, .044, .044);
    for (const x of [-1.4, 0, 1.4]) {
      box(entrance, 'glass', x, 1.71, .1, 1.36, 3.35, .1);
      piece(entrance, plane, dotsMaterial, x, 1.71, .17, 1.34, 3.31, 1);
      box(entrance, 'steel', x - .69, 1.71, .19, .045, 3.42, .05);
    }
    box(entrance, 'steel', 2.09, 1.71, .19, .045, 3.42, .05);
    box(entrance, 'steel', 0, 3.39, .2, 4.2, .06, .05);
    box(entrance, 'steel', .22, 1.42, .24, .047, .29, .045);
    const palm = group(entrance, -2.1, 0, .53);
    piece(palm, cone, 'black', 0, .29, 0, .3, .58, .3).rotation.z = Math.PI;
    piece(palm, cylinder, 'khakiDark', 0, .79, 0, .036, .58, .036);
    for (let i = 0; i < 10; i++) {
      const branch = group(palm, 0, 1.05, 0);
      branch.rotation.y = i * Math.PI * .72;
      branch.rotation.z = Math.sin(i*2.7)*.4;
      sphere(branch, 'plant', .27, .12, 0, .42, .052, .118).rotation.z = .3 + (i % 3) * .17;
    }
    const entryLight = new T.PointLight(0x87ff40, 32, 6, 2);
    entryLight.position.set(.35, 3.5, 1.3);
    entrance.add(entryLight);

    const runner = window.makeBoyberryRunner(T, scene, window.boyberryRunnerReference);
    const powerVisuals = window.makeBoyberryPowerVisuals(T, scene, runner);
    const chaser = window.makeTrakatra(T, scene, window.trakatraReference, window.trakatraFaceReference);
    const entities = group(scene);
    const pools = { kit: [], low: [], high: [], wall: [] };
    const kit = window.boyberryKitMesh;
    const kitGeometry = new T.BufferGeometry();
    kitGeometry.setAttribute('position',new T.Float32BufferAttribute(kit.position,3));
    kitGeometry.setAttribute('normal',new T.Float32BufferAttribute(kit.normal,3));
    kitGeometry.setAttribute('uv',new T.Float32BufferAttribute(kit.uv,2));
    kitGeometry.setIndex(kit.index);
    kitGeometry.translate(0,-.12,0);
    const kitTexture = new T.Texture(window.boyberryKitTexture);
    kitTexture.colorSpace = T.SRGBColorSpace;
    kitTexture.flipY = false;
    kitTexture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
    kitTexture.needsUpdate = true;
    const kitMaterial = new T.MeshStandardMaterial({
      map:kitTexture,emissiveMap:kitTexture,emissive:0xffffff,emissiveIntensity:.31,
      roughness:.88,side:T.DoubleSide
    });
    const liquidSphere=new T.SphereGeometry(1,12,8);
    const milkMaterial=new T.MeshStandardMaterial({
      color:0xfff9ed,emissive:0xd9e6e9,emissiveIntensity:.36,roughness:.27
    });
    const nozzleLamp=new T.MeshBasicMaterial({color:0xffd77e});
    const dangerRing=new T.RingGeometry(.72,1,28);
    const dangerMaterial=new T.MeshBasicMaterial({color:0xffd484,transparent:true,opacity:.65,depthWrite:false,side:T.DoubleSide});

    function makeMilkNozzle(prop){
      box(prop,'steel',0,.088,0,.62,.176,.52);
      box(prop,'black',0,.66,0,.53,1.20,.46);
      box(prop,'steel',0,.69,0,.30,1.19,.33);
      box(prop,milkMaterial,0,.83,.225,.315,.68,.028);
      box(prop,'mint',0,.82,.253,.34,.055,.028);
      const barrel=group(prop);
      box(barrel,'pillar',0,0,.075,.36,.33,.32);
      const tube=piece(barrel,cylinder,'steel',0,0,.29,.118,.37,.118);
      tube.rotation.x=Math.PI/2;
      const lamp=piece(barrel,liquidSphere,nozzleLamp,0,0,.48,.102,.102,.066);
      const marker=piece(prop,dangerRing,dangerMaterial,0,.023,0,.63,.63,1);
      marker.rotation.x=-Math.PI/2;
      prop.userData.aim=(dx,y,dz,width,charge)=>{
        barrel.position.y=y;
        barrel.rotation.y=Math.atan2(dx,dz)+.12*Math.sin(charge*Math.PI*2)*(1-charge);
        lamp.visible=charge>0;
        lamp.scale.setScalar(.068+charge*.086);
        marker.visible=charge>0;
        marker.position.set(dx,.023,dz);
        const radius=width*(.77+.57*charge);
        marker.scale.set(radius,radius,1);
      };
    }

    function makeMilkShot(prop){
      const main=piece(prop,liquidSphere,milkMaterial,0,0,0,.235,.215,.40);
      const tail=[[-.12,.025,-.36],[.14,.11,-.52],[-.072,-.12,-.64],[.08,.04,-.83]].map(([x,y,z],i)=>{
        const r=.075-i*.012;
        return {x,y,z,drop:piece(prop,liquidSphere,milkMaterial,x,y,z,r,r,r*1.25)};
      });
      prop.userData.flow=age=>{
        main.scale.y=.20+.028*Math.sin(age*21);
        for(const [i,{x,y,z,drop}] of tail.entries()){
          drop.position.set(x+Math.sin(age*18+i)*.055,y-age*(.21+i*.09),z-age*.27);
        }
      };
    }

    function takeProp(type, variant) {
      const style = type === 'high' && variant === 'barrier' ? 'ribbon' : variant;
      const key = style ? type+'/'+style : type;
      const pool = pools[key] ||= [];
      const recycled = pool.pop();
      if (recycled) {
        recycled.visible = true;
        return recycled;
      }
      const prop = group(entities);
      prop.userData.pool = key;
      const hit = style ? club.obstacle(prop,style) : 0;
      if (hit) {
        if(type==='mobile'){
          piece(prop,cylinder,'movingSignal',0,.025,0,1.55,.034,1.55);
        }
        prop.userData.hitRadius = hit;
        return prop;
      }
      if (type === 'milk-nozzle') {
        makeMilkNozzle(prop);
      } else if (type === 'milk-shot') {
        makeMilkShot(prop);
      } else if (type === 'kit') {
        piece(prop,kitGeometry,kitMaterial,0,0,0,3.2,3.2,3.2);
      } else if (type === 'low') {
        for (const x of [-.85, .85]) box(prop, 'steel', x, .39, 0, .15, .78, .68);
        box(prop, 'seat', 0, .78, 0, 2.16, .21, .91);
        box(prop, 'acid', 0, .787, .465, 2.11, .048, .028);
        box(prop, 'mint', 0, .892, .425, 2.11, .018, .027);
        for (const x of [-.67, .67]) box(prop, 'greenDull', x, .575, .367, .28, .10, .032).rotation.z = x * -.6;
      } else if (type === 'high') {
        for (const x of [-1.07, 1.07]) {
          box(prop, 'steel', x, .83, 0, .13, 1.66, .32);
          box(prop, 'seat', x, 1.51, 0, .24, .32, .38);
          box(prop, 'red', x, 1.55, .205, .14, .085, .026);
        }
        box(prop, 'red', 0, 1.49, 0, 2.04, .093, .105);
        box(prop, 'redCore', 0, 1.49, .06, 2.04, .032, .023);
        box(prop, new T.MeshBasicMaterial({ color: 0xff2460, transparent: true, opacity: .21, depthWrite: false }),
          0, 1.49, 0, 2.045, .24, .22);
      } else {
        box(prop, 'pillar', 0, 1.48, 0, 2.12, 2.96, .91);
        box(prop, 'recess', 0, 1.48, .47, 1.83, 2.68, .06);
        for (const x of [-.918, .918]) box(prop, 'green', x, 1.47, .52, .035, 2.72, .036);
        for (const y of [1.1, 1.46, 1.82]) {
          box(prop, 'red', -.21, y, .528, .47, .075, .027).rotation.z = .48;
          box(prop, 'red', .21, y, .528, .47, .075, .027).rotation.z = -.48;
        }
      }
      return prop;
    }

    function releaseProp(type, prop) {
      prop.visible = false;
      pools[prop.userData.pool || type].push(prop);
    }

    const previewProps = [
      ['kit', 0, -8.3], ['kit', 0, -10.7], ['kit', 0, -13.1],
      ['low', -1, -15], ['high', 0, -24], ['wall', 1, -30]
    ].map(([type, lane, z]) => {
      const prop = takeProp(type);
      prop.position.set(LANES[lane + 1], type === 'kit' ? 1 : 0, z);
      return { type, prop };
    });

    const presets = {
      low: { ratio:.76, reflection:.21, interval:7, rooms:5, nearEffects:0, dancers:1, glow:false, beams:false },
      medium: { ratio:.86, reflection:.26, interval:6, rooms:5, nearEffects:1, dancers:2, glow:true, beams:true },
      high: { ratio:1.5, reflection:.47, interval:2, rooms:6, nearEffects:2, dancers:3, glow:true, beams:true },
      ultra: { ratio:2, reflection:.62, interval:1, rooms:7, nearEffects:2, dancers:3, glow:true, beams:true }
    };
    let quality = presets[innerWidth < 650 ? 'low' : 'medium'];
    function resize() {
      camera.aspect = Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,quality.ratio));
      renderer.setSize(window.innerWidth,window.innerHeight);
      renderer.getDrawingBufferSize(renderSize);
      const scale = Math.min(quality.reflection,quality === presets.ultra ? 1024/renderSize.x : 720/renderSize.x);
      reflection.setSize(Math.max(1,Math.round(renderSize.x*scale)),Math.max(1,Math.round(renderSize.y*scale)));
    }
    function setQuality(name) {
      quality = presets[name] || quality;
      resize();
      lastMode = undefined;
      previousChunk = undefined;
    }
    window.addEventListener('resize',resize);
    resize();

    let frame = 0;
    let lastMode;
    function draw(state, time) {
      const title = state.mode === 'menu' || state.mode === 'over';
      const intro = state.mode === 'intro';
      const ease = intro ? state.intro*state.intro*(3-2*state.intro) : 1;
      const portrait = camera.aspect < 1;
      const titlePhase = time * .0023;
      entrance.visible = title || intro && state.intro<.65;
      previewProps.forEach(({ type, prop }, index) => {
        prop.visible = title;
        if (type === 'kit') prop.rotation.y = .74*Math.sin(titlePhase + index*.4);
      });
      const distance = title ? 17 : intro ? 17*(1-ease) : state.distance;
      const chunk = Math.floor(distance/SPAN);
      const advance = distance%SPAN;
      putRooms(title ? menuRoute : state.route || menuRoute,chunk);
      tunnel.position.z = advance;
      floorMaterial.uniforms.travel.value = distance;
      floorMaterial.uniforms.advance.value = advance;
      const room = zones[rooms[1]];
      const beat = state.reducedFlashes ? 0 : (state.beat || 0)*.62;
      const night = rooms[1]==='neon' || rooms[1]==='stairs' || rooms[1]==='street';
      const event = !state.reducedFlashes && state.clubEvent > 0;
      point.color.setHex(room.accent);
      point.intensity = (night ? 57 : 77) + beat*40;
      point.position.z = -5.3+(state.reducedFlashes ? 0 : Math.sin(time*.001)*2.1);
      greenPoint.color.setHex(room.light);
      greenPoint.intensity = (night ? 53 : 69) + beat*25 + (event ? 13 : 0);
      scene.fog.color.lerp(hazeColors[rooms[1]],.085);
      scene.background.copy(scene.fog.color);
      effects.update(rooms,advance,time*.001,beat,quality,event,state.reducedFlashes);
      if (title) {
        camera.fov = portrait ? 54 : 51;
        camera.position.set(portrait ? 2.5 : .2, portrait ? 3.0 : 2.93, 10.1);
        viewTarget.set(portrait ? 3.01 : .46, portrait ? 1.66 : 2.67, -4.8);
        runner.root.position.set(portrait ? 1.18 : 1.42, 0, portrait ? .10 : 2.38);
        runner.root.rotation.set(0, Math.atan2(
          runner.root.position.x-camera.position.x, runner.root.position.z-camera.position.z
        )+.13, 0);
        runner.pose(titlePhase,0,false,true,state.mode==='over');
        chaser.root.scale.setScalar(1.34);
        chaser.root.position.set(portrait ? 3.30 : 3.55, portrait ? .32 : 0, portrait ? 2.1 : 3.08);
        chaser.root.rotation.y = Math.atan2(
          chaser.root.position.x - camera.position.x,
          chaser.root.position.z - camera.position.z
        );
        chaser.pose(titlePhase, 'portrait');
      } else {
        const shake = state.reducedMotion ? 0 : state.shake*framing.shake;
        const offset = state.cameraX;
        const turbo = state.reducedMotion ? 0 : (state.powerTurbo || 0);
        // El techo del club está a 6,92 m. Seguimos al corredor en vuelo
        // elevando la mirada, sin atravesar el techo con la cámara.
        const lift = state.reducedMotion ? 0 : Math.min(.38,state.y*.15);
        camera.fov = (portrait ? framing.mobileFov : framing.fov) + (state.reducedMotion ? 0 : .85*state.shake+6*turbo);
        camera.position.set(offset*.50+Math.sin(time*.078)*shake,framing.height+lift,framing.back+.38*turbo);
        viewTarget.set(offset*.28,framing.lookHeight+Math.min(1.6,state.y*.48),-framing.lookAhead-1.3*turbo);
        if(intro){
          introCamera.set(portrait ? 2.5 : .2,portrait ? 3.0 : 2.93,10.1);
          introTarget.set(portrait ? 3.01 : .46,portrait ? 1.66 : 2.67,-4.8);
          camera.position.lerp(introCamera,1-ease);
          viewTarget.lerp(introTarget,1-ease);
        }
        runner.root.position.set(state.x, state.y, 0);
        runner.root.rotation.set(state.impact ? -.11*state.impact/.22 : 0,state.turn*-.16,state.turn*-.13);
        runner.pose(state.stride, state.crouch, state.y > .05);
        chaser.root.scale.setScalar(1.02);
        chaser.root.position.set(state.chaserX, 0, state.chaserZ);
        chaser.root.rotation.set(0, Math.sin(state.stride*.5)*.11, 0);
        chaser.pose(state.stride*.96 + .8, 'run');
        if(intro){
          const travel=1-ease;
          runner.root.position.x+=(portrait ? 1.18 : 1.42)*travel;
          runner.root.position.z+=(portrait ? .10 : 2.38)*travel;
          runner.root.rotation.y=Math.PI*travel;
          chaser.root.position.x+=((portrait ? 3.30 : 3.55)-state.chaserX)*travel;
          chaser.root.position.y+=(portrait ? .32 : 0)*travel;
          chaser.root.position.z+=((portrait ? 2.1 : 3.08)-state.chaserZ)*travel;
          chaser.root.rotation.y=Math.PI*travel;
          chaser.root.scale.setScalar(1.02+.32*travel);
        }
      }
      runnerShadow.position.set(runner.root.position.x,.013,runner.root.position.z);
      chaserShadow.position.set(chaser.root.position.x,.013,chaser.root.position.z);
      camera.updateProjectionMatrix();
      camera.lookAt(viewTarget);
      if (frame++ % quality.interval === 0 || lastMode !== state.mode) {
        floor.visible = false;
        effectLayer.visible=quality===presets.ultra;
        runnerShadow.visible=false;
        chaserShadow.visible=false;
        mirror.fov = camera.fov;
        mirror.aspect = camera.aspect;
        mirror.updateProjectionMatrix();
        mirror.position.copy(camera.position);
        mirror.position.y *= -1;
        mirrorTarget.copy(viewTarget);
        mirrorTarget.y *= -1;
        mirror.lookAt(mirrorTarget);
        renderer.setRenderTarget(reflection);
        renderer.render(scene, mirror);
        renderer.setRenderTarget(null);
        floor.visible = true;
        effectLayer.visible=true;
        runnerShadow.visible=true;
        chaserShadow.visible=true;
      }
      lastMode = state.mode;
      renderer.render(scene, camera);
    }

    return {
      LANES, takeProp, releaseProp, draw, setChaserSkin: chaser.setSkin,
      setRunnerSkin: runner.setSkin, setQuality, powerVisuals,
      // Solo lecturas: métricas y anclajes para las comprobaciones del juego.
      runner,
      metrics() { return { calls:renderer.info.render.calls, triangles:renderer.info.render.triangles,
        geometries:renderer.info.memory.geometries, textures:renderer.info.memory.textures }; }
    };
  };
})();
