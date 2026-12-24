import { CONFIG } from './config.js';
import { drawTinted } from './effects.js';
import { drawDefenderShape } from './art-defenders.js';
import { INK, laneFlag } from './art.js';

export { drawDefenderShape };

const TAU = Math.PI * 2;

// =====================================================================
//  Clase Defender
//  variant = null es la unidad normal. Al mejorarla se elige una de las
//  variantes de config.variants, que sobrescribe sus estadísticas.
// =====================================================================
export class Defender {
  constructor(type, r, c, game) {
    this.type = type;
    this.cfg = CONFIG.defenders[type];
    this.variant = null;
    this.perks = game.perks;
    this.r = r;
    this.c = c;
    this.x = game.grid.colX(c);
    this.y = game.grid.laneY(r);
    this.hp = this.maxHp = Math.round(this.cfg.hp * this.perks.hp);
    this.onPlatform = false;
    this.platform = null;   // drakkar sobre el que está (si lo hay)

    this.frost = 0;
    this.frozen = false;
    this.buffed = false;
    this.buffBonus = 0;

    this.flash = 0;
    this.attackAnim = 0;
    this.anim = 'idle';
    this.animClock = Math.random() * 3;
    this.placeAnim = 0.25;
    this.upgradeAnim = 0;
    this.emitTimer = 0;
    this.healTimer = 0;
    this.charmTimer = 0;   // dormido por la huldra

    this.dead = false;
    this.removed = false;
    this.deathTime = 0;

    const k = this.cfg.kind;
    this.timer = k === 'producer' ? this.cfg.firstProduce : (this.cfg.attackInterval || 0) * 0.35;
    this.burstLeft = 0;
    this.burstTimer = 0;
    this.fuse = this.cfg.fuse || 0;
    this.charging = false;
    this.returning = false;
    this.hitSet = new Set();
    this.rateBuff = 1;
    this.usesLeft = this.cfg.uses || 0;
    this.armed = 0;            // la trampa tarda un poco en montarse
    this.zapTimer = 1.5;
    this.lullTimer = 3;
    this.emberTimer = 6;
    this.scorchTimer = 0;
  }

  get level() { return this.variant ? 2 : 1; }
  get look() { return this.variant ? this.cfg.variants[this.variant] : null; }

  /** Estadística según el nivel (la mejora sobrescribe a la base). */
  stat(key) {
    const v = this.look;
    if (v && key in v) return v[key];
    return this.cfg[key];
  }

  get canUpgrade() {
    return !!this.cfg.variants && !this.variant && !this.dead && !this.charging;
  }

  get displayName() {
    return this.look ? this.look.name : this.cfg.name;
  }

  upgrade(key) {
    this.variant = key;
    this.maxHp = Math.round(this.stat('hp') * this.perks.hp);
    this.usesLeft = this.stat('uses') || 0;
    this.hp = this.maxHp;
    this.frost = 0;
    this.frozen = false;
    this.upgradeAnim = 1;
    if (this.cfg.kind === 'producer') this.timer = Math.min(this.timer, 2);
  }

  /** Multiplicador de velocidad de ataque según la escarcha (y el drakkar de guerra). */
  get rate() {
    if (this.frozen || this.charmTimer > 0) return 0;
    let r = this.frost > CONFIG.cold.slowThreshold ? 0.5 : 1;
    const p = this.platform;
    if (p && !p.dead && p.level > 1) r *= p.stat('rateBonus') || 1;
    return r * this.rateBuff;
  }

  get damageMult() {
    return (1 + this.buffBonus) * this.perks.damage;
  }

  get dealsDamage() {
    return ['shooter', 'bomb', 'charger', 'lobber', 'trap'].includes(this.cfg.kind);
  }

  /** Posición vertical de dibujo (sube un poco encima de un drakkar). */
  get drawY() {
    return this.onPlatform ? this.y - 14 + Math.sin(this.animClock * 2) * 2 : this.y;
  }

  update(dt, game) {
    this.animClock += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.placeAnim > 0) this.placeAnim -= dt;
    if (this.upgradeAnim > 0) this.upgradeAnim -= dt;
    if (this.attackAnim > 0) this.attackAnim -= dt;
    if (this.charmTimer > 0) this.charmTimer -= dt;

    if (this.dead) {
      this.deathTime += dt;
      if (this.deathTime > CONFIG.combat.deathFade) this.removed = true;
      return;
    }

    this.updateCold(dt, game);
    this.updatePassives(dt, game);

