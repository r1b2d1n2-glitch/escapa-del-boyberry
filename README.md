# Escapa del Boyberry

Runner 3D de Ruben’s Team Games. Corre por el club, esquiva al perseguidor y recoge pruebas, monedas y seis poderes arcade. La edición web incorpora Ranked Infinito. Los instaladores se distribuyen en las Releases de GitHub.

[Descargas y versiones publicadas en GitHub](https://github.com/r1b2d1n2-glitch/escapa-del-boyberry/releases) · [Ruben’s Team Games](https://rubensteamgames.es)

![Partida Ranked en el club Boyberry](site/media/carrera.webp)

## Jugar

La carpeta del juego incluye Three.js, imágenes, modelos, pistas musicales y efectos. Abre `index.html` o sirve el proyecto desde una URL local estable para mantener el mismo perfil al volver a abrirlo.

| Tecla | Acción |
|---|---|
| ← → o A / D | Cambiar de carril |
| ↑, W o espacio | Saltar |
| ↓ o S | Deslizarse |
| Esc o P | Pausar y continuar |
| R | Reintentar desde la pantalla de resultados |
| F11 en Electron | Pantalla completa |

En móvil puedes deslizar el dedo o usar los botones de la partida. Usa un navegador con WebGL y aceleración gráfica. Electron incluye el juego y permite jugar sin conexión desde el primer arranque.

## Ranked

Pulsa **JUGAR** para competir contra 19 rivales de tu división hasta que Trakatra te atrape. La clasificación en directo muestra tu puesto, rivales cercanos, diferencia de puntuación y PR estimados. Desde **CLASIFICACIÓN** puedes entrar en Entrenamiento, consultar el historial o reanudar una carrera guardada. Entrenamiento usa la dificultad de tu división sin alterar los PR.

| Liga | PR | Divisiones |
|---|---:|---|
| Bronce | 0–399 | IV, III, II, I |
| Plata | 400–799 | IV, III, II, I |
| Oro | 800–1199 | IV, III, II, I |
| Platino | 1200–1599 | IV, III, II, I |
| Diamante | 1600–1999 | IV, III, II, I |
| Maestro | 2000–2499 | Única |
| Élite | 2500–3000 | Única |

La puntuación competitiva suma metros completos y 4 puntos por desafío limpio, con una bonificación máxima de 240 puntos o el 16 % de la distancia, el mayor de ambos límites. Se clasifica por puntos, distancia y menos errores. Los empates comparten posición. El puesto concede o resta `redondear(42 − 4 × puesto)` PR. Un abandono confirmado resta hasta 38 PR y mantiene los límites de 0 y 3000.

Los puestos 1–4 señalan zona de ascenso. Los puestos 15–20 señalan zona de descenso. Las divisiones cambian al cruzar el umbral correspondiente de PR. Las temporadas duran 28 días. Cada cierre conserva el historial y entrega un emblema y título según el mejor rango. El siguiente tramo comienza con el 75 % de los PR, redondeado. En Ajustes puedes exportar e importar una copia JSON. El navegador y Electron tienen perfiles distintos. El guardado depende del dispositivo y se puede modificar con acceso al almacenamiento local.

## Compilar

Usa Node 24.16.0 y el lockfile incluido. Los comandos de escritorio se ejecutan en el sistema de destino.

```sh
npm ci
npm test
npm run build:web
npm start
```

| Destino | Comando |
|---|---|
| Windows x64, NSIS | `npm run build:win` |
| macOS Intel x64, ZIP | `npm run build:mac-intel` |
| macOS Apple Silicon arm64, ZIP | `npm run build:mac-arm` |
| Linux x64, AppImage | `npm run build:linux` |

La web se genera en `site-dist/`. Sirve esa carpeta para abrir la portada y el juego bajo `jugar/`. Los paquetes de escritorio se generan en `dist/`. En Linux da permiso de ejecución mediante `chmod +x nombre.AppImage`. Cuando el entorno deniegue el montaje FUSE pero admita la extracción, ejecuta `APPIMAGE_EXTRACT_AND_RUN=1 ./nombre.AppImage`. Ambas opciones mantienen la configuración de seguridad de Electron. En macOS comprueba el estado de firma de cada Release antes de distribuir.

[Detalles de implementación y publicación](DESARROLLO.md) · [Atribuciones](ATRIBUCIONES.md)
