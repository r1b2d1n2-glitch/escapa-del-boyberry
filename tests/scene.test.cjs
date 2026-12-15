'use strict';
// CPU construction/integration smoke test. THREE geometry, materials, models,
// room templates, effects and production scene code are real. Only browser
// Canvas and WebGLRenderer are substituted. This does NOT compile shaders,
// draw pixels, measure GPU performance or replace browser gameplay testing.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const realThree=require(path.join(root,'vendor/three.min.js'));
const createdCanvases=[],renderers=[],imageDraws=[];
function canvas(){
  const c={width:300,height:150,style:{},setAttribute(){}};
  const ctx={canvas:c};
  for(const name of ['fillRect','clearRect','beginPath','closePath','moveTo','lineTo','fill','stroke','strokeRect',
    'strokeText','fillText','arc','ellipse','bezierCurveTo','quadraticCurveTo','save','restore','translate','rotate','scale','setTransform','clip'])ctx[name]=()=>{};
  ctx.createLinearGradient=ctx.createRadialGradient=()=>({addColorStop(){}});
  ctx.drawImage=(image)=>{assert.ok(image?.width>0&&image?.height>0,'A reference image must have dimensions');imageDraws.push(image);};
  c.getContext=type=>{assert.equal(type,'2d');return ctx;};
  createdCanvases.push(c);return c;
}
class RendererStub {
  constructor(){
    this.domElement=canvas();this.pixelRatio=1;this.width=1;this.height=1;
    this.capabilities={getMaxAnisotropy:()=>8};
    this.info={render:{calls:0,triangles:0},memory:{geometries:0,textures:0}};
    this.renderCount=0;this.targets=[];renderers.push(this);
  }
  setPixelRatio(value){assert.ok(Number.isFinite(value)&&value>0);this.pixelRatio=value;}
  setClearColor(value){this.clearColor=value;}
  setSize(width,height){assert.ok(width>0&&height>0);this.width=width;this.height=height;}
  getDrawingBufferSize(vector){return vector.set(Math.round(this.width*this.pixelRatio),Math.round(this.height*this.pixelRatio));}
  setRenderTarget(target){assert.ok(target===null||target.isWebGLRenderTarget);this.target=target;this.targets.push(target);}
  render(scene,camera){
    assert.ok(scene.isScene&&camera.isPerspectiveCamera);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    for(const n of [...camera.matrixWorld.elements,...camera.projectionMatrix.elements])assert.ok(Number.isFinite(n),'Finite camera matrix');
    const geometries=new Set(),textures=new Set();let calls=0,triangles=0;
    const instance=new realThree.Matrix4();
    scene.traverseVisible(node=>{
      for(const value of node.matrixWorld.elements)assert.ok(Number.isFinite(value),'Finite world transform');
      if(!node.isMesh)return;
      assert.ok(node.geometry?.isBufferGeometry,'Real Three geometry');geometries.add(node.geometry);
      const count=node.isInstancedMesh?node.count:1;
      assert.ok(Number.isInteger(count)&&count>=0);
      if(node.isInstancedMesh){assert.ok(count<=node.instanceMatrix.count);for(let i=0;i<count;i++){node.getMatrixAt(i,instance);for(const n of instance.elements)assert.ok(Number.isFinite(n),'Finite instance transform');}}
      if(count){calls++;triangles+=(node.geometry.index?.count||node.geometry.attributes.position?.count||0)/3*count;}
      for(const material of Array.isArray(node.material)?node.material:[node.material]){
        assert.ok(material?.isMaterial,'Real Three material');
        for(const key of ['map','emissiveMap','normalMap'])if(material[key])textures.add(material[key]);
      }
    });
    this.scene=scene;this.camera=camera;this.renderCount++;
    this.info.render={calls,triangles};this.info.memory={geometries:geometries.size,textures:textures.size};
  }
}
const T={...realThree,WebGLRenderer:RendererStub};
const listeners=new Map();
const fixtureImage=(source,width=1024,height=1536)=>Object.freeze({source,width,height});
const references={
  boyberryRunnerReference:fixtureImage('runner-reference.js'),
  trakatraReference:fixtureImage('trakatra-reference.js'),
  trakatraFaceReference:fixtureImage('trakatra-face-reference.js',512,768),
  boyberryWantedPoster:fixtureImage('wanted-poster.js'),
  boyberryKitTexture:fixtureImage('kit-model.js',1024,1024)
};
const window={THREE:T,innerWidth:1280,innerHeight:720,devicePixelRatio:1.5,
  addEventListener(type,fn){listeners.set(type,fn);},...references};
