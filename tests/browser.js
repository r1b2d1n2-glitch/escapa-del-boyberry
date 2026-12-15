(() => {
  'use strict';
  const $=id=>document.getElementById(id),frame=$('game');
  let game,api,doc,running=false;
  const assert=(condition,message)=>{if(!condition)throw new Error(message);};
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  async function frames(count=2){for(let i=0;i<count;i++)await tick();}
  const near=(a,b,tolerance=.001)=>assert(Math.abs(a-b)<tolerance,`${a} ≠ ${b}`);
  const change=(id,value)=>{const node=doc.getElementById(id);node.value=value;node.dispatchEvent(new game.Event('change',{bubbles:true}));};
  const click=id=>doc.getElementById(id).click();
  function fresh(){if(doc.getElementById('wardrobe-dialog').open)click('close-wardrobe');api.start();api.clearProps();}
  function safeAdvance(seconds){for(let left=seconds;left>1e-8;left-=.1){api.clearProps();api.advance(Math.min(.1,left));}}
  async function check(name,run){
    const row=document.createElement('li');row.textContent='Comprobando: '+name;$('results').append(row);
    try{await run();await frames();row.className='pass';row.textContent='✓ '+name;return true;}
    catch(error){row.className='fail';row.textContent='✕ '+name+' — '+error.message;return false;}
  }
  async function suite(){
    if(running||!api)return;running=true;$('run-tests').disabled=true;$('results').replaceChildren();
    const results=[];
    try{
      assert(api.progress.storageScope==='qa','Guardado de prueba no aislado. Se cancela la ejecución.');
      results.push(await check('Escena WebGL, 700 skins y 350 nuevas recetas de Orslok',async()=>{
        assert(doc.querySelector('#viewport canvas'),'Falta el canvas principal');
        assert(game.boyberryCatalog.byId.size===700,'Catálogo combinado incorrecto');
        const c=game.boyberryOrslokCatalog;assert(c.skins.length===350&&new Set(c.skins.map(c.visualSignature)).size===350,'Recetas incorrectas');
        fresh();api.view.draw(api.state,performance.now());assert(api.view.metrics().triangles>0,'Escena sin triángulos');
      }));
      results.push(await check('Los seis coleccionables activan su poder al tocarlos',async()=>{
        for(const id of game.boyberryPowers.ids){fresh();api.spawnPower(id,1,1);api.advance(.2);assert(api.powers.has(id),id+' no recogido');await frames();}
      }));
      results.push(await check('Imán entre carriles, recogida única y puntos X2 separados de monedas',async()=>{
        fresh();api.activate('magnet');api.activate('double');api.spawnKit(0,4);api.spawnKit(2,5);api.advance(.1);
        assert(api.snapshot().props.filter(p=>p.attract).length===2,'No hay trayectoria magnética');
        api.advance(.6);assert(api.state.tests===2,'Recogida incorrecta');near(api.state.score,api.state.distance*2);
        assert(api.snapshot().coinsEarned===20,'La bonificación de puntos modificó las monedas');
      }));
      results.push(await check('Escudo intercepta un proyectil real antes de ensuciar la pantalla',async()=>{
        fresh();api.activate('shield');api.milkShot(1,false);api.advance(.4);
        assert(!api.powers.has('shield'),'No se consumió el escudo');assert(!api.snapshot().lens.visible,'Se activó la lente');
        api.milkShot(1,false);api.advance(.4);assert(api.snapshot().lens.visible,'El segundo proyectil no salpicó');
        const lens=Number(game.getComputedStyle(doc.getElementById('milk-lens')).zIndex);
        for(const id of ['hud','power-hud','run-controls'])assert(Number(game.getComputedStyle(doc.getElementById(id)).zIndex)>lens,id+' queda detrás de la lente');
      }));
      results.push(await check('Turbo/vuelo excluyentes, altura de salto y aterrizaje seguro',async()=>{
        fresh();api.activate('bounce');api.command('jump');near(api.state.vy,game.boyberryRules.rules.jump*Math.sqrt(1.4));
        api.activate('turbo');safeAdvance(.8);assert(api.state.speed>api.snapshot().baseSpeed*1.2,'Falta turbo');
        api.activate('jetpack');assert(!api.powers.has('turbo'),'Turbo sigue activo');safeAdvance(.8);
        assert(api.state.y>3,'No vuela');api.command('right');api.advance(.2);assert(api.state.lane===2,'Cambio de carril bloqueado');
        api.clearProps();api.spawnObstacle('wall',2,api.state.speed*.7);api.powers.end('jetpack');
        assert(api.state.lane!==2,'Aterrizaje hacia obstáculo');api.advance(1);near(api.state.y,0);assert(api.state.mode==='run','Capturado al aterrizar');
      }));
      results.push(await check('Pausa congela temporizadores; reinicio limpia los efectos',async()=>{
        fresh();api.activate('magnet');api.advance(.2);const before=api.snapshot().powers.remaining.magnet;
        api.pause();await frames(6);api.advance(2);near(api.snapshot().powers.remaining.magnet,before);
        api.resume();api.activate('magnet');near(api.snapshot().powers.remaining.magnet,10);
        api.capture('Comprobación de reinicio');api.start();assert(api.snapshot().powers.active.length===0,'Quedan poderes activos');
      }));
      results.push(await check('Catálogo completo, búsqueda, rareza, familia y miniatura de la misma receta',async()=>{
        api.capture('Comprobación de tienda');click('gameover-shop');await frames(4);click('catalog-tab');
        change('character-filter','orslok');change('family-filter','all');change('rarity-filter','all');
        const search=doc.getElementById('skin-search');search.value='cientifico';search.dispatchEvent(new game.Event('input',{bubbles:true}));
        assert(doc.querySelectorAll('.skin-card').length===10,'Búsqueda incorrecta');change('rarity-filter','uncommon');
        change('family-filter','profesiones');assert(doc.querySelectorAll('.skin-card').length===3,'Filtros incorrectos');
        click('reset-filters');assert(doc.getElementById('skin-results').textContent.startsWith('350 skins'),'Falta catálogo completo');
        const first=doc.querySelector('.skin-card');first.click();const id=first.dataset.skin;
        for(let i=0;i<120&&!first.querySelector('img')?.naturalWidth;i++)await frames();
        assert(first.querySelector('img')?.naturalWidth>0,'La miniatura WebGL no se generó');
        assert(game.boyberryCatalog.byId.get(id).thumbnail.recipeId===id,'Miniatura de otra receta');
      }));
      results.push(await check('Compra duplicada cobra una vez; equipar y recargar conserva el inventario',async()=>{
        await api.progress.reward('qa-fixture-'+Date.now(),10000,0,0);
        const offers=api.progress.rotation();const id=offers.ids.find(id=>game.boyberryCatalog.byId.get(id).target==='orslok');
        const skin=game.boyberryCatalog.byId.get(id),owned=api.progress.state.owned.includes(id),balance=api.progress.state.coins;
        const outcomes=await Promise.all([api.progress.buy(id,offers.slot),api.progress.buy(id,offers.slot)]);
        assert(outcomes.filter(value=>value==='bought').length===(owned?0:1),'Cobro duplicado');
        assert(api.progress.state.coins===balance-(owned?0:skin.price),'Saldo incorrecto');
        await api.progress.equipRunner(id);const reloaded=await game.openBoyberryProgress();
        assert(reloaded.state.runnerEquipped===id&&reloaded.state.owned.includes(id),'No conserva el equipo');
        assert(reloaded.state.coins===api.progress.state.coins,'No conserva saldo');
        click('close-wardrobe');api.view.setRunnerSkin(skin);assert(api.view.runner.root.userData.recipeId===id,'No equipa el modelo');
      }));
      $('data').textContent=JSON.stringify({passed:results.filter(Boolean).length,total:results.length,
        storage:api.progress.storage,scope:api.progress.storageScope,viewport:[game.innerWidth,game.innerHeight],
        render:api.view.metrics(),visuals:api.snapshot().visuals},null,2);
      $('phase').textContent=`${results.filter(Boolean).length} / ${results.length} comprobaciones aprobadas en este navegador.`;
      api.start();api.manual(false);
    }catch(error){$('phase').textContent=error.message;}
    finally{running=false;$('run-tests').disabled=false;}
  }
  async function ready(){
    if(location.protocol==='file:'){$('phase').textContent='Abre esta página con el servidor HTTP descrito en LEEME.txt para permitir la comprobación entre documentos.';return;}
    const deadline=performance.now()+60000;
    while(performance.now()<deadline){
      try{game=frame.contentWindow;api=game.boyberryDebug;doc=game.document;if(api&&doc.getElementById('play')&&!doc.getElementById('play').disabled)break;}catch{}
      await tick();
    }
    if(!api){$('phase').textContent='El juego no pudo iniciar WebGL. Revisa su aviso y la consola del navegador.';return;}
    if(api.progress.storageScope!=='qa'){$('phase').textContent='No se detectó el guardado QA. No se modificarán datos.';return;}
    for(const id of game.boyberryPowers.ids){const option=document.createElement('option');option.value=id;option.textContent=game.boyberryPowers.definitions[id].name;$('power').append(option);}
    for(const id of ['run-tests','activate','stop','open-catalog'])$(id).disabled=false;
    $('phase').textContent='Preparado. Las pruebas gráficas se ejecutarán en este navegador con una cartera QA independiente.';
  }
  $('run-tests').addEventListener('click',suite);
  $('desktop').addEventListener('click',()=>{frame.style.width='1280px';frame.style.height='720px';});
  $('mobile').addEventListener('click',()=>{frame.style.width='390px';frame.style.height='844px';});
  $('activate').addEventListener('click',()=>{fresh();api.activate($('power').value);api.manual(false);frame.contentWindow.focus();});
  $('stop').addEventListener('click',()=>{if(api.state.mode==='paused'){api.resume();api.manual(false);frame.contentWindow.focus();}else api.pause();});
  $('open-catalog').addEventListener('click',()=>{if(api.state.mode==='run')api.capture('Inspección de vestuario');click(api.state.mode==='over'?'gameover-shop':'open-shop');click('catalog-tab');});
  frame.addEventListener('load',ready);
})();
