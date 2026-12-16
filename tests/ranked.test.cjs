'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {createRuntime}=require('./runtime-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));

test('Ranked divisions, PR curve, competitive score and shared tie positions',async()=>{
  const runtime=await createRuntime();
  const {rank,deltaAt,performance,standings}=runtime.window.boyberryRankRules;
  const labels={0:'Bronce IV',99:'Bronce IV',100:'Bronce III',399:'Bronce I',400:'Plata IV',
    799:'Plata I',800:'Oro IV',1100:'Oro I',1200:'Platino IV',1600:'Diamante IV',
    1999:'Diamante I',2000:'Maestro',2499:'Maestro',2500:'Élite',3000:'Élite',4000:'Élite'};
  for(const [pr,label] of Object.entries(labels))assert.equal(rank(Number(pr)).label,label);
  assert.deepEqual([1,5,10,11,15,20].map(deltaAt),[38,22,2,-2,-18,-38]);
  const perf=performance({distance:2100,clean:100,errors:0,seconds:145});
  assert.equal(perf.score,2436);
  const result=standings([{id:'equal',...perf},{id:'less-clean',...perf,errors:1}],perf);
  assert.deepEqual(plain(result.map(({place,pr})=>({place,pr}))),[{place:1,pr:36},{place:1,pr:36},{place:3,pr:30}]);
  runtime.dispose();
});

test('Pending roster and seeded progression survive reloading and a round pays only once',async()=>{
  const runtime=await createRuntime();
  const progress=runtime.api.progress;
  const round=await progress.startRanked();
  assert.equal(round.profiles.length,19);
  assert.equal(new Set(round.profiles.map(r=>r.id)).size,19);
  const race=runtime.window.boyberryRivals.createRace(round);
  const early=race.sample(5), late=race.sample(240);
  assert(late.every((r,i)=>r.distance>early[i].distance&&r.seconds===240));
  assert(new Set(late.map(r=>r.score)).size>=15);
  assert.equal(await progress.startRanked(),null);
  const reload=await createRuntime({storage:Object.fromEntries(runtime.storage)});
  assert.deepEqual(plain(reload.api.progress.state.ranked.pending),plain(round));
  const input={id:round.id,distance:4010,errors:0,clean:95,seconds:180};
  const settled=await reload.api.progress.reward('classic-accounting',210,4010,9000,input);
  assert.equal(settled.result.entries.length,20);
  assert.equal(settled.coins,210);
  assert.deepEqual(plain(settled.result.entries.filter(r=>r.id!=='player').sort((a,b)=>a.id.localeCompare(b.id))
    .map(({place,pr,...data})=>data)),plain(race.sample(input.seconds).sort((a,b)=>a.id.localeCompare(b.id))));
  assert.equal(await reload.api.progress.reward('different-accounting',210,4010,9000,input),null);
  assert.equal(reload.api.progress.state.best,4010);
  assert.equal(reload.api.progress.state.bestScore,9000);
  runtime.dispose();reload.dispose();
});

test('Return to an earlier division, promotion with excess, relegation and PR limits',async()=>{
  const runtime=await createRuntime();
  const {clean,groupOf,start,finish}=runtime.window.boyberryRanked;
  const now=Date.now();
  const state=clean({pr:97},now);
  const bronze=plain(groupOf(state));
  const first=start(state,now);
  const best={distance:5400,clean:100,errors:0,seconds:180};
  const win=finish(state,first.id,best,{now});
  assert.equal(win.after,135);
  assert.deepEqual(plain(groupOf(state)),plain(state.groups[1]));
  const second=start(state,now);
  const loss=finish(state,second.id,{distance:0,clean:0,errors:1,seconds:0},{now});
  assert.equal(loss.after,97);
  assert.deepEqual(plain(groupOf(state)),bronze);
  const cap=clean({pr:2990},now);
  assert.equal(finish(cap,start(cap,now).id,best,{now}).after,3000);
  const beginning=clean(null,now);
  assert.equal(finish(beginning,start(beginning,now).id,null,{abandon:true,now}).after,0);
  runtime.dispose();
});

