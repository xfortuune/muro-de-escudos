import { CONFIG } from './config.js';
import { INK, ball, blob, eye, rrect, wavingFlag, laneFlag } from './art.js';

const TAU = Math.PI * 2;
const SPRITE = { arrow: 'flecha', firearrow: 'flecha_fuego', icearrow: 'flecha_hielo', axe: 'hacha', frost: 'escarcha',
  curse: 'maldicion', spark: 'rayo', spear: 'lanza' };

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
    this.opts = opts;
    this.targetY = opts.targetY ?? y;  // para cambiar de carril suavemente
    this.target = opts.target || null; // la lanza de la valkiria persigue
    this.hit = new Set();
    this.prevX = x - 34; // el primer tramo empieza en el propio tirador
    this.t = 0;
    this.dead = false;
  }

  update(dt, game) {
    this.t += dt;
    this.x += this.cfg.speed * dt;
    if (this.target && !this.target.dead && this.target.x > this.x) {
      this.lane = this.target.lane;
      const k = Math.min(1, (this.cfg.speed * dt) / Math.max(1, this.target.x - this.x));
      this.y += (this.target.y - 24 - this.y) * k;
    } else if (this.y !== this.targetY && !this.target) {
      this.y += (this.targetY - this.y) * Math.min(1, dt * 9);
    }
    if ((this.type === 'curse' || this.type === 'spark' || this.type === 'spear') && Math.random() < 0.7) {
      const col = { curse: '#c07aff', spark: '#fff2a0', spear: '#ffe9a0' }[this.type];
      game.particles.add({ x: this.x - 10, y: this.y + (Math.random() - 0.5) * 8, vx: -30, vy: 0, life: 0.3,
        size: 2.6, size2: 0.4, color: col, glow: true });
    }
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
      // Se comprueba todo el tramo recorrido: así no atraviesa a los que están pegados
      if (e.x - e.halfW <= this.x && this.prevX <= e.x + e.halfW) {
        this.hit.add(e);
        const o = this.opts;
        e.takeDamage(this.damage * (e.cfg.flying && o.antiAir ? o.antiAir : 1), game);
        if (o.burn) e.applyBurn(o.burn.dps, o.burn.time);
        if (o.curse) e.applyCurse(o.curse.mult, o.curse.time);
        if (o.knockback) e.pushBack(o.knockback);
        if (o.stunChance && Math.random() < o.stunChance) e.applyStun(o.stunTime);
        if (o.chain) game.chainLightning(e, o.chain - 1, this.damage * 0.75);
        if (this.slow) {
          e.applySlow(this.slowDuration);
          game.particles.frostBurst(this.x, this.y, 10);
          if (this.splash) {
            for (const n of game.enemies) {
              if (n === e || n.dead) continue;
              if (Math.hypot(n.x - e.x, (n.lane - e.lane) * CONFIG.grid.cell) <= this.splash) n.applySlow(this.slowDuration);
            }
            game.particles.frostBurst(this.x, this.y, 24);
          }
        } else {
          const col = { firearrow: '#ffb347', curse: '#c07aff', spark: '#fff2a0', icearrow: '#bfe9ff', spear: '#ffe9a0' }[this.type] || '#fff';
          for (let i = 0; i < 5; i++) {
            const a = Math.random() * TAU;
            game.particles.add({ x: this.x, y: this.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, drag: 4, life: 0.22,
              size: 3.4, size2: 0.5, color: col, glow: true });
          }
        }
        if (this.hit.size >= this.pierce) { this.dead = true; return; }
      }
    }
    this.prevX = this.x;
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
      case 'icearrow':
      case 'arrow':
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 6, y); ctx.stroke();
        ctx.strokeStyle = '#a0703e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 6, y); ctx.stroke();
        blob(ctx, (c) => { c.moveTo(x + 15, y); c.lineTo(x + 3, y - 6); c.lineTo(x + 3, y + 6); c.closePath(); }, this.type === 'icearrow' ? '#8fe0ff' : '#c8d0d8', { y0: y - 6, y1: y + 6, lw: 2 });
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
      case 'spear':
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.lineTo(x + 8, y); ctx.stroke();
        ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 3.5; ctx.stroke();
        blob(ctx, (c) => { c.moveTo(x + 24, y); c.lineTo(x + 6, y - 7); c.lineTo(x + 10, y); c.lineTo(x + 6, y + 7); c.closePath(); }, '#fff6d0', { y0: y - 7, y1: y + 7, lw: 2.5 });
        break;
      case 'curse':
      case 'spark': {
        ctx.globalCompositeOperation = 'lighter';
        const c0 = this.type === 'curse' ? ['rgba(245,220,255,1)', 'rgba(190,90,255,0.9)', 'rgba(110,20,220,0)'] : ['rgba(255,255,255,1)', 'rgba(255,236,120,0.9)', 'rgba(255,190,40,0)'];
        const g = ctx.createRadialGradient(x, y, 1, x, y, 17);
        g.addColorStop(0, c0[0]); g.addColorStop(0.4, c0[1]); g.addColorStop(1, c0[2]);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.fill();
        break;
      }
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

// =====================================================================
//  Roca de la catapulta: vuela en parábola y golpea en área al caer
// =====================================================================
export class Rock {
  constructor(x, y, target, def) {
    this.x0 = x; this.y0 = y;
    this.x = x; this.y = y;
    this.dur = 0.95;
    // Apunta un poco por delante de donde camina el enemigo
    const lead = target.state === 'walk' ? target.cfg.speed * this.dur : 0;
    this.x1 = target.x - lead;
    this.lane = target.lane;
    this.y1 = target.y + 20;
    this.damage = def.stat('damage') * def.damageMult;
    this.radius = def.stat('radius');
    this.stunTime = def.stat('stunChance') ? def.stat('stunTime') : 0;
    this.pool = def.stat('pool') || null;
    this.poolMult = def.damageMult;
    this.t = 0;
    this.dead = false;
  }

  update(dt, game) {
    this.t += dt / this.dur;
    const k = Math.min(1, this.t);
    this.x = this.x0 + (this.x1 - this.x0) * k;
    this.y = this.y0 + (this.y1 - this.y0) * k - Math.sin(k * Math.PI) * 170;
    if (this.pool && Math.random() < 0.7) game.particles.spark(this.x, this.y);
    if (k < 1) return;
    this.dead = true;
    for (const e of game.enemies) {
      if (e.dead || e.rising > 0 || e.lane !== this.lane || Math.abs(e.x - this.x) > this.radius + e.halfW * 0.5) continue;
      e.takeDamage(this.damage, game);
      if (this.stunTime) e.applyStun(this.stunTime);
    }
    if (this.pool) game.addFire(this.x, this.lane, this.radius, this.pool.dps * this.poolMult, this.pool.time);
    game.particles.dust(this.x, this.y1, 14, '#8a7a68');
    game.particles.splinters(this.x, this.y1 - 10, '#7b8088', 8);
    game.addShake(4, 0.15);
    game.audio.play('rock');
  }

  draw(ctx) {
    ctx.fillStyle = 'rgba(20,30,50,0.25)';
    ctx.beginPath(); ctx.ellipse(this.x, this.y1 + 14, 14, 5, 0, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.t * 7);
    ball(ctx, 0, 0, 14, 12, this.pool ? '#c4542a' : '#8b929c');
    ball(ctx, 4, 3, 3, 2, '#5f666f', { lw: 0, hl: false });
    ctx.restore();
  }
}
