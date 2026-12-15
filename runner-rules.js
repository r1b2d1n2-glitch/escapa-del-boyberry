(() => {
  const rules = Object.freeze({
    step:1/120, gravity:23, jump:8.15, slide:.7, inputBuffer:.132,
    laneResponse:17.5, cameraResponse:5.7, chaseTime:4.8,
    initialSpeed:11, maxSpeed:24, acceleration:.013, horizon:87,
    reaction:.43, laneSettle:.24, recovery:.44, halfDepth:.68,
    introSeconds:3.2,
    camera:Object.freeze({ height:4.74, back:9.25, lookHeight:1.04, lookAhead:11.0, fov:53, mobileFov:63, shake:.081 })
  });
  const patterns = [
    { name:'salto', low:['low'] }, { name:'agáchate', low:['high'] },
    { name:'desvío', low:['wall'] }, { name:'elección', low:['low','high'] },
    { name:'cruce', low:['wall','low'] }, { name:'doble', low:['high','wall'] },
    { name:'respiro', low:[] }
  ];
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const speedAt = meters => Math.min(rules.maxSpeed,rules.initialSpeed+meters*rules.acceleration);
  const spacing = speed => rules.halfDepth*2 + speed*(rules.reaction+rules.laneSettle+rules.recovery);
  function seedNumber(seed) {
    let value = 2166136261;
    for(const letter of String(seed)) value=Math.imul(value^letter.charCodeAt(0),16777619);
    return value>>>0;
  }
  function randomFor(seed) {
    let value=seed>>>0;
    return () => {
      value = (Math.imul(value,1664525)+1013904223)>>>0;
      return value/0x100000000;
    };
  }
  function validate(previous, row, speed) {
    if (!row || row.safe<0 || row.safe>2 ||
        row.obstacles.some(({lane})=>lane<0 || lane>2 || lane===row.safe)) return false;
    if (new Set(row.obstacles.map(obstacle=>obstacle.lane)).size !== row.obstacles.length) return false;
    if (!previous) return true;
    const available = (row.distance-previous.distance-rules.halfDepth*2)/speed;
    const lateral = Math.abs(row.safe-previous.safe)*rules.laneSettle/2;
    return available >= rules.reaction+lateral+rules.recovery-1e-8;
  }
  function create(seed, { first=70, prior={distance:50,safe:2}, speed=speedAt }={}) {
    const random=randomFor(seed);
    let previous=prior;
    let distance=first;
    let index=0;
    return {
      get distance(){return distance;},
      next() {
        const velocity=speed(distance);
        const minimum=spacing(velocity);
        distance=Math.max(distance,(previous?.distance ?? 0)+minimum);
        const difficulty=clamp((velocity-rules.initialSpeed)/(rules.maxSpeed-rules.initialSpeed),0,1);
        const block=index>2 && index%7===6 ? 6 :
          index<3 ? index : 1+Math.floor(random()*(difficulty>.28 ? 5 : 3));
        const pattern=patterns[block];
        const safe=Math.floor(random()*3);
        const occupied=[0,1,2].filter(lane=>lane!==safe);
        if(random()<.5)occupied.reverse();
        let row={distance,safe,name:pattern.name,
          obstacles:pattern.low.map((type,i)=>({lane:occupied[i],type}))};
        if(!validate(previous,row,speed(distance))){
          row={distance:Math.max(distance,(previous?.distance ?? 0)+spacing(rules.maxSpeed)+.25),
            safe:previous?.safe ?? 1,name:'respiro',obstacles:[]};
        }
        previous=row;
        index++;
        distance=row.distance+minimum+2+random()*5;
        return row;
      }
    };
  }
  window.boyberryRules={ rules, speedAt, spacing, seedNumber, create, validate, randomFor };
})();
