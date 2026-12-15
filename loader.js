(() => {
  // La copia local permite abrir index.html con file:// incluso sin conexión.
  function loadScript(source, timeout = 0) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = timeout && setTimeout(() => {
        script.remove();
        reject(new Error('Tiempo de carga agotado'));
      }, timeout);
      script.src = source;
      script.onload = () => { clearTimeout(timer); resolve(); };
      script.onerror = () => { clearTimeout(timer); reject(new Error(source)); };
      document.head.append(script);
    });
  }

  async function loadReference(script, key) {
    await loadScript(script);
    const image = new Image();
    image.src = window[key];
    await image.decode();
    window[key] = image;
  }

  async function boot() {
    try {
      // Runtime incluido y fijado en el ZIP: no necesita red ni espera de un CDN.
      await loadScript('vendor/three.min.js');
      await Promise.all([
        loadReference('trakatra-reference.js', 'trakatraReference'),
        loadReference('trakatra-face-reference.js', 'trakatraFaceReference'),
        loadReference('runner-reference.js', 'boyberryRunnerReference'),
        loadReference('wanted-poster.js', 'boyberryWantedPoster'),
        loadReference('kit-model.js', 'boyberryKitTexture')
      ]);
      await loadScript('orslok-catalog.js');
      await loadScript('catalog.js');
      await loadScript('difficulty.js');
      await loadScript('runner-rules.js');
      await loadScript('powers.js');
      await loadScript('ranked-rules.js');
      await loadScript('ranked-rivals.js');
      await loadScript('ranked.js');
      await loadScript('progress.js');
      await loadScript('wardrobe.js');
      await loadScript('trakatra.js');
      await loadScript('orslok-wardrobe.js');
      await loadScript('runner.js');
      await loadScript('route.js');
      await loadScript('club.js');
      await loadScript('milk.js');
      await loadScript('scene.js');
      await loadScript('shop.js');
      await loadScript('music-pulse.js');
      await loadScript('ranked-ui.js');
      await loadScript('ranked-checkpoint.js');
      await loadScript('game.js');
      await window.startBoyberry();
    } catch (error) {
      console.error(error);
      document.getElementById('load-status').textContent =
        'No se pudo iniciar el juego. Comprueba que WebGL está habilitado y que la carpeta contiene todos los archivos.';
    }
  }

  boot();
})();
