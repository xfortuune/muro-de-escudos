import { CONFIG } from './config.js';

const TAU = Math.PI * 2;
const SPRITE = { arrow: 'flecha', axe: 'hacha', frost: 'escarcha' };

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
    this.t = 0;
    this.dead = false;
  }

  update(dt, game) {
    this.t += dt;
    this.x += this.cfg.speed * dt;
    if (this.type === 'frost' && Math.random() < 0.7) {
      game.particles.add({ x: this.x - 6, y: this.y + (Math.random() - 0.5) * 8, vx: -30, vy: 0, life: 0.35,
        size: 2.5, size2: 0.5, color: '#bfe9ff', glow: true });
    }
    for (const e of game.enemies) {
      if (e.dead || e.lane !== this.lane || e.rising > 0) continue;
      if (e.x - e.halfW <= this.x && this.x <= e.x + e.halfW) {
        e.takeDamage(this.damage, game);
        if (this.slow) {
          e.applySlow(this.slowDuration);
          game.particles.frostBurst(this.x, this.y, 10);
        } else {
          game.particles.add({ x: this.x, y: this.y, vx: 0, vy: 0, life: 0.15, size: 8, size2: 1, color: '#fff', glow: true });
        }
        this.dead = true;
        return;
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
      case 'arrow':
        ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 6, y); ctx.stroke();
        ctx.fillStyle = '#c0c6cc';
        ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + 3, y - 5); ctx.lineTo(x + 3, y + 5); ctx.fill();
        ctx.fillStyle = '#e8e2d0';
        ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 28, y - 5); ctx.lineTo(x - 16, y); ctx.lineTo(x - 28, y + 5); ctx.fill();
        break;
      case 'axe':
        ctx.translate(x, y);
        ctx.rotate(this.t * 18);
        ctx.strokeStyle = '#6b4529'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -12); ctx.stroke();
        ctx.fillStyle = '#c8d0d8';
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(14, -16, 13, -3); ctx.lineTo(0, -4); ctx.fill();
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

  draw(ctx, game) {
    if (this.used && !this.flying) return;
    const { x, y } = this;
    const anim = this.flying ? 'attack' : 'idle';
    if (game.sprites.draw(ctx, 'cuervo', anim, this.t, x, y - 10, 70)) return;
    if (!this.flying) {
      // Poste
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - 4, y - 8, 8, 44);
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(x - 6, y - 10, 12, 4);
      drawRaven(ctx, x, y - 22, this.t, false);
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
  ctx.fillStyle = '#15161c';
  if (flying) {
    const f = Math.sin(t * 25) * 18;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-14, -20 - f, -32, -14 - f); ctx.quadraticCurveTo(-16, -4, -2, 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-14, 20 + f * 0.4, -30, 14 + f * 0.4); ctx.quadraticCurveTo(-16, 6, -2, 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -3, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath(); ctx.moveTo(19, -4); ctx.lineTo(30, -1); ctx.lineTo(19, 1); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(14, -6, 2.5, 2.5);
  } else {
    const b = Math.sin(t * 2) * 1.5;
    ctx.beginPath(); ctx.ellipse(0, 4 + b, 10, 13, 0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 12 + b); ctx.lineTo(-14, 22 + b); ctx.lineTo(-2, 16 + b); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -8 + b, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath(); ctx.moveTo(10, -9 + b); ctx.lineTo(19, -6 + b); ctx.lineTo(10, -4 + b); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(6, -11 + b, 2.5, 2.5);
  }
  ctx.restore();
}
