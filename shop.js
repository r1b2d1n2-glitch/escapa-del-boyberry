(() => {
  const format = new Intl.NumberFormat('es-ES');
  const PAGE_SIZE = 12;
  const THUMBNAIL_CACHE = 40;
  const targetOf = skin => skin?.target === 'orslok' ? 'orslok' : 'trakatra';
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

  function makePreview(mount) {
    const T = window.THREE;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36,1,.1,30);
    // Un único contexto para la vista activa y las miniaturas. No se crean
    // renderers ni modelos para cada una de las 700 tarjetas del catálogo.
    const renderer = new T.WebGLRenderer({ alpha:true,antialias:true,powerPreference:'low-power' });
    renderer.setClearColor(0,0);
    renderer.domElement.setAttribute('aria-hidden','true');
    mount.append(renderer.domElement);
    const models = new Map();
    const framing = new Map();
    const key = new T.DirectionalLight('#fff0dd',2.45);
    key.position.set(-3,6,6);
    scene.add(key);
    const rear = new T.DirectionalLight('#83ffc2',1.65);
    rear.position.set(1,4,-3);
    scene.add(rear,new T.HemisphereLight('#f0fff2','#658b73',2));
    const platform = new T.Mesh(new T.CylinderGeometry(.76,.84,.105,32),
      new T.MeshStandardMaterial({ color:'#264c3b',roughness:.56,metalness:.19 }));
    platform.position.y = -.071;
    scene.add(platform);
    const ring = new T.Mesh(new T.TorusGeometry(.704,.014,5,40),new T.MeshBasicMaterial({ color:'#42f577' }));
    ring.rotation.x = Math.PI/2;
    ring.position.y = -.014;
    scene.add(ring);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let selected;
    let subject = 'orslok';
    let angle = Math.PI-.24;
    let drag;
    let open = false;
    let automatic = !reduced.matches;
    let lastSize;
    let frame;
    let previousTime = 0;
    let clock = 0;
    let holdUntil = 0;

    function getModel(target) {
      if (!models.has(target)) {
        models.set(target,target === 'orslok'
          ? window.makeBoyberryRunner(T,scene,window.boyberryRunnerReference)
          : window.makeTrakatra(T,scene,window.trakatraReference,window.trakatraFaceReference));
      }
      for (const [id,model] of models) model.root.visible = id === target;
      return models.get(target);
    }

    function pose(model,target,phase) {
      if (target === 'orslok') model.pose(phase,0,false,true);
      else model.pose(phase,'portrait');
    }

    function draw(skin,target,viewAngle,width,height,thumb = false) {
      const ratio = thumb ? 1 : Math.min(devicePixelRatio || 1,1.5);
      const size = width+'/'+height+'/'+ratio;
      if (size !== lastSize) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width,height,false);
        camera.aspect = width/height;
        camera.updateProjectionMatrix();
        lastSize = size;
      }
      const model = getModel(target);
      model.setSkin(skin);
      const frameKey = skin?.id || target+'-original';
      let bounds = framing.get(frameKey);
      if (!bounds) {
        model.root.rotation.y = 0;
        pose(model,target,0);
        model.root.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(model.root);
        const extent = box.getSize(new T.Vector3());
        bounds = { height:extent.y, center:(box.max.y+box.min.y)/2,
          width:Math.max(extent.x,extent.z)*1.12 };
        framing.set(frameKey,bounds);
        if (framing.size > THUMBNAIL_CACHE) framing.delete(framing.keys().next().value);
      }
      const tangent = Math.tan(camera.fov*Math.PI/360);
      const distance = Math.max(bounds.height/(2*tangent),bounds.width/(2*tangent*camera.aspect))*1.16;
      camera.position.set(0,bounds.center+bounds.height*.085,distance);
      camera.lookAt(0,bounds.center,0);
      model.root.rotation.y = viewAngle;
      pose(model,target,thumb ? 0 : clock);
      ring.material.color.set(skin?.tier.color || '#39ff14');
      rear.color.set(skin?.tier.color || '#83ffc2');
      renderer.render(scene,camera);
    }

    function refresh() {
      if (!open || document.hidden || mount.clientWidth < 1 || mount.clientHeight < 1) return;
      draw(selected,subject,angle,mount.clientWidth,mount.clientHeight);
    }

    function loop(time) {
      if (!open) return;
      const dt = previousTime ? Math.min(.05,(time-previousTime)/1000) : 0;
      previousTime = time;
      clock += dt;
      if (automatic && !drag && time >= holdUntil) angle += dt*.24;
      // Una sola vista animada, a 30 Hz como máximo, también en móvil.
      if (!loop.painted || time-loop.painted >= 1000/30) {
        refresh();
        loop.painted = time;
      }
      frame = requestAnimationFrame(loop);
    }
    const observer = new ResizeObserver(refresh);
    observer.observe(mount);
    function turn(radians) {
      angle += radians;
      holdUntil = performance.now()+2200;
      refresh();
    }
    mount.addEventListener('keydown',event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -.3 : .3);
    });
    mount.addEventListener('pointerdown',event => {
      if (event.button !== 0 || event.target.closest('button')) return;
      drag = { id:event.pointerId,x:event.clientX };
      mount.setPointerCapture(event.pointerId);
    });
    mount.addEventListener('pointermove',event => {
      if (drag?.id !== event.pointerId) return;
      turn((event.clientX-drag.x)*.014);
      drag.x = event.clientX;
    });
    function stopDrag(event) { if (drag?.id === event.pointerId) drag = null; }
    mount.addEventListener('pointerup',stopDrag);
    mount.addEventListener('pointercancel',stopDrag);
    mount.addEventListener('lostpointercapture',stopDrag);
    mount.querySelector('#rotate-preview').addEventListener('click',() => turn(Math.PI/4));
    const autoButton = mount.querySelector('#auto-preview');
    function autoLabel() {
      autoButton.setAttribute('aria-pressed',String(automatic));
      autoButton.setAttribute('aria-label',automatic ? 'Pausar giro automático' : 'Activar giro automático');
      autoButton.textContent = automatic ? 'Ⅱ' : '▶';
    }
    autoButton.addEventListener('click',() => { automatic = !automatic; autoLabel(); });
    reduced.addEventListener('change',event => { automatic = !event.matches; autoLabel(); });
    autoLabel();

    return {
      show(skin,target = 'orslok') {
        selected = skin;
        subject = skin ? targetOf(skin) : target;
        if (!open) { open = true; previousTime = 0; frame = requestAnimationFrame(loop); }
        refresh();
      },
      hide() {
        open = false;
        drag = null;
        cancelAnimationFrame(frame);
        for (const model of models.values()) { model.setSkin(null); model.root.visible = false; }
      },
      thumbnail(skin) {
        const viewAngle = skin.thumbnail?.angle ?? Math.PI+.38;
        draw(skin,targetOf(skin),viewAngle,224,184,true);
        const result = renderer.domElement.toDataURL('image/webp',.84);
        refresh();
        return result;
      }
    };
  }

  window.makeBoyberryShop = function (progress,syncProgress,uiSound) {
    const { skins,byId,tiers,minutes } = window.boyberryCatalog;
    const $ = id => document.getElementById(id);
    const dialog = $('wardrobe-dialog');
    const grid = $('skin-grid');
    const stage = $('preview-stage');
    const detail = $('skin-detail');
    const rarity = $('rarity-filter');
    const family = $('family-filter');
    const character = $('character-filter');
    const search = $('skin-search');
    const notices = $('shop-status');
    const images = new Map();
    const pendingArt = [];
    let preview,artFrame,interval,opener;
    let tab = 'shop';
    let page = 0;
    let selected;
    let slot;
    let confirmation;
    let busy = false;
    let offerIds = new Set();
    const equippedId = target => progress.state[target === 'orslok' ? 'runnerEquipped' : 'equipped'];
    const selectedTarget = () => byId.get(selected)?.target || (character.value === 'trakatra' ? 'trakatra' : 'orslok');
    const artObserver = window.IntersectionObserver ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const image = entry.target;
        artObserver.unobserve(image);
        const skin = byId.get(image.dataset.skin);
        if (skin && !image.src) pendingArt.push({ image,skin });
      }
      if (pendingArt.length && !artFrame) artFrame = requestAnimationFrame(fillArt);
    },{ root:dialog,rootMargin:'100px' }) : null;

    function options(select,values) {
      const before = select.value;
      select.replaceChildren(...values.map(([value,name]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = name;
        return option;
      }));
      select.value = values.some(([value]) => value === before) ? before : 'all';
    }
    function populateFilters() {
      const matching = skins.filter(skin => character.value === 'all' || targetOf(skin) === character.value);
      const families = [...new Map(matching.map(skin => [skin.familyId || skin.family?.id || 'legacy',
        skin.familyName || skin.family?.name || 'Colección original'])).entries()];
      const visibleRarities = new Set(matching.map(skin => skin.tier.id));
      options(family,[['all','Todas las familias'],...families]);
      options(rarity,[['all','Todas las rarezas'],...tiers.filter(tier => visibleRarities.has(tier.id)).map(tier => [tier.id,tier.name])]);
    }
    populateFilters();

    function status(message = '',error = false) {
      notices.textContent = message;
      notices.dataset.error = String(error);
    }
    function updateSummary() {
      $('wallet').textContent = format.format(progress.state.coins);
      const matching = skins.filter(skin => character.value === 'all' || targetOf(skin) === character.value);
      const owned = new Set(progress.state.owned);
      $('collection').textContent = matching.filter(skin => owned.has(skin.id)).length+' / '+matching.length;
      $('collection-label').textContent = character.value === 'all' ? 'COLECCIÓN' : character.value.toUpperCase();
      $('storage-notice').hidden = progress.saved;
      syncProgress();
    }
    function describe(skin) {
      if (!skin) return selectedTarget() === 'orslok' ? 'Orslok · Atuendo original y tatuajes del modelo.' : window.describeBoyberrySkin();
      if (targetOf(skin) === 'orslok') return window.boyberryOrslokCatalog.describe(skin);
      return window.describeBoyberrySkin(skin);
    }
    function renderDetail() {
      const skin = byId.get(selected);
      const owned = Boolean(skin && progress.state.owned.includes(skin.id));
      const equipped = owned && equippedId(targetOf(skin)) === selected;
      const offered = offerIds.has(selected);
      const funds = skin && progress.state.coins >= skin.tier.price;
      detail.dataset.rare = skin?.tier.id || 'original';
      detail.style.setProperty('--rarity',skin?.tier.color || '#39ff14');
      $('detail-rarity').textContent = skin ? (targetOf(skin) === 'orslok' ? 'ORSLOK' : 'TRAKATRA')+' · '+skin.tier.name : selectedTarget().toUpperCase();
      $('detail-title').textContent = skin?.name || 'Atuendo original';
      $('detail-description').textContent = describe(skin);
      $('detail-availability').textContent = !skin ? '' : owned ?
        'Tuya para siempre. Puedes equiparla fuera de la rotación.' : offered ?
        'Disponible en las ocho ofertas de esta rotación.' : 'En el catálogo. Se podrá comprar cuando aparezca en la rotación.';
      $('equip-actions').hidden = Boolean(confirmation);
      $('buy-confirmation').hidden = !confirmation;
      const action = $('skin-action');
      action.hidden = !skin;
      action.disabled = busy || (!owned && (!offered || !funds));
      action.textContent = owned ? (equipped ? 'DESEQUIPAR' : 'EQUIPAR') : !offered ? 'FUERA DE ROTACIÓN' : funds ?
        'COMPRAR · '+format.format(skin.tier.price)+' T' : 'FALTAN '+format.format(skin.tier.price-progress.state.coins)+' T';
      $('reset-skin').hidden = !equippedId(selectedTarget()) || equipped;
      $('reset-skin').disabled = busy;
      $('buy-confirm').disabled = busy;
      $('buy-cancel').disabled = busy;
      if (confirmation) $('confirm-text').textContent = format.format(confirmation.skin.tier.price)+' trakamonedas por '+confirmation.skin.name+'.';
      if (dialog.open) preview?.show(skin,selectedTarget());
    }
    function fillArt() {
      artFrame = undefined;
      if (!dialog.open || !preview) return;
      const task = pendingArt.shift();
      if (!task) return;
      const { image,skin } = task;
      if (image.isConnected) {
        try {
          const url = images.get(skin.id) || preview.thumbnail(skin);
          image.src = url;
          image.dataset.ready = 'true';
          images.delete(skin.id);
          images.set(skin.id,url);
          if (images.size > THUMBNAIL_CACHE) images.delete(images.keys().next().value);
        } catch { image.alt = skin.name+' · Vista previa al seleccionar'; }
      }
      if (pendingArt.length) artFrame = requestAnimationFrame(fillArt);
    }
    function applySelection() {
      for (const button of grid.querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.skin === selected));
      renderDetail();
    }
    function element(tag,className,text) {
      const node = document.createElement(tag);
      node.className = className;
      if (text) node.textContent = text;
      return node;
    }
    function skinCard(skin) {
      const card = element('button','skin-card');
      card.type = 'button';
      card.dataset.skin = skin.id;
      card.dataset.rare = skin.tier.id;
      card.style.setProperty('--rarity',skin.tier.color);
      const art = element('span','skin-art');
      const image = document.createElement('img');
      image.alt = '';
      image.dataset.skin = skin.id;
      image.decoding = 'async';
      art.append(element('span','skin-art-placeholder',targetOf(skin) === 'orslok' ? 'O' : 'T'),image);
      if (images.has(skin.id)) { image.src = images.get(skin.id); image.dataset.ready = 'true'; }
      else if (preview) {
        if (artObserver) artObserver.observe(image);
        else pendingArt.push({ image,skin });
      }
      const meta = element('span','skin-meta');
      const owned = progress.state.owned.includes(skin.id);
      const equipped = equippedId(targetOf(skin)) === skin.id;
      art.append(element('span','skin-flag'+(owned ? ' owned' : offerIds.has(skin.id) ? ' available' : ''),
        owned ? (equipped ? 'EQUIPADA' : 'ADQUIRIDA') : offerIds.has(skin.id) ? 'EN ROTACIÓN' : 'CATÁLOGO'));
      const price = element('span','skin-price');
      const coin = element('span','coin-icon','T');
      coin.setAttribute('aria-hidden','true');
      price.append(coin,format.format(skin.tier.price));
      meta.append(element('span','skin-tier',skin.tier.name+' · '+(targetOf(skin) === 'orslok' ? 'ORSLOK' : 'TRAKATRA')),
        element('span','skin-name',skin.name),price);
      card.append(art,meta);
      return card;
    }
    function render() {
      updateSummary();
      const offer = progress.rotation();
      slot = offer.slot;
      offerIds = new Set(offer.ids);
      const inventory = tab === 'inventory';
      const query = normalize(search.value.trim());
      const owned = new Set(progress.state.owned);
      const candidates = tab === 'shop' ? offer.ids.map(id => byId.get(id)).filter(Boolean) : skins;
      const listed = candidates.filter(skin =>
        (!inventory || owned.has(skin.id)) &&
        (character.value === 'all' || targetOf(skin) === character.value) &&
        (rarity.value === 'all' || skin.tier.id === rarity.value) &&
        (family.value === 'all' || (skin.familyId || skin.family?.id || 'legacy') === family.value) &&
        (!query || normalize([skin.name,skin.familyName,skin.family?.name,skin.setName,skin.set?.name,skin.tier.name,targetOf(skin)].join(' ')).includes(query)));
      const availablePages = Math.max(1,Math.ceil(listed.length/PAGE_SIZE));
      page = Math.min(page,availablePages-1);
      const visible = listed.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);
      if (!visible.some(skin => skin.id === selected)) {
        selected = visible.find(skin => skin.id === equippedId(targetOf(skin)))?.id || visible[0]?.id;
        confirmation = null;
      }
      $('wardrobe-title').textContent = inventory ? 'TUS SKINS' : tab === 'catalog' ? 'CATÁLOGO COMPLETO' : 'OCHO OFERTAS';
      $('shop-tab').setAttribute('aria-pressed',String(tab === 'shop'));
      $('catalog-tab').setAttribute('aria-pressed',String(tab === 'catalog'));
      $('inventory-tab').setAttribute('aria-pressed',String(inventory));
      $('rotation-panel').hidden = inventory;
      $('shop-help').textContent = tab === 'shop' ?
        'Ocho ofertas cada diez minutos para Orslok y Trakatra. Las adquiridas siguen disponibles en tu inventario.' : tab === 'catalog' ?
        '350 skins nuevas para Orslok y las 350 originales de Trakatra. Selecciona cualquiera para verla en 3D.' :
        'Todas tus skins adquiridas, aunque ya no estén en la rotación. Cada personaje conserva su propio atuendo.';
      $('skin-results').textContent = listed.length+' '+(tab === 'shop' ? 'ofertas' : 'skins')+
        (listed.length ? ' · '+(page*PAGE_SIZE+1)+'–'+Math.min((page+1)*PAGE_SIZE,listed.length) : '');
      $('inventory-pages').hidden = availablePages < 2;
      $('inventory-page').textContent = 'Página '+(page+1)+' / '+availablePages;
      $('previous-page').disabled = page === 0;
      $('next-page').disabled = page >= availablePages-1;
      $('wardrobe-empty').hidden = visible.length > 0;
      $('empty-title').textContent = inventory && !owned.size ? 'Tu colección empieza aquí' : 'No hay resultados';
      $('empty-copy').textContent = inventory && !owned.size ?
        'Recoge pruebas en las carreras, consigue trakamonedas y compra una skin de la rotación.' :
        'Prueba otro nombre, personaje, familia o rareza. Las ofertas cambian cada diez minutos.';
      artObserver?.disconnect();
      pendingArt.length = 0;
      grid.replaceChildren(...visible.map(skinCard));
      if (pendingArt.length && !artFrame) artFrame = requestAnimationFrame(fillArt);
      applySelection();
    }
    function tick() {
      const offer = progress.rotation();
      if (offer.slot !== slot) {
        confirmation = null;
        render();
        if (tab !== 'inventory') status('Ya hay ocho nuevas ofertas.');
      }
      const seconds = Math.ceil(offer.remaining/1000);
      const text = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      if ($('rotation-time').textContent !== text) $('rotation-time').textContent = text;
      $('rotation-bar').style.transform = 'scaleX('+Math.min(1,offer.remaining/minutes)+')';
    }
    function changeTab(next) {
      if (busy) return;
      tab = ['shop','catalog','inventory'].includes(next) ? next : 'shop';
      if (tab === 'shop') character.value = 'all';
      else if (tab === 'catalog' && character.value === 'all') character.value = 'orslok';
      populateFilters();
      selected = tab === 'inventory' ? equippedId(selectedTarget()) : undefined;
      confirmation = null;
      page = 0;
      status('');
      render();
      tick();
      uiSound('select');
    }
    function open(next,trigger) {
      if (dialog.open) return;
      opener = trigger;
      dialog.showModal();
      document.body.classList.add('wardrobe-open');
      if (!preview) {
        try { preview = makePreview(stage); }
        catch (error) { console.warn('Vista 3D no disponible',error); }
      }
      changeTab(next);
      if (!preview) status('No se pudo iniciar la vista 3D. Puedes seguir consultando y equipando tus skins.',true);
      $('close-wardrobe').focus();
      interval = setInterval(tick,250);
      progress.refresh().then(() => { if (dialog.open) render(); })
        .catch(() => status('No se pudo cargar el progreso.',true));
    }
    function select(id) {
      if (busy) return;
      selected = id;
      confirmation = null;
      status('');
      applySelection();
      uiSound('select');
      if (innerWidth <= 680) detail.scrollIntoView({ block:'start',behavior:'auto' });
    }
    async function equip(id,target = selectedTarget()) {
      if (busy) return;
      busy = true;
      renderDetail();
      try {
        const result = await progress.equip(id,target);
        if (result === 'equipped') {
          uiSound('select');
          status(id ? 'Skin equipada en '+(target === 'orslok' ? 'Orslok.' : 'Trakatra.') : 'Atuendo original equipado.');
        } else status('Todavía no tienes esta skin.',true);
      } catch { status('No se pudo guardar la skin equipada.',true); }
      finally { busy = false; render(); }
    }
    async function buy() {
      if (busy || !confirmation) return;
      const { skin,slot:expected } = confirmation;
      busy = true;
      renderDetail();
      try {
        const result = await progress.buy(skin.id,expected);
        if (result === 'bought') {
          status('Compra confirmada. Ya puedes equiparla.');
          uiSound('purchase');
        } else status({ expired:'Esta oferta ya terminó.',owned:'Esta skin ya está en tu inventario.',
          funds:'Te faltan trakamonedas para esta compra.',invalid:'Esta skin no está disponible.' }[result] || 'No se pudo completar la compra.',true);
      } catch { status('No se pudo completar la compra. Tu saldo no ha cambiado.',true); }
      finally {
        busy = false;
        confirmation = null;
        render();
        if (dialog.open && !$('skin-action').hidden) $('skin-action').focus();
      }
    }
    function resetFilters() {
      search.value = '';
      family.value = rarity.value = 'all';
      page = 0;
      confirmation = null;
      render();
    }
    grid.addEventListener('click',event => {
      const card = event.target.closest('[data-skin]');
      if (card) select(card.dataset.skin);
    });
    $('close-wardrobe').addEventListener('click',() => dialog.close());
    dialog.addEventListener('close',() => {
      clearInterval(interval);
      cancelAnimationFrame(artFrame);
      artFrame = undefined;
      pendingArt.length = 0;
      artObserver?.disconnect();
      preview?.hide();
      document.body.classList.remove('wardrobe-open');
      opener?.focus();
    });
    $('shop-tab').addEventListener('click',() => changeTab('shop'));
    $('catalog-tab').addEventListener('click',() => changeTab('catalog'));
    $('inventory-tab').addEventListener('click',() => changeTab('inventory'));
    $('empty-shop').addEventListener('click',() => { resetFilters(); changeTab('shop'); });
    $('reset-filters').addEventListener('click',resetFilters);
    $('previous-page').addEventListener('click',() => { if (!busy) { page--; render(); } });
    $('next-page').addEventListener('click',() => { if (!busy) { page++; render(); } });
    function filterChanged() { page = 0; confirmation = null; render(); }
    rarity.addEventListener('change',filterChanged);
    family.addEventListener('change',filterChanged);
    search.addEventListener('input',filterChanged);
    character.addEventListener('change',() => { populateFilters(); filterChanged(); });
    $('reset-skin').addEventListener('click',() => equip(null));
    $('skin-action').addEventListener('click',() => {
      if (busy) return;
      const skin = byId.get(selected);
      if (!skin) return;
      if (progress.state.owned.includes(selected)) {
        equip(equippedId(targetOf(skin)) === selected ? null : selected,targetOf(skin));
        return;
      }
      if (!offerIds.has(selected) || progress.state.coins < skin.tier.price) return;
      confirmation = { skin,slot };
      status('');
      renderDetail();
      $('buy-confirm').focus();
      uiSound('select');
    });
    $('buy-cancel').addEventListener('click',() => {
      if (busy) return;
      confirmation = null;
      renderDetail();
      $('skin-action').focus();
    });
    $('buy-confirm').addEventListener('click',buy);
    return { open,get opened() { return dialog.open; } };
  };
})();
