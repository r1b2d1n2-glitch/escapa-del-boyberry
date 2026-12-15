(() => {
  // Coordenadas medidas sobre la referencia frontal. La profundidad se modela
  // con secciones elípticas y una malla articulada para la carrera.
  const CENTER = 488;
  const GROUND = 1495;
  const UNIT = .00216;
  const SLICES = 32;
  const TORSO_SLICES = 56;
  const HEAD_SLICES = 48;

  const bump = (offset, width) => Math.exp(-((offset / width) ** 2));
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const SHOULDER_SHIFT = 40 * UNIT;

  // Interpola el contorno entre las medidas de la referencia sin picos en las uniones.
  function refineRings(rows, maxStep) {
    const refined = [];
    for (let index = 0; index < rows.length - 1; index++) {
      const a = rows[index];
      const b = rows[index+1];
      const before = rows[Math.max(0,index-1)];
      const after = rows[Math.min(rows.length-1,index+2)];
      const span = b[0]-a[0];
      const steps = Math.ceil(span/maxStep);
      for (let step = 0; step < steps; step++) {
        const t = step/steps;
        const t2 = t*t;
        const t3 = t2*t;
        const values = [a[0]+span*t];
        for (let field = 1; field <= 4; field++) {
          const first = a[field] || 0;
          const second = b[field] || 0;
          const firstSlope = (second-(before[field] || 0))*span/(b[0]-before[0]);
          const secondSlope = ((after[field] || 0)-first)*span/(after[0]-a[0]);
          const value = (2*t3-3*t2+1)*first + (t3-2*t2+t)*firstSlope +
            (-2*t3+3*t2)*second + (t3-t2)*secondSlope;
          values.push(clamp(value,Math.min(first,second),Math.max(first,second)));
        }
        refined.push(values);
      }
    }
    refined.push(rows.at(-1));
    return refined;
  }

  function muscleDimensions(part, y) {
    if (part === 'torso') {
      const ribs = bump(y - 386, 133);
      const neck = bump(y - 276, 54);
      const waist = clamp((670-y)/92,0,1);
      return { width: 1 + waist*(.38*ribs + .15*neck), depth: 1 + waist*(.35*ribs + .08*neck) };
    }
    if (part === 'upperArm') {
      const deltoid = bump(y - 374, 74);
      const biceps = bump(y - 447, 73);
      return { width: 1 + .43*deltoid + .26*biceps, depth: 1 + .38*deltoid + .31*biceps };
    }
    if (part === 'lowerArm') {
      const forearm = bump(y - 620, 104);
      return { width: 1+.28*forearm, depth: 1+.25*forearm };
    }
    if (part === 'thigh' || part === 'lowerLeg' || part === 'shin') {
      const thigh = part === 'thigh';
      const mass = thigh ? bump(y - 896, 138) : bump(y - 1177, 91);
      return { width: 1+.19*mass, depth: 1+(thigh ? .26 : .21)*mass };
    }
    return { width: 1, depth: 1 };
  }

  function chestProfile(x, y, facing) {
    const side = Math.abs(x-CENTER);
    const pec = 45 * bump(side - 81,56) * bump(y - 392,61);
    const pecLine = 10 * bump(side - 73,69) * bump(y - 455,25);
    const sternum = 12 * bump(side,17) * bump(y - 402,57);
    const abs = 14 * bump(side - 34,29) * (
      bump(y-495,25) + .91*bump(y-540,25) + .67*bump(y-582,26)
    );
    return facing*facing * (pec - pecLine - sternum + abs);
  }

  function backProfile(x, y, facing) {
    const side = Math.abs(x - CENTER);
    const rear = clamp((-facing - .06) / .62, 0, 1);
    const fade = clamp((655 - y) / 80, 0, 1) * rear * rear;
    const trapezius = bump(side - (19 + (y - 276) * .35), 43) * bump(y - 329, 73);
    const scapula = bump(side - (82 - (y - 380) * .21), 34) * bump(y - 387, 46);
    const latCenter = 113 - (y - 412) * .34;
    const lat = bump(side - latCenter, 45) * bump(y - 459, 103);
    const rearDelt = bump(side - 145, 33) * bump(y - 351, 53);
    const lowerBack = bump(side - 25, 16) * bump(y - 555, 109);
    const spine = bump(side, 13) * bump(y - 454, 163);
    const scapulaFold = bump(side - (68 - (y - 424) * .28), 18) * bump(y - 426, 49);
    return {
      depth: fade * (33*trapezius + 30*scapula + 47*lat + 22*rearDelt + 23*lowerBack - 23*spine - 18*scapulaFold),
      width: Math.sign(x - CENTER) * fade * (8*rearDelt + 12*lat),
      shade: fade * (.09*trapezius + .07*scapula + .12*lat + .055*lowerBack - .19*spine - .085*scapulaFold)
    };
  }

  const torso = [
    [235, 454, 522, 40, 28], [252, 447, 531, 50, 16], [271, 409, 568, 55, 9],
    [296, 366, 616, 69, 2], [322, 331, 643, 85], [356, 312, 665, 100],
    [392, 327, 650, 114], [422, 332, 645, 117], [457, 345, 631, 105],
    [490, 357, 618, 95], [529, 370, 606, 86], [564, 373, 606, 88],
    [590, 368, 609, 89], [625, 366, 606, 83], [652, 365, 609, 82],
    [667, 361, 612, 87], [692, 350, 625, 91], [729, 341, 632, 91],
    [765, 335, 640, 78], [790, 329, 647, 63], [812, 344, 631, 48],
    [830, 438, 539, 40]
  ];
  // El retrato de la cara tiene sus propias proporciones y coordenadas UV.
  const PORTRAIT_X = 221;
  const PORTRAIT_TOP = 43;
  const HEAD_TOP = 21;
  const FACE_WIDTH = .79;
  const FACE_HEIGHT = .81;
  const head = [
    [44, 202, 238, 21, 14], [52, 181, 262, 43, 13],
    [62, 157, 276, 56, 12], [76, 142, 288, 68, 11],
    [95, 132, 301, 76, 9], [117, 132, 306, 75, 8],
    [142, 133, 306, 73, 9], [164, 133, 308, 72, 9],
    [184, 128, 315, 74, 11], [207, 129, 316, 74, 12],
    [226, 130, 314, 70, 13], [244, 145, 299, 68, 15],
    [266, 149, 291, 66, 16], [286, 159, 281, 65, 20],
    [306, 174, 270, 62, 24], [321, 188, 254, 58, 31],
    [334, 197, 247, 41, 40]
  ].map(([y, left, right, depth, centerZ]) => [
    HEAD_TOP + (y-PORTRAIT_TOP)*FACE_HEIGHT,
    CENTER + (left-PORTRAIT_X)*FACE_WIDTH,
    CENTER + (right-PORTRAIT_X)*FACE_WIDTH,
    depth, centerZ
  ]);
  const limbs = [
    {
      shoulder: [338, 360], elbow: [284, 549], hip: [403, 752], knee: [376, 1076], ankle: [346, 1388],
      upperArm: [
        [312, 325, 360, 24], [328, 301, 378, 38], [352, 278, 381, 54],
        [382, 272, 378, 57], [412, 274, 365, 54], [440, 265, 352, 50],
        [467, 256, 344, 49], [493, 253, 335, 46],
        [522, 249, 324, 43], [552, 246, 317, 35], [571, 242, 306, 30]
      ],
      lowerArm: [
        [529, 264, 314, 28], [550, 251, 310, 35], [573, 239, 313, 42],
        [600, 232, 308, 44], [634, 224, 302, 43], [660, 225, 293, 38],
        [700, 229, 285, 31], [734, 231, 276, 27], [763, 225, 271, 25],
        [786, 228, 286, 28], [813, 228, 296, 30], [841, 229, 301, 28],
        [867, 236, 302, 23], [885, 251, 294, 19], [900, 279, 298, 13],
        [908, 292, 296, 4]
      ],
      upperLeg: [
        [728, 348, 485, 55], [762, 334, 489, 72], [795, 326, 489, 75],
        [829, 321, 477, 78], [864, 316, 474, 75], [897, 323, 467, 70],
        [915, 324, 459, 68], [950, 330, 452, 65], [986, 343, 439, 62],
        [1030, 352, 430, 51], [1067, 352, 421, 43], [1092, 344, 416, 42]
      ],
      lowerLeg: [
        [1053, 357, 411, 37], [1078, 348, 417, 43], [1100, 335, 416, 43],
        [1135, 310, 411, 53], [1170, 303, 402, 57], [1205, 307, 393, 52],
        [1244, 319, 381, 45], [1288, 321, 372, 33], [1333, 326, 368, 26],
        [1370, 320, 377, 28], [1401, 319, 377, 27]
      ],
      foot: [
        [1371, 324, 371, 27], [1396, 319, 375, 28], [1424, 311, 377, 41, -11],
        [1448, 293, 376, 54, -24], [1470, 280, 373, 60, -35],
        [1485, 281, 366, 48, -44], [1494, 300, 361, 29, -59],
        [1498, 325, 353, 11, -67]
      ]
    },
    {
      shoulder: [638, 360], elbow: [687, 549], hip: [572, 752], knee: [592, 1081], ankle: [621, 1388],
      upperArm: [
        [312, 616, 663, 26], [328, 601, 680, 40], [352, 601, 700, 54],
        [382, 602, 708, 57], [413, 621, 707, 55], [443, 624, 720, 51],
        [475, 631, 726, 50], [502, 643, 729, 47],
        [528, 652, 728, 41], [555, 669, 733, 36], [575, 677, 735, 31]
      ],
      lowerArm: [
        [532, 658, 714, 29], [556, 666, 731, 35], [579, 673, 738, 41],
        [610, 674, 746, 45], [638, 680, 751, 43], [669, 686, 751, 39],
        [703, 695, 749, 34], [738, 701, 744, 27], [764, 705, 747, 25],
        [787, 686, 746, 29], [816, 676, 744, 31], [842, 668, 742, 27],
        [867, 668, 728, 21], [886, 676, 711, 17], [903, 673, 692, 10],
        [908, 675, 679, 4]
      ],
      upperLeg: [
        [728, 490, 626, 55], [762, 488, 639, 72], [795, 490, 646, 75],
        [829, 495, 650, 77], [864, 502, 652, 76], [898, 505, 650, 70],
        [916, 513, 642, 68], [951, 520, 637, 65], [989, 533, 630, 60],
        [1026, 544, 616, 52], [1066, 552, 621, 45], [1095, 553, 632, 43]
      ],
      lowerLeg: [
        [1055, 554, 615, 38], [1081, 552, 628, 45], [1105, 546, 637, 46],
        [1140, 547, 651, 54], [1170, 550, 659, 57], [1203, 559, 652, 51],
        [1244, 576, 642, 42], [1288, 590, 637, 35], [1333, 598, 634, 26],
        [1370, 596, 647, 28], [1401, 594, 647, 27]
      ],
      foot: [
        [1371, 602, 642, 27], [1397, 595, 646, 29], [1424, 580, 652, 40, -10],
        [1448, 578, 668, 53, -24], [1470, 577, 688, 59, -35],
        [1485, 582, 686, 49, -42], [1496, 590, 670, 31, -57],
        [1499, 597, 638, 11, -65]
      ]
    }
  ];

  window.makeTrakatra = function (T, scene, reference, faceReference) {
    const palette = {
      skin: new T.Color(0xbf8166),
      hair: new T.Color(0x30231f),
      shorts: new T.Color(0x27252a),
      belt: new T.Color(0x343238)
    };
    function referenceTexture(image) {
      const map = new T.Texture(image);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;
      return map;
    }

    const material = new T.MeshStandardMaterial({
      map: referenceTexture(reference), vertexColors: true, roughness: .87
    });
    // La textura aporta el relieve frontal y los rasgos. La piel comparte
    // pigmento y luz de relleno en todas las partes del personaje.
    material.onBeforeCompile = shader => {
      shader.uniforms.chaserSkinTone = { value: palette.skin };
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        attribute float refWeight;
        attribute float skinBlend;
        varying float vRefWeight;
        varying float vSkinBlend;`
      ).replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRefWeight = refWeight;
        vSkinBlend = skinBlend;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform vec3 chaserSkinTone;
        varying float vRefWeight;
        varying float vSkinBlend;`
      ).replace(
        '#include <map_fragment>',
        `const vec3 luminanceWeights = vec3(0.2126, 0.7152, 0.0722);
        vec3 referenceColor = texture2D(map, vMapUv).rgb;
        float luminance = dot(referenceColor, luminanceWeights);
        float bodySkin = smoothstep(0.82, 0.98, vSkinBlend);
        float warmDetail = smoothstep(0.03, 0.10, referenceColor.r-referenceColor.g);
        float faceSkin = warmDetail * smoothstep(0.07, 0.18, luminance);
        float skinMask = vSkinBlend * mix(faceSkin, 1.0, bodySkin);
        float photoRelief = clamp(pow(luminance / 0.326, 0.38), 0.72, 1.24);
        float relief = mix(photoRelief, clamp(photoRelief, 0.92, 1.08), bodySkin);
        vec3 matchedTexture = mix(referenceColor * 0.84, chaserSkinTone * relief, skinMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, matchedTexture, vRefWeight);`
      ).replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(referenceColor * vRefWeight * 0.14,
          chaserSkinTone * 0.13, vSkinBlend);`
      ).replace(
        '#include <opaque_fragment>',
        `float litLuminance = dot(outgoingLight, luminanceWeights);
        vec3 litSkin = chaserSkinTone * (litLuminance / dot(chaserSkinTone, luminanceWeights));
        float toneBlend = vSkinBlend * mix(1.0, faceSkin, vRefWeight * (1.0-bodySkin));
        outgoingLight = mix(outgoingLight, litSkin, toneBlend * 0.88);
        #ifdef TRAKATRA_FACE
          outgoingLight = mix(outgoingLight, referenceColor * 1.02, vRefWeight * 0.44);
        #endif
        #include <opaque_fragment>`
      );
    };
    const headMaterial = material.clone();
    headMaterial.map = referenceTexture(faceReference);
    headMaterial.defines = { ...headMaterial.defines, TRAKATRA_FACE: 1 };
    headMaterial.onBeforeCompile = material.onBeforeCompile;

    function attach(parent, x, y, parentX = CENTER, parentY = GROUND) {
      const node = new T.Group();
      node.position.set((parentX - x) * UNIT, (parentY - y) * UNIT, 0);
      parent.add(node);
      return node;
    }

    const fittedGeometries = new Map();
    function shell(node, rows, pivot, type = 'skin', fit = null) {
      if (fit && fittedGeometries.has(fit.key)) {
        const mesh = new T.Mesh(fittedGeometries.get(fit.key), fit.material);
        node.add(mesh);
        return mesh;
      }
      const positions = [], uv = [], colors = [], weights = [], skinBlend = [], indices = [];
      const [originX, originY] = pivot;
      const padding = fit?.padding || 0;
      const isHead = type === 'head';
      const rings = refineRings(rows,isHead ? 6 : 11);
      const span = rings.at(-1)[0]-rings[0][0];
      const isTorso = type === 'torso' || type === 'coveredTorso' || fit?.part === 'torso';
      const isUpperArm = type === 'upperArm' || fit?.part === 'upperArm';
      const part = isTorso ? 'torso' : ['upperLeg','coveredLeg'].includes(type) ? 'thigh' : (fit?.part || type);
      const slices = isHead ? HEAD_SLICES : isTorso ? TORSO_SLICES : SLICES;

      rings.forEach(([y, left, right, depth, centerZ = 0], row) => {
        const { width, depth: thickness } = muscleDimensions(part, y);
        const midline = isTorso ? CENTER : (left+right)/2;
        for (let side = 0; side < slices; side++) {
          const angle = side * Math.PI * 2 / slices - (fit ? Math.PI : 0);
          const front = Math.cos(angle);
          const x = (left + right) / 2 + ((right-left)/2 + padding) * Math.sin(angle);
          const nose = isHead && front > 0
            ? 15 * front*front * bump(x-490,20) * bump(y-158,25)
            : 0;

          // Los volúmenes del torso y el deltoides posterior comparten perfil con las prendas.
          const back = isTorso && front < 0 ? backProfile(x, y, front) : null;
          const chest = isTorso && front > 0 ? chestProfile(x, y, front) : 0;
          const armRelief = isUpperArm && front < 0
            ? front * front * (18 * bump(y - 371, 55) + 10 * bump(y - 466, 67))
            : 0;
          positions.push(
            (originX - midline - (x-midline)*width - (back?.width || 0)) * UNIT,
            (originY - y) * UNIT,
            (centerZ - front * (depth+padding)*thickness - nose - chest + (back?.depth || 0) + armRelief) * UNIT
          );
          const inset = Math.min(7, (right - left) * .12);
          if (fit) uv.push(side/slices, 1-(y-rings[0][0])/span);
          else if (isHead) uv.push(
            (PORTRAIT_X + (clamp(x,left+inset,right-inset)-CENTER)/FACE_WIDTH)/faceReference.width,
            1-(PORTRAIT_TOP+(y-HEAD_TOP)/FACE_HEIGHT)/faceReference.height
          );
          else uv.push(clamp(x, left + inset, right - inset) / reference.width, 1 - y / reference.height);
          const skinOnly = type === 'coveredTorso' ? clamp((660 - y) / 30, 0, 1) :
            type === 'coveredLeg' ? clamp((y - 919) / 29, 0, 1) : 1;
          const weight = clamp(front / .72, 0, 1) * skinOnly;
          weights.push(weight * weight * (3 - 2 * weight));
          let shade = 'skin';
          if (isHead && y < (front < 0 ? 144 : 80 + 20*bump(Math.abs(x-CENTER)-56,20))) shade = 'hair';
          if (type === 'torso' && y >= 667) shade = y < 710 ? 'belt' : 'shorts';
          if (type === 'upperLeg' && y <= 897) shade = 'shorts';
          skinBlend.push(shade === 'skin' ? (isHead ? .8 : 1) : 0);
          const color = palette[shade];
          const shading = 1 + (back?.shade || 0);
          colors.push(color.r * shading, color.g * shading, color.b * shading);

          if (row < rings.length - 1) {
            const a = row * slices + side;
            const b = row * slices + (side + 1) % slices;
            const c = a + slices;
            const d = b + slices;
            if ((row + side) % 2) indices.push(a, c, d, a, d, b);
            else indices.push(a, c, b, b, c, d);
          }
        }
      });

      // Cierran los extremos de cada volumen evitando huecos al girar las articulaciones.
      for (let side = 1; side < slices - 1; side++) {
        const last = (rings.length - 1) * slices;
        indices.push(0, side, side + 1, last, last + side + 1, last + side);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geometry.setAttribute('refWeight', new T.Float32BufferAttribute(weights, 1));
      geometry.setAttribute('skinBlend', new T.Float32BufferAttribute(skinBlend, 1));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      if (fit) fittedGeometries.set(fit.key, geometry);
      const mesh = new T.Mesh(geometry, fit?.material || (isHead ? headMaterial : material));
      node.add(mesh);
      return mesh;
    }

    const root = attach(scene, CENTER, GROUND);
    const body = attach(root, CENTER, GROUND);
    const originalTorso = shell(body, torso, [CENTER, GROUND], 'torso');
    const skinTorsoRows = torso.map(([y, left, right, depth, z]) => {
      if (y < 650) return [y, left, right, depth, z];
      const taper = y > 790 ? 18 : 9;
      return [y, left+taper, right-taper, depth*.88, z];
    });
    const skinTorso = shell(body, skinTorsoRows, [CENTER, GROUND], 'coveredTorso');
    skinTorso.visible = false;
    const headPivot = [CENTER, 248];
    const headJoint = attach(body, ...headPivot);
    shell(headJoint, head, headPivot, 'head');

    const joints = limbs.map((limb, index) => {
      const side = index === 0 ? 1 : -1;
      const upperArm = attach(body, ...limb.shoulder);
      upperArm.position.x += side * SHOULDER_SHIFT;
      const forearm = attach(upperArm, ...limb.elbow, ...limb.shoulder);
      const hip = attach(body, ...limb.hip);
      const knee = attach(hip, ...limb.knee, ...limb.hip);
      const foot = attach(knee, ...limb.ankle, ...limb.knee);
      shell(upperArm, limb.upperArm, limb.shoulder, 'upperArm');
      shell(forearm, limb.lowerArm, limb.elbow, 'lowerArm');
      const originalThigh = shell(hip, limb.upperLeg, limb.hip, 'upperLeg');
      const skinThighRows = limb.upperLeg.map(([y,left,right,depth,z]) => (
        y < 900 ? [y,left+8,right-7,depth*.84,z] : [y,left,right,depth,z]
      ));
      const skinThigh = shell(hip, skinThighRows, limb.hip, 'coveredLeg');
      skinThigh.visible = false;
      shell(knee, limb.lowerLeg, limb.knee, 'lowerLeg');
      shell(foot, limb.foot, limb.ankle);
      return { upperArm, forearm, hip, knee, foot, originalThigh, skinThigh, skinThighRows, side, index };
    });

    function pose(phase, mode) {
      if (mode === 'portrait') {
        body.position.y = Math.sin(phase * .42) * .016;
        body.rotation.set(0, 0, 0);
        headJoint.rotation.set(.012, Math.sin(phase * .34) * .029, -.009);
        for (const { upperArm, forearm, hip, knee, foot, side } of joints) {
          upperArm.rotation.set(.036, 0, side * .14);
          forearm.rotation.x = .14;
          hip.rotation.x = 0;
          knee.rotation.x = 0;
          foot.rotation.x = 0;
        }
        return;
      }

      const stride = Math.sin(phase);
      body.position.y = .076 * Math.abs(stride);
      body.rotation.set(.12, stride * .11, stride * .034);
      headJoint.rotation.set(-.087, -stride * .09, 0);
      for (const { upperArm, forearm, hip, knee, foot, side } of joints) {
        const swing = stride * side;
        upperArm.rotation.set(-swing * .80 - .12, 0, side * .17);
        forearm.rotation.x = .92 + .28 * Math.max(0, -swing);
        hip.rotation.x = swing * .82;
        knee.rotation.x = -.14 - .85 * Math.max(0, swing);
        foot.rotation.x = -.5 * hip.rotation.x - .58 * knee.rotation.x;
      }
    }

    let activeSkin;
    let removeWardrobe;
    function fitCloth(parent, part, first, last, padding, material, limbIndex = 0) {
      const limb = limbs[limbIndex];
      const [rows, pivot] = {
        pelvis: [skinTorsoRows, [CENTER,GROUND]], torso: [torso,[CENTER,GROUND]],
        thigh: [joints[limbIndex].skinThighRows, limb.hip], shin: [limb.lowerLeg,limb.knee],
        upperArm: [limb.upperArm,limb.shoulder], lowerArm: [limb.lowerArm,limb.elbow]
      }[part];
      function at(y) {
        if (y <= rows[0][0]) return rows[0];
        if (y >= rows.at(-1)[0]) return rows.at(-1);
        const index = rows.findIndex(row => row[0] >= y);
        const [lower, upper] = [rows[index-1], rows[index]];
        const mix = (y-lower[0])/(upper[0]-lower[0]);
        return [y,...[1,2,3,4].map(i => (lower[i] || 0) + ((upper[i] || 0)-(lower[i] || 0))*mix)];
      }
      const start = Math.max(first,rows[0][0]);
      const end = Math.min(last,rows.at(-1)[0]);
      const range = [at(start), ...rows.filter(row => row[0]>start && row[0]<end), at(end)];
      const key = [part,first,last,padding,limbIndex].join('/');
      return shell(parent, range, pivot, 'skin', { key, part, padding, material });
    }

    function setSkin(skin) {
      if ((skin?.id || null) === (activeSkin?.id || null)) return;
      removeWardrobe?.();
      activeSkin = skin;
      const dressed = Boolean(skin);
      originalTorso.visible = !dressed;
      skinTorso.visible = dressed;
      for (const joint of joints) {
        joint.originalThigh.visible = !dressed;
        joint.skinThigh.visible = dressed;
      }
      removeWardrobe = dressed ? window.dressBoyberryChaser(T, {
        body, head: headJoint, joints, fitCloth,
        torsoDimensions: height => muscleDimensions('torso', GROUND-height/UNIT)
      }, skin) : null;
    }

    return { root, pose, setSkin };
  };
})();
