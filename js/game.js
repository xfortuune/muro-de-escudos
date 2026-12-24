import { CONFIG } from './config.js';
import { LEVELS } from './levels.js';
import { Grid } from './grid.js';
import { Defender, drawDefenderShape } from './defenders.js';
import { Enemy, deathStyle } from './enemies.js';
import { Projectile, Raven, Rock } from './projectiles.js';
import { Resource } from './resources.js';
import { WaveManager, EndlessWaves } from './waves.js';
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
    this.perks = this.save.perks();
    this.enemyScale = 1;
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
    this.rocks = [];
    this.fires = [];        // zonas de fuego en el suelo
    this.bolts = [];        // rayos (solo visuales)
    this.menu = null;       // menú de variantes abierto sobre un defensor
    this.menuWait = 0;
    this.cine = null;       // entrada del jefe
    this.hitStop = 0;
    this.enemyScale = level.tough || 1; // vida de los enemigos en este nivel
    this.perks = this.save.perks();
    this.gods = Object.keys(CONFIG.gods)
      .filter((k) => level.endless || this.save.isCompleted(CONFIG.gods[k].unlockAfter))
      .map((key) => ({ key, max: CONFIG.gods[key].cooldown * this.perks.gods, cooldown: 15 }));
    this.eventQueue = [...(level.events || [])].sort((a, b) => a.t - b.t);
    this.event = null;

    this.emberCount = (level.startEmbers ?? CONFIG.economy.startEmbers) + this.perks.embers;
    this.emberPulse = 0;
    this.cards = selection.map((type) => ({ type, cooldown: 0, max: CONFIG.defenders[type].cooldown * this.perks.cooldown, shake: 0 }));
    this.selection = [...selection];
    this.selected = -1;
    this.tool = null;

    this.waves = level.endless ? new EndlessWaves(this) : new WaveManager(level, this);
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
    this.banner(level.endless ? level.name : `${level.id} · ${level.name}`, 2.2, false);
    this.audio.playMusic('batalla');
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
    const left = this.ravens.filter((r) => !r.used).length;
    const stars = left === 5 ? 3 : left >= 3 ? 2 : 1;
    const best = this.save.complete(this.level.id, stars);
    const newGod = Object.keys(CONFIG.gods).find((k) => CONFIG.gods[k].unlockAfter === this.level.id && best.first);
    const newUnit = this.level.unlock && this.save.unlock(this.level.unlock) ? this.level.unlock : null;
    const isLast = LEVELS[LEVELS.length - 1].id === this.level.id;
    this.audio.play('victory');
    this.ui.showVictory({ newUnit, isLast, stars, left, gained: best.gained, newGod });
  }

  lose() {
    this.state = 'defeat';
    this.selected = -1; this.tool = null;
    this.audio.play('defeat');
    this.addShake(10, 0.5);
    const wave = this.level.endless ? this.waves.wave : 0;
    this.ui.showDefeat(this.level.endless ? { wave, record: this.save.setRecord(wave), best: this.save.data.record } : {});
  }

  // ------------------------------------------------------------------
  //  Actualización
  // ------------------------------------------------------------------
  update(dt) {
    this.time += dt;
    this.bg.update(dt);
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.state === 'playing' && this.cine) { this.updateCine(dt); return; }
    if (this.state === 'playing' && this.hitStop > 0) { this.hitStop -= dt; return; }
    if (this.state === 'playing') {
      this.updateMenu(dt);
      // A x2 se hacen dos pasos de simulación para no perder precisión en las colisiones
      for (let i = 0; i < this.speed && this.state === 'playing' && !this.cine; i++) this.updatePlaying(dt);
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
    for (const g of this.gods) if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);
    this.updateEvent(dt);

    this.waves.update(dt);

    // Bonus de piedras rúnicas
    for (const d of this.defenders) {
      d.buffBonus = !d.dead && d.dealsDamage ? this.runeBonus(d) : 0;
      d.buffed = d.buffBonus > 0;
      d.rateBuff = !d.dead && d.dealsDamage ? this.songBonus(d) : 1;
    }

    for (const d of this.defenders) d.update(dt, this);
    this.applyMusicAura();
    for (const e of this.enemies) e.update(dt, this);
    for (const p of this.projectiles) p.update(dt, this);
    for (const r of this.rocks) r.update(dt, this);
    this.updateFires(dt);
    for (const b of this.bolts) b.life -= dt;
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
    this.rocks = this.rocks.filter((r) => !r.dead);
    this.bolts = this.bolts.filter((b) => b.life > 0);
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

  /** Mayor bonus de velocidad de los skalds vecinos. */
  songBonus(d) {
    let best = 1;
    for (const p of this.defenders) {
      const r = p !== d && !p.dead && p.stat('rateAura');
      if (r && p.isNeighbour(d) && p.charmTimer <= 0 && !p.frozen) best = Math.max(best, r);
    }
    return best;
  }

  enemiesNear(x, lane, radius, lanes = 0) {
    return this.enemies.filter((e) => e.targetable && Math.abs(e.lane - lane) <= lanes
      && Math.abs(e.x - x) <= radius + e.halfW * 0.5 && e.x < W - 5);
  }

  nearestEnemy(x, lane, radius, lanes = 0) {
    let best = null, bd = Infinity;
    for (const e of this.enemiesNear(x, lane, radius, lanes)) {
      const d = Math.hypot(e.x - x, (e.lane - lane) * CONFIG.grid.cell);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** El volador más avanzado (para la valkiria). */
  findFlyer(x) {
    let best = null;
    for (const e of this.enemies) {
      if (!e.targetable || !e.cfg.flying || e.x < x + 20 || e.x > W - 15) continue;
      if (!best || e.x < best.x) best = e;
    }
    return best;
  }

  findBlockingDefender(e) {
    let best = null;
    for (let c = 0; c < this.grid.cols; c++) {
      let d = this.grid.top(e.lane, c);
      if (d && d.cfg.kind === 'trap') d = this.grid.cells[e.lane][c].platform; // las trampas no estorban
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
    this.save.markSeen(type);
    if (e.isBoss) {
      this.boss = e;
      if (x > 1140) e.x = 1140; // entero en pantalla durante su entrada
      this.audio.play('bossRoar');
      this.audio.playMusic('jefe');
      this.addShake(6, 0.6);
      if (!this.headless) this.cine = { t: 0, dur: 3.6, boss: e };
    }
    return e;
  }

  spawnEmber(x, y, source, value) {
    this.embers.push(new Resource(x, y, source, value));
  }

  addEmbers(v) {
    v *= this.event?.kind === 'aurora' ? CONFIG.events.aurora.ember : 1;
    this.emberCount += v;
    this.emberPulse = 0.3;
  }

  fireProjectile(d, lane = d.r) {
    const type = d.stat('projectile');
    const y = d.drawY - 8;
    const p = new Projectile(type, d.x + 28, y, lane, d.stat('damage') * d.damageMult, {
      slow: d.stat('slow'), slowDuration: d.stat('slowDuration'), buffed: d.buffed,
      pierce: d.stat('pierce'), splash: d.stat('splash'), elite: d.level > 1,
      burn: d.stat('burn'), curse: d.stat('curse'), chain: d.stat('chain'),
      stunChance: d.stat('stunChance'), stunTime: d.stat('stunTime'), knockback: d.stat('knockback'),
      antiAir: d.stat('antiAir'), target: d.stat('hunter') ? this.findFlyer(d.x) : null,
      targetY: y + (lane - d.r) * this.grid.cell,
    });
    this.projectiles.push(p);
    this.audio.play(CONFIG.projectiles[type].sfx);
  }

  lobRock(d, enemy) {
    this.rocks.push(new Rock(d.x - 8, d.drawY - 34, enemy, d));
    this.audio.play('lob');
  }

  springTrap(d, e) {
    const area = d.stat('freezeArea');
    const mult = d.damageMult;
    e.takeDamage(d.stat('damage') * mult, this);
    if (!e.dead) e.applyStun(d.stat('stun'));
    if (area) {
      for (const o of this.enemiesNear(d.x, d.r, area, 1)) if (o !== e) { o.applyStun(d.stat('stun')); o.applySlow(6); }
      this.particles.frostBurst(d.x, d.y, 40);
      this.audio.play('freeze');
    }
    this.particles.splinters(d.x, d.y + 20, '#9aa3ae', 12);
    this.addShake(5, 0.2);
    this.audio.play('trap');
    d.usesLeft--;
    d.armed = 0;
    d.attackAnim = 0.5;
    if (d.usesLeft <= 0) this.killDefender(d, true);
  }

  /** Zona de fuego en un carril (brea, reno de brasas, Loki). */
  addFire(x, lane, radius, dps, time) {
    if (lane < 0 || lane >= this.grid.rows) return;
    this.fires.push({ x, lane, radius, dps, life: time, max: time, tick: 0 });
  }

  updateFires(dt) {
    for (const f of this.fires) {
      f.life -= dt;
      f.tick -= dt;
      const y = this.grid.laneY(f.lane) + 28;
      if (Math.random() < 0.5) this.particles.spark(f.x + rand(-f.radius, f.radius), y, f.green);
      if (f.tick > 0) continue;
      f.tick = 0.5;
      for (const e of this.enemies) {
        if (e.targetable && !e.cfg.flying && e.lane === f.lane && Math.abs(e.x - f.x) < f.radius + e.halfW * 0.5) {
          e.takeDamage(f.dps * 0.5, this, { quiet: true });
        }
      }
    }
    this.fires = this.fires.filter((f) => f.life > 0);
  }

  /** Rayo en zigzag (visual). */
  lightning(x0, y0, x1, y1, width = 3) {
    const pts = [[x0, y0]];
    const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 28));
    for (let i = 1; i < n; i++) {
      const k = i / n;
      pts.push([x0 + (x1 - x0) * k + rand(-12, 12), y0 + (y1 - y0) * k + rand(-12, 12)]);
    }
    pts.push([x1, y1]);
    this.bolts.push({ pts, life: 0.28, max: 0.28, width });
    this.audio.play('zap');
  }

  chainLightning(from, jumps, damage) {
    const done = new Set([from]);
    let cur = from;
    for (let i = 0; i < jumps; i++) {
      let best = null, bd = 190;
      for (const e of this.enemies) {
        if (!e.targetable || done.has(e)) continue;
        const d = Math.hypot(e.x - cur.x, (e.lane - cur.lane) * CONFIG.grid.cell);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) return;
      this.lightning(cur.x, cur.y - 10, best.x, best.y - 10);
      best.takeDamage(damage, this);
      done.add(best);
      cur = best;
    }
  }

  noteTrail(x0, y0, x1, y1) {
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      this.particles.add({ x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 40, vx: 0, vy: -14,
        life: 0.5 + k * 0.5, size: 4, size2: 0.5, color: i % 2 ? '#ffe07a' : '#9fd8ff', glow: true });
    }
  }

  deathEffect(e) {
    const p = this.particles;
    const burst = (n, color, opt = {}) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = rand(30, 130);
        p.add({ x: e.x + rand(-14, 14), y: e.y + rand(-34, 14), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 50, ay: 140,
          life: rand(0.5, 1), size: rand(2, 5), size2: 0.5, color: Array.isArray(color) ? color[i % color.length] : color, ...opt });
      }
    };
    switch (deathStyle(e.type)) {
      case 'stone':
        for (let i = 0; i < 12; i++) {
          p.add({ x: e.x + rand(-18, 18), y: e.y + rand(-30, 20), vx: rand(-70, 70), vy: rand(-120, -20), ay: 460, life: rand(0.7, 1.1),
            shape: 'rect', w: rand(6, 13), h: rand(5, 10), rot: rand(0, 6), vr: rand(-8, 8), color: i % 2 ? '#8b929c' : '#6d747e' });
        }
        break;
      case 'smoke': burst(16, ['#3a3f6a', '#6a70a8', '#1d2040'], { ay: -40, size: 8, size2: 18, alpha: 0.5 }); break;
      case 'petals': burst(22, ['#ffb0d8', '#ffffff', '#7fc46a'], { ay: 50, drag: 1.5 }); break;
      case 'splash': burst(24, ['#8fd8f0', '#e8fbff', '#4aa0c8'], { ay: 380 }); break;
      case 'ice': burst(30, ['#dff6ff', '#8fd4ff', '#ffffff'], { ay: 300, glow: true }); break;
      default: p.dust(e.x, e.y + 20, 12, '#cfd8e0');
    }
  }

  // ------------------------------------------------------------------
  //  Menú de variantes (cursor sobre un defensor)
  // ------------------------------------------------------------------
  /** Defensor mejorable de la casilla: primero la unidad, después el drakkar. */
  upgradableAt(r, c) {
    const k = this.grid.cells[r][c];
    if (k.unit?.canUpgrade) return k.unit;
    if (k.platform?.canUpgrade) return k.platform;
    return null;
  }

  openMenu(def) {
    this.menu = { def, t: 0, out: 0 };
  }

  updateMenu(dt) {
    const m = this.menu;
    if (this.selected >= 0 || this.tool || !this.hover) { this.menu = null; this.menuWait = 0; return; }
    if (m) {
      m.t += dt;
      if (!m.def.canUpgrade) { this.menu = null; return; }
      const inside = this.ui.hud.menuContains(this, this.hover.x, this.hover.y);
      m.out = inside ? 0 : m.out + dt;
      if (m.out > 0.18) this.menu = null;
      return;
    }
    const cell = this.grid.cellAt(this.hover.x, this.hover.y);
    const def = cell && this.upgradableAt(cell.r, cell.c);
    this.menuWait = def ? this.menuWait + dt : 0;
    if (this.menuWait > 0.16) { this.openMenu(def); this.menuWait = 0; }
  }

  chooseVariant(def, key) {
    const v = def.cfg.variants?.[key];
    if (!v || !def.canUpgrade) return false;
    if (this.emberCount < v.cost) {
      this.banner(`Necesitas ${v.cost} brasas`, 1.4, false, '#ffb36b');
      return false;
    }
    this.emberCount -= v.cost;
    def.upgrade(key);
    this.menu = null;
    this.particles.embers(def.x, def.y);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.particles.add({ x: def.x, y: def.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, drag: 3,
        life: 0.6, size: 4, size2: 0.5, color: '#ffd24a', glow: true });
    }
    this.floatText(def.x, def.y - 60, `¡${v.name}!`, '#ffd24a', true);
    this.audio.play('upgrade');
    return true;
  }

  // ------------------------------------------------------------------
  //  Poderes de los dioses
  // ------------------------------------------------------------------
  useGod(key, lane, col) {
    const g = this.gods.find((o) => o.key === key);
    if (!g || g.cooldown > 0) return false;
    const cfg = CONFIG.gods[key];
    g.cooldown = g.max;
    this.tool = null;
    if (key === 'thor') {
      const y = this.grid.laneY(lane);
      const hit = this.enemies.filter((e) => !e.dead && e.rising <= 0 && e.lane === lane && e.x < W);
      const spots = hit.length ? hit.map((e) => e.x) : [400, 700, 1000];
      for (const x of spots) this.lightning(x + rand(-40, 40), 0, x, y, 6);
      for (const e of hit) { e.underground = false; e.takeDamage(cfg.damage * this.perks.damage, this); }
      this.laneFlash[lane] = 0.8;
      this.audio.play('thunder');
      this.addShake(14, 0.5);
    } else if (key === 'loki') {
      const x = this.grid.colX(col);
      for (let r = lane - 1; r <= lane + 1; r++) {
        this.addFire(x, r, 150, cfg.dps * this.perks.damage, cfg.time);
        if (r >= 0 && r < this.grid.rows) this.fires[this.fires.length - 1].green = true;
      }
      this.particles.explosion(x, this.grid.laneY(lane));
      this.audio.play('explosion');
      this.addShake(8, 0.3);
    } else {
      for (const d of this.defenders) {
        if (d.dead) continue;
        d.hp = Math.min(d.maxHp, d.hp + d.maxHp * cfg.heal);
        d.frost = 0; d.frozen = false; d.charmTimer = 0;
        for (let i = 0; i < 6; i++) this.particles.add({ x: d.x + rand(-26, 26), y: d.y + rand(-10, 30), vx: 0, vy: rand(-70, -30),
          life: rand(0.6, 1.2), size: 4, size2: 0.5, color: i % 2 ? '#ff9ad2' : '#ffe07a', glow: true });
      }
      this.audio.play('heal');
    }
    this.banner(cfg.name, 1.4, false, cfg.color);
    return true;
  }

  // ------------------------------------------------------------------
  //  Eventos: ventisca, aurora y avalancha
  // ------------------------------------------------------------------
  get eventCold() { return this.event?.kind === 'ventisca' ? CONFIG.events.ventisca.cold : 1; }
  get eventSpeed() { return this.event?.kind === 'ventisca' ? CONFIG.events.ventisca.enemySpeed : 1; }

  startEvent(kind) {
    const cfg = CONFIG.events[kind];
    this.event = { kind, t: 0, dur: cfg.dur, lane: Math.floor(Math.random() * this.grid.rows), hit: new Set() };
    this.banner(cfg.name, 2.4, true, kind === 'aurora' ? '#9dffcf' : '#cfeeff');
    this.message = { text: cfg.text, t: 0, dur: 5 };
    this.audio.play(kind === 'aurora' ? 'heal' : 'rumble');
  }

  updateEvent(dt) {
    while (this.eventQueue.length && this.eventQueue[0].t <= this.levelTime) this.startEvent(this.eventQueue.shift().kind);
    const ev = this.event;
    if (!ev) return;
    ev.t += dt;
    if (ev.kind === 'avalancha') {
      const cfg = CONFIG.events.avalancha;
      if (ev.t > cfg.warn) {
        // El alud entra por la derecha y barre el carril
        if (ev.x === undefined) { ev.x = W + 60; this.audio.play('rumble'); }
        ev.x -= 620 * dt;
        this.addShake(5, 0.1);
        const y = this.grid.laneY(ev.lane);
        for (let i = 0; i < 3; i++) this.particles.dust(ev.x + rand(-40, 60), y + rand(-20, 34), 1, '#ffffff');
        for (const e of this.enemies) {
          if (e.targetable && !e.cfg.flying && e.lane === ev.lane && !ev.hit.has(e) && Math.abs(e.x - ev.x) < 50) {
            ev.hit.add(e); e.takeDamage(cfg.enemyDamage, this); e.applySlow(3);
          }
        }
        for (const d of this.defenders) {
          if (!d.dead && !d.charging && d.r === ev.lane && !ev.hit.has(d) && Math.abs(d.x - ev.x) < 50) {
            ev.hit.add(d); d.takeDamage(cfg.defenderDamage, this);
          }
        }
      }
    }
    if (ev.t >= ev.dur) this.event = null;
  }

  // ------------------------------------------------------------------
  //  Entrada del jefe (la cámara se acerca y el combate se detiene)
  // ------------------------------------------------------------------
  updateCine(dt) {
    const c = this.cine;
    c.t += dt;
    c.boss.animClock += dt;
    this.particles.update(dt);
    if (Math.random() < 0.3) this.particles.dust(c.boss.x + rand(-50, 50), c.boss.y + 30, 1);
    if (!c.roar && c.t > 1.2) { c.roar = true; c.boss.slamAnim = 0.8; this.audio.play('bossRoar'); this.addShake(10, 0.7); }
    if (c.boss.slamAnim > 0) c.boss.slamAnim -= dt;
    if (c.t >= c.dur) this.cine = null;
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
    this.hitStop = 0.05;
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
    this.deathEffect(e);
    this.audio.play('enemyDeath');
    if (e.isBoss) {
      for (let i = 0; i < 4; i++) this.particles.explosion(e.x + rand(-50, 50), e.y - rand(0, 160));
      this.particles.iceWave(e.x - 120, e.x + 120, e.y - 60);
      this.addShake(16, 1);
      this.hitStop = 0.25;
      this.banner(e.cfg.fall, 2.5, true);
      this.audio.playMusic('batalla');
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
    this.freezeLane(lane);
  }

  freezeLane(lane) {
    for (const d of this.defenders) {
      if (d.dead || d.r !== lane || d.stat('coldImmune') || d.charging) continue;
      d.frost = 100;
      d.frozen = true;
    }
    this.laneFlash[lane] = 1;
    this.particles.iceWave(this.grid.x, this.grid.right, this.grid.laneY(lane));
    this.addShake(8, 0.4);
    this.audio.play('freeze');
    this.banner('¡Aliento helado!', 1.4, false);
  }

  bossSkill(kind, boss) {
    const cfg = boss.cfg;
    if (kind === 'freeze') { this.freezeRandomLane(); return; }
    if (kind === 'summon') { this.bossSummon(boss); return; }
    const alive = this.defenders.filter((d) => !d.dead && !d.charging);
    if (kind === 'stomp') {
      // Rey Troll: aturde a los defensores cercanos
      for (const d of alive) {
        if (Math.abs(d.x - boss.x) < cfg.stompRange && Math.abs(d.r - boss.lane) <= 2) d.charmTimer = Math.max(d.charmTimer, cfg.stompStun);
      }
      for (let i = 0; i < 26; i++) this.particles.dust(boss.x + rand(-cfg.stompRange, 60), boss.y + rand(-60, 60), 1, '#a89a80');
      this.addShake(14, 0.6);
      this.audio.play('rumble');
      this.banner('¡Pisotón!', 1.2, false);
    } else if (kind === 'tentacle') {
      const pool = alive.filter((d) => d.cfg.kind !== 'trap' && this.grid.cells[d.r][d.c].unit !== null || d.cfg.kind === 'platform');
      const d = pool[Math.floor(Math.random() * pool.length)];
      if (!d) return;
      this.bolts.push({ tentacle: true, x: d.x, y: d.y, life: 1, max: 1 });
      d.takeDamage(cfg.tentacleDamage, this);
      this.particles.frostBurst(d.x, d.y, 20);
      this.addShake(9, 0.35);
      this.audio.play('tentacle');
    } else if (kind === 'breath') {
      const lanes = [...new Set(alive.map((d) => d.r))];
      const lane = lanes.length ? lanes[Math.floor(Math.random() * lanes.length)] : boss.lane;
      this.freezeLane(lane);
      for (const d of alive) if (d.r === lane) d.takeDamage(cfg.breathDamage, this);
      const y = this.grid.laneY(lane);
      for (let i = 0; i < 40; i++) {
        const k = Math.random();
        this.particles.add({ x: boss.x - 60 - k * (boss.x - 240), y: boss.y - 90 + (y - boss.y + 90) * Math.min(1, k * 3) + rand(-20, 20),
          vx: -120, vy: 0, life: rand(0.5, 1.1), size: rand(5, 12), size2: 1, color: i % 2 ? '#dff6ff' : '#8fd4ff', glow: true });
      }
    }
  }

  bossSummon(boss) {
    const water = !!CONFIG.enemies[boss.cfg.summonType].water;
    const all = [...Array(this.grid.rows).keys()];
    const ok = all.filter((r) => this.grid.isWater(r) === water);
    const lanes = (ok.length ? ok : all).sort(() => Math.random() - 0.5).slice(0, boss.cfg.summonCount);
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
    this.banner(`¡${this.boss.cfg.name} entra en furia!`, 2.5, true, '#ff9a7a');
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
    if (this.cine) { if (this.cine.t > 0.4) this.cine = null; return; }
    if (button === 2) { this.selected = -1; this.tool = null; this.menu = null; return; }

    // 1) Menú de variantes (está por encima de todo)
    if (this.menu) {
      const key = this.ui.hud.menuHit(this, x, y);
      if (key) { this.chooseVariant(this.menu.def, key); return; }
    }
    // 2) Brasas
    for (let i = this.embers.length - 1; i >= 0; i--) {
      if (this.embers[i].hit(x, y)) { this.embers[i].collect(this); return; }
    }
    // 3) Interfaz
    const hit = this.ui.hud.hit(x, y, this);
    if (hit) { this.pressHud(hit); return; }
    // 4) Tablero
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
    if (this.tool) { this.useGod(this.tool, cell.r, cell.c); return; }
    if (this.selected >= 0) { this.tryPlace(cell.r, cell.c); return; }
    // Sin nada en la mano: abrir las variantes (en pantallas táctiles no hay cursor)
    const def = this.upgradableAt(cell.r, cell.c);
    if (def) this.openMenu(def);
  }

  pressHud(hit) {
    if (hit.kind === 'card') {
      const c = this.cards[hit.index];
      const cfg = CONFIG.defenders[c.type];
      if (c.cooldown > 0 || this.emberCount < cfg.cost) { c.shake = 0.3; this.audio.play('deny'); return; }
      this.tool = null;
      this.selected = this.selected === hit.index ? -1 : hit.index;
      this.audio.play('click');
    } else if (hit.kind === 'axe') {
      this.selected = -1;
      this.tool = this.tool === 'axe' ? null : 'axe';
      this.audio.play('click');
    } else if (hit.kind === 'god') {
      const g = this.gods[hit.index];
      this.selected = -1;
      if (g.cooldown > 0) { this.audio.play('deny'); return; }
      if (CONFIG.gods[g.key].target === 'all') this.useGod(g.key);
      else { this.tool = this.tool === g.key ? null : g.key; this.audio.play('click'); }
    } else if (hit.kind === 'pause') {
      this.togglePause();
    } else if (hit.kind === 'speed') {
      this.toggleSpeed();
    }
  }

  tryPlace(r, c) {
    const card = this.cards[this.selected];
    const cfg = CONFIG.defenders[card.type];
    if (card.cooldown > 0 || this.emberCount < cfg.cost) { card.shake = 0.3; this.selected = -1; return; }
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

  /** El cursor (o el dedo) recoge las brasas al pasar por encima. */
  pointerMove(x, y) {
    this.hover = { x, y };
    if (this.state !== 'playing' || this.cine) return;
    for (const e of this.embers) if (e.hit(x, y) && e.collectable) e.collect(this);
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
      const cine = this.cine;
      if (cine) {
        // Acerca la cámara al jefe y vuelve al final
        const e = Math.min(1, cine.t / 0.7, (cine.dur - cine.t) / 0.6);
        const k = e * e * (3 - 2 * e);
        const s = 1 + 0.8 * k;
        const clamp = (n, size) => Math.max(size / (2 * s), Math.min(size - size / (2 * s), n));
        const fx = clamp(v.w / 2 + (v.ox + cine.boss.x - v.w / 2) * k, v.w);
        const fy = clamp(v.h / 2 + (v.oy + cine.boss.y - 70 - v.h / 2) * k, v.h);
        ctx.translate(v.w / 2, v.h / 2); ctx.scale(s, s); ctx.translate(-fx, -fy);
      }
      this.bg.drawBackdrop(ctx, this.zone, v, this.grid.y);
      ctx.save();
      ctx.translate(v.ox, v.oy);
      this.renderBattle(ctx);
      ctx.restore();
      ctx.save();
      ctx.scale(v.w / W, v.h / H);
      this.bg.drawSnow(ctx, 0.75, this.event?.kind === 'ventisca');
      ctx.restore();
      if (this.event) this.drawEventTint(ctx, v);
      if (cine) {
        ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
        this.ui.hud.drawCine(ctx, cine, v);
      } else {
        ctx.save();
        ctx.translate(v.ox, v.oy);
        this.ui.hud.draw(ctx, this);
        ctx.restore();
      }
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

    this.drawFires(ctx);
    this.drawAvalanche(ctx);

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
    for (const r of this.rocks) r.draw(ctx);
    this.drawBolts(ctx);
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

  drawFires(ctx) {
    for (const f of this.fires) {
      const y = this.grid.laneY(f.lane) + 30;
      const a = Math.min(1, f.life * 1.5, (f.max - f.life) * 5);
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = f.green ? '#1f5a2e' : '#5a2a14';
      ctx.beginPath(); ctx.ellipse(f.x, y, f.radius, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = a;
      const n = Math.max(3, Math.round(f.radius / 16));
      for (let i = 0; i < n; i++) {
        const x = f.x - f.radius * 0.85 + (i + 0.5) * (f.radius * 1.7 / n);
        const h = 26 + Math.sin(this.time * 11 + i * 2.1 + f.x) * 9;
        for (const [w, k, col] of f.green ? [[10, 1, '#2fae54'], [6, 0.62, '#b6ff9a']] : [[10, 1, '#ff7a1c'], [6, 0.62, '#ffe07a']]) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(x - w, y + 4);
          ctx.quadraticCurveTo(x - w, y - h * k * 0.5, x + Math.sin(this.time * 9 + i) * 4, y - h * k);
          ctx.quadraticCurveTo(x + w, y - h * k * 0.5, x + w, y + 4);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawBolts(ctx) {
    for (const b of this.bolts) {
      const a = b.life / b.max;
      ctx.save();
      if (b.tentacle) {
        // Tentáculo del kraken que sube y golpea
        const h = Math.sin(Math.min(1, (1 - a) * 2.2) * Math.PI * 0.5) * 120 * Math.min(1, a * 3);
        ctx.lineCap = 'round';
        for (const [col, w] of [['#2a1a12', 32], ['#a04a8a', 25], ['#d88ac0', 8]]) {
          ctx.strokeStyle = col; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(b.x + 34, b.y + 40);
          ctx.quadraticCurveTo(b.x + 60, b.y - h * 0.8, b.x - 6, b.y - h * 0.55); ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round';
      for (const [col, w] of [['rgba(120,170,255,0.5)', b.width * 4], ['#fff6b0', b.width]]) {
        ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawAvalanche(ctx) {
    const ev = this.event;
    if (ev?.kind !== 'avalancha') return;
    const g = this.grid, y0 = g.y + ev.lane * g.cell, y = y0 + 50;
    if (ev.x === undefined) {
      // Aviso: carril marcado y flechas
      ctx.save();
      ctx.globalAlpha = 0.25 + Math.abs(Math.sin(ev.t * 6)) * 0.3;
      ctx.fillStyle = '#ff6a4a';
      ctx.fillRect(g.x, y0, W - g.x, g.cell);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 9; i++) {
        const x = W - 60 - ((i * 120 + ev.t * 200) % (W - g.x - 40));
        ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x + 8, y - 18); ctx.lineTo(x + 8, y + 18); ctx.fill();
      }
      ctx.restore();
      return;
    }
    for (let i = 0; i < 12; i++) {
      const r = 24 + (i * 7) % 22, x = ev.x + (i * 23) % 130 - 30, yy = y + 26 - (i * 17) % 60;
      ctx.fillStyle = i % 3 ? '#ffffff' : '#dbe8f4';
      ctx.beginPath(); ctx.arc(x, yy + Math.sin(ev.t * 20 + i) * 5, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawEventTint(ctx, v) {
    const ev = this.event;
    const a = Math.min(1, ev.t, ev.dur - ev.t);
    if (ev.kind === 'ventisca') ctx.fillStyle = `rgba(200,225,250,${0.2 * a})`;
    else if (ev.kind === 'aurora') {
      const g = ctx.createLinearGradient(0, 0, v.w, v.h);
      const s = Math.sin(this.time) * 0.04;
      g.addColorStop(0, `rgba(60,255,160,${(0.16 + s) * a})`);
      g.addColorStop(1, `rgba(160,90,255,${(0.16 - s) * a})`);
      ctx.fillStyle = g;
    } else return;
    ctx.fillRect(0, 0, v.w, v.h);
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
    if (this.tool) {
      // Zona que va a tocar el poder
      const cfg = CONFIG.gods[this.tool];
      ctx.save();
      ctx.globalAlpha = 0.25 + Math.sin(this.time * 6) * 0.08;
      ctx.fillStyle = cfg.color;
      if (cfg.target === 'lane') ctx.fillRect(g.x, cy - 50, W - g.x, 100);
      else ctx.fillRect(cx - 150, Math.max(g.y, cy - 150), 300, Math.min(g.bottom, cy + 150) - Math.max(g.y, cy - 150));
      ctx.restore();
      return;
    }
    if (this.selected < 0) return;
    const type = this.cards[this.selected].type;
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
