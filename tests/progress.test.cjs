'use strict';
// Executable without npm installs: real progress/catalog logic with an isolated
// localStorage adapter and a shared Web Locks queue; no player data is touched.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const STATE_KEY = 'boyberry.progress.v1';
const ROTATION_KEY = 'boyberry.rotation.v1';
const STEP = 10*60*1000;
const files = ['orslok-catalog.js','catalog.js','progress.js'];
const clone = value => JSON.parse(JSON.stringify(value));
function sharedStore(seed = {}) {
  const map = new Map(Object.entries(seed));
  const queues = new Map();
  return {
    values:map, blocked:false,
    getItem(key) { if (this.blocked) throw new Error('Storage blocked'); return map.get(key) ?? null; },
    setItem(key,value) { if (this.blocked) throw new Error('Storage blocked'); map.set(key,String(value)); },
    removeItem(key) { if (this.blocked) throw new Error('Storage blocked'); map.delete(key); },
    locks:{ request(key,fn) {
      const next = (queues.get(key) || Promise.resolve()).then(fn,fn);
      queues.set(key,next.catch(() => {}));
      return next;
    } }
  };
}
function client(store,{ useLocks=true,search='' } = {}) {
  const time = { wall:2830000*STEP+1000,monotonic:0 };
  class Clock extends Date { static now() { return time.wall; } }
  const context = {
    console,window:{ location:{ search } },localStorage:store,URLSearchParams,
    indexedDB:{ open() { throw new Error('Use isolated local fallback'); } },
    navigator:{ locks:useLocks ? store.locks : undefined },
    performance:{ now:() => time.monotonic },Date:Clock
  };
  vm.createContext(context);
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{ filename:file });
  return { api:context.window,time };
}
async function main() {
  const checks = [];
  const seed = { coins:7000,best:1234,owned:['common-1-0','legend-1-0','uninstalled-extension'],
    equipped:'legend-1-0',rewards:['legacy-run'],extension:{ preserved:true } };
  const store = sharedStore({ [STATE_KEY]:JSON.stringify(seed) });
  const c = client(store),catalog = c.api.boyberryCatalog;
  assert.equal(catalog.skins.length,700);
  assert.equal(catalog.byId.size,700);
  assert.equal(catalog.legacySkins.length,350);
  const expectedLegacyIds = [ ['common',30],['rare',20],['epic',12],['legend',6],['myth',2] ]
    .flatMap(([tier,count]) => Array.from({ length:count },(_,i) => Array.from({ length:5 },(_,variant) => tier+'-'+(i+1)+'-'+variant))).flat();
  assert.deepEqual([...catalog.legacySkins.map(skin => skin.id)],expectedLegacyIds);
  checks.push('350 legacy IDs preserved and exactly 350 added');
  for (let slot=10000;slot<10500;slot++) {
    const offer = catalog.forSlot(slot);
    assert.equal(offer.ids.length,8);
    assert.equal(new Set(offer.ids).size,8);
    assert.deepEqual(clone(offer),clone(catalog.forSlot(slot)));
    assert.equal(offer.nextAt,(slot+1)*STEP);
    assert.equal(offer.ids.filter(id => catalog.byId.get(id).target === 'orslok').length,4);
  }
  checks.push('500 rotation windows: deterministic, eight distinct, four per character');
  const p = await c.api.openBoyberryProgress();
  assert.equal(p.state.schemaVersion,2);
  assert.equal(p.state.coins,7000);
  assert.equal(p.state.best,1234);
  assert.equal(p.state.bestScore,0);
  assert.equal(p.state.equipped,'legend-1-0');
  assert.equal(p.state.runnerEquipped,null);
  assert.deepEqual(clone(p.state.owned),seed.owned);
  assert.deepEqual(clone(p.state.extension),seed.extension);
  assert.deepEqual(clone(p.state.rewards),seed.rewards);
  assert.equal(JSON.parse(store.getItem(STATE_KEY)).schemaVersion,2);
  checks.push('v1 migration: coins, best, old equipment, inventory, unknown IDs, rewards, extensions');
  const offer = p.rotation();
  const candidate = offer.ids.find(id => catalog.byId.get(id).target === 'orslok');
  const price = catalog.byId.get(candidate).tier.price;
  const before = p.state.coins;
  const results = await Promise.all(Array.from({ length:24 },() => p.buy(candidate,offer.slot)));
  assert.equal(results.filter(result => result === 'bought').length,1);
  assert.equal(results.filter(result => result === 'owned').length,23);
  assert.equal(p.state.coins,before-price);
  assert.equal(p.state.owned.filter(id => id === candidate).length,1);
  assert.equal(await p.equipRunner(candidate),'equipped');
  assert.equal(p.state.runnerEquipped,candidate);
  assert.equal(p.state.equipped,'legend-1-0');
  assert.equal(await p.equip('common-1-0'),'equipped');
  assert.equal(p.state.equipped,'common-1-0');
  assert.equal(p.state.runnerEquipped,candidate);
  assert.equal(await p.equipRunner('common-1-0'),'locked');
  checks.push('24 simultaneous clicks debit once; equipment independent for each character');
  const second = client(store);
  const p2 = await second.api.openBoyberryProgress();
  const nextCandidate = offer.ids.find(id => id !== candidate && !p.state.owned.includes(id));
  const nextPrice = catalog.byId.get(nextCandidate).tier.price;
  const balance = p.state.coins;
  const race = await Promise.all([p.buy(nextCandidate,offer.slot),p2.buy(nextCandidate,offer.slot)]);
  assert.equal(race.filter(result => result === 'bought').length,1);
  assert.equal(race.filter(result => result === 'owned').length,1);
  await Promise.all([p.refresh(),p2.refresh()]);
  assert.equal(p.state.coins,balance-nextPrice);
  assert.deepEqual(clone(p.state),clone(p2.state));
  checks.push('two storage clients with shared Web Locks cannot charge the same purchase twice');
  const savedBalance = p.state.coins;
  assert.equal(await p.reward('finished-run',120,2000,3888),120);
  assert.equal(await p.reward('finished-run',120,2000,3888),0);
  assert.equal(p.state.coins,savedBalance+120);
  assert.equal(p.state.best,2000);
  assert.equal(p.state.bestScore,3888);
  const reloaded = await client(store).api.openBoyberryProgress();
  assert.deepEqual(clone(reloaded.state),clone(p.state));
  assert.equal(await reloaded.reward('finished-run',120,2000,3888),0);
  checks.push('reward idempotence; inventory, both equipped skins, coins and score survive reload');
  const noOffer = catalog.runnerSkins.find(skin => !offer.ids.includes(skin.id) && !p.state.owned.includes(skin.id));
  assert.equal(await p.buy(noOffer.id,offer.slot),'expired');
  assert.equal(await p.equipRunner(noOffer.id),'locked');
  assert.equal(await p.buy('no-such-id',offer.slot),'invalid');
  c.time.wall += STEP;
  c.time.monotonic += STEP;
  assert.equal(await p.buy(offer.ids.find(id => !p.state.owned.includes(id)),offer.slot),'expired');
  assert.equal(await p.equipRunner(candidate),'equipped');
  assert.equal(p.state.runnerEquipped,candidate);
  const advanced = p.rotation();
  c.time.wall -= STEP*4;
  c.time.monotonic += 2000;
  const back = p.rotation();
  assert.equal(back.slot,advanced.slot);
  assert.deepEqual(clone(back.ids),clone(advanced.ids));
  assert.ok(back.remaining < advanced.remaining);
  checks.push('expired offers rejected; acquired skins equip outside rotation; clock rollback keeps slot stable');
  const lowStore = sharedStore({ [STATE_KEY]:JSON.stringify({ coins:0 }) });
  const low = await client(lowStore).api.openBoyberryProgress();
  assert.equal(await low.buy(low.rotation().ids[0],low.rotation().slot),'funds');
  assert.equal(low.state.coins,0);
  assert.equal(low.state.owned.length,0);
  checks.push('insufficient funds leave wallet and inventory untouched');
  const preservedSlot = Math.floor(c.time.wall/STEP);
  const oldIds = expectedLegacyIds.slice(0,8);
  const rotationStore = sharedStore({ [ROTATION_KEY]:JSON.stringify({ slot:preservedSlot,nextAt:(preservedSlot+1)*STEP,ids:oldIds,observedAt:preservedSlot*STEP+1000 }) });
  const oldClient = client(rotationStore);
  oldClient.time.wall = preservedSlot*STEP+1200;
  const upgraded = await oldClient.api.openBoyberryProgress();
  assert.deepEqual(clone(upgraded.rotation().ids),oldIds);
  oldClient.time.wall += STEP;
  oldClient.time.monotonic += STEP;
  assert.equal(upgraded.rotation().ids.filter(id => catalog.byId.get(id).target === 'orslok').length,4);
  checks.push('already active legacy offers survive upgrade; next window uses mixed catalogue');
  const noLockStore = sharedStore({ [STATE_KEY]:JSON.stringify({ coins:10000 }) });
  const unlocked = await client(noLockStore,{ useLocks:false }).api.openBoyberryProgress();
  const unlockedOffer = unlocked.rotation();
  const rapid = await Promise.all(Array.from({ length:20 },() => unlocked.buy(unlockedOffer.ids[0],unlockedOffer.slot)));
  assert.equal(rapid.filter(value => value === 'bought').length,1);
  checks.push('same-tab purchase serialization without Web Locks');
  const failedStore = sharedStore();
  failedStore.blocked = true;
  const memory = await client(failedStore).api.openBoyberryProgress();
  assert.equal(memory.saved,false);
  assert.equal(memory.storage,'memory');
  assert.equal(await memory.reward('memory-run',100,1,1),100);
  assert.equal(memory.state.coins,100);
  checks.push('storage denied: session still works and reports unsaved status');
  const quotaStore = sharedStore({ [STATE_KEY]:JSON.stringify({ coins:9000 }) });
  const quota = await client(quotaStore).api.openBoyberryProgress();
  const quotaOffer = quota.rotation();
  const write = quotaStore.setItem;
  quotaStore.setItem = function(key,value) { if (key === STATE_KEY) throw new Error('QuotaExceeded'); return write.call(this,key,value); };
  await assert.rejects(() => quota.buy(quotaOffer.ids[0],quotaOffer.slot),/QuotaExceeded/);
  assert.equal(quota.state.coins,9000);
  assert.equal(quota.state.owned.length,0);
  assert.equal(JSON.parse(quotaStore.getItem(STATE_KEY)).coins,9000);
  checks.push('write failure cannot confirm purchase or mutate visible balance');
  const namespaceStore = sharedStore({ [STATE_KEY]:JSON.stringify(seed),[ROTATION_KEY]:JSON.stringify({ marker:'player-rotation' }) });
  const originalBytes = namespaceStore.getItem(STATE_KEY);
  const originalRotation = namespaceStore.getItem(ROTATION_KEY);
  const qa = await client(namespaceStore,{ search:'?debug=1&qa=1' }).api.openBoyberryProgress();
  assert.equal(qa.storageScope,'qa');
  assert.equal(qa.state.coins,0);
  await qa.reward('isolated-test',555,12,24);
  assert.equal(namespaceStore.getItem(STATE_KEY),originalBytes);
  assert.equal(namespaceStore.getItem(ROTATION_KEY),originalRotation);
  assert.equal(JSON.parse(namespaceStore.getItem('boyberry.qa.progress.v1')).coins,555);
  assert.ok(namespaceStore.getItem('boyberry.qa.rotation.v1'));
  const reQa = await client(namespaceStore,{ search:'?qa=1&debug=1' }).api.openBoyberryProgress();
  assert.equal(reQa.state.coins,555);
  for (const search of ['', '?debug=1','?qa=1','?debug=0&qa=1','?debug=1&qa=0']) {
    const production = await client(namespaceStore,{ search }).api.openBoyberryProgress();
    assert.equal(production.storageScope,'player');
    assert.equal(production.state.coins,seed.coins);
  }
  checks.push('QA requires both flags and isolates wallet, rotation, inventory and reload from the player save');
  console.log(JSON.stringify({ ok:true,checks,scope:'Node simulation of actual localStorage/Web Locks paths; IndexedDB and rendered browser UI need browser verification' },null,2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
