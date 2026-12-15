'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {join,dirname}=require('node:path');
const {packages}=require('./deliverables.cjs');
const {build,productName}=require('../package.json');
const platform=process.argv[2];

async function main(){
  assert(platform in packages,'Expected windows-x64, macos-x64, macos-arm64 or linux-x64');
  const dirs=['linux-unpacked','win-unpacked','mac','mac-x64','mac-arm64'];
  const macExecutable=build.mac.executableName??build.executableName??productName;
  let archive;
  for(const name of dirs){
    const assets=name.startsWith('mac')?join(macExecutable+'.app','Contents','Resources'):'resources';
    const candidate=join('dist',name,assets,'app.asar');
    if(await fs.stat(candidate).then(stat=>stat.isFile()).catch(()=>false)){archive=candidate;break;}
  }
  assert(archive,'app.asar missing');
  const {extractFile}=await import('@electron/asar');
  for(const name of ['desktop/main.cjs','index.html','loader.js','ranked.js','ranked-rivals.js','ranked-checkpoint.js',
    'orslok-wardrobe.js','wardrobe.js','powers.js','vendor/three.min.js','runner-reference.js',
    'trakatra-reference.js','wanted-poster.js','music/a-pelo.mp3','music/luces-bajo-la-pista.mp3',
    'music/orga-gay.mp3','music/trakanavidad.mp3','music/trakatr.mp3']){
    assert(extractFile(archive,name).length>0,'Missing '+name);
  }
  const artifact=join('dist',packages[platform]);
  assert((await fs.stat(artifact)).size>50000000,'Unexpected package size');
  const nativeMac=platform.startsWith('macos');
  const exe=await fs.open(nativeMac?join(dirname(archive),'..','MacOS',macExecutable):
    join(dirname(archive),'..','escapa-del-boyberry'+(platform.startsWith('windows')?'.exe':'')));
  const header=Buffer.alloc(4096);
  try{await exe.read(header);}finally{await exe.close();}
  if(platform.startsWith('windows')){
    assert.equal(header.toString('ascii',0,2),'MZ');
    assert.equal(header.readUInt16LE(header.readUInt32LE(60)+4),0x8664);
  }else if(nativeMac){
    assert.equal(header.readUInt32LE(0),0xfeedfacf);
    assert.equal(header.readUInt32LE(4),platform.endsWith('arm64')?0x0100000c:0x01000007);
  }else{
    assert.equal(header.toString('ascii',1,4),'ELF');
    assert.equal(header.readUInt16LE(18),0x3e);
  }
  console.log('Verified architecture, resources and artifact for '+platform);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
