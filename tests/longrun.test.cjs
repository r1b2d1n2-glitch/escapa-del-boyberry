'use strict';
// Sustained CPU gameplay integration. Production physics, procedural routes,
// collisions, timers, coin accounting, Three rigs and pools all execute.
// The fixture substitutes DOM/canvas/GPU presentation: no rendered-browser or
// frame-rate claim is made by this test.
const test=require('node:test');
const assert=require('node:assert/strict');
const {createRuntime}=require('./runtime-fixture.cjs');

const duration=180;
const tick=.05;
const reports=[];

function drive(api){
  const s=api.snapshot();
  if(s.landing)return;
  const flying=s.powers.flying;
  const danger=s.props.filter(p=>p.type!=='kit'&&p.type!=='power'&&!p.passed&&
    p.distance>=s.distance-.68).sort((a,b)=>a.distance-b.distance);
  const nearest=danger[0]?.distance??Infinity;
  // Follow the imminent row first. Two adjacent rows may require distinct
  // safe lanes, so their blocked lanes must not be combined.
  const due=nearest<=s.distance+s.speed*.77+1;
  const blocked=new Set(flying||!due?[]:danger.filter(p=>p.distance===nearest).map(p=>p.lane));
  const safe=[0,1,2].filter(lane=>!blocked.has(lane));
  if(!safe.length)return;
  const interesting=s.props.filter(p=>!p.passed&&p.distance>s.distance+1&&
    p.distance<s.distance+s.speed*2&&safe.includes(p.lane)&&
    (flying?p.type==='kit'&&p.height>3:p.type==='power'||p.type==='kit'&&p.height<1.6));
  interesting.sort((a,b)=>{
    const priority=p=>p.type==='power'?-30:0;
    return priority(a)+a.distance-priority(b)-b.distance;
  });
  const target=(due&&safe.includes(s.lane)?s.lane:interesting[0]?.lane) ?? (safe.includes(s.lane)?s.lane:safe.sort((a,b)=>Math.abs(a-s.lane)-Math.abs(b-s.lane))[0]);
  // Only the same public commands as keyboard/touch input are used. No state
  // teleport, invulnerability, obstacle deletion or track clearing is used.
  while(api.state.lane<target)api.command('right');
  while(api.state.lane>target)api.command('left');
}

for(let seed=3;seed<=10;seed++){
  test(`180-second production run, route seed ${seed}, without clearing track`,async()=>{
    const r=await createRuntime();
    r.window.location.search=`?debug=1&semilla=${seed}`;
    const d=r.api;
    d.start();
    const stress=[
      [4,'bounce'],[5,'double'],[6,'shield'],[8,'turbo'],[9,'jetpack'],[11,'turbo'],
      [20,'magnet'],[30,'jetpack'],[36.8,'turbo'],[39,'jetpack'],[52,'shield'],
      [65,'turbo'],[65.6,'jetpack'],[68,'turbo'],[86,'double'],[87,'magnet'],
      [110,'jetpack'],[116.8,'turbo'],[125,'bounce'],[140,'shield']
    ];
    let stressIndex=0,steps=0,maxProps=0,maxSceneNodes=0,maxParticles=0,maxPowerModels=0;
    let previous=d.snapshot(),collectedPowers=0,landingStarts=0;
    const picked=new Set(),powerKinds=new Set();
    while(steps*tick<duration-1e-8){
      const time=steps*tick;
      while(stressIndex<stress.length&&stress[stressIndex][0]<=time+1e-8){
        d.activate(stress[stressIndex++][1]);
      }
      drive(d);
      const current=d.advance(tick);
      assert.equal(current.mode,'run',`unexpected capture at ${time.toFixed(2)} s, ${current.distance.toFixed(1)} m; lane ${current.lane}`);
      for(const field of ['distance','score','speed','x','y','vy'])assert(Number.isFinite(current[field]),field);
      assert(current.speed<=r.window.boyberryRules.rules.maxSpeed*1.25+.001);
      assert(current.y>=0&&current.y<=r.window.boyberryPowers.config.flightHeight+.001);
      assert(Number.isSafeInteger(current.tests)&&current.tests>=0);
      assert.equal(current.coinsEarned,current.tests*10);
      if(current.landing&&!previous.landing)landingStarts++;
      for(const p of current.props){
        if(p.type!=='power'||!p.passed)continue;
        const key=p.powerId+':'+p.distance;
        if(!picked.has(key)){picked.add(key);collectedPowers++;powerKinds.add(p.powerId);}
      }
      maxProps=Math.max(maxProps,current.props.length);
      maxPowerModels=Math.max(maxPowerModels,current.visuals.collectibles);
      maxParticles=Math.max(maxParticles,current.visuals.particles);
      if(steps%20===0){
        r.frame(0);let nodes=0;r.scene.traverse(()=>nodes++);maxSceneNodes=Math.max(maxSceneNodes,nodes);
      }
      previous=current;steps++;
    }
    assert(collectedPowers>=5,'Autopilot must collect multiple naturally generated powers');
    assert(landingStarts>=4,'Run must exercise repeated automatic safe landings');
    assert(maxProps<150,'Active track props must remain bounded by the horizon and one airborne route');
    assert(maxPowerModels<=12,'Collected power models must recycle over a long run');
    assert(maxParticles<=r.window.boyberryPowers.config.maxParticles);
    assert(maxSceneNodes<650,'Scene graph must remain bounded after long-running reuse');
    const earned=d.state.tests*10,meters=d.state.distance,score=Math.floor(d.state.score);
    d.capture('Fin de prueba prolongada');await d.progress.refresh();
    assert.equal(d.progress.state.coins,earned);
    assert.equal(d.progress.state.best,Math.floor(meters));
    assert.equal(d.progress.state.bestScore,score);
    assert.equal(d.snapshot().powers.active.length,0);
    reports.push({seed,seconds:duration,meters:Math.floor(meters),coins:earned,score,
      naturalPowerPickups:collectedPowers,powerKinds:[...powerKinds],landingStarts,
      maxProps,maxPowerModels,maxParticles,maxSceneNodes});
    r.dispose();
  });
}

test('sustained-run measurements',()=>{
  assert.equal(reports.length,8);
  const kinds=new Set(reports.flatMap(report=>report.powerKinds));
  assert.equal(kinds.size,6,'Natural generation and collision must exercise all six powers across seeds');
  console.log('CPU_LONGRUN_METRICS '+JSON.stringify(reports));
});
