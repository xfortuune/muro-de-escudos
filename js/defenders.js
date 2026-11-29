import { CONFIG } from './config.js';
import { drawTinted } from './effects.js';
import { drawDefenderShape } from './art-defenders.js';
import { INK } from './art.js';

export { drawDefenderShape };

const TAU = Math.PI * 2;

// =====================================================================
//  Clase Defender
// =====================================================================
export class Defender {
  constructor(type, r, c, game) {
    this.type = type;
    this.cfg = CONFIG.defenders[type];
    this.r = r;
    this.c = c;
    this.x = game.grid.colX(c);
    this.y = game.grid.laneY(r);
    this.hp = this.maxHp = this.cfg.hp;
    this.onPlatform = false;

    this.frost = 0;
    this.frozen = false;
    this.buffed = false;

    this.flash = 0;
    this.attackAnim = 0;
    this.anim = 'idle';
    this.animClock = Math.random() * 3;
    this.placeAnim = 0.25;
    this.emitTimer = 0;

    this.dead = false;
    this.removed = false;
    this.deathTime = 0;

    const k = this.cfg.kind;
    this.timer = k === 'producer' ? this.cfg.firstProduce : (this.cfg.attackInterval || 0) * 0.35;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.fuse = this.cfg.fuse || 0;
    this.charging = false;
    this.hitSet = new Set();
  }

  /** Multiplicador de velocidad de ataque según la escarcha. */
  get rate() {
    if (this.frozen) return 0;
    return this.frost > CONFIG.cold.slowThreshold ? 0.5 : 1;
  }

  get damageMult() {
    return this.buffed ? 1 + CONFIG.defenders.piedra.damageBonus : 1;
  }

  get dealsDamage() {
    return ['shooter', 'bomb', 'charger'].includes(this.cfg.kind);
  }

  /** Posición vertical de dibujo (sube un poco encima de un drakkar). */
  get drawY() {
    return this.onPlatform ? this.y - 14 + Math.sin(this.animClock * 2) * 2 : this.y;
  }

  update(dt, game) {
    this.animClock += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.placeAnim > 0) this.placeAnim -= dt;
    if (this.attackAnim > 0) this.attackAnim -= dt;

    if (this.dead) {
      this.deathTime += dt;
      if (this.deathTime > CONFIG.combat.deathFade) this.removed = true;
      return;
    }

    this.updateCold(dt, game);

