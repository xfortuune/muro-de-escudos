# Muro de Escudos

Juego de defensa por carriles con temática vikinga, hecho con **HTML5 Canvas y JavaScript puro** (sin librerías ni frameworks).
Defiende el gran salón de los draugr, lobos de Fenrir, trolls, brujas y del temible Gigante de hielo.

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

Coloca **la misma carta encima** de un defensor ya plantado (pagando su coste otra vez) y sube a nivel 2:
cambia de color, recupera toda la vida, aparece una estrella y un círculo de runas, y gana una habilidad.

| Defensor | Versión mejorada | Habilidad |
|---|---|---|
| Hoguera | Hoguera rúnica (llama azul) | 2 brasas cada 10 s; calienta hasta 3 casillas |
| Arquero | Arquero de élite | Flechas de fuego de 25 de daño que atraviesan a 2 enemigos |
| Muro de escudos | Muro de hierro | 1000 de vida; devuelve 5 de daño por golpe |
| Lanzador de hachas | Berserker | 3 hachas por ráfaga cada 1,3 s |
| Völva | Völva de la ventisca | 25 de daño; ralentiza 4 s al objetivo y a los cercanos |
| Reno de guerra | Reno de Odín | 250 de daño; empuja y aturde 1,5 s |
| Piedra rúnica | Piedra de Odín | +50 % de daño a los vecinos y los cura 6 PV/s |
| Drakkar | Drakkar de guerra | 700 de vida; el defensor de encima ataca un 25 % más rápido |
| Barril de hidromiel | — | No se puede mejorar (explota enseguida) |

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
  enemies.js      clase Enemy (incluye bruja y jefe) + formas de sustitución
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

## Campaña

| Zona | Niveles | Novedades | Desbloquea |
|---|---|---|---|
| Aldea (tutorial) | 1-1 a 1-3 | Draugr, draugr con escudo, **frío desde el 1-2** | Muro, Barril, Piedra rúnica |
| Bosque oscuro | 2-1 a 2-3 | Lobos, bruja de los huesos, troll; niebla | Lanzador, Völva, Drakkar |
| Fiordo | 3-1 a 3-3 | Carriles 2 y 4 de agua, Nøkk | Reno de guerra |
| Glaciar | 4-1 a 4-3 | El frío sube el doble y caen menos brasas | — |
| Jotunheim | 5-1 | Gigante de hielo (5000 PV, congela carriles, invoca draugr, furia al 50 %) | — |

Formato de un nivel (`js/levels.js`):

```js
{ t: 40, lane: 'random', type: 'draugr', count: 3, spread: 4 }   // 3 draugr en 4 s
{ t: 60, lane: 2, type: { draugr: 3, lobo: 1 } }                  // tipo aleatorio por pesos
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
| `draugr.png` | walk 8 · idle 4 · attack 6 · death 8 | 3328 px |
| `draugr_escudo.png` | walk 8 · idle 4 · attack 6 · death 8 (al romper el escudo usa `draugr.png`) | 3328 px |
| `lobo.png` | walk 6 · idle 4 · attack 6 · death 6 | 2816 px |
| `troll.png` | walk 8 · idle 4 · attack 6 · death 8 | 3328 px |
| `bruja.png` | walk 8 · idle 6 · attack 8 (resucitar) · death 8 | 3840 px |
| `nokk.png` | walk 8 · idle 6 · attack 6 · death 8 | 3584 px |
| `gigante.png` (256 px) | walk 8 · idle 4 · attack 8 · death 10 | 7680 px |
| `cuervo.png` | idle 4 · attack 4 (vuelo) | 1024 px |
| `brasa.png` | idle 6 | 768 px |
| `flecha.png` | idle 1 | 128 px |
| `hacha.png` | idle 4 (giro) | 512 px |
| `escarcha.png` | idle 4 | 512 px |

## Sonido

Ver `assets/sfx/LEEME.md` y `assets/music/LEEME.md`. Si falta un archivo, el juego no falla.

## Ajustes de equilibrio sugeridos

Todo está en `js/config.js` y `js/levels.js`. Valores a vigilar en las pruebas:

- **Lanzador de hachas (175)**: hace el doble de daño que el arquero por 75 brasas más; puede eclipsarlo. Probar 200 brasas o 18 de daño por hacha.
- **Völva (175)**: la ralentización es muy fuerte combinada con muros. Si domina, subir a 200 o bajar `slowDuration` a 2,5 s.
- **Barril (300 de daño, recarga 35 s)**: mata de golpe a draugr con escudo (250). Si es demasiado seguro, 280 de daño o 40 s de recarga.
- **Reno de guerra**: 150 por enemigo en todo el carril es mucho contra oleadas finales; quizá 120 o 150 brasas.
- **Troll (600 PV, 40 daño/s)**: destruye un muro en 10 s. Si frustra, bajar a 30 daño/s.
- **Bruja**: si se quedan demasiado tiempo resucitando, reducir `maxResurrections` a 2.
- **Frío**: con 3 %/s un defensor tarda ~17 s en ir más lento y ~33 s en congelarse. En el glaciar (×2) es la mitad: si resulta agobiante, `coldMult` 1,6.
- **Glaciar**: `skyMult` 1,6 (una brasa cada ~13 s) y `startEmbers` 75; vigilar que el arranque no sea imposible.
- **Gigante (5000 PV)**: con una defensa media dura ~2 min. Ajustar `hp`, `freezeInterval` (15 s) y `enrageMult` (1,6).
- **Cuervo contra el jefe**: hace 1000 de daño; si se usa para "trucar" el combate, bajarlo.
