import { CONFIG } from './config.js';

const TAU = Math.PI * 2;
export const EMBER_COUNTER = { x: 62, y: 52 };

// =====================================================================
//  Resource: brasa que cae del cielo o salta de una hoguera
// =====================================================================
export class Resource {
  /**
   * @param {'sky'|'fire'} source
   */
  constructor(x, y, source, value) {
    this.value = value;
    this.source = source;
    this.t = Math.random() * 3;
    this.life = CONFIG.economy.emberLifetime;
    this.done = false;
    this.alpha = 1;
    if (source === 'sky') {
      this.x = x;
      this.y = -30;
      this.targetY = y;
      this.state = 'falling';
    } else {
      this.sx = x; this.sy = y - 20;
      this.tx = x + (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 22);
      this.ty = y + 22 + Math.random() * 10;
      this.x = this.sx; this.y = this.sy;
      this.pop = 0;
      this.state = 'pop';
    }
  }

  update(dt, game) {
    this.t += dt;
    switch (this.state) {
      case 'falling':
        this.y += CONFIG.economy.skyFallSpeed * dt;
        this.x += Math.sin(this.t * 2) * 12 * dt;
        if (this.y >= this.targetY) { this.y = this.targetY; this.state = 'landed'; }
        break;
      case 'pop': {
        this.pop += dt / 0.6;
        const k = Math.min(1, this.pop);
        this.x = this.sx + (this.tx - this.sx) * k;
        this.y = this.sy + (this.ty - this.sy) * k - Math.sin(k * Math.PI) * 45;
        if (k >= 1) this.state = 'landed';
        break;
      }
      case 'landed':
        this.life -= dt;
        if (this.life <= 0) { this.alpha -= dt * 3; if (this.alpha <= 0) this.done = true; }
        break;
      case 'collecting': {
        const dx = EMBER_COUNTER.x - this.x, dy = EMBER_COUNTER.y - this.y;
        const d = Math.hypot(dx, dy);
        const step = Math.max(900, d * 6) * dt;
        if (d <= step) {
          this.done = true;
          game.addEmbers(this.value);
        } else {
          this.x += (dx / d) * step;
          this.y += (dy / d) * step;
        }
        break;
      }
    }
  }

  /** Las que acaban de saltar de la hoguera esperan un instante antes de recogerse solas. */
  get collectable() { return this.state !== 'pop'; }

  hit(px, py) {
    if (this.state === 'collecting' || this.done) return false;
    return Math.hypot(px - this.x, py - this.y) < 42;
  }

  collect(game) {
    this.state = 'collecting';
    game.audio.play('ember');
    game.particles.embers(this.x, this.y);
  }

  draw(ctx, game) {
    const { x, y } = this;
    let a = this.alpha;
    if (this.state === 'landed' && this.life < 2) a *= 0.5 + 0.5 * Math.abs(Math.sin(this.t * 10));
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    if (!game.sprites.draw(ctx, 'brasa', 'idle', this.t, x, y, 64)) drawEmberIcon(ctx, x, y, 1, this.t);
    ctx.restore();
  }
}

export function drawEmberIcon(ctx, x, y, s = 1, t = 0) {
  const p = 1 + Math.sin(t * 5) * 0.08;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, 30 * s * p);
  g.addColorStop(0, 'rgba(255,220,120,0.9)');
  g.addColorStop(0.5, 'rgba(255,140,40,0.45)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 30 * s * p, 0, TAU); ctx.fill();
  ctx.restore();
  // Núcleo facetado
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + t * 0.6;
    const r = (i % 2 ? 11 : 14) * s;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 2.5 * s; ctx.stroke();
  ctx.fillStyle = '#ffd86b';
  ctx.beginPath(); ctx.arc(x - 2 * s, y - 2 * s, 6 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath(); ctx.arc(x - 3 * s, y - 4 * s, 2.5 * s, 0, TAU); ctx.fill();
}