const sandbox={window,innerWidth:1280,document:{createElement(type){assert.equal(type,'canvas');return canvas();}},console};
vm.createContext(sandbox);
for(const file of ['orslok-catalog.js','catalog.js','wardrobe.js','orslok-wardrobe.js','trakatra.js','runner.js',
  'runner-rules.js','route.js','club.js','powers.js','kit-model.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),sandbox,{filename:file});
// The actual embedded kit mesh above is preserved. Its image is a placeholder
// because Canvas/WebGL drawing is outside this CPU test.
window.boyberryKitTexture=references.boyberryKitTexture;
assert.ok(window.boyberryKitMesh.position.length>100,'Actual supplied kit mesh loaded');
const builtRooms=new Map();let effectsLayer;
const originalClub=window.makeBoyberryClub;
window.makeBoyberryClub=args=>{
  const club=originalClub(args),originalBuild=club.build,originalEffects=club.makeEffects;
  club.build=(group,id)=>{const result=originalBuild(group,id);builtRooms.set(id,group);return result;};
  club.makeEffects=layer=>{effectsLayer=layer;return originalEffects(layer);};
  return club;
};
vm.runInContext(fs.readFileSync(path.join(root,'scene.js'),'utf8'),sandbox,{filename:'scene.js'});
const mount={children:[],append(node){this.children.push(node);}};
const view=window.makeBoyberryScene(mount);
assert.equal(renderers.length,1);assert.equal(mount.children.length,1);
assert.equal(builtRooms.size,Object.keys(window.boyberryRoute.zones).length);
assert.equal(view.LANES.length,3);assert.ok(view.runner.rig);
const renderer=renderers[0];
const state={mode:'menu',intro:0,lane:1,x:0,y:0,vy:0,turn:0,cameraX:0,distance:0,speed:11,tests:0,
  stride:0,slide:0,crouch:0,chase:0,shake:0,chaserX:1.7,chaserZ:5,route:window.boyberryRoute.create(41),
  beat:0,clubEvent:0,score:0,powerTurbo:0,powerFlight:false,powerLanding:0,reducedMotion:false,reducedFlashes:false};
const powers=window.boyberryPowers.create();
let now=0,drawCalls=0;
function draw(){view.powerVisuals.step(1/120,state,powers.snapshot());view.draw(state,now+=16.6667);drawCalls++;}
const metricsByQuality={};
for(const quality of ['low','medium','high','ultra']){
  view.setQuality(quality);
  for(const mode of ['menu','intro','run','paused','over']){
    state.mode=mode;state.intro=.5;state.distance+=37;state.stride+=.7;state.shake=.2;state.beat=.5;state.clubEvent=1;draw();
  }
  metricsByQuality[quality]=view.metrics();
}
assert.ok(renderer.targets.some(target=>target?.isWebGLRenderTarget),'Reflection render target reached');
assert.ok(renderer.targets.includes(null),'Main render target restored');
assert.ok(view.runner.rig.body.rotation.z<0,'Actual defeat pose reached');
// Keep both original character image paths, including the dedicated face map.
const sceneImages=new Set();renderer.scene.traverse(node=>{
  if(!node.isMesh)return;for(const m of Array.isArray(node.material)?node.material:[node.material])if(m.map?.image)sceneImages.add(m.map.image);
});
for(const key of ['boyberryRunnerReference','trakatraReference','trakatraFaceReference','boyberryWantedPoster','boyberryKitTexture'])
  assert.ok(sceneImages.has(references[key]),key+' must remain the source of a real texture');
assert.ok(imageDraws.includes(references.boyberryRunnerReference),'Runner tattoo uses original reference');
// Live equipment on the actual scene runner, independently from the chaser.
for(const family of window.boyberryOrslokCatalog.families){
  const skin=window.boyberryOrslokCatalog.skins.find(item=>item.familyId===family.id&&item.tier.id==='legend');
  view.setRunnerSkin(skin);state.mode='run';state.y=.7;state.crouch=0;state.stride+=1;draw();
  assert.equal(view.runner.skin.id,skin.id);assert.equal(view.runner.root.userData.recipeId,skin.recipe.id);
}
view.setChaserSkin(window.boyberryCatalog.skins.find(skin=>skin.target!=='orslok'));
draw();view.setChaserSkin(null);view.setRunnerSkin(null);state.y=0;draw();
// Every pooled prop type and room obstacle style exercises its production mesh.
const styles={low:['stool','table','barrel','crate','seat','puddle'],high:['ribbon','sign','barrier','laser'],wall:['door','dancer']};
let pooledCases=0;
for(const [type,variants] of Object.entries({kit:[undefined],low:[undefined,...styles.low],high:[undefined,...styles.high],wall:[undefined,...styles.wall],
  'milk-nozzle':[undefined],'milk-shot':[undefined]}))for(const variant of variants){
  const first=view.takeProp(type,variant);assert.ok(first.isGroup);assert.ok(first.children.length);
  first.position.set(0,0,-12);
  first.userData.aim?.(2.45,1.4,4.7,.5,.5);first.userData.flow?.(.1);first.userData.animate?.(1);
  view.releaseProp(type,first);assert.equal(first.visible,false);
  const second=view.takeProp(type,variant);assert.equal(second,first,'Prop recycled: '+type+'/'+variant);assert.equal(second.visible,true);
  view.releaseProp(type,second);pooledCases++;
}
for(const id of window.boyberryPowers.ids){
  const a=view.powerVisuals.take(id);a.position.set(0,1.1,-12);view.powerVisuals.burst(id,0,1,0);
  view.powerVisuals.release(id,a);view.powerVisuals.release(id,a);
  const b=view.powerVisuals.take(id);assert.equal(b,a,'Power pickup is pooled');
  powers.activate(id);powers.step(.05);state.y=id==='jetpack'?window.boyberryPowers.config.flightHeight:0;state.powerFlight=id==='jetpack';
  draw();view.powerVisuals.release(id,b);
}
for(let n=0;n<100;n++)view.powerVisuals.burst('turbo',0,1,0);
assert.ok(view.powerVisuals.stats().particles<=window.boyberryPowers.config.maxParticles,'Particle cap');
assert.equal(view.powerVisuals.stats().collectibles,6);
const skin=window.boyberryOrslokCatalog.skins.find(item=>item.setName==='Mago');view.setRunnerSkin(skin);
powers.activate('jetpack');powers.activate('magnet');powers.activate('shield');powers.activate('bounce');powers.activate('double');
state.mode='run';state.y=window.boyberryPowers.config.flightHeight;state.powerFlight=true;state.crouch=0;
draw();
const bodyChildren=view.runner.rig.body.children;
assert.ok(bodyChildren.some(node=>node.visible&&Math.abs(node.position.y-1.42)<.001&&node.position.z>=.45),'Jetpack is anchored to animated torso');
// Inspect real room/effect geometry in the three lane envelopes, not source
// strings. Decorative opaque overhead pieces must clear the tallest hat.
const flightFeet=window.boyberryPowers.config.flightHeight;
const flightTop=flightFeet+2.595;
const corridorHalfWidth=Math.max(...view.LANES.map(Math.abs))+.48;
const bounds=new T.Box3(),overhead=[];
function inspectOverhead(group,label){
  group.updateMatrixWorld(true);
  group.traverseVisible(node=>{
    if(!node.isMesh||node.material.transparent)return;
    node.geometry.computeBoundingBox();bounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
    if(bounds.min.x>=corridorHalfWidth||bounds.max.x<=-corridorHalfWidth||bounds.max.y<=flightFeet)return;
    overhead.push({label,minY:bounds.min.y,maxY:bounds.max.y});
    assert.ok(bounds.min.y>=flightTop-.002,label+' decorative overhead intersects flight: '+bounds.min.y.toFixed(3)+' < '+flightTop.toFixed(3));
  });
}
for(const [id,room] of builtRooms)inspectOverhead(room,'room:'+id);
for(const zone of Object.keys(window.boyberryRoute.zones)){
  state.route={zoneAt:()=>zone};state.distance+=18;draw();inspectOverhead(effectsLayer,'effects:'+zone);
}
assert.ok(overhead.length>0);
// Real responsive camera/quality path in portrait and landscape.
for(const [width,height] of [[390,844],[844,390],[1280,720]]){
  window.innerWidth=width;window.innerHeight=height;sandbox.innerWidth=width;listeners.get('resize')();
  view.setQuality(width<650?'low':'high');state.reducedMotion=true;state.reducedFlashes=true;state.powerTurbo=1;
  for(const mode of ['menu','run','paused','over']){state.mode=mode;draw();}
  assert.equal(renderer.camera.aspect,width/height);
}
view.powerVisuals.reset();powers.reset();view.powerVisuals.step(0,state,powers.snapshot());
const stats=view.powerVisuals.stats();view.powerVisuals.dispose();view.setRunnerSkin(null);
assert.equal(window.boyberryRunnerWardrobeStats(T).liveReferences,0);
console.log(JSON.stringify({ok:true,testType:'CPU scene integration; renderer and Canvas stubbed; no WebGL pixels',
  productionRooms:builtRooms.size,qualities:Object.keys(metricsByQuality),productionDraws:drawCalls,rendererCalls:renderer.renderCount,
  recycledPropCases:pooledCases,powers:window.boyberryPowers.ids.length,particles:stats.particles,
  roomAndEffectClearanceChecks:overhead.length,flightTop:Number(flightTop.toFixed(3)),
  minimumOverhead:Number(Math.min(...overhead.map(item=>item.minY)).toFixed(3)),
  checks:['actual club+scene+runner+chaser+kit construction','all modes and qualities','finite instanced transforms',
    'original face image sources preserved','live Orslok and chaser equip','pooled props and six power visuals',
    'torso anchored jetpack','three lane decorative ceiling clearance','mobile portrait/landscape camera','cosmetic references released']},null,2));
