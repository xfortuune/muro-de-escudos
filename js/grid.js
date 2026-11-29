import { CONFIG } from './config.js';
import { seeded } from './effects.js';
import { TAU, INK, shade, ball, blob, rrect, outline, highlight, nordicCross, laneFlag } from './art.js';

const W = CONFIG.canvas.width;
const H = CONFIG.canvas.height;
const TOP_PAD = 46; // la valla del fondo asoma por encima del tablero

/** Tablero de 5 carriles x 9 columnas. Cada casilla tiene plataforma (drakkar) y unidad. */
export class Grid {
  constructor(waterLanes = []) {
    const g = CONFIG.grid;
    this.rows = g.rows;
    this.cols = g.cols;
    this.cell = g.cell;
    this.x = g.x;
    this.y = g.y;
    this.water = new Set(waterLanes);
    this.cells = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => ({ platform: null, unit: null })));
    this.cacheKey = null;
    this.cache = null;
  }

  get right() { return this.x + this.cols * this.cell; }
  get bottom() { return this.y + this.rows * this.cell; }

  isWater(r) { return this.water.has(r); }
  laneY(r) { return this.y + r * this.cell + this.cell / 2; }
  colX(c) { return this.x + c * this.cell + this.cell / 2; }

  cellAt(px, py) {
    const c = Math.floor((px - this.x) / this.cell);
    const r = Math.floor((py - this.y) / this.cell);
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return null;
    return { r, c };
  }

  laneAt(py) {
    const r = Math.floor((py - this.y) / this.cell);
    return r >= 0 && r < this.rows ? r : -1;
  }

  /** Defensor más alto de la casilla (unidad o, si no hay, plataforma). */
  top(r, c) {
    const k = this.cells[r][c];
    return k.unit || k.platform;
  }

  canPlace(type, r, c) {
    const cfg = CONFIG.defenders[type];
    const k = this.cells[r][c];
    const water = this.isWater(r);
    if (cfg.kind === 'platform') return water && !k.platform;
    if (k.unit) return false;
    if (water) return !!k.platform;
    return true;
  }

  place(def) {
    const k = this.cells[def.r][def.c];
    if (def.cfg.kind === 'platform') k.platform = def;
    else k.unit = def;
  }

  remove(def) {
    const k = this.cells[def.r]?.[def.c];
    if (!k) return;
    if (k.unit === def) k.unit = null;
    if (k.platform === def) k.platform = null;
  }

  // ------------------------------------------------------------------
  //  Suelo: se pinta una vez en un canvas auxiliar y se reutiliza
  // ------------------------------------------------------------------
  drawGround(ctx, zone, t, k = 1) {
    k = Math.max(0.5, k);
    const key = `${zone.name}:${k.toFixed(3)}`;
    if (this.cacheKey !== key) {
      this.cache = this.renderGround(zone, k);
      this.cacheKey = key;
    }
    const y0 = this.y - TOP_PAD;
    ctx.drawImage(this.cache, 0, y0, W, H - y0);
    for (const r of this.water) this.drawWater(ctx, zone, r, t);
  }

  renderGround(zone, k) {
    const y0 = this.y - TOP_PAD;
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * k);
    c.height = Math.ceil((H - y0) * k);
    const ctx = c.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, -y0 * k);
    const rnd = seeded(77 + zone.name.length * 13);

    // Valla de madera al fondo
    this.drawFence(ctx, zone, rnd);

    // Suelo exterior (camino nevado)
    const og = ctx.createLinearGradient(0, this.y - 12, 0, H);
    og.addColorStop(0, shade(zone.outside, 0.15));
    og.addColorStop(1, shade(zone.outside, -0.12));
    ctx.fillStyle = og;
    ctx.fillRect(0, this.y - 12, W, H - this.y + 12);

    // Banco de nieve superior
    ctx.beginPath();
    ctx.moveTo(0, this.y + 4);
    for (let x = 0; x <= W; x += 24) ctx.quadraticCurveTo(x + 12, this.y - 16 - rnd() * 6, x + 24, this.y - 4);
    ctx.lineTo(W, this.y + 4);
    ctx.closePath();
    ctx.fillStyle = '#f6fbff';
    ctx.fill();
    outline(ctx, 2, 'rgba(60,90,130,0.35)');

    // Casillas del tablero
    const grass = zone.ice ? '#7fc4d8' : zone.trees ? '#4f7a5a' : '#6f9e78';
    for (let r = 0; r < this.rows; r++) {
      if (this.isWater(r)) continue;
      for (let col = 0; col < this.cols; col++) {
        const x = this.x + col * this.cell, y = this.y + r * this.cell;
        const base = zone.ground[(r + col) % 2];
        const g = ctx.createLinearGradient(0, y, 0, y + this.cell);
        g.addColorStop(0, shade(base, 0.12));
        g.addColorStop(1, shade(base, -0.06));
        ctx.fillStyle = g;
        ctx.fillRect(x, y, this.cell, this.cell);
        // Montoncitos de nieve
        for (let i = 0; i < 5; i++) {
          const sx = x + 10 + rnd() * 80, sy = y + 10 + rnd() * 80, sr = 3 + rnd() * 6;
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath(); ctx.ellipse(sx, sy, sr * 1.6, sr * 0.7, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(90,120,160,0.10)';
          ctx.beginPath(); ctx.ellipse(sx, sy + sr * 0.6, sr * 1.5, sr * 0.35, 0, 0, TAU); ctx.fill();
        }
        // Matas de hierba helada
        for (let i = 0; i < 3; i++) {
          const gx = x + 12 + rnd() * 76, gy = y + 20 + rnd() * 70;
          ctx.strokeStyle = shade(grass, (rnd() - 0.5) * 0.3);
          ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(gx - 4, gy); ctx.quadraticCurveTo(gx - 6, gy - 6, gx - 8, gy - 9);
          ctx.moveTo(gx, gy); ctx.lineTo(gx, gy - 11);
          ctx.moveTo(gx + 4, gy); ctx.quadraticCurveTo(gx + 6, gy - 6, gx + 8, gy - 8);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.beginPath(); ctx.arc(gx, gy - 11, 1.4, 0, TAU); ctx.fill();
        }
        // Bisel de la casilla
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x, y, this.cell, 2);
        ctx.fillStyle = 'rgba(40,60,90,0.08)';
        ctx.fillRect(x, y + this.cell - 3, this.cell, 3);
        ctx.fillRect(x + this.cell - 2, y, 2, this.cell);
      }
    }

    // Grietas del hielo
    if (zone.ice) {
      ctx.strokeStyle = 'rgba(80,140,190,0.45)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 24; i++) {
        let x = this.x + rnd() * this.cols * this.cell, y = this.y + rnd() * this.rows * this.cell;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 3; j++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 40; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }

    // Marco del tablero
    ctx.strokeStyle = 'rgba(40,60,90,0.25)';
    ctx.lineWidth = 3;
    ctx.strokeRect(this.x, this.y, this.cols * this.cell, this.rows * this.cell);

    // Decoración del camino (derecha) y junto al salón
    for (let i = 0; i < 18; i++) {
      const x = rnd() < 0.3 ? 112 + rnd() * 50 : 1090 + rnd() * 180;
      const y = this.y + 14 + rnd() * (this.rows * this.cell - 28);
      if (this.isWater(this.laneAt(y))) continue;
      const kind = rnd();
      if (kind < 0.4) {
        ball(ctx, x, y, 9 + rnd() * 6, 6 + rnd() * 3, '#8f99a6', { lw: 2.5 });
        blob(ctx, (c2) => c2.ellipse(x - 1, y - 5, 9, 3.5, 0, 0, TAU), '#ffffff', { lw: 0, fill: '#f6fbff' });
      } else if (kind < 0.7) {
        // Pino pequeño nevado
        for (let j = 0; j < 3; j++) {
          const w = 18 - j * 4, yy = y - j * 11;
          blob(ctx, (c2) => { c2.moveTo(x - w, yy); c2.lineTo(x, yy - 18); c2.lineTo(x + w, yy); c2.closePath(); }, '#3f6b5a', { y0: yy - 18, y1: yy, lw: 2.5 });
          blob(ctx, (c2) => { c2.moveTo(x - w * 0.5, yy - 9); c2.lineTo(x, yy - 18); c2.lineTo(x + w * 0.5, yy - 9); c2.closePath(); }, '#ffffff', { lw: 0, fill: '#f6fbff' });
        }
        rrect(ctx, x - 3, y, 6, 8, 2, '#7a4a28', { lw: 2 });
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.ellipse(x, y, 16, 6, 0, 0, TAU); ctx.fill();
      }
    }

    // Franja inferior de interfaz
    const bg = ctx.createLinearGradient(0, this.bottom, 0, H);
    bg.addColorStop(0, 'rgba(30,40,60,0.35)');
    bg.addColorStop(1, 'rgba(30,40,60,0.6)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, this.bottom, W, H - this.bottom);
    ctx.fillStyle = '#f6fbff';
    ctx.beginPath();
    ctx.moveTo(0, this.bottom);
    for (let x = 0; x <= W; x += 30) ctx.quadraticCurveTo(x + 15, this.bottom + 8 + rnd() * 4, x + 30, this.bottom);
    ctx.closePath();
    ctx.fill();
    return c;
  }

  drawFence(ctx, zone, rnd) {
    const top = this.y - TOP_PAD + 6, bottom = this.y - 2;
    const wood = zone.darkness ? '#6b4a32' : '#9a6a40';
    // Travesaños
    rrect(ctx, 100, top + 10, W - 100, 8, 3, shade(wood, -0.1), { lw: 2.5 });
    rrect(ctx, 100, top + 24, W - 100, 8, 3, shade(wood, -0.1), { lw: 2.5 });
    // Postes con punta y nieve
    for (let x = 112; x < W; x += 34) {
      const h = bottom - top - (rnd() * 4);
      blob(ctx, (c) => {
        c.moveTo(x - 8, bottom); c.lineTo(x - 8, bottom - h + 8); c.lineTo(x, bottom - h); c.lineTo(x + 8, bottom - h + 8); c.lineTo(x + 8, bottom); c.closePath();
      }, wood, { y0: bottom - h, y1: bottom, lw: 2.5 });
      blob(ctx, (c) => { c.moveTo(x - 8, bottom - h + 9); c.lineTo(x, bottom - h - 2); c.lineTo(x + 8, bottom - h + 9); c.quadraticCurveTo(x, bottom - h + 5, x - 8, bottom - h + 9); c.closePath(); }, '#ffffff', { lw: 0, fill: '#f6fbff' });
    }
  }

  drawWater(ctx, zone, r, t) {
    const y0 = this.y + r * this.cell;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + this.cell);
    g.addColorStop(0, zone.water?.[1] || '#2a6f9e');
    g.addColorStop(1, zone.water?.[0] || '#1f5a86');
    ctx.fillStyle = g;
    ctx.fillRect(105, y0, W - 105, this.cell);
    // Brillos del agua
    ctx.strokeStyle = 'rgba(210,240,255,0.45)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = y0 + 24 + i * 26;
      ctx.beginPath();
      for (let x = 110; x <= W; x += 10) {
        const y = yy + Math.sin(x * 0.04 + t * 2 + i * 1.7) * 3;
        if (x === 110) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Orillas de hielo con espuma
    for (const [yy, dir] of [[y0, 1], [y0 + this.cell, -1]]) {
      ctx.beginPath();
      ctx.moveTo(105, yy);
      for (let x = 105; x <= W; x += 20) ctx.quadraticCurveTo(x + 10, yy + dir * (9 + Math.sin(x * 0.1 + t) * 2), x + 20, yy + dir * 3);
      ctx.lineTo(W, yy);
      ctx.closePath();
      ctx.fillStyle = '#eef7ff';
      ctx.fill();
      outline(ctx, 2, 'rgba(30,70,110,0.5)');
    }
    // Marcas de casillas
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    for (let c = 0; c < this.cols; c++) ctx.strokeRect(this.x + c * this.cell + 6, y0 + 10, this.cell - 12, this.cell - 20);
  }

  /** El gran salón (empalizada) a la izquierda. */
  drawHall(ctx, t) {
    const top = this.y - 34, bottom = this.bottom + 8;
    // Troncos
    for (let x = -2; x < 104; x += 15) {
      const wood = (Math.round(x / 15) % 2) ? '#7a4e2c' : '#8f5c34';
      ctx.beginPath();
      ctx.moveTo(x, bottom); ctx.lineTo(x, top); ctx.lineTo(x + 7.5, top - 16); ctx.lineTo(x + 15, top); ctx.lineTo(x + 15, bottom);
      ctx.closePath();
      const g = ctx.createLinearGradient(x, 0, x + 15, 0);
      g.addColorStop(0, shade(wood, 0.2)); g.addColorStop(1, shade(wood, -0.25));
      ctx.fillStyle = g; ctx.fill();
      outline(ctx, 2.5);
      blob(ctx, (c) => { c.moveTo(x + 1.5, top - 3); c.lineTo(x + 7.5, top - 16); c.lineTo(x + 13.5, top - 3); c.quadraticCurveTo(x + 7.5, top - 7, x + 1.5, top - 3); c.closePath(); }, '#fff', { lw: 0, fill: '#f6fbff' });
    }
    // Bandas de hierro
    rrect(ctx, -4, top + 30, 110, 9, 3, '#4a4f58', { lw: 2.5 });
    rrect(ctx, -4, bottom - 44, 110, 9, 3, '#4a4f58', { lw: 2.5 });
    // Escudos colgados en cada carril
    // Escudos con las banderas de Suecia y Noruega (alternando por carril)
    for (let r = 0; r < this.rows; r++) {
      const y = this.laneY(r);
      ctx.save();
      ctx.beginPath(); ctx.arc(70, y, 24, 0, TAU); ctx.clip();
      nordicCross(ctx, 44, y - 26, 52, 52, laneFlag(r), 63, y, 9);
      const sg = ctx.createRadialGradient(62, y - 10, 2, 70, y, 30);
      sg.addColorStop(0, 'rgba(255,255,255,0.3)'); sg.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = sg; ctx.fillRect(44, y - 26, 52, 52);
      ctx.restore();
      ctx.beginPath(); ctx.arc(70, y, 24, 0, TAU);
      ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = '#a8b2bc'; ctx.lineWidth = 3.5; ctx.stroke();
      ball(ctx, 70, y, 6, 6, '#c8d0d8', { lw: 2.5 });
      highlight(ctx, 61, y - 10, 6, 3, 0.35);
    }
    // Antorchas
    for (const y of [top + 64, bottom - 76]) {
      const f = 1 + Math.sin(t * 13 + y) * 0.15;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(26, y - 12, 1, 26, y - 12, 34 * f);
      g.addColorStop(0, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(26, y - 12, 34 * f, 0, TAU); ctx.fill();
      ctx.restore();
      rrect(ctx, 22, y - 8, 8, 24, 3, '#5a3a22', { lw: 2.5 });
      blob(ctx, (c) => { c.moveTo(20, y - 8); c.quadraticCurveTo(20, y - 20, 26, y - 26 * f); c.quadraticCurveTo(32, y - 20, 32, y - 8); c.closePath(); }, '#ffa53a', { y0: y - 26, y1: y - 8, lw: 2.5 });
    }
  }
}