    switch (this.cfg.kind) {
      case 'producer': this.updateProducer(dt, game); break;
      case 'shooter': this.updateShooter(dt, game); break;
      case 'bomb':
        this.fuse -= dt;
        if (this.fuse <= 0) game.explode(this);
        break;
      case 'charger': this.updateCharger(dt, game); break;
      case 'lobber': this.updateLobber(dt, game); break;
      case 'trap': this.updateTrap(dt, game); break;
      default: break;
    }
  }

  updateCold(dt, game) {
    if (!game.coldEnabled || this.stat('coldImmune') || this.charging) return;
    const c = CONFIG.cold;
    if (game.hasFireNear(this.r, this.c)) this.frost -= c.fallRate * dt;
    else this.frost += c.riseRate * game.coldMult * game.eventCold * this.perks.cold * dt;
    this.frost = Math.max(0, Math.min(100, this.frost));
    if (this.frost >= 100) this.frozen = true;
    else if (this.frozen && this.frost <= c.unfreezeAt) this.frozen = false;
  }

  updateProducer(dt, game) {
    if (this.charmTimer <= 0) this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.stat('produceInterval');
      this.attackAnim = 0.6;
      const n = this.stat('produceCount') || 1;
      for (let i = 0; i < n; i++) game.spawnEmber(this.x, this.y, 'fire', this.stat('produceValue'));
    }
    // Humo y chispas
    this.emitTimer -= dt;
    if (this.emitTimer <= 0) {
      this.emitTimer = 0.12;
      game.particles.spark(this.x, this.drawY - 18, this.level > 1);
      if (Math.random() < 0.45) game.particles.smoke(this.x, this.drawY - 30);
    }
  }

  updateShooter(dt, game) {
    const rate = this.rate;
    if (this.burstLeft > 0) {
      this.burstTimer -= dt * rate;
      if (this.burstTimer <= 0 && rate > 0) {
        this.fire(game);
        this.burstLeft--;
        this.burstTimer = this.stat('burstDelay') || 0.2;
      }
      return;
    }
    if (this.timer > 0) this.timer -= dt * rate;
    if (this.timer <= 0 && rate > 0 && this.hasTarget(game)) {
      this.fire(game);
      this.burstLeft = (this.stat('burst') || 1) - 1;
      this.burstTimer = this.stat('burstDelay') || 0.2;
      this.timer = this.stat('attackInterval');
    }
  }

  /** ¿Hay alguien a quien disparar? */
  hasTarget(game) {
    if (game.hasEnemyAhead(this.r, this.x)) return true;
    if (this.stat('lanes3')) {
      return [this.r - 1, this.r + 1].some((r) => r >= 0 && r < game.grid.rows && game.hasEnemyAhead(r, this.x));
    }
    return !!(this.stat('hunter') && game.findFlyer(this.x));
  }

  fire(game) {
    this.attackAnim = 0.3;
    if (this.stat('lanes3')) {
      for (let r = this.r - 1; r <= this.r + 1; r++) if (r >= 0 && r < game.grid.rows) game.fireProjectile(this, r);
      return;
    }
    game.fireProjectile(this);
  }

  /** Catapulta: roca en parábola al primer enemigo del carril. */
  updateLobber(dt, game) {
    const rate = this.rate;
    if (this.timer > 0) this.timer -= dt * rate;
    if (this.timer > 0 || rate <= 0) return;
    let best = null;
    for (const e of game.enemies) {
      if (e.dead || e.rising > 0 || e.lane !== this.r || e.x < this.x + 40 || e.x > CONFIG.canvas.width - 15) continue;
      if (!best || e.x < best.x) best = e;
    }
    if (!best) return;
    this.timer = this.stat('attackInterval');
    this.attackAnim = 0.5;
    game.lobRock(this, best);
  }

  /** Trampa: se cierra cuando un enemigo la pisa. */
  updateTrap(dt, game) {
    this.armed += dt;
    if (this.armed < this.cfg.armTime) return;
    const e = game.enemies.find((o) => o.targetable && !o.cfg.flying && !o.jump && o.lane === this.r
      && Math.abs(o.x - this.x) < 22 + o.halfW * 0.4);
    if (e) game.springTrap(this, e);
  }

  updateCharger(dt, game) {
    const cell = CONFIG.grid.cell;
    if (!this.charging) {
      if (this.rate <= 0) return;
      const range = this.stat('triggerRange') * cell;
      const target = game.enemies.find((e) => e.targetable && e.lane === this.r && e.x >= this.x - 10
        && e.x - e.halfW - this.x <= range && e.x < CONFIG.canvas.width);
      if (target) {
        this.charging = true;
        game.grid.remove(this);
        game.audio.play('charge');
      }
      return;
    }
    this.x += this.stat('chargeSpeed') * dt * (this.returning ? -1 : 1);
    this.attackAnim = 1;
    const trail = this.stat('trail');
    if (trail && this.x < CONFIG.grid.x + 900) {
      this.trailX = this.trailX ?? this.x;
      if (this.x - this.trailX > 60) { this.trailX = this.x; game.addFire(this.x, this.r, 48, trail.dps * this.damageMult, trail.time); }
    }
    if (Math.random() < 0.6) game.particles.dust(this.x - 30, this.y + 34, 1);
    if (this.level > 1 && Math.random() < 0.7) {
      game.particles.add({ x: this.x - 34, y: this.y + (Math.random() - 0.5) * 40, vx: -60, vy: -10, life: 0.5,
        size: 3, size2: 0.5, color: '#ffe07a', glow: true });
    }
    for (const e of game.enemies) {
      if (!e.targetable || e.lane !== this.r || this.hitSet.has(e)) continue;
      if (Math.abs(e.x - this.x) < e.halfW + 30) {
        this.hitSet.add(e);
        e.takeDamage(this.stat('damage') * this.damageMult, game);
        const kb = this.stat('knockback') || 0;
        if (kb) e.pushBack(kb);
        const stun = this.stat('stun') || 0;
        if (stun) e.applyStun(stun);
        game.addShake(3, 0.12);
      }
    }
    if (this.x > CONFIG.canvas.width + 80) {
      // Sleipnir da media vuelta y repite; los demás se marchan
      if (this.stat('returns') && !this.returning) { this.returning = true; this.hitSet.clear(); } else this.removed = true;
    }
    if (this.returning && this.x < 60) this.removed = true;
  }

  /** Efectos continuos que puede tener cualquier unidad o variante. */
  updatePassives(dt, game) {
    if (this.charmTimer > 0 || this.frozen || this.charging) return;

    // Cura a los vecinos
    const heal = this.stat('heal');
    if (heal) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = 1;
        for (const d of game.defenders) {
          if (d === this || !this.isNeighbour(d) || d.hp >= d.maxHp) continue;
          d.hp = Math.min(d.maxHp, d.hp + heal);
          game.particles.add({ x: d.x + (Math.random() - 0.5) * 30, y: d.y + 10, vx: 0, vy: -40, life: 0.7,
            size: 3, size2: 1, color: '#9dffb0', glow: true });
        }
      }
    }

    // Calor que quema a los enemigos cercanos
    const scorch = this.stat('scorch');
    if (scorch) {
      this.scorchTimer -= dt;
      if (this.scorchTimer <= 0) {
        this.scorchTimer = 0.5;
        for (const e of game.enemiesNear(this.x, this.r, scorch.radius, 1)) {
          e.takeDamage(scorch.dps * 0.5 * this.damageMult, game, { quiet: true });
          for (let i = 0; i < 4; i++) game.particles.spark(e.x + (Math.random() - 0.5) * 30, e.y + 20);
          this.attackAnim = 0.4;
        }
      }
    }

    // Rayo al enemigo más cercano
    const zap = this.stat('zap');
    if (zap) {
      this.zapTimer -= dt;
      if (this.zapTimer <= 0) {
        const e = game.nearestEnemy(this.x, this.r, 420, 1);
        this.zapTimer = e ? zap.every : 0.5;
        if (e) {
          this.attackAnim = 0.4;
          game.lightning(this.x, this.drawY - 44, e.x, e.y);
          e.takeDamage(zap.damage * this.damageMult, game);
        }
      }
    }

    // Nana que duerme enemigos
    const lull = this.stat('lull');
    if (lull) {
      this.lullTimer -= dt;
      if (this.lullTimer <= 0) {
        const e = game.nearestEnemy(this.x, this.r, 420, 1);
        this.lullTimer = e ? lull.every : 0.5;
        if (e) {
          this.attackAnim = 0.6;
          e.applyStun(lull.stun);
          game.noteTrail(this.x, this.drawY - 30, e.x, e.y - 30);
          game.audio.play('charm');
        }
      }
    }

    // Brasas extra
    const every = this.stat('emberEvery');
    if (every) {
      this.emberTimer -= dt;
      if (this.emberTimer <= 0) { this.emberTimer = every; game.spawnEmber(this.x, this.y, 'fire', this.stat('emberValue')); }
    }
  }

  isNeighbour(d) {
    return !d.dead && !d.charging && Math.abs(d.r - this.r) <= 1 && Math.abs(d.c - this.c) <= 1;
  }

  /** attacker: enemigo que golpea (para el daño de espinas del muro de hierro). */
  takeDamage(amount, game, attacker = null) {
    if (this.dead) return;
    this.hp -= amount;
    this.flash = CONFIG.combat.hitFlash;
    const thorns = this.stat('thorns') || 0;
    if (thorns && attacker && !attacker.dead) attacker.takeDamage(thorns * this.perks.damage, game);
    const slow = this.stat('biteSlow');
    if (slow && attacker && !attacker.dead) attacker.applySlow(slow);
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
    // Pedestal rúnico de las unidades mejoradas
    if (this.level > 1 && !this.dead) drawEliteBase(ctx, this.x, this.y + 34, this.animClock);

    let scale = 1.1;
    if (this.placeAnim > 0) scale *= 1 + Math.sin((1 - this.placeAnim / 0.25) * Math.PI) * 0.12;
    if (this.upgradeAnim > 0) scale *= 1 + Math.sin((1 - this.upgradeAnim) * Math.PI * 3) * 0.12 * this.upgradeAnim;
    if (this.cfg.kind === 'bomb') scale *= 1 + (1 - Math.max(0, this.fuse)) * 0.18 + Math.sin(this.animClock * 30) * 0.02;

    const anim = this.dead ? 'death' : (this.attackAnim > 0 ? 'attack' : 'idle');
    if (anim !== this.anim) { this.anim = anim; this.animStart = this.animClock; }
    const at = this.animClock - (this.animStart || 0);
    const size = 120;
    const state = {
      attack: this.attackAnim > 0, charging: this.charging, hpRatio: this.hp / this.maxHp,
      fuse: this.fuse, level: this.level, variant: this.variant, usesLeft: this.usesLeft, armed: this.armed >= (this.cfg.armTime || 0), flag: laneFlag(this.r),
    };
    // Sprite de la variante: "<tipo>_<variante>" en sprites.json
    const vName = `${this.type}_${this.variant}`;
    const spriteName = this.variant && game.sprites.has(vName) ? vName : this.type;
    const useSprite = this.level === 1 || spriteName !== this.type;

    const paint = (c, cx, cy) => {
      c.save();
      c.translate(cx, cy);
      c.scale(this.returning ? -scale : scale, scale);
      if (!useSprite || !game.sprites.draw(c, spriteName, anim, at, 0, 0, size)) {
        drawDefenderShape(c, this.type, 0, 0, this.animClock, state);
      }
      c.restore();
    };

    if (this.flash > 0) drawTinted(ctx, this.x, y, 170, game.k, '#ffffff', 0.75, paint);
    else if (this.upgradeAnim > 0.6) drawTinted(ctx, this.x, y, 170, game.k, '#ffe07a', (this.upgradeAnim - 0.6) * 2, paint);
    else paint(ctx, this.x, y);

    // Capa de hielo que crece con la escarcha
    if (this.frost > 1 && !this.dead) drawIce(ctx, this.x, y, this.frost, this.frozen, this.animClock);
    ctx.restore();

    if (!this.dead && this.level > 1 && this.cfg.kind !== 'platform') drawStar(ctx, this.x + 30, y - 40, this.animClock);
    if (!this.dead && this.charmTimer > 0) drawCharm(ctx, this.x, y - 46, this.animClock);
    if (!this.dead && this.cfg.kind !== 'bomb') {
      drawBar(ctx, this.x, y - 50, 50, this.hp / this.maxHp, this.level > 1 ? '#ffd24a' : '#7ee081');
    }
  }
}

