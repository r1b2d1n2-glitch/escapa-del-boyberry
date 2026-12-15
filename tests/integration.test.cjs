'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createRuntime}=require('./runtime-fixture.cjs');
const near=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} should be within ${tolerance} of ${b}`);
const safeAdvance=(d,seconds)=>{for(let left=seconds;left>1e-8;left-=.1){d.clearProps();d.advance(Math.min(.1,left));}};
async function fresh(){const runtime=await createRuntime();runtime.api.start();runtime.api.clearProps();return runtime;}

test('all six production pickups activate through collision with the actual runner',async()=>{
  const r=await fresh(),d=r.api;
  for(const id of r.window.boyberryPowers.ids){
    d.start();d.clearProps();d.spawnPower(id,1,1);d.advance(.2);
    assert.ok(d.powers.has(id),id+' was not collected');
    assert.ok(d.snapshot().powers.remaining[id]<=r.window.boyberryPowers.definitions[id].duration);
  }
  r.dispose();
});

test('magnet visibly moves adjacent-lane pickups and credits each exactly once',async()=>{
  const r=await fresh(),d=r.api;d.activate('magnet');d.spawnKit(0,4);d.spawnKit(2,5);
  d.advance(.1);assert.equal(d.snapshot().props.filter(p=>p.attract).length,2);
  assert.equal(d.state.tests,0,'Credit happens on arrival, not on both trigger and arrival');
  d.advance(.5);assert.equal(d.state.tests,2);
  d.advance(.5);assert.equal(d.state.tests,2);
  assert.equal(d.snapshot().coinsEarned,20);r.dispose();
});

test('x2 adds only new distance-derived points and does not inflate coin economy',async()=>{
  const r=await fresh(),d=r.api;safeAdvance(d,.5);const before=d.snapshot();
  d.activate('double');d.spawnKit(1,1);d.advance(.3);const after=d.snapshot();
  near(after.score-before.score,(after.distance-before.distance)*2,1e-7);
  assert.equal(after.coinsEarned,10);assert.equal(after.tests,1);
  d.powers.end('double');const start=d.snapshot();safeAdvance(d,.4);const normal=d.snapshot();
  near(normal.score-start.score,normal.distance-start.distance,1e-7);r.dispose();
});

test('turbo restores base movement, is exclusive with flight, and preserves a shield',async()=>{
  const r=await fresh(),d=r.api;d.activate('shield');d.activate('turbo');
  safeAdvance(d,1.2);assert.ok(d.state.speed>d.snapshot().baseSpeed*1.22);
  d.spawnObstacle('wall',1,1);d.advance(.2);assert.equal(d.state.mode,'run');assert.ok(d.powers.has('shield'));
  assert.equal(d.milkHit(),true);assert.equal(d.snapshot().lens.visible,false);assert.ok(d.powers.has('shield'));
  d.activate('jetpack');assert.equal(d.powers.has('turbo'),false);assert.equal(d.powers.has('jetpack'),true);
  safeAdvance(d,.5);d.activate('turbo');assert.equal(d.powers.has('jetpack'),false);
  safeAdvance(d,8);assert.equal(d.powers.has('turbo'),false);near(d.state.y,0);near(d.state.vy,0);
  near(d.state.speed,d.snapshot().baseSpeed,.15);r.dispose();
});

test('shield blocks one real projectile before splatter; next projectile splatters',async()=>{
  const r=await fresh(),d=r.api;d.activate('shield');d.milkShot(1,false);d.advance(.4);
  assert.equal(d.powers.has('shield'),false);assert.equal(d.snapshot().lens.visible,false);
  d.milkShot(1,false);d.advance(.4);assert.equal(d.snapshot().lens.visible,true);
  const age=d.snapshot().lens.age;d.pause();r.frame(20);d.advance(2);near(d.snapshot().lens.age,age);
  d.resume();safeAdvance(d,4);assert.equal(d.snapshot().lens.visible,false);r.dispose();
});

test('shield absorbs a frontal obstacle once without capture or lost coins',async()=>{
  const r=await fresh(),d=r.api;d.state.tests=4;d.activate('shield');d.spawnObstacle('wall',1,1);d.advance(.2);
  assert.equal(d.state.mode,'run');assert.equal(d.state.tests,4);assert.equal(d.powers.has('shield'),false);
  d.spawnObstacle('wall',1,1);d.advance(.2);assert.equal(d.state.mode,'over');r.dispose();
});

test('jump power produces about 40 percent extra height and restores default impulse',async()=>{
  const r=await fresh(),d=r.api;
  function apex(){let high=0;for(let i=0;i<120;i++){d.clearProps();d.advance(1/120);high=Math.max(high,d.state.y);}return high;}
  d.command('jump');const normal=apex();d.activate('bounce');d.command('jump');const improved=apex();
  near(improved/normal,1.4,.02);
  d.powers.end('bounce');d.command('jump');near(d.state.vy,r.window.boyberryRules.rules.jump);r.dispose();
});

test('jetpack changes lanes, uses aerial coins, and lands in a clear lane',async()=>{
  const r=await fresh(),d=r.api;d.activate('bounce');d.activate('jetpack');
  d.advance(.8);assert.ok(d.state.y>2.9);assert.ok(d.snapshot().props.some(p=>p.height>4));
  d.command('right');d.advance(.25);assert.equal(d.state.lane,2);assert.ok(d.state.x>2);
  const y=d.state.y;d.command('jump');d.advance(.05);assert.ok(d.state.y-y<.05);
  d.clearProps();d.spawnObstacle('wall',2,d.state.speed*.7);d.powers.end('jetpack');
  assert.notEqual(d.state.lane,2,'Landing route should avoid the blocked lane');
  d.advance(1);near(d.state.y,0);near(d.state.vy,0);assert.equal(d.state.mode,'run');
  d.command('jump');assert.ok(d.state.vy>r.window.boyberryRules.rules.jump,'Bounce resumes after flight');r.dispose();
});

test('pause freezes timers, refresh caps duration, reset and death clean every effect',async()=>{
  const r=await fresh(),d=r.api;for(const id of ['magnet','double','shield'])d.activate(id);
  safeAdvance(d,.3);const remaining=d.snapshot().powers.remaining;
  d.pause();r.frame(15);d.advance(20);
  assert.deepEqual(d.snapshot().powers.remaining,remaining);
  d.resume();d.activate('magnet');near(d.snapshot().powers.remaining.magnet,10);
  d.capture('QA');assert.equal(d.snapshot().powers.active.length,0);assert.equal(d.snapshot().lens.visible,false);
  d.start();assert.equal(d.snapshot().powers.active.length,0);assert.equal(d.state.y,0);
  d.activate('turbo');r.emit('pagehide');assert.equal(d.snapshot().powers.active.length,0);r.dispose();
});

test('completed run rewards, purchases, both equipped characters and reload keep progress',async()=>{
  const r=await fresh(),d=r.api;d.state.tests=20;d.state.distance=123;d.state.score=222;
  d.capture('QA');await d.progress.refresh();
  assert.equal(d.progress.state.coins,200);assert.equal(d.progress.state.best,123);assert.equal(d.progress.state.bestScore,222);
  const rotation=d.progress.rotation();const id=rotation.ids.find(id=>r.window.boyberryCatalog.byId.get(id).target==='orslok'&&r.window.boyberryCatalog.byId.get(id).price<=200);
  if(!id){await d.progress.reward('fixture-credit',5000,0,0);}
  const chosen=id||rotation.ids.find(id=>r.window.boyberryCatalog.byId.get(id).target==='orslok');
  const price=r.window.boyberryCatalog.byId.get(chosen).tier.price;const balance=d.progress.state.coins;
  const statuses=await Promise.all([d.progress.buy(chosen,rotation.slot),d.progress.buy(chosen,rotation.slot)]);
  assert.equal(statuses.filter(s=>s==='bought').length,1);assert.equal(d.progress.state.coins,balance-price);
  await d.progress.equipRunner(chosen);
  const reload=await r.window.openBoyberryProgress();assert.equal(reload.state.runnerEquipped,chosen);
  assert.equal(reload.state.coins,balance-price);assert.ok(reload.state.owned.includes(chosen));
  d.view.setRunnerSkin(r.window.boyberryCatalog.byId.get(reload.state.runnerEquipped));
  assert.equal(d.view.runner.root.userData.recipeId,chosen);r.dispose();
});
