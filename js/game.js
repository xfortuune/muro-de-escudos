import { CONFIG } from './config.js';
import { LEVELS } from './levels.js';
import { Grid } from './grid.js';
import { Defender, drawDefenderShape } from './defenders.js';
import { Enemy } from './enemies.js';
import { Projectile, Raven } from './projectiles.js';
import { Resource } from './resources.js';
import { WaveManager } from './waves.js';
import { Particles, Background, rand } from './effects.js';
import { SpriteManager } from './sprites.js';
import { AudioManager } from './audio.js';
import { SaveManager } from './storage.js';
import { UI } from './ui.js';

const W = CONFIG.canvas.width;
const H = CONFIG.canvas.height;

// =====================================================================
//  Game: estado general, bucle de actualización y dibujo
// =====================================================================
export class Game {
  constructor(canvas, overlay) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.k = 1; // escala de píxeles (responsive + devicePixelRatio)

    this.save = new SaveManager();
    this.audio = new AudioManager(this.save.settings);
    this.sprites = new SpriteManager();
    this.particles = new Particles();
    this.bg = new Background();
    this.ui = new UI(this, overlay);

    this.state = 'menu';
    this.zone = CONFIG.zones.aldea;
    this.level = null;
    this.time = 0;
    this.hover = null;
    this.shakeT = 0;
    this.shakeI = 0;
    this.speed = 1; // velocidad de juego (x1 / x2)
    // Zona visible en coordenadas lógicas (main.js la actualiza al redimensionar)
    this.view = { w: W, h: H, ox: 0, oy: 0 };
  }

  toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : 1;
    this.audio.play('click');
  }

  init() {
    this.sprites.load();
    this.ui.showMenu();
    this.audio.playMusic('menu');
  }

  // ------------------------------------------------------------------
  //  Ciclo de vida de un nivel
  // ------------------------------------------------------------------
  startLevel(level, selection) {
    this.level = level;
    this.zone = CONFIG.zones[level.zone];
    this.grid = new Grid(this.zone.waterLanes || []);
    this.defenders = [];
    this.enemies = [];
    this.projectiles = [];
    this.embers = [];
    this.texts = [];
    this.banners = [];
    this.particles.clear();
    this.ravens = Array.from({ length: this.grid.rows }, (_, r) => new Raven(r, this));
    this.laneFlash = new Array(this.grid.rows).fill(0);

    this.emberCount = level.startEmbers ?? CONFIG.economy.startEmbers;
    this.emberPulse = 0;
    this.cards = selection.map((type) => ({ type, cooldown: 0, max: CONFIG.defenders[type].cooldown, shake: 0 }));
    this.selection = [...selection];
    this.selected = -1;
    this.tool = null;

    this.waves = new WaveManager(level, this);
    this.coldEnabled = level.cold !== false;
    this.coldMult = this.zone.coldMult || 1;
    this.skyInterval = CONFIG.economy.skyInterval * (this.zone.skyMult || 1);
    this.skyTimer = CONFIG.economy.skyFirstDelay;

    this.tutorial = [...(level.tutorial || [])];
    this.message = null;
    this.boss = null;
    this.endTimer = null;
    this.levelTime = 0;

    this.state = 'playing';
    this.ui.hide();
    this.banner(`${level.id} · ${level.name}`, 2.2, false);
    this.audio.playMusic(level.boss ? 'jefe' : 'batalla');
  }

  restartLevel() {
    if (this.level) this.startLevel(this.level, this.selection);
  }

  quitToMap() {
    this.state = 'map';
    this.level = null;
    this.ui.showMap();
    this.audio.playMusic('menu');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.ui.showPause();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.ui.hide();
    }
  }

  win() {
    this.state = 'victory';
    this.selected = -1; this.tool = null;
    this.save.complete(this.level.id);
    const newUnit = this.level.unlock && this.save.unlock(this.level.unlock) ? this.level.unlock : null;
    const isLast = LEVELS[LEVELS.length - 1].id === this.level.id;
    this.audio.play('victory');
    this.ui.showVictory({ newUnit, isLast });
  }

  lose() {
    this.state = 'defeat';
    this.selected = -1; this.tool = null;
    this.audio.play('defeat');
    this.addShake(10, 0.5);
    this.ui.showDefeat();
  }

  // ------------------------------------------------------------------
  //  Actualización
  // ------------------------------------------------------------------
  update(dt) {
    this.time += dt;
    this.bg.update(dt);
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.state === 'playing') {
      // A x2 se hacen dos pasos de simulación para no perder precisión en las colisiones
      for (let i = 0; i < this.speed && this.state === 'playing'; i++) this.updatePlaying(dt);
    }
  }

  updatePlaying(dt) {
    this.levelTime += dt;
    if (this.emberPulse > 0) this.emberPulse -= dt;

    // Mensajes de tutorial
    while (this.tutorial.length && this.tutorial[0].t <= this.levelTime) {
      this.message = { text: this.tutorial.shift().text, t: 0, dur: 7 };
    }
    if (this.message) { this.message.t += dt; if (this.message.t > this.message.dur) this.message = null; }
    for (const b of this.banners) b.t += dt;
    this.banners = this.banners.filter((b) => b.t < b.dur);

    // Cartas
    for (const c of this.cards) {
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
      if (c.shake > 0) c.shake -= dt;
    }

    // Brasas del cielo
    this.skyTimer -= dt;
    if (this.skyTimer <= 0) {
      this.skyTimer = this.skyInterval;
      const x = rand(this.grid.x + 30, this.grid.right - 30);
      const y = rand(this.grid.y + 30, this.grid.bottom - 30);
      this.embers.push(new Resource(x, y, 'sky', CONFIG.economy.skyValue));
    }

    this.waves.update(dt);

    // Bonus de piedras rúnicas
    for (const d of this.defenders) {
      d.buffBonus = !d.dead && d.dealsDamage ? this.runeBonus(d) : 0;
      d.buffed = d.buffBonus > 0;
    }

    for (const d of this.defenders) d.update(dt, this);
    this.applyMusicAura();
    for (const e of this.enemies) e.update(dt, this);
    for (const p of this.projectiles) p.update(dt, this);
    for (const r of this.ravens) r.update(dt, this);
    for (const em of this.embers) em.update(dt, this);
    this.particles.update(dt);
    for (const t of this.texts) { t.life -= dt; t.y -= 32 * dt; }
    for (let i = 0; i < this.laneFlash.length; i++) this.laneFlash[i] = Math.max(0, this.laneFlash[i] - dt);

    // Cuervos y salón
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.x < CONFIG.ravenTriggerX) {
        const raven = this.ravens[e.lane];
        if (!raven.used) raven.launch(this);
      }
      if (e.x < CONFIG.hallX && !this.ravens[e.lane].flying) { this.lose(); return; }
    }

    // Limpieza
    this.defenders = this.defenders.filter((d) => !d.removed);
    this.enemies = this.enemies.filter((e) => !e.removed);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    this.embers = this.embers.filter((e) => !e.done);
    this.texts = this.texts.filter((t) => t.life > 0);

    // Victoria
    if (this.endTimer === null && this.waves.finished && this.enemies.every((e) => e.dead)) {
      this.endTimer = 1.8;
      this.banner('¡El salón resiste!', 1.8, true);
    }
    if (this.endTimer !== null) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) this.win();
    }
  }

  // ------------------------------------------------------------------
  //  Consultas para las entidades
  // ------------------------------------------------------------------
  hasEnemyAhead(lane, x) {
    return this.enemies.some((e) => e.targetable && e.lane === lane && e.x > x - 10 && e.x < W - 15);
  }

  hasFireNear(r, c) {
    return this.defenders.some((d) => d.type === 'hoguera' && !d.dead
      && Math.abs(d.r - r) <= 1 && Math.abs(d.c - c) <= (d.stat('heatRange') || CONFIG.cold.range));
  }

  /** Mayor bonus de daño de las piedras rúnicas vecinas (no se acumulan). */
  runeBonus(d) {
    let best = 0;
    for (const p of this.defenders) {
      if (p.type !== 'piedra' || p.dead || p === d) continue;
      if (Math.abs(p.r - d.r) <= 1 && Math.abs(p.c - d.c) <= 1) best = Math.max(best, p.stat('damageBonus'));
    }
    return best;
  }

  findBlockingDefender(e) {
    let best = null;
    for (let c = 0; c < this.grid.cols; c++) {
      const d = this.grid.top(e.lane, c);
      if (!d || d.dead) continue;
      if (d.x < e.x + 5 && e.x - e.halfW <= d.x + 32) {
        if (!best || d.x > best.x) best = d;
      }
    }
    return best;
  }

  resolveLane(lane, type) {
    const water = !!CONFIG.enemies[type]?.water;
    const all = [...Array(this.grid.rows).keys()];
    const valid = all.filter((r) => this.grid.isWater(r) === water);
    const pool = valid.length ? valid : all;
    if (typeof lane === 'number' && pool.includes(lane)) return lane;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // ------------------------------------------------------------------
  //  Acciones
  // ------------------------------------------------------------------
  spawnEnemy(type, lane, x = CONFIG.spawnX + rand(0, 30)) {
    const e = new Enemy(type, lane, x, this);
    this.enemies.push(e);
    if (e.isBoss) {
      this.boss = e;
      this.audio.play('bossRoar');
      this.banner('¡El Gigante de hielo despierta!', 2.5, true);
      this.addShake(6, 0.6);
    }
    return e;
  }

  spawnEmber(x, y, source, value) {
    this.embers.push(new Resource(x, y, source, value));
  }

  addEmbers(v) {
    this.emberCount += v;
    this.emberPulse = 0.3;
  }

  fireProjectile(d) {
    const type = d.stat('projectile');
    const p = new Projectile(type, d.x + 28, d.drawY - 8, d.r, d.stat('damage') * d.damageMult, {
      slow: d.stat('slow'), slowDuration: d.stat('slowDuration'), buffed: d.buffed,
      pierce: d.stat('pierce'), splash: d.stat('splash'), elite: d.level > 1,
    });
    this.projectiles.push(p);
    this.audio.play(CONFIG.projectiles[type].sfx);
  }

  explode(d) {
    const cfg = d.cfg, g = this.grid, cell = g.cell;
    const xMin = g.x + (d.c - cfg.radius) * cell;
    const xMax = g.x + (d.c + cfg.radius + 1) * cell;
    for (const e of this.enemies) {
      if (e.dead || Math.abs(e.lane - d.r) > cfg.radius) continue;
      if (e.x + e.halfW >= xMin && e.x - e.halfW <= xMax) e.takeDamage(cfg.damage * d.damageMult, this);
    }
    this.particles.explosion(d.x, d.y);
    this.addShake(12, 0.45);
    this.audio.play('explosion');
    g.remove(d);
    d.dead = true;
    d.removed = true;
  }

  killDefender(d, quiet = false) {
    if (d.dead) return;
    d.dead = true;
    d.deathTime = 0;
    this.grid.remove(d);
    if (!quiet) {
      if (d.type === 'muro') this.particles.splinters(d.x, d.y, '#8a6a4a', 16);
      else this.particles.dust(d.x, d.y + 20, 12);
    }
    // Si se hunde un drakkar, cae lo que llevaba encima
    if (d.cfg.kind === 'platform') {
      const unit = this.grid.cells[d.r][d.c].unit;
      if (unit) this.killDefender(unit, quiet);
    }
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    e.deathTime = 0;
    this.particles.dust(e.x, e.y + 20, 10, '#cfd8e0');
    this.audio.play('enemyDeath');
    if (e.isBoss) {
      for (let i = 0; i < 4; i++) this.particles.explosion(e.x + rand(-50, 50), e.y - rand(0, 160));
      this.particles.iceWave(e.x - 120, e.x + 120, e.y - 60);
      this.addShake(16, 1);
      this.banner('¡El Gigante de hielo ha caído!', 2.5, true);
    }
  }

  /** La huldra duerme a un defensor durante unos segundos. */
  charmDefender(d, huldra) {
    d.charmTimer = huldra.cfg.charmDuration;
    const hy = huldra.y - 40, ty = d.y - 20;
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      this.particles.add({ x: huldra.x - 20 + (d.x - huldra.x + 20) * k, y: hy + (ty - hy) * k - Math.sin(k * Math.PI) * 30,
        vx: 0, vy: -15, life: 0.5 + k * 0.5, size: 3.5, size2: 0.5, color: '#ff9ad2', glow: true });
    }
    this.audio.play('charm');
  }

  /** Fossegrim: acelera a los enemigos cercanos con su música. */
  applyMusicAura() {
    const players = this.enemies.filter((e) => !e.dead && e.cfg.auraRange);
    for (const e of this.enemies) {
      e.musicBuff = 1;
      for (const p of players) {
        if (p === e || Math.abs(p.lane - e.lane) > 1) continue;
        if (Math.abs(p.x - e.x) <= p.cfg.auraRange) { e.musicBuff = p.cfg.auraSpeed; break; }
      }
    }
  }

  freezeRandomLane() {
    const lanes = [...new Set(this.defenders.filter((d) => !d.dead && !d.cfg.coldImmune).map((d) => d.r))];
    const lane = lanes.length ? lanes[Math.floor(Math.random() * lanes.length)] : Math.floor(Math.random() * this.grid.rows);
    for (const d of this.defenders) {
      if (d.dead || d.r !== lane || d.cfg.coldImmune || d.charging) continue;
      d.frost = 100;
      d.frozen = true;
    }
    this.laneFlash[lane] = 1;
    this.particles.iceWave(this.grid.x, this.grid.right, this.grid.laneY(lane));
    this.addShake(8, 0.4);
    this.audio.play('freeze');
    this.banner('¡Aliento helado!', 1.4, false);
  }

  bossSummon(boss) {
    const lanes = [...Array(this.grid.rows).keys()].sort(() => Math.random() - 0.5).slice(0, boss.cfg.summonCount);
    for (const lane of lanes) {
      const x = Math.min(boss.x + 70, W - 30);
      const e = this.spawnEnemy(boss.cfg.summonType, lane, x);
      e.rising = 0.8;
      this.particles.souls(x, this.grid.laneY(lane));
    }
    this.audio.play('bossRoar');
    this.addShake(5, 0.3);
  }

  bossEnrage() {
    this.banner('¡El Gigante de hielo entra en furia!', 2.5, true);
    this.addShake(12, 0.8);
    this.audio.play('bossRoar');
  }

  hornCall() {
    this.banner('¡Suena el cuerno de guerra!', 3.5, true, '#ffb347');
    this.audio.play('horn');
    this.addShake(4, 0.8);
  }

  banner(text, dur = 2, big = false, color = '#fff1c4') {
    this.banners.push({ text, t: 0, dur, big, color });
  }

  addShake(intensity, dur) {
    if (!this.save.settings.shake) return;
    this.shakeI = Math.max(this.shakeT > 0 ? this.shakeI : 0, intensity);
    this.shakeT = Math.max(this.shakeT, dur);
  }

  floatText(x, y, text, color = '#fff', important = false) {
    if (!important && !this.save.settings.damageNumbers) return;
    this.texts.push({ x, y, text: String(text), color, life: important ? 1.6 : 0.8, big: important });
  }

  // ------------------------------------------------------------------
  //  Entrada
  // ------------------------------------------------------------------
  pointerDown(x, y, button = 0) {
    if (this.state !== 'playing') return;
    if (button === 2) { this.selected = -1; this.tool = null; return; }

    // 1) Brasas (prioridad: se recogen en cualquier parte)
    for (let i = this.embers.length - 1; i >= 0; i--) {
      if (this.embers[i].hit(x, y)) { this.embers[i].collect(this); return; }
    }
    // 2) Interfaz
    const hit = this.ui.hud.hit(x, y, this);
    if (hit) {
      if (hit.kind === 'card') {
        const c = this.cards[hit.index];
        const cfg = CONFIG.defenders[c.type];
        if (c.cooldown > 0 || this.emberCount < cfg.cost) { c.shake = 0.3; return; }
        this.tool = null;
        this.selected = this.selected === hit.index ? -1 : hit.index;
        this.audio.play('click');
      } else if (hit.kind === 'axe') {
        this.selected = -1;
        this.tool = this.tool === 'axe' ? null : 'axe';
        this.audio.play('click');
      } else if (hit.kind === 'pause') {
        this.togglePause();
      } else if (hit.kind === 'speed') {
        this.toggleSpeed();
      }
      return;
    }
    // 3) Tablero
    const cell = this.grid.cellAt(x, y);
    if (!cell) { this.selected = -1; this.tool = null; return; }
    if (this.tool === 'axe') {
      const d = this.grid.top(cell.r, cell.c);
      if (d) {
        this.killDefender(d);
        this.particles.splinters(d.x, d.y, '#9a6b3f', 8);
        this.audio.play('axe');
      }
      this.tool = null;
      return;
    }
    if (this.selected >= 0) this.tryPlace(cell.r, cell.c);
  }

  tryPlace(r, c) {
    const card = this.cards[this.selected];
    const cfg = CONFIG.defenders[card.type];
    if (card.cooldown > 0 || this.emberCount < cfg.cost) { card.shake = 0.3; this.selected = -1; return; }
    // Misma carta sobre un defensor igual: lo mejora
    const target = this.upgradeTarget(card.type, r, c);
    if (target) {
      const upCost = cfg.upgrade.cost ?? cfg.cost;
      if (this.emberCount < upCost) {
        this.banner(`Necesitas ${upCost} brasas para mejorar`, 1.6, false, '#ffb36b');
        card.shake = 0.3;
        return;
      }
      target.upgrade(this);
      this.emberCount -= upCost;
      card.cooldown = card.max;
      this.selected = -1;
      this.particles.embers(target.x, target.y);
      this.particles.souls(target.x, target.y);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        this.particles.add({ x: target.x, y: target.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, drag: 3,
          life: 0.6, size: 4, size2: 0.5, color: '#ffd24a', glow: true });
      }
      this.floatText(target.x, target.y - 60, `¡${target.displayName}!`, '#ffd24a', true);
      this.audio.play('upgrade');
      this.audio.play('place');
      return;
    }
    if (!this.grid.canPlace(card.type, r, c)) {
      if (this.grid.isWater(r) && cfg.kind !== 'platform' && !this.grid.cells[r][c].platform) {
        this.banner('En el agua necesitas un Drakkar', 1.6, false);
      }
      return;
    }
    const d = new Defender(card.type, r, c, this);
    d.onPlatform = this.grid.isWater(r) && cfg.kind !== 'platform';
    if (d.onPlatform) d.platform = this.grid.cells[r][c].platform;
    this.grid.place(d);
    this.defenders.push(d);
    this.emberCount -= cfg.cost;
    card.cooldown = card.max;
    this.selected = -1;
    this.particles.dust(d.x, d.y + 30, 8);
    this.audio.play('place');
  }

  /** Defensor de la casilla que se mejoraría con esta carta (o null). */
  upgradeTarget(type, r, c) {
    const k = this.grid.cells[r][c];
    const d = CONFIG.defenders[type].kind === 'platform' ? k.platform : k.unit;
    return d && d.type === type && d.canUpgrade ? d : null;
  }

  pointerMove(x, y) {
    this.hover = { x, y };
  }

  // ------------------------------------------------------------------
  //  Dibujo
  // ------------------------------------------------------------------
  render() {
    const ctx = this.ctx;
    const v = this.view;
    ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.save();
    if (this.shakeT > 0) {
      const s = this.shakeI * Math.min(1, this.shakeT * 3);
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    const inBattle = this.level && ['playing', 'paused', 'victory', 'defeat'].includes(this.state);
    if (inBattle) {
      // Fondo a pantalla completa y, encima, el mundo de 1280x720 centrado
      this.bg.drawBackdrop(ctx, this.zone, v, this.grid.y);
      ctx.save();
      ctx.translate(v.ox, v.oy);
      this.renderBattle(ctx);
      ctx.restore();
      ctx.save();
      ctx.scale(v.w / W, v.h / H);
      this.bg.drawSnow(ctx, 0.75);
      ctx.restore();
      ctx.save();
      ctx.translate(v.ox, v.oy);
      this.ui.hud.draw(ctx, this);
      ctx.restore();
    } else {
      ctx.save();
      ctx.scale(v.w / W, v.h / H);
      this.bg.drawMenu(ctx, CONFIG.zones[this.ui.menuZone || 'aldea']);
      ctx.restore();
    }
    ctx.restore();
  }

  renderBattle(ctx) {
    const g = this.grid, zone = this.zone, t = this.time;
    g.drawGround(ctx, zone, t, this.k);
    g.drawHall(ctx, t);

    // Destello de carril congelado
    for (let r = 0; r < g.rows; r++) {
      if (this.laneFlash[r] <= 0) continue;
      ctx.fillStyle = `rgba(190,235,255,${this.laneFlash[r] * 0.45})`;
      ctx.fillRect(g.x, g.y + r * g.cell, g.cols * g.cell, g.cell);
    }

    // Cuervos posados
    for (const r of this.ravens) if (!r.flying) r.draw(ctx, this);

    // Carril a carril: plataformas, defensores y enemigos
    for (let r = 0; r < g.rows; r++) {
      for (const d of this.defenders) if (d.r === r && d.cfg.kind === 'platform') d.draw(ctx, this);
      for (const d of this.defenders) if (d.r === r && d.cfg.kind !== 'platform') d.draw(ctx, this);
      const lane = this.enemies.filter((e) => e.lane === r).sort((a, b) => b.x - a.x);
      for (const e of lane) e.draw(ctx, this);
    }

    // Vista previa de colocación / mejora (encima de las unidades)
    this.drawPlacementPreview(ctx);

    for (const p of this.projectiles) p.draw(ctx, this);
    this.particles.draw(ctx);
    this.bg.drawFog(ctx, zone.fog);
    if (zone.darkness) {
      ctx.fillStyle = `rgba(5,10,25,${zone.darkness})`;
      ctx.fillRect(0, g.y - 10, W, H);
    }
    for (const r of this.ravens) if (r.flying) r.draw(ctx, this);
    for (const e of this.embers) e.draw(ctx, this);

    // Números de daño
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Cinzel, serif';
    for (const tx of this.texts) {
      ctx.globalAlpha = Math.min(1, tx.life * 2);
      ctx.font = tx.big ? "26px 'Pirata One', serif" : 'bold 18px Cinzel, serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(20,20,30,0.8)';
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
    }
    ctx.globalAlpha = 1;
  }

  drawPlacementPreview(ctx) {
    if (!this.hover || this.state !== 'playing') return;
    const cell = this.grid.cellAt(this.hover.x, this.hover.y);
    if (!cell) return;
    const g = this.grid;
    const cx = g.colX(cell.c), cy = g.laneY(cell.r);
    if (this.tool === 'axe') {
      const d = g.top(cell.r, cell.c);
      if (d) {
        ctx.fillStyle = 'rgba(255,80,60,0.25)';
        ctx.fillRect(cx - 50, cy - 50, 100, 100);
      }
      return;
    }
    if (this.selected < 0) return;
    const type = this.cards[this.selected].type;
    const up = this.upgradeTarget(type, cell.r, cell.c);
    if (up) {
      const p = 0.5 + Math.sin(this.time * 6) * 0.25;
      ctx.fillStyle = `rgba(255,210,80,${0.08 + p * 0.12})`;
      ctx.fillRect(cx - 50, cy - 50, 100, 100);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3;
      ctx.strokeRect(cx - 48, cy - 48, 96, 96);
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px Cinzel, serif';
      ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a12';
      const upCost = CONFIG.defenders[type].upgrade.cost;
      const label = `▲ MEJORAR ${upCost}`;
      ctx.strokeText(label, cx, cy + 44);
      ctx.fillStyle = this.emberCount >= upCost ? '#ffe07a' : '#ff8a7a';
      ctx.fillText(label, cx, cy + 44);
      return;
    }
    const ok = g.canPlace(type, cell.r, cell.c);
    ctx.fillStyle = ok ? 'rgba(255,230,140,0.22)' : 'rgba(255,80,60,0.22)';
    ctx.fillRect(cx - 50, cy - 50, 100, 100);
    if (ok) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      const yy = g.isWater(cell.r) && CONFIG.defenders[type].kind !== 'platform' ? cy - 14 : cy;
      if (!this.sprites.draw(ctx, type, 'idle', this.time, cx, yy, 120)) drawDefenderShape(ctx, type, cx, yy, this.time, {});
      ctx.restore();
    }
  }
}