/** Círculo de runas doradas bajo las unidades mejoradas. */
function drawEliteBase(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.32);
  const p = 0.6 + Math.sin(t * 3) * 0.25;
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 48);
  g.addColorStop(0, `rgba(255,210,80,${0.25 * p})`);
  g.addColorStop(1, 'rgba(255,190,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,214,90,${0.7 * p})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.stroke();
  ctx.rotate(t * 0.6);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    ctx.beginPath(); ctx.moveTo(34, -5); ctx.lineTo(40, 0); ctx.lineTo(34, 5); ctx.stroke();
  }
  ctx.restore();
}

/** Estrella de nivel (insignia de mejora). */
function drawStar(ctx, x, y, t) {
  const s = 1 + Math.sin(t * 4) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 4.5 : 10;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 10);
  g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#e0a020');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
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


/** Corazones y "Zzz" sobre un defensor hechizado por la huldra. */
function drawCharm(ctx, x, y, t) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const a = t * 3 + (i * TAU) / 3;
    const hx = x + Math.cos(a) * 20, hy = y + Math.sin(a) * 6;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 4);
    ctx.bezierCurveTo(hx - 8, hy - 2, hx - 4, hy - 8, hx, hy - 3);
    ctx.bezierCurveTo(hx + 4, hy - 8, hx + 8, hy - 2, hx, hy + 4);
    ctx.fillStyle = '#ff7ac0'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.font = "bold 16px 'Pirata One', serif";
  ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = INK;
  const zy = y - 14 - ((t * 12) % 10);
  ctx.strokeText('Zzz', x + 24, zy);
  ctx.fillStyle = '#ffd0ec';
  ctx.fillText('Zzz', x + 24, zy);
  ctx.restore();
}
