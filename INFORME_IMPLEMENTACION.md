# Implementación: laboratorio arcade y 350 skins de Orslok

**Proyecto:** Escapa del Boyberry. **Fecha:** 15 de diciembre de 2026.

## Estado de entrega

Los dos sistemas están implementados en el proyecto recibido. El juego conserva su estructura de HTML/JavaScript con Three.js y funciona sin proceso de compilación. Se incluyen todas las imágenes, el modelo original de los personajes, la música, el escenario, la biblioteca local y las pruebas.

La validación de lógica, persistencia, geometrías, construcción de escenas y carreras simuladas ha pasado. **La validación gráfica con WebGL, audio y dispositivos físicos sigue pendiente.** El entorno tenía el lanzador de Chromium, pero carecía del ejecutable; la descarga oficial del navegador no estaba permitida y el navegador remoto no accedía al servidor local. Por ello, este informe no afirma haber jugado partidas renderizadas ni haber medido FPS. Se entrega un panel de comprobación en navegador con guardado de prueba independiente.

## 1. Integración con el proyecto existente

La revisión inicial encontró un corredor Orslok con articulaciones procedurales, un perseguidor Trakatra con 350 skins, tienda de ocho ofertas por diez minutos, guardado en IndexedDB con alternativa localStorage y cajas de pruebas que se convierten en trakamonedas al terminar la carrera. El juego no tenía una cuenta de puntos separada: mostraba metros y pruebas.

La actualización añade ropa modular a las articulaciones existentes de Orslok y mantiene el vestuario de Trakatra. Los dos personajes comparten cartera, pero conservan equipos separados. El catálogo final contiene 700 skins: 350 originales y exactamente 350 nuevas.

Se añade una cuenta de puntos basada en el avance: un punto por metro. El multiplicador modifica únicamente los nuevos puntos. Los metros y el récord de distancia siguen siendo distancia física; cada caja conservada sigue abonando diez trakamonedas. El imán y la ruta aérea reutilizan esas cajas, que son el coleccionable económico del proyecto.

No se han modificado los archivos de retratos, cartelería, malla/textura de las cajas, música ni la biblioteca Three.js. La carga utiliza directamente la biblioteca incluida para evitar dependencia de red.

## 2. Poderes, equilibrio e interacciones

| Poder | Duración | Valores iniciales y efecto |
|---|---:|---|
| GONORREA TURBO | 6 s | Hasta +25 % de velocidad; aproximación y recuperación suaves; protección de obstáculos y proyectiles. Estela, sonido y hasta +6° de campo de visión con movimiento de cámara permitido. |
| SÍFILIS MAGNÉTICA | 10 s | Radio de atracción 7,7 m; comprobación frontal de hasta 10 m; trayectoria curva de 0,34 s hacia el personaje. Acredita cada caja una sola vez al llegar. |
| CLAMIDIA REBOTE | 8 s | Multiplica el impulso de salto por √1,4, produciendo aproximadamente +40 % de altura sin alterar la gravedad base. |
| HERPES X2 | 10 s | Multiplica por dos el incremento de puntuación de ese intervalo. No cambia la distancia física ni el valor de las cajas. |
| VPH ESCUDO | 12 s máximo | Consume un impacto. Intercepta la leche antes de pintar la salpicadura. |
| TRICOMONIASIS JETPACK | 7 s | Pies a 3,13 m, control de carriles y ruta aérea de cajas. Descenso de 0,78 s y recuperación de 0,32 s. |

`powers.js` centraliza estos valores y los pesos de aparición: turbo 1; imán 1,25; rebote 1,05; X2 1,1; escudo 1,2; jetpack 0,85. La primera oportunidad se sitúa desde aproximadamente 65 m y se ajusta a la siguiente fila segura. El intervalo se calcula con 7,5–11,5 segundos de recorrido a la velocidad conservadora usada por el generador; la posición final se ajusta a una fila alcanzable.

### Combinaciones y protección

