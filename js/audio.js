import { CONFIG } from './config.js';
import { playSfx, Music } from './synth.js';

// =====================================================================
//  AudioManager
//  Todo se genera por código (synth.js). Si quieres usar tus propios
//  archivos, ponlos en /assets/sfx o /assets/music y apúntalos en
//  CONFIG.audio.files: sustituyen al sonido generado.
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
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.settings.music;
        this.musicGain.connect(this.ctx.destination);
        this.synth = new Music(this.ctx, this.musicGain);
        this.loadAll();
      }
    } catch { this.ctx = null; }
    if (this.wantedMusic) this.playMusic(this.wantedMusic);
  }

  loadAll() {
    for (const [name, file] of Object.entries(CONFIG.audio.sfx)) this.loadOne(name, file);
  }

  async loadOne(name, file) {
    const own = CONFIG.audio.files.find((n) => n.replace(/\.\w+$/, '') === file);
    if (!own) return;
    try {
      const res = await fetch(`assets/sfx/${own}`);
      if (res.ok) this.buffers[name] = await this.ctx.decodeAudioData(await res.arrayBuffer());
    } catch { /* se queda el sonido generado */ }
  }

  play(name, { volume = 1, rate = 1 } = {}) {
    try {
      if (!this.ctx || this.settings.sfx <= 0) return;
      const now = performance.now();
      if (now - (this.lastPlay[name] || 0) < 45) return; // evita saturar
      this.lastPlay[name] = now;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this.buffers[name]) {
        const g = this.ctx.createGain();
        g.gain.value = volume;
        g.connect(this.sfxGain);
        playSfx(this.ctx, g, name);
        setTimeout(() => g.disconnect(), 3000);
        return;
      }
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
    this.musicName = name;
    const own = CONFIG.audio.files.find((n) => n.replace(/\.\w+$/, '') === CONFIG.audio.music[name]);
    if (own) {
      const el = new Audio(`assets/music/${own}`);
      el.loop = true;
      el.volume = this.settings.music;
      el.addEventListener('error', () => { if (this.music === el) { this.music = null; this.synth?.play(name); } });
      el.play().catch(() => {});
      this.music = el;
    } else this.synth?.play(name);
  }

  /** Al ocultar la pestaña se calla todo. */
  setHidden(hidden) {
    if (!this.ctx) return;
    if (hidden) { this.ctx.suspend(); this.music?.pause(); } else { this.ctx.resume(); this.music?.play().catch(() => {}); }
  }

  stopMusic() {
    this.synth?.stop();
    if (this.music) {
      try { this.music.pause(); this.music.src = ''; } catch { /* nada */ }
    }
    this.music = null;
    this.musicName = null;
  }

  setMusicVolume(v) {
    this.settings.music = v;
    if (this.music) this.music.volume = v;
    if (this.musicGain) this.musicGain.gain.value = v;
  }

  setSfxVolume(v) {
    this.settings.sfx = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }
}
