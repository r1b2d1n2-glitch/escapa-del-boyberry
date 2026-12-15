'use strict';
// CPU integration fixture. It executes the production gameplay, original Three
// rig, modular clothing, powers, swept projectiles and storage. DOM/canvas/GPU
// presentation are intentionally stubbed; this is NOT a rendered browser test.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const THREE=require(path.join(root,'vendor/three.min.js'));
const noop=()=>{};
const gradient={addColorStop:noop};
const context2D=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
  measureText:text=>({width:String(text).length*8})},{get:(target,key)=>target[key]||(target[key]=noop),set:(t,k,v)=>(t[k]=v,true)});
class Element {
  constructor(tag='div'){
    this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.hidden=false;
    this.style={setProperty:noop};this.attributes={};this.listeners={};this.textContent='';
    this.classList={add:noop,remove:noop,toggle:noop,contains:()=>false};
    this.clientWidth=1280;this.clientHeight=720;this.width=64;this.height=64;
    this.value='';this.checked=false;this.paused=true;this.currentTime=0;this.open=false;
  }
  append(...nodes){this.children.push(...nodes);for(const n of nodes)n.parentElement=this;}
  appendChild(node){this.append(node);return node;}
  addEventListener(name,fn){(this.listeners[name]||=[]).push(fn);}
  removeEventListener(){}
  dispatch(name,props={}){for(const fn of this.listeners[name]||[])fn({currentTarget:this,target:this,preventDefault:noop,...props});}
  setAttribute(name,value){this.attributes[name]=String(value);}
  getAttribute(name){return this.attributes[name]??null;}
  querySelector(selector){this.queries||={};return this.queries[selector]||(this.queries[selector]=new Element());}
  querySelectorAll(){return [];}
  getContext(){return context2D;}
  getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,left:0,top:0};}
  blur(){}
  focus(){}
  remove(){}
  closest(){return null;}
  play(){this.paused=false;return Promise.resolve();}
  pause(){this.paused=true;}
  showModal(){this.open=true;}
  close(){this.open=false;this.dispatch('close');}
}
async function createRuntime(options={}){
  const ids=new Map();const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))ids.set(id,new Element());
  ids.get('milk-lens').hidden=true;
  const storage=new Map(Object.entries(options.storage||{}));
  const document={body:new Element('body'),hidden:false,activeElement:new Element(),
    getElementById:id=>ids.get(id)||null,createElement:tag=>new Element(tag),querySelectorAll:()=>[],addEventListener:noop};
  const listeners={};let scheduledFrame;let time=0;
  const sandbox={console,document,URLSearchParams,Math,Date,Map,Set,Intl,Promise,Number,
    setTimeout,clearTimeout,HTMLButtonElement:Element,innerWidth:1280,innerHeight:720,
    performance:{now:()=>time},navigator:{},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
    requestAnimationFrame:fn=>{scheduledFrame=fn;},
    addEventListener:(name,fn)=>(listeners[name]||=[]).push(fn),
    matchMedia:()=>({matches:false}),
    location:{search:'?debug=1&semilla=308'},THREE};
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  for(const file of ['orslok-catalog.js','catalog.js','difficulty.js','runner-rules.js','route.js','powers.js','ranked-rules.js','ranked-rivals.js','ranked.js','progress.js','orslok-wardrobe.js','runner.js','milk.js','ranked-ui.js','ranked-checkpoint.js']){
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),sandbox,{filename:file});
  }
  sandbox.boyberryRunnerReference={width:1024,height:1536};
  const scene=new THREE.Scene();
  const runner=sandbox.makeBoyberryRunner(THREE,scene,sandbox.boyberryRunnerReference);
  const powerVisuals=sandbox.makeBoyberryPowerVisuals(THREE,scene,runner);
  const pools=new Map();
  const view={LANES:[-2.45,0,2.45],runner,powerVisuals,
    setChaserSkin:noop,setRunnerSkin:runner.setSkin,setQuality:noop,
    takeProp(type){
      const pool=pools.get(type)||[];pools.set(type,pool);
      const model=pool.pop()||new THREE.Group();model.visible=true;model.userData.pool=type;
      model.userData.aim=noop;model.userData.flow=noop;model.userData.hitRadius=1.34;
      if(!model.parent)scene.add(model);return model;
    },
    releaseProp(type,model){model.visible=false;(pools.get(type)||[]).push(model);},
    draw(state,time){runner.root.position.set(state.x,state.y,0);runner.pose(state.stride||time*.001,state.crouch,state.y>.05,state.mode==='menu',state.mode==='over');scene.updateMatrixWorld(true);},
    metrics(){let meshes=0;scene.traverseVisible(n=>{if(n.isMesh)meshes++;});return {meshes};}
  };
  sandbox.makeBoyberryScene=()=>view;
  sandbox.makeBoyberryShop=()=>({opened:false,open:noop});
  sandbox.boyberryMusicPulse=()=>0;
  vm.runInContext(fs.readFileSync(path.join(root,'game.js'),'utf8'),sandbox,{filename:'game.js'});
  await sandbox.startBoyberry();
  return {api:sandbox.boyberryDebug,window:sandbox,ids,storage,scene,
    frame(dt=.016){time+=dt*1000;scheduledFrame?.(time);},
    emit(name){for(const fn of listeners[name]||[])fn();},
    dispose(){powerVisuals.dispose();runner.dispose();}};
}
module.exports={createRuntime,Element,context2D,THREE};