- Imán, multiplicador y escudo permanecen activos simultáneamente.
- Turbo y jetpack se sustituyen: se termina el anterior antes de activar el nuevo. Si el turbo sustituye al vuelo, se ejecuta igualmente el descenso seguro.
- Durante el vuelo, el salto mejorado no interviene. Su temporizador sigue consumiéndose; si continúa activo al aterrizar, vuelve a aplicarse.
- Repetir un poder restablece su duración configurada. No acumula intensidad ni segundos de forma indefinida.
- El turbo protege tanto de obstáculos como de leche. Si coexiste con el escudo, el turbo bloquea y el escudo conserva su carga.
- El vuelo evade obstáculos; no otorga por sí mismo un escudo frente a un proyectil que alcance realmente al personaje.
- El descenso selecciona un carril despejado con anticipación, mantiene ese carril durante la maniobra y vuelve a comprobar obstáculos cercanos al tocar el suelo. Incluye una breve protección de recuperación.
- Los modificadores se calculan desde la velocidad y el impulso base. La gravedad permanece constante.
- Pausa detiene la física, los temporizadores y las trayectorias magnéticas. Muerte, reinicio y salida limpian poderes, lente y objetos activos.

Cada poder tiene coleccionable de laboratorio con geometría propia, icono SVG, sonido sintetizado, animación de recogida y contador con nombre completo. Los últimos dos segundos cambian el borde y el mensaje sin destellos fuertes. Los controles y el HUD tienen un nivel de superposición superior a la lente de leche.

El generador reserva separaciones teniendo en cuenta velocidad base ×1,25. Se elevan techos, carteles centrales y bola de discoteca para dar paso al jetpack, manteniendo las once salas y su distribución.

## 3. Catálogo de Orslok

| Familia | Cinco conjuntos base | Skins |
|---|---|---:|
| Urbano | Sudadera, universitario, skater, cargo, grafiti | 50 |
| Deportivo | Running, fútbol, baloncesto, tenis, piloto de carreras | 50 |
| Retro | Años 80, años 90, arcade, pixel, disco | 50 |
| Futurista | Cyberpunk, cíborg, explorador espacial, piloto de drones, armadura neón | 50 |
| Fantasía | Ninja, samurái, pirata, mago, caballero | 50 |
| Profesiones | Científico, mecánico, cocinero, bombero, repartidor | 50 |
| Disfraces cartoon | Dinosaurio, robot, plátano, calabaza, muñeco de nieve | 50 |
| **Total** | **35 conjuntos × 10 variantes** | **350** |

| Rareza | Cantidad | Precio |
|---|---:|---:|
| Común | 140 | 100 T |
| Poco común | 105 | 175 T |
| Rara | 70 | 250 T |
| Épica | 28 | 500 T |
| Legendaria | 7 | 1.000 T |

Cada conjunto contiene cuatro comunes, tres poco comunes, dos raras y una especial. La quinta especial de cada familia es legendaria y las otras cuatro son épicas. Los precios están centralizados en `orslok-catalog.js`, entre los niveles económicos que ya utilizaba la tienda.

Cada entrada tiene ID estable, nombre, familia, conjunto, rareza, precio, receta de prendas/materiales y descriptores de miniatura y vista previa. Ejemplo de ID: `orslok-urbano-sudadera-01`.

Las diez variantes cambian dos grupos de accesorios físicos y un remate del calzado, además de materiales, estampados y colores. Hay abrigos, mangas articuladas, pantalones por segmentos, calzado, guantes, cascos, gorros, mochilas y accesorios de conjunto. Las épicas y legendarias añaden acentos discretos de brillo o pulsación.

La identidad de cara, cabello y cuello procede del modelo original. Las prendas se anclan a doce grupos sobre torso, cabeza, hombros, codos, caderas, rodillas y pies. La carrera, salto y deslizamiento usan las articulaciones originales; se añade una pose de derrota sobre esas mismas articulaciones. Las hitboxes y capacidades no dependen de la skin.

La prueba construye las 350 skins y compara geometría, posición, rotación, escala y anclaje, excluyendo nombres y colores: obtiene 350 montajes diferentes. Comprueba además los cambios de al menos dos módulos entre variantes de cada conjunto. Miniatura, preview y personaje equipado utilizan el mismo `setSkin` y la misma receta.

## 4. Tienda, compras y guardado

La tienda ofrece pestañas de ofertas, catálogo completo y adquiridas. La búsqueda ignora acentos y se combina con personaje, familia y rareza. La colección puede mostrarse por personaje o en conjunto. El catálogo de Orslok tiene treinta páginas: doce tarjetas por página y dos en la última.

