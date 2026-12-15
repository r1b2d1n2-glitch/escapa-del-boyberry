'use strict';
// Integration of real shop/catalog/progress logic with a minimal event/DOM
// adapter. It checks interaction states; it deliberately does not pretend to
// validate WebGL pixels, CSS layout, touch hardware, or browser IndexedDB.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size,ids.length,'HTML IDs must be unique');
class Node {
  constructor(tag='div',id) {
    this.tagName = tag.toUpperCase(); this.id = id; this.children = []; this.events = {};
    this.dataset = {}; this.attributes = {}; this.style = { setProperty() {} };
    this.classList = { add() {},remove() {} }; this.value = ''; this.textContent = '';
    this.disabled = false; this.hidden = false; this.open = false; this.isConnected = true;
  }
  append(...nodes) { for (const node of nodes) { if (typeof node === 'object') node.parentElement = this; this.children.push(node); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(key,value) { this.attributes[key] = String(value); }
  addEventListener(type,fn) { (this.events[type] ||= []).push(fn); }
  async fire(type,event = {}) { return Promise.all((this.events[type] || []).map(fn => fn({ target:this,...event }))); }
  querySelectorAll(selector) {
    const result = [];
    for (const node of this.children) {
      if (typeof node !== 'object') continue;
      if (selector === 'button' && node.tagName === 'BUTTON') result.push(node);
      result.push(...node.querySelectorAll(selector));
    }
    return result;
  }
  closest(selector) { return selector === '[data-skin]' && this.dataset.skin ? this : this.parentElement?.closest(selector); }
  showModal() { this.open = true; }
  close() { this.open = false; this.fire('close'); }
  focus() {}
  scrollIntoView() {}
}
const elements = new Map([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(match => [match[2],new Node(match[1],match[2])]));
const $ = id => { assert.ok(elements.has(id),'Unknown UI element '+id); return elements.get(id); };
$('character-filter').value = 'all';
const values = new Map();
const context = {
  console:{ ...console,warn() {} },window:{ THREE:{} },innerWidth:390,
  document:{ getElementById:$,createElement:tag => new Node(tag),body:new Node('body') },
  localStorage:{ getItem:key => values.get(key) ?? null,setItem:(key,value) => values.set(key,String(value)),removeItem:key => values.delete(key) },
  indexedDB:{ open() { throw new Error('test local fallback'); } },navigator:{},performance:{ now:() => 0 },
  setInterval:() => 1,clearInterval() {},requestAnimationFrame:() => 1,cancelAnimationFrame() {}
};
vm.createContext(context);
for (const name of ['orslok-catalog.js','catalog.js','progress.js','wardrobe.js','shop.js']) {
  vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),context,{ filename:name });
}
const flush = () => new Promise(resolve => setImmediate(resolve));
async function click(id) { await $(id).fire('click'); await flush(); }
async function choose(id,value,type='change') { $(id).value = value; await $(id).fire(type); await flush(); }
const cards = () => $('skin-grid').children;
async function main() {
  const checks = [];
  const api = context.window,catalog = api.boyberryCatalog;
  const progress = await api.openBoyberryProgress();
  let synced = 0;
  const shop = api.makeBoyberryShop(progress,() => synced++,() => {});
  shop.open('shop',$('open-shop'));
  await flush();
  assert.equal(shop.opened,true);
  assert.equal(cards().length,8);
  assert.equal($('collection').textContent,'0 / 700');
  assert.equal($('skin-action').disabled,true);
  assert.match($('skin-action').textContent,/^FALTAN /);
  checks.push('eight offers and explicit insufficient-funds action');
  await click('catalog-tab');
  assert.equal($('character-filter').value,'orslok');
  assert.equal($('collection').textContent,'0 / 350');
  assert.equal(cards().length,12);
  assert.match($('skin-results').textContent,/^350 skins/);
  assert.equal($('catalog-tab').attributes['aria-pressed'],'true');
  assert.equal($('shop-tab').attributes['aria-pressed'],'false');
  for (let i=0;i<29;i++) { await click('next-page'); assert.ok(cards().length <= 12); }
  assert.equal(cards().length,2);
  assert.equal($('inventory-page').textContent,'Página 30 / 30');
  assert.equal($('next-page').disabled,true);
  checks.push('complete Orslok catalogue: 30 pages with no more than 12 cards');
  await choose('skin-search','cientifico','input');
  assert.equal(cards().length,10);
  assert.match($('skin-results').textContent,/^10 skins/);
  await choose('rarity-filter','uncommon');
  assert.equal(cards().length,3);
  assert.ok(cards().every(card => catalog.byId.get(card.dataset.skin).setName === 'Científico'));
  await choose('family-filter','profesiones');
  assert.equal(cards().length,3);
  checks.push('accent-insensitive search combines with family and rarity filters');
  await choose('skin-search','no-existe-este-nombre','input');
  assert.equal(cards().length,0);
  assert.equal($('wardrobe-empty').hidden,false);
  assert.equal($('skin-action').hidden,true);
  await click('reset-filters');
  assert.equal(cards().length,12);
  assert.equal($('wardrobe-empty').hidden,true);
  checks.push('empty state and clear-filters restore the catalogue');
  await choose('character-filter','trakatra');
  assert.match($('skin-results').textContent,/^350 skins/);
  assert.ok(cards().every(card => catalog.byId.get(card.dataset.skin).target === 'trakatra'));
  checks.push('all 350 legacy skins remain browsable');
  await progress.reward('ui-test-funding',10000,0,0);
  await choose('character-filter','orslok');
  const offRotation = cards().find(card => !progress.rotation().ids.includes(card.dataset.skin));
  await $('skin-grid').fire('click',{ target:offRotation });
  assert.equal($('skin-action').disabled,true);
  assert.equal($('skin-action').textContent,'FUERA DE ROTACIÓN');
  checks.push('catalogue previews cannot purchase outside current offers');
  await click('shop-tab');
  const wanted = cards().find(card => catalog.byId.get(card.dataset.skin).target === 'orslok');
  const skin = catalog.byId.get(wanted.dataset.skin);
  await $('skin-grid').fire('click',{ target:wanted });
  assert.equal($('skin-action').disabled,false);
  await click('skin-action');
  assert.equal($('buy-confirmation').hidden,false);
  const before = progress.state.coins;
  await Promise.all(Array.from({ length:20 },() => $('buy-confirm').fire('click')));
  await flush();
  assert.equal(progress.state.coins,before-skin.tier.price);
  assert.equal(progress.state.owned.filter(id => id === skin.id).length,1);
  assert.equal($('skin-action').textContent,'EQUIPAR');
  assert.equal($('buy-confirmation').hidden,true);
  await click('skin-action');
  assert.equal(progress.state.runnerEquipped,skin.id);
  assert.equal(progress.state.equipped,null);
  assert.equal($('skin-action').textContent,'DESEQUIPAR');
  assert.ok(synced > 0);
  checks.push('confirmation and twenty duplicate clicks purchase once, then equip Orslok');
  await click('inventory-tab');
  assert.equal(cards().length,1);
  assert.equal(cards()[0].dataset.skin,skin.id);
  assert.match($('detail-availability').textContent,/fuera de la rotación/);
  await click('skin-action');
  assert.equal(progress.state.runnerEquipped,null);
  assert.equal(progress.state.owned.length,1);
  await click('close-wardrobe');
  assert.equal(shop.opened,false);
  shop.open('inventory',$('open-inventory'));
  await flush();
  assert.equal(cards().length,1);
  assert.equal(progress.state.coins,before-skin.tier.price);
  checks.push('owned tab persists after unequipping and reopening; inventory and coins unchanged');
  console.log(JSON.stringify({ ok:true,checks,scope:'Real shop state/events with DOM adapter; visual layout and WebGL not verified' },null,2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
