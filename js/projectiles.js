import { CONFIG } from './config.js';
import { INK, ball, blob, eye, rrect, wavingFlag, laneFlag } from './art.js';

const TAU = Math.PI * 2;
const SPRITE = { arrow: 'flecha', firearrow: 'flecha_fuego', axe: 'hacha', frost: 'escarcha' };

// =====================================================================
//  Proyectiles (flecha, hacha, escarcha)
// =====================================================================
export class Projectile {
  constructor(type, x, y, lane, damage, opts = {}) {
    this.type = type;
    this.cfg = CONFIG.projectiles[type];
    this.x = x;
    this.y = y;
    this.lane = lane;
    this.damage = damage;
    this.slow = opts.slow || 0;
    this.slowDuration = opts.slowDuration || 0;
    this.buffed = !!opts.buffed;
    this.elite = !!opts.elite;
    this.pierce = opts.pierce || 1;   // cuántos enemigos puede atravesar
    this.splash = opts.splash || 0;   // radio de ralentización en área
    this.hit = new Set();
    this.t = 0;
    this.dead = false;
  }

  update(dt, game) {
    this.t += dt;
    this.x += this.cfg.speed * dt;
    if (this.type === 'frost' && Math.random() < 0.7) {
      game.particles.add({ x: this.x - 6, y: this.y + (Math.random() - 0.5) * 8, vx: -30, vy: 0, life: 0.35,
        size: 2.5, size2: 0.5, color: this.elite ? '#ffffff' : '#bfe9ff', glow: true });
    }
    if (this.type === 'firearrow' && Math.random() < 0.8) {
      game.particles.add({ x: this.x - 22, y: this.y + (Math.random() - 0.5) * 6, vx: -40, vy: -20, life: 0.3,
        size: 3, size2: 0.5, color: Math.random() < 0.5 ? '#ffb347' : '#ff6a2a', glow: true });
    }
    for (const e of game.enemies) {
      if (!e.targetable || e.lane !== this.lane || this.hit.has(e)) continue;
      if (e.x - e.halfW <= this.x && this.x <= e.x + e.halfW) {
        this.hit.add(e);
        e.takeDamage(this.damage, game);
        if (this.slow) {
          e.applySlow(this.slowDuration);
          game.particles.frostBurst(this.x, this.y, 10);
          if (this.splash) {
            for (const o of game.enemies) {
              if (o === e || o.dead) continue;
              if (Math.hypot(o.x - e.x, (o.lane - e.lane) * CONFIG.grid.cell) <= this.splash) o.applySlow(this.slowDuration);
            }
            game.particles.frostBurst(this.x, this.y, 24);
          }
        } else {
          game.particles.add({ x: this.x, y: this.y, vx: 0, vy: 0, life: 0.15, size: 8, size2: 1,
            color: this.type === 'firearrow' ? '#ffb347' : '#fff', glow: true });
        }
        if (this.hit.size >= this.pierce) { this.dead = true; return; }
      }
    }
    if (this.x > CONFIG.canvas.width + 30) this.dead = true;
  }

  draw(ctx, game) {
    const { x, y } = this;
    if (game.sprites.draw(ctx, SPRITE[this.type], 'idle', this.t, x, y, 48)) return;
    ctx.save();
    if (this.buffed) { ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 10; }
    switch (this.type) {
      case 'firearrow': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x + 8, y, 1, x + 8, y, 16);
        g.addColorStop(0, 'rgba(255,230,140,0.95)'); g.addColorStop(1, 'rgba(255,110,30,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 8, y, 16, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // falls through
      case 'arrow':
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 6, y); ctx.stroke();
        ctx.strokeStyle = '#a0703e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 6, y); ctx.stroke();
        blob(ctx, (c) => { c.moveTo(x + 15, y); c.lineTo(x + 3, y - 6); c.lineTo(x + 3, y + 6); c.closePath(); }, '#c8d0d8', { y0: y - 6, y1: y + 6, lw: 2 });
        blob(ctx, (c) => { c.moveTo(x - 18, y); c.lineTo(x - 29, y - 7); c.lineTo(x - 24, y); c.lineTo(x - 29, y + 7); c.closePath(); }, '#e04a3a', { y0: y - 7, y1: y + 7, lw: 2 });
        break;
      case 'axe':
        ctx.translate(x, y);
        ctx.rotate(this.t * 18);
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -12); ctx.stroke();
        ctx.strokeStyle = '#8a5530'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -12); ctx.stroke();
        blob(ctx, (c) => { c.moveTo(0, -16); c.quadraticCurveTo(17, -18, 16, -3); c.quadraticCurveTo(8, -6, 0, -5); c.closePath(); }, '#d0d8e0', { y0: -18, y1: -3, lw: 2.5 });
        break;
      case 'frost': {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 1, x, y, 16);
        g.addColorStop(0, 'rgba(240,252,255,1)');
        g.addColorStop(0.4, 'rgba(140,210,255,0.9)');
        g.addColorStop(1, 'rgba(60,140,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill();
        break;
      }
    }
    ctx.restore();
  }
}