La rotación mantiene ocho ofertas deterministas por ventanas de diez minutos. Las nuevas ventanas incluyen cuatro de Orslok y cuatro de Trakatra. Si existe una ventana anterior guardada con ocho ofertas válidas, conserva esos IDs hasta su vencimiento. El reloj local determina la rotación; no hay servidor global.

La compra comprueba ID, inventario, vigencia y saldo dentro de la transacción. Las pulsaciones repetidas se serializan. Las skins adquiridas permanecen equipables fuera de rotación. El equipo original se recupera al desequipar, sin perder la compra.

### Migración

Se conserva la base IndexedDB `boyberry`, el almacén `progress`, el registro `player`, la clave local `boyberry.progress.v1` y la rotación `boyberry.rotation.v1`. La clave conserva su nombre histórico y el contenido pasa a `schemaVersion: 2`.

Se mantienen `coins`, `best`, `owned`, `equipped` y `rewards`. Se añaden `runnerEquipped` y `bestScore`. También se conservan campos de extensión e IDs desconocidos en el inventario; solo se muestran los que existen en el catálogo actual. El guardado de IndexedDB mantiene una copia local cuando el navegador lo permite. Si una base nueva está vacía y existe una partida local anterior, puede importarla.

Para conservar el progreso al instalar, hay que servir la actualización desde el mismo origen y usar el mismo perfil del navegador. La migración no transfiere automáticamente datos entre dominios, puertos, navegadores ni dispositivos.

## 5. Recursos y rendimiento

Las prendas emplean siete geometrías compartidas y materiales/texturas con recuento de referencias. Solo se montan las recetas necesarias para personajes activos y miniaturas visibles; no se cargan 350 modelos completos. El máximo observado en una skin es de 48 mallas de ropa adicionales.

La tienda usa un solo renderer, un modelo visible a la vez y una única preview animada. Las miniaturas se generan al entrar las tarjetas en la zona visible y la caché se limita a cuarenta imágenes. El giro se limita a 30 Hz, permite arrastrar, teclado y pausa, y respeta la preferencia del sistema de reducir movimiento. Cerrar la tienda detiene la animación y libera la ropa de preview.

Los poderes reutilizan coleccionables y partículas, con máximo de 48 partículas. Mil ciclos de ocultar, devolver y reutilizar recogibles verifican que el pool no crece por una recogida ya ocultada. Durante las carreras prolongadas se observaron como máximo seis modelos de poder y cuarenta partículas.

Estas medidas limitan asignaciones y trabajo, pero no constituyen una medición de fluidez en GPU. La calidad automática sigue seleccionando una configuración reducida para pantallas pequeñas.

## 6. Verificación ejecutada

Comando de la entrega:

```sh
node --test tests/*.test.cjs
```

La salida íntegra está en `VERIFICACION.txt`. Los archivos usan Node y Three.js incluido, sin paquetes adicionales.

| Prueba | Alcance |
|---|---|
| `powers.test.cjs` | Once comprobaciones de duraciones, renovación, exclusión, combinaciones, protección, salto, generador y mil ciclos de reutilización 3D. |
| `integration.test.cjs` | Diez escenarios con `game.js` real: recogida de los seis poderes, atracción, puntuación, salto, obstáculos, proyectiles reales, pausa, vuelo, aterrizaje, compra y recarga. |
| `longrun.test.cjs` | Ocho carreras de 180 segundos y una comprobación conjunta. Usa comandos normales de carril y el recorrido real, sin borrar obstáculos ni teletransportar. Incluye una secuencia adicional de activación de poderes para forzar sustituciones. |
| `skins.test.cjs` | Construcción de las 350 recetas, rarezas, dos módulos por variante, geometría diferente, doce anclajes, cinco poses, restitución del atuendo original y liberación de recursos. |
| `progress.test.cjs` | Quinientas rotaciones, migración v1, 24 compras repetidas, concurrencia con Web Locks, saldo insuficiente, ofertas vencidas, recarga, fallos de escritura y aislamiento QA. |
| `shop.test.cjs` | Catálogo de treinta páginas, filtros y búsqueda, 350 skins originales, veinte confirmaciones repetidas, equipamiento e inventario. DOM adaptado para pruebas. |
| `scene.test.cjs` | Escena completa y once salas con geometrías, materiales e instancias reales; cuatro calidades, cinco estados, tamaños de escritorio y móvil; se sustituye el renderer. |

