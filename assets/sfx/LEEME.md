# Efectos de sonido

El juego ya genera todo el sonido por código. Si quieres usar archivos propios, ponlos aquí con estos nombres
(`.ogg` o `.mp3`) y añádelos a `files` en `js/config.js` → `audio`, por ejemplo `files: ['flecha.mp3']`.

| Archivo            | Cuándo suena                          |
|--------------------|---------------------------------------|
| `flecha`           | El arquero dispara                    |
| `hacha`            | Se lanza un hacha / se quita un defensor |
| `escarcha`         | La Völva dispara                      |
| `explosion`        | Explota el barril de hidromiel        |
| `cuerno`           | ¡Suena el cuerno de guerra!           |
| `muerte_enemigo`   | Muere un enemigo                      |
| `brasa`            | Recoges una brasa                     |
| `colocar`          | Colocas un defensor                   |
| `escudo_roto`      | Un troll pierde el escudo             |
| `cuervo`           | Despierta un cuervo de Odín           |
| `embestida`        | Carga el reno de guerra               |
| `congelar`         | El gigante congela un carril          |
| `clic`             | Botones de la interfaz                |
| `mejora`           | Mejoras un defensor                   |
| `victoria`         | Ganas un nivel                        |
| `derrota`          | Pierdes un nivel                      |
| `rugido_gigante`   | El gigante aparece, invoca o se enfurece |

Los nombres se pueden cambiar en `js/config.js` → `audio.sfx`.

Efectos de los enemigos del folclore:

| Archivo   | Cuándo suena                              |
|-----------|-------------------------------------------|
| `hechizo` | La huldra duerme a un defensor            |
| `salto`   | Un nisse salta por encima de un defensor  |
| `excavar` | El lindorm sale de debajo de la tierra    |
