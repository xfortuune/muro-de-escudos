import { CONFIG } from './config.js';
import { drawTinted } from './effects.js';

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

    let scale = 1;
    if (this.placeAnim > 0) scale = 1 + Math.sin((1 - this.placeAnim / 0.25) * Math.PI) * 0.12;
    if (this.cfg.kind === 'bomb') scale = 1 + (1 - Math.max(0, this.fuse)) * 0.18 + Math.sin(this.animClock * 30) * 0.02;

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
  ctx.fillStyle = 'rgba(10,15,25,0.65)';
  ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
  ctx.fillStyle = ratio > 0.35 ? color : '#ff6b5a';
  ctx.fillRect(x - w / 2, y, w * ratio, 4);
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
  ctx.strokeStyle = 'rgba(235,250,255,0.8)';
  ctx.lineWidth = 1.5;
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

function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(30,40,60,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 36, w, 7, 0, 0, TAU); ctx.fill();
}

function flame(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 1.1, y - h * 0.55, x, y - h);
  ctx.quadraticCurveTo(x + w * 1.1, y - h * 0.55, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.6, x - w, y);
  ctx.fill();
}

/** Cuerpo vikingo genérico (mirando a la derecha). */
function viking(ctx, x, y, o) {
  // Piernas
  ctx.fillStyle = '#3b2f2a';
  ctx.fillRect(x - 11, y + 14, 8, 22);
  ctx.fillRect(x + 3, y + 14, 8, 22);
  ctx.fillStyle = '#2a1f1a';
  ctx.fillRect(x - 13, y + 32, 11, 5);
  ctx.fillRect(x + 2, y + 32, 11, 5);
  // Capa
  if (o.cloak) {
    ctx.fillStyle = o.cloak;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 12); ctx.lineTo(x - 22, y + 26); ctx.lineTo(x - 4, y + 22); ctx.closePath();
    ctx.fill();
  }
  // Torso
  ctx.fillStyle = o.tunic;
  ctx.beginPath(); ctx.roundRect(x - 16, y - 13, 32, 33, 7); ctx.fill();
  ctx.fillStyle = '#2b1d14';
  ctx.fillRect(x - 16, y + 7, 32, 4);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(x - 3, y + 6, 6, 6);
  // Cabeza
  ctx.fillStyle = '#e8c19a';
  ctx.beginPath(); ctx.arc(x, y - 24, 12, 0, TAU); ctx.fill();
  // Barba
  ctx.fillStyle = o.beard || '#c98b3c';
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 23); ctx.lineTo(x + 11, y - 23); ctx.lineTo(x + 3, y - 4); ctx.lineTo(x - 3, y - 4);
  ctx.closePath(); ctx.fill();
  // Ojos
  ctx.fillStyle = '#1b1b1b';
  ctx.fillRect(x + 2, y - 27, 3, 3);
  ctx.fillRect(x + 8, y - 27, 2, 3);
  // Casco
  if (o.helm !== false) {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath(); ctx.arc(x, y - 27, 13, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = '#7b848e';
    ctx.fillRect(x - 13, y - 28, 26, 3);
    ctx.fillRect(x + 4, y - 28, 3, 9);
  }
}

