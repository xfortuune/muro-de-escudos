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
      const n = ev.count || 1;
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
