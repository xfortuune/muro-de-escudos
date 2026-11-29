# Muro de Escudos

Juego de defensa por carriles con temática vikinga, hecho con **HTML5 Canvas y JavaScript puro** (sin librerías ni frameworks).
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
| Recoger brasa | Clic / toque en la brasa | — |
| Colocar defensor | Clic en la carta y luego en una casilla | `1`–`6` eligen carta |
| Quitar defensor | Icono de hacha y luego el defensor | — |
| Cancelar selección | Clic derecho | `Esc` |
| Pausa | Botón de pausa | `P` |
| Velocidad x1 / x2 | Botón ▶▶ junto a la pausa | `F` |

## Mejoras

Coloca **la misma carta encima** de un defensor ya plantado (pagando el coste de mejora) y sube a nivel 2:
cambia de color, recupera toda la vida, aparece una estrella y un círculo de runas, y gana una habilidad.

| Defensor | Versión mejorada | Coste de mejora | Habilidad |
|---|---|---|---|
| Hoguera | Hoguera rúnica (llama azul) | 75 | 2 brasas cada 10 s; calienta hasta 3 casillas |
| Arquero | Arquero de élite | 150 | Flechas de fuego de 25 de daño que atraviesan a 2 enemigos |
| Muro de escudos | Muro de hierro | 100 | 1000 de vida; devuelve 5 de daño por golpe |
| Lanzador de hachas | Berserker | 250 | 3 hachas por ráfaga cada 1,3 s |
| Völva | Völva de la ventisca | 250 | 25 de daño; ralentiza 4 s al objetivo y a los cercanos |
| Reno de guerra | Reno de Odín | 200 | 250 de daño; empuja y aturde 1,5 s |
| Piedra rúnica | Piedra de Odín | 200 | +50 % de daño a los vecinos y los cura 6 PV/s |
| Drakkar | Drakkar de guerra | 50 | 700 de vida; el defensor de encima ataca un 25 % más rápido |
| Barril de hidromiel | — | — | No se puede mejorar (explota enseguida) |

Las estadísticas están en `config.js`, dentro de `upgrade` de cada defensor. Para el arte de la versión mejorada,
añade a `sprites.json` una entrada `<tipo>_mejorado` (por ejemplo `arquero_mejorado`); si no existe, se usa el dibujo de colores.

## Estructura

```
index.html
css/style.css
js/
  main.js         arranque, escalado responsive, entrada (ratón/táctil), bucle con delta time
  config.js       TODAS las estadísticas: defensores, enemigos, zonas, frío, economía, audio
  levels.js       datos de los 13 niveles (eventos de oleada)
  game.js         clase Game: estado, actualización y dibujo
  grid.js         tablero 5x9, carriles de agua, gran salón
  defenders.js    clase Defender + formas de sustitución
  enemies.js      clase Enemy (habilidades de cada criatura y jefe)
  projectiles.js  flechas, hachas, escarcha y cuervos de Odín
  resources.js    brasas
  waves.js        WaveManager
  effects.js      partículas, aurora, montañas, nieve, niebla, tintes
  art.js          kit de dibujo cartoon (contorno, sombreado, ojos, squash & stretch)
  art-defenders.js / art-enemies.js  dibujos de sustitución mientras no haya sprites
  sprites.js      cargador de hojas de sprites
  audio.js        efectos (Web Audio) y música
  storage.js      guardado en localStorage
  ui.js           HUD en canvas + pantallas HTML (menú, mapa, selección, opciones...)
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
| Gigante de hielo (jefe) | 5000 | Congela carriles, invoca trolls y entra en furia al 50 % |

## Campaña

| Zona | Niveles | Novedades | Desbloquea |
|---|---|---|---|
| Aldea (tutorial) | 1-1 a 1-3 | Trolls del bosque, trolls con escudo, nisse; **frío desde el 1-2** | Muro, Barril, Piedra rúnica |
| Bosque oscuro | 2-1 a 2-3 | Lobos, huldra, troll de montaña; niebla | Lanzador, Völva, Drakkar |
| Fiordo | 3-1 a 3-3 | Carriles 2 y 4 de agua, Nøkk, fossegrim, lindorm | Reno de guerra |
| Glaciar | 4-1 a 4-3 | Mara; el frío sube el doble y caen menos brasas | — |
| Jotunheim | 5-1 | Gigante de hielo (5000 PV, congela carriles, invoca trolls, furia al 50 %) | — |

Formato de un nivel (`js/levels.js`):

```js
{ t: 40, lane: 'random', type: 'skogstroll', count: 3, spread: 4 }   // 3 trolls en 4 s
{ t: 60, lane: 2, type: { skogstroll: 3, lobo: 1 } }                  // tipo aleatorio por pesos
{ t: 150, horn: true }                                           // "¡Suena el cuerno de guerra!"
```

## Sprites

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

Ver `assets/sfx/LEEME.md` y `assets/music/LEEME.md`. Si falta un archivo, el juego no falla.

## Ajustes de equilibrio sugeridos

Todo está en `js/config.js` y `js/levels.js`. Valores a vigilar en las pruebas:

- **Lanzador de hachas (175)**: hace el doble de daño que el arquero por 75 brasas más; puede eclipsarlo. Probar 200 brasas o 18 de daño por hacha.
- **Völva (175)**: la ralentización es muy fuerte combinada con muros. Si domina, subir a 200 o bajar `slowDuration` a 2,5 s.
- **Barril (300 de daño, recarga 35 s)**: mata de golpe a trolls con escudo (250). Si es demasiado seguro, 280 de daño o 40 s de recarga.
- **Reno de guerra**: 150 por enemigo en todo el carril es mucho contra oleadas finales; quizá 120 o 150 brasas.
- **Troll de montaña (600 PV, 40 daño/s)**: destruye un muro en 10 s. Si frustra, bajar a 30 daño/s.
- **Huldra**: duerme 5 s cada 9 s; si resulta muy molesta, `charmDuration` 4 o `charmInterval` 12.
- **Lindorm**: inmune a flechas bajo tierra; si llega demasiado lejos, bajar `surfaceCol` o su `speed`.
- **Mara**: ignora muros; si pasa demasiadas veces, bajar su `hp` a 70.
- **Costes de mejora**: entre 1,5× y 2× el coste base (hoguera 75, arquero 150...). Si mejorar sale muy a cuenta, subirlos al doble.
- **Frío**: con 3 %/s un defensor tarda ~17 s en ir más lento y ~33 s en congelarse. En el glaciar (×2) es la mitad: si resulta agobiante, `coldMult` 1,6.
- **Glaciar**: `skyMult` 1,6 (una brasa cada ~13 s) y `startEmbers` 75; vigilar que el arranque no sea imposible.
- **Gigante (5000 PV)**: con una defensa media dura ~2 min. Ajustar `hp`, `freezeInterval` (15 s) y `enrageMult` (1,6).
- **Cuervo contra el jefe**: hace 1000 de daño; si se usa para "trucar" el combate, bajarlo.
