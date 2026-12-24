// =====================================================================
//  Sonido generado por código (Web Audio): no hacen falta archivos.
//    playSfx(ctx, out, nombre)  -> efectos
//    Music                      -> música en bucle (lira, bordón y tambor)
// =====================================================================

let noiseBuffer = null;
function noiseBuf(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

/** Nota con caída: de freq a "to", con ataque corto. */
function tone(ctx, out, t, freq, dur, { type = 'sine', to = null, gain = 0.3, attack = 0.005, vib = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  if (vib) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = 5.5; lg.gain.value = vib;
    l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}

/** Ruido filtrado: viento, golpes, chispas... */
function noise(ctx, out, t, dur, { type = 'bandpass', freq = 1000, to = null, q = 1, gain = 0.3, attack = 0.004 } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf(ctx); s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

const SFX = {
  arrow: (c, o, t) => { noise(c, o, t, 0.14, { freq: 2600, to: 900, q: 2, gain: 0.22 }); tone(c, o, t, 210, 0.09, { type: 'triangle', to: 130, gain: 0.16 }); },
  axe: (c, o, t) => { for (let i = 0; i < 2; i++) noise(c, o, t + i * 0.07, 0.09, { freq: 900, to: 1700, q: 3, gain: 0.16 }); },
  frost: (c, o, t) => { for (let i = 0; i < 4; i++) tone(c, o, t + i * 0.03, 1500 + i * 420, 0.2, { gain: 0.05 }); noise(c, o, t, 0.2, { freq: 5200, q: 2, gain: 0.05 }); },
  spear: (c, o, t) => { tone(c, o, t, 700, 0.22, { type: 'triangle', to: 1400, gain: 0.09 }); noise(c, o, t, 0.16, { freq: 3400, to: 1500, q: 2, gain: 0.12 }); },
  zap: (c, o, t) => { noise(c, o, t, 0.16, { type: 'highpass', freq: 2200, gain: 0.2 }); tone(c, o, t, 1300, 0.13, { type: 'sawtooth', to: 160, gain: 0.08 }); },
  thunder: (c, o, t) => { noise(c, o, t, 0.12, { type: 'highpass', freq: 1500, gain: 0.5 }); noise(c, o, t + 0.04, 1.6, { type: 'lowpass', freq: 700, to: 60, gain: 0.9 }); tone(c, o, t, 90, 1.1, { to: 30, gain: 0.6 }); },
  hit: (c, o, t) => { noise(c, o, t, 0.06, { freq: 700, q: 1, gain: 0.18 }); tone(c, o, t, 170, 0.07, { to: 90, gain: 0.16 }); },
  lob: (c, o, t) => { tone(c, o, t, 130, 0.2, { type: 'triangle', to: 260, gain: 0.25 }); noise(c, o, t + 0.05, 0.3, { freq: 500, to: 1100, q: 2, gain: 0.12 }); },
  rock: (c, o, t) => { noise(c, o, t, 0.28, { type: 'lowpass', freq: 900, to: 140, gain: 0.55 }); tone(c, o, t, 110, 0.22, { to: 45, gain: 0.45 }); },
  explosion: (c, o, t) => { noise(c, o, t, 0.9, { type: 'lowpass', freq: 2600, to: 90, gain: 0.9 }); tone(c, o, t, 130, 0.6, { to: 28, gain: 0.8 }); },
  rumble: (c, o, t) => { noise(c, o, t, 1.8, { type: 'lowpass', freq: 220, to: 90, gain: 0.8, attack: 0.3 }); },
  horn: (c, o, t) => { for (const [f, d] of [[146.8, 0], [220, 0.7]]) for (const k of [1, 1.004, 2]) tone(c, o, t + d, f * k, 1.5, { type: 'sawtooth', gain: k === 2 ? 0.04 : 0.1, attack: 0.12, vib: 2 }); },
  enemyDeath: (c, o, t) => { tone(c, o, t, 260, 0.32, { type: 'square', to: 60, gain: 0.07 }); noise(c, o, t + 0.08, 0.25, { type: 'lowpass', freq: 1200, to: 200, gain: 0.25 }); },
  ember: (c, o, t) => { tone(c, o, t, 880, 0.12, { gain: 0.11 }); tone(c, o, t + 0.06, 1318, 0.2, { gain: 0.11 }); },
  place: (c, o, t) => { tone(c, o, t, 190, 0.12, { type: 'triangle', to: 95, gain: 0.35 }); noise(c, o, t, 0.08, { freq: 500, gain: 0.2 }); },
  shieldBreak: (c, o, t) => { for (let i = 0; i < 5; i++) noise(c, o, t + i * 0.035, 0.09, { freq: 1300 - i * 170, q: 4, gain: 0.3 }); },
  raven: (c, o, t) => { for (const d of [0, 0.2]) { tone(c, o, t + d, 760, 0.16, { type: 'sawtooth', to: 430, gain: 0.11 }); noise(c, o, t + d, 0.15, { freq: 1500, q: 3, gain: 0.16 }); } },
  charge: (c, o, t) => { for (let i = 0; i < 6; i++) tone(c, o, t + i * 0.075, 120 + (i % 2) * 30, 0.07, { type: 'triangle', to: 60, gain: 0.3 }); },
  freeze: (c, o, t) => { noise(c, o, t, 0.7, { type: 'highpass', freq: 3000, gain: 0.14 }); for (let i = 0; i < 6; i++) tone(c, o, t + i * 0.05, 2400 - i * 230, 0.35, { gain: 0.05 }); },
  trap: (c, o, t) => { tone(c, o, t, 1900, 0.18, { type: 'square', to: 700, gain: 0.1 }); noise(c, o, t, 0.07, { freq: 3200, gain: 0.4 }); tone(c, o, t, 150, 0.12, { to: 60, gain: 0.4 }); },
  tentacle: (c, o, t) => { noise(c, o, t, 0.5, { type: 'lowpass', freq: 500, to: 1500, gain: 0.4 }); tone(c, o, t, 90, 0.4, { type: 'sawtooth', to: 50, gain: 0.2 }); },
  charm: (c, o, t) => { [659, 784, 988, 784].forEach((f, i) => tone(c, o, t + i * 0.09, f, 0.3, { gain: 0.08, vib: 8 })); },
  heal: (c, o, t) => { [523, 659, 784, 1047, 1318].forEach((f, i) => tone(c, o, t + i * 0.08, f, 0.7, { gain: 0.09 })); },
  jump: (c, o, t) => tone(c, o, t, 320, 0.2, { type: 'triangle', to: 820, gain: 0.16 }),
  burrow: (c, o, t) => noise(c, o, t, 0.45, { type: 'lowpass', freq: 700, to: 160, gain: 0.5 }),
  click: (c, o, t) => tone(c, o, t, 520, 0.05, { type: 'triangle', to: 380, gain: 0.16 }),
  deny: (c, o, t) => { tone(c, o, t, 170, 0.1, { type: 'square', gain: 0.06 }); tone(c, o, t + 0.1, 130, 0.14, { type: 'square', gain: 0.06 }); },
  upgrade: (c, o, t) => { [392, 523, 659, 784].forEach((f, i) => tone(c, o, t + i * 0.07, f, 0.35, { type: 'triangle', gain: 0.17 })); noise(c, o, t + 0.2, 0.5, { type: 'highpass', freq: 6000, gain: 0.05 }); },
  victory: (c, o, t) => { [[294, 0], [370, 0.18], [440, 0.36], [587, 0.54], [440, 0.8], [587, 0.98]].forEach(([f, d]) => { tone(c, o, t + d, f, 0.9, { type: 'sawtooth', gain: 0.07, attack: 0.02 }); tone(c, o, t + d, f / 2, 0.9, { type: 'triangle', gain: 0.14 }); }); },
  defeat: (c, o, t) => { [[294, 0], [262, 0.35], [233, 0.7], [147, 1.1]].forEach(([f, d]) => tone(c, o, t + d, f, 1.1, { type: 'sawtooth', gain: 0.09, attack: 0.05 })); },
  bossRoar: (c, o, t) => { tone(c, o, t, 130, 1.3, { type: 'sawtooth', to: 48, gain: 0.35, attack: 0.08, vib: 18 }); noise(c, o, t, 1.2, { freq: 420, to: 170, q: 1.4, gain: 0.55, attack: 0.08 }); },
};

export function playSfx(ctx, out, name) {
  const fn = SFX[name];
  if (fn) fn(ctx, out, ctx.currentTime + 0.002);
}

// =====================================================================
//  Música: compases de 8 corcheas en re dórico. Cada pieza tiene varias
//  frases de grados de la escala (0 = re, 7 = re agudo, null = silencio).
// =====================================================================
const _ = null;
const PIECES = {
  menu: {
    bpm: 74, drum: [1, 0, 0, 0, 0, 0, 2, 0], flute: true, order: [0, 1, 0, 2],
    phrases: [
      [[4, _, 3, 2, 3, _, 0, _], [2, _, 1, 0, 1, _, -1, _], [0, _, 2, 4, 6, _, 4, _], [3, _, 2, 1, 0, _, _, _]],
      [[7, _, 6, 4, 6, _, 4, _], [5, _, 4, 3, 4, _, 2, _], [3, _, 4, 3, 2, _, 1, _], [0, _, 1, -1, 0, _, _, _]],
      [[0, 2, 4, _, 7, _, 6, 4], [3, 4, 3, _, 1, _, -1, _], [0, 2, 3, _, 4, 3, 2, 1], [0, _, _, _, 0, _, _, _]],
    ],
    roots: [0, -1, 2, 0],
  },
  batalla: {
    bpm: 104, drum: [1, 0, 2, 2, 1, 0, 2, 0], order: [0, 0, 1, 0, 2, 1],
    phrases: [
      [[0, _, 0, 2, 3, _, 2, _], [0, _, -1, 0, -1, _, -3, _], [0, _, 0, 2, 4, _, 3, 2], [1, _, 2, 1, 0, _, _, _]],
      [[4, _, 4, 3, 4, 6, 4, _], [3, _, 3, 2, 3, 4, 3, _], [2, _, 2, 1, 2, 3, 2, 0], [-1, _, 1, _, 0, _, _, _]],
      [[7, _, 6, 7, 4, _, 6, _], [5, _, 4, 5, 3, _, 1, _], [2, 3, 4, _, 6, 4, 3, 1], [0, _, 0, _, 0, _, _, _]],
    ],
    roots: [0, -1, 0, 0],
  },
  jefe: {
    bpm: 126, drum: [1, 2, 1, 2, 1, 1, 2, 2], choir: true, order: [0, 1, 0, 2],
    phrases: [
      [[0, 0, _, 0, 1, _, 0, _], [0, 0, _, 0, 3, _, 1, _], [0, 0, _, 0, 4, _, 3, 1], [-1, _, 1, _, 0, _, _, _]],
      [[7, _, 7, 6, 4, _, 6, _], [5, _, 5, 4, 3, _, 1, _], [4, _, 4, 3, 1, _, 3, _], [1, 0, -1, 1, 0, _, 0, _]],
      [[0, 3, 4, 3, 0, 3, 4, 3], [-1, 1, 3, 1, -1, 1, 3, 1], [0, 3, 4, 3, 5, 4, 3, 1], [0, _, 0, 0, 0, _, _, _]],
    ],
    roots: [0, -1, 0, -1],
  },
};
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const pitch = (deg, base = 293.66) => {
  const o = Math.floor(deg / 7);
  return base * 2 ** ((DORIAN[deg - o * 7] + o * 12) / 12);
};

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.piece = null;
    this.timer = null;
    // Reverberación de salón
    const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    this.reverb.connect(wet).connect(out);
  }

  play(name) {
    this.stop();
    this.piece = PIECES[name];
    if (!this.piece) return;
    // Cada pieza suena por su propio canal para poder apagarla suavemente
    this.bus = this.ctx.createGain();
    this.bus.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(1, this.ctx.currentTime + 0.8);
    this.bus.connect(this.out);
    this.bus.connect(this.reverb);
    this.step = 0;
    this.next = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.bus) {
      const b = this.bus, t = this.ctx.currentTime;
      b.gain.cancelScheduledValues(t);
      b.gain.setTargetAtTime(0, t, 0.25);
      setTimeout(() => b.disconnect(), 1800);
      this.bus = null;
    }
  }

  /** Programa las notas del próximo cuarto de segundo. */
  schedule(ahead = 0.3) {
    const p = this.piece, len = 60 / p.bpm / 2;
    if (this.next < this.ctx.currentTime - 0.5) this.next = this.ctx.currentTime + 0.05; // la pestaña estuvo dormida
    while (this.next < this.ctx.currentTime + ahead) {
      this.note(p, this.step, this.next, len);
      this.step++;
      this.next += len;
    }
  }

  note(p, step, t, len) {
    const c = this.ctx, o = this.bus;
    const s = step % 8, bar = Math.floor(step / 8), phrase = p.phrases[p.order[Math.floor(bar / 4) % p.order.length]];
    const deg = phrase[bar % 4][s], root = p.roots[bar % 4];
    // Bordón de cuerda frotada
    if (s === 0) {
      for (const [d, g] of [[root - 7, 0.05], [root - 3, 0.028]]) {
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = p.choir ? 900 : 520; f.connect(o);
        for (const det of [0.997, 1.003]) tone(c, f, t, pitch(d) * det, len * 8.6, { type: 'sawtooth', gain: g, attack: len * 1.2 });
      }
    }
    // Melodía: lira, y flauta o coro según la pieza
    if (deg !== null) {
      tone(c, o, t, pitch(deg), 0.9, { type: 'triangle', gain: 0.13 });
      tone(c, o, t, pitch(deg) * 2, 0.4, { gain: 0.035 });
      if (p.flute && Math.floor(bar / 4) % 2) tone(c, o, t, pitch(deg + 7), len * 2, { gain: 0.04, attack: 0.06, vib: 5 });
      if (p.choir) tone(c, o, t, pitch(deg - 7), len * 1.6, { type: 'square', gain: 0.03, attack: 0.03 });
    } else if (s % 2 === 0) tone(c, o, t, pitch(root + (s === 4 ? 4 : 2) - 7), 0.6, { type: 'triangle', gain: 0.05 });
    // Tambor de marco
    const d = p.drum[s];
    if (d === 1) { tone(c, o, t, 105, 0.32, { to: 46, gain: 0.4 }); noise(c, o, t, 0.05, { type: 'lowpass', freq: 900, gain: 0.12 }); }
    if (d === 2) noise(c, o, t, 0.07, { freq: 1500, q: 1.2, gain: 0.07 });
  }
}
