# Desarrollo y distribución

## Base

El proyecto parte del ZIP `escapa-del-boyberry-laboratorio.zip`. La revisión inicial ejecutó 24 pruebas. El código de tienda, catálogos, evolución gráfica, fotos, modelos, entornos, animaciones, música y efectos originales se conserva junto con las claves del guardado anterior.

## Dificultad

- `difficulty.js` controla velocidad, respuesta, separación, descansos, densidad y espaciado de poderes por modo. `powers.js` conserva la tabla única de duraciones y efectos. `milk.js` comparte su planificador de proyectiles entre la partida y los rivales.
- `runner-rules.js` combina obstáculos bajos, aéreos, fijos y barridos laterales. El barrido se anuncia con una baliza ámbar y se limita a ±0,40 m alrededor de su carril. El salto y el deslizamiento abren rutas opcionales con recogidas. Se mantiene la generación y reutilización del decorado por habitaciones.
- El validador avanza el movimiento a 120 Hz, con la misma respuesta lateral y física vertical que la partida. Comprueba el volumen ocupado durante toda la ventana de colisión, con el barrido completo y el caso de turbo de hasta 30 m/s. La ruta principal puede completarse a pie. Las pruebas ejercitan también salto, deslizamiento y aterrizaje. Ante una combinación inválida el generador da un respiro válido.
- Los perfiles se compararon con semillas 1–64 y recorridos de hasta 3.500 m. El controlador de pruebas de carrera usa los mismos comandos que un jugador. En una etapa intermedia, la semilla 4 reveló que el controlador agregaba bloqueos de dos filas distintas. El controlador ahora decide en función de la fila inminente y las ocho carreras de 180 segundos pasan.
- La densidad se compara sobre obstáculos planificados. Un proyectil puede sustituir la fila y el usuario puede decidir cuánto arriesgar para recoger monedas.

## Ranked y guardado

- `ranked-rules.js` contiene la temporada UTC, las ligas, los PR, la fórmula de puntuación y el desempate. El desempate final usa la media de puestos equivalentes. El marcador de distancia arcade y el multiplicador X2 se calculan aparte.
- `ranked-rivals.js` evalúa a los 19 rivales con el tiempo efectivo del jugador. La semilla de la ronda y el ID del rival determinan su ritmo, errores y variaciones. La dificultad de la liga y los estilos modifican el rendimiento. La evaluación cuesta lo mismo a los cinco segundos que tras una hora. El HUD la actualiza cuatro veces por segundo y la liquidación usa la misma fórmula.
- `ranked.js` registra los perfiles y la semilla al iniciar. `progress.js` liquida PR y recompensa económica en la misma transacción de IndexedDB. El respaldo local usa IndexedDB o localStorage con Web Locks cuando está disponible. Conserva claves, IDs de catálogo, saldo, equipos y récords clásicos. El número de liquidación evita reactivar rondas ya resueltas al importar.
- `ranked-checkpoint.js` guarda cada segundo de juego, al pausar y al salir. Los comandos se guardan por segmentos y se reproducen por lotes al recuperar. También guarda el resultado antes de liquidarlo, de modo que un cierre durante el guardado permita completar el pago. Los puntos anteriores se leen en su formato original y los recorridos pendientes conservan su perfil de dificultad. El almacenamiento del navegador puede limitar cuántos comandos se guardan. Si falla una escritura, el último punto válido sigue disponible. Cerrar abruptamente puede perder los comandos posteriores a ese punto.
- `ranked-ui.js` y `ranked.css` presentan la clasificación en directo y el resultado completo. Los iconos, el nombre de la zona y los PR acompañan al color. Las opciones de reducción de movimiento y destellos se aplican a ambos paneles.
- El reloj solo puede avanzar la temporada observada. Una ronda pendiente pospone el cierre. Los saltos temporales aplican reinicios parciales y solo premian las temporadas activas registradas. El archivo, los premios y el historial de las últimas 40 rondas se conservan. Son datos locales y el jugador puede modificarlos mediante el reloj o el almacenamiento de su dispositivo.
- El modo de QA requiere `?debug=1&qa=1` para usar un perfil separado. Usa `?semilla=NUMERO` para reproducir una ruta de Entrenamiento. Ranked deriva su propia semilla del registro de ronda.

## Electron

`desktop/main.cjs` sirve los recursos incluidos desde `boyberry://game`, con perfil de usuario estable en `Escapa del Boyberry` dentro del directorio de datos de aplicaciones. Usa aislamiento de contexto, sandbox, seguridad web y política de contenido. El juego no necesita preload ni IPC. Las operaciones de respaldo usan las funciones de archivo del navegador.

En Linux el lanzador AppImage puede necesitar FUSE según el entorno. En el equipo de verificación, el montaje devolvió `Operation not permitted`; `APPIMAGE_EXTRACT_AND_RUN=1` ejecutó la edición con su configuración normal de seguridad. Las pruebas de sonido registran reproducción del medio en Chromium. La calidad acústica y el rendimiento en equipos de los usuarios dependen de sus dispositivos.

## GitHub

- `.github/workflows/checks.yml` ejecuta pruebas y genera la web. `release.yml` compila en Windows, macOS Intel, macOS arm64 y Linux nativos. `tools/verify-package.cjs` comprueba la arquitectura y los recursos de cada paquete. La Release se publica cuando se han reunido los cuatro paquetes y el ZIP web. Un único trabajo comprueba los SHA-256 tras descargar los archivos de la Release.
- El flujo publica con la etiqueta `v2.0.1`, que tiene que coincidir con `package.json`. En Settings → Pages selecciona GitHub Actions como origen. Tras publicar una Release, el workflow solicita un nuevo despliegue de Pages en la rama predeterminada. Se comprueba la portada, el HTML del juego y Three.js tras el despliegue.
- `tools/build-web.cjs` genera `version.json` a partir de los activos publicados en la Release correspondiente. Los destinos pendientes muestran su estado. Los enlaces son relativos para funcionar bajo la subruta del repositorio.
- La firma Windows usa `WIN_CSC_LINK` y `WIN_CSC_KEY_PASSWORD`. macOS admite `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_API_KEY_BASE64`, `APPLE_API_KEY_ID` y `APPLE_API_ISSUER`. Sin certificado de distribución, macOS se empaqueta con firma ad hoc y sin notarización. El workflow verifica códigos de firma y notarización cuando se proporcionan los secretos. [electron-builder](https://www.electron.build/v26/docs/features/code-signing/notarization/)
