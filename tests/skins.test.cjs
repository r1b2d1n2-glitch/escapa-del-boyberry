'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const T=require(path.join(root,'vendor/three.min.js'));
const noop=()=>{};
const canvasContext=new Proxy({}, {get:(target,key)=>target[key]||(target[key]=noop),set:(target,key,value)=>(target[key]=value,true)});
const sandbox={window:{},document:{createElement:()=>({width:0,height:0,getContext:()=>canvasContext})},console};
vm.createContext(sandbox);
for(const name of ['orslok-catalog.js','orslok-wardrobe.js','runner.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),sandbox,{filename:name});
const api=sandbox.window,catalog=api.boyberryOrslokCatalog;
assert.equal(catalog.skins.length,350);
assert.equal(catalog.byId.size,350);
const counts=Object.fromEntries(catalog.tiers.map(tier=>[tier.id,catalog.skins.filter(skin=>skin.tier.id===tier.id).length]));
assert.deepEqual(counts,{common:140,uncommon:105,rare:70,epic:28,legend:7});
assert.equal(catalog.families.length,7);assert.equal(catalog.sets.length,35);
for(const family of catalog.families)assert.equal(catalog.skins.filter(skin=>skin.familyId===family.id).length,50);
for(const set of catalog.sets){
  const skins=catalog.skins.filter(skin=>skin.setId===set.id);
  assert.equal(skins.length,10);
  for(let a=0;a<skins.length;a++)for(let b=a+1;b<skins.length;b++){
    assert.notEqual(skins[a].recipe.modules[0],skins[b].recipe.modules[0]);
    assert.notEqual(skins[a].recipe.modules[1],skins[b].recipe.modules[1]);
  }
}
const reference={width:1024,height:1536};
const scene=new T.Scene();
const model=api.makeBoyberryRunner(T,scene,reference);
const rootIdentity=model.root,rigIdentity=model.rig;
const originalVisible=[];model.root.traverseVisible(node=>{if(node.isMesh)originalVisible.push(node.uuid);});
const actualSignatures=new Set();
let maxHeight=0,maxWidth=0,maxMeshes=0,tallest='',minDefeatShoe=Infinity;
const temp=new T.Box3(),bounds=new T.Box3();
for(const skin of catalog.skins){
  assert.equal(skin.recipe.id,skin.id);assert.equal(skin.thumbnail.recipeId,skin.id);assert.equal(skin.preview.recipeId,skin.id);
  assert.equal(skin.price,catalog.prices[skin.tier.id]);
  model.setSkin(skin);model.pose(0,0,false,true);model.root.updateMatrixWorld(true);
  assert.equal(model.root,rootIdentity);assert.equal(model.rig,rigIdentity);assert.equal(model.root.userData.recipeId,skin.id);
  const layers=[];model.root.traverse(node=>{if(node.userData.skinId===skin.id&&node.userData.anchor)layers.push(node);});
  assert.equal(layers.length,12,skin.id+' anchor count');
  const anchors=new Map([['body',model.rig.body],['head',model.rig.head]]);
  model.rig.joints.forEach((joint,i)=>{for(const key of ['shoulder','elbow','hip','knee','foot'])anchors.set((i?'right':'left')+'.'+key,joint[key]);});
  const signature=[];
  for(const layer of layers){
    assert.equal(layer.parent,anchors.get(layer.userData.anchor),skin.id+' unbound garment');
    layer.traverse(node=>{if(node.isMesh)signature.push([layer.userData.anchor,node.geometry.type,node.position.toArray(),node.rotation.toArray().slice(0,3),node.scale.toArray()]);});
  }
  actualSignatures.add(JSON.stringify(signature));
  maxMeshes=Math.max(maxMeshes,model.garmentMeshCount);
  bounds.makeEmpty();model.root.traverseVisible(node=>{if(!node.isMesh)return;node.geometry.computeBoundingBox();temp.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);bounds.union(temp);});
  if(bounds.max.y>maxHeight){maxHeight=bounds.max.y;tallest=skin.name;}
  maxWidth=Math.max(maxWidth,bounds.max.x-bounds.min.x);
  for(const [phase,slide,air] of [[1.1,0,false],[2.5,1,false],[3.3,0,true],[0.6,.6,false]]){
    model.pose(phase,slide,air);model.root.updateMatrixWorld(true);
    for(const layer of layers){assert.equal(layer.parent,anchors.get(layer.userData.anchor));layer.traverse(node=>{for(const n of node.matrixWorld.elements)assert.ok(Number.isFinite(n),skin.id+' invalid transform');});}
  }
  model.pose(0,0,false,true,true);model.root.updateMatrixWorld(true);
  assert.equal(model.rig.body.rotation.z,-.12);
  for(const layer of layers)assert.equal(layer.parent,anchors.get(layer.userData.anchor),'Defeat must preserve every attachment');
  for(const joint of model.rig.joints)joint.foot.traverseVisible(node=>{if(!node.isMesh)return;node.geometry.computeBoundingBox();temp.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);minDefeatShoe=Math.min(minDefeatShoe,temp.min.y);});
}
assert.equal(actualSignatures.size,350,'350 genuinely different assembled meshes, without counting palette or names');
assert.ok(minDefeatShoe>=-.005,'Defeat footwear must not sink below the floor');
model.setSkin(null);model.pose(0,0,false,true);
const restoredVisible=[];model.root.traverseVisible(node=>{if(node.isMesh)restoredVisible.push(node.uuid);});
assert.deepEqual(restoredVisible,originalVisible,'Original outfit must be restored exactly');
assert.equal(api.boyberryRunnerWardrobeStats(T).liveReferences,0);
const preview=api.makeBoyberryRunner(T,scene,reference);
model.setSkin(catalog.skins[0]);preview.setSkin(catalog.skins[0]);
assert.equal(api.boyberryRunnerWardrobeStats(T).materialRecipes,1);
assert.equal(api.boyberryRunnerWardrobeStats(T).liveReferences,2);
preview.dispose();assert.equal(api.boyberryRunnerWardrobeStats(T).liveReferences,1);
model.dispose();assert.equal(api.boyberryRunnerWardrobeStats(T).liveReferences,0);
assert.equal(scene.children.length,0);
console.log(JSON.stringify({ok:true,newSkins:350,actualVisualSignatures:actualSignatures.size,rarities:counts,
  maxStandingHeight:Number(maxHeight.toFixed(3)),maxStandingWidth:Number(maxWidth.toFixed(3)),minDefeatShoe:Number(minDefeatShoe.toFixed(3)),tallest,maxGarmentMeshes:maxMeshes,
  sharedGeometryCount:api.boyberryRunnerWardrobeStats(T).sharedGeometries,
  checks:['35 sets, ten variants each','two changed accessory groups per variant','350 different assembled geometries','12 original rig anchors',
    'run/jump/slide/lean/defeat transforms','original outfit restore','preview and equipped shared materials','cleanup releases recipes']},null,2));
