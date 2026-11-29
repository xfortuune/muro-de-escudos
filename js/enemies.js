import { CONFIG } from './config.js';
import { drawTinted } from './effects.js';
import { drawBar } from './defenders.js';
import { drawEnemyShape } from './art-enemies.js';

export { drawEnemyShape };

const TAU = Math.PI * 2;

// =====================================================================
//  Clase Enemy (criaturas del folclore nórdico)
//  Comportamientos especiales según la configuración:
//    shieldBelow (troll con escudo), holdCol + charm (huldra),
//    jumps (nisse), burrow (lindorm), flying (mara),
//    auraRange (fossegrim), boss (gigante de hielo)
// =====================================================================
export class Enemy {
  constructor(type, lane, x, game) {
    this.type = type;
    this.cfg = CONFIG.enemies[type];
    this.lane = lane;
    this.x = x;
    this.y = game.grid.laneY(lane);
    this.hp = this.maxHp = this.cfg.hp;

    this.state = 'walk';
    this.biteInterval = this.cfg.biteInterval || CONFIG.combat.enemyBiteInterval;
    this.biteTimer = this.biteInterval;
    this.slowTimer = 0;
    this.stunTimer = 0;
    this.musicBuff = 1;
    this.flash = 0;
    this.animClock = Math.random() * 3;
    this.anim = 'walk';
    this.animStart = 0;

    this.dead = false;
    this.deathTime = 0;
    this.removed = false;
    this.rising = 0; // aparición desde el suelo (invocados por el jefe)

    this.shieldBroken = false;
    this.castAnim = 0;
    this.castTimer = this.cfg.charmInterval ? this.cfg.charmInterval * 0.5 : 0;
    this.jumpsLeft = this.cfg.jumps || 0;
    this.jump = null;
    this.underground = !!this.cfg.burrow;
    this.noteTimer = 0;

    if (this.cfg.boss) {
      this.freezeTimer = this.cfg.freezeInterval;
      this.summonTimer = this.cfg.summonInterval;
      this.enraged = false;
      this.slamAnim = 0;
    }
  }

  get halfW() { return this.cfg.width / 2; }
  get isBoss() { return !!this.cfg.boss; }
  get rage() { return this.enraged ? this.cfg.enrageMult : 1; }
  get slowMult() { return this.slowTimer > 0 ? 0.5 : 1; }
  /** ¿Se le puede disparar? (no si está bajo tierra o saliendo del suelo) */
  get targetable() { return !this.dead && this.rising <= 0 && !this.underground; }
  /** ¿Le bloquean los defensores? (la mara vuela; el nisse en pleno salto tampoco) */
  get blockable() { return !this.cfg.flying && !this.jump; }

  update(dt, game) {
    this.animClock += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.castAnim > 0) this.castAnim -= dt;
    if (this.slamAnim > 0) this.slamAnim -= dt;