    switch (this.cfg.kind) {
      case 'producer': this.updateProducer(dt, game); break;
      case 'shooter': this.updateShooter(dt, game); break;
      case 'bomb':
        this.fuse -= dt;
        if (this.fuse <= 0) game.explode(this);
        break;
      case 'charger': this.updateCharger(dt, game); break;
      default: break;
    }
  }

  updateCold(dt, game) {
    if (!game.coldEnabled || this.cfg.coldImmune || this.charging) return;
    const c = CONFIG.cold;
    if (game.hasFireNear(this.r, this.c)) this.frost -= c.fallRate * dt;
    else this.frost += c.riseRate * game.coldMult * dt;
    this.frost = Math.max(0, Math.min(100, this.frost));
    if (this.frost >= 100) this.frozen = true;
    else if (this.frozen && this.frost <= c.unfreezeAt) this.frozen = false;
  }

  updateProducer(dt, game) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.cfg.produceInterval;
      this.attackAnim = 0.6;
      game.spawnEmber(this.x, this.y, 'fire', this.cfg.produceValue);
    }
    // Humo y chispas
    this.emitTimer -= dt;
    if (this.emitTimer <= 0) {
      this.emitTimer = 0.12;
      game.particles.spark(this.x, this.drawY - 18);
      if (Math.random() < 0.45) game.particles.smoke(this.x, this.drawY - 30);
    }
  }

  updateShooter(dt, game) {
    const cfg = this.cfg;
    const rate = this.rate;
    if (this.burstLeft > 0) {
      this.burstTimer -= dt * rate;
      if (this.burstTimer <= 0 && rate > 0) {
        this.fire(game);
        this.burstLeft--;
        this.burstTimer = cfg.burstDelay || 0.2;
      }
      return;
    }
    if (this.timer > 0) this.timer -= dt * rate;
    if (this.timer <= 0 && rate > 0 && game.hasEnemyAhead(this.r, this.x)) {
      this.fire(game);
      this.burstLeft = (cfg.burst || 1) - 1;
      this.burstTimer = cfg.burstDelay || 0.2;
      this.timer = cfg.attackInterval;
    }
  }

  fire(game) {
    this.attackAnim = 0.3;
    game.fireProjectile(this);
  }

  updateCharger(dt, game) {
    const cell = CONFIG.grid.cell;
    if (!this.charging) {
      if (this.rate <= 0) return;
      const range = this.cfg.triggerRange * cell;
      const target = game.enemies.find((e) => !e.dead && e.lane === this.r && e.x >= this.x - 10
        && e.x - e.halfW - this.x <= range && e.x < CONFIG.canvas.width);
      if (target) {
        this.charging = true;
        game.grid.remove(this);
        game.audio.play('charge');
      }
      return;
    }
    this.x += this.cfg.chargeSpeed * dt;
    this.attackAnim = 1;
    if (Math.random() < 0.6) game.particles.dust(this.x - 30, this.y + 34, 1);
    for (const e of game.enemies) {
      if (e.dead || e.lane !== this.r || this.hitSet.has(e)) continue;
      if (Math.abs(e.x - this.x) < e.halfW + 30) {
        this.hitSet.add(e);
        e.takeDamage(this.cfg.damage * this.damageMult, game);
        game.addShake(3, 0.12);
      }
    }
    if (this.x > CONFIG.canvas.width + 80) this.removed = true;
  }

  takeDamage(amount, game) {
    if (this.dead) return;
    this.hp -= amount;
    this.flash = CONFIG.combat.hitFlash;
    if (this.hp <= 0) game.killDefender(this);
  }

  // ------------------------------------------------------------------
  draw(ctx, game) {
    const fade = CONFIG.combat.deathFade;
    const y = this.drawY;
    ctx.save();
    if (this.dead) ctx.globalAlpha = Math.max(0, 1 - (this.deathTime / fade) ** 2);

    // Brillo dorado de la piedra rúnica
    if (this.buffed && !this.dead) {
      const p = 0.55 + Math.sin(this.animClock * 4) * 0.2;
      const g = ctx.createRadialGradient(this.x, y + 10, 5, this.x, y + 10, 52);
      g.addColorStop(0, `rgba(255,215,90,${0.45 * p})`);
      g.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(this.x, y + 10, 52, 0, TAU); ctx.fill();
    }

    let scale = 1.1;
    if (this.placeAnim > 0) scale *= 1 + Math.sin((1 - this.placeAnim / 0.25) * Math.PI) * 0.12;
    if (this.cfg.kind === 'bomb') scale *= 1 + (1 - Math.max(0, this.fuse)) * 0.18 + Math.sin(this.animClock * 30) * 0.02;

    const anim = this.dead ? 'death' : (this.attackAnim > 0 ? 'attack' : 'idle');
    if (anim !== this.anim) { this.anim = anim; this.animStart = this.animClock; }
    const at = this.animClock - (this.animStart || 0);
    const size = 120;
    const state = { attack: this.attackAnim > 0, charging: this.charging, hpRatio: this.hp / this.maxHp, fuse: this.fuse };

    const paint = (c, cx, cy) => {
      c.save();
      c.translate(cx, cy);
      c.scale(scale, scale);
      if (!game.sprites.draw(c, this.type, anim, at, 0, 0, size)) {
        drawDefenderShape(c, this.type, 0, 0, this.animClock, state);
      }
      c.restore();
    };

    if (this.flash > 0) drawTinted(ctx, this.x, y, 160, game.k, '#ffffff', 0.75, paint);
    else paint(ctx, this.x, y);

    // Capa de hielo que crece con la escarcha
    if (this.frost > 1 && !this.dead) drawIce(ctx, this.x, y, this.frost, this.frozen, this.animClock);
    ctx.restore();

    if (!this.dead && this.cfg.kind !== 'bomb') {
      drawBar(ctx, this.x, y - 50, 50, this.hp / this.maxHp, '#7ee081');
    }
  }
}

// =====================================================================
//  Utilidades de dibujo
// =====================================================================
export function drawBar(ctx, x, y, w, ratio, color) {
  ratio = Math.max(0, Math.min(1, ratio));
  if (ratio >= 1) return; // como en los juegos de este estilo: solo si hay daño
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - 1.5, y - 1.5, w + 3, 8, 4);
  ctx.fillStyle = INK;
  ctx.fill();
  if (ratio > 0) {
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y, Math.max(3, w * ratio), 5, 2.5);
    ctx.fillStyle = ratio > 0.35 ? color : '#ff6b5a';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x - w / 2 + 2, y + 1, Math.max(0, w * ratio - 4), 1.5);
  }
}

function drawIce(ctx, x, y, frost, frozen, t) {
  const h = 84 * (frost / 100);
  const top = y + 40 - h;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - 38, top, 76, h, 8);
  const g = ctx.createLinearGradient(0, top, 0, y + 40);
  g.addColorStop(0, frozen ? 'rgba(200,240,255,0.75)' : 'rgba(170,220,255,0.45)');
  g.addColorStop(1, frozen ? 'rgba(110,180,240,0.75)' : 'rgba(90,160,230,0.5)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = frozen ? '#2b5f8a' : 'rgba(43,95,138,0.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Brillos y cristales
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.moveTo(x - 28, top + 6); ctx.lineTo(x - 18, top + Math.min(h - 4, 22));
  ctx.moveTo(x + 20, top + 4); ctx.lineTo(x + 26, top + Math.min(h - 4, 14));
  ctx.stroke();
  if (frozen) {
    ctx.fillStyle = '#ffffff';
    const s = 0.5 + Math.sin(t * 5) * 0.5;
    ctx.globalAlpha = s;
    star(ctx, x + 22, top + 12, 5);
    ctx.globalAlpha = 1 - s;
    star(ctx, x - 20, top + 30, 4);
  }
  ctx.restore();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
}

