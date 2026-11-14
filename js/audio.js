import { CONFIG } from './config.js';

// =====================================================================
//  AudioManager
//  Efectos desde /assets/sfx/ (Web Audio) y música desde /assets/music/
//  (<audio> en bucle). Si un archivo falta, simplemente no suena.
// =====================================================================
export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.sfxGain = null;
    this.buffers = {};
    this.lastPlay = {};
    this.unlocked = false;
    this.music = null;
    this.musicName = null;
    this.wantedMusic = null;
  }

  /** Los navegadores exigen un gesto del usuario antes de reproducir audio. */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.settings.sfx;
        this.sfxGain.connect(this.ctx.destination);
        this.loadAll();
      }
    } catch { this.ctx = null; }
    if (this.wantedMusic) this.playMusic(this.wantedMusic);
  }

  loadAll() {
    for (const [name, file] of Object.entries(CONFIG.audio.sfx)) this.loadOne(name, file);
  }

  async loadOne(name, file) {
    for (const ext of CONFIG.audio.extensions) {
      try {
        const res = await fetch(`assets/sfx/${file}.${ext}`);
        if (!res.ok) continue;
        const data = await res.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(data);
        return;
      } catch { /* probar la siguiente extensión */ }
    }
  }

  play(name, { volume = 1, rate = 1 } = {}) {
    try {
      if (!this.ctx || !this.buffers[name]) return;
      const now = performance.now();
      if (now - (this.lastPlay[name] || 0) < 45) return; // evita saturar
      this.lastPlay[name] = now;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers[name];
      src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
      const g = this.ctx.createGain();
      g.gain.value = volume;
      src.connect(g).connect(this.sfxGain);
      src.start();
    } catch { /* nunca romper el juego por el audio */ }
  }

  playMusic(name) {
    this.wantedMusic = name;
    if (!this.unlocked || this.musicName === name) return;
    this.stopMusic();
    const file = CONFIG.audio.music[name];
    if (!file) return;
    try {
      const el = new Audio();
      el.loop = true;
      el.volume = this.settings.music;
      const exts = [...CONFIG.audio.extensions];
      const tryNext = () => {
        const ext = exts.shift();
        if (!ext) return; // no hay música: silencio
        el.src = `assets/music/${file}.${ext}`;
        el.play().catch(() => {});
      };
      el.addEventListener('error', tryNext);
      tryNext();
      this.music = el;
      this.musicName = name;
    } catch { this.music = null; }
  }

  stopMusic() {
    if (this.music) {
      try { this.music.pause(); this.music.src = ''; } catch { /* nada */ }
    }
    this.music = null;
    this.musicName = null;
  }

  setMusicVolume(v) {
    this.settings.music = v;
    if (this.music) this.music.volume = v;
  }

  setSfxVolume(v) {
    this.settings.sfx = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }
}