// =====================================================================
//  Cuervo de Odín: última defensa de cada carril
// =====================================================================
export class Raven {
  constructor(lane, game) {
    this.lane = lane;
    this.homeX = 140;
    this.x = this.homeX;
    this.y = game.grid.laneY(lane);
    this.used = false;
    this.flying = false;
    this.t = Math.random() * 5;
    this.hit = new Set();
  }

  launch(game) {
    if (this.used) return;
    this.used = true;
    this.flying = true;
    game.audio.play('raven');
    game.addShake(4, 0.2);
  }

  update(dt, game) {
    this.t += dt;
    if (!this.flying) return;
    this.x += CONFIG.raven.speed * dt;
    if (Math.random() < 0.8) {
      game.particles.add({ x: this.x - 20, y: this.y + (Math.random() - 0.5) * 30, vx: -40, vy: Math.random() * 20,
        life: 0.5, size: 3, size2: 0.5, color: '#c9a227', glow: true });
    }
    for (const e of game.enemies) {
      if (e.dead || e.lane !== this.lane || this.hit.has(e)) continue;
      if (e.x - e.halfW <= this.x) {
        this.hit.add(e);
        if (e.isBoss) e.takeDamage(CONFIG.raven.bossDamage, game);
        else e.takeDamage(e.hp + 1, game);
      }
    }
    if (this.x > CONFIG.canvas.width + 80) this.flying = false;
  }

  /** Mástil con la bandera del carril (Suecia / Noruega). Se arría al usar el cuervo. */
  drawFlagpole(ctx) {
    const px = this.homeX - 6, y = this.y;
    rrect(ctx, px - 3.5, y - 44, 7, 80, 3, '#8a5a34', { lw: 2.5 });
    ball(ctx, px, y - 46, 5, 5, '#e0b43a', { lw: 2 });
    const fy = this.used ? y - 8 : y - 40;
    wavingFlag(ctx, px + 3, fy, 36, 24, laneFlag(this.lane), this.t + this.lane);
  }

  draw(ctx, game) {
    const { x, y } = this;
    if (!this.flying) this.drawFlagpole(ctx);
    if (this.used && !this.flying) return;
    const anim = this.flying ? 'attack' : 'idle';
    if (!this.flying && game.sprites.draw(ctx, 'cuervo', anim, this.t, this.homeX - 6, y - 60, 60)) return;
    if (this.flying && game.sprites.draw(ctx, 'cuervo', anim, this.t, x, y - 10, 70)) return;
    if (!this.flying) {
      // Posado en lo alto del mástil
      drawRaven(ctx, this.homeX - 6, y - 64, this.t, false, 0.9);
    } else {
      // Brillo dorado
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 2, x, y, 50);
      g.addColorStop(0, 'rgba(255,220,120,0.6)'); g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 50, 0, TAU); ctx.fill();
      ctx.restore();
      drawRaven(ctx, x, y - 10, this.t, true);
    }
  }
}

export function drawRaven(ctx, x, y, t, flying, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const black = '#2a2c3a';
  if (flying) {
    const f = Math.sin(t * 25) * 18;
    blob(ctx, (c) => { c.moveTo(-6, 0); c.quadraticCurveTo(-14, -22 - f, -34, -16 - f); c.quadraticCurveTo(-18, -6, -2, 2); c.closePath(); }, black, { y0: -30, y1: 2, lw: 2.5 });
    ball(ctx, 0, 0, 17, 8, black, { lw: 2.5 });
    blob(ctx, (c) => { c.moveTo(-6, 2); c.quadraticCurveTo(-14, 20 + f * 0.4, -30, 14 + f * 0.4); c.quadraticCurveTo(-16, 8, -2, 4); c.closePath(); }, black, { y0: 0, y1: 20, lw: 2.5 });
    ball(ctx, 15, -4, 8, 7.5, black, { lw: 2.5 });
    blob(ctx, (c) => { c.moveTo(21, -6); c.lineTo(33, -2); c.lineTo(21, 1); c.closePath(); }, '#e0b43a', { y0: -6, y1: 1, lw: 2 });
    eye(ctx, 16, -7, 3.2, { lookX: 0.8, iris: '#ffd24a', pupilScale: 0.35, lw: 1.5 });
  } else {
    const b = Math.sin(t * 2) * 1.5;
    blob(ctx, (c) => { c.moveTo(-6, 12 + b); c.lineTo(-15, 23 + b); c.lineTo(-1, 17 + b); c.closePath(); }, black, { y0: 12, y1: 23, lw: 2 });
    ball(ctx, 0, 4 + b, 11, 14, black, { lw: 2.5, rot: 0.3 });
    ball(ctx, 5, -9 + b, 8.5, 8, black, { lw: 2.5 });
    blob(ctx, (c) => { c.moveTo(11, -10 + b); c.lineTo(22, -6 + b); c.lineTo(11, -4 + b); c.closePath(); }, '#e0b43a', { y0: -10, y1: -4, lw: 2 });
    eye(ctx, 6, -11 + b, 3.4, { lookX: 0.8, iris: '#ffd24a', pupilScale: 0.35, lw: 1.5 });
  }
  ctx.restore();
}
