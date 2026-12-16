/* ESCAPA DEL BOYBERRY // Arcade Plus
   Optional, dependency-free enhancements. Never changes the core game. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const readPreference = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const writePreference = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Optional preference. */ } };

  // Accessible, collapsible mobile navigation.
  const header = $('.top');
  const menuToggle = $('[data-menu-toggle]');
  const primaryNav = $('#primary-nav');
  const setMenu = (open) => {
    if (!header || !menuToggle || !primaryNav) return;
    header.dataset.navOpen = String(open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Cerrar navegación' : 'Abrir navegación');
    menuToggle.textContent = open ? '✕ CERRAR' : '☰ MENÚ';
  };
  menuToggle?.addEventListener('click', () =>
    setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
  $$('a', primaryNav || document).forEach(link => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuToggle.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (header?.dataset.navOpen === 'true' && !header.contains(event.target)) setMenu(false);
  });

  // Two hand-tuned neon color palettes, both with high-contrast controls.
  const neonToggle = $('[data-neon-toggle]');
  const setPalette = (value) => {
    const current = value === 'violet' ? 'violet' : 'acid';
    document.documentElement.dataset.neon = current;
    if (neonToggle) {
      neonToggle.textContent = current === 'violet' ? '✦ NEÓN: ROSA' : '✦ NEÓN: VERDE';
      neonToggle.setAttribute('aria-pressed', String(current === 'violet'));
      neonToggle.setAttribute('aria-label', current === 'violet'
        ? 'Cambiar a la paleta verde neón'
        : 'Cambiar a la paleta rosa neón');
    }
    writePreference('boyberry-neon', current);
  };
  setPalette(readPreference('boyberry-neon'));
  neonToggle?.addEventListener('click', () =>
    setPalette(document.documentElement.dataset.neon === 'acid' ? 'violet' : 'acid'));

  // Tiny synthesized, ORIGINAL coin-style sound effects. Muted by default,
  // enabled only after a user click; no music files or external audio sources.
  const soundToggle = $('[data-sound-toggle]');
  let soundEnabled = readPreference('boyberry-sfx') === 'on';
  let audioContext;
  const playCoin = (frequency = 660) => {
    if (!soundEnabled || reducedMotion && document.hidden) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audioContext ||= new Context();
      if (audioContext.state === 'suspended') void audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const t = audioContext.currentTime;
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(frequency, t);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(100, frequency / 1.65), t + .092);
      gain.gain.setValueAtTime(.017, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + .098);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(t); oscillator.stop(t + .10);
    } catch { /* Audio is decorative. All controls remain functional. */ }
  };
  const showSoundState = () => {
    if (!soundToggle) return;
    soundToggle.textContent = soundEnabled ? '♫ SFX: ON' : '♫ SFX: OFF';
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.setAttribute('aria-label', soundEnabled
      ? 'Silenciar efectos de sonido'
      : 'Activar efectos de sonido de la recreativa');
  };
  showSoundState();
  soundToggle?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    showSoundState();
    writePreference('boyberry-sfx', soundEnabled ? 'on' : 'off');
    playCoin(940);
  });
  document.addEventListener('click', event => {
    if (event.target.closest('a.button, .top-play, .trainer-keys button')) playCoin(740);
  });

  // Sharing: Web Share on mobile, clipboard fallback on desktop.
  const shareButton = $('[data-share]');
  const shareStatus = $('[data-share-status]');
  let shareStatusTimer;
  const inform = (message) => {
    if (!shareStatus) return;
    shareStatus.textContent = message;
    clearTimeout(shareStatusTimer);
    shareStatusTimer = setTimeout(() => { shareStatus.textContent = ''; }, 3300);
  };
  shareButton?.addEventListener('click', async () => {
    const url = new URL('./', location.href).href;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Escapa del Boyberry — Arcade 199X', text: '¡Juega gratis!', url });
        inform('COMPARTIDO ✓');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        inform('ENLACE COPIADO ✓');
      } else {
        const input = document.createElement('textarea');
        input.value = url; input.style.position = 'fixed'; input.style.left = '-9999px';
        document.body.append(input); input.select();
        const success = document.execCommand('copy');
        input.remove();
        inform(success ? 'ENLACE COPIADO ✓' : 'COPIA LA URL DEL NAVEGADOR');
      }
    } catch (error) {
      if (error?.name !== 'AbortError') inform('NO SE PUDO COMPARTIR');
    }
  });

  // Full image gallery with Esc, ← and → navigation and focus restoration.
  const gallery = $('#gallery-dialog');
  const galleryImage = $('#gallery-image');
  const galleryCaption = $('#gallery-caption');
  const galleryCounter = $('#gallery-counter');
  const galleryClose = $('[data-gallery-close]');
  const pictures = [
    {src: 'media/menu.webp', alt: 'Menú principal del runner Escapa del Boyberry', caption: '01 // EL MENÚ DE LA NOCHE'},
    {src: 'media/ranked.webp', alt: 'Interfaz de ligas y clasificación Ranked', caption: '02 // PELEA POR LA CLASIFICACIÓN'},
    {src: 'media/carrera.webp', alt: 'Escenario del runner durante una carrera', caption: '03 // EN PLENA PERSECUCIÓN'}
  ];
  let photoIndex = 0;
  let previousFocus;
  const renderPhoto = () => {
    if (!galleryImage || !galleryCaption || !galleryCounter) return;
    const picture = pictures[photoIndex];
    galleryImage.src = picture.src;
    galleryImage.alt = picture.alt;
    galleryCaption.textContent = picture.caption;
    galleryCounter.textContent = 'SCREENSHOT ' + String(photoIndex + 1).padStart(2, '0') + ' / 03';
  };
  const shiftPhoto = (direction) => {
    photoIndex = (photoIndex + direction + pictures.length) % pictures.length;
    renderPhoto();
    playCoin(direction > 0 ? 820 : 620);
  };
  $$('[data-gallery-open]').forEach(button => button.addEventListener('click', () => {
    if (!gallery?.showModal) return;
    photoIndex = Math.min(pictures.length - 1, Math.max(0, Number(button.dataset.galleryOpen) || 0));
    previousFocus = document.activeElement;
    renderPhoto();
    gallery.showModal();
    galleryClose?.focus();
    playCoin(1100);
  }));
  $('[data-gallery-prev]')?.addEventListener('click', () => shiftPhoto(-1));
  $('[data-gallery-next]')?.addEventListener('click', () => shiftPhoto(1));
  galleryClose?.addEventListener('click', () => gallery?.close());
  gallery?.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      shiftPhoto(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  gallery?.addEventListener('click', event => {
    if (event.target === gallery) gallery.close();
  });
  gallery?.addEventListener('close', () => { galleryImage?.removeAttribute('src'); previousFocus?.focus?.(); });

  // Micro training console: intentionally not game progress.
  const trainer = $('[data-trainer]');
  const trainerField = $('.trainer-field', trainer || document);
  const trainerAvatar = $('.trainer-avatar', trainer || document);
  const trainerLive = $('[data-training-live]', trainer || document);
  const trainerPrompt = $('[data-training-prompt]', trainer || document);
  const trainerScore = $('[data-training-score]', trainer || document);
  let currentLane = 1;
  let trainingScore = 0;
  let movementTimer;
  const practice = (action) => {
    if (!trainer || !trainerField || !trainerAvatar) return;
    const messages = {left: 'IZQUIERDA', right: 'DERECHA', jump: '¡SALTO PERFECTO!', slide: '¡DESLIZAMIENTO!'};
    if (!messages[action]) return;
    if (action === 'left' || action === 'right') {
      const next = Math.max(0, Math.min(2, currentLane + (action === 'left' ? -1 : 1)));
      if (next === currentLane) {
        trainerLive.textContent = '¡ÚLTIMO CARRIL! PRUEBA LA OTRA DIRECCIÓN.';
        return;
      }
      currentLane = next;
      trainerField.dataset.lane = String(currentLane);
    } else {
      trainerAvatar.classList.remove('is-jumping', 'is-sliding');
      void trainerAvatar.offsetWidth;
      trainerAvatar.classList.add(action === 'jump' ? 'is-jumping' : 'is-sliding');
      clearTimeout(movementTimer);
      movementTimer = setTimeout(() => {
        trainerAvatar.classList.remove('is-jumping', 'is-sliding');
      }, 580);
    }
    trainingScore += 25;
    trainerScore.textContent = String(trainingScore).padStart(4, '0');
    trainerPrompt.textContent = messages[action];
    trainerLive.textContent = messages[action] + ' · +' + 25 + ' PUNTOS DE ENTRENAMIENTO';
    const button = $('[data-arcade-action="' + action + '"]', trainer);
    button?.classList.add('is-active');
    setTimeout(() => button?.classList.remove('is-active'), 180);
    playCoin(action === 'jump' ? 950 : action === 'slide' ? 340 : 570);
  };
  $$('[data-arcade-action]', trainer || document).forEach(button =>
    button.addEventListener('click', () => practice(button.dataset.arcadeAction)));
  trainer?.addEventListener('keydown', event => {
    // When a button has focus, let native Space/Enter activate only that button.
    if (event.target !== trainer) return;
    const keyMap = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'slide', ' ': 'jump'};
    if (keyMap[event.key]) { event.preventDefault(); practice(keyMap[event.key]); }
  });

  // Device detection is informative only; it never replaces the user choice.
  const platform = /Windows/i.test(navigator.userAgent) ? 'windows-x64'
    : /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent) ? 'linux-x64'
    : null;
  const card = platform && $('[data-platform="' + platform + '"]');
  if (card) {
    const label = document.createElement('span');
    label.className = 'detected-label';
    label.textContent = '✦ TU SISTEMA';
    card.prepend(label);
  }

  // Scroll feedback, back to top and optional reveal effects.
  const scrollProgress = document.createElement('div');
  scrollProgress.id = 'arcade-scroll-progress';
  scrollProgress.setAttribute('aria-hidden', 'true');
  document.body.append(scrollProgress);
  const backTop = document.createElement('button');
  backTop.id = 'arcade-back-top';
  backTop.type = 'button';
  backTop.textContent = '↑';
  backTop.title = 'Volver arriba';
  backTop.setAttribute('aria-label', 'Volver al principio de la página');
  document.body.append(backTop);
  backTop.addEventListener('click', () => {
    window.scrollTo({top: 0, behavior: reducedMotion ? 'instant' : 'smooth'});
  });
  let scrollPending = false;
  const syncScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollProgress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0) + ')';
    backTop.classList.toggle('is-visible', window.scrollY > 750);
    scrollPending = false;
  };
  window.addEventListener('scroll', () => {
    if (!scrollPending) { scrollPending = true; requestAnimationFrame(syncScroll); }
  }, {passive: true});
  window.addEventListener('resize', syncScroll, {passive: true});
  syncScroll();

  if (!reducedMotion && 'IntersectionObserver' in window) {
    const targets = $$('.night-card, .leagues li, .game-shot, .manual-panel, .download-grid article, .trainer-machine, .training-poster');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, {rootMargin: '0px 0px 15px 0px', threshold: .07});
    targets.forEach(target => { target.classList.add('reveal-target'); observer.observe(target); });
    document.documentElement.classList.add('js-enhanced');
  }
})();
