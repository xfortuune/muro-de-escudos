import { CONFIG } from './config.js';
import { LEVELS, ZONE_ORDER, ENDLESS } from './levels.js';
import { drawDefenderShape } from './defenders.js';
import { drawEnemyShape } from './enemies.js';
import { drawEmberIcon, EMBER_COUNTER } from './resources.js';
import { drawRaven } from './projectiles.js';
import { WaveManager } from './waves.js';
import { INK, shade, laneFlag, blob, ball } from './art.js';

const W = CONFIG.canvas.width;
const H = CONFIG.canvas.height;
const TITLE_FONT = "'Pirata One', 'MedievalSharp', serif";
const BODY_FONT = "Cinzel, Georgia, serif";
const DESC_FONT = "Georgia, 'Times New Roman', serif"; // textos pequeños: más legible

// =====================================================================
//  HUD dibujado en el canvas: brasas, cartas, hacha, pausa, progreso
// =====================================================================
class HUD {
  constructor() {
    this.cardW = 84;
    this.cardH = 118;
    this.cardX0 = 124;
    this.cardGap = 90;
    this.big = false; // pantallas táctiles pequeñas: botones más grandes
  }

  cardRect(i) { return { x: this.cardX0 + i * this.cardGap, y: 10, w: this.cardW, h: this.cardH }; }
  axeRect(n) { return { x: this.cardX0 + n * this.cardGap + 8, y: 22, w: 72, h: 94 }; }
  pauseRect() { return this.big ? { x: 1190, y: 8, w: 82, h: 82 } : { x: 1210, y: 14, w: 56, h: 56 }; }
  speedRect() { return this.big ? { x: 1098, y: 8, w: 82, h: 82 } : { x: 1144, y: 14, w: 56, h: 56 }; }
  godRect(i) { const s = this.big ? 78 : 62; return { x: 440 + i * (s + 26), y: 685 - s / 2, w: s, h: s }; }

  hit(x, y, game) {
    const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    for (let i = 0; i < game.cards.length; i++) if (inside(this.cardRect(i))) return { kind: 'card', index: i };
    if (inside(this.axeRect(game.cards.length))) return { kind: 'axe' };
    if (inside(this.pauseRect())) return { kind: 'pause' };
    if (inside(this.speedRect())) return { kind: 'speed' };
    for (let i = 0; i < game.gods.length; i++) if (inside(this.godRect(i))) return { kind: 'god', index: i };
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
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.scale(pr.w / 56, pr.w / 56); ctx.translate(-pr.x, -pr.y);
    roundButton(ctx, pr.x + 28, pr.y + 28, 26, '#6b4a30');
    ctx.fillStyle = '#fff6dc';
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const dx of [17, 31]) { ctx.beginPath(); ctx.roundRect(pr.x + dx, pr.y + 16, 8, 24, 2); ctx.fill(); ctx.stroke(); }
    ctx.restore();

    // Velocidad x1 / x2
    const sr = this.speedRect();
    const fast = game.speed > 1;
    ctx.save(); ctx.translate(sr.x, sr.y); ctx.scale(sr.w / 56, sr.w / 56); ctx.translate(-sr.x, -sr.y);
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
    ctx.restore();

    // Nombre del nivel
    ctx.textAlign = 'right';
    ctx.font = `24px ${TITLE_FONT}`;
    ctx.fillStyle = '#f2e6c9';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
    const label = game.level.endless ? game.level.name : `${game.level.id} · ${game.level.name}`;
    ctx.strokeText(label, sr.x - 12, 46); ctx.fillText(label, sr.x - 12, 46);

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

    game.gods.forEach((g, i) => this.drawGod(ctx, game, g, i));
    this.drawUpgradeHints(ctx, game);

    // Avisos y mensajes
    this.drawBanners(ctx, game);
    this.drawMessage(ctx, game);

