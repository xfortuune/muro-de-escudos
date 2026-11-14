import { CONFIG } from './config.js';
import { drawTinted } from './effects.js';
import { drawBar } from './defenders.js';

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

    const speedMult = this.slowMult * this.rage;
    const target = game.findBlockingDefender(this);

    if (target) {
      this.state = 'attack';
      this.biteTimer -= dt * speedMult;
      if (this.biteTimer <= 0) {
        this.biteTimer = this.biteInterval;
        target.takeDamage(this.cfg.dps * this.biteInterval, game);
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

    if (!this.dead && !this.isBoss && this.rising <= 0) {
      drawBar(ctx, this.x, this.y - (this.type === 'troll' ? 72 : 56), 46, this.hp / this.maxHp, '#ff9b6b');
    }
  }
}

// =====================================================================
//  Formas de sustitución de enemigos (miran a la izquierda)
// =====================================================================
function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(30,40,60,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 36, w, 7, 0, 0, TAU); ctx.fill();
}

function glowEyes(ctx, pts, color, r = 2.4) {
  ctx.save();
  ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.fillStyle = color;
  for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function draugrBody(ctx, x, y, t, st, skin = '#8fa58c', cloth = '#4f5f52') {
  const w = st.walking ? Math.sin(t * 5) : 0;
  // Piernas
  ctx.strokeStyle = '#3f4d42'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, y + 12); ctx.lineTo(x - 4 - w * 8, y + 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, y + 12); ctx.lineTo(x + 6 + w * 8, y + 34); ctx.stroke();
  // Torso
  ctx.fillStyle = cloth;
  ctx.beginPath(); ctx.roundRect(x - 13, y - 14, 28, 30, 6); ctx.fill();
  // Harapos
  ctx.fillStyle = '#3c473e';
  ctx.beginPath(); ctx.moveTo(x - 13, y + 14); ctx.lineTo(x - 8, y + 22); ctx.lineTo(x - 2, y + 14); ctx.lineTo(x + 4, y + 23); ctx.lineTo(x + 10, y + 14); ctx.fill();
  // Costillas
  ctx.strokeStyle = 'rgba(220,230,210,0.5)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 8, y - 6 + i * 6); ctx.lineTo(x + 6, y - 6 + i * 6); ctx.stroke(); }
  // Brazos (hacia delante)
  const swing = st.attacking ? Math.sin(t * 12) * 8 : Math.sin(t * 5 + 1) * 3;
  ctx.strokeStyle = skin; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 6, y - 8); ctx.lineTo(x - 30, y - 6 + swing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4, y - 6); ctx.lineTo(x - 24, y + 2 - swing); ctx.stroke();
  ctx.lineCap = 'butt';
  // Cabeza
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x - 4, y - 26, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2b3530';
  ctx.fillRect(x - 12, y - 18, 10, 3);
  // Casco oxidado
  ctx.fillStyle = '#6d5a48';
  ctx.beginPath(); ctx.arc(x - 4, y - 29, 12.5, Math.PI, TAU); ctx.fill();
  glowEyes(ctx, [[x - 11, y - 27], [x - 4, y - 27]], '#9ff6ff');
}