test('Round in the previous season resolves before reset and cosmetic reward is unique',async()=>{
  const runtime=await createRuntime();
  const {clean,advance,start,finish}=runtime.window.boyberryRanked;
  const {config,seasonEnd}=runtime.window.boyberryRankRules;
  const now=seasonEnd(5)-1;
  const state=clean({pr:930,best:1105},now);
  const round=start(state,now);
  advance(state,now+2);
  assert.equal(state.season,5);
  assert.equal(state.prizes.length,0);
  const result=finish(state,round.id,null,{abandon:true,now:now+2});
  assert.equal(result.after,892);
  assert.equal(state.season,6);
  assert.equal(state.pr,Math.round(892*config.resetFactor));
  assert.equal(state.prizes[0].league,2);
  assert.equal(state.archive[0].best,1105);
  advance(state,now-2000);
  advance(state,now+2000);
  assert.equal(state.prizes.length,1);
  assert.equal(finish(state,round.id,null,{abandon:true,now:now+2}),null);
  runtime.dispose();
});

test('Legacy profile, explicit backup and imports cannot reactivate a settled round',async()=>{
  const old={schemaVersion:2,coins:761,best:510,bestScore:900,owned:['saved-mod-skin'],equipped:'saved-mod-skin',rewards:[]};
  const runtime=await createRuntime({storage:{'boyberry.progress.v1':JSON.stringify(old)}});
  const progress=runtime.api.progress;
  assert.equal(progress.state.schemaVersion,3);
  assert.equal(progress.state.coins,761);
  assert.equal(progress.state.equipped,'saved-mod-skin');
  assert.equal(progress.state.bestScore,900);
  await assert.rejects(progress.importCopy({format:'invalid'}),/formato/);
  const round=await progress.startRanked();
  const stale=plain(progress.exportCopy());
  await assert.rejects(progress.importCopy(stale),/pendiente/);
  await progress.abandonRanked(round.id);
  await progress.importCopy(stale);
  assert.equal(progress.state.ranked.pending,null);
  assert.equal(progress.state.ranked.settled,round.number);
  assert.equal(progress.readBackup().progress.coins,761);
  assert.equal(await progress.abandonRanked(round.id),null);
  runtime.dispose();
});

test('Ranked production run can recover on reload from a pause checkpoint; Training changes no PR',async()=>{
  const runtime=await createRuntime();
  const d=runtime.api;
  await d.startRanked();
  d.command('right');
  d.advance(3);
  d.pause();
  const before=plain(d.snapshot());
  d.advance(20);
  assert.equal(d.state.distance,before.distance);
  const reload=await createRuntime({storage:Object.fromEntries(runtime.storage)});
  const reopened=reload.api;
  const pending=reopened.progress.state.ranked.pending;
  assert.equal(reopened.recoverRanked(pending,true),true);
  assert.equal(await reopened.recoverRanked(pending),true);
  assert(Math.abs(reopened.state.distance-before.distance)<1e-7);
  assert.equal(reopened.state.lane,before.lane);
  reopened.capture('Prueba');
  await reopened.progress.refresh();
  assert.equal(reopened.progress.state.ranked.pending,null);
  assert.equal(reopened.progress.state.ranked.history.length,1);
  const pr=reopened.progress.state.ranked.pr;
  reopened.practiceRanked();
  reopened.capture('Prueba');
  await reopened.progress.refresh();
  assert.equal(reopened.progress.state.ranked.pr,pr);
  assert.equal(reopened.progress.state.ranked.history.length,1);
  runtime.dispose();reload.dispose();
});

test('Simulated skill improves gradually across leagues under the same seed',async()=>{
  const r=await createRuntime();
  const {roster,createRace}=r.window.boyberryRivals;
  const meterTotals=[0,0,0];
  for(let seed=1;seed<=20;seed++){
    for(const [i,group] of [0,10,21].entries()){
      const round={season:1,group,number:seed,seed};
      const rivals=roster(round.season,group);
      const results=createRace(round,rivals).sample(720);
      assert.deepEqual(plain(results),plain(createRace(round,rivals).sample(720)));
      meterTotals[i]+=results.reduce((sum,result)=>sum+result.distance,0);
    }
  }
  assert(meterTotals[0]<meterTotals[1]&&meterTotals[1]<meterTotals[2],String(meterTotals));
  r.dispose();
});

