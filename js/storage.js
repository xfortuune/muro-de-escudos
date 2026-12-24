import { CONFIG } from './config.js';
import { LEVELS } from './levels.js';

const KEY = 'muro-de-escudos:save:v1';

// =====================================================================
//  Guardado del progreso en localStorage (siempre con try/catch)
// =====================================================================
export class SaveManager {
  constructor() {
    this.data = SaveManager.defaults();
    this.load();
  }

  static defaults() {
    return {
      completed: [],
      unlocked: [...CONFIG.startingUnlocks],
      lastSelection: [],
      stars: {},      // id del nivel -> 1 a 3
      talents: {},    // forja de runas: clave -> nivel comprado
      seen: [],       // enemigos vistos (enciclopedia)
      record: 0,      // mejor oleada del modo infinito
      settings: { music: 0.5, sfx: 0.8, damageNumbers: true, shake: true },
    };
  }

  get settings() { return this.data.settings; }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      const def = SaveManager.defaults();
      this.data = {
        ...def,
        ...d,
        settings: { ...def.settings, ...(d.settings || {}) },
      };
      this.data.unlocked = this.data.unlocked.filter((t) => CONFIG.defenders[t]);
      // Partidas antiguas: unidades y estrellas de los niveles ya superados
      for (const l of LEVELS) {
        if (!this.data.completed.includes(l.id)) continue;
        if (l.unlock && !this.data.unlocked.includes(l.unlock)) this.data.unlocked.push(l.unlock);
        this.data.stars[l.id] = this.data.stars[l.id] || 1;
      }
    } catch {
      this.data = SaveManager.defaults();
    }
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* modo privado, etc. */ }
  }

  isCompleted(id) { return this.data.completed.includes(id); }

  isAvailable(id) {
    const i = LEVELS.findIndex((l) => l.id === id);
    return i === 0 || (i > 0 && this.isCompleted(LEVELS[i - 1].id));
  }

  /** Guarda la victoria. Devuelve si es la primera vez y cuántas estrellas nuevas se ganan. */
  complete(id, stars = 1) {
    const first = !this.isCompleted(id);
    if (first) this.data.completed.push(id);
    const before = this.data.stars[id] || 0;
    this.data.stars[id] = Math.max(before, stars);
    this.persist();
    return { first, gained: Math.max(0, stars - before) };
  }

  // ----------------------------------------------------- estrellas y forja
  get totalStars() { return Object.values(this.data.stars).reduce((a, b) => a + b, 0); }

  get spentStars() {
    let n = 0;
    for (const [k, lvl] of Object.entries(this.data.talents)) {
      for (let i = 0; i < lvl; i++) n += CONFIG.talents[k]?.cost[i] || 0;
    }
    return n;
  }

  get freeStars() { return this.totalStars - this.spentStars; }

  talent(key) { return this.data.talents[key] || 0; }

  buyTalent(key) {
    const cost = CONFIG.talents[key].cost[this.talent(key)];
    if (!cost || cost > this.freeStars) return false;
    this.data.talents[key] = this.talent(key) + 1;
    this.persist();
    return true;
  }

  resetTalents() { this.data.talents = {}; this.persist(); }

  /** Multiplicadores que dan las mejoras permanentes. */
  perks() {
    const n = (k) => this.talent(k) * CONFIG.talents[k].per;
    return {
      embers: n('brasas'), damage: 1 + n('filo'), hp: 1 + n('roble'),
      cooldown: 1 - n('manos'), cold: 1 - n('pieles'), gods: 1 - n('favor'),
    };
  }

  markSeen(type) {
    if (this.data.seen.includes(type)) return;
    this.data.seen.push(type);
    this.persist();
  }

  /** Devuelve true si es un récord nuevo del modo infinito. */
  setRecord(wave) {
    if (wave <= this.data.record) return false;
    this.data.record = wave;
    this.persist();
    return true;
  }

  isUnlocked(type) { return this.data.unlocked.includes(type); }

  /** Devuelve true si la unidad es nueva. */
  unlock(type) {
    if (!type || this.isUnlocked(type)) return false;
    this.data.unlocked.push(type);
    this.persist();
    return true;
  }

  setSelection(list) {
    this.data.lastSelection = [...list];
    this.persist();
  }

  /** Borra el progreso pero conserva las opciones de sonido. */
  reset() {
    const settings = this.data.settings;
    this.data = SaveManager.defaults();
    this.data.settings = settings;
    this.persist();
  }
}