export function drawEnemyShape(ctx, type, x, y, t, st = {}) {
  switch (type) {
    case 'draugr':
      shadow(ctx, x, y, 22);
      draugrBody(ctx, x, y, t, st);
      break;

    case 'draugrEscudo':
      shadow(ctx, x, y, 24);
      draugrBody(ctx, x, y, t, st, '#86a083', '#55524a');
      if (!st.shieldBroken) {
        const sy = y + 2 + (st.walking ? Math.sin(t * 5) * 2 : 0);
        ctx.fillStyle = '#6b4a2e';
        ctx.beginPath(); ctx.arc(x - 24, sy, 24, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4c5d6e';
        ctx.beginPath(); ctx.arc(x - 24, sy, 20, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8b9299'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x - 24, sy, 22, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#a9b0b7';
        ctx.beginPath(); ctx.arc(x - 24, sy, 6, 0, TAU); ctx.fill();
        if ((st.hpRatio ?? 1) < 0.65) {
          ctx.strokeStyle = '#1e1e1e'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x - 38, sy - 12); ctx.lineTo(x - 26, sy - 2); ctx.lineTo(x - 30, sy + 12); ctx.stroke();
        }
      }
      break;

    case 'lobo': {
      shadow(ctx, x, y, 30);
      const r = st.walking ? Math.sin(t * 12) : 0;
      ctx.strokeStyle = '#3a3e48'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const [lx, ph] of [[-18, 0], [-8, Math.PI], [14, 0.6], [24, Math.PI + 0.6]]) {
        const a = Math.sin(ph) * r;
        ctx.beginPath(); ctx.moveTo(x + lx, y + 12); ctx.lineTo(x + lx + a * 10, y + 34); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      // Cola
      ctx.fillStyle = '#4a4f5a';
      ctx.beginPath(); ctx.moveTo(x + 30, y + 4); ctx.quadraticCurveTo(x + 52, y - 6 + r * 3, x + 50, y - 16); ctx.quadraticCurveTo(x + 44, y, x + 28, y + 12); ctx.fill();
      // Cuerpo
      ctx.beginPath(); ctx.ellipse(x + 4, y + 6, 32, 15, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#707785';
      ctx.beginPath(); ctx.ellipse(x + 2, y + 13, 22, 6, 0, 0, TAU); ctx.fill();
      // Cabeza
      const hb = st.attacking ? Math.sin(t * 14) * 4 : 0;
      ctx.fillStyle = '#4a4f5a';
      ctx.beginPath(); ctx.ellipse(x - 26, y - 4 + hb, 14, 11, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 34, y - 8 + hb); ctx.lineTo(x - 52, y - 1 + hb); ctx.lineTo(x - 34, y + 4 + hb); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 24, y - 12 + hb); ctx.lineTo(x - 20, y - 26 + hb); ctx.lineTo(x - 15, y - 10 + hb); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 32, y - 12 + hb); ctx.lineTo(x - 30, y - 25 + hb); ctx.lineTo(x - 24, y - 12 + hb); ctx.fill();
      ctx.fillStyle = '#eee';
      ctx.beginPath(); ctx.moveTo(x - 48, y + 1 + hb); ctx.lineTo(x - 46, y + 5 + hb); ctx.lineTo(x - 44, y + 1 + hb); ctx.fill();
      glowEyes(ctx, [[x - 31, y - 6 + hb]], '#ff4a3a', 2.2);
      break;
    }

    case 'troll': {
      shadow(ctx, x, y, 42);
      const w = st.walking ? Math.sin(t * 2.5) : 0;
      ctx.fillStyle = '#5f6168';
      ctx.fillRect(x - 18 + w * 4, y + 14, 16, 24);
      ctx.fillRect(x + 6 - w * 4, y + 14, 16, 24);
      // Cuerpo de roca
      ctx.fillStyle = '#7d7f86';
      ctx.beginPath(); ctx.ellipse(x + 4, y - 8, 40, 36, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6a6c73';
      ctx.beginPath(); ctx.ellipse(x + 18, y - 4, 22, 26, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b7a4a';
      ctx.beginPath(); ctx.ellipse(x - 6, y - 38, 18, 7, 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 22, y - 30, 10, 5, -0.3, 0, TAU); ctx.fill();
      // Cabeza
      ctx.fillStyle = '#8a8c93';
      ctx.beginPath(); ctx.arc(x - 26, y - 34, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5f6168';
      ctx.fillRect(x - 40, y - 26, 14, 5);
      glowEyes(ctx, [[x - 34, y - 37], [x - 26, y - 37]], '#ffd24a', 2.4);
      // Brazo y puño
      const sw = st.attacking ? Math.sin(t * 6) * 16 : 0;
      ctx.strokeStyle = '#7d7f86'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 18, y - 16); ctx.lineTo(x - 42, y + 2 + sw); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#6a6c73';
      ctx.beginPath(); ctx.arc(x - 46, y + 6 + sw, 13, 0, TAU); ctx.fill();
      break;
    }

    case 'bruja': {
      shadow(ctx, x, y, 22);
      const bob = Math.sin(t * 3) * 2;
      // Túnica encorvada
      ctx.fillStyle = '#3b3347';
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 18 + bob); ctx.quadraticCurveTo(x + 10, y - 26 + bob, x + 16, y - 6);
      ctx.lineTo(x + 22, y + 36); ctx.lineTo(x - 18, y + 36); ctx.closePath(); ctx.fill();
      // Collar de huesos
      ctx.fillStyle = '#e8e2d0';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(x - 10 + i * 5, y - 6 + Math.abs(i - 2) * -1.5 + bob, 1.8, 3, 0, 0, TAU); ctx.fill(); }
      // Capucha y cara
      ctx.fillStyle = '#2a2433';
      ctx.beginPath(); ctx.arc(x - 12, y - 22 + bob, 14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b8c9a8';
      ctx.beginPath(); ctx.arc(x - 16, y - 20 + bob, 8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 22, y - 20 + bob); ctx.lineTo(x - 29, y - 15 + bob); ctx.lineTo(x - 21, y - 16 + bob); ctx.fill();
      glowEyes(ctx, [[x - 19, y - 22 + bob]], '#7dff9a', 2);
      // Bastón con calavera
      ctx.strokeStyle = '#d8d0b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 28, y + 36); ctx.lineTo(x - 28, y - 34); ctx.stroke();
      ctx.fillStyle = '#efe9d8';
      ctx.beginPath(); ctx.arc(x - 28, y - 40, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.fillRect(x - 32, y - 42, 3, 3); ctx.fillRect(x - 26, y - 42, 3, 3);
      if (st.cast) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x - 28, y - 40, 2, x - 28, y - 40, 34);
        g.addColorStop(0, 'rgba(140,255,160,0.9)'); g.addColorStop(1, 'rgba(60,255,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x - 28, y - 40, 34, 0, TAU); ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'nokk': {
      const s = Math.sin(t * 3);
      // Cuerpo de agua
      const g = ctx.createLinearGradient(0, y - 34, 0, y + 34);
      g.addColorStop(0, 'rgba(90,210,210,0.95)');
      g.addColorStop(1, 'rgba(40,130,170,0.15)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 16);
      ctx.quadraticCurveTo(x - 22, y + 10, x - 26 + s * 4, y + 34);
      ctx.lineTo(x + 26 - s * 4, y + 34);
      ctx.quadraticCurveTo(x + 22, y + 10, x + 16, y - 16);
      ctx.closePath(); ctx.fill();
      // Cabello de algas
      ctx.strokeStyle = '#2f6b5a'; ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(x - 4 + i * 4, y - 36);
        ctx.quadraticCurveTo(x + 14 + i * 3, y - 20 + s * 4, x + 10 + i * 4, y + 4); ctx.stroke();
      }
      // Cabeza
      ctx.fillStyle = '#5fc9c4';
      ctx.beginPath(); ctx.arc(x - 2, y - 26, 12, 0, TAU); ctx.fill();
      glowEyes(ctx, [[x - 9, y - 27], [x - 2, y - 27]], '#e8ffff', 2.2);
      // Brazos
      ctx.strokeStyle = 'rgba(90,210,210,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      const sw = st.attacking ? Math.sin(t * 10) * 8 : s * 3;
      ctx.beginPath(); ctx.moveTo(x - 10, y - 8); ctx.quadraticCurveTo(x - 24, y - 12, x - 32, y - 4 + sw); ctx.stroke();
      ctx.lineCap = 'butt';
      // Ondas
      ctx.strokeStyle = 'rgba(220,245,255,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y + 32, 30 + s * 3, 6, 0, 0, TAU); ctx.stroke();
      break;
    }

    case 'gigante': {
      // (x, y) = pies del gigante; mide ~230 px
      const w = st.walking ? Math.sin(t * 1.6) : 0;
      ctx.fillStyle = 'rgba(30,40,60,0.3)';
      ctx.beginPath(); ctx.ellipse(x, y + 36, 70, 12, 0, 0, TAU); ctx.fill();
      // Aura de furia
      if (st.enraged) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const a = ctx.createRadialGradient(x, y - 90, 20, x, y - 90, 150);
        a.addColorStop(0, `rgba(255,80,60,${0.25 + Math.sin(t * 6) * 0.1})`); a.addColorStop(1, 'rgba(255,60,40,0)');
        ctx.fillStyle = a; ctx.beginPath(); ctx.arc(x, y - 90, 150, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // Piernas
      ctx.fillStyle = '#6fa8cf';
      ctx.fillRect(x - 32 + w * 6, y - 40, 26, 76);
      ctx.fillRect(x + 8 - w * 6, y - 40, 26, 76);
      ctx.fillStyle = '#4f86ad';
      ctx.fillRect(x - 36 + w * 6, y + 26, 32, 12);
      ctx.fillRect(x + 4 - w * 6, y + 26, 32, 12);
      // Torso
      const tg = ctx.createLinearGradient(x - 60, 0, x + 60, 0);
      tg.addColorStop(0, '#d9f3ff'); tg.addColorStop(0.5, '#9fd3f0'); tg.addColorStop(1, '#5d9cc4');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(x - 52, y - 150); ctx.lineTo(x + 56, y - 150); ctx.lineTo(x + 42, y - 36); ctx.lineTo(x - 40, y - 36); ctx.closePath();
      ctx.fill();
      // Cinturón de piel
      ctx.fillStyle = '#5a4a6a';
      ctx.fillRect(x - 42, y - 54, 86, 16);
      // Brazos
      const slam = st.slam ? -50 : 0;
      ctx.fillStyle = '#8cc6e8';
      ctx.save();
      ctx.translate(x - 50, y - 140);
      ctx.rotate(0.35 + (st.attacking || st.slam ? Math.sin(t * 5) * 0.4 : 0) + slam * 0.01);
      ctx.fillRect(-14, 0, 28, 100);
      ctx.fillStyle = '#b8e4fa';
      ctx.beginPath(); ctx.arc(0, 104, 20, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#6fa8cf';
      ctx.fillRect(x + 46, y - 140, 24, 90);
      // Cabeza
      ctx.fillStyle = '#c4e9fb';
      ctx.beginPath(); ctx.arc(x - 4, y - 172, 26, 0, TAU); ctx.fill();
      // Barba de carámbanos
      ctx.fillStyle = '#e8f8ff';
      for (let i = 0; i < 6; i++) {
        const bx = x - 26 + i * 8;
        ctx.beginPath(); ctx.moveTo(bx, y - 160); ctx.lineTo(bx + 4, y - 128 - (i % 2) * 10); ctx.lineTo(bx + 8, y - 160); ctx.fill();
      }
      // Corona de hielo
      ctx.fillStyle = '#eafaff';
      for (let i = 0; i < 5; i++) {
        const cx = x - 24 + i * 11;
        ctx.beginPath(); ctx.moveTo(cx, y - 190); ctx.lineTo(cx + 5, y - 214 - (i === 2 ? 12 : 0)); ctx.lineTo(cx + 10, y - 190); ctx.fill();
      }
      glowEyes(ctx, [[x - 14, y - 176], [x + 2, y - 176]], st.enraged ? '#ff3a2a' : '#e8ffff', 4);
      break;
    }

    default:
      ctx.fillStyle = CONFIG.enemies[type]?.color || '#7d9479';
      ctx.fillRect(x - 25, y - 35, 50, 70);
  }
}
