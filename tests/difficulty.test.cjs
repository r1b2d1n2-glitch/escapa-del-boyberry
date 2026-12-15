'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {createRuntime}=require('./runtime-fixture.cjs');

test('Profile density and all chained transitions at the worst advertised turbo speed',async()=>{
  const runtime=await createRuntime();
  const rules=runtime.window.boyberryRules;
  const metrics=[];
  for(const [mode,division] of [['normal',0],['ranked',0],['ranked',21]]){
    const profile=runtime.window.boyberryDifficulty.profile(mode,division);
    let threats=0,rows=0,movers=0,minSeconds=Infinity;
    for(let seed=1;seed<=64;seed++){
      const route=rules.create(seed,{profile});
      let prev={distance:50,safe:2};
      for(let row=route.next();row.distance<3500;row=route.next()){
        const speed=rules.speedAt(row.distance)*rules.limits.turboReserve;
        assert(rules.validate(prev,row,speed),JSON.stringify({seed,mode,division,row,prev}));
        minSeconds=Math.min(minSeconds,(row.distance-prev.distance-2*rules.rules.halfDepth)/speed);
        threats+=row.obstacles.length;
        movers+=row.obstacles.filter(prop=>prop.type==='mobile').length;
        rows++;
        prev=row;
      }
    }
    assert(movers>0);
    metrics.push({mode,division,threatsPerKm:threats/64/3.5,rows,minSeconds,movers});
  }
  assert(metrics[0].threatsPerKm>42);
  assert(metrics[1].threatsPerKm>metrics[0].threatsPerKm*1.10);
  assert(metrics[2].threatsPerKm>metrics[1].threatsPerKm);
  console.log('THREAT_METRICS '+JSON.stringify(metrics));
  runtime.dispose();
});

test('Lateral switch, full jump collision window, landing and slide are physically reachable',async()=>{
  const runtime=await createRuntime();
  const r=runtime.window.boyberryRules;
  for(const speed of [11,18,24,30]){
    const previous={safe:0,distance:100};
    const distance=100+r.spacing(speed)+.25;
    const jump={safe:1,distance,obstacles:[{lane:2,type:'low'}]};
    const slide={safe:0,distance:distance+r.spacing(speed)+.25,obstacles:[{lane:2,type:'high'}]};
    assert(r.verifyTransition(previous,jump,speed,'jump',2));
    assert(!r.verifyTransition(previous,jump,speed,'lane',2));
    assert(r.verifyTransition({...jump,safe:2},slide,speed,'slide',2));
    assert(!r.verifyTransition({...jump,safe:2},slide,speed,'jump',2));
    const impossible={...jump,distance:100+speed*.2};
    assert(!r.validate(previous,impossible,speed));
  }
  let y=0,vy=r.rules.jump,time=0;
  while(vy!==0||y!==0){({y,vy}=r.jumpStep(y,vy,r.rules.step));time+=r.rules.step;}
  assert(time>.65&&time<.75);
  assert.equal(y,0);
  runtime.dispose();
});