// =====================================================================
//  Formas de sustitución (se usan si falta el sprite)
// =====================================================================
export function drawDefenderShape(ctx, type, x, y, t, st = {}) {
  switch (type) {
    case 'hoguera': {
      shadow(ctx, x, y, 34);
      // Piedras
      ctx.fillStyle = '#6b7380';
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 30, y + 28 - Math.sin(a) * 6, 9, 6, 0, 0, TAU); ctx.fill();
      }
      // Troncos
      ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 24, y + 28); ctx.lineTo(x + 18, y + 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 24, y + 28); ctx.lineTo(x - 18, y + 12); ctx.stroke();
      ctx.lineCap = 'butt';
      // Llamas
      const f = Math.sin(t * 11) * 4, g = Math.cos(t * 8) * 3;
      const boost = st.attack ? 8 : 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 55);
      glow.addColorStop(0, 'rgba(255,170,60,0.55)');
      glow.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 55, 0, TAU); ctx.fill();
      ctx.restore();
      flame(ctx, x, y + 22, 22, 58 + f + boost, '#e8742a');
      flame(ctx, x - 6 + g * 0.5, y + 22, 14, 42 - f + boost, '#ffae3c');
      flame(ctx, x + 2, y + 22, 8, 26 + g + boost, '#fff1a8');
      break;
    }
    case 'arquero': {
      shadow(ctx, x, y, 22);
      viking(ctx, x - 4, y, { tunic: '#7a4b2a', cloak: '#3f5a3a', beard: '#b07a3a' });
      // Arco
      const pull = st.attack ? 0 : 6;
      ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x + 4, y - 4, 26, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.2;
      const ty = y - 4 - Math.sin(1.15) * 26, by = y - 4 + Math.sin(1.15) * 26, sx = x + 4 + Math.cos(1.15) * 26;
      ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(x + 4 + pull, y - 4); ctx.lineTo(sx, by); ctx.stroke();
      if (!st.attack) {
        ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 4 + pull, y - 4); ctx.lineTo(x + 40, y - 4); ctx.stroke();
        ctx.fillStyle = '#9aa3ad';
        ctx.beginPath(); ctx.moveTo(x + 44, y - 4); ctx.lineTo(x + 38, y - 8); ctx.lineTo(x + 38, y); ctx.fill();
      }
      // Carcaj
      ctx.fillStyle = '#4a2d18';
      ctx.fillRect(x - 24, y - 16, 8, 26);
      break;
    }
    case 'muro': {
      shadow(ctx, x, y, 38);
      const hp = st.hpRatio ?? 1;
      const shields = [[-14, -14, '#b03a2e'], [12, -4, '#2e5c8a'], [-10, 18, '#c9a227'], [16, 22, '#2f6b3a']];
      for (const [dx, dy, col] of shields) {
        ctx.fillStyle = '#6b4529';
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 24, 0, TAU); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 20, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.arc(x + dx, y + dy, 20, -Math.PI / 2, 0); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.arc(x + dx, y + dy, 20, Math.PI / 2, Math.PI); ctx.fill();
        ctx.fillStyle = '#c0c6cc';
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 6, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8a8f99'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 22, 0, TAU); ctx.stroke();
      }
      if (hp < 0.66) {
        ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 20, y - 26); ctx.lineTo(x - 10, y - 12); ctx.lineTo(x - 16, y - 2); ctx.stroke();
      }
      if (hp < 0.33) {
        ctx.beginPath(); ctx.moveTo(x + 22, y + 6); ctx.lineTo(x + 10, y + 20); ctx.lineTo(x + 18, y + 34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 2, y + 8); ctx.lineTo(x - 12, y + 24); ctx.stroke();
      }
      break;
    }
    case 'lanzador': {
      shadow(ctx, x, y, 22);
      viking(ctx, x - 4, y, { tunic: '#a0522d', cloak: '#6b2a1e', beard: '#d0662b' });
      const ang = st.attack ? 0.9 : -0.7 + Math.sin(t * 2) * 0.05;
      ctx.save();
      ctx.translate(x + 10, y - 4);
      ctx.rotate(ang);
      ctx.strokeStyle = '#6b4529'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -32); ctx.stroke();
      ctx.fillStyle = '#b8c0c8';
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(16, -36, 16, -22); ctx.lineTo(0, -24); ctx.fill();
      ctx.restore();
      // Hachas de repuesto en el cinto
      ctx.fillStyle = '#b8c0c8';
      ctx.beginPath(); ctx.moveTo(x - 20, y + 8); ctx.lineTo(x - 28, y + 4); ctx.lineTo(x - 28, y + 16); ctx.fill();
      break;
    }
    case 'volva': {
      shadow(ctx, x, y, 24);
      // Túnica
      ctx.fillStyle = '#4b3c7a';
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 20); ctx.lineTo(x + 6, y - 20); ctx.lineTo(x + 22, y + 36); ctx.lineTo(x - 22, y + 36);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6c5aa8';
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 14); ctx.lineTo(x + 4, y - 14); ctx.lineTo(x + 12, y + 36); ctx.lineTo(x - 12, y + 36);
      ctx.closePath(); ctx.fill();
      // Collar de cuentas
      ctx.fillStyle = '#c9a227';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 5, y - 8 + Math.abs(i) * -1.5, 2, 0, TAU); ctx.fill(); }
      // Capucha y cara
      ctx.fillStyle = '#3a2d5e';
      ctx.beginPath(); ctx.arc(x, y - 24, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8d2b8';
      ctx.beginPath(); ctx.arc(x + 3, y - 22, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8fd4ff';
      ctx.fillRect(x + 4, y - 25, 2, 2); ctx.fillRect(x + 9, y - 25, 2, 2);
      // Bastón
      ctx.strokeStyle = '#6b4529'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x + 24, y + 36); ctx.lineTo(x + 24, y - 34); ctx.stroke();
      const glowR = st.attack ? 20 : 12 + Math.sin(t * 4) * 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(x + 24, y - 40, 1, x + 24, y - 40, glowR);
      gg.addColorStop(0, 'rgba(200,240,255,0.95)');
      gg.addColorStop(1, 'rgba(80,170,255,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(x + 24, y - 40, glowR, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath(); ctx.moveTo(x + 24, y - 48); ctx.lineTo(x + 29, y - 40); ctx.lineTo(x + 24, y - 32); ctx.lineTo(x + 19, y - 40); ctx.fill();
      break;
    }
    case 'barril': {
      shadow(ctx, x, y, 28);
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.ellipse(x, y + 4, 28, 34, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6b4320'; ctx.lineWidth = 2;
      for (const dx of [-14, 0, 14]) { ctx.beginPath(); ctx.ellipse(x + dx * 0.9, y + 4, 3, 33, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = '#3a2a1e';
      ctx.fillRect(x - 27, y - 14, 54, 5);
      ctx.fillRect(x - 27, y + 20, 54, 5);
      ctx.fillStyle = '#c9a227';
      ctx.font = 'bold 16px serif'; ctx.textAlign = 'center';
      ctx.fillText('ᛗ', x, y + 10);
      // Mecha
      ctx.strokeStyle = '#d8c39a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.quadraticCurveTo(x + 8, y - 40, x + 4, y - 46); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const s = 6 + Math.sin(t * 40) * 3;
      const sg = ctx.createRadialGradient(x + 4, y - 47, 0, x + 4, y - 47, s * 2);
      sg.addColorStop(0, 'rgba(255,240,180,1)'); sg.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x + 4, y - 47, s * 2, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'reno': {
      shadow(ctx, x, y, 34);
      const run = st.charging ? Math.sin(t * 22) * 0.6 : 0;
      // Patas
      ctx.strokeStyle = '#5a4128'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const [lx, ph] of [[-20, 0], [-10, Math.PI], [14, 0.5], [22, Math.PI + 0.5]]) {
        const a = Math.sin(ph) * run;
        ctx.beginPath(); ctx.moveTo(x + lx, y + 10); ctx.lineTo(x + lx + Math.sin(a) * 12, y + 34); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      // Cuerpo
      ctx.fillStyle = '#8b6b4a';
      ctx.beginPath(); ctx.ellipse(x, y + 4, 32, 16, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8dcc8';
      ctx.beginPath(); ctx.ellipse(x - 2, y + 12, 22, 6, 0, 0, TAU); ctx.fill();
      // Cuello y cabeza
      const down = st.charging ? 14 : 0;
      ctx.fillStyle = '#8b6b4a';
      ctx.beginPath(); ctx.moveTo(x + 18, y - 6); ctx.lineTo(x + 30, y - 22 + down); ctx.lineTo(x + 36, y - 14 + down); ctx.lineTo(x + 28, y + 4); ctx.fill();
      ctx.fillStyle = '#7a5c3e';
      ctx.beginPath(); ctx.ellipse(x + 38, y - 18 + down, 12, 8, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a1a10';
      ctx.beginPath(); ctx.arc(x + 48, y - 15 + down, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#111'; ctx.fillRect(x + 37, y - 22 + down, 3, 3);
      // Cornamenta
      ctx.strokeStyle = '#d8c39a'; ctx.lineWidth = 3;
      const ax = x + 32, ay = y - 24 + down;
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(ax - 6, ay - 22); ctx.lineTo(ax - 16, ay - 30);
      ctx.moveTo(ax - 6, ay - 22); ctx.lineTo(ax + 2, ay - 32);
      ctx.moveTo(ax - 3, ay - 12); ctx.lineTo(ax - 14, ay - 16);
      ctx.moveTo(ax + 4, ay); ctx.lineTo(ax + 8, ay - 20); ctx.lineTo(ax + 16, ay - 26);
      ctx.moveTo(ax + 7, ay - 12); ctx.lineTo(ax + 16, ay - 12);
      ctx.stroke();
      // Silla con escudo
      ctx.fillStyle = '#b03a2e';
      ctx.beginPath(); ctx.arc(x - 8, y - 6, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c0c6cc';
      ctx.beginPath(); ctx.arc(x - 8, y - 6, 3, 0, TAU); ctx.fill();
      break;
    }
    case 'piedra': {
      shadow(ctx, x, y, 26);
      ctx.fillStyle = '#6f7782';
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 36); ctx.lineTo(x - 26, y - 10); ctx.quadraticCurveTo(x - 20, y - 44, x + 2, y - 46);
      ctx.quadraticCurveTo(x + 24, y - 42, x + 24, y - 6); ctx.lineTo(x + 22, y + 36); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5c636d';
      ctx.beginPath(); ctx.moveTo(x + 6, y - 44); ctx.quadraticCurveTo(x + 24, y - 40, x + 24, y - 6); ctx.lineTo(x + 22, y + 36); ctx.lineTo(x + 8, y + 36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.ellipse(x - 2, y - 42, 16, 5, 0, 0, TAU); ctx.fill();
      // Runas brillantes
      const p = 0.6 + Math.sin(t * 3) * 0.4;
      ctx.save();
      ctx.shadowColor = '#ffcc4d'; ctx.shadowBlur = 10 * p;
      ctx.strokeStyle = `rgba(255,205,80,${0.55 + p * 0.45})`; ctx.lineWidth = 2.5;
      ctx.beginPath();
      // ᛟ
      ctx.moveTo(x - 6, y - 14); ctx.lineTo(x, y - 24); ctx.lineTo(x + 6, y - 14); ctx.lineTo(x - 6, y - 4); ctx.moveTo(x + 6, y - 14); ctx.lineTo(x - 6, y - 4);
      // ᛉ
      ctx.moveTo(x, y + 2); ctx.lineTo(x, y + 26); ctx.moveTo(x, y + 10); ctx.lineTo(x - 8, y + 2); ctx.moveTo(x, y + 10); ctx.lineTo(x + 8, y + 2);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'drakkar': {
      const b = Math.sin(t * 2) * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.ellipse(x, y + 26, 48, 6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7a5230';
      ctx.beginPath();
      ctx.moveTo(x - 46, y + 4 + b);
      ctx.quadraticCurveTo(x, y + 40 + b, x + 46, y + 4 + b);
      ctx.lineTo(x - 46, y + 4 + b);
      ctx.fill();
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 40, y + 12 + b); ctx.quadraticCurveTo(x, y + 34 + b, x + 40, y + 12 + b); ctx.stroke();
      // Proa de dragón
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 44, y + 6 + b); ctx.quadraticCurveTo(x + 56, y - 10 + b, x + 48, y - 26 + b); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 44, y + 6 + b); ctx.quadraticCurveTo(x - 56, y - 6 + b, x - 50, y - 18 + b); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#c9a227';
      ctx.beginPath(); ctx.moveTo(x + 46, y - 30 + b); ctx.lineTo(x + 58, y - 24 + b); ctx.lineTo(x + 46, y - 20 + b); ctx.fill();
      // Escudos en la borda
      const cols = ['#b03a2e', '#e8e2d0', '#2e5c8a', '#c9a227', '#2f6b3a'];
      for (let i = 0; i < 5; i++) {
        const sx = x - 32 + i * 16;
        ctx.fillStyle = cols[i];
        ctx.beginPath(); ctx.arc(sx, y + 8 + b, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#c0c6cc';
        ctx.beginPath(); ctx.arc(sx, y + 8 + b, 2, 0, TAU); ctx.fill();
      }
      break;
    }
    default:
      ctx.fillStyle = CONFIG.defenders[type]?.color || '#999';
      ctx.fillRect(x - 30, y - 30, 60, 60);
  }
}
