'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');

test('arcade site includes all navigation, interactive training and galleries',()=>{
  const html=read('site/index.html');
  for(const anchor of ['universo','ligas','controles','entrenamiento','descargas']){
    assert.match(html,new RegExp('id="'+anchor+'"'));
  }
  assert.match(html,/<html lang="es">/);
  assert.match(html,/data-menu-toggle/);
  assert.match(html,/data-neon-toggle/);
  assert.match(html,/data-sound-toggle/);
  assert.match(html,/data-share/);
  assert.match(html,/data-training-score/);
  assert.match(html,/data-gallery-open="2"/);
  assert.match(html,/id="gallery-dialog"/);
  assert.match(html,/class="mobile-dock"/);
  assert.match(html,/id="release-links"/);
  assert.match(html,/rel="canonical"/);
  assert.match(html,/Boyberry o Hòmens/);
  for(const platform of ['windows-x64','macos-x64','macos-arm64','linux-x64']){
    assert.match(html,new RegExp('data-platform="'+platform+'"'));
  }
});
test('all referenced arcade source files exist and JavaScript parses',()=>{
  const html=read('site/index.html');
  for(const file of ['site.css','site.js','arcade-plus.css','arcade-plus.js','game-shell.css','game-shell.js']){
    assert.ok(fs.existsSync(path.join(root,'site',file)),file);
    if(html.includes('src="'+file+'"')||html.includes('href="'+file+'"')){
      assert.match(html,new RegExp(file.replaceAll('.','\\.')+'(?:")'));
    }
    if(file.endsWith('.js')) assert.doesNotThrow(()=>new vm.Script(read('site/'+file),{filename:file}));
  }
});
test('web-only game shell preserves native Electron entry HTML',()=>{
  const build=read('tools/build-web.cjs');
  const native=read('index.html');
  assert.match(native,/src="loader\.js"/);
  assert.doesNotMatch(native,/game-shell\.js/);
  assert.match(build,/const webGameIndex=join\(game,'index\.html'\)/);
  assert.match(build,/game-shell\.css/);
  assert.match(build,/game-shell\.js/);
  const shell=read('site/game-shell.js');
  assert.match(shell,/requestFullscreen/);
  assert.match(shell,/href="\.\.\/"/);
  assert.match(shell,/#viewport/);
});
test('existing release manifest and four downloads remain wired',()=>{
  const js=read('site/site.js');
  assert.match(js,/version\.json/);
  assert.match(js,/data-platform/);
  assert.match(js,/windows-x64/);
  assert.match(js,/macos-arm64/);
  const build=read('tools/build-web.cjs');
  assert.match(build,/releaseManifest/);
  assert.match(build,/manifest\.status='published'/);
});
