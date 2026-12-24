// =====================================================================
//  Jugador simulado para equilibrar el juego (no forma parte de la web).
//    node tools/balance.mjs [partidas] [niveles separados por comas] [estrellas]
//  Juega con brasas normales, decide cada 0,7 s, recoge las brasas tarde
//  y pierde algunas. No conoce las oleadas.
// =====================================================================
const { Game } = await import('../js/game.js');
const { CONFIG } = await import('../js/config.js');
const { LEVELS, ENDLESS } = await import('../js/levels.js');

const RUNS = +(process.argv[2] || 10);
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const TALENTS = process.argv[4] === 'estrellas';
// Para probar intensidades: POWER y TOUGH sustituyen a los del nivel
if (process.env.POWER) for (const l of LEVELS) l.power = +process.env.POWER;
if (process.env.TOUGH) for (const l of LEVELS) l.tough = +process.env.TOUGH;
const rnd = (n) => Math.floor(Math.random() * n);

function makeGame() {
  const ui = { innerHTML: '', classList: { add() {}, remove() {} }, querySelector: () => null, querySelectorAll: () => [] };
  const g = new Game({ getContext: () => ({}) }, ui);
  g.ui.show = () => ({});
  g.headless = true;
  g.save.persist = () => {};
  g.save.settings.damageNumbers = false;
  g.particles.add = () => {};
  return g;
}

const DPS = { arquero: 13, lanzador: 27, volva: 18, valkiria: 14, catapulta: 19 };

function deck(unlocked, water, index) {
  const want = ['hoguera', 'arquero', ...(water ? ['drakkar'] : []), 'muro', 'lanzador',
    ...(index >= 9 ? ['valkiria'] : []), 'volva', 'catapulta', 'barril', 'piedra', 'reno', 'trampa', 'skald', 'valkiria', 'drakkar'];
  const out = [];
  for (const t of want) if (unlocked.includes(t) && !out.includes(t) && out.length < 6 && (t !== 'drakkar' || water)) out.push(t);
  return out;
}