test('Ranked runs past three minutes, recovers in another session and settles when caught',async()=>{
  const runtime=await createRuntime();
  const api=runtime.api;
  api.manual();
  assert.equal(await api.startRanked(),true);
  const {seed}=api.state;
  const rankState=api.progress.state.ranked;
  const route=runtime.window.boyberryRules.create(seed,{
    profile:runtime.window.boyberryDifficulty.profile('ranked',rankState.pending.group)
  });
  const rows=[{distance:22,safe:0},{distance:36,safe:0},{distance:50,safe:2}];
  while(route.distance<8300)rows.push(route.next());
  let index=0;
  let maxProps=0;
  for(let i=0;i<2950&&api.state.mode==='run';i++){
    let row=rows[index];
    while(row.distance<api.state.distance-.80)row=rows[++index];
    if(row.distance<api.state.distance+api.state.speed*.68&&!api.snapshot().landing){
      while(api.state.lane<row.safe)api.command('right');
      while(api.state.lane>row.safe)api.command('left');
    }
    const current=api.advance(.1);
    maxProps=Math.max(maxProps,current.props.length);
  }
  assert(api.state.elapsed>290,`seed ${seed}, ran ${api.state.elapsed}s`);
  assert.equal(api.state.mode,'run');
  assert(api.state.distance>5400);
  assert.equal(api.progress.state.ranked.history.length,0);
  api.pause();
  const recovered=await createRuntime({storage:Object.fromEntries(runtime.storage)});
  assert.equal(await recovered.api.recoverRanked(recovered.api.progress.state.ranked.pending),true);
  assert(Math.abs(recovered.api.state.distance-api.state.distance)<1e-5);
  recovered.api.capture('Choque de prueba');
  await recovered.api.progress.refresh();
  assert.equal(recovered.api.progress.state.ranked.pending,null);
  assert.equal(recovered.api.progress.state.ranked.history.length,1);
  const entries=recovered.api.progress.state.ranked.history[0].entries;
  assert.equal(entries.length,20);
  assert(entries.find(entry=>entry.id==='player').distance>5400);
  assert.equal(recovered.ids.get('rank-result-summary').children.length>=4,true);
  assert(maxProps<150);
  runtime.dispose();recovered.dispose();
});


test('Legacy pending rounds with a version-one checkpoint can resume and settle',async()=>{
  const existing=await createRuntime();
  const progress=existing.api.progress;
  const round=plain(await progress.startRanked());
  round.version=1;
  round.results=plain(existing.window.boyberryRivals.createRace(round).sample(120));
  const state=plain(progress.state);
  state.ranked.pending=round;
  const storage={'boyberry.progress.v1':JSON.stringify(state),'boyberry.player.ranked.checkpoint':
    JSON.stringify({id:round.id,version:1,seed:round.seed,tick:120,inputs:[[0,'left']]})};
  const reloaded=await createRuntime({storage});
  assert.equal(await reloaded.api.recoverRanked(reloaded.api.progress.state.ranked.pending),true);
  assert.equal(reloaded.api.state.lane,0);
  assert(reloaded.api.state.distance>10);
  reloaded.api.capture('Trakatra');
  await reloaded.api.progress.refresh();
  assert.equal(reloaded.api.progress.state.ranked.history.length,1);
  existing.dispose();reloaded.dispose();
});

test('A saved finish survives a closure before the reward transaction',async()=>{
  const first=await createRuntime();
  const d=first.api;
  await d.startRanked();
  d.advance(3);
  const id=d.progress.state.ranked.pending.id;
  const payable=d.progress.reward;
  d.progress.reward=()=>new Promise(()=>{});
  d.capture('Choque');
  const second=await createRuntime({storage:Object.fromEntries(first.storage)});
  await assert.rejects(second.api.abandonPending(id),/ya terminó/);
  assert.equal(await second.api.recoverRanked(second.api.progress.state.ranked.pending),true);
  await second.api.progress.refresh();
  assert.equal(second.api.progress.state.ranked.history[0].id,id);
  assert.equal(second.api.progress.state.ranked.history[0].entries.length,20);
  assert.equal(second.api.progress.state.ranked.pending,null);
  d.progress.reward=payable;
  first.dispose();second.dispose();
});

test('Main play button joins ranked and the live panel shows a twenty-player field',async()=>{
  const runtime=await createRuntime();
  await runtime.ids.get('play').listeners.click[0]();
  runtime.api.advance(.5);
  assert.equal(runtime.api.state.queue,'ranked');
  assert.match(runtime.ids.get('live-rank-place').textContent,/\d+ \/ 20/);
  assert.match(runtime.ids.get('live-rank-score').textContent,/pts ·.* m/);
  assert.equal(runtime.ids.get('live-rank').hidden,false);
  assert.equal(runtime.api.progress.state.ranked.pending.profiles.length,19);
  runtime.dispose();
});
