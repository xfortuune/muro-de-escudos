import { CONFIG } from './config.js';
import { LEVELS, ZONE_ORDER } from './levels.js';
import { drawDefenderShape } from './defenders.js';
import { drawEnemyShape } from './enemies.js';
import { drawEmberIcon, EMBER_COUNTER } from './resources.js';
import { drawRaven } from './projectiles.js';
import { WaveManager } from './waves.js';
import { INK, shade } from './art.js';

const W = CONFIG.canvas.width;
const H = CONFIG.canvas.height;
const TITLE_FONT = "'Pirata One', 'MedievalSharp', serif";
const BODY_FONT = "Cinzel, Georgia, serif";

// =====================================================================
//  HUD dibujado en el canvas: brasas, cartas, hacha, pausa, progreso
// =====================================================================
class HUD {
  constructor() {
    this.cardW = 84;
    this.cardH = 118;
    this.cardX0 = 124;
    this.cardGap = 90;
  }

  cardRect(i) { return { x: this.cardX0 + i * this.cardGap, y: 10, w: this.cardW, h: this.cardH }; }
  axeRect(n) { return { x: this.cardX0 + n * this.cardGap + 8, y: 22, w: 72, h: 94 }; }
  pauseRect() { return { x: 1210, y: 14, w: 56, h: 56 }; }
  speedRect() { return { x: 1144, y: 14, w: 56, h: 56 }; }

  hit(x, y, game) {
    const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    for (let i = 0; i < game.cards.length; i++) if (inside(this.cardRect(i))) return { kind: 'card', index: i };
    if (inside(this.axeRect(game.cards.length))) return { kind: 'axe' };
    if (inside(this.pauseRect())) return { kind: 'pause' };
    if (inside(this.speedRect())) return { kind: 'speed' };
    if (inside({ x: 0, y: 0, w: this.cardX0 + game.cards.length * this.cardGap + 90, h: 135 })) return { kind: 'bar' };
    return null;
  }

  draw(ctx, game) {
    const t = game.time;
    // Panel superior
    const n = game.cards.length;
    const panelW = this.cardX0 + n * this.cardGap + 90;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, 6, 8, panelW, 130, 14); ctx.fill();
    const pg = ctx.createLinearGradient(0, 4, 0, 134);
    pg.addColorStop(0, '#8a5a34'); pg.addColorStop(1, '#5a3a22');
    ctx.fillStyle = pg;
    roundRect(ctx, 4, 4, panelW, 130, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,8,0.35)'; ctx.lineWidth = 1.5;
    for (let py = 30; py < 130; py += 26) { ctx.beginPath(); ctx.moveTo(10, py); ctx.lineTo(panelW, py); ctx.stroke(); }
    roundRect(ctx, 4, 4, panelW, 130, 14);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();

    // Contador de brasas
    ctx.fillStyle = 'rgba(30,15,5,0.55)';
    roundRect(ctx, 12, 12, 102, 114, 10); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    const pulse = game.emberPulse > 0 ? 1 + game.emberPulse : 1;
    drawEmberIcon(ctx, EMBER_COUNTER.x, EMBER_COUNTER.y, 1.15 * pulse, t);
    ctx.textAlign = 'center';
    ctx.font = `bold 26px ${BODY_FONT}`;
    ctx.fillStyle = '#ffd86b';
    ctx.fillText(game.emberCount, 63, 112);

    // Cartas
    game.cards.forEach((c, i) => this.drawCard(ctx, game, c, i));

    // Hacha (quitar defensor)
    const ar = this.axeRect(n);
    ctx.fillStyle = game.tool === 'axe' ? '#6b2a1e' : '#3a2a1e';
    roundRect(ctx, ar.x, ar.y, ar.w, ar.h, 10); ctx.fill();
    ctx.strokeStyle = game.tool === 'axe' ? '#ffd86b' : '#8a6a4a'; ctx.lineWidth = game.tool === 'axe' ? 3 : 2; ctx.stroke();
    drawAxeIcon(ctx, ar.x + ar.w / 2, ar.y + 42, 1);
    ctx.fillStyle = '#e8dcc8';
    ctx.font = `bold 11px ${BODY_FONT}`;
    ctx.fillText('QUITAR', ar.x + ar.w / 2, ar.y + ar.h - 10);

