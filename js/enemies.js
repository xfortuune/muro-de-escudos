import { CONFIG } from './config.js';
import { drawTinted } from './effects.js';
import { drawBar } from './defenders.js';
import { drawEnemyShape } from './art-enemies.js';

export { drawEnemyShape };

const TAU = Math.PI * 2;

// =====================================================================
//  Clase Enemy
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
    this.flash = 0;
    this.animClock = Math.random() * 3;
    this.anim = 'walk';
    this.animStart = 0;

    this.dead = false;
    this.deathTime = 0;
    this.removed = false;
    this.stunTimer = 0;
    this.rising = 0; // animación de resurrección

    this.shieldBroken = false;
    this.resurrections = 0;
    this.castTimer = this.cfg.resurrectInterval || 0;
    this.castAnim = 0;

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

    const speedMult = this.slowMult * this.rage;
    const target = game.findBlockingDefender(this);

    if (target) {
      this.state = 'attack';
      this.biteTimer -= dt * speedMult;
      if (this.biteTimer <= 0) {
        this.biteTimer = this.biteInterval;
        target.takeDamage(this.cfg.dps * this.biteInterval, game, this);
        if (this.isBoss) { this.slamAnim = 0.4; game.addShake(5, 0.2); }
        else if (this.cfg.shakeOnHit) game.addShake(this.cfg.shakeOnHit, 0.1);
      }
    } else if (this.type === 'bruja' && this.x <= game.grid.x + this.cfg.holdCol * CONFIG.grid.cell) {
      this.state = 'idle';
    } else {
      this.state = 'walk';
      this.x -= this.cfg.speed * speedMult * dt;
    }

    if (this.type === 'bruja') this.updateWitch(dt, game);
    if (this.isBoss) this.updateBoss(dt, game);
  }

  updateWitch(dt, game) {
    if (this.resurrections >= this.cfg.maxResurrections || this.x > CONFIG.canvas.width - 20) return;
    this.castTimer -= dt;
    if (this.castTimer > 0) return;
    const corpse = game.findCorpse(this.x, this.lane, this.cfg.resurrectRange);
    if (corpse) {
      game.resurrect(corpse, this);
      this.resurrections++;
      this.castAnim = 0.8;
      this.castTimer = this.cfg.resurrectInterval;
    } else {
      this.castTimer = 1; // vuelve a buscar en 1 s
    }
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

    if (this.type === 'draugrEscudo' && !this.shieldBroken && this.hp < this.cfg.shieldBelow) {
      this.shieldBroken = true;
      game.particles.splinters(this.x - 22, this.y, '#8a6a4a', 18);
      game.particles.splinters(this.x - 22, this.y, '#9aa3ad', 6);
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

  /** Nombre del sprite (el draugr con escudo usa el del draugr normal al romperlo). */
  get spriteName() {
    if (this.type === 'draugrEscudo' && this.shieldBroken) return 'draugr';
    return this.type;
  }

  draw(ctx, game) {
    const fade = CONFIG.combat.deathFade;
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

    const anim = this.dead ? 'death'
      : (this.castAnim > 0 || this.slamAnim > 0 || this.state === 'attack') ? 'attack'
        : this.state === 'idle' ? 'idle' : 'walk';
    if (anim !== this.anim) { this.anim = anim; this.animStart = this.animClock; }
    const at = this.animClock - this.animStart;
    const size = this.cfg.drawSize;
    const animRate = this.slowMult;
    const st = {
      walking: this.state === 'walk' && !this.dead,
      attacking: this.state === 'attack',
      cast: this.castAnim > 0,
      slam: this.slamAnim > 0,
      shieldBroken: this.shieldBroken,
      enraged: this.enraged,
      hpRatio: this.hp / this.maxHp,
    };
    // El gigante se dibuja más arriba (sus pies en el carril)
    const cy = this.isBoss ? this.y - size / 2 + 45 : this.y;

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
      drawBar(ctx, this.x, this.y - (this.type === 'troll' ? 72 : 56), 46, this.hp / this.maxHp, '#ff9b6b');
    }
  }
}

