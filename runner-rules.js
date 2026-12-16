(() => {
  // The defaults support running the original standalone physics fixtures.
  const limits = window.boyberryDifficulty?.limits ?? {
    initialSpeed:11, cap:24, acceleration:.013, reaction:.43, recovery:.24, laneWidth:2.45,
    lateralClearance:1.55, depth:.68, jumpClearance:.86, slideCeiling:1.38,
    standingHeight:1.94, slidingHeight:.78, mobileTravel:.40, turboReserve:1.25
  };
  const rules = Object.freeze({
    step:1/120, gravity:23, jump:8.15, slide:.7, inputBuffer:.132,
    laneResponse:17.5, cameraResponse:5.7, chaseTime:4.8,
    initialSpeed:limits.initialSpeed, maxSpeed:limits.cap, acceleration:limits.acceleration, horizon:87,
    reaction:limits.reaction, laneSettle:.24, recovery:limits.recovery, halfDepth:limits.depth,
    introSeconds:3.2,
    camera:Object.freeze({ height:4.74, back:9.25, lookHeight:1.04, lookAhead:11.0, fov:53, mobileFov:63, shake:.081 })
  });
  const patterns = [
    ['salto',['low']], ['agáchate',['high']], ['desvío',['wall']],
    ['doble altura',['low','high']], ['cambio y salto',['wall','low']],
    ['cambio y deslizamiento',['high','wall']], ['doble cierre',['wall','wall']],
    ['barrido',['wall','mobile']], ['respiro',[]]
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
  const laneX=lane=>(lane-1)*limits.laneWidth;
  const lateralStep=(x,lane,dt)=>laneX(lane)+(x-laneX(lane))*Math.exp(-rules.laneResponse*dt);
  const jumpStep=(y,vy,dt)=>{
    vy-=rules.gravity*dt;
    y+=vy*dt;
    return y>0 ? {y,vy} : {y:0,vy:0};
  };
  const clears=(type,y,sliding)=>
    type==='low' && y>=limits.jumpClearance ||
    type==='high' && y+(sliding?limits.slidingHeight:limits.standingHeight)<limits.slideCeiling;
  const depthOf=type=>type==='high'?.37:rules.halfDepth;
  function verifyTransition(previous,row,speed,action='lane', destination=row.safe) {
    // At boost speed, depart after clearing the preceding collider and allowing
    // reaction/recovery. The next row must be traversable on foot for its full depth.
    const arrival=previous ? (row.distance-previous.distance-rules.halfDepth)/speed : 2;
    const depart=previous ? rules.reaction+rules.recovery : 0;
    let x=laneX(previous?.safe ?? destination),y=0,vy=0,slide=0,started=false;
    const startAction=arrival-(action==='jump'?.35:.20);
    const step=rules.step;
    let settledAt=null;
    for(let time=Math.max(0,Math.min(depart,startAction)-step);time<=arrival+rules.halfDepth/speed+step;time+=step){
      if(time>=depart) x=lateralStep(x,destination,step);
      if(settledAt===null&&Math.abs(x-laneX(destination))<=.32)settledAt=time;
      if(!started&&time>=startAction&&time>=depart){
        started=true;
        if(action==='jump')vy=rules.jump;
        if(action==='slide')slide=rules.slide;
      }
      if(y>0||vy>0)({y,vy}=jumpStep(y,vy,step));
      slide=Math.max(0,slide-step);
      for(const {lane,type} of row.obstacles){
        // Worst case for a moving obstacle across its entire lateral sweep.
        const reach=limits.lateralClearance+(type==='mobile'?limits.mobileTravel:0);
        if(Math.abs(time-arrival)*speed<=depthOf(type)+speed*step &&
          Math.abs(x-laneX(lane))<reach&&!clears(type,y,slide>0))return false;
      }
    }
    return settledAt!==null && settledAt<=arrival-rules.halfDepth/speed;
  }
  function validate(previous,row,speed) {
    if(!row || !Number.isInteger(row.safe) || row.safe<0 || row.safe>2 ||
      !Number.isFinite(row.distance)||!(speed>0)||!Number.isFinite(speed))return false;
    if(previous&&row.distance-previous.distance<spacing(speed)-1e-8)return false;
    if(row.obstacles.some(({lane,type})=>!Number.isInteger(lane)||lane<0||lane>2||lane===row.safe||
      !['low','high','wall','mobile'].includes(type)))return false;
    if(new Set(row.obstacles.map(obstacle=>obstacle.lane)).size!==row.obstacles.length)return false;
    return verifyTransition(previous,row,speed);
  }
  function create(seed, {first=65,prior={distance:50,safe:2},speed=meters=>speedAt(meters)*limits.turboReserve,
    profile=window.boyberryDifficulty?.profiles.normal ?? {restEvery:8,padding:4.7,challenge:0}}={}) {
    const random=randomFor(seed);
    let previous=prior;
    let distance=first;
    let index=0;
    return {
      get distance(){return distance;},
      next() {
        const base=(previous?.distance ?? 0);
        distance=Math.max(distance,base+spacing(speed(distance)));
        // A second pass absorbs the speed gained during the spacing itself.
        distance=Math.max(distance,base+spacing(speed(distance))+.12);
        const difficulty=clamp(distance/900+profile.challenge*.24,0,1.42);
        const endurance=profile.endurance?clamp((distance-3600)/8400,0,1):0;
        const rest=index>2&&(index+1)%profile.restEvery===0;
        const double=index>2&&random()<Math.min(.88,.31+difficulty*.30+Math.min(.055,profile.challenge*.055)+endurance*.09);
        const group=double ? (difficulty>.62 ? 5 : 3) : 3;
        const pattern=patterns[rest?8:index<3?index:(double?3:0)+Math.floor(random()*group)];
        let safe=Math.floor(random()*3);
        if(previous&&safe===previous.safe&&index>2&&random()<.45+difficulty*.25+endurance*.12) safe=(safe+1+Math.floor(random()*2))%3;
        const occupied=[0,1,2].filter(lane=>lane!==safe);
        if(random()<.5)occupied.reverse();
        let row={distance,safe,name:pattern[0],obstacles:pattern[1].map((type,i)=>({lane:occupied[i],type}))};
        if(!validate(previous,row,speed(distance))){
          row={distance:Math.max(distance,base+spacing(rules.maxSpeed*limits.turboReserve)+.25),
            safe:previous?.safe ?? 1,name:'respiro',obstacles:[]};
        }
        previous=row;
        index++;
        distance=row.distance+spacing(speed(row.distance))+profile.padding-endurance*.65+random()*3+(rest?2:0);
        return row;
      }
    };
  }
  window.boyberryRules={ rules, limits, speedAt, spacing, seedNumber, create, validate, randomFor,
    verifyTransition, lateralStep, jumpStep, depthOf, clears, laneX };
})();