    // Pausa
    const pr = this.pauseRect();
    roundButton(ctx, pr.x + 28, pr.y + 28, 26, '#6b4a30');
    ctx.fillStyle = '#fff6dc';
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const dx of [17, 31]) { ctx.beginPath(); ctx.roundRect(pr.x + dx, pr.y + 16, 8, 24, 2); ctx.fill(); ctx.stroke(); }

    // Velocidad x1 / x2
    const sr = this.speedRect();
    const fast = game.speed > 1;
    roundButton(ctx, sr.x + 28, sr.y + 28, 26, fast ? '#d2802a' : '#6b4a30');
    ctx.fillStyle = '#fff6dc';
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const dx of [-9, 3]) {
      ctx.beginPath();
      ctx.moveTo(sr.x + 28 + dx, sr.y + 17); ctx.lineTo(sr.x + 28 + dx + 12, sr.y + 28); ctx.lineTo(sr.x + 28 + dx, sr.y + 39);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = `bold 13px ${BODY_FONT}`;
    ctx.lineWidth = 3; ctx.strokeStyle = INK;
    ctx.strokeText(fast ? 'x2' : 'x1', sr.x + 28, sr.y + 66);
    ctx.fillStyle = fast ? '#ffd86b' : '#f2e6c9';
    ctx.fillText(fast ? 'x2' : 'x1', sr.x + 28, sr.y + 66);

    // Nombre del nivel
    ctx.textAlign = 'right';
    ctx.font = `24px ${TITLE_FONT}`;
    ctx.fillStyle = '#f2e6c9';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
    const label = `${game.level.id} · ${game.level.name}`;
    ctx.strokeText(label, 1132, 50); ctx.fillText(label, 1132, 50);

    // Barra del jefe
    if (game.boss && !game.boss.removed) this.drawBossBar(ctx, game.boss);

    // Progreso del nivel (abajo a la derecha)
    this.drawProgress(ctx, game);

    // Cuervos disponibles (abajo a la izquierda)
    const left = game.ravens.filter((r) => !r.used).length;
    ctx.textAlign = 'left';
    ctx.font = `bold 14px ${BODY_FONT}`;
    ctx.fillStyle = '#e8eef5';
    drawRaven(ctx, 26, 684, t, false, 0.8);
    ctx.fillText(`× ${left}  Cuervos de Odín`, 44, 690);
    if (game.coldEnabled) {
      ctx.fillStyle = '#bfe9ff';
      ctx.fillText(game.coldMult > 1 ? '❄ Frío intenso' : '❄ Frío activo', 260, 690);
    }

    // Avisos y mensajes
    this.drawBanners(ctx, game);
    this.drawMessage(ctx, game);

    // Cursor de hacha
    if (game.tool === 'axe' && game.hover) drawAxeIcon(ctx, game.hover.x + 14, game.hover.y - 14, 0.7);
  }

  drawCard(ctx, game, c, i) {
    const r = this.cardRect(i);
    const cfg = CONFIG.defenders[c.type];
    const selected = game.selected === i;
    const affordable = game.emberCount >= cfg.cost;
    const ready = c.cooldown <= 0;
    const dx = c.shake > 0 ? Math.sin(c.shake * 60) * 4 : 0;
    const y = r.y - (selected ? 6 : 0);
    ctx.save();
    ctx.translate(dx, 0);
    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, r.x + 2, y + 4, r.w, r.h, 10); ctx.fill();
    // Sobre de pergamino
    const g = ctx.createLinearGradient(0, y, 0, y + r.h);
    g.addColorStop(0, '#fbf0d2'); g.addColorStop(1, '#d9bf8a');
    ctx.fillStyle = g;
    roundRect(ctx, r.x, y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    // Banda de color según el tipo
    const band = { producer: '#e8742a', shooter: '#4f8a3a', wall: '#7b8794', bomb: '#c4342a', charger: '#a0602e', aura: '#d4a83a', platform: '#2e6aa8' }[cfg.kind] || '#7b8794';
    ctx.save();
    roundRect(ctx, r.x, y, r.w, r.h, 10); ctx.clip();
    ctx.fillStyle = band;
    ctx.fillRect(r.x, y, r.w, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(r.x, y + 1, r.w, 3);
    ctx.restore();
    // Ventana del icono
    ctx.save();
    roundRect(ctx, r.x + 6, y + 14, r.w - 12, r.h - 46, 8);
    const wg = ctx.createRadialGradient(r.x + r.w / 2, y + 40, 4, r.x + r.w / 2, y + 48, 50);
    wg.addColorStop(0, '#f2f8ff'); wg.addColorStop(1, '#a9c3dc');
    ctx.fillStyle = wg; ctx.fill();
    ctx.strokeStyle = 'rgba(42,26,18,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.clip();
    ctx.translate(r.x + r.w / 2, y + 50);
    ctx.scale(0.56, 0.56);
    if (!game.sprites.draw(ctx, c.type, 'idle', game.time, 0, 0, 120)) drawDefenderShape(ctx, c.type, 0, 0, game.time, {});
    ctx.restore();
    // Coste
    ctx.fillStyle = '#3a2a1e';
    roundRect(ctx, r.x + 6, y + r.h - 28, r.w - 12, 22, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    drawEmberIcon(ctx, r.x + 20, y + r.h - 17, 0.42, 0);
    ctx.textAlign = 'center';
    ctx.font = `bold 15px ${BODY_FONT}`;
    ctx.fillStyle = affordable ? '#ffd86b' : '#ff8a7a';
    ctx.fillText(cfg.cost, r.x + r.w / 2 + 8, y + r.h - 11);
    if (selected) {
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4;
      roundRect(ctx, r.x - 2, y - 2, r.w + 4, r.h + 4, 12); ctx.stroke();
    }
    // Oscurecida si no está disponible
    if (!affordable || !ready) {
      ctx.fillStyle = 'rgba(10,10,20,0.45)';
      roundRect(ctx, r.x, y, r.w, r.h, 9); ctx.fill();
    }
    if (!ready) {
      const k = c.cooldown / c.max;
      ctx.fillStyle = 'rgba(10,10,20,0.45)';
      ctx.fillRect(r.x, y, r.w, r.h * k);
    }
    ctx.restore();
  }

  drawBossBar(ctx, boss) {
    const x = 772, y = 90, w = 356, h = 22;
    ctx.fillStyle = 'rgba(10,10,25,0.75)';
    roundRect(ctx, x - 6, y - 26, w + 12, h + 34, 8); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `20px ${TITLE_FONT}`;
    ctx.fillStyle = boss.enraged ? '#ff8a7a' : '#cfeeff';
    ctx.fillText(boss.enraged ? 'Gigante de hielo — ¡FURIA!' : 'Gigante de hielo', x + w / 2, y - 6);
    ctx.fillStyle = '#1a2233';
    ctx.fillRect(x, y, w, h);
    const k = Math.max(0, boss.hp / boss.maxHp);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    if (boss.enraged) { g.addColorStop(0, '#ff5a3a'); g.addColorStop(1, '#ffb36b'); }
    else { g.addColorStop(0, '#5ab8ff'); g.addColorStop(1, '#d9f3ff'); }
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * k, h);
    ctx.strokeStyle = '#cfeeff'; ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w * 0.5 - 1, y - 3, 2, h + 6);
  }

  drawProgress(ctx, game) {
    const x = 960, y = 672, w = 290, h = 20;
    ctx.fillStyle = 'rgba(20,15,10,0.8)';
    roundRect(ctx, x - 112, y - 10, w + 124, h + 20, 10); ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = `18px ${TITLE_FONT}`;
    ctx.fillStyle = '#f2e6c9';
    ctx.fillText('Progreso', x - 100, y + 16);
    ctx.fillStyle = '#2a2018';
    roundRect(ctx, x, y, w, h, 6); ctx.fill();
    const k = game.waves.progress;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#8a5a2b'); g.addColorStop(1, '#ffb347');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, Math.max(8, w * k), h, 6); ctx.fill();
    // Marcas de cuerno
    for (const m of game.waves.hornMarks) {
      const fx = x + w * m;
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(fx - 1, y - 10, 3, h + 10);
      ctx.fillStyle = k >= m ? '#ffd24a' : '#b03a2e';
      ctx.beginPath(); ctx.moveTo(fx + 2, y - 10); ctx.lineTo(fx + 16, y - 5); ctx.lineTo(fx + 2, y); ctx.fill();
    }
    // Cabeza de troll que avanza
    ctx.fillStyle = '#8fa58c';
    ctx.beginPath(); ctx.arc(x + w * k, y + h / 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9ff6ff';
    ctx.fillRect(x + w * k - 5, y + h / 2 - 3, 3, 3);
    ctx.fillRect(x + w * k + 2, y + h / 2 - 3, 3, 3);
  }

  drawBanners(ctx, game) {
    let yy = 330;
    for (const b of game.banners) {
      const a = Math.min(1, b.t * 4, (b.dur - b.t) * 3);
      const s = b.big ? 1 + Math.max(0, 0.25 - b.t) * 1.2 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.translate(W / 2 + 40, yy);
      ctx.scale(s, s);
      ctx.textAlign = 'center';
      ctx.font = `${b.big ? 64 : 34}px ${TITLE_FONT}`;
      ctx.lineWidth = b.big ? 8 : 6;
      ctx.strokeStyle = 'rgba(20,10,5,0.85)';
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
      yy += b.big ? 70 : 46;
    }
  }

  drawMessage(ctx, game) {
    const m = game.message;
    if (!m) return;
    const a = Math.min(1, m.t * 3, (m.dur - m.t) * 2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `18px ${BODY_FONT}`;
    const lines = wrap(ctx, m.text, 820);
    const h = 22 + lines.length * 26;
    const x = W / 2 + 40 - 440, y = 640 - h - 6;
    ctx.fillStyle = 'rgba(20,15,10,0.85)';
    roundRect(ctx, x, y, 880, h, 12); ctx.fill();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f2e6c9';
    ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, W / 2 + 40, y + 30 + i * 26));
    ctx.restore();
  }
}

