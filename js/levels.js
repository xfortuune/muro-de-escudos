// =====================================================================
//  NIVELES DE LA CAMPAÑA
//  Cada nivel es un array de eventos de oleada:
//    { t: segundo, lane: 0-4 | 'random', type: 'draugr' | {draugr:3, lobo:1}, count, spread }
//    { t: segundo, horn: true }   -> aviso "¡Suena el cuerno de guerra!"
//  "type" puede ser un objeto de pesos para elegir el enemigo al azar.
// =====================================================================

const R = 'random';

/** Un grupo de enemigos en un momento dado. */
const ev = (t, type, count = 1, lane = R, spread) => ({ t, type, count, lane, spread });
/** Aviso de cuerno de guerra (oleada grande). */
const horn = (t) => ({ t, horn: true });
/**
 * Goteo de enemigos entre t0 y t1: el hueco entre enemigos pasa de g0 a g1
 * segundos, así aparecen poco a poco y cada vez más seguido.
 */
function stream(t0, t1, g0, g1, type) {
  const out = [];
  let t = t0;
  while (t < t1) {
    out.push({ t: Math.round(t * 10) / 10, type, count: 1, lane: R });
    const k = (t - t0) / (t1 - t0);
    t += g0 + (g1 - g0) * k;
  }
  return out;
}

