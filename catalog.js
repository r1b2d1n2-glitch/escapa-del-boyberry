(() => {
  const tiers = [
    { id: 'common', name: 'Común', price: 100, weight: 46, color: '#b5c5b9' },
    { id: 'rare', name: 'Rara', price: 250, weight: 28, color: '#59beff' },
    { id: 'epic', name: 'Épica', price: 500, weight: 15, color: '#d096ff' },
    { id: 'legend', name: 'Legendaria', price: 1000, weight: 8, color: '#ffc36a' },
    { id: 'myth', name: 'Mítica', price: 2500, weight: 3, color: '#ff83aa' }
  ];

  // Cada familia combina una prenda, una silueta de torso y accesorios.
  // Las cinco ediciones cambian el tejido, el remate de la prenda y el complemento.
  const families = [
    [
      ['Bóxer de pista', 'boxer', 'bare', 'stripe', 'wrist', '#174e4a'],
      ['Bóxer clásico', 'boxer', 'bare', 'check', 'collar', '#252b39'],
      ['Bóxer leopardo', 'boxer', 'bare', 'leopard', 'wrist', '#754422'],
      ['Bóxer marinero', 'brief', 'bare', 'wave', 'collar', '#133b74'],
      ['Calzoncillo Atlético', 'brief', 'bare', 'stripe', 'headband', '#1d5742'],
      ['Calzoncillo Eclipse', 'brief', 'bare', 'dots', 'glasses', '#3a263f'],
      ['Calzoncillo Dominó', 'brief', 'bare', 'check', 'wrist', '#303138'],
      ['Tanga Terminal', 'thong', 'bare', 'stripe', 'collar', '#29343a'],
      ['Tanga Tropic', 'thong', 'bare', 'leaf', 'flower', '#1b5038'],
      ['Tanga Anillo', 'thong', 'bare', 'diamonds', 'belt', '#5a283b'],
      ['Bañador Socorrista', 'swim', 'bare', 'stripe', 'visor', '#a5253d'],
      ['Bañador Pacífico', 'swim', 'bare', 'wave', 'wrist', '#136175'],
      ['Bañador Limón', 'swim', 'bare', 'leaf', 'glasses', '#426328'],
      ['Bañador Tiburón', 'swim', 'bare', 'zigzag', 'fin', '#3b536d'],
      ['Bañador Vóley', 'swim', 'tank', 'blocks', 'headband', '#263e82'],
      ['Short de calentamiento', 'sport', 'tank', 'stripe', 'wrist', '#30533b'],
      ['Short Retro', 'sport', 'bare', 'blocks', 'headband', '#6a333a'],
      ['Short Doble Fondo', 'cargo', 'tee', 'check', 'belt', '#37392a'],
      ['Chándal de barrio', 'track', 'tee', 'stripe', 'cap', '#203951'],
      ['Chándal Bosque', 'track', 'tank', 'leaf', 'headband', '#284a31'],
      ['Pijama Siesta', 'pants', 'pajama', 'dots', 'sleep', '#344b6b'],
      ['Pijama Sobremesa', 'pants', 'pajama', 'check', 'slippers', '#653748'],
      ['Pijama de verano', 'sport', 'pajama', 'stars', 'sleep', '#273c45'],
      ['Camiseta de sala', 'cargo', 'tee', 'blocks', 'cap', '#323640'],
      ['Delantal de barra', 'pants', 'apron', 'stripe', 'wrist', '#4b3929'],
      ['Turno de seguridad', 'cargo', 'vest', 'diamonds', 'glasses', '#22282a'],
      ['Club de ciclismo', 'biker', 'tank', 'triangles', 'visor', '#263c6a'],
      ['Lucha de barrio', 'biker', 'bare', 'zigzag', 'belt', '#632449'],
      ['Yoga al alba', 'track', 'tank', 'wave', 'flower', '#374f4b'],
      ['Corredor del parque', 'sport', 'tee', 'triangles', 'cap', '#264a68']
    ],
    [
      ['Atleta de neón', 'sport', 'tank', 'zigzag', 'visor', '#224a46'],
      ['Capitán de sala', 'pants', 'suit', 'diamonds', 'medal', '#212e45'],
      ['Bañador Arrecife', 'swim', 'bare', 'coral', 'snorkel', '#15546c'],
      ['Tanga Láser', 'thong', 'harness', 'zigzag', 'glasses', '#55274f'],
      ['Bóxer Cósmico', 'boxer', 'crop', 'stars', 'collar', '#303351'],
      ['Ciclista Circuito', 'biker', 'tank', 'circuit', 'visor', '#27514b'],
      ['Pijama Lunar', 'pants', 'pajama', 'stars', 'sleep', '#252e58'],
      ['Pijama de felpa', 'sport', 'hoodie', 'dots', 'slippers', '#714a60'],
      ['Mensajero Nocturno', 'cargo', 'vest', 'circuit', 'pack', '#33414c'],
      ['Pirata del vestuario', 'pants', 'suit', 'stripe', 'tricorn', '#692d35'],
      ['Gato callejero', 'cargo', 'hoodie', 'leopard', 'ears', '#443748'],
      ['Boxeador del sótano', 'sport', 'bare', 'blocks', 'gloves', '#622739'],
      ['Guardián de la cancha', 'sport', 'tee', 'check', 'medal', '#293c75'],
      ['Explorador del patio', 'cargo', 'vest', 'leaf', 'pack', '#435033'],
      ['DJ de relevo', 'biker', 'crop', 'wave', 'headphones', '#433366'],
      ['Chef de cierre', 'pants', 'apron', 'check', 'chef', '#56433b'],
      ['Patinador de azotea', 'cargo', 'hoodie', 'triangles', 'cap', '#3c3b55'],
      ['Botánico a medianoche', 'swim', 'tank', 'coral', 'flower', '#1a5340'],
      ['Monitor de aeróbic', 'brief', 'crop', 'zigzag', 'legwarmers', '#723659'],
      ['Conejo de club', 'boxer', 'harness', 'dots', 'rabbit', '#553b5c']
    ],
    [
      ['Buzo de Abisal', 'biker', 'armor', 'coral', 'snorkel', '#164f60'],
      ['Samurái de barra', 'cargo', 'armor', 'wave', 'pauldrons', '#54252d'],
      ['Ángel de camerino', 'brief', 'harness', 'diamonds', 'wings', '#5a526d'],
      ['Mascota de medianoche', 'sport', 'hoodie', 'leopard', 'ears', '#5a3c35'],
      ['Piloto del Subsuelo', 'track', 'suit', 'circuit', 'helmet', '#223b50'],
      ['Mago de la cabina', 'pants', 'suit', 'stars', 'wizard', '#443160'],
      ['Campeón fluorescente', 'biker', 'armor', 'zigzag', 'gloves', '#4d3448'],
      ['Turista del Cosmos', 'swim', 'vest', 'orbit', 'pack', '#273d70'],
      ['Estrella del Patio', 'thong', 'harness', 'stars', 'halo', '#733653'],
      ['Dragón de guardarropa', 'cargo', 'armor', 'scales', 'horns', '#315546'],
      ['Espectro de Feria', 'pants', 'coat', 'diamonds', 'mask', '#51435e'],
      ['Desfile Intergaláctico', 'boxer', 'crop', 'orbit', 'antenna', '#324f60']
    ],
    [
      ['Fénix de la Pista', 'biker', 'armor', 'feather', 'wings', '#8d3f26'],
      ['Náufrago de Nácar', 'swim', 'coat', 'coral', 'tricorn', '#1a5b63'],
      ['Ídolo de Cromo', 'thong', 'harness', 'circuit', 'crown', '#384457'],
      ['Señor del Eclipse', 'pants', 'coat', 'orbit', 'halo', '#432a60'],
      ['Emperador del Boxeo', 'sport', 'armor', 'diamonds', 'gloves', '#683033'],
      ['Centinela Esmeralda', 'cargo', 'armor', 'scales', 'pauldrons', '#235442']
    ],
    [
      ['Oráculo de la Aurora', 'thong', 'coat', 'orbit', 'wings', '#55376c'],
      ['Rey del Último Baile', 'pants', 'armor', 'circuit', 'crown', '#71394d']
    ]
  ];

  const editions = [
    { name: 'Original', trim: '#f1f5dd', weave: 0, ornament: 'seam' },
    { name: 'Ultravioleta', trim: '#dcc3ff', weave: 1, ornament: 'anklet' },
    { name: 'Polar', trim: '#91efff', weave: 2, ornament: 'wrap' },
    { name: 'Afterhours', trim: '#ffbf77', weave: 3, ornament: 'patch' },
    { name: 'Reflectante', trim: '#d7f477', weave: 4, ornament: 'chain' }
  ];
  const colorMix = (hex, tint, factor) => {
    const first = Number.parseInt(hex.slice(1), 16);
    const second = Number.parseInt(tint.slice(1), 16);
    const channel = shift => Math.round(((first >> shift) & 255) * (1-factor) + ((second >> shift) & 255) * factor);
    return '#' + ((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0');
  };
  const legacySkins = Object.freeze(families.flatMap((collection, rarity) => collection.flatMap(
    ([name, cut, top, pattern, accessory, color], family) => editions.map((edition, variant) => Object.freeze({
      id: tiers[rarity].id + '-' + (family + 1) + '-' + variant,
      target: 'trakatra', familyId: 'legacy', familyName: 'Colección original',
      name: name + ' · ' + edition.name,
      item: name,
      edition: edition.name,
      tier: tiers[rarity],
      cut, top, pattern, accessory,
      base: colorMix(color, edition.trim, [0, .22, .39, .14, .28][variant]),
      trim: edition.trim,
      weave: edition.weave,
      ornament: edition.ornament
    }))
  )));
  // Los 350 identificadores originales se conservan. Orslok tiene su propio rig,
  // receta y equipo; ambos catálogos comparten únicamente la cartera y las ofertas.
  const runnerSkins = window.boyberryOrslokCatalog?.skins || [];
  const skins = Object.freeze([...legacySkins, ...runnerSkins]);
  const byId = new Map(skins.map(skin => [skin.id, skin]));
  if (byId.size !== skins.length) throw new Error('IDs de skin duplicados');
  const allTiers = [...new Map([...tiers, ...(window.boyberryOrslokCatalog?.tiers || [])]
    .map(tier => [tier.id, tier])).values()]
    .sort((a,b) => a.price - b.price);
  const minutes = 10 * 60 * 1000;

  function forSlot(slot) {
    // Ocho ofertas estables: cuatro para cada personaje. La semilla depende
    // solamente de la ventana de diez minutos, nunca del inventario o la partida.
    let seed = (Math.imul(slot, 747796405) ^ 0x7abd9209) >>> 0;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    }
    function pick(collection, amount) {
      const available = [...new Map(collection.map(skin => [skin.tier.id,skin.tier])).values()].map(tier => ({
        tier, items: collection.filter(skin => skin.tier.id === tier.id)
      })).filter(bucket => bucket.items.length);
      const selected = [];
      while (selected.length < amount && available.some(bucket => bucket.items.length)) {
        const candidates = available.filter(bucket => bucket.items.length);
        const weight = bucket => bucket.tier.weight || 1;
        let dice = random() * candidates.reduce((sum,bucket) => sum + weight(bucket), 0);
        const bucket = candidates.find(bucket => (dice -= weight(bucket)) < 0) || candidates.at(-1);
        selected.push(bucket.items.splice(Math.floor(random() * bucket.items.length), 1)[0].id);
      }
      return selected;
    }
    const ids = runnerSkins.length ? [...pick(runnerSkins,4), ...pick(legacySkins,4)] : pick(legacySkins,8);
    // Mezcla sin repeticiones; no privilegia siempre a un personaje en las tarjetas.
    for (let i=ids.length-1;i>0;i--) {
      const j = Math.floor(random() * (i+1));
      [ids[i],ids[j]] = [ids[j],ids[i]];
    }
    return { slot, nextAt: (slot + 1) * minutes, ids };
  }

  window.boyberryCatalog = {
    tiers: allTiers, skins, legacySkins, runnerSkins, byId, minutes, forSlot,
    targets: [{ id:'orslok', name:'Orslok' }, { id:'trakatra', name:'Trakatra' }]
  };
})();