### Carreras prolongadas

Las semillas 3–10 completaron **24 minutos simulados**, **32.373 metros**, **101 recogidas naturales de poderes** —incluidos los seis tipos— y **48 inicios de aterrizaje**, sin capturas inesperadas. El máximo de objetos activos del recorrido fue 86; el pool de modelos de poderes no superó seis. Se comprobaron los abonos finales y los récords de cada carrera.

### Escena y prendas

La prueba completa de escena ejecutó 59 llamadas a `draw`, las cuatro calidades y tamaños 1280×720, 390×844 y 844×390. Comprueba matrices finitas, referencias de textura, equipamiento independiente, reciclaje de objetos y anclaje del jetpack al torso.

Se verificaron 78 medidas de obstáculos decorativos superiores: el mínimo sobre los carriles es 5,790 m, frente a una altura conservadora máxima de Orslok en vuelo de 5,725 m. La inspección detectó y corrigió la bola de discoteca que invadía antes esa zona.

También se inspeccionó una proyección por software de las mallas reales de los 35 conjuntos. Ayudó a corregir el casco espacial y las paletas. No se presenta como captura WebGL.

## 7. Prueba gráfica incluida

Desde la carpeta del juego:

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000/tests/browser.html` y pulsa **Ejecutar comprobaciones**. El panel carga el juego real, comprueba los seis poderes, lectura del HUD, generación de miniaturas y compras con el almacenamiento del navegador. Ofrece tamaños de escritorio y móvil, selección manual de poder y acceso al catálogo.

El panel usa `?debug=1&qa=1`. Solo esa combinación habilita la base `boyberry-qa` y las claves `boyberry.qa.progress.v1` y `boyberry.qa.rotation.v1`; no importa ni altera la partida habitual. El propio panel comprueba ese aislamiento antes de efectuar compras. Su JavaScript está comprobado sintácticamente; **la ejecución de este panel en WebGL no se realizó en el entorno de entrega**.

Para la revisión manual, comprueba carrera, salto, deslizamiento y derrota con un atuendo de cada familia; prueba el casco espacial, el mago y el plátano en vuelo. Revisa una compra, equipamiento, cierre y nueva carga desde la misma URL, y prueba tacto, música y rendimiento en un móvil real.

## 8. Archivos y limitaciones pendientes

### Archivos de producción nuevos

`powers.js`, `powers.css`, `orslok-catalog.js` y `orslok-wardrobe.js`.

### Archivos de producción modificados

`game.js` y `milk.js` integran poderes, puntuación y colisiones. `runner.js` incorpora vestuario y derrota. `catalog.js`, `shop.js`, `shop.css` y `progress.js` amplían colección, interfaz y persistencia. `scene.js` y `club.js` conectan efectos, cámara, equipo y espacio de vuelo. `index.html`, `style.css` y `loader.js` incorporan HUD, controles y carga local. `LEEME.txt` explica instalación, progreso y pruebas.

Se añaden siete archivos de pruebas, el adaptador `runtime-fixture.cjs`, el panel `tests/browser.html` con `tests/browser.js`, este informe y la salida de verificación.

### Pendientes precisos

1. Compilación y render de shaders en GPU real, apariencia final de iluminación y texturas, transparencias, superposición de prendas y legibilidad visual a distintas resoluciones.
2. Reproducción y mezcla de los nuevos sonidos en un navegador real.
3. Interacción táctil y rendimiento en dispositivos físicos, incluidos FPS y memoria GPU.
4. Ejecución real de IndexedDB y los eventos de interfaz en navegador; las rutas de lógica/persistencia local y concurrencia están probadas con adaptadores.
5. Ejecución del panel de pruebas WebGL incluido. No hay un resultado gráfico aprobado inventado para suplir esta limitación.

No se requiere un servicio de red para jugar. La rotación y el progreso siguen siendo locales, sin sincronización entre dispositivos ni autoridad de servidor contra cambios de reloj o edición del almacenamiento.
