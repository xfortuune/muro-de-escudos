// =====================================================================
//  NIVELES DE LA CAMPAÑA
//  Cada nivel es un array de eventos de oleada:
//    { t: segundo, lane: 0-4 | 'random', type: 'skogstroll' | {skogstroll:3, lobo:1}, count, spread }
//    { t: segundo, horn: true }   -> aviso "¡Suena el cuerno de guerra!"
//  "type" puede ser un objeto de pesos para elegir el enemigo al azar.
//
//  power: densidad de enemigos (x1 = lo escrito) · tough: vida de los enemigos.
//  Los dos se ajustan con el jugador simulado: node tools/balance.mjs
//
//  Enemigos (folclore nórdico): skogstroll, trollEscudo, bergtroll, lobo,
//  nisse, huldra, fossegrim, mara, lindorm, nokk (agua) y los jefes reyTroll,
//  kraken (agua), dragon y gigante.  events: ventisca | aurora | avalancha.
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
    power: 1.2, tough: 1,
    map: { x: 110, y: 560 },
    tutorial: [
      { t: 0.5, text: 'Pasa el cursor (o el dedo) por encima de las brasas que caen del cielo para recogerlas.' },
      { t: 7, text: 'Elige una carta arriba y colócala en una casilla. ¡Las hogueras generan brasas!' },
      { t: 19, text: '¡Trolls del bosque por la derecha! Los arqueros los detendrán.' },
      { t: 45, text: '¡Truco! Pon el cursor sobre un defensor (o tócalo) y elige en qué quieres convertirlo. Cada opción tiene su habilidad.' },
    ],
    waves: [
      ...stream(20, 140, 15, 6, 'skogstroll'),
      ev(105, 'skogstroll', 2),
      horn(150),
      ev(152, 'skogstroll', 7, R, 8),
    ],
  },
  {
    id: '1-2', zone: 'aldea', name: 'Llega el frío', unlock: 'barril',
    power: 1.6, tough: 1,
    map: { x: 195, y: 465 },
    tutorial: [
      { t: 0.5, text: '¡Llega el frío! Sin una hoguera a 2 casillas (en su carril o los vecinos), los defensores se cubren de escarcha.' },
      { t: 9, text: 'Con más del 50 % de escarcha atacan la mitad de rápido; al 100 % se congelan. ¡Reparte bien las hogueras!' },
      { t: 30, text: 'Los trolls con escudo de corteza aguantan mucho más. Concentra tus flechas.' },
    ],
    waves: [
      ...stream(20, 145, 13, 5.5, { skogstroll: 3, trollEscudo: 1 }),
      ev(30, 'trollEscudo', 1),
      horn(155),
      ev(157, { skogstroll: 2, trollEscudo: 1 }, 10, R, 10),
    ],
  },
  {
    id: '1-3', zone: 'aldea', name: 'Los nisse del establo', unlock: 'piedra',
    power: 1.6, tough: 1,
    map: { x: 275, y: 560 },
    tutorial: [
      { t: 35, text: '¡Nisse! Estos duendes saltan por encima del primer defensor que encuentran. Pon una segunda línea detrás.' },
    ],
    events: [{ t: 80, kind: 'aurora' }],
    waves: [
      ...stream(18, 150, 11, 4.5, { skogstroll: 3, trollEscudo: 1, nisse: 1 }),
      ev(40, 'nisse', 2, R, 3),
      ev(95, 'skogstroll', 4, R, 4),
      horn(160),
      ev(162, { skogstroll: 2, trollEscudo: 1.5, nisse: 1.5 }, 13, R, 12),
    ],
  },
  // --------------------------------------------------------------- BOSQUE
  {
    id: '2-1', zone: 'bosque', name: 'Aullidos', unlock: 'lanzador',
    power: 2.1, tough: 1.1,
    map: { x: 365, y: 455 },
    tutorial: [
      { t: 0.5, text: 'La niebla del bosque oculta a los enemigos. ¡Los lobos de Fenrir corren el doble!' },
    ],
    events: [{ t: 95, kind: 'avalancha' }],
    waves: [
      ...stream(18, 150, 11, 4.5, { skogstroll: 3, trollEscudo: 1, lobo: 1.5, nisse: 0.6 }),
      ev(40, 'lobo', 1),
      ev(110, 'lobo', 3, R, 3),
      horn(160),
      ev(162, { skogstroll: 2, trollEscudo: 1, lobo: 2, nisse: 1 }, 14, R, 12),
    ],
  },
  {
    id: '2-2', zone: 'bosque', name: 'El canto de la huldra', unlock: 'volva',
    power: 2.3, tough: 1.1,
    map: { x: 445, y: 560 },
    tutorial: [
      { t: 45, text: 'La huldra se queda a media distancia y hechiza a tus defensores, que se duermen unos segundos. ¡Acaba con ella!' },
    ],
    events: [{ t: 85, kind: 'aurora' }],
    waves: [
      ...stream(18, 150, 10, 4.2, { skogstroll: 3, trollEscudo: 1, lobo: 1, nisse: 0.8 }),
      ev(50, 'huldra', 1),
      ev(115, 'huldra', 1),
      horn(160),
      ev(162, { skogstroll: 3, trollEscudo: 2, lobo: 2, huldra: 0.6, nisse: 1 }, 15, R, 12),
    ],
  },
  {
    id: '2-3', zone: 'bosque', name: 'Corazón del bosque', boss: true, unlock: 'drakkar',
    power: 2.1, tough: 1.1,
    map: { x: 525, y: 445 },
    tutorial: [
      { t: 60, text: '¡Un troll de montaña! Es lento pero golpea muy fuerte. Los barriles de hidromiel son tus amigos.' },
    ],
    events: [{ t: 90, kind: 'avalancha' }],
    waves: [
      ...stream(18, 155, 10, 4, { skogstroll: 3, trollEscudo: 1.5, lobo: 1.5, huldra: 0.3, nisse: 0.8 }),
      ev(65, 'bergtroll', 1),
      ev(130, 'bergtroll', 1),
      ev(140, 'reyTroll', 1, 2),
      horn(165),
      ev(167, { skogstroll: 3, trollEscudo: 2, lobo: 2, bergtroll: 0.5, nisse: 1 }, 16, R, 12),
    ],
  },
  // --------------------------------------------------------------- FIORDO
  {
    id: '3-1', zone: 'fiordo', name: 'Aguas negras', unlock: 'reno',
    power: 3, tough: 1.25,
    map: { x: 615, y: 545 },
    tutorial: [
      { t: 0.5, text: 'Los carriles 2 y 4 son de agua: coloca primero un Drakkar y después un defensor encima.' },
      { t: 30, text: 'El Nøkk, espíritu del agua, solo aparece por los carriles de agua.' },
    ],
    events: [{ t: 90, kind: 'aurora' }],
    waves: [
      ...stream(18, 150, 10, 4.2, { skogstroll: 3, trollEscudo: 1, lobo: 1, nokk: 2, nisse: 0.6 }),
      ev(32, 'nokk', 1),
      horn(160),
      ev(162, { skogstroll: 2, trollEscudo: 2, nokk: 2, lobo: 1, nisse: 1 }, 16, R, 12),
    ],
  },
  {
    id: '3-2', zone: 'fiordo', name: 'El violín de la cascada', unlock: 'valkiria',
    power: 2.3, tough: 1.2,
    map: { x: 695, y: 440 },
    tutorial: [
      { t: 40, text: 'El fossegrim toca el violín: los enemigos que le rodean avanzan y muerden un 40 % más rápido. ¡Hazlo callar!' },
    ],
    events: [{ t: 95, kind: 'ventisca' }],
    waves: [
      ...stream(16, 155, 9, 3.8, { skogstroll: 3, trollEscudo: 1.5, lobo: 1, nokk: 2, huldra: 0.3, fossegrim: 0.4 }),
      ev(45, 'fossegrim', 1),
      ev(70, 'bergtroll', 1),
      ev(120, 'nokk', 3, R, 4),
      horn(165),
      ev(167, { skogstroll: 2, trollEscudo: 2, nokk: 2, bergtroll: 0.5, fossegrim: 0.6, lobo: 1 }, 18, R, 12),
    ],
  },
  {
    id: '3-3', zone: 'fiordo', name: 'El kraken del puerto', boss: true, unlock: 'skald',
    power: 1.9, tough: 1.2,
    map: { x: 770, y: 545 },
    tutorial: [
      { t: 40, text: '¡Un lindorm! Avanza bajo tierra, donde las flechas no le alcanzan, y sale al topar con un defensor. Los muros y el reno le esperan.' },
    ],
    events: [{ t: 70, kind: 'aurora' }, { t: 120, kind: 'avalancha' }],
    waves: [
      ...stream(16, 160, 8.5, 3.4, { skogstroll: 3, trollEscudo: 2, lobo: 1.5, nokk: 2, huldra: 0.4, nisse: 1, lindorm: 0.4 }),
      ev(45, 'lindorm', 1),
      ev(115, 'lindorm', 1),
      ev(140, 'kraken', 1, 1),
      horn(170),
      ev(172, { trollEscudo: 2, nokk: 2, bergtroll: 0.7, lobo: 1.5, lindorm: 0.6, fossegrim: 0.4 }, 20, R, 14),
    ],
  },
  // -------------------------------------------------------------- GLACIAR
  {
    id: '4-1', zone: 'glaciar', name: 'Noche de mara', unlock: 'trampa',
    power: 2.8, tough: 1.3,
    map: { x: 860, y: 440 },
    startEmbers: 75,
    tutorial: [
      { t: 0.5, text: 'En el glaciar la escarcha sube el doble de rápido y caen menos brasas del cielo.' },
      { t: 35, text: 'La mara vuela por encima de muros y defensores. Solo los proyectiles (y los cuervos) pueden pararla.' },
    ],
    events: [{ t: 80, kind: 'ventisca' }],
    waves: [
      ...stream(20, 155, 9.5, 3.8, { skogstroll: 3, trollEscudo: 2, lobo: 1.5, mara: 0.8 }),
      ev(38, 'mara', 1),
      ev(90, 'bergtroll', 1),
      horn(165),
      ev(167, { skogstroll: 3, trollEscudo: 2, lobo: 2, bergtroll: 0.4, mara: 1 }, 18, R, 12),
    ],
  },
  {
    id: '4-2', zone: 'glaciar', name: 'La grieta azul', unlock: 'catapulta',
    power: 2.35, tough: 1.25,
    map: { x: 940, y: 545 },
    startEmbers: 75,
    events: [{ t: 70, kind: 'avalancha' }, { t: 125, kind: 'aurora' }],
    waves: [
      ...stream(18, 160, 9, 3.4, { skogstroll: 3, trollEscudo: 2, lobo: 2, huldra: 0.4, bergtroll: 0.3, lindorm: 0.4, nisse: 1 }),
      ev(80, 'huldra', 1),
      ev(100, 'lindorm', 2, R, 6),
      horn(170),
      ev(172, { skogstroll: 2, trollEscudo: 2, lobo: 2, bergtroll: 0.6, huldra: 0.4, mara: 1, lindorm: 0.5 }, 20, R, 13),
    ],
  },
  {
    id: '4-3', zone: 'glaciar', name: 'Ventisca', boss: true,
    power: 1.65, tough: 1.25,
    map: { x: 1010, y: 430 },
    startEmbers: 75,
    events: [{ t: 60, kind: 'ventisca' }, { t: 120, kind: 'aurora' }],
    waves: [
      ...stream(16, 165, 8, 3, { skogstroll: 3, trollEscudo: 2.5, lobo: 2, huldra: 0.4, bergtroll: 0.5, mara: 0.8, fossegrim: 0.4, nisse: 1 }),
      ev(100, 'bergtroll', 2, R, 4),
      ev(110, 'fossegrim', 1),
      ev(145, 'dragon', 1, 2),
      horn(175),
      ev(177, { trollEscudo: 3, lobo: 2, bergtroll: 1, huldra: 0.5, mara: 1, lindorm: 0.6, fossegrim: 0.5 }, 22, R, 14),
    ],
  },
  // ------------------------------------------------------------ JOTUNHEIM
  {
    id: '5-1', zone: 'jotunheim', name: 'El Gigante de hielo', boss: true,
    power: 2.4, tough: 1.25,
    map: { x: 1150, y: 400 },
    startEmbers: 200,
    tutorial: [
      { t: 0.5, text: 'Jotunheim. El Gigante de hielo se acerca: congela carriles enteros y llama a los trolls.' },
      { t: 12, text: 'Al 50 % de vida entra en furia. ¡Mantén las hogueras encendidas!' },
    ],
    events: [{ t: 60, kind: 'aurora' }, { t: 110, kind: 'avalancha' }, { t: 160, kind: 'ventisca' }],
    waves: [
      ...stream(10, 170, 12, 5, { skogstroll: 3, trollEscudo: 1.5, lobo: 1, nisse: 1, mara: 0.5 }),
      ev(25, 'gigante', 1, 2),
      horn(150),
      ev(152, { skogstroll: 2, trollEscudo: 2, lobo: 1, bergtroll: 0.4, lindorm: 0.4, fossegrim: 0.4 }, 14, R, 14),
    ],
  },
];

/** Modo infinito (no forma parte de la campaña). */
export const ENDLESS = {
  id: '∞', zone: 'bosque', name: 'Noche sin fin', endless: true, startEmbers: 100, waves: [],
};

export const ZONE_ORDER = ['aldea', 'bosque', 'fiordo', 'glaciar', 'jotunheim'];
