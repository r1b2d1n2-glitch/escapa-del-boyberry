/* ESCAPA DEL BOYBERRY // 199X WEB INTERACTIONS
   The official release manifest remains the single source of download URLs. */
(() => {
  'use strict';

  // An optional CRT overlay: the effect can be disabled without losing downloads.
  const crtButton = document.querySelector('[data-crt-toggle]');
  if (crtButton) {
    let crtEnabled = true;
    try {
      crtEnabled = localStorage.getItem('boyberry-crt') !== 'off';
    } catch { /* Private browsing may disable storage. */ }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      crtEnabled = false;
    }
    const renderCrt = () => {
      document.documentElement.classList.toggle('crt-off', !crtEnabled);
      crtButton.setAttribute('aria-pressed', String(crtEnabled));
      crtButton.setAttribute('aria-label',
        crtEnabled ? 'Desactivar efecto de pantalla CRT' : 'Activar efecto de pantalla CRT');
      crtButton.textContent = crtEnabled ? 'CRT: ON' : 'CRT: OFF';
    };
    renderCrt();
    crtButton.addEventListener('click', () => {
      crtEnabled = !crtEnabled;
      renderCrt();
      try { localStorage.setItem('boyberry-crt', crtEnabled ? 'on' : 'off'); }
      catch { /* Keep the temporary visual preference. */ }
    });
  }

  const releaseRoot = 'https://github.com/r1b2d1n2-glitch/escapa-del-boyberry/releases/';
  const validReleaseLink = (url, kind) => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' &&
        parsed.origin === 'https://github.com' &&
        !parsed.username && !parsed.password &&
        parsed.href.startsWith(releaseRoot + kind + '/v2.0.1/');
    } catch { return false; }
  };

  const downloadNames = {
    'windows-x64': 'escapa-del-boyberry-2.0.1-windows-x64.exe',
    'macos-x64': 'escapa-del-boyberry-2.0.1-macos-x64.zip',
    'macos-arm64': 'escapa-del-boyberry-2.0.1-macos-arm64.zip',
    'linux-x64': 'escapa-del-boyberry-2.0.1-linux-x64.AppImage'
  };

  const showUnavailable = (message) => {
    document.querySelectorAll('.download-state').forEach(label => {
      label.textContent = message;
      label.setAttribute('aria-live', 'polite');
    });
  };

  const displayManifest = async () => {
    try {
      const response = await fetch('version.json', {cache: 'no-store'});
      if (!response.ok) throw new Error('No se pudo leer version.json');
      const info = await response.json();

      if (/^\d+\.\d+\.\d+$/.test(info.version)) {
        document.querySelectorAll('[data-version]').forEach(label => {
          label.textContent = info.version;
        });
      }
      for (const card of document.querySelectorAll('[data-platform]')) {
        const status = card.querySelector('.download-state');
        if (!status) continue;
        const platform = card.dataset.platform;
        const asset = info.assets?.[platform];
        const expectedName = downloadNames[platform];
        if (info.status === 'published' &&
            asset?.name === expectedName &&
            validReleaseLink(asset?.url, 'download') &&
            new URL(asset.url).pathname.endsWith('/' + expectedName)) {
          const link = document.createElement('a');
          link.className = 'button';
          link.href = asset.url;
          link.download = asset.name;
          link.textContent = '↓ DESCARGAR';
          link.setAttribute('aria-label', 'Descargar ' + card.querySelector('h3')?.textContent + ': ' + expectedName);
          status.replaceWith(link);
        } else {
          status.textContent = info.status === 'pending'
            ? 'PRÓXIMAMENTE...' : 'NO DISPONIBLE';
        }
      }

      if (info.status !== 'published') return;
      const links = [
        ['release', info.release, 'tag', null],
        ['checksums', info.checksums, 'download', 'SHA256SUMS.txt']
      ];
      for (const [id, url, kind, expectedName] of links) {
        const valid = kind === 'tag'
          ? validReleaseLink(url + '/', kind)
          : validReleaseLink(url, kind);
        if (!valid || (expectedName && !new URL(url).pathname.endsWith('/' + expectedName))) continue;
        const link = document.getElementById(id);
        if (!link) continue;
        link.href = url;
        link.hidden = false;
        document.getElementById('release-links').hidden = false;
      }
    } catch (error) {
      showUnavailable('ENLACE NO VERIFICADO');
      console.warn('Boyberry downloads:', error.message);
    }
  };

  displayManifest();
})();