export const LEVELS = [
  // ---------------------------------------------------------------- ALDEA
  {
    id: '1-1', zone: 'aldea', name: 'Primera nieve', cold: false, unlock: 'muro',
    map: { x: 110, y: 560 },
    tutorial: [
      { t: 0.5, text: 'Haz clic en las brasas que caen del cielo para recogerlas.' },
      { t: 7, text: 'Elige una carta arriba y colócala en una casilla. ¡Las hogueras generan brasas!' },
      { t: 19, text: 'Los draugr llegan por la derecha. Los arqueros los detendrán.' },
      { t: 45, text: '¡Truco! Coloca la misma carta encima de un defensor para mejorarlo: cambia de color y gana una habilidad.' },
    ],
    waves: [
      ...stream(20, 140, 15, 6, 'draugr'),
      ev(105, 'draugr', 2),
      horn(150),
      ev(152, 'draugr', 7, R, 8),
    ],
  },
  {
    id: '1-2', zone: 'aldea', name: 'Llega el frío', unlock: 'barril',
    map: { x: 195, y: 465 },
    tutorial: [
      { t: 0.5, text: '¡Llega el frío! Sin una hoguera a 2 casillas (en su carril o los vecinos), los defensores se cubren de escarcha.' },
      { t: 9, text: 'Con más del 50 % de escarcha atacan la mitad de rápido; al 100 % se congelan. ¡Reparte bien las hogueras!' },
      { t: 30, text: 'Los draugr con escudo aguantan mucho más. Concentra tus flechas.' },
    ],
    waves: [
      ...stream(20, 145, 13, 5.5, { draugr: 3, draugrEscudo: 1 }),
      ev(30, 'draugrEscudo', 1),
      horn(155),
      ev(157, { draugr: 2, draugrEscudo: 1 }, 10, R, 10),
    ],
  },
  {
    id: '1-3', zone: 'aldea', name: 'Defensa de la aldea', unlock: 'piedra',
    map: { x: 275, y: 560 },
    waves: [
      ...stream(18, 150, 11, 4.5, { draugr: 2, draugrEscudo: 1 }),
      ev(95, 'draugr', 4, R, 4),
      horn(160),
      ev(162, { draugr: 1, draugrEscudo: 1 }, 13, R, 12),
    ],
  },
  // --------------------------------------------------------------- BOSQUE
  {
    id: '2-1', zone: 'bosque', name: 'Aullidos', unlock: 'lanzador',
    map: { x: 365, y: 455 },
    tutorial: [
      { t: 0.5, text: 'La niebla del bosque oculta a los enemigos. ¡Los lobos de Fenrir corren el doble!' },
    ],
    waves: [
      ...stream(18, 150, 11, 4.5, { draugr: 3, draugrEscudo: 1, lobo: 1.5 }),
      ev(40, 'lobo', 1),
      ev(110, 'lobo', 3, R, 3),
      horn(160),
      ev(162, { draugr: 2, draugrEscudo: 1, lobo: 2 }, 14, R, 12),
    ],
  },
  {
    id: '2-2', zone: 'bosque', name: 'La bruja de los huesos', unlock: 'volva',
    map: { x: 445, y: 560 },
    tutorial: [
      { t: 45, text: 'La bruja de los huesos se queda a media distancia y resucita a los draugr caídos. ¡Acaba con ella!' },
    ],
    waves: [
      ...stream(18, 150, 10, 4.2, { draugr: 3, draugrEscudo: 1, lobo: 1 }),
      ev(50, 'bruja', 1),
      ev(115, 'bruja', 1),
      horn(160),
      ev(162, { draugr: 3, draugrEscudo: 2, lobo: 2, bruja: 0.6 }, 15, R, 12),
    ],
  },
  {
    id: '2-3', zone: 'bosque', name: 'Corazón del bosque', unlock: 'drakkar',
    map: { x: 525, y: 445 },
    tutorial: [
      { t: 60, text: '¡Un troll de piedra! Es lento pero golpea muy fuerte. Los barriles de hidromiel son tus amigos.' },
    ],
    waves: [
      ...stream(18, 155, 10, 4, { draugr: 3, draugrEscudo: 1.5, lobo: 1.5, bruja: 0.3 }),
      ev(65, 'troll', 1),
      ev(130, 'troll', 1),
      horn(165),
      ev(167, { draugr: 3, draugrEscudo: 2, lobo: 2, troll: 0.5 }, 16, R, 12),
    ],
  },
  // --------------------------------------------------------------- FIORDO
  {
    id: '3-1', zone: 'fiordo', name: 'Aguas negras', unlock: 'reno',
    map: { x: 615, y: 545 },
    tutorial: [
      { t: 0.5, text: 'Los carriles 2 y 4 son de agua: coloca primero un Drakkar y después un defensor encima.' },
      { t: 30, text: 'El Nøkk, espíritu del agua, solo aparece por los carriles de agua.' },
    ],
    waves: [
      ...stream(18, 150, 10, 4.2, { draugr: 3, draugrEscudo: 1, lobo: 1, nokk: 2 }),
      ev(32, 'nokk', 1),
      horn(160),
      ev(162, { draugr: 2, draugrEscudo: 2, nokk: 2, lobo: 1 }, 16, R, 12),
    ],
  },
  {
    id: '3-2', zone: 'fiordo', name: 'Niebla del fiordo',
    map: { x: 695, y: 440 },
    waves: [
      ...stream(16, 155, 9, 3.8, { draugr: 3, draugrEscudo: 1.5, lobo: 1, nokk: 2, bruja: 0.3 }),
      ev(70, 'troll', 1),
      ev(120, 'nokk', 3, R, 4),
      horn(165),
      ev(167, { draugr: 2, draugrEscudo: 2, nokk: 2, troll: 0.5, lobo: 1 }, 18, R, 12),
    ],
  },
  {
    id: '3-3', zone: 'fiordo', name: 'Puerto helado',
    map: { x: 770, y: 545 },
    waves: [
      ...stream(16, 160, 8.5, 3.4, { draugr: 3, draugrEscudo: 2, lobo: 1.5, nokk: 2, bruja: 0.4, troll: 0.3 }),
      horn(170),
      ev(172, { draugrEscudo: 2, nokk: 2, troll: 0.7, lobo: 1.5, bruja: 0.4 }, 20, R, 14),
    ],
  },
  // -------------------------------------------------------------- GLACIAR
  {
    id: '4-1', zone: 'glaciar', name: 'Hielo eterno',
    map: { x: 860, y: 440 },
    startEmbers: 75,
    tutorial: [
      { t: 0.5, text: 'En el glaciar la escarcha sube el doble de rápido y caen menos brasas del cielo.' },
    ],
    waves: [
      ...stream(20, 155, 9.5, 3.8, { draugr: 3, draugrEscudo: 2, lobo: 1.5 }),
      ev(90, 'troll', 1),
      horn(165),
      ev(167, { draugr: 3, draugrEscudo: 2, lobo: 2, troll: 0.4 }, 18, R, 12),
    ],
  },
  {
    id: '4-2', zone: 'glaciar', name: 'La grieta azul',
    map: { x: 940, y: 545 },
    startEmbers: 75,
    waves: [
      ...stream(18, 160, 9, 3.4, { draugr: 3, draugrEscudo: 2, lobo: 2, bruja: 0.4, troll: 0.3 }),
      ev(80, 'bruja', 1),
      horn(170),
      ev(172, { draugr: 2, draugrEscudo: 2, lobo: 2, troll: 0.6, bruja: 0.4 }, 20, R, 13),
    ],
  },
  {
    id: '4-3', zone: 'glaciar', name: 'Ventisca',
    map: { x: 1010, y: 430 },
    startEmbers: 75,
    waves: [
      ...stream(16, 165, 8, 3, { draugr: 3, draugrEscudo: 2.5, lobo: 2, bruja: 0.4, troll: 0.5 }),
      ev(100, 'troll', 2, R, 4),
      horn(175),
      ev(177, { draugrEscudo: 3, lobo: 2, troll: 1, bruja: 0.5 }, 22, R, 14),
    ],
  },
  // ------------------------------------------------------------ JOTUNHEIM
  {
    id: '5-1', zone: 'jotunheim', name: 'El Gigante de hielo', boss: true,
    map: { x: 1140, y: 320 },
    startEmbers: 200,
    tutorial: [
      { t: 0.5, text: 'Jotunheim. El Gigante de hielo se acerca: congela carriles enteros y llama a los draugr.' },
      { t: 12, text: 'Al 50 % de vida entra en furia. ¡Mantén las hogueras encendidas!' },
    ],
    waves: [
      ...stream(10, 170, 12, 5, { draugr: 3, draugrEscudo: 1.5, lobo: 1 }),
      ev(25, 'gigante', 1, 2),
      horn(150),
      ev(152, { draugr: 2, draugrEscudo: 2, lobo: 1, troll: 0.4 }, 14, R, 14),
    ],
  },
];

export const ZONE_ORDER = ['aldea', 'bosque', 'fiordo', 'glaciar', 'jotunheim'];
