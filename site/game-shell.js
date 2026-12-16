/* Web-only shell for /jugar/. Never included in packaged Electron builds.
   Do not capture game keyboard input except when the HELP dialog is open. */
(() => {
  'use strict';
  if (!document.body || !document.querySelector('#viewport')) return;

  const quickBar = document.createElement('nav');
  quickBar.className = 'web-arcade-shell';
  quickBar.setAttribute('aria-label', 'Opciones del juego web');
  quickBar.innerHTML = [
    '<span class="web-arcade-badge" aria-hidden="true">◆ ONLINE ARCADE</span>',
    '<a class="web-arcade-home" href="../" aria-label="Volver a la página de Escapa del Boyberry">← WEB</a>',
    '<button class="web-arcade-help" type="button" aria-label="Abrir guía de controles">? AYUDA</button>',
    '<button class="web-arcade-fullscreen" type="button" aria-label="Entrar en pantalla completa">⛶ PANTALLA COMPLETA</button>'
  ].join('');
  document.body.append(quickBar);

  const dialog = document.createElement('dialog');
  dialog.id = 'web-arcade-guide';
  dialog.setAttribute('aria-labelledby', 'web-arcade-guide-heading');
  dialog.innerHTML = [
    '<div class="web-guide-header">',
    '  <span>BOYBERRY NIGHT SHIFT // PLAYER MANUAL</span>',
    '  <button type="button" class="web-guide-close" aria-label="Cerrar guía">✕ CERRAR</button>',
    '</div>',
    '<h2 id="web-arcade-guide-heading">CONTROLES <em>ARCADE</em></h2>',
    '<p>Escapa de Trakatra, esquiva obstáculos y recoge pruebas. Puedes jugar en navegador, con teclado o gestos en móvil.</p>',
    '<div class="web-guide-keys">',
    '  <div><kbd>←</kbd><kbd>→</kbd><span>Cambiar de carril</span></div>',
    '  <div><kbd>↑</kbd><kbd>ESPACIO</kbd><span>Saltar</span></div>',
    '  <div><kbd>↓</kbd><span>Deslizarse</span></div>',
    '  <div><kbd>ESC</kbd><kbd>P</kbd><span>Pausar</span></div>',
    '</div>',
    '<p class="web-guide-note">En móvil, desliza en la dirección del movimiento. JUGAR inicia Ranked Infinito. Abre CLASIFICACIÓN para entrenar o recuperar tu carrera. Si la escena tarda en cargar, comprueba la aceleración gráfica del navegador.</p>',
    '<button class="web-guide-continue" type="button">▶ VOLVER AL JUEGO</button>'
  ].join('');
  document.body.append(dialog);

  const helpButton = quickBar.querySelector('.web-arcade-help');
  const fullscreenButton = quickBar.querySelector('.web-arcade-fullscreen');
  const closeHelp = () => { if (dialog.open) dialog.close(); };
  helpButton.addEventListener('click', () => {
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
      dialog.querySelector('.web-guide-close').focus();
    }
  });
  dialog.querySelector('.web-guide-close').addEventListener('click', closeHelp);
  dialog.querySelector('.web-guide-continue').addEventListener('click', closeHelp);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeHelp(); });
  dialog.addEventListener('close', () => helpButton.focus());
  // The runner listens for keydowns globally: consume shortcuts only while guide is modal.
  document.addEventListener('keydown', event => {
    if (!dialog.open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeHelp();
    }
    event.stopImmediatePropagation();
  }, true);

  const updateFullscreen = () => {
    const active = Boolean(document.fullscreenElement);
    fullscreenButton.textContent = active ? '⛶ SALIR DE FULLSCREEN' : '⛶ PANTALLA COMPLETA';
    fullscreenButton.setAttribute('aria-label',
      active ? 'Salir de pantalla completa' : 'Entrar en pantalla completa');
    fullscreenButton.setAttribute('aria-pressed', String(active));
  };
  if (typeof document.documentElement.requestFullscreen === 'function') {
    fullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
        updateFullscreen();
      } catch {
        fullscreenButton.title = 'El navegador no permite pantalla completa en este momento';
      }
    });
    document.addEventListener('fullscreenchange', updateFullscreen);
    updateFullscreen();
  } else {
    fullscreenButton.hidden = true;
  }
})();