// =====================================================================
//  UI: HUD + pantallas HTML (menú, mapa, selección, opciones...)
// =====================================================================
export class UI {
  constructor(game, overlay) {
    this.game = game;
    this.el = overlay;
    this.hud = new HUD();
    this.menuZone = 'aldea';
    this.optionsReturn = null;
  }

  hide() {
    this.el.innerHTML = '';
    this.el.classList.remove('active');
  }

  show(html, cls = '') {
    this.el.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    this.el.classList.add('active');
    this.el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.game.audio.play('click')));
    return this.el.firstElementChild;
  }

  on(sel, fn) {
    const node = this.el.querySelector(sel);
    if (node) node.addEventListener('click', fn);
  }

  // ------------------------------------------------------------------
  showMenu() {
    this.menuZone = 'aldea';
    this.game.state = 'menu';
    this.show(`
      <div class="menu">
        <div class="emblem"></div>
        <h1 class="title">Muro de Escudos</h1>
        <p class="subtitle">Defiende el gran salón de los trolls y criaturas del norte</p>
        <div class="buttons">
          <button class="btn big" id="b-play">Jugar</button>
          <button class="btn" id="b-options">Opciones</button>
          <button class="btn" id="b-credits">Créditos</button>
          <button class="btn" id="b-full">${fullscreenLabel()}</button>
        </div>
      </div>`, 'center');
    this.on('#b-play', () => this.showMap());
    this.on('#b-options', () => this.showOptions(() => this.showMenu()));
    this.on('#b-credits', () => this.showCredits());
    this.on('#b-full', (e) => toggleFullscreen(e.target));
  }

  showCredits() {
    this.show(`
      <div class="panel narrow">
        <h2 class="title small">Créditos</h2>
        <p><b>Muro de Escudos</b> — defensa por carriles de temática vikinga.</p>
        <p>Hecho con HTML5 Canvas y JavaScript puro, sin librerías.</p>
        <p>Arte provisional dibujado con formas: añade tus sprites en <code>assets/sprites/</code>.</p>
        <p>Tipografías: Pirata One y Cinzel (Google Fonts).</p>
        <p class="muted">Que Odín guíe tus flechas.</p>
        <div class="buttons"><button class="btn" id="b-back">Volver</button></div>
      </div>`, 'center');
    this.on('#b-back', () => this.showMenu());
  }

  showOptions(onBack) {
    const s = this.game.save.settings;
    this.show(`
      <div class="panel narrow">
        <h2 class="title small">Opciones</h2>
        <label class="row">Música <input type="range" id="o-music" min="0" max="1" step="0.05" value="${s.music}"></label>
        <label class="row">Efectos <input type="range" id="o-sfx" min="0" max="1" step="0.05" value="${s.sfx}"></label>
        <label class="row check"><input type="checkbox" id="o-dmg" ${s.damageNumbers ? 'checked' : ''}> Números de daño</label>
        <label class="row check"><input type="checkbox" id="o-shake" ${s.shake ? 'checked' : ''}> Temblor de pantalla</label>
        <div class="buttons">
          <button class="btn" id="o-full">${fullscreenLabel()}</button>
          <button class="btn danger" id="o-reset">Borrar partida</button>
          <button class="btn" id="b-back">Volver</button>
        </div>
        <p class="muted small" id="o-note"></p>
      </div>`, 'center');
    const save = () => this.game.save.persist();
    this.el.querySelector('#o-music').addEventListener('input', (e) => { this.game.audio.setMusicVolume(+e.target.value); save(); });
    this.el.querySelector('#o-sfx').addEventListener('input', (e) => { this.game.audio.setSfxVolume(+e.target.value); save(); });
    this.el.querySelector('#o-dmg').addEventListener('change', (e) => { s.damageNumbers = e.target.checked; save(); });
    this.el.querySelector('#o-shake').addEventListener('change', (e) => { s.shake = e.target.checked; save(); });
    this.on('#o-full', (e) => toggleFullscreen(e.target));
    let armed = false;
    this.on('#o-reset', (e) => {
      if (!armed) {
        armed = true;
        e.target.textContent = '¿Seguro? Pulsa otra vez';
        return;
      }
      this.game.save.reset();
      e.target.textContent = 'Partida borrada';
      e.target.disabled = true;
      this.el.querySelector('#o-note').textContent = 'Se ha borrado el progreso de la campaña.';
    });
    this.on('#b-back', () => onBack());
  }

  // ------------------------------------------------------------------
  showMap() {
    this.game.state = 'map';
    this.menuZone = 'aldea';
    const save = this.game.save;
    const zoneSpans = {
      aldea: [60, 320], bosque: [320, 570], fiordo: [570, 815], glaciar: [815, 1065], jotunheim: [1065, 1240],
    };
    const path = LEVELS.map((l) => `${l.map.x},${l.map.y}`).join(' ');
    const zones = ZONE_ORDER.map((z) => {
      const [a, b] = zoneSpans[z];
      return `<div class="zone zone-${z}" style="left:${a}px;width:${b - a}px"><span>${CONFIG.zones[z].name}</span></div>`;
    }).join('');
    const nodes = LEVELS.map((l) => {
      const done = save.isCompleted(l.id);
      const avail = save.isAvailable(l.id);
      const cls = done ? 'done' : avail ? 'open' : 'locked';
      return `<button class="node ${cls} ${l.boss ? 'boss' : ''}" data-id="${l.id}" style="left:${l.map.x}px;top:${l.map.y}px" ${avail ? '' : 'disabled'}>
        <span class="num">${l.boss ? '☠' : l.id}</span><span class="lname">${l.name}</span></button>`;
    }).join('');
    const unlocked = save.data.unlocked.length, total = Object.keys(CONFIG.defenders).length;
    this.show(`
      <div class="map">
        ${zones}
        <svg class="path" viewBox="0 0 ${W} ${H}"><polyline points="${path}" /></svg>
        ${nodes}
        <div class="map-head">
          <h2 class="title small">Mapa de campaña</h2>
          <span class="muted">Unidades desbloqueadas: ${unlocked}/${total}</span>
        </div>
        <div class="map-foot"><button class="btn" id="b-back">Menú</button></div>
      </div>`);
    this.el.querySelectorAll('.node').forEach((n) => n.addEventListener('click', () => {
      const level = LEVELS.find((l) => l.id === n.dataset.id);
      if (level) this.showSelect(level);
    }));
    this.on('#b-back', () => this.showMenu());
  }

  // ------------------------------------------------------------------
  showSelect(level) {
    this.game.state = 'select';
    this.menuZone = level.zone;
    const save = this.game.save;
    const max = CONFIG.maxSelectedCards;
    const unlocked = Object.keys(CONFIG.defenders).filter((t) => save.isUnlocked(t));
    let selection = save.data.lastSelection.filter((t) => unlocked.includes(t)).slice(0, max);
    if (unlocked.length <= max) selection = [...unlocked];
    else {
      for (const t of unlocked) if (selection.length < max && !selection.includes(t)) selection.push(t);
    }
    const water = (CONFIG.zones[level.zone].waterLanes || []).length > 0;
    if (water && unlocked.includes('drakkar') && !selection.includes('drakkar')) {
      selection[selection.length - 1] = 'drakkar';
    }
    const enemies = WaveManager.typesIn(level);

    this.show(`
      <div class="panel wide select">
        <div class="sel-head">
          <div>
            <div class="muted">${CONFIG.zones[level.zone].name} · Nivel ${level.id}</div>
            <h2 class="title small">${level.name}</h2>
          </div>
          <div class="enemies"><span class="muted">Enemigos:</span><div id="enemy-icons"></div></div>
        </div>
        <p class="muted">Elige ${Math.min(max, unlocked.length)} defensores para la batalla.</p>
        <div class="slots" id="slots"></div>
        <div class="pool" id="pool"></div>
        <p class="warn" id="warn"></p>
        <div class="buttons">
          <button class="btn" id="b-back">Volver</button>
          <button class="btn big" id="b-go">¡A la batalla!</button>
        </div>
      </div>`, 'center');

    const enemyBox = this.el.querySelector('#enemy-icons');
    for (const e of enemies) {
      const c = iconCanvas(50, (ctx) => {
        ctx.translate(25, 28);
        const big = e === 'gigante' ? 0.17 : e === 'troll' ? 0.37 : 0.46;
        ctx.scale(big, big);
        drawEnemyShape(ctx, e, 0, e === 'gigante' ? 90 : 0, 0, {});
      });
      c.title = CONFIG.enemies[e].name;
      enemyBox.appendChild(c);
    }

    const render = () => {
      const slots = this.el.querySelector('#slots');
      const pool = this.el.querySelector('#pool');
      slots.innerHTML = '';
      pool.innerHTML = '';
      for (let i = 0; i < max; i++) {
        const t = selection[i];
        const s = document.createElement('div');
        s.className = 'slot' + (t ? ' filled' : '');
        if (t) {
          s.appendChild(this.defIcon(t, 46));
          s.title = 'Quitar';
          s.addEventListener('click', () => { selection.splice(i, 1); render(); });
        }
        slots.appendChild(s);
      }
      for (const t of unlocked) {
        const cfg = CONFIG.defenders[t];
        const b = document.createElement('button');
        b.className = 'pick' + (selection.includes(t) ? ' chosen' : '');
        b.appendChild(this.defIcon(t, 54));
        const info = document.createElement('div');
        info.className = 'pick-info';
        info.innerHTML = `<b>${cfg.name}</b><span class="cost">${cfg.cost} brasas</span><span class="desc">${cfg.desc}</span>`
          + (cfg.upgrade ? `<span class="up">▲ ${cfg.upgrade.name} (${cfg.upgrade.cost}): ${cfg.upgrade.desc}</span>` : '');
        b.appendChild(info);
        b.addEventListener('click', () => {
          this.game.audio.play('click');
          const idx = selection.indexOf(t);
          if (idx >= 0) selection.splice(idx, 1);
          else if (selection.length < max) selection.push(t);
          render();
        });
        pool.appendChild(b);
      }
      const warn = this.el.querySelector('#warn');
      const need = Math.min(max, unlocked.length);
      warn.textContent = water && !selection.includes('drakkar')
        ? 'Aviso: este nivel tiene carriles de agua. Sin Drakkar no podrás defenderlos.'
        : selection.length < need ? `Te faltan ${need - selection.length} cartas.` : '';
      this.el.querySelector('#b-go').disabled = selection.length < need;
    };
    render();

    this.on('#b-back', () => this.showMap());
    this.on('#b-go', () => {
      save.setSelection(selection);
      this.game.startLevel(level, selection);
    });
  }

  // ------------------------------------------------------------------
  showPause() {
    this.show(`
      <div class="panel narrow">
        <h2 class="title small">Pausa</h2>
        <div class="buttons col">
          <button class="btn big" id="p-resume">Continuar</button>
          <button class="btn" id="p-restart">Reiniciar nivel</button>
          <button class="btn" id="p-options">Opciones</button>
          <button class="btn" id="p-map">Salir al mapa</button>
        </div>
        <p class="muted small">Tecla P para pausar / continuar</p>
      </div>`, 'center dim');
    this.on('#p-resume', () => this.game.togglePause());
    this.on('#p-restart', () => this.game.restartLevel());
    this.on('#p-options', () => this.showOptions(() => this.showPause()));
    this.on('#p-map', () => this.game.quitToMap());
  }

  showVictory({ newUnit, isLast }) {
    this.show(`
      <div class="panel narrow">
        <h2 class="title">¡Victoria!</h2>
        <p>${isLast ? 'El Gigante de hielo ha caído. ¡Midgard está a salvo y los escaldos cantarán tu nombre!' : 'El gran salón resiste. Los trolls vuelven a sus montañas.'}</p>
        <div class="buttons">
          <button class="btn" id="v-retry">Reintentar</button>
          <button class="btn big" id="v-next">Continuar</button>
        </div>
      </div>`, 'center dim');
    this.on('#v-retry', () => this.game.restartLevel());
    this.on('#v-next', () => (newUnit ? this.showNewUnit(newUnit) : this.game.quitToMap()));
  }

  showDefeat() {
    this.show(`
      <div class="panel narrow">
        <h2 class="title red">Derrota</h2>
        <p>¡Los trolls han entrado en el gran salón!</p>
        <div class="buttons">
          <button class="btn" id="d-map">Mapa</button>
          <button class="btn big" id="d-retry">Reintentar</button>
        </div>
      </div>`, 'center dim');
    this.on('#d-retry', () => this.game.restartLevel());
    this.on('#d-map', () => this.game.quitToMap());
  }

  showNewUnit(type) {
    const cfg = CONFIG.defenders[type];
    this.show(`
      <div class="panel narrow newunit">
        <h2 class="title">¡Nueva unidad!</h2>
        <div class="unit-art" id="nu-art"></div>
        <h3>${cfg.name}</h3>
        <p>${cfg.desc}</p>
        ${cfg.upgrade ? `<p class="up">▲ Mejora (coloca otra encima): <b>${cfg.upgrade.name}</b> por ${cfg.upgrade.cost} brasas — ${cfg.upgrade.desc}</p>` : ''}
        <p class="muted">Coste: ${cfg.cost} brasas · Recarga: ${cfg.cooldown} s</p>
        <div class="buttons"><button class="btn big" id="nu-ok">¡Por Odín!</button></div>
      </div>`, 'center dim');
    this.el.querySelector('#nu-art').appendChild(this.defIcon(type, 160));
    this.on('#nu-ok', () => this.game.quitToMap());
  }

  defIcon(type, size) {
    const sprites = this.game.sprites;
    return iconCanvas(size, (ctx) => {
      ctx.translate(size / 2, size / 2 + size * 0.04);
      const s = size / 125;
      ctx.scale(s, s);
      if (!sprites.draw(ctx, type, 'idle', 0, 0, 0, 120)) drawDefenderShape(ctx, type, 0, 0, 0, {});
    });
  }
}

// =====================================================================
//  Utilidades
// =====================================================================
/** Pantalla completa del navegador (oculta pestañas y barras). */
function fullscreenLabel() {
  return document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
}

function toggleFullscreen(button) {
  try {
    const done = () => { if (button) button.textContent = fullscreenLabel(); };
    if (document.fullscreenElement) document.exitFullscreen?.().then(done, done);
    else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(done, done);
  } catch { /* el navegador no lo permite (p. ej. iPhone) */ }
}

function iconCanvas(size, draw) {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1) * 1.5;
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = size + 'px';
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  draw(ctx);
  return c;
}

function roundButton(ctx, x, y, r, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.arc(x + 2, y + 3, r, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r * 1.1);
  g.addColorStop(0, shade(color, 0.35)); g.addColorStop(1, shade(color, -0.3));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#e0b43a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r - 4, 0, Math.PI * 2); ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawAxeIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(0, -22); ctx.stroke();
  ctx.fillStyle = '#d0d6dc';
  ctx.beginPath(); ctx.moveTo(2, -24); ctx.quadraticCurveTo(26, -28, 24, -4); ctx.quadraticCurveTo(14, -10, 2, -8); ctx.fill();
  ctx.strokeStyle = '#7b848e'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