    if (this.dead) {
      this.deathTime += dt;
      if (this.deathTime > CONFIG.combat.deathFade) this.removed = true;
      return;
    }
    if (this.rising > 0) { this.rising -= dt; return; }
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.state = 'idle';
      return;
    }

    const speedMult = this.slowMult * this.rage * this.musicBuff;

    // Salto del nisse en curso
    if (this.jump) {
      const j = this.jump;
      j.t += dt / j.dur;
      this.x = j.from + (j.to - j.from) * Math.min(1, j.t);
      if (j.t >= 1) { this.jump = null; game.particles.dust(this.x, this.y + 30, 8); }
      return;
    }

    const target = this.blockable ? game.findBlockingDefender(this) : null;

    // Lindorm: sale a la superficie al topar con un defensor o al acercarse al salón
    if (this.underground) {
      if (target || this.x <= game.grid.x + this.cfg.surfaceCol * CONFIG.grid.cell) {
        this.underground = false;
        this.stunTimer = 0.5;
        this.castAnim = 0.5;
        game.particles.dust(this.x, this.y + 20, 22, '#8a6a4a');
        game.particles.dust(this.x, this.y + 20, 10);
        game.addShake(4, 0.25);
        game.audio.play('burrow');
        return;
      }
      this.state = 'walk';
      this.x -= this.cfg.speed * speedMult * dt;
      if (Math.random() < 0.3) game.particles.dust(this.x + 10, this.y + 30, 1, '#8a6a4a');
      return;
    }

    // Nisse: salta por encima del primer defensor
    if (target && this.jumpsLeft > 0) {
      this.jumpsLeft--;
      this.jump = { t: 0, dur: 0.7, from: this.x, to: target.x - 70 };
      game.audio.play('jump');
      return;
    }

    if (target) {
      this.state = 'attack';
      this.biteTimer -= dt * speedMult;
      if (this.biteTimer <= 0) {
        this.biteTimer = this.biteInterval;
        if (this.cfg.dps > 0) target.takeDamage(this.cfg.dps * this.biteInterval, game, this);
        if (this.isBoss) { this.slamAnim = 0.4; game.addShake(5, 0.2); }
        else if (this.cfg.shakeOnHit) game.addShake(this.cfg.shakeOnHit, 0.1);
      }
    } else if (this.cfg.holdCol && this.x <= game.grid.x + this.cfg.holdCol * CONFIG.grid.cell) {
      this.state = 'idle';
    } else {
      this.state = 'walk';
      this.x -= this.cfg.speed * speedMult * dt;
    }

    if (this.cfg.charmInterval) this.updateCharm(dt, game);
    if (this.cfg.auraRange) this.updateMusic(dt, game);
    if (this.isBoss) this.updateBoss(dt, game);
  }

  /** Huldra: hechiza (duerme) al defensor más cercano. */
  updateCharm(dt, game) {
    if (this.x > CONFIG.canvas.width - 20) return;
    this.castTimer -= dt;
    if (this.castTimer > 0) return;
    let best = null, bd = Infinity;
    for (const d of game.defenders) {
      if (d.dead || d.charging || d.charmTimer > 0 || d.cfg.kind === 'platform' || d.cfg.kind === 'bomb') continue;
      if (Math.abs(d.r - this.lane) > 1 || d.x > this.x) continue;
      const dist = Math.hypot(d.x - this.x, (d.r - this.lane) * CONFIG.grid.cell);
      if (dist <= this.cfg.charmRange && dist < bd) { best = d; bd = dist; }
    }
    if (best) {
      game.charmDefender(best, this);
      this.castAnim = 0.8;
      this.castTimer = this.cfg.charmInterval;
    } else {
      this.castTimer = 1;
    }
  }

  /** Fossegrim: notas musicales (el efecto de aura lo aplica Game). */
  updateMusic(dt, game) {
    this.noteTimer -= dt;
    if (this.noteTimer > 0) return;
    this.noteTimer = 0.35;
    game.particles.add({
      x: this.x - 20 + Math.random() * 30, y: this.y - 40, vx: (Math.random() - 0.5) * 40, vy: -45,
      life: 1.2, size: 4, size2: 2, color: Math.random() < 0.5 ? '#bfe9ff' : '#ffe07a', glow: true,
    });
  }

  updateBoss(dt, game) {
    if (this.x > CONFIG.canvas.width - 40) return; // aún no ha entrado
    const k = this.rage;
    this.freezeTimer -= dt * k;
    this.summonTimer -= dt * k;
    if (this.freezeTimer <= 0) {
      this.freezeTimer = this.cfg.freezeInterval;
      this.slamAnim = 0.6;
      game.freezeRandomLane();
    }
    if (this.summonTimer <= 0) {
      this.summonTimer = this.cfg.summonInterval;
      this.castAnim = 0.8;
      game.bossSummon(this);
    }
  }

  takeDamage(amount, game) {
    if (this.dead || this.rising > 0) return;
    this.hp -= amount;
    this.flash = CONFIG.combat.hitFlash;
    game.floatText(this.x + (Math.random() - 0.5) * 16, this.y - (this.isBoss ? 150 : 52), Math.round(amount), '#ffe08a');

    if (this.cfg.shieldBelow && !this.shieldBroken && this.hp < this.cfg.shieldBelow) {
      this.shieldBroken = true;
      game.particles.splinters(this.x - 22, this.y, '#8a6a4a', 18);
      game.particles.splinters(this.x - 22, this.y, '#5f7a3a', 6);
      game.audio.play('shieldBreak');
    }
    if (this.isBoss && !this.enraged && this.hp <= this.maxHp * this.cfg.enrageAt) {
      this.enraged = true;
      game.bossEnrage(this);
    }
    if (this.hp <= 0) game.killEnemy(this);
  }

  applySlow(duration) {
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  /** Aturdimiento (reno de Odín). El jefe solo se aturde la mitad. */
  applyStun(duration) {
    this.stunTimer = Math.max(this.stunTimer || 0, this.isBoss ? duration * 0.5 : duration);
  }

  /** Nombre del sprite (el troll con escudo usa el del troll normal al romperlo). */
  get spriteName() {
    if (this.type === 'trollEscudo' && this.shieldBroken) return 'skogstroll';
    return this.type;
  }

  draw(ctx, game) {
    const fade = CONFIG.combat.deathFade;

    // Lindorm bajo tierra: solo se ve el montículo que avanza
    if (this.underground && !this.dead) {
      drawBurrow(ctx, this.x, this.y + 26, this.animClock);
      return;
    }

    ctx.save();
    let yOff = 0;
    if (this.dead) {
      const k = this.deathTime / fade;
      ctx.globalAlpha = Math.max(0, 1 - k);
      yOff = k * 12;
    }
    if (this.rising > 0) {
      yOff = this.rising * 60;
      ctx.beginPath();
      ctx.rect(this.x - 100, this.y - 200, 200, 240);
      ctx.clip();
    }
    if (this.jump) yOff -= Math.sin(Math.min(1, this.jump.t) * Math.PI) * 70;
    if (this.cfg.flying) yOff -= 26 + Math.sin(this.animClock * 3) * 6;

    const anim = this.dead ? 'death'
      : (this.castAnim > 0 || this.slamAnim > 0 || this.state === 'attack') ? 'attack'
        : this.state === 'idle' ? 'idle' : 'walk';
    if (anim !== this.anim) { this.anim = anim; this.animStart = this.animClock; }
    const at = this.animClock - this.animStart;
    const size = this.cfg.drawSize;
    const animRate = this.slowMult * this.musicBuff;
    const st = {
      walking: this.state === 'walk' && !this.dead,
      attacking: this.state === 'attack',
      jumping: !!this.jump,
      cast: this.castAnim > 0,
      slam: this.slamAnim > 0,
      shieldBroken: this.shieldBroken,
      enraged: this.enraged,
      hpRatio: this.hp / this.maxHp,
    };
    // El gigante se dibuja más arriba (sus pies en el carril)
    const cy = this.isBoss ? this.y - size / 2 + 45 : this.y;

    // Sombra en el suelo de los que van por el aire
    if ((this.cfg.flying || this.jump) && !this.dead) {
      ctx.fillStyle = 'rgba(20,30,50,0.25)';
      ctx.beginPath(); ctx.ellipse(this.x, this.y + 36, 22, 6, 0, 0, TAU); ctx.fill();
    }

    const paint = (c, px, py) => {
      c.save();
      c.translate(px, py);
      if (!this.isBoss) c.scale(1.1, 1.1);
      if (!game.sprites.draw(c, this.spriteName, anim, at * animRate, 0, 0, size)) {
        drawEnemyShape(c, this.type, 0, this.isBoss ? size / 2 - 45 : 0, this.animClock * animRate, st);
      }
      c.restore();
    };

    const tintSize = size + 40;
    if (this.flash > 0) drawTinted(ctx, this.x, cy + yOff, tintSize, game.k, '#ffffff', 0.75, paint);
    else if (this.slowTimer > 0) drawTinted(ctx, this.x, cy + yOff, tintSize, game.k, '#5ab8ff', 0.45, paint);
    else paint(ctx, this.x, cy + yOff);

    ctx.restore();

    // Aura musical del fossegrim
    if (this.cfg.auraRange && !this.dead) {
      ctx.save();
      ctx.globalAlpha = 0.18 + Math.sin(this.animClock * 4) * 0.06;
      ctx.strokeStyle = '#ffe07a';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(this.x, this.y + 30, this.cfg.auraRange, 40, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    // Estrellitas de aturdimiento
    if (!this.dead && this.stunTimer > 0) {
      const hy = this.isBoss ? this.y - 230 : this.y - 66;
      for (let i = 0; i < 3; i++) {
        const a = this.animClock * 6 + (i * Math.PI * 2) / 3;
        const sx = this.x + Math.cos(a) * 18, sy = hy + Math.sin(a) * 5;
        ctx.fillStyle = '#ffe07a';
        ctx.strokeStyle = '#2a1a12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 2.5 : 6, b = -Math.PI / 2 + (k * Math.PI) / 5;
          ctx.lineTo(sx + Math.cos(b) * r, sy + Math.sin(b) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }

    if (!this.dead && !this.isBoss && this.rising <= 0) {
      const top = this.type === 'bergtroll' ? 72 : this.cfg.flying ? 88 : 56;
      drawBar(ctx, this.x, this.y - top + (this.jump ? yOff : 0), 46, this.hp / this.maxHp, '#ff9b6b');
    }
  }
}

/** Montículo de tierra que avanza (lindorm bajo tierra). */
function drawBurrow(ctx, x, y, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,30,50,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 8, 40, 8, 0, 0, TAU); ctx.fill();
  const bump = Math.sin(t * 8) * 2;
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 8);
  ctx.quadraticCurveTo(x - 20, y - 14 - bump, x, y - 10 + bump);
  ctx.quadraticCurveTo(x + 22, y - 16 - bump, x + 40, y + 8);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - 16, 0, y + 8);
  g.addColorStop(0, '#f6fbff'); g.addColorStop(0.35, '#a88a64'); g.addColorStop(1, '#6a4e32');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 2.5; ctx.stroke();
  // Púas de la espalda asomando
  for (let i = 0; i < 4; i++) {
    const px = x - 18 + i * 12, py = y - 10 + Math.sin(t * 8 + i) * 2;
    ctx.beginPath(); ctx.moveTo(px - 4, py + 2); ctx.lineTo(px, py - 8); ctx.lineTo(px + 4, py + 2); ctx.closePath();
    ctx.fillStyle = '#5f8a3a'; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