function play(g, level, index) {
  const unlocked = ['hoguera', 'arquero', ...LEVELS.slice(0, index).map((l) => l.unlock).filter(Boolean)];
  g.save.data.completed = LEVELS.slice(0, index).map((l) => l.id);
  g.save.data.talents = TALENTS ? { brasas: Math.min(3, Math.floor(index / 2)), filo: Math.min(3, Math.floor(index / 3)), roble: Math.min(3, Math.floor(index / 4)) } : {};
  const water = !!CONFIG.zones[level.zone].waterLanes?.length;
  g.startLevel(level, deck(unlocked, water, index));
  const seen = new Map();
  let think = 0, spent = 0;
  const has = (t) => g.cards.some((c) => c.type === t);
  const ready = (t) => { const c = g.cards.find((o) => o.type === t); return c && c.cooldown <= 0 && g.emberCount >= CONFIG.defenders[t].cost; };
  const at = (r, c) => g.grid.cells[r][c];
  const put = (t, r, c) => {
    if (!ready(t) || !g.grid.canPlace(t, r, c)) return false;
    g.selected = g.cards.findIndex((o) => o.type === t);
    g.tryPlace(r, c); spent++;
    return true;
  };
  const unitCell = (t, r, cols) => {
    for (const c of cols) {
      if (at(r, c).unit) continue;
      if (g.grid.isWater(r) && !at(r, c).platform) return ready('drakkar') && put('drakkar', r, c);
      return put(t, r, c);
    }
    return false;
  };
  const power = (r) => g.defenders.reduce((s, d) => s + (d.r === r && !d.dead ? (DPS[d.type] || 0) * (d.variant ? 1.7 : 1) : 0), 0);
  const threat = (r) => g.enemies.reduce((s, e) => s + (e.lane === r && !e.dead && e.x < 1290 ? e.hp * (1 + (1290 - e.x) / 900) : 0), 0);
  const front = (r) => g.enemies.reduce((m, e) => (e.lane === r && !e.dead ? Math.min(m, e.x) : m), 9999);

  function decide() {
    const lanes = [...Array(5).keys()];
    const fires = g.defenders.filter((d) => d.type === 'hoguera' && !d.dead);
    // Dioses
    for (const god of g.gods) {
      if (god.cooldown > 0) continue;
      const r = lanes.reduce((a, b) => (threat(b) > threat(a) ? b : a));
      if (god.key === 'thor' && threat(r) > 350) g.useGod('thor', r, 0);
      else if (god.key === 'loki' && threat(r) > 400 && front(r) < 1050) g.useGod('loki', r, Math.max(0, Math.min(8, Math.round((front(r) - 230) / 100))));
      else if (god.key === 'freyja' && g.defenders.filter((d) => d.frozen || d.hp < d.maxHp * 0.4).length >= 3) g.useGod('freyja');
    }
    // Urgencias: enemigo cerca y poca defensa
    const order = lanes.map((r) => ({ r, need: threat(r) / 14 - power(r) * 1.2, f: front(r) })).sort((a, b) => b.need - a.need);
    for (const o of order) {
      if (o.f > 640 || o.need < 4) continue;
      const c = Math.max(0, Math.min(8, Math.floor((o.f - 230) / 100)));
      if (ready('barril') && threat(o.r) > 220 && unitCell('barril', o.r, [c, c + 1 > 8 ? c : c + 1])) return;
      if (ready('muro') && unitCell('muro', o.r, [c, c - 1].filter((n) => n >= 0))) return;
      if (ready('reno') && unitCell('reno', o.r, [c, c - 1].filter((n) => n >= 0))) return;
    }
    // Economía: dos hogueras, y luego más según avance la partida
    const goal = Math.min(water ? 6 : 8, 2 + Math.floor(g.levelTime / 13));
    const danger = order[0].need > 0 && order[0].f < 1000;
    if (fires.length < goal && !(danger && power(order[0].r) === 0)) {
      if (!ready('hoguera')) { if (fires.length < 3) return; } else {
        const land = lanes.filter((r) => !g.grid.isWater(r));
        for (const c of [0, 3]) for (const r of land.sort(() => Math.random() - 0.5)) if (!at(r, c).unit && put('hoguera', r, c)) return;
      }
    }
    // Atacantes donde más falta hacen
    const shooters = ['lanzador', 'catapulta', 'volva', 'valkiria', 'arquero'].filter(has);
    const empty = order.find((o) => power(o.r) === 0 && o.f < 1290) || (g.levelTime > 45 && order.find((o) => power(o.r) === 0));
    const target = empty || order[0];
    if (empty || target.need > -10 || g.emberCount > 250) {
      for (const t of empty ? ['arquero', ...shooters] : shooters.sort(() => Math.random() - 0.5)) {
        if (ready(t) && unitCell(t, target.r, [1, 2, 4, 5])) return;
      }
      if (empty) return; // ahorra para el carril vacío
    }
    // Con dinero de sobra: mejoras al azar y muros delante
    if (g.emberCount > 220) {
      const d = g.defenders.filter((o) => o.canUpgrade && o.cfg.kind !== 'platform').sort(() => Math.random() - 0.5)[0];
      if (d) {
        const keys = Object.keys(d.cfg.variants), k = keys[rnd(keys.length)];
        if (g.emberCount >= d.cfg.variants[k].cost + 50) { g.chooseVariant(d, k); return; }
      }
      const r = rnd(5);
      if (ready('muro')) { if (unitCell('muro', r, [6])) return; }
      if (ready('piedra')) unitCell('piedra', 1 + rnd(3), [3, 4]);
    }
  }

  let limit = 0;
  while (g.state === 'playing' && limit++ < 20 * (level.endless ? 1200 : 700)) {
    g.updatePlaying(0.05);
    for (const e of g.embers) {
      if (e.state !== 'landed') continue;
      if (!seen.has(e)) seen.set(e, Math.random() < 0.07 ? 99 : 0.4 + Math.random() * 1.4);
      const left = seen.get(e) - 0.05; seen.set(e, left);
      if (left <= 0) e.collect(g);
    }
    think -= 0.05;
    if (think <= 0) { think = 0.5 + Math.random() * 0.5; decide(); }
  }
  if (g.state === 'playing' && process.env.DEBUG) console.log('BLOQUEO', level.id, g.waves.queue.length, g.enemies.map((e) => [e.type, e.state, Math.round(e.x), e.lane, Math.round(e.hp), e.underground]), g.defenders.filter((d) => d.r === g.enemies[0]?.lane).map((d) => [d.type, d.c]));
  return { win: g.state === 'victory', t: g.levelTime, ravens: g.ravens.filter((r) => !r.used).length, wave: g.waves.wave || 0 };
}

const g = makeGame();
const list = ONLY.includes('inf') ? [ENDLESS] : LEVELS.filter((l) => !ONLY.length || ONLY.includes(l.id));
for (const level of list) {
  const index = level.endless ? 11 : LEVELS.indexOf(level);
  const res = Array.from({ length: RUNS }, () => play(g, level, index));
  const wins = res.filter((r) => r.win);
  const avg = (a, f) => (a.length ? a.reduce((s, r) => s + f(r), 0) / a.length : 0);
  console.log(level.endless
    ? `infinito  oleada media ${avg(res, (r) => r.wave).toFixed(1)}  (de ${Math.min(...res.map((r) => r.wave))} a ${Math.max(...res.map((r) => r.wave))})`
    : `${level.id}  gana ${String(Math.round((wins.length / RUNS) * 100)).padStart(3)} %   cuervos ${avg(wins, (r) => r.ravens).toFixed(1)}   dura ${Math.round(avg(wins, (r) => r.t))} s   pierde a los ${Math.round(avg(res.filter((r) => !r.win), (r) => r.t))} s`);
}
