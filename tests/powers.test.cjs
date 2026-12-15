/* Run with: node tests/powers.test.cjs — no npm install or network needed. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const sandbox={window:{},console};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root,'powers.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(root,'runner-rules.js'),'utf8'),sandbox);
const system=sandbox.window.boyberryPowers;
const rules=sandbox.window.boyberryRules;
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS',name);}
function ticks(engine,seconds){for(let left=seconds;left>1e-8;left-=1/120)engine.step(Math.min(left,1/120));}

test('Six powers have requested initial durations and restore their timers',()=>{
  assert.equal(system.ids.length,6);
  const expected={turbo:6,magnet:10,bounce:8,double:10,shield:12,jetpack:7};
  for(const [id,duration] of Object.entries(expected)){
    const engine=system.create();engine.activate(id);
    assert.equal(engine.snapshot().remaining[id],duration);
    ticks(engine,duration-.1);assert(engine.has(id));
    ticks(engine,.1);assert(!engine.has(id));
  }
});
test('Refresh replaces time instead of accumulating power or duration',()=>{
  const engine=system.create();engine.activate('turbo');ticks(engine,4);
  for(let i=0;i<100;i++)engine.activate('turbo');
  assert.equal(engine.snapshot().remaining.turbo,6);
  assert(engine.modifiers().speed<=1.25);
  ticks(engine,6);assert(!engine.has('turbo'));
  ticks(engine,3);assert.equal(engine.modifiers().speed,1);
});
test('Movement mode replacement sends the old ending before the new start',()=>{
  const events=[];
  const engine=system.create({onStart:id=>events.push('start:'+id),onEnd:(id,r)=>events.push('end:'+id+':'+r)});
  engine.activate('turbo');ticks(engine,.2);engine.activate('jetpack');
  assert.deepEqual(events,['start:turbo','end:turbo:replaced','start:jetpack']);
  assert(!engine.has('turbo'));assert(engine.has('jetpack'));assert.equal(engine.modifiers().speed,1);
  engine.activate('turbo');assert(!engine.has('jetpack'));assert(engine.has('turbo'));
});
test('Jump modifies height by 40%, is suppressed in flight and restores',()=>{
  const engine=system.create();engine.activate('bounce');
  assert(Math.abs(engine.modifiers().jump**2-1.4)<1e-12);
  engine.activate('jetpack');assert.equal(engine.modifiers().jump,1);
  engine.end('jetpack');assert(Math.abs(engine.modifiers().jump-Math.sqrt(1.4))<1e-12);
  ticks(engine,8);assert.equal(engine.modifiers().jump,1);
});
test('Magnet, score and shield coexist; x2 does not invent a coin multiplier',()=>{
  const engine=system.create();for(const id of ['magnet','double','shield'])engine.activate(id);
  assert.equal(engine.snapshot().active.length,3);assert(engine.modifiers().magnet);
  assert.equal(engine.modifiers().score,2);assert.equal(engine.modifiers().coin,undefined);
  ticks(engine,10);assert.equal(engine.modifiers().score,1);assert(!engine.modifiers().magnet);assert(engine.has('shield'));
});
test('One shield blocks one projectile; turbo takes priority without consuming it',()=>{
  const engine=system.create();engine.activate('shield');
  assert(engine.block('projectile'));assert(!engine.has('shield'));assert(!engine.block('projectile'));
  engine.activate('shield');engine.activate('turbo');
  assert(engine.block('projectile'));assert(engine.block('obstacle'));assert(engine.has('shield'));
  engine.end('turbo');assert(engine.block('obstacle'));assert(!engine.has('shield'));assert(!engine.block('obstacle'));
});
test('Flight bypasses obstacles but does not silently consume or grant a projectile shield',()=>{
  const engine=system.create();engine.activate('jetpack');engine.activate('shield');
  assert(engine.block('obstacle'));assert(engine.has('shield'));
  assert(engine.block('projectile'));assert(!engine.has('shield'));assert(!engine.block('projectile'));
});
test('No clock tick means pause freezes every modifier and countdown',()=>{
  const engine=system.create();system.ids.forEach(id=>engine.activate(id));ticks(engine,.5);
  const before=JSON.stringify(engine.snapshot());
  for(let i=0;i<500;i++)engine.snapshot();
  engine.step(0);engine.step(-1);engine.step(NaN);
  assert.equal(JSON.stringify(engine.snapshot()),before);
});
test('Death/reset removes all timers, speed transitions and callbacks safely',()=>{
  let ends=0;const engine=system.create({onEnd:()=>ends++});
  engine.activate('jetpack');engine.activate('shield');engine.activate('double');ticks(engine,1);engine.reset();
  assert.equal(engine.snapshot().active.length,0);assert.equal(engine.modifiers().speed,1);
  assert.equal(engine.snapshot().clock,0);assert.equal(ends,0);
});
test('Spawn schedule is deterministic, uses only safe lanes and adapts to speed',()=>{
  function collect(seed,speed){
    const spawner=system.createSpawner(seed,rules.randomFor),results=[];
    for(let d=0;d<12000;d+=17){const row={distance:d,safe:Math.floor(d/17)%3};const next=spawner.reserve(row,speed);if(next){assert.equal(next.lane,row.safe);results.push(next);}}
    return results;
  }
  const slow=collect(137,14),fast=collect(137,30);
  assert.equal(JSON.stringify(slow),JSON.stringify(collect(137,14)));
  assert(slow.length>fast.length);assert.equal(new Set(slow.map(p=>p.id)).size,6);
  for(let i=1;i<fast.length;i++)assert(fast[i].distance-fast[i-1].distance>=30*system.config.spawnSecondsMin);
});
test('Real Three.js collectibles and particles reuse objects across 1000 cycles',()=>{
  const T=require(path.join(root,'vendor/three.min.js'));
  const scene=new T.Scene(),runner={root:new T.Group()};scene.add(runner.root);
  const visuals=sandbox.window.makeBoyberryPowerVisuals(T,scene,runner);
  const engine=system.create();engine.activate('turbo');engine.activate('magnet');engine.activate('shield');
  for(let i=0;i<1000;i++){
    const id=system.ids[i%6],model=visuals.take(id);assert.equal(model.userData.id,id);
    assert(model.children.length>=2);
    model.visible=false;visuals.release(id,model); // Collected props are hidden before recycling.
    visuals.burst(id,0,1,0);engine.step(1/120);
    visuals.step(1/120,{x:0,y:0,powerLanding:0,reducedFlashes:false},engine.snapshot());
  }
  assert.equal(visuals.stats().collectibles,6);
  assert(visuals.stats().particles<=system.config.maxParticles);
  visuals.reset();visuals.reset();
  const a=visuals.take('turbo'),b=visuals.take('turbo');assert.notEqual(a,b);
  visuals.release('turbo',a);visuals.release('turbo',b);visuals.dispose();
  assert.equal(runner.root.children.length,0);
});
console.log(`\n${passed} power tests passed.`);