    // Cursor de hacha
    if (game.tool === 'axe' && game.hover) drawAxeIcon(ctx, game.hover.x + 14, game.hover.y - 14, 0.7);
    if (game.menu) this.drawVariantMenu(ctx, game);
  }

  // ------------------------------------------------------------------
  //  Poderes de los dioses
  // ------------------------------------------------------------------
  drawGod(ctx, game, g, i) {
    const r = this.godRect(i), cfg = CONFIG.gods[g.key];
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = r.w / 2 - 2;
    const ready = g.cooldown <= 0, on = game.tool === g.key;
    if (ready) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + Math.sin(game.time * 4) * 0.15;
      ctx.fillStyle = cfg.color; ctx.beginPath(); ctx.arc(cx, cy, R + 7, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    roundButton(ctx, cx, cy, R, on ? '#d2802a' : '#33405e');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(R / 29, R / 29);
    drawGodIcon(ctx, g.key, cfg.color);
    ctx.restore();
    if (!ready) {
      ctx.fillStyle = 'rgba(8,10,20,0.68)';
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (g.cooldown / g.max)); ctx.closePath(); ctx.fill();
      ctx.textAlign = 'center'; ctx.font = `bold 17px ${BODY_FONT}`; ctx.fillStyle = '#ffffff';
      ctx.fillText(Math.ceil(g.cooldown), cx, cy + 6);
    }
    const h = game.hover;
    if (h && !this.big && Math.hypot(h.x - cx, h.y - cy) < R) {
      ctx.font = `bold 14px ${BODY_FONT}`;
      const text = `${cfg.name}: ${cfg.desc}`, w = ctx.measureText(text).width + 28;
      const x = Math.min(1270 - w, Math.max(10, cx - w / 2)), y = r.y - 44;
      ctx.fillStyle = 'rgba(20,15,10,0.92)'; roundRect(ctx, x, y, w, 32, 9); ctx.fill();
      ctx.strokeStyle = cfg.color; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'left'; ctx.fillStyle = '#f2e6c9'; ctx.fillText(text, x + 14, y + 21);
    }
  }

  // ------------------------------------------------------------------
  //  Menú de variantes de mejora
  // ------------------------------------------------------------------
  /** Flechita sobre los defensores que ya puedes permitirte mejorar. */
  drawUpgradeHints(ctx, game) {
    if (game.selected >= 0 || game.tool) return;
    for (const d of game.defenders) {
      if (!d.canUpgrade || d.placeAnim > 0) continue;
      if (Math.min(...Object.values(d.cfg.variants).map((v) => v.cost)) > game.emberCount) continue;
      const x = d.x + 36, y = d.y + 36 + Math.sin(game.time * 4 + d.c) * 2;
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 9, y + 2); ctx.lineTo(x + 4, y + 2); ctx.lineTo(x + 4, y + 9); ctx.lineTo(x - 4, y + 9); ctx.lineTo(x - 4, y + 2); ctx.lineTo(x - 9, y + 2); ctx.closePath();
      ctx.fillStyle = '#7ee081'; ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }

  /** Posición del panel y de cada opción, siempre dentro de la pantalla. */
  menuLayout(game) {
    const d = game.menu.def;
    const list = Object.entries(d.cfg.variants);
    const cw = this.big ? 214 : 184, ch = this.big ? 232 : 206, gap = 8, pad = 10, head = 30;
    const w = list.length * cw + (list.length - 1) * gap + pad * 2, h = ch + pad * 2 + head;
    const x = Math.max(8, Math.min(W - w - 8, d.x - w / 2));
    let y = d.y - 58 - h;                 // encima del defensor...
    if (y < 140) y = d.y + 56;            // ...o debajo si no cabe
    y = Math.max(140, Math.min(H - h - 6, y));
    return {
      x, y, w, h, d,
      options: list.map(([key, cfg], i) => ({ key, cfg, x: x + pad + i * (cw + gap), y: y + pad + head, w: cw, h: ch })),
    };
  }

  /** ¿El cursor sigue en el defensor o en el panel (con un margen para llegar)? */
  menuContains(game, px, py) {
    const m = this.menuLayout(game), d = m.d, g = 16;
    if (Math.abs(px - d.x) <= 50 && Math.abs(py - d.y) <= 50) return true;
    if (px >= m.x - g && px <= m.x + m.w + g && py >= m.y - g && py <= m.y + m.h + g) return true;
    // Pasillo entre el defensor y el panel
    return Math.abs(px - d.x) <= 60 && py >= Math.min(d.y, m.y) && py <= Math.max(d.y, m.y + m.h);
  }

  menuHit(game, px, py) {
    const o = this.menuLayout(game).options.find((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    return o ? o.key : null;
  }

  drawVariantMenu(ctx, game) {
    const m = this.menuLayout(game), d = m.d;
    const a = Math.min(1, game.menu.t * 8);
    ctx.save();
    ctx.globalAlpha = a;
    // Casilla resaltada
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -game.time * 20;
    ctx.strokeRect(d.x - 48, d.y - 48, 96, 96); ctx.setLineDash([]);
    ctx.translate(m.x + m.w / 2, m.y + m.h / 2); ctx.scale(0.94 + 0.06 * a, 0.94 + 0.06 * a); ctx.translate(-m.x - m.w / 2, -m.y - m.h / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, m.x + 4, m.y + 6, m.w, m.h, 16); ctx.fill();
    const g = ctx.createLinearGradient(0, m.y, 0, m.y + m.h);
    g.addColorStop(0, '#7a4e2c'); g.addColorStop(1, '#4a2e1a');
    ctx.fillStyle = g; roundRect(ctx, m.x, m.y, m.w, m.h, 16); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = `23px ${TITLE_FONT}`; ctx.fillStyle = '#ffd86b';
    ctx.fillText(`Elige la mejora: ${d.cfg.name}`, m.x + m.w / 2, m.y + 29);

    for (const o of m.options) {
      const can = game.emberCount >= o.cfg.cost;
      const h = game.hover, over = h && h.x >= o.x && h.x <= o.x + o.w && h.y >= o.y && h.y <= o.y + o.h;
      const pg = ctx.createLinearGradient(0, o.y, 0, o.y + o.h);
      pg.addColorStop(0, over ? '#fffaf0' : '#fbf0d2'); pg.addColorStop(1, over ? '#f0d690' : '#d9bf8a');
      ctx.fillStyle = pg; roundRect(ctx, o.x, o.y, o.w, o.h, 11); ctx.fill();
      ctx.strokeStyle = over ? '#e08a1a' : INK; ctx.lineWidth = over ? 4 : 2.5; ctx.stroke();
      // Retrato
      ctx.save();
      roundRect(ctx, o.x + 8, o.y + 8, o.w - 16, 86, 8);
      const wg = ctx.createRadialGradient(o.x + o.w / 2, o.y + 44, 6, o.x + o.w / 2, o.y + 50, 90);
      wg.addColorStop(0, '#f2f8ff'); wg.addColorStop(1, '#9ab8d6');
      ctx.fillStyle = wg; ctx.fill(); ctx.strokeStyle = 'rgba(42,26,18,0.6)'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
      ctx.translate(o.x + o.w / 2, o.y + 58); ctx.scale(0.74, 0.74);
      const vName = `${d.type}_${o.key}`;
      if (!game.sprites.draw(ctx, vName, 'idle', game.time, 0, 0, 120)) drawDefenderShape(ctx, d.type, 0, 0, game.time, { variant: o.key, level: 2, flag: laneFlag(d.r) });
      ctx.restore();
      // Nombre, descripción y precio
      ctx.fillStyle = '#4a2412'; ctx.textAlign = 'center';
      let size = 16;
      do { ctx.font = `bold ${size}px ${BODY_FONT}`; size--; } while (ctx.measureText(o.cfg.name).width > o.w - 14 && size > 10);
      ctx.fillText(o.cfg.name, o.x + o.w / 2, o.y + 112);
      ctx.font = `13px ${DESC_FONT}`; ctx.fillStyle = '#3a2a1e';
      wrap(ctx, o.cfg.desc, o.w - 18).slice(0, 4).forEach((l, i) => ctx.fillText(l, o.x + o.w / 2, o.y + 129 + i * 15));
      ctx.fillStyle = can ? '#3a2a1e' : '#6a3a34'; roundRect(ctx, o.x + o.w / 2 - 44, o.y + o.h - 27, 88, 22, 7); ctx.fill();
      drawEmberIcon(ctx, o.x + o.w / 2 - 25, o.y + o.h - 16, 0.42, 0);
      ctx.font = `bold 15px ${BODY_FONT}`; ctx.fillStyle = can ? '#ffd86b' : '#ff9a8a';
      ctx.fillText(o.cfg.cost, o.x + o.w / 2 + 10, o.y + o.h - 11);
      if (!can) { ctx.fillStyle = 'rgba(30,20,20,0.28)'; roundRect(ctx, o.x, o.y, o.w, o.h, 11); ctx.fill(); }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------
  //  Entrada del jefe: franjas de cine y nombre
  // ------------------------------------------------------------------
  drawCine(ctx, cine, v) {
    const k = Math.min(1, cine.t / 0.5, (cine.dur - cine.t) / 0.5);
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, v.w, 74 * k); ctx.fillRect(0, v.h - 74 * k, v.w, 74 * k);
    const a = Math.max(0, Math.min(1, (cine.t - 0.9) * 3, (cine.dur - cine.t) * 3));
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'left';
    const x = v.w * 0.09 + (1 - a) * -40, y = v.h * 0.74;
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(15,8,4,0.9)';
    ctx.font = `86px ${TITLE_FONT}`; ctx.lineWidth = 12; ctx.strokeText(cine.boss.cfg.name, x, y);
    ctx.fillStyle = cine.boss.cfg.bossColor[1]; ctx.fillText(cine.boss.cfg.name, x, y);
    ctx.font = `bold 22px ${BODY_FONT}`; ctx.lineWidth = 6; ctx.strokeText(cine.boss.cfg.intro, x + 4, y + 36);
    ctx.fillStyle = '#f2e6c9'; ctx.fillText(cine.boss.cfg.intro, x + 4, y + 36);
    ctx.restore();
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
    const band = { producer: '#e8742a', shooter: '#4f8a3a', wall: '#7b8794', bomb: '#c4342a', charger: '#a0602e', aura: '#d4a83a', platform: '#2e6aa8', trap: '#5a3a8a', lobber: '#8a5a34' }[cfg.kind] || '#7b8794';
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
    ctx.fillStyle = boss.enraged ? '#ff8a7a' : boss.cfg.bossColor[1];
    ctx.fillText(boss.enraged ? `${boss.cfg.name} — ¡FURIA!` : boss.cfg.name, x + w / 2, y - 6);
    ctx.fillStyle = '#1a2233';
    ctx.fillRect(x, y, w, h);
    const k = Math.max(0, boss.hp / boss.maxHp);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    if (boss.enraged) { g.addColorStop(0, '#ff5a3a'); g.addColorStop(1, '#ffb36b'); }
    else { g.addColorStop(0, boss.cfg.bossColor[0]); g.addColorStop(1, boss.cfg.bossColor[1]); }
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
    ctx.fillText(game.level.endless ? `Oleada ${game.waves.wave}` : 'Progreso', x - 100, y + 16);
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
        <p>Todo el arte, los sonidos y la música se generan por código. Puedes añadir tus sprites en <code>assets/sprites/</code>.</p>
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
        ${done ? `<span class="nstars">${starsHtml(save.data.stars[l.id] || 0)}</span>` : ''}<span class="num">${l.boss ? '☠' : l.id}</span><span class="lname">${l.name}</span></button>`;
    }).join('');
    const unlocked = save.data.unlocked.length, total = Object.keys(CONFIG.defenders).length;
    this.show(`
      <div class="map">
        ${zones}
        <svg class="path" viewBox="0 0 ${W} ${H}"><polyline points="${path}" /></svg>
        ${nodes}
        <div class="map-head">
          <h2 class="title small">Mapa de campaña</h2>
          <span class="muted">Defensores: ${unlocked}/${total} · Estrellas: ${save.totalStars}/${LEVELS.length * 3}</span>
        </div>
        <div class="map-foot">
          <button class="btn" id="b-back">Menú</button>
          <button class="btn" id="b-forge">Forja de runas <b class="gold">★ ${save.freeStars}</b></button>
          <button class="btn" id="b-book">Enciclopedia</button>
          <button class="btn" id="b-endless" ${save.isCompleted('1-3') ? '' : 'disabled'}>${save.isCompleted('1-3') ? `Modo infinito${save.data.record ? ` · récord ${save.data.record}` : ''}` : 'Modo infinito (supera 1-3)'}</button>
        </div>
      </div>`);
    this.el.querySelectorAll('.node').forEach((n) => n.addEventListener('click', () => {
      const level = LEVELS.find((l) => l.id === n.dataset.id);
      if (level) this.showSelect(level);
    }));
    this.on('#b-back', () => this.showMenu());
    this.on('#b-forge', () => this.showForge());
    this.on('#b-book', () => this.showBook());
    this.on('#b-endless', () => this.showSelect(ENDLESS));
  }

  // ------------------------------------------------------------------
  //  Forja de runas: mejoras permanentes a cambio de estrellas
  // ------------------------------------------------------------------
  showForge() {
    const save = this.game.save;
    const cards = Object.entries(CONFIG.talents).map(([key, t]) => {
      const lvl = save.talent(key), max = t.cost.length, cost = t.cost[lvl];
      const pips = t.cost.map((_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
      return `<div class="talent ${lvl === max ? 'full' : ''}">
        <div class="t-art" data-icon="${t.icon}"></div>
        <div class="t-body"><b>${t.name}</b><span class="pips">${pips}</span>
          <span class="t-now">${lvl ? t.text(lvl) : 'Sin forjar'}</span>
          <span class="t-next">${lvl < max ? `Siguiente: ${t.text(lvl + 1)}` : 'Al máximo'}</span></div>
        ${lvl < max ? `<button class="btn small-btn" data-buy="${key}" ${cost <= save.freeStars ? '' : 'disabled'}>★ ${cost}</button>` : '<span class="gold big-star">★</span>'}
      </div>`;
    }).join('');
    this.show(`
      <div class="panel wide forge">
        <div class="sel-head"><h2 class="title small">Forja de runas</h2><span class="stars-free">★ ${save.freeStars} <small>disponibles</small></span></div>
        <p class="muted">Ganas hasta 3 estrellas por nivel: 3 si conservas los cinco cuervos, 2 si te quedan tres o cuatro.</p>
        <div class="talents">${cards}</div>
        <div class="buttons">
          <button class="btn" id="f-reset" ${save.spentStars ? '' : 'disabled'}>Recuperar estrellas</button>
          <button class="btn big" id="b-back">Volver</button>
        </div>
      </div>`, 'center');
    this.el.querySelectorAll('.t-art').forEach((n) => n.appendChild(this.defIcon(n.dataset.icon, 72)));
    this.el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      if (save.buyTalent(b.dataset.buy)) { this.game.audio.play('upgrade'); this.showForge(); }
    }));
    this.on('#f-reset', () => { save.resetTalents(); this.showForge(); });
    this.on('#b-back', () => this.showMap());
  }

  // ------------------------------------------------------------------
  //  Enciclopedia de defensores y enemigos
  // ------------------------------------------------------------------
  showBook(tab = 'def', pick = null) {
    const save = this.game.save;
    const isDef = tab === 'def';
    const keys = Object.keys(isDef ? CONFIG.defenders : CONFIG.enemies);
    const known = (k) => (isDef ? save.isUnlocked(k) : save.data.seen.includes(k));
    const cur = pick && known(pick) ? pick : keys.find(known);
    this.show(`
      <div class="panel wide book">
        <div class="sel-head">
          <h2 class="title small">Enciclopedia</h2>
          <div class="tabs"><button class="btn ${isDef ? 'on' : ''}" data-tab="def">Defensores</button><button class="btn ${isDef ? '' : 'on'}" data-tab="ene">Enemigos</button></div>
          <button class="btn" id="b-back">Volver</button>
        </div>
        <div class="book-body">
          <div class="book-grid">${keys.map((k) => `<button class="b-item ${k === cur ? 'on' : ''}" data-k="${k}" title="${known(k) ? (isDef ? CONFIG.defenders : CONFIG.enemies)[k].name : 'Sin descubrir'}" ${known(k) ? '' : 'disabled'}></button>`).join('')}</div>
          <div class="book-page" id="page"></div>
        </div>
      </div>`, 'center');
    this.el.querySelectorAll('.b-item').forEach((b) => {
      if (known(b.dataset.k)) b.appendChild(isDef ? this.defIcon(b.dataset.k, 74) : this.enemyIcon(b.dataset.k, 74));
      else b.textContent = '?';
      b.addEventListener('click', () => this.showBook(tab, b.dataset.k));
    });
    this.el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this.showBook(b.dataset.tab)));
    this.on('#b-back', () => this.showMap());
    const page = this.el.querySelector('#page');
    if (!cur) { page.innerHTML = '<p class="muted">Aún no has encontrado ninguna criatura. ¡Juega un nivel!</p>'; return; }
    const c = (isDef ? CONFIG.defenders : CONFIG.enemies)[cur];
    const stat = (n, v) => (v || v === 0 ? `<span class="stat"><small>${n}</small><b>${v}</b></span>` : '');
    const num = (n) => String(n).replace('.', ',');
    const stats = isDef
      ? stat('Coste', c.cost) + stat('Vida', c.hp) + stat('Daño', c.damage) + stat('Ataca cada', c.attackInterval && `${num(c.attackInterval)} s`) + stat('Recarga', `${c.cooldown} s`)
      : stat('Vida', c.hp) + stat('Daño', c.dps ? `${c.dps}/s` : 'No muerde') + stat('Paso', c.speed >= 25 ? 'Rápido' : c.speed >= 14 ? 'Normal' : 'Lento') + (c.boss ? stat('Rango', 'Jefe') : '');
    page.innerHTML = `<div class="page-top"><div id="page-art"></div><div><h3>${c.name}</h3><p>${c.desc}</p><div class="stats">${stats}</div></div></div>
      ${isDef && c.variants ? `<div class="variants">${Object.entries(c.variants).map(([k, v]) => `<div class="variant"><div data-v="${k}"></div><b>${v.name}</b><p>${v.desc}</p><span class="gold">${v.cost} brasas</span></div>`).join('')}</div>` : ''}`;
    page.querySelector('#page-art').appendChild(isDef ? this.defIcon(cur, 150) : this.enemyIcon(cur, 190));
    page.querySelectorAll('[data-v]').forEach((n) => n.appendChild(this.defIcon(cur, 104, n.dataset.v)));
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
            <div class="muted">${level.endless ? `Modo infinito · Récord: oleada ${save.data.record}` : `${CONFIG.zones[level.zone].name} · Nivel ${level.id}`}</div>
            <h2 class="title small">${level.name}</h2>
          </div>
          <div class="enemies" ${level.endless ? 'hidden' : ''}><span class="muted">Enemigos:</span><div id="enemy-icons"></div></div>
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
      const c = this.enemyIcon(e, 50);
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
        info.innerHTML = `<b>${cfg.name}</b><span class="cost">${cfg.cost} brasas</span><span class="desc">${cfg.desc}</span>`;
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

  showVictory({ newUnit, isLast, stars, left, gained, newGod }) {
    this.show(`
      <div class="panel narrow">
        <h2 class="title">¡Victoria!</h2>
        <div class="win-stars">${starsHtml(stars)}</div>
        <p class="muted">Cuervos que te quedan: ${left} de 5${gained ? ` · <b class="gold">+${gained} ★ para la forja</b>` : ''}</p>
        <p>${isLast ? 'El Gigante de hielo ha caído. ¡Midgard está a salvo y los escaldos cantarán tu nombre!' : 'El gran salón resiste. Los trolls vuelven a sus montañas.'}</p>
        ${newGod ? `<p class="god-new">Un dios te escucha: <b>${CONFIG.gods[newGod].name}</b><br><small>${CONFIG.gods[newGod].desc}</small></p>` : ''}
        <div class="buttons">
          <button class="btn" id="v-retry">Reintentar</button>
          <button class="btn big" id="v-next">Continuar</button>
        </div>
      </div>`, 'center dim');
    this.on('#v-retry', () => this.game.restartLevel());
    this.on('#v-next', () => (newUnit ? this.showNewUnit(newUnit) : this.game.quitToMap()));
  }

  showDefeat({ wave, record, best } = {}) {
    this.show(`
      <div class="panel narrow">
        <h2 class="title red">Derrota</h2>
        <p>${wave ? `Has aguantado hasta la <b>oleada ${wave}</b>. ${record ? '<b class="gold">¡Récord nuevo!</b>' : `Tu récord es la ${best}.`}` : '¡Los trolls han entrado en el gran salón!'}</p>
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
        ${cfg.variants ? `<p class="up">Puede convertirse en: ${Object.values(cfg.variants).map((v) => v.name).join(', ')}.</p>` : ''}
        <p class="muted">Coste: ${cfg.cost} brasas · Recarga: ${cfg.cooldown} s</p>
        <div class="buttons"><button class="btn big" id="nu-ok">¡Por Odín!</button></div>
      </div>`, 'center dim');
    this.el.querySelector('#nu-art').appendChild(this.defIcon(type, 160));
    this.on('#nu-ok', () => this.game.quitToMap());
  }

  enemyIcon(type, size) {
    return iconCanvas(size, (ctx) => {
      const c = CONFIG.enemies[type], s = size / (c.boss ? 290 : type === 'bergtroll' ? 128 : 108);
      ctx.translate(size / 2 + (c.boss ? 4 : 8) * s, size / 2 + (c.boss ? 84 : 6) * s);
      ctx.scale(s, s);
      drawEnemyShape(ctx, type, 0, 0, 0, {});
    });
  }

  defIcon(type, size, variant = null) {
    const sprites = this.game.sprites;
    return iconCanvas(size, (ctx) => {
      ctx.translate(size / 2, size / 2 + size * 0.04);
      const s = size / 134;
      ctx.scale(s, s);
      const name = variant ? `${type}_${variant}` : type;
      if (!sprites.draw(ctx, name, 'idle', 0, 0, 0, 120)) drawDefenderShape(ctx, type, 0, 4, 0.3, { variant });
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

const starsHtml = (n) => [1, 2, 3].map((i) => `<i class="star ${i <= n ? 'on' : ''}">★</i>`).join('');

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

function drawGodIcon(ctx, key, color) {
  if (key === 'thor') {
    ctx.save(); ctx.rotate(-0.3);
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 17); ctx.stroke();
    ctx.strokeStyle = '#a0683a'; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-14, -16, 28, 15, 3); ctx.fillStyle = '#c4d0dc'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    blob(ctx, (c) => { c.moveTo(12, 0); c.lineTo(4, 10); c.lineTo(10, 10); c.lineTo(6, 19); c.lineTo(18, 7); c.lineTo(12, 7); c.lineTo(17, 0); c.closePath(); }, color, { y0: 0, y1: 19, lw: 2 });
  } else if (key === 'loki') {
    blob(ctx, (c) => { c.moveTo(-12, 12); c.bezierCurveTo(-18, -4, -4, -6, -2, -20); c.bezierCurveTo(8, -10, 18, -2, 12, 12); c.quadraticCurveTo(0, 20, -12, 12); c.closePath(); }, color, { y0: -20, y1: 16, lw: 2.5 });
    blob(ctx, (c) => { c.moveTo(-5, 13); c.quadraticCurveTo(-6, 2, 1, -3); c.quadraticCurveTo(8, 4, 6, 13); c.closePath(); }, '#f4ffd8', { y0: -3, y1: 13, lw: 0 });
  } else {
    blob(ctx, (c) => { c.moveTo(0, 16); c.bezierCurveTo(-26, -2, -14, -20, 0, -8); c.bezierCurveTo(14, -20, 26, -2, 0, 16); c.closePath(); }, color, { y0: -16, y1: 16, lw: 2.5 });
    ball(ctx, -6, -6, 3.5, 2.5, '#ffffff', { lw: 0, hl: false });
  }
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
