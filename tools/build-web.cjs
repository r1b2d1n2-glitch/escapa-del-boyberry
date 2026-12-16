'use strict';

const fs=require('node:fs/promises');
const {join,resolve,dirname}=require('node:path');
const {version}=require('../package.json');
const {packages}=require('./deliverables.cjs');
const root=resolve(__dirname,'..');
const out=join(root,'site-dist');
async function releaseManifest(){
  const repo=process.env.GITHUB_REPOSITORY;
  const manifest={version,assets:{},status:'pending'};
  if(!repo||!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(repo))return manifest;
  const headers={Accept:'application/vnd.github+json'};
  if(process.env.GITHUB_TOKEN)headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
  const response=await fetch('https://api.github.com/repos/'+repo+'/releases/tags/v'+version,{headers,signal:AbortSignal.timeout(20000)});
  if(response.status===404)return manifest;
  if(!response.ok)throw new Error('Release API '+response.status);
  const release=await response.json();
  if(release.draft||release.prerelease)return manifest;
  const byName=new Map(release.assets.filter(asset=>asset.state==='uploaded'&&asset.size>0).map(asset=>[asset.name,asset]));
  for(const [platform,name] of Object.entries(packages)){
    const asset=byName.get(name);
    if(asset)manifest.assets[platform]={name,url:asset.browser_download_url};
  }
  manifest.release=release.html_url;
  manifest.checksums=byName.get('SHA256SUMS.txt')?.browser_download_url;
  manifest.status='published';
  return manifest;
}
async function main(){
  await fs.rm(out,{recursive:true,force:true});
  await fs.cp(join(root,'site'),out,{recursive:true});
  const game=join(out,'jugar');
  await fs.mkdir(game,{recursive:true});
  const names=(await fs.readdir(root,{withFileTypes:true}))
    .filter(file=>file.isFile()&&/\.(js|css)$/.test(file.name)).map(file=>file.name);
  for(const name of [...names,'index.html','LEEME.txt','ATRIBUCIONES.md','music','vendor']){
    const target=join(game,name);
    await fs.mkdir(dirname(target),{recursive:true});
    await fs.cp(join(root,name),target,{recursive:true});
  }
  // Web-only chrome for /jugar/: help, fullscreen and a way home.
  // Inject into the generated HTML, never into index.html used by Electron.
  const webGameIndex=join(game,'index.html');
  const nativeGameMarkup=await fs.readFile(webGameIndex,'utf8');
  if(!nativeGameMarkup.includes('</head>')||!nativeGameMarkup.includes('</body>'))
    throw new Error('No se puede integrar la barra web: HTML del juego inválido');
  const webGameMarkup=nativeGameMarkup
    .replace('</head>', '  <link rel="stylesheet" href="../game-shell.css">\n</head>')
    .replace('</body>', '  <script defer src="../game-shell.js"></script>\n</body>');
  await fs.writeFile(webGameIndex,webGameMarkup);
  let manifest;
  try {manifest=await releaseManifest();}
  catch(error){console.warn(error.message);manifest={version,assets:{},status:'unverified'};}
  await fs.writeFile(join(out,'version.json'),JSON.stringify(manifest,null,2)+'\n');
  await fs.writeFile(join(out,'.nojekyll'),'');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
