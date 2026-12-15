(() => {
  const span = 18;
  // El borde de cada módulo queda fuera del carril exterior.
  const zones = Object.freeze({
    entry: { name:'Entrada', width:6.7, wall:0x203724, ceiling:0x121e17, light:0xa5ff35, accent:0x69ffc2, floor:[.030,.052,.033,0], sign:'BOYBERRY', low:['barrier','crate'], high:['sign'], wallProps:['door'] },
    bar: { name:'Barra', width:7.25, wall:0x65772a, ceiling:0x1d2419, light:0xbcff43, accent:0xff68aa, floor:[.105,.050,.026,1], sign:'LA BARRA', low:['stool','table','barrel'], high:['sign','barrier'], wallProps:['door','dancer'] },
    dance: { name:'Pista Pride', width:7.75, wall:0x22273f, ceiling:0x101525, light:0xf350cb, accent:0x4cffd7, floor:[.045,.025,.060,0], sign:'PRIDE', low:['barrier','puddle'], high:['ribbon','laser'], wallProps:['dancer'] },
    neon: { name:'Pasillo de neón', width:5.35, wall:0x211722, ceiling:0x100d17, light:0xff3d53, accent:0x438cff, floor:[.031,.020,.037,0], sign:'BOYS ONLY', low:['barrier','crate'], high:['laser','sign'], wallProps:['door'] },
    stairs: { name:'Escaleras', width:6.55, wall:0x28222e, ceiling:0x14141d, light:0xff3858, accent:0x518fff, floor:[.037,.032,.042,0], sign:'SUBE EL TONO', low:['barrier','crate'], high:['ribbon','laser'], wallProps:['door'] },
    lounge: { name:'Cabinas', width:6.65, wall:0x371d2b, ceiling:0x1d141c, light:0xff7099, accent:0xa8ec60, floor:[.045,.026,.037,0], sign:'PRIVADO', low:['seat','table'], high:['sign','ribbon'], wallProps:['door','dancer'] },
    storage: { name:'Almacén', width:6.05, wall:0x323727, ceiling:0x1d231a, light:0xfad07d, accent:0x9cff69, floor:[.047,.042,.030,0], sign:'ALMACÉN', low:['crate','barrel'], high:['sign','barrier'], wallProps:['door'] },
    bathroom: { name:'Baños', width:6.15, wall:0x2d4d47, ceiling:0x1b2b2a, light:0x96ffd0, accent:0x6daaff, floor:[.046,.075,.069,0], sign:'BAÑOS', low:['puddle','barrier'], high:['sign'], wallProps:['door'] },
    arcade: { name:'Arcade', width:6.82, wall:0x233d34, ceiling:0x151f23, light:0xa9f83b, accent:0xde68cb, floor:[.037,.048,.045,0], sign:'ARCADE', low:['crate','stool'], high:['sign','ribbon'], wallProps:['door','dancer'] },
    street: { name:'Calle nocturna', width:8.25, wall:0x343a42, ceiling:0x151e2a, light:0xffcc88, accent:0x75dca1, floor:[.051,.059,.067,0], sign:'VALVERDE', low:['puddle','barrier','crate'], high:['ribbon'], wallProps:['door'] },
    ambient: { name:'Sala ambiente', width:7, wall:0x252442, ceiling:0x191628, light:0xa781ff, accent:0xff6ca4, floor:[.041,.029,.054,0], sign:'LUZ BAJA', low:['seat','table','stool'], high:['ribbon','sign'], wallProps:['dancer','door'] }
  });
  const first = ['entry','bar','lounge','arcade','neon','street'];
  const deck = Object.keys(zones).filter(id => id !== 'entry');
  const hash = value => {
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
    return (value ^ (value >>> 16)) >>> 0;
  };

  function create(seed) {
    // Cada vuelta contiene todas las salas y termina en barra o pista. La
    // primera carta no pertenece a ese par, evitando repeticiones en la unión.
    let cachedCycle = -1;
    let order;
    function zoneAt(index) {
      if (index < first.length) return first[Math.max(index,0)];
      const offset = index - first.length;
      const cycle = Math.floor(offset/deck.length);
      if (cycle !== cachedCycle) {
        const finish = hash(seed ^ cycle) % 2 ? 'bar' : 'dance';
        const content = deck.filter(id => id !== finish);
        for (let i=content.length-1;i>0;i--) {
          const j = hash(seed ^ Math.imul(cycle+1, 7919) ^ i) % (i+1);
          [content[i],content[j]] = [content[j],content[i]];
        }
        const firstAllowed=content.findIndex(id=>!['bar','dance','street'].includes(id));
        [content[0],content[firstAllowed]]=[content[firstAllowed],content[0]];
        order = [...content,finish];
        cachedCycle = cycle;
      }
      return order[offset%deck.length];
    }
    function variantAt(type, distance, lane) {
      const room = zones[zoneAt(Math.floor(distance/span))];
      const choices = type === 'wall' ? room.wallProps : room[type];
      return choices?.[hash(seed + Math.floor(distance*19) + lane*163) % choices.length];
    }
    return { zoneAt, variantAt };
  }

  window.boyberryRoute = { span, zones, create };
})();
