(() => {
  // Se conservan las claves y la base de datos de la primera versión: el cambio
  // es una migración del registro, no una partida nueva ni otra cartera.
  const qaParameters = typeof URLSearchParams === 'function' ? new URLSearchParams(window.location?.search || '') : null;
  const QA_MODE = qaParameters?.get('debug') === '1' && qaParameters?.get('qa') === '1';
  const STATE_KEY = QA_MODE ? 'boyberry.qa.progress.v1' : 'boyberry.progress.v1';
  const ROTATION_KEY = QA_MODE ? 'boyberry.qa.rotation.v1' : 'boyberry.rotation.v1';
  const DATABASE_NAME = QA_MODE ? 'boyberry-qa' : 'boyberry';
  const ranked = window.boyberryRanked;
  const SCHEMA_VERSION = ranked ? 3 : 2;
  const BACKUP_KEY = STATE_KEY + '.before-import';
  const COPY_FORMAT = 'escapa-del-boyberry:progreso';
  const MAX_COINS = Number.MAX_SAFE_INTEGER;
  const { byId, minutes, forSlot } = window.boyberryCatalog;
  const targetOf = skin => skin?.target === 'orslok' ? 'orslok' : 'trakatra';
  const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 180;
  const whole = value => Number.isSafeInteger(value) ? Math.max(0,value) : 0;

  function clean(value) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    // Los IDs de extensiones futuras se retienen aunque este cliente no los
    // conozca; la tienda solo muestra objetos presentes en su catálogo.
    const owned = Array.isArray(source.owned) ? [...new Set(source.owned.filter(validId))] : [];
    let equipped = owned.includes(source.equipped) ? source.equipped : null;
    let runnerEquipped = owned.includes(source.runnerEquipped) ? source.runnerEquipped : null;
    if (equipped && byId.get(equipped)?.target === 'orslok') {
      runnerEquipped ||= equipped;
      equipped = null;
    }
    if (runnerEquipped && byId.has(runnerEquipped) && targetOf(byId.get(runnerEquipped)) !== 'orslok') {
      runnerEquipped = null;
    }
    return {
      ...source,
      schemaVersion: Math.max(SCHEMA_VERSION,whole(source.schemaVersion)),
      coins: whole(source.coins),
      best: whole(source.best),
      bestScore: whole(source.bestScore),
      owned, equipped, runnerEquipped,
      ...(ranked ? { ranked:ranked.clean(source.ranked) } : {}),
      rewards: Array.isArray(source.rewards) ? [...new Set(source.rewards.filter(validId))].slice(-64) : []
    };
  }

  function readLocal() {
    try {
      const stored = localStorage.getItem(STATE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  }

  function openDatabase() {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open(DATABASE_NAME,1);
      let failed = false;
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('progress')) request.result.createObjectStore('progress');
      };
      request.onsuccess = () => {
        if (failed) request.result.close();
        else resolve(request.result);
      };
      request.onerror = () => { failed = true; reject(request.error); };
      request.onblocked = () => { failed = true; reject(new Error('Almacenamiento ocupado')); };
    });
  }

  window.openBoyberryProgress = async function () {
    let current = clean(null);
    let rememberRotation;
    let observedAt = 0;
    let observedTick = performance.now();
    let savedAt = -Infinity;
    let database;
    let saved = true;
    let localQueue = Promise.resolve();
    try {
      database = await openDatabase();
      database.onversionchange = () => { database.close(); database = null; };
    } catch {
      try {
        const probe = QA_MODE ? 'boyberry.qa.storage.probe' : 'boyberry.storage.probe';
        localStorage.setItem(probe,'1');
        localStorage.removeItem(probe);
      } catch { saved = false; }
    }

    function mirror(state) {
      try { localStorage.setItem(STATE_KEY,JSON.stringify(state)); }
      catch { /* IndexedDB sigue siendo la fuente de verdad si la copia falla. */ }
    }

    function transaction(update) {
      if (database) {
        return new Promise((resolve,reject) => {
          const tx = database.transaction('progress','readwrite');
          const store = tx.objectStore('progress');
          const request = store.get('player');
          let outcome;
          let failure;
          request.onsuccess = () => {
            try {
              // Si el jugador utilizó el modo localStorage y ahora hay IDB,
              // importa ese registro solo cuando la base aún no tiene partida.
              const raw = request.result === undefined ? readLocal() : request.result;
              const state = clean(raw);
              const status = update?.(state);
              if (update || request.result === undefined || !raw || raw.schemaVersion !== state.schemaVersion) store.put(state,'player');
              outcome = { state, status };
            } catch (error) {
              failure = error;
              tx.abort();
            }
          };
          tx.oncomplete = () => {
            mirror(outcome.state);
            resolve(outcome);
          };
          tx.onabort = () => reject(failure || tx.error || new Error('Cambios sin guardar'));
        });
      }

      function local() {
        let state = clean(current);
        if (saved) state = clean(readLocal());
        const status = update?.(state);
        if (saved) {
          // Un fallo de escritura no confirma ni cobra una compra: el estado
          // visible cambia solamente cuando termina esta transacción.
          localStorage.setItem(STATE_KEY,JSON.stringify(state));
        }
        return { state, status };
      }
      // Web Locks serializa también las pestañas. La cola mantiene la misma
      // garantía para pulsaciones repetidas si no existe esa API en el navegador.
      const task = () => saved && navigator.locks?.request
        ? navigator.locks.request(STATE_KEY,local) : Promise.resolve().then(local);
      const result = localQueue.then(task,task);
      localQueue = result.catch(() => {});
      return result;
    }

    async function apply(update) {
      const { state,status } = await transaction(update);
      current = state;
      return status;
    }

    function rotation(now = Date.now()) {
      const tick = performance.now();
      if (!rememberRotation) {
        try {
          const value = JSON.parse(localStorage.getItem(ROTATION_KEY));
          if (Number.isSafeInteger(value?.slot) && value.slot >= 0 && value.nextAt === (value.slot+1)*minutes) {
            const validOffers = Array.isArray(value.ids) && value.ids.length === 8 &&
              new Set(value.ids).size === 8 && value.ids.every(id => byId.has(id));
            // No cambia las ocho ofertas que ya estaban abiertas al actualizar.
            rememberRotation = validOffers ? { slot:value.slot, nextAt:value.nextAt, ids:value.ids.slice() } : forSlot(value.slot);
            observedAt = Number.isFinite(value.observedAt) ?
              Math.max(value.slot*minutes,Math.min(value.nextAt,value.observedAt)) : value.slot*minutes;
          }
        } catch { /* Recupera la ventana usando el reloj local. */ }
        observedTick = tick;
      }
      observedAt = Math.max(now,observedAt+Math.max(0,tick-observedTick));
      observedTick = tick;
      const slot = Math.max(0,Math.floor(observedAt/minutes));
      const changed = !rememberRotation || slot > rememberRotation.slot;
      if (changed) rememberRotation = forSlot(slot);
      if (changed || observedAt-savedAt >= 1000) {
        savedAt = observedAt;
        try {
          localStorage.setItem(ROTATION_KEY,JSON.stringify({ ...rememberRotation,observedAt:Math.floor(observedAt) }));
        } catch { /* La selección sigue siendo estable durante esta sesión. */ }
      }
      return { ...rememberRotation, ids:rememberRotation.ids.slice(), remaining:Math.max(0,rememberRotation.nextAt-observedAt) };
    }

    function equip(id,target) {
      return apply(state => {
        const skin = byId.get(id);
        const subject = target || (id && skin ? targetOf(skin) : 'trakatra');
        if (subject !== 'orslok' && subject !== 'trakatra') return 'invalid';
        if (id !== null && (!skin || targetOf(skin) !== subject || !state.owned.includes(id))) return 'locked';
        state[subject === 'orslok' ? 'runnerEquipped' : 'equipped'] = id;
        return 'equipped';
      });
    }

    function refreshRanked() {
      return apply(state => {
        ranked.advance(state.ranked);
        ranked.groupOf(state.ranked);
        return state.ranked;
      });
    }
    if(ranked)await refreshRanked();
    else await apply();
    rotation();

    return {
      get state() { return current; },
      get saved() { return saved; },
      get storage() { return database ? 'indexeddb' : saved ? 'localstorage' : 'memory'; },
      get storageScope() { return QA_MODE ? 'qa' : 'player'; },
      rotation,
      refresh() { return apply(); },
      buy(id,slot) {
        return apply(state => {
          const skin = byId.get(id);
          if (!skin) return 'invalid';
          if (state.owned.includes(id)) return 'owned';
          const offer = rotation();
          if (slot !== offer.slot || !offer.ids.includes(id)) return 'expired';
          const price = skin.tier.price;
          if (!Number.isSafeInteger(price) || price < 0) return 'invalid';
          if (state.coins < price) return 'funds';
          state.owned.push(id);
          state.coins -= price;
          return 'bought';
        });
      },
      equip,
      equipRunner(id) { return equip(id,'orslok'); },
      refreshRanked,
      startRanked() { return apply(state=>ranked.start(state.ranked)); },
      abandonRanked(id) { return apply(state=>ranked.finish(state.ranked,id,null,{abandon:true})); },
      exportCopy() { return { format:COPY_FORMAT,version:1,progress:current }; },
      readBackup() {
        try { return JSON.parse(localStorage.getItem(BACKUP_KEY)); }
        catch { return null; }
      },
      importCopy(copy) {
        const source=copy?.progress;
        const eligible=source&&typeof source==='object'&&!Array.isArray(source)&&
          ['coins','best','bestScore'].every(key=>source[key]===undefined||whole(source[key])===source[key])&&
          Array.isArray(source.owned)&&source.owned.length<=10000&&source.owned.every(validId)&&
          (source.ranked===undefined||source.ranked&&typeof source.ranked==='object'&&
            !Array.isArray(source.ranked)&&Number.isInteger(source.ranked.season)&&
            Number.isInteger(source.ranked.pr)&&source.ranked.pr>=0&&source.ranked.pr<=3000&&
            (!source.ranked.pending||ranked.validMatch(source.ranked.pending)));
        if(copy?.format!==COPY_FORMAT||copy.version!==1||!eligible)
          return Promise.reject(new Error('La copia de progreso no tiene un formato válido.'));
        return apply(state => {
          if(state.ranked?.pending)throw new Error('Resuelve primero la ronda Ranked pendiente.');
          // Save the previous complete profile before the import can commit.
          localStorage.setItem(BACKUP_KEY,JSON.stringify({format:COPY_FORMAT,version:1,progress:state}));
          const incoming=clean(source);
          if(ranked)incoming.ranked=ranked.mergeImport(source.ranked,state.ranked);
          incoming.rewards=[...new Set([...incoming.rewards,...state.rewards])].slice(-64);
          Object.assign(state,incoming);
          return 'imported';
        });
      },
      reward(runId,coins,distance,score,competitive) {
        return apply(state => {
          if (!validId(runId) || state.rewards.includes(runId)) return competitive ? null : 0;
          let result;
          if(competitive){
            result=ranked.finish(state.ranked,competitive.id,competitive);
            if(!result)return null;
          }
          const credit = whole(coins);
          const awarded = Math.min(credit,MAX_COINS-state.coins);
          state.coins += awarded;
          if (!competitive && Number.isFinite(distance)) state.best = Math.max(state.best,Math.min(MAX_COINS,Math.floor(distance)));
          if (!competitive && Number.isFinite(score)) state.bestScore = Math.max(state.bestScore,Math.min(MAX_COINS,Math.floor(score)));
          state.rewards.push(runId);
          state.rewards = state.rewards.slice(-64);
          return result ? {coins:awarded,result} : awarded;
        });
      }
    };
  };
  window.boyberryProgressSchema = { version:SCHEMA_VERSION,clean };
})();
