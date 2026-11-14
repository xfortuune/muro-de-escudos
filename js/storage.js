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

  complete(id) {
    if (!this.isCompleted(id)) this.data.completed.push(id);
    this.persist();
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
    Object.assign(settings, {});
    this.data.settings = settings;
    this.persist();
  }
}
