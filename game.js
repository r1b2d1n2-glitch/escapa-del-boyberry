(() => {
  const { rules, limits, speedAt, seedNumber, create: createPatterns, randomFor, jumpStep, lateralStep, clears, depthOf, laneX } = window.boyberryRules;
  const COINS_PER_TEST = 10;
  const powerSystem = window.boyberryPowers;
  const powerConfig = powerSystem.config;
  const numberFormat = new Intl.NumberFormat('es-ES');
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const smooth = (from, to, gain, dt) => to + (from - to) * Math.exp(-gain * dt);

  const SETTINGS_KEY = 'boyberry.settings.v1';
  const graphicLevels = ['auto','low','medium','high','ultra'];
  function getSettings() {
    const defaults = { music:65, effects:82, graphics:'auto', milk:'normal', motion:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false, flashes:false };
    try {
      const value = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      for (const key of ['music','effects']) {
        if (Number.isFinite(value?.[key])) defaults[key] = clamp(value[key],0,100);
      }
      if (graphicLevels.includes(value?.graphics)) defaults.graphics = value.graphics;
      if (value?.milk==='reduced') defaults.milk='reduced';
      for(const key of ['motion','flashes']) if(typeof value?.[key]==='boolean') defaults[key]=value[key];
    } catch { /* En algunos navegadores, los archivos locales no tienen almacenamiento. */ }
    return defaults;
  }

  function makeSoundtrack(player) {
    const playlist = ['trakatr', 'a-pelo', 'orga-gay', 'trakanavidad', 'luces-bajo-la-pista'];
    let track = 0;
    let playing = false;
    let volume = .65;
    let intensity = 0;
    function updateVolume() { player.volume = volume * (.50+.38*intensity); }
    updateVolume();

    function selectTrack() {
      player.src = 'music/' + playlist[track] + '.mp3';
    }

    function setPlaying(next) {
      playing = next;
      if (!playing) {
        player.pause();
        return;
      }
      if (!player.getAttribute('src')) selectTrack();
      player.play().catch(() => {
        // El siguiente inicio o gesto de sonido puede reintentar la reproducción.
      });
    }

    player.addEventListener('ended', () => {
      track = (track + 1) % playlist.length;
      selectTrack();
      if (playing) setPlaying(true);
    });

    return {
      setPlaying,
      setVolume(value) { volume = value; updateVolume(); },
      react(distance) {
        const next = clamp(distance/420,0,1);
        if (Math.abs(next-intensity)>.025 || next===0 && intensity!==0) { intensity=next; updateVolume(); }
        return playing && !player.paused && volume > 0
          ? window.boyberryMusicPulse(playlist[track],player.currentTime)
          : 0;
      }
    };
  }

  function makeAudio() {
    const sounds = {
      jump: [[0, .13, 290, 650, 'triangle', .12]],
      slide: [[0, .17, 260, 74, 'sawtooth', .075]],
      kit: [[0, .09, 830, 970, 'sine', .13], [.065, .13, 1220, 1550, 'triangle', .13]],
      lane: [[0, .07, 270, 350, 'triangle', .065]],
      wood: [[0,.087,109,66,'triangle',.053],[.004,.045,215,104,'square',.018]],
      step: [[0,.061,133,77,'triangle',.031]],
      door: [[0,.21,131,54,'triangle',.065],[.05,.17,78,43,'sine',.056]],
      bar: [[0,.29,112,96,'sine',.032],[.074,.12,1332,1092,'triangle',.025],[.12,.14,1017,810,'sine',.021]],
      crowd: [[0,.56,99,68,'triangle',.061],[.08,.38,134,96,'sine',.023]],
      'milk-charge': [[0,.097,610,870,'triangle',.096],[.12,.10,875,1140,'sine',.08]],
      'milk-fire': [[0,.16,280,112,'triangle',.086],[.014,.10,525,118,'sawtooth',.034]],
      'milk-splat': [[0,.16,215,59,'triangle',.155],[.022,.18,101,39,'sine',.12],[.006,.072,735,125,'sawtooth',.054]],
      'power-turbo': [[0,.12,180,620,'sawtooth',.08],[.08,.16,520,1040,'triangle',.10]],
      'power-magnet': [[0,.13,390,780,'sine',.10],[.10,.15,780,520,'sine',.09]],
      'power-bounce': [[0,.10,320,640,'triangle',.11],[.09,.12,640,1280,'triangle',.09]],
      'power-double': [[0,.10,523,523,'sine',.10],[.08,.12,784,784,'sine',.09],[.15,.12,1047,1047,'sine',.09]],
      'power-shield': [[0,.18,620,930,'sine',.10],[.08,.20,930,1240,'triangle',.07]],
      'power-jetpack': [[0,.16,150,510,'triangle',.10],[.09,.23,400,900,'sawtooth',.06]],
      'power-block': [[0,.07,980,240,'triangle',.14],[.04,.15,520,160,'sine',.10]],
      'power-end': [[0,.11,540,370,'sine',.06]],
      select: [[0, .08, 440, 570, 'triangle', .077]],
      purchase: [[0, .13, 523, 523, 'sine', .13], [.08, .15, 659, 659, 'triangle', .1], [.16, .21, 784, 1047, 'sine', .11]],
      chase: [[0, .19, 215, 136, 'sawtooth', .139], [.23, .27, 250, 148, 'sawtooth', .115]],
      capture: [[0, .37, 370, 165, 'sawtooth', .14], [.2, .38, 274, 105, 'square', .09], [.5, .47, 123, 51, 'triangle', .17]]
    };
    let context;
    let muted = false;
    let master=1;

    function unlock() {
      if (muted) return;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        context ||= new Audio();
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch {
        // El marcador y los controles también funcionan sin audio.
      }
    }

    function play(name) {
      if (!context || muted || master === 0 || context.state !== 'running') return;
      for (const [delay, duration, from, to, type, volume] of (sounds[name] || [])) {
        const start = context.currentTime + delay;
        const stop = start + duration;
        const oscillator = context.createOscillator();
        const amp = context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(from, start);
        oscillator.frequency.exponentialRampToValueAtTime(to, stop);
        amp.gain.setValueAtTime(.0001, start);
        amp.gain.exponentialRampToValueAtTime(Math.max(.0001,volume*master), start + .017);
        amp.gain.exponentialRampToValueAtTime(.0001, stop);
        oscillator.connect(amp);
        amp.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(stop + .014);
        oscillator.onended = () => { oscillator.disconnect(); amp.disconnect(); };
      }
    }

    return {
      get muted() { return muted; },
      setVolume(value) { master=value; },
      unlock,
      play,
      toggle() {
        muted = !muted;
        if (!muted) unlock();
        if (muted && context?.state === 'running') context.suspend().catch(() => {});
      }
    };
  }

  window.startBoyberry = async function () {
    const byId = name => document.getElementById(name);
    const ui = Object.fromEntries([
      'menu', 'gameover', 'paused', 'hud', 'warning', 'impact', 'tests', 'distance',
      'final-tests', 'final-distance', 'final-coins', 'play', 'retry', 'pause', 'resume', 'sound', 'load-status',
      'open-shop', 'open-inventory', 'gameover-shop', 'menu-balance', 'menu-collection',
      'open-settings','close-settings','club-settings','music-volume','effects-volume','music-value',
      'effects-value','graphics-quality','zone-label','reduce-motion','reduce-flashes','intro','skip-intro','hint','best','run-seed','loss-reason',
      'milk-warning','milk-lens','milk-intensity','power-hud','power-notice','score','final-score',
      'open-rank','rank-menu-label','rank-final','gameover-rank','return-menu','leave-run','ending','play-status'
    ].map(id => [id, byId(id)]));
    const warningBar = ui.warning.querySelector('i');
    const progress = await window.openBoyberryProgress();
    const view = window.makeBoyberryScene(byId('viewport'));
    const audio = makeAudio();
    let replaying=false, replayFailed=false;
    const playSound=audio.play;
    audio.play=(...args)=>{if(!replaying)playSound(...args);};
    const milkLens = window.makeBoyberryMilkLens(ui['milk-lens']);
    const milk = window.makeBoyberryMilk({view,lens:milkLens,warning:ui['milk-warning'],sound:audio.play,
      blockHit:()=>powers.block('projectile'),onHit:()=>{state.errors++;state.lastError=state.distance;}});
    function syncProgress() {
      const { coins, owned, equipped } = progress.state;
      const { byId } = window.boyberryCatalog;
      ui['menu-balance'].textContent = numberFormat.format(coins);
      ui['menu-collection'].textContent = owned.length + ' / ' + byId.size + ' skins';
      view.setChaserSkin(byId.get(equipped));
      view.setRunnerSkin?.(byId.get(progress.state.runnerEquipped));
      ui.best.textContent=progress.state.best ? meters(progress.state.best) : '—';
      const ranked=progress.state.ranked;
      if(ranked)ui['rank-menu-label'].textContent=window.boyberryRankRules.rank(ranked.pr).label+
        ' · '+numberFormat.format(ranked.pr)+' PR'+(ranked.pending?' · Ronda pendiente':'');
    }

    const shop = window.makeBoyberryShop(progress, syncProgress, sound => {
      audio.unlock();
      audio.play(sound);
    });
    syncProgress();
    const soundtrack = makeSoundtrack(byId('soundtrack'));
    const settings = getSettings();
    const { span, zones, create: createRoute } = window.boyberryRoute;
    let activeGraphics;
    function applySettings() {
      soundtrack.setVolume(settings.music/100);
      audio.setVolume(settings.effects/100);
      const graphics = settings.graphics === 'auto' ? (window.innerWidth<650 ? 'low' : 'medium') : settings.graphics;
      if (graphics !== activeGraphics) {
        activeGraphics=graphics;
        view.setQuality(graphics);
      }
      ui['music-volume'].value=settings.music;
      ui['effects-volume'].value=settings.effects;
      ui['music-value'].textContent=settings.music+' %';
      ui['effects-value'].textContent=settings.effects+' %';
      ui['graphics-quality'].value=settings.graphics;
      ui['milk-intensity'].value=settings.milk;
      milkLens.setReduced(settings.milk==='reduced');
      ui['reduce-motion'].checked=settings.motion;
      document.body.dataset.reducedMotion=String(settings.motion);
      document.body.dataset.reducedFlashes=String(settings.flashes);
      ui['reduce-flashes'].checked=settings.flashes;
    }
    function saveSetting(key,value) {
      settings[key]=value;
      applySettings();
      try { localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings)); }
      catch { /* Los cambios se mantienen mientras la pestaña está abierta. */ }
    }
    applySettings();
    const props = [];
    const flyingKits = [];
    const state = {
      mode: 'menu', lane: 1, x: 0, y: 0, vy: 0, turn: 0, cameraX: 0, distance: 0,
      speed: rules.initialSpeed, tests: 0, stride: 0, slide: 0, crouch: 0, chase: 0, shake: 0,
      chaserX: 1.7, chaserZ: 5.0, route: createRoute(41), beat:0, clubEvent:0,
      score:0, elapsed:0, clean:0, errors:0, lastError:-Infinity, queue:'normal', powerTurbo:0, powerFlight:false, powerLanding:0
    };
    const powerHUD=powerSystem.makeHUD(ui['power-hud'],ui['power-notice']);
    let landing=null, landingGrace=0, powerSpawner, flightCoinNext=0;
    const powers=powerSystem.create({
      onStart(id,refreshed){
        powerHUD.announce(id,refreshed);
        audio.play('power-'+id);
        view.powerVisuals.burst(id,state.x,state.y+1.05,0,state.reducedFlashes);
        if(id==='jetpack'){
          state.slide=state.crouch=state.vy=0;landing=null;landingGrace=0;
          flightCoinNext=state.distance+state.speed*.75;
          spawnFlightCoins();
        }
      },
      onEnd(id,reason){
        if(id==='jetpack' && state.mode==='run')beginLanding();
        if(reason==='expired')audio.play('power-end');
      },
      onBlock(kind,id){
        if(id==='jetpack')return;
        audio.play('power-block');
        view.powerVisuals.burst(id,state.x,state.y+1,0,state.reducedFlashes);
      }
    });
    let generator, routeRandom, markedTests, markedDistance, markedScore, runId, finishedRun;
    let introSeen=false, introLeft=0, buffered=null, lastHint='', resetClock=true;
    let roomIndex=0, stepIndex=0, nextEvent=0;
    let resumeAfterSettings=false;
    let swipe;
    const rankRules=window.boyberryRankRules;
    const checkpoint=window.boyberryCheckpoint.create(progress.storageScope);
    const rankRows=[];
    let activeRound=null, releaseRankLock=null, rankInputs=[], rankTick=0, liveRace, markedStandings=-1;
    async function acquireRankLock(){
      if(!window.navigator.locks?.request)return true;
      return new Promise(resolve=>{
        window.navigator.locks.request('boyberry.rank.'+progress.storageScope,{ifAvailable:true},lock=>{
          if(!lock){resolve(false);return;}
          return new Promise(release=>{releaseRankLock=release;resolve(true);});
        }).catch(()=>resolve(false));
      });
    }
    function unlockRank(){
      releaseRankLock?.();
      releaseRankLock=null;
    }
    function storeCheckpoint(){
      if(activeRound&&!replaying&&(state.mode==='run'||state.mode==='paused')&&
        checkpoint.write(activeRound,rankTick,rankInputs))rankInputs=[];
    }
    let startingRanked=false;
    async function playRanked(){
      if(startingRanked || activeRound)return false;
      startingRanked=true;
      try{
        if(!await acquireRankLock())throw new Error('Ya hay una ronda abierta en otra ventana.');
        try{
          const round=await progress.startRanked();
          if(!round){unlockRank();return false;}
          begin('ranked',round);
          syncProgress();
          storeCheckpoint();
          return true;
        }catch(error){unlockRank();throw error;}
      }finally{startingRanked=false;}
    }
    async function playFromMenu(){
      if(startingRanked||activeRound)return;
      ui['play-status'].textContent='';
      audio.unlock();
      try{
        if(!await playRanked()&&progress.state.ranked.pending)await rankUI.open();
      }catch(error){
        ui['play-status'].textContent=error.message||'No se pudo iniciar la carrera.';
      }
    }
    function practiceRanked(){
      if(startingRanked||activeRound)return false;
      begin('practice');
      return true;
    }
    function recoverRanked(round,check=false){
      if(check)return Boolean(round&&checkpoint.header(round));
      return resumeCheckpoint(round);
    }
    async function resumeCheckpoint(round){
      if(!round)return false;
      if(!await acquireRankLock())throw new Error('Ya hay una ronda abierta en otra ventana.');
      let ok=false;
      try{
        await progress.refreshRanked();
        if(progress.state.ranked.pending?.id!==round.id)return false;
        const saved=checkpoint.read(round);
        if(!saved)return false;
        if(saved.final){
          begin('ranked',round);
          const {stats,reason,runId:receiptId}=saved.final;
          Object.assign(state,stats);
          runId=receiptId;
          capture(reason);
          ok=true;
          return true;
        }
        replaying=true;replayFailed=false;
        begin('ranked',round);
        let input=0;
        for(let tick=0;tick<=saved.tick&&!replayFailed;tick++){
          if(tick>0&&tick%2400===0)await new Promise(resolve=>setTimeout(resolve,0));
          while(saved.inputs[input]?.[0]===tick){
            command(saved.inputs[input++][1],true);
          }
          if(tick<saved.tick)step(rules.step);
        }
        if(replayFailed){
          checkpoint.clear(round.id);
          clearTrack();setMode('menu');
          return false;
        }
        rankInputs=[];
        rankTick=saved.tick;
        syncProgress();
        updateHUD();
        ok=true;
        return true;
      }finally{replaying=false;if(!ok){activeRound=null;unlockRank();}}
    }
    async function abandonPending(id){
      const pending=progress.state.ranked.pending;
      if(pending?.id===id&&checkpoint.header(pending)?.final)
        throw new Error('La carrera ya terminó. Usa Reanudar para guardar el resultado.');
      const isCurrent=activeRound?.id===id;
      if(!isCurrent&&!await acquireRankLock())throw new Error('Pausa y abandona desde la ventana donde se está jugando.');
      try{
        const result=await progress.abandonRanked(id);
        if(result)checkpoint.clear(id);
        return result;
      }finally{unlockRank();}
    }
    const liveRankUI=window.makeBoyberryLiveRankUI(byId('live-rank'));
    const rankUI=window.makeBoyberryRankedUI(progress,{
      practice:practiceRanked,resume:recoverRanked,abandon:abandonPending,changed:syncProgress
    });

    function meters(value) { return numberFormat.format(Math.floor(value)) + ' m'; }

    function setMode(mode) {
      state.mode = mode;
      document.body.dataset.mode = mode;
      ui.menu.hidden = mode !== 'menu';
      ui.intro.hidden = mode !== 'intro';
      buffered=null;
      swipe=undefined;
      resetClock=true;
      ui.gameover.hidden = mode !== 'over';
      ui.paused.hidden = mode !== 'paused';
      ui.hud.hidden = mode !== 'run' && mode !== 'paused';
      ui.pause.hidden = mode !== 'run';
      if (mode !== 'run') ui.warning.hidden = true;
      soundtrack.setPlaying((mode === 'run' || mode === 'intro') && !audio.muted);
    }

    function spawn(type, lane, distance, height = .84) {
      const variant = type === 'kit' ? null : state.route.variantAt(type==='mobile'?'wall':type,distance,lane);
      const model = view.takeProp(type,variant);
      const x = view.LANES[lane];
      const spin = Math.random() * Math.PI * 2;
      model.position.set(x, type === 'kit' ? height : 0, state.distance - distance);
      model.rotation.set(0, 0, 0);
      props.push({ type, variant, lane, x, distance, height, spin, model, passed:false });
    }

    function spawnPower(id,lane,distance){
      if(!powerSystem.definitions[id])return;
      const model=view.powerVisuals.take(id),x=view.LANES[lane],height=1.13;
      model.position.set(x,height,state.distance-distance);
      props.push({type:'power',powerId:id,lane,x,distance,height,model,passed:false});
    }
    function release(prop){
      if(prop.type==='power')view.powerVisuals.release(prop.powerId,prop.model);
      else view.releaseProp(prop.type,prop.model);
    }
    function spawnFlightCoins(){
      // La ruta aérea reutiliza las cajas/monedas actuales y su recompensa.
      // Se limita al tramo alcanzable de vuelo, sin multiplicar la economía.
      const end=state.distance+state.speed*(powerConfig.definitions.jetpack.duration-.35);
      const baseLane=state.lane;
      let count=0;
      while(flightCoinNext<end && count<powerConfig.maxFlightCoins){
        const lane=[baseLane,(baseLane+1)%3,1][Math.floor(count/11)%3];
        if(!props.some(p=>p.type==='kit'&&p.flight&&Math.abs(p.distance-flightCoinNext)<1)){
          spawn('kit',lane,flightCoinNext,powerConfig.flightHeight+1.0);
          props[props.length-1].flight=true;
        }
        flightCoinNext+=powerConfig.flightCoinSpacing;count++;
      }
    }
    function beginLanding(){
      const maximumSpeed=Math.max(state.speed,speedAt(state.distance)*(1+powerConfig.speedBonus));
      const horizon=maximumSpeed*(powerConfig.landingDuration+powerConfig.landingGrace)+2.5;
      const blocked=new Set(props.filter(p=>p.type!=='kit'&&p.type!=='power'&&
        p.distance>=state.distance-1.6&&p.distance<=state.distance+horizon).map(p=>p.lane));
      const candidates=[0,1,2].filter(lane=>!blocked.has(lane));
      const lane=(candidates.length?candidates:[0,1,2]).sort((a,b)=>Math.abs(view.LANES[a]-state.x)-Math.abs(view.LANES[b]-state.x))[0];
      state.lane=lane;state.vy=0;state.slide=0;
      landing={left:powerConfig.landingDuration,from:state.y,lane};
    }

    function fillTrack() {
      while (generator.distance < state.distance + rules.horizon) {
        const row=generator.next();
        const pickup=powerSpawner?.reserve(row,speedAt(row.distance)*limits.turboReserve);
        if(pickup)spawnPower(pickup.id,pickup.lane,pickup.distance);
        const milkRow=milk.reserve(row,state.route,state.distance);
        for(const delta of [-4.6,-2.35,0,2.35,4.7]) spawn('kit',row.safe,row.distance+delta);
        if(state.queue!=='normal'&&(milkRow||row.obstacles.length)){
          row.projectile=milkRow;rankRows.push(row);
        }
        if(milkRow)continue;
        for(const {lane,type} of row.obstacles) spawn(type,lane,row.distance);
        const short=row.obstacles.find(item=>item.type==='low');
        const overhead=row.obstacles.find(item=>item.type==='high');
        if(short) for(const offset of [-.9,.85]) spawn('kit',short.lane,row.distance+offset,1.98);
        if(overhead) for(const offset of [-.9,.85]) spawn('kit',overhead.lane,row.distance+offset,.58);
      }
    }

    function clearTrack() {
      for (const prop of props) release(prop);
      for (const kit of flyingKits) view.releaseProp('kit', kit.model);
      props.length = 0;
      rankRows.length=0;
      flyingKits.length = 0;
      milk.reset();
      powers.reset();powerHUD.reset();view.powerVisuals.reset();
      landing=null;landingGrace=0;
      state.powerTurbo=state.powerLanding=0;state.powerFlight=false;
    }

    function begin(queue='normal',round=null) {
      activeRound=round;
      rankInputs=[];rankTick=0;markedStandings=-1;
      liveRace=round?window.boyberryRivals.createRace(round):null;
      liveRankUI.reset(round?.profiles??[]);
      const profile=window.boyberryDifficulty.profile(queue,
        round?.group??rankRules.rank(progress.state.ranked.pr).key,round?.version);
      if(!replaying)audio.unlock();
      runId = window.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      const chosen=new URLSearchParams(window.location?.search || '').get('semilla');
      const seed=round?.seed??(chosen && /^\d{1,10}$/.test(chosen) ? Number(chosen)>>>0 : chosen ? seedNumber(chosen) : Math.floor(Math.random()*0x100000000));
      routeRandom=randomFor(seed^0xf01d3ab9);
      clearTrack();
      Object.assign(state, {
        lane: 1, x: 0, y: 0, vy: 0, turn: 0, cameraX: 0, distance: 0,
        speed: rules.initialSpeed, tests: 0, stride: 0, slide: 0, crouch: 0, chase: 0, shake: 0,
        chaserX: 1.7, chaserZ: 5.0,
        route:createRoute(seed),seed,beat:0,clubEvent:0,intro:0,impact:0,reducedMotion:settings.motion,reducedFlashes:settings.flashes,
        score:0,powerTurbo:0,powerFlight:false,powerLanding:0,elapsed:0,clean:0,errors:0,lastError:-Infinity,queue
      });
      roomIndex=0;
      stepIndex=0;
      nextEvent=60+routeRandom()*56;
      ui['zone-label'].textContent=zones.entry.name;
      markedTests = markedDistance = markedScore = -1;
      powerSpawner=powerSystem.createSpawner(seed,randomFor,profile.powerSpacing);
      // El espaciado admite también el +25% del turbo y su salida gradual.
      generator=createPatterns(seed,{first:65,profile});
      for (const d of [6, 8.5, 11, 13.5]) spawn('kit', 1, d);
      spawn('low', 1, 22);
      spawn('kit', 1, 21, 1.97);
      spawn('kit', 1, 23, 1.97);
      spawn('high', 1, 36);
      for (const d of [31, 33.5, 36, 38.5]) spawn('kit', 1, d, .57);
      spawn('wall', 1, 50);
      if(queue!=='normal')for(const [distance,type] of [[22,'low'],[36,'high'],[50,'wall']]){
        rankRows.push({distance,obstacles:[{lane:1,type}]});
      }
      for (const d of [44, 46, 48, 50, 52]) spawn('kit', 2, d);
      fillTrack();
      if(queue==='normal' && !introSeen && !settings.motion){
        introSeen=true;
        introLeft=rules.introSeconds;
        setMode('intro');
      }else startRun();
      updateHUD();
      document.activeElement?.blur();
    }
    function startRun(){
      introSeen=true;
      state.intro=1;
      setMode('run');
      document.activeElement?.blur();
    }

    function updateHUD() {
      const showLive=Boolean(liveRace&&state.mode==='run'&&!replaying);
      liveRankUI.show(showLive);
      const slice=Math.floor(state.elapsed*4);
      if(showLive&&slice!==markedStandings){
        markedStandings=slice;
        liveRankUI.render(rankRules.standings(liveRace.sample(state.elapsed),state),
          progress.state.ranked.pr,state.elapsed);
      }
      if (markedTests !== state.tests) {
        markedTests = state.tests;
        ui.tests.textContent = numberFormat.format(state.tests);
      }
      if (markedDistance !== Math.floor(state.distance)) {
        markedDistance = Math.floor(state.distance);
        ui.distance.textContent = meters(state.distance);
      }
      if(markedScore!==Math.floor(state.score)){
        markedScore=Math.floor(state.score);
        if(ui.score)ui.score.textContent=numberFormat.format(markedScore);
      }
      powerHUD.render(powers.snapshot(),state.mode==='run'||state.mode==='paused');
      const hint = state.mode==='run' && state.distance<23
        ? (state.distance<9 ? (window.matchMedia?.('(pointer:coarse)').matches ? 'Desliza a los lados para cambiar de carril' : '← / →  Cambia de carril') :
          (window.matchMedia?.('(pointer:coarse)').matches ? 'Desliza hacia arriba para saltar' : '↑ / ESPACIO  Salta el obstáculo')) : '';
      if(hint!==lastHint){ lastHint=hint; ui.hint.textContent=hint; ui.hint.hidden=!hint; }
      const showWarning = state.mode === 'run' && state.chase > 0;
      ui.warning.hidden = !showWarning;
      if (showWarning) warningBar.style.transform = 'scaleX(' + (state.chase / rules.chaseTime) + ')';
      ui.impact.style.opacity = String(settings.flashes ? 0 : state.shake*.53);
    }

    function capture(reason) {
      if (state.mode !== 'run') return;
      if(replaying){replayFailed=true;return;}
      audio.play('capture');
      const round=activeRound;
      const practice=state.queue==='practice';
      const resultInput={id:round?.id,distance:state.distance,clean:state.clean,errors:state.errors,seconds:state.elapsed};
      const finalScore=Math.floor(state.score);
      const earned=state.tests*COINS_PER_TEST;
      if(round){
        const {distance,clean,errors,elapsed,tests,score}=state;
        checkpoint.writeFinal(round,rankTick,{stats:{distance,clean,errors,elapsed,tests,score},reason,runId});
      }
      clearTrack();
      ui.gameover.dataset.competitive=String(Boolean(round));
      ui.gameover.dataset.settled='false';
      ui.ending.textContent='¡TRAKATRA TE HA ATRAPADO!';
      ui['final-tests'].textContent = numberFormat.format(state.tests);
      ui['final-distance'].textContent = meters(state.distance);
      ui['final-score'].textContent=numberFormat.format(round||practice?rankRules.performance(resultInput).score:finalScore);
      ui['final-coins'].textContent = practice?'—':'…';
      ui['loss-reason'].textContent=reason;
      ui['run-seed'].textContent='Semilla '+state.seed;
      ui['rank-final'].hidden=!round&&!practice;
      ui['rank-final'].textContent=practice?'Entrenamiento Ranked · Sin cambios de PR':round?'Guardando ronda…':'';
      ui['gameover-rank'].hidden=!round;
      ui['gameover-rank'].disabled=Boolean(round);
      rankUI.remember(null);
      byId('rank-result-summary').textContent='';
      const completed = runId;
      runId = null;
      finishedRun = completed;
      if(!practice)progress.reward(completed,earned,state.distance,finalScore,round?resultInput:undefined).then(outcome=>{
        syncProgress();
        if(round&&outcome)checkpoint.clear(round.id);
        if(finishedRun!==completed)return;
        if(!round){ui['final-coins'].textContent='+'+numberFormat.format(outcome);return;}
        if(!outcome){ui['rank-final'].textContent='Esta ronda ya se había resuelto.';ui['final-coins'].textContent='—';return;}
        const {coins,result}=outcome;
        const mine=result.entries.find(entry=>entry.id==='player');
        const delta=result.after-result.before;
        ui['rank-final'].textContent=mine.place+'º · '+(delta>0?'+':'')+delta+' PR · '+result.after+' PR · '+rankRules.rank(result.after).label;
        ui['final-coins'].textContent='+'+numberFormat.format(coins);
        rankUI.remember(result);
        rankUI.renderResults(result,byId('rank-result-summary'));
        ui.gameover.dataset.settled='true';
      }).catch(()=>{
        if(finishedRun!==completed)return;
        ui['final-coins'].textContent='Error al guardar';
        if(round)ui['rank-final'].textContent='La ronda quedó pendiente. Puedes recuperarla desde Clasificación.';
      }).finally(()=>{
        if(!round)return;
        activeRound=null;
        unlockRank();
        ui['gameover-rank'].disabled=false;
        ui.retry.disabled=false;
      });
      if(round)ui.retry.disabled=true;
      setMode('over');
      (round?ui['return-menu']:ui.retry).focus({preventScroll:true});
    }

    function spill(count) {
      for (let i = 0; i < count; i++) {
        const model = view.takeProp('kit');
        model.position.set(state.x, state.y + 1.32, .25);
        model.rotation.set(0, i, 0);
        flyingKits.push({
          model, time: .92, vx: (i - (count - 1) / 2) * 2.4, vy: 2.6 + i * .36, vz: 4.9 + i * .6
        });
      }
    }

    function hit(headOn) {
      if(landing || landingGrace>0 || powers.block('obstacle'))return;
      state.errors++;
      state.lastError=state.distance;
      state.shake = 1;
      if (headOn || state.chase > 0) {
        capture(headOn ? 'Choque frontal. Cambia de carril al ver una puerta o un bloqueo.' : 'Trakatra te alcanzó tras el segundo tropiezo.');
        return;
      }
      const lost = Math.min(3,state.tests);
      state.tests -= lost;
      spill(lost);
      state.chase = rules.chaseTime;
      state.impact=.22;
      state.speed *= .63;
      audio.play('chase');
    }

    // Se comprueba el volumen ocupado mientras el obstáculo cruza al jugador.
    // Una columna solo causa captura inmediata si el choque es frontal.
    function resolveProp(prop, z) {
      if (prop.passed) return;
      const gap = Math.abs(state.x - prop.x);
      if(prop.type==='power'){
        const reach=state.slide>0?.78:1.72;
        if(Math.abs(z)<.72&&gap<.74&&prop.height>=state.y-.17&&prop.height<=state.y+reach+.15){
          prop.passed=true;
          prop.model.visible=false;
          powers.activate(prop.powerId);
        }
        return;
      }
      if (prop.type === 'kit') {
        const reach = state.slide > 0 ? .78 : 1.72;
        if (Math.abs(z) <= .63 && gap < .66 && prop.height >= state.y - .17 && prop.height <= state.y + reach + .15) {
          state.tests++;
          prop.passed = true;
          prop.model.visible = false;
          audio.play('kit');
        }
        return;
      }
      const depth = depthOf(prop.type);
      if (Math.abs(z)>depth || gap>=(prop.model.userData?.hitRadius || 1.34)) return;
      if (!clears(prop.type,state.y,state.slide>0)) {
        const row=rankRows.find(row=>row.distance===prop.distance);
        if(row)row.contact=true;
        prop.passed = true;
        if(prop.variant==='door') audio.play('door');
        hit((prop.type==='wall'||prop.type==='mobile')&&gap<.79);
      }
    }

    function chaserTarget(preferred) {
      let blocked=0;
      for(const prop of props){
        if(prop.type==='kit'||prop.type==='power')continue;
        const relative=prop.model.position.z-state.chaserZ;
        if(relative>=-7.5 && relative<=1.28)blocked|=1<<prop.lane;
      }
      if(!blocked || blocked===7)return preferred;
      let target=preferred, minimum=Infinity;
      for(let lane=0;lane<3;lane++){
        if(blocked&(1<<lane))continue;
        const x=view.LANES[lane], cost=Math.abs(x-preferred)+.25*Math.abs(x-state.chaserX);
        if(cost<minimum){minimum=cost;target=x;}
      }
      return target;
    }
    function step(dt) {
      const {x:previousX,y:previousY,distance:previousDistance}=state;
      state.elapsed+=dt;
      if(activeRound&&!replaying)rankTick++;
      powers.step(dt);powerHUD.step(dt);
      const modifiers=powers.modifiers();
      landingGrace=Math.max(0,landingGrace-dt);
      state.powerTurbo=modifiers.turboBlend;
      state.powerFlight=modifiers.flying;
      state.powerLanding=landing?landing.left/powerConfig.landingDuration:0;
      state.chase = Math.max(0, state.chase - dt);
      state.shake = Math.max(0, state.shake - dt * 2.8);
      state.slide = Math.max(0,state.slide-dt);
      state.impact=Math.max(0,state.impact-dt);
      if(buffered){
        buffered.left-=dt;
        if(buffered.left<0 || tryAction(buffered.name))buffered=null;
      }
      state.crouch = smooth(state.crouch, state.slide > 0 ? 1 : 0, 23, dt);
      if(modifiers.flying){
        state.vy=0;state.slide=0;
        state.y=smooth(state.y,powerConfig.flightHeight,powerConfig.flightResponse,dt);
      }else if(landing){
        landing.left=Math.max(0,landing.left-dt);
        const t=1-landing.left/powerConfig.landingDuration;
        const eased=t*t*(3-2*t);
        state.y=landing.from*(1-eased);state.vy=0;
        if(landing.left<=1e-8){
          // La fila del generador siempre reserva un carril libre. Este último
          // chequeo también cubre una activación justo encima de un obstáculo.
          const blocked=new Set(props.filter(p=>p.type!=='kit'&&p.type!=='power'&&Math.abs(p.distance-state.distance)<2.1).map(p=>p.lane));
          if(blocked.has(state.lane)){
            const lane=[0,1,2].find(i=>!blocked.has(i));
            if(lane!==undefined)state.lane=lane;
          }
          state.x=view.LANES[state.lane];state.y=state.vy=0;
          landing=null;landingGrace=powerConfig.landingGrace;state.powerLanding=0;
        }
      }else if (state.y > 0 || state.vy > 0) {
        ({y:state.y,vy:state.vy}=jumpStep(state.y,state.vy,dt));
      }

      const targetX = view.LANES[state.lane];
      state.x = lateralStep(state.x,state.lane,dt);
      state.cameraX = smooth(state.cameraX, state.x, rules.cameraResponse, dt);
      state.turn = smooth(state.turn, clamp((targetX - state.x) / 1.4, -1, 1), 13, dt);
      const threat = state.chase > 0;
      const chaserX = threat ? state.x + 1.04 : state.x * .66 + 1.56;
      state.chaserX = smooth(state.chaserX, chaserTarget(clamp(chaserX, -2.8, 3.4)), 7, dt);
      state.chaserZ = smooth(state.chaserZ, threat ? 2.15 : 5.0, threat ? 4.5 : 1.65, dt);
      // Nunca se multiplica la velocidad anterior. El modificador se aplica
      // sobre la curva base; al terminar se vuelve a ella sin deriva.
      state.speed = smooth(state.speed, speedAt(state.distance)*modifiers.speed, 4.5, dt);
      state.distance += state.speed * dt;
      state.score += (state.distance-previousDistance)*modifiers.score;
      state.stride += dt * (10.3 + .28 * state.speed);
      const section = Math.floor(state.distance/span);
      const id = state.route.zoneAt(section);
      if (section !== roomIndex) {
        roomIndex=section;
        ui['zone-label'].textContent=zones[id].name;
        if(id==='bar') audio.play('bar');
        else if(['neon','lounge','bathroom'].includes(id)) audio.play('door');
      }
      const footstep = Math.floor(state.stride/Math.PI);
      if(footstep!==stepIndex) {
        stepIndex=footstep;
        if(state.y===0 && state.slide===0) audio.play(id==='bar' ? 'wood' : 'step');
        if(id==='bar' && footstep%17===0) audio.play('bar');
      }
      state.clubEvent=Math.max(0,state.clubEvent-dt);
      if(state.distance>=nextEvent) {
        nextEvent+=95+routeRandom()*110;
        state.clubEvent=3.0;
        audio.play('crowd');
      }

      fillTrack();
      for (let i = props.length - 1; i >= 0; i--) {
        const prop = props[i];
        const z = state.distance - prop.distance;
        if(prop.attract){
          prop.attract.age+=dt;
          const t=clamp(prop.attract.age/powerConfig.magnetTravel,0,1),e=t*t*(3-2*t);
          const origin=prop.attract;
          prop.model.position.set(origin.x+(state.x-origin.x)*e,
            origin.y+(state.y+1.05-origin.y)*e+Math.sin(t*Math.PI)*.65,
            origin.z*(1-e));
          prop.model.rotation.y+=dt*8;
          if(t>=1){state.tests++;audio.play('kit');release(prop);props.splice(i,1);}
          continue;
        }
        if (z > 13) {
          release(prop);
          props.splice(i, 1);
          continue;
        }
        prop.model.position.z = z;
        if(prop.type==='mobile'){
          prop.x=laneX(prop.lane)+Math.sin(z*.34+prop.lane)*limits.mobileTravel;
          prop.model.position.x=prop.x;
          prop.model.rotation.y=Math.sin(z*.34+prop.lane)*.12;
        }
        if (z > -40) prop.model.userData?.animate?.(state.stride);
        if (prop.type === 'kit') {
          prop.model.rotation.y = .79*Math.sin(prop.spin+state.stride*.19);
          prop.model.position.y = prop.height + Math.sin(prop.spin + state.stride * .23) * .075;
          if(!prop.passed&&modifiers.magnet&&z>=-powerConfig.magnetForward&&z<=.6&&
              Math.hypot(prop.x-state.x,prop.height-state.y-1.05,z)<powerConfig.magnetRadius){
            prop.passed=true;
            prop.attract={age:0,x:prop.model.position.x,y:prop.model.position.y,z};
            continue;
          }
        }
        resolveProp(prop, z);
        if (state.mode !== 'run') return;
      }

      for (let i = flyingKits.length - 1; i >= 0; i--) {
        const kit = flyingKits[i];
        kit.time -= dt;
        if (kit.time <= 0 || kit.model.position.y < .03) {
          view.releaseProp('kit', kit.model);
          flyingKits.splice(i, 1);
          continue;
        }
        kit.vy -= 12 * dt;
        kit.model.position.x += kit.vx * dt;
        kit.model.position.y += kit.vy * dt;
        kit.model.position.z += kit.vz * dt;
        kit.model.rotation.x += 8 * dt;
        kit.model.rotation.y += 6 * dt;
      }
      milk.step(dt,state,previousX,previousY,previousDistance);
      view.powerVisuals.step(dt,state,powers.snapshot());
      while(rankRows.length&&rankRows[0].distance<state.distance-(rankRows[0].projectile?6:.75)){
        const cleared=rankRows.shift();
        if(!cleared.contact&&!modifiers.flying&&!landing&&
          (!cleared.projectile||Math.abs(state.lastError-cleared.distance)>8))state.clean++;
      }
      if(activeRound&&!replaying&&rankTick%120===0)storeCheckpoint();
    }

    function tryAction(action){
      if(powers.has('jetpack')||landing)return false;
      if(state.y!==0 || state.vy!==0 || state.slide>0)return false;
      if(action==='jump')state.vy=rules.jump*powers.modifiers().jump;
      else state.slide=rules.slide;
      audio.play(action);
      return true;
    }
    function command(action,fromReplay=false) {
      if(replaying&&!fromReplay)return;
      if(state.mode==='intro'){startRun();return;}
      if(state.mode!=='run')return;
      if(action==='pause'){buffered=null;return;}
      if(activeRound&&!replaying)rankInputs.push([rankTick,action]);
      if(action==='left' || action==='right'){
        // El aterrizaje dura menos de un segundo y mantiene el carril seguro
        // elegido; en vuelo sí permanecen disponibles los tres carriles.
        if(landing)return;
        const lane=clamp(state.lane+(action==='left' ? -1 : 1),0,2);
        if(lane!==state.lane){state.lane=lane;audio.play('lane');}
        return;
      }
      if(!tryAction(action))buffered={name:action,left:rules.inputBuffer};
      else buffered=null;
    }

    function pause() {
      if(replaying)return;
      if (state.mode !== 'run') return;
      if(activeRound)rankInputs.push([rankTick,'pause']);
      storeCheckpoint();
      setMode('paused');
      ui.resume.focus({ preventScroll: true });
    }
    function resume() {
      if (state.mode !== 'paused') return;
      setMode('run');
      document.activeElement?.blur();
    }

    const keyActions = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide'
    };
    window.addEventListener('keydown', event => {
      if (shop.opened || rankUI.opened || ui['club-settings'].open) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.code;
      if (key === 'Space' && event.target instanceof HTMLButtonElement &&
          event.target !== ui.play && event.target !== ui.retry) return;
      if (keyActions[key] || key === 'KeyR' || key === 'Escape' || key === 'KeyP') event.preventDefault();
      if (event.repeat) return;
      if(state.mode==='intro' && (keyActions[key] || key==='Escape')){
        startRun();
      } else if (state.mode === 'menu' && key === 'Space' ||
          state.mode === 'over' && (key === 'Space' || key === 'KeyR')) {
        if(state.mode==='menu'||!ui.retry.disabled)retryRun();
      } else if (key === 'Escape' || key === 'KeyP') {
        if (state.mode === 'paused') resume();
        else pause();
      } else if (keyActions[key]) {
        command(keyActions[key]);
      }
    });

    window.addEventListener('pointerdown', event => {
      if (state.mode !== 'run' || event.pointerType !== 'touch' || !event.isPrimary || event.target.closest('button')) return;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    function readSwipe(event) {
      if (swipe?.id !== event.pointerId) return;
      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
      swipe = undefined;
      command(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy < 0 ? 'jump' : 'slide'));
    }
    window.addEventListener('pointermove', readSwipe);
    window.addEventListener('pointerup', event => {
      readSwipe(event);
      if (swipe?.id === event.pointerId) swipe = undefined;
    });
    window.addEventListener('pointercancel', event => {
      if (swipe?.id === event.pointerId) swipe = undefined;
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('blur',() => {
      swipe=undefined;
      buffered=null;
      resetClock=true;
      pause();
    });

    function retryRun(){
      if(state.mode==='over'&&state.queue==='practice')begin('practice');
      else return playFromMenu();
    }
    ui.play.addEventListener('click',playFromMenu);
    byId('play-practice').addEventListener('click',practiceRanked);
    ui['skip-intro'].addEventListener('click',startRun);
    ui.retry.addEventListener('click',retryRun);
    ui['return-menu'].addEventListener('click',()=>setMode('menu'));
    ui['leave-run'].addEventListener('click',async()=>{
      if(activeRound){
        if(!window.confirm('¿Abandonar esta ronda Ranked? Se descontarán hasta 38 PR.'))return;
        try{
          await abandonPending(activeRound.id);
          activeRound=null;
          syncProgress();
        }catch(error){window.alert(error.message||'No se pudo guardar el abandono.');return;}
      }
      clearTrack();
      setMode('menu');
    });
    ui.pause.addEventListener('click', pause);
    ui.resume.addEventListener('click', resume);
    document.querySelectorAll('[data-run-action]').forEach(button=>{
      button.addEventListener('pointerdown',event=>{
        event.preventDefault();audio.unlock();command(button.dataset.runAction);
      });
      button.addEventListener('click',event=>{
        if(event.detail===0){audio.unlock();command(button.dataset.runAction);}
      });
    });
    ui['open-shop'].addEventListener('click', () => shop.open('shop', ui['open-shop']));
    ui['gameover-shop'].addEventListener('click', () => shop.open('shop', ui['gameover-shop']));
    ui['open-inventory'].addEventListener('click', () => shop.open('inventory', ui['open-inventory']));
    ui.sound.addEventListener('click', () => {
      audio.toggle();
      soundtrack.setPlaying(state.mode === 'run' && !audio.muted);
      ui.sound.setAttribute('aria-pressed', String(!audio.muted));
      ui.sound.setAttribute('aria-label', audio.muted ? 'Activar sonido' : 'Desactivar sonido');
    });

    ui['open-settings'].addEventListener('click',() => {
      resumeAfterSettings = state.mode==='run';
      if (resumeAfterSettings) pause();
      byId('progress-tools').hidden=state.mode!=='menu'&&state.mode!=='over';
      ui['club-settings'].showModal();
    });
    ui['close-settings'].addEventListener('click',() => ui['club-settings'].close());
    ui['club-settings'].addEventListener('close',() => {
      if(resumeAfterSettings && !document.hidden) resume();
      resumeAfterSettings=false;
    });
    ui['music-volume'].addEventListener('input',event=>saveSetting('music',Number(event.currentTarget.value)));
    ui['effects-volume'].addEventListener('input',event=>saveSetting('effects',Number(event.currentTarget.value)));
    ui['graphics-quality'].addEventListener('change',event=>{
      if(graphicLevels.includes(event.currentTarget.value)) saveSetting('graphics',event.currentTarget.value);
    });
    ui['milk-intensity'].addEventListener('change',event=>{
      saveSetting('milk',event.currentTarget.value==='reduced' ? 'reduced' : 'normal');
    });

    for(const [field,key] of [['reduce-motion','motion'],['reduce-flashes','flashes']]){
      ui[field].addEventListener('change',event=>saveSetting(key,event.currentTarget.checked));
    }
    let debugManual=false;
    // Herramientas de QA locales: no existen en una partida normal.
    if(new URLSearchParams(window.location?.search||'').get('debug')==='1'){
      window.boyberryDebug={
        state,powers,progress,view,
        start(){begin();startRun();debugManual=true;return this.snapshot();},
        startRanked:playRanked,practiceRanked,recoverRanked,abandonPending,
        manual(value=true){debugManual=!!value;resetClock=true;},
        advance(seconds){
          debugManual=true;
          let left=Math.max(0,Math.min(120,Number(seconds)||0));
          while(left>1e-8&&state.mode==='run'){const dt=Math.min(rules.step,left);step(dt);left-=dt;}
          updateHUD();return this.snapshot();
        },
        activate(id){return powers.activate(id);},
        spawnPower(id,lane=state.lane,ahead=4){spawnPower(id,lane,state.distance+ahead);},
        spawnKit(lane=state.lane,ahead=4,height=.84){spawn('kit',lane,state.distance+ahead,height);},
        spawnObstacle(type='wall',lane=state.lane,ahead=4){spawn(type,lane,state.distance+ahead);},
        clearProps(){for(const prop of props)release(prop);props.length=0;},
        command,pause,resume,capture,
        milkHit(side=-1){return milk.impact(side);},
        milkShot(lane=state.lane,high=false){milk.injectShot(state,lane,high);},
        snapshot(){return {
          mode:state.mode,distance:state.distance,score:state.score,coinsEarned:state.tests*COINS_PER_TEST,
          tests:state.tests,speed:state.speed,baseSpeed:speedAt(state.distance),
          y:state.y,vy:state.vy,x:state.x,lane:state.lane,slide:state.slide,
          powers:powers.snapshot(),landing:landing?{...landing}:null,landingGrace,
          props:props.map(({type,powerId,lane,distance,height,passed,attract,model})=>({type,powerId,lane,distance,height,passed,attract:!!attract,visible:model.visible})),
          milk:milk.snapshot(),lens:milkLens.snapshot(),visuals:view.powerVisuals.stats(),
          save:JSON.parse(JSON.stringify(progress.state))
        };}
      };
    }
    window.addEventListener('pagehide',event=>{
      pause();
      if(!event?.persisted&&!activeRound)clearTrack();
    });
    window.addEventListener('pageshow',()=>{resetClock=true;});
    let previous = performance.now();
    let remaining = 0;
    function frame(time) {
      const dt = resetClock ? 0 : Math.min(.09,(time-previous)/1000);
      resetClock=false;
      previous = time;
      if (state.mode === 'run' && !debugManual && !replaying) {
        remaining += dt;
        while (remaining >= rules.step && state.mode === 'run') {
          step(rules.step);
          remaining -= rules.step;
        }
      } else {
        remaining = 0;
        if(state.mode==='intro' && !document.hidden){
          introLeft=Math.max(0,introLeft-dt);
          state.intro=1-introLeft/rules.introSeconds;
          if(introLeft===0)startRun();
        }
        state.shake = Math.max(0, state.shake - dt * 1.5);
      }
      state.reducedMotion=settings.motion;
      state.reducedFlashes=settings.flashes;
      state.beat=smooth(state.beat,soundtrack.react(state.distance),10,dt);
      updateHUD();
      if (!shop.opened&&!replaying) view.draw(state, time);
      milkLens.paint();
      requestAnimationFrame(frame);
    }
    view.draw(state, previous);
    ui['load-status'].hidden = true;
    ui.play.disabled = false;
    ui['open-shop'].disabled = false;
    ui['open-inventory'].disabled = false;
    ui['open-settings'].disabled = false;
    ui['open-rank'].disabled = false;
    byId('play-practice').disabled=false;
    requestAnimationFrame(frame);
  };
})();
