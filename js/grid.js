import { CONFIG } from './config.js';
import { seeded } from './effects.js';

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
    // Decoración fija del suelo (piedras, matas de nieve)
    const rnd = seeded(42 + waterLanes.length);
    this.decor = Array.from({ length: 26 }, () => ({
      x: rnd() < 0.5 ? 110 + rnd() * 60 : 1085 + rnd() * 190,
      y: this.y + 10 + rnd() * (this.rows * this.cell - 20),
      r: 4 + rnd() * 9,
      kind: rnd() < 0.6 ? 'snow' : 'rock',
    }));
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
  //  Dibujo del suelo
  // ------------------------------------------------------------------
  drawGround(ctx, zone, t) {
    const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
    // Suelo general
    ctx.fillStyle = zone.outside;
    ctx.fillRect(0, this.y - 8, W, H - this.y + 8);
    // Borde superior (montículo de nieve)
    ctx.fillStyle = zone.groundEdge;
    ctx.fillRect(0, this.y - 10, W, 6);

    // Casillas
    for (let r = 0; r < this.rows; r++) {
      if (this.isWater(r)) continue;
      for (let c = 0; c < this.cols; c++) {
        ctx.fillStyle = zone.ground[(r + c) % 2];
        ctx.fillRect(this.x + c * this.cell, this.y + r * this.cell, this.cell, this.cell);
      }
    }
    // Hielo del glaciar: grietas sutiles
    if (zone.ice) {
      ctx.strokeStyle = 'rgba(120,170,210,0.35)';
      ctx.lineWidth = 1.2;
      const rnd = seeded(7);
      for (let i = 0; i < 22; i++) {
        let x = this.x + rnd() * this.cols * this.cell, y = this.y + rnd() * this.rows * this.cell;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 3; j++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 40; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
    // Carriles de agua
    for (const r of this.water) this.drawWater(ctx, zone, r, t);

    // Línea inferior y franja de interfaz
    ctx.fillStyle = 'rgba(20,30,50,0.25)';
    ctx.fillRect(0, this.bottom, W, H - this.bottom);

    // Decoración fuera del tablero
    for (const d of this.decor) {
      if (this.isWater(this.laneAt(d.y))) continue;
      if (d.kind === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.6, d.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#7b8798';
        ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.ellipse(d.x - 1, d.y - d.r * 0.45, d.r * 0.8, d.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Rejilla suave
    ctx.strokeStyle = 'rgba(80,110,150,0.10)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= this.cols; c++) {
      ctx.beginPath(); ctx.moveTo(this.x + c * this.cell, this.y); ctx.lineTo(this.x + c * this.cell, this.bottom); ctx.stroke();
    }
  }

  drawWater(ctx, zone, r, t) {
    const y0 = this.y + r * this.cell, W = CONFIG.canvas.width;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + this.cell);
    g.addColorStop(0, zone.water?.[1] || '#2a6f9e');
    g.addColorStop(1, zone.water?.[0] || '#1f5a86');
    ctx.fillStyle = g;
    ctx.fillRect(105, y0, W - 105, this.cell);
    // Olas
    ctx.strokeStyle = 'rgba(200,230,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = y0 + 22 + i * 28;
      ctx.beginPath();
      for (let x = 105; x <= W; x += 10) {
        const y = yy + Math.sin(x * 0.04 + t * 2 + i * 1.7) * 3;
        if (x === 105) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Hielo en las orillas
    ctx.fillStyle = 'rgba(235,245,255,0.8)';
    ctx.fillRect(105, y0, W - 105, 4);
    ctx.fillRect(105, y0 + this.cell - 4, W - 105, 4);
    // Marcas de casillas
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let c = 0; c < this.cols; c++) {
      ctx.strokeRect(this.x + c * this.cell + 4, y0 + 4, this.cell - 8, this.cell - 8);
    }
  }

  /** El gran salón (empalizada) a la izquierda. */
  drawHall(ctx, t) {
    const top = this.y - 30, bottom = this.bottom + 8;
    // Sombra
    ctx.fillStyle = 'rgba(20,25,40,0.25)';
    ctx.fillRect(100, top + 10, 14, bottom - top);
    // Troncos
    for (let x = 0; x < 104; x += 13) {
      const shade = (x / 13) % 2 ? '#5a3a22' : '#6b4529';
      ctx.fillStyle = shade;
      ctx.fillRect(x, top, 13, bottom - top);
      ctx.beginPath();
      ctx.moveTo(x, top); ctx.lineTo(x + 6.5, top - 14); ctx.lineTo(x + 13, top); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; // nieve en las puntas
      ctx.beginPath(); ctx.moveTo(x + 2, top - 4); ctx.lineTo(x + 6.5, top - 14); ctx.lineTo(x + 11, top - 4); ctx.fill();
    }
    // Bandas de hierro
    ctx.fillStyle = '#3a2a1e';
    ctx.fillRect(0, top + 30, 104, 7);
    ctx.fillRect(0, bottom - 40, 104, 7);
    // Escudos colgados en cada carril
    const colors = ['#b03a2e', '#2e5c8a', '#c9a227', '#2f6b3a', '#7a2e6b'];
    for (let r = 0; r < this.rows; r++) {
      const y = this.laneY(r);
      ctx.fillStyle = colors[r];
      ctx.beginPath(); ctx.arc(70, y, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#d8d8d8';
      ctx.beginPath(); ctx.arc(70, y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(70, y - 20); ctx.lineTo(70, y + 20); ctx.stroke();
    }
    // Antorchas
    for (const y of [top + 60, bottom - 70]) {
      const f = 1 + Math.sin(t * 13 + y) * 0.15;
      const g = ctx.createRadialGradient(28, y - 10, 1, 28, y - 10, 30 * f);
      g.addColorStop(0, 'rgba(255,200,90,0.9)');
      g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(28, y - 10, 30 * f, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a1e'; ctx.fillRect(25, y - 8, 6, 22);
    }
  }
}
