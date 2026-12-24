# Muro de Escudos

Juego de defensa por carriles con temática vikinga, en **3D con Three.js** y JavaScript puro.
Todas las figuras se tallan por código: no hay modelos ni imágenes. La versión anterior en 2D sigue en `clasico.html` y se abre sola si el navegador no puede con el 3D.
Defiende el gran salón de las criaturas del folclore sueco y noruego: trolls, nisse, la huldra, el lindorm, la mara
y el temible Gigante de hielo. Los carriles alternan las banderas de **Suecia** y **Noruega**.

## Cómo arrancarlo

El juego usa módulos ES, así que hay que servirlo desde un servidor local (abrir `index.html` con doble clic no funciona).

Con Node.js instalado, desde la carpeta del proyecto:

```bash
npx serve .
```

y abre la dirección que aparece (normalmente http://localhost:3000).

Alternativas: `python -m http.server 8000` o la extensión *Live Server* de VS Code.

## Controles

| Acción | Ratón / táctil | Teclado |
|---|---|---|
| Recoger brasa | Pasar el cursor o el dedo por encima | — |
| Colocar defensor | Clic en la carta y luego en una casilla | `1`–`6` eligen carta |
| Mejorar defensor | Cursor encima (o tocarlo) y elegir una variante | — |
| Poder de un dios | Botón de abajo y luego carril o casilla | `Q` `W` `E` |
| Quitar defensor | Icono de hacha y luego el defensor | — |
| Cancelar selección | Clic derecho | `Esc` |
| Pausa | Botón de pausa | `P` |
| Velocidad x1 / x2 | Botón x1 junto a la pausa | `F` |
| Girar la cámara | Arrastrar con el botón derecho | — |
| Acercar / alejar | Rueda del ratón | `Espacio` la recoloca |

## Variantes de mejora

Pon el cursor sobre un defensor plantado y elige en qué se convierte. Solo se puede elegir una vez por defensor:
cambia de aspecto, recupera toda la vida y gana la habilidad de la variante.

| Defensor | Variante | Coste | Habilidad |
|---|---|---|---|
| Hoguera | Hoguera rúnica | 75 | Da 2 brasas cada vez y calienta hasta 3 casillas. |
|  | Fuego de Muspel | 100 | Quema a los enemigos cercanos (18/s), también en los carriles de al lado. |
|  | Fuego de aurora | 100 | Cura 8 de vida por segundo a las casillas vecinas. |
| Arquero | Arquero de fuego | 150 | Sus flechas atraviesan a 2 enemigos y los dejan ardiendo 3 s. |
|  | Cazador de Skadi | 150 | Un disparo lento de 65 de daño que a veces deja congelado al enemigo. |
|  | Arquero de tres vientos | 175 | Dispara a la vez en su carril y en los dos de al lado. |
| Muro de escudos | Muro de hierro | 75 | El triple de vida: 1200. |
|  | Muro de espinas | 100 | Devuelve 14 de daño con cada mordisco que recibe. |
|  | Muro de hielo | 100 | Ralentiza a quien lo muerde y no le afecta el frío. |
| Lanzador de hachas | Berserker | 225 | Se vuelve loco: lanza 4 hachas en cada ráfaga. |
|  | Jarl | 225 | Hachas pesadas de 34 de daño que empujan hacia atrás. |
|  | Rompecráneos | 200 | Cada hacha tiene un 22 % de aturdir 1,2 s. |
| Völva | Völva de la ventisca | 200 | La escarcha salpica: ralentiza 4 s a todos los que estén cerca. |
|  | Völva de las maldiciones | 200 | Maldice al enemigo: recibe un 40 % más de daño durante 5 s. |
|  | Völva de la tormenta | 225 | Un rayo que salta hasta a 3 enemigos cercanos. |
| Reno de guerra | Reno de Odín | 125 | 250 de daño, y además empuja y aturde 1,5 s. |
|  | Sleipnir | 125 | Embiste, da la vuelta y arrasa el carril otra vez al regresar. |
|  | Reno de brasas | 125 | Deja un rastro de fuego que quema el carril 5 s. |
| Piedra rúnica | Piedra de Odín | 175 | Dobla su poder: los vecinos hacen un 50 % más de daño. |
|  | Piedra de Thor | 175 | Además lanza un rayo de 60 de daño cada 4 s al enemigo más cercano. |
|  | Piedra de Freyja | 175 | Además da una brasa cada 11 s y cura 4/s a los vecinos. |
| Drakkar | Drakkar de guerra | 50 | El defensor que lleva encima ataca un 25 % más rápido. |
|  | Drakkar dragón | 75 | La cabeza de dragón escupe fuego a los enemigos cercanos (16/s). |
| Valkiria | Valkiria del alba | 200 | Su lanza hace 34 de daño y atraviesa a 3 enemigos. |
|  | Valkiria guardiana | 175 | Cura 10 de vida por segundo a las casillas vecinas. |
| Skald | Skald de guerra | 175 | Tambores de batalla: los vecinos atacan un 50 % más rápido. |
|  | Skald de las nanas | 175 | Cada 7 s duerme 2,5 s al enemigo más cercano. |
| Trampa para osos | Trampa doble | 50 | Se vuelve a cerrar: aguanta 3 usos. |
|  | Trampa de escarcha | 50 | Congela 4 s a todos los enemigos de alrededor. |
| Catapulta | Catapulta titán | 250 | Rocas enormes: 115 de daño y aturden medio segundo. |
|  | Catapulta de brea | 225 | Deja el suelo ardiendo 4 s donde cae la roca. |

Están en `config.js`, en `variants` de cada defensor. Los efectos (`heal`, `zap`, `scorch`, `pierce`, `curse`...) sirven
para cualquier unidad, así que se pueden crear variantes nuevas combinándolos. Para usar un sprite propio, añade
`<tipo>_<variante>` a `sprites.json` (por ejemplo `arquero_fuego`).

## Dioses, eventos y progreso

| Poder | Se consigue al superar | Efecto |
|---|---|---|
| Rayo de Thor | 1-3 | Elige un carril: 260 de daño a todos sus enemigos. |
| Fuego de Loki | 2-3 | Elige una casilla: arde un área de 3x3 durante 6 s. |
| Bendición de Freyja | 3-3 | Cura el 60 % de la vida a todos, los despierta y los descongela. |

- **Eventos** (`events` de cada nivel): ventisca, noche de aurora y avalancha.
- **Estrellas**: 3 por nivel si conservas los cinco cuervos, 2 con tres o cuatro, 1 si ganas con menos.
- **Forja de runas**: las estrellas compran mejoras permanentes (`talents` en `config.js`) y se pueden recuperar.
- **Modo infinito**: se abre al superar 1-3 y guarda la mejor oleada.
- **Enciclopedia**: ficha de cada defensor, variante y enemigo descubierto.

## Gráficos

La calidad se ajusta sola para mantener la fluidez; también se puede fijar en Opciones > Gráficos (de mínimos a ultra).
En portátiles con dos tarjetas gráficas conviene que el navegador use la potente: en Windows, Configuración > Sistema >
Pantalla > Gráficos, elegir el navegador y marcar «Alto rendimiento».

## Estructura

```
index.html        juego en 3D (css/style.css + css/juego3d.css)
clasico.html      versión 2D (css/style.css)
vendor/three/     Three.js 0.187 (licencia MIT)
js/
  3d/             versión 3D: solo representa el estado de Game, no cambia las reglas
    main3d.js       bucle, cámara, ratón/táctil y sincronización de figuras
    world.js        luces, escenario de las 5 zonas, clima y calidad gráfica
    materials.js    madera, metal, nieve, agua, llamas y aurora
    models.js       herramientas de talla y piezas comunes
    defenders3d.js  13 defensores y sus variantes
    enemies3d.js    14 enemigos
    fx3d.js         partículas, rayos, fuegos, alud y pedazos
    hud3d.js        interfaz de la batalla
    portraits.js    retratos para cartas y menús
  main.js         (2D) arranque, escalado responsive, entrada (ratón/táctil), bucle con delta time
  config.js       TODAS las estadísticas: defensores, enemigos, zonas, frío, economía, audio
  levels.js       datos de los 13 niveles (eventos de oleada)
  game.js         clase Game: estado, actualización y dibujo
  grid.js         tablero 5x9, carriles de agua, gran salón
  defenders.js    clase Defender + formas de sustitución
  enemies.js      clase Enemy (habilidades de cada criatura y jefe)
  projectiles.js  flechas, hachas, escarcha y cuervos de Odín
  resources.js    brasas
  waves.js        WaveManager y EndlessWaves (modo infinito)
  effects.js      partículas, aurora, montañas, nieve, niebla, tintes
  art.js          kit de dibujo cartoon (contorno, sombreado, ojos, squash & stretch)
  art-defenders.js / art-enemies.js  dibujos de sustitución mientras no haya sprites
  sprites.js      cargador de hojas de sprites
  audio.js        volumen, efectos y música
  synth.js        sonidos y música generados por código
  storage.js      guardado en localStorage
  ui.js           HUD en canvas + pantallas HTML (menú, mapa, selección, opciones...)
tools/
  balance.mjs     jugador simulado para medir la dificultad
assets/
  sprites.json    definición de las hojas de sprites
  sprites/        PNG (vacío: se usan formas de color)
  sfx/            efectos (.ogg / .mp3)
  music/          música (.ogg / .mp3)
```

## Enemigos

| Enemigo | Vida | Qué hace |
|---|---|---|
| Troll del bosque | 100 | Enemigo básico: avanza y muerde |
| Troll con escudo | 250 | Escudo de corteza; al romperse sigue como troll normal |
| Troll de montaña | 600 | Lento y de piedra; golpea muy fuerte (40/s) |
| Lobo de Fenrir | 70 | Corre el doble |
| Nisse | 70 | Salta por encima del primer defensor que encuentra |
| Huldra | 160 | Se para a media distancia y duerme a un defensor 5 s cada 9 s |
| Fossegrim | 150 | Su violín acelera un 40 % a los enemigos cercanos |
| Mara | 90 | Vuela por encima de muros y defensores; solo la paran proyectiles y cuervos |
| Lindorm | 350 | Avanza bajo tierra (inmune a proyectiles) hasta topar con un defensor |
| Nøkk | 180 | Solo por los carriles de agua |
| Rey Troll (jefe de 2-3) | 1800 | Su pisotón aturde a los defensores cercanos; llama trolls |
| Kraken (jefe de 3-3) | 2200 | Un tentáculo golpea a un defensor al azar; llama a los nøkk |
| Dragón de hielo (jefe de 4-3) | 2800 | Su aliento congela y daña un carril; llama a las maras |
| Gigante de hielo (jefe de 5-1) | 5000 | Congela carriles, invoca trolls y entra en furia al 50 % |

## Campaña

| Zona | Niveles | Novedades | Desbloquea |
|---|---|---|---|
| Aldea (tutorial) | 1-1 a 1-3 | Trolls del bosque, trolls con escudo, nisse; **frío desde el 1-2** | Muro, Barril, Piedra rúnica |
| Bosque oscuro | 2-1 a 2-3 | Lobos, huldra, troll de montaña; niebla | Lanzador, Völva, Drakkar |
| Fiordo | 3-1 a 3-3 | Carriles 2 y 4 de agua, Nøkk, fossegrim, lindorm | Reno, Valkiria, Skald |
| Glaciar | 4-1 a 4-3 | Mara; el frío sube el doble y caen menos brasas | Trampa, Catapulta |
| Jotunheim | 5-1 | Gigante de hielo (5000 PV, congela carriles, invoca trolls, furia al 50 %) | — |

Formato de un nivel (`js/levels.js`):

```js
{ t: 40, lane: 'random', type: 'skogstroll', count: 3, spread: 4 }   // 3 trolls en 4 s
{ t: 60, lane: 2, type: { skogstroll: 3, lobo: 1 } }                  // tipo aleatorio por pesos
{ t: 150, horn: true }                                           // "¡Suena el cuerno de guerra!"
```

## Sprites (solo versión clásica)

Formato: PNG horizontales con celdas de **128x128 px** (el gigante usa 256x256). Las animaciones de una unidad
van seguidas en la misma fila, en el orden de `assets/sprites.json`. Los enemigos deben mirar a la **izquierda**;
los defensores, a la **derecha**. Si un archivo no existe, el juego usa la forma de color, así que puedes añadir arte poco a poco.

| Archivo | Animaciones (frames) | Ancho total |
|---|---|---|
| `hoguera.png` | idle 6 · attack 6 · death 6 | 2304 px |
| `arquero.png` | idle 4 · attack 6 · death 6 | 2048 px |
| `muro.png` | idle 2 · death 6 | 1024 px |
| `lanzador.png` | idle 4 · attack 6 · death 6 | 2048 px |
| `volva.png` | idle 6 · attack 6 · death 6 | 2304 px |
| `barril.png` | idle 4 · death 8 | 1536 px |
| `reno.png` | idle 4 · attack 6 (carga) · death 6 | 2048 px |
| `piedra.png` | idle 6 · death 4 | 1280 px |
| `drakkar.png` | idle 4 · death 6 | 1280 px |
| `troll_bosque.png` | walk 8 · idle 4 · attack 6 · death 8 | 3328 px |
| `troll_escudo.png` | walk 8 · idle 4 · attack 6 · death 8 (al romper el escudo usa `troll_bosque.png`) | 3328 px |
| `troll_montana.png` | walk 8 · idle 4 · attack 6 · death 8 | 3328 px |
| `lobo.png` | walk 6 · idle 4 · attack 6 · death 6 | 2816 px |
| `nisse.png` | walk 6 · idle 4 · attack 6 · death 6 | 2816 px |
| `huldra.png` | walk 8 · idle 6 · attack 8 (hechizo) · death 8 | 3840 px |
| `fossegrim.png` | walk 8 · idle 6 · attack 8 (violín) · death 8 | 3840 px |
| `mara.png` | walk 6 · idle 6 · attack 6 · death 8 | 3328 px |
| `lindorm.png` | walk 8 · idle 4 · attack 6 · death 8 | 3328 px |
| `nokk.png` | walk 8 · idle 6 · attack 6 · death 8 | 3584 px |
| `gigante.png` (256 px) | walk 8 · idle 4 · attack 8 · death 10 | 7680 px |
| `cuervo.png` | idle 4 · attack 4 (vuelo) | 1024 px |
| `brasa.png` | idle 6 | 768 px |
| `flecha.png` | idle 1 | 128 px |
| `flecha_fuego.png` | idle 4 | 512 px |
| `hacha.png` | idle 4 (giro) | 512 px |
| `escarcha.png` | idle 4 | 512 px |

## Sonido

Los efectos y las tres músicas se generan por código (`js/synth.js`), sin archivos. Para usar los tuyos, ponlos en
`assets/sfx/` o `assets/music/` con los nombres de los `LEEME.md` y apúntalos en `CONFIG.audio.files`.

## Equilibrio

La dificultad se mide con un jugador simulado que usa brasas normales, reacciona tarde y no conoce las oleadas:

```bash
node tools/balance.mjs 20
```

También acepta niveles sueltos (`node tools/balance.mjs 20 4-3,5-1`), la forja (`... 20 "" estrellas`) y el modo infinito
(`node tools/balance.mjs 4 inf`). Sin mejoras de la forja gana casi siempre hasta el fiordo y entre el 70 y el 85 % de las
veces en los dos últimos jefes. Es una guía, no sustituye a probarlo con personas.

Cada nivel se ajusta con `power` (cantidad de enemigos) y `tough` (su vida) en `js/levels.js`.
