import { CONFIG } from './config.js';

// =====================================================================
//  WaveManager: lee los datos del nivel y genera enemigos en su momento
// =====================================================================
export class WaveManager {
  constructor(level, game) {
    this.game = game;
    this.time = 0;
    this.queue = [];
    this.horns = [];

    for (const ev of level.waves) {
      if (ev.horn) { this.horns.push({ t: ev.t, done: false }); continue; }
      // power: densidad de enemigos del nivel (los jefes no se duplican)
      const boss = typeof ev.type === 'string' && CONFIG.enemies[ev.type].boss;
      const n = boss ? 1 : Math.max(1, Math.floor((ev.count || 1) * (level.power || 1) + Math.random()));
      const spread = ev.spread ?? (n > 1 ? n * 0.9 : 0);
      for (let i = 0; i < n; i++) {
        const offset = n > 1 ? (spread * i) / (n - 1) + Math.random() * 0.4 : 0;
        this.queue.push({ t: ev.t + offset, type: ev.type, lane: ev.lane ?? 'random' });
      }
    }
    this.queue.sort((a, b) => a.t - b.t);
    this.total = this.queue.length;
    this.duration = this.queue.length ? this.queue[this.queue.length - 1].t : 1;
  }

  update(dt) {
    this.time += dt;
    for (const h of this.horns) {
      if (!h.done && this.time >= h.t) { h.done = true; this.game.hornCall(); }
    }
    while (this.queue.length && this.queue[0].t <= this.time) {
      const s = this.queue.shift();
      const type = WaveManager.resolveType(s.type);
      const lane = this.game.resolveLane(s.lane, type);
      this.game.spawnEnemy(type, lane);
    }
  }

  /** "skogstroll" o un objeto de pesos {skogstroll: 3, lobo: 1}. */
  static resolveType(t) {
    if (typeof t === 'string') return t;
    const entries = Object.entries(t);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [type, w] of entries) { r -= w; if (r <= 0) return type; }
    return entries[0][0];
  }

  /** Lista de tipos que pueden aparecer en el nivel (para la pantalla previa). */
  static typesIn(level) {
    const set = new Set();
    for (const ev of level.waves) {
      if (ev.horn) continue;
      if (typeof ev.type === 'string') set.add(ev.type);
      else Object.keys(ev.type).forEach((k) => set.add(k));
    }
    return [...set];
  }

  get finished() { return this.queue.length === 0; }
  get progress() { return Math.min(1, this.time / this.duration); }
  get hornMarks() { return this.horns.map((h) => Math.min(1, h.t / this.duration)); }
}

// =====================================================================
//  EndlessWaves: oleadas sin fin, cada vez con más presupuesto
// =====================================================================
const POOL = [
  { type: 'skogstroll', cost: 1, from: 1 }, { type: 'nisse', cost: 1.2, from: 2 }, { type: 'lobo', cost: 1.2, from: 2 },
  { type: 'trollEscudo', cost: 2.2, from: 3 }, { type: 'huldra', cost: 3, from: 5 }, { type: 'bergtroll', cost: 5, from: 6 },
  { type: 'mara', cost: 2, from: 7 }, { type: 'fossegrim', cost: 3, from: 8 }, { type: 'lindorm', cost: 4, from: 9 },
];
const BOSSES = ['reyTroll', 'dragon', 'gigante'];

export class EndlessWaves {
  constructor(game) {
    this.game = game;
    this.wave = 0;
    this.timer = 16;      // hasta la siguiente oleada
    this.gap = 16;
    this.queue = [];
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    this.timer -= dt;
    if (this.timer <= 0) this.next();
    while (this.queue.length && this.queue[0].t <= this.time) {
      const s = this.queue.shift();
      this.game.spawnEnemy(s.type, this.game.resolveLane('random', s.type));
    }
  }

  next() {
    const n = ++this.wave;
    this.gap = this.timer = 25;
    this.game.enemyScale = 1 + (n - 1) * 0.09;
    const big = n % 5 === 0;
    let budget = (2 + n * 1.9) * (big ? 1.6 : 1);
    const pool = POOL.filter((p) => p.from <= n);
    const span = big ? 14 : 18;
    while (budget > 0) {
      const p = pool[Math.floor(Math.random() * pool.length)];
      budget -= p.cost;
      this.queue.push({ t: this.time + Math.random() * span, type: p.type });
    }
    if (n % 10 === 0) this.queue.push({ t: this.time + 4, type: BOSSES[(n / 10 - 1) % BOSSES.length] });
    this.queue.sort((a, b) => a.t - b.t);
    if (big) this.game.hornCall(); else this.game.banner(`Oleada ${n}`, 1.6, false);
    if (n % 4 === 3) this.game.eventQueue.push({ t: this.game.levelTime + 6, kind: ['aurora', 'ventisca', 'avalancha'][Math.floor(Math.random() * 3)] });
  }

  get finished() { return false; }
  get progress() { return 1 - Math.max(0, this.timer) / this.gap; }
  get hornMarks() { return []; }
}
