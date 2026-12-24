import { CONFIG } from './config.js';
import { shade, rrect, blob } from './art.js';

/** Generador pseudoaleatorio con semilla (para decoración estable). */
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return (s % 100000) / 100000;
  };
}

export const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------
//  Tinte (destello blanco al recibir daño, azul al ralentizar)
// ---------------------------------------------------------------------
const offscreens = new Map();
function getOff(size, k) {
  k = Math.max(0.25, k || 1);
  const key = size + ':' + k;
  let c = offscreens.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * k);
    offscreens.set(key, c);
  }
  return c;
}

/**
 * Dibuja algo (draw(ctx, cx, cy)) teñido de un color. Se pinta en un canvas
 * auxiliar y se rellena con 'source-atop', así el tinte respeta la silueta.
 */
export function drawTinted(ctx, x, y, size, k, color, amount, draw) {
  k = Math.max(0.25, k || 1);
  const o = getOff(size, k);
  const c = o.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, o.width, o.height);
  c.setTransform(k, 0, 0, k, 0, 0);
  draw(c, size / 2, size / 2);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = amount;
  c.fillStyle = color;
  c.fillRect(0, 0, o.width, o.height);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  ctx.drawImage(o, x - size / 2, y - size / 2, size, size);
}

// ---------------------------------------------------------------------
//  Partículas
// ---------------------------------------------------------------------
export class Particles {
  constructor() { this.list = []; }
  clear() { this.list.length = 0; }

  add(p) {
    if (this.list.length > 900) return;
    this.list.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, ay: 0, drag: 0, life: 1, size: 3, size2: null,
      color: '#fff', alpha: 1, shape: 'circle', rot: 0, vr: 0, glow: false, w: 6, h: 3,
    }, p, { max: p.life ?? 1 }));
  }

  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life -= dt;
      if (p.life <= 0) { l[i] = l[l.length - 1]; l.pop(); continue; }
      p.vy += p.ay * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const k = p.life / p.max;
      const size = p.size2 != null ? p.size2 + (p.size - p.size2) * k : p.size;
      ctx.globalAlpha = Math.max(0, p.alpha * Math.min(1, k * 1.5));
      ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.1, size), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // --- Efectos preparados ---
  spark(x, y, blue = false) {
    const c = blue ? (Math.random() < 0.5 ? '#6ab8ff' : '#dff2ff') : (Math.random() < 0.5 ? '#ffb347' : '#ffd86b');
    this.add({ x: x + rand(-8, 8), y, vx: rand(-20, 20), vy: rand(-90, -50), ay: 30, life: rand(0.5, 0.9),
      size: rand(1.2, 2.4), color: c, glow: true });
  }
  smoke(x, y) {
    this.add({ x: x + rand(-6, 6), y, vx: rand(-6, 10), vy: rand(-30, -20), life: rand(1.4, 2.2),
      size: rand(4, 6), size2: 16, color: '#6d7380', alpha: 0.28 });
  }
  splinters(x, y, color = '#9a6b3f', n = 14) {
    for (let i = 0; i < n; i++) {
      this.add({ x, y: y + rand(-15, 15), vx: rand(-60, 160), vy: rand(-180, -40), ay: 420, life: rand(0.6, 1),
        shape: 'rect', w: rand(4, 9), h: rand(2, 3), rot: rand(0, 6), vr: rand(-12, 12), color });
    }
  }
  explosion(x, y) {
    for (let i = 0; i < 40; i++) {
      const a = rand(0, Math.PI * 2), s = rand(60, 320);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, drag: 2.5, life: rand(0.4, 0.9),
        size: rand(4, 10), size2: 1, color: ['#ffd86b', '#ff9a3c', '#ff5a1f', '#fff1c4'][i % 4], glow: true });
    }
    for (let i = 0; i < 16; i++) {
      this.add({ x: x + rand(-40, 40), y: y + rand(-30, 30), vx: rand(-30, 30), vy: rand(-50, -20), life: rand(1, 1.8),
        size: rand(8, 14), size2: 32, color: '#5b5560', alpha: 0.4 });
    }
    this.splinters(x, y, '#7a4a22', 12);
  }
  frostBurst(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(30, 110);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 3, life: rand(0.3, 0.6),
        size: rand(1.5, 3.5), color: '#bfe9ff', glow: true });
    }
  }
  dust(x, y, n = 10, color = '#e8eef5') {
    for (let i = 0; i < n; i++) {
      this.add({ x: x + rand(-20, 20), y: y + rand(-6, 6), vx: rand(-50, 50), vy: rand(-60, -10), ay: 120, life: rand(0.4, 0.8),
        size: rand(2, 4), color });
    }
  }
  souls(x, y) {
    for (let i = 0; i < 18; i++) {
      this.add({ x: x + rand(-20, 20), y: y + rand(-10, 30), vx: rand(-15, 15), vy: rand(-90, -30), life: rand(0.6, 1.2),
        size: rand(2, 4), size2: 0.5, color: '#7dff9a', glow: true });
    }
  }
  iceWave(x0, x1, y) {
    for (let x = x0; x < x1; x += 14) {
      this.add({ x, y: y + rand(-40, 40), vx: rand(-20, 20), vy: rand(-40, 10), life: rand(0.6, 1.2),
        size: rand(2, 5), color: Math.random() < 0.5 ? '#dff6ff' : '#8fd4ff', glow: true });
    }
  }
  embers(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = rand(0, Math.PI * 2), s = rand(40, 120);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 4, life: rand(0.3, 0.6),
        size: rand(2, 3.5), color: '#ffc04d', glow: true });
    }
  }
}

// ---------------------------------------------------------------------
//  Fondo: cielo, aurora boreal, montañas, nieve y niebla
// ---------------------------------------------------------------------
export class Background {
  constructor() {
    this.t = 0;
    const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
    this.flakes = Array.from({ length: 140 }, () => this.newFlake(true));
    const rnd = seeded(1234);
    this.stars = Array.from({ length: 90 }, () => ({ x: rnd() * W, y: rnd() * H * 0.7, r: rnd() * 1.3 + 0.3, p: rnd() * 6 }));
    this.ridges = [0, 1].map((layer) => {
      const pts = [];
      const r2 = seeded(99 + layer * 17);
      let h = 0.5;
      for (let x = -40; x <= W + 40; x += layer ? 34 : 52) {
        h += (r2() - 0.5) * 0.7;
        h = Math.max(0.1, Math.min(1, h));
        pts.push({ x, h: (r2() < 0.25 ? h * 1.35 : h) });
      }
      return pts;
    });
    this.fogBlobs = Array.from({ length: 9 }, (_, i) => ({ x: rand(0, W), y: rand(150, 650), r: rand(90, 170), s: rand(8, 20), p: i }));
  }

  newFlake(anywhere) {
    const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
    return { x: rand(-50, W), y: anywhere ? rand(0, H) : rand(-30, -5), r: rand(0.8, 2.6), s: rand(25, 70), d: rand(0.5, 1.6), p: rand(0, 6) };
  }

  update(dt) {
    this.t += dt;
    const H = CONFIG.canvas.height;
    for (const f of this.flakes) {
      f.y += f.s * dt;
      f.x += (Math.sin(this.t * f.d + f.p) * 12 + 8) * dt;
      if (f.y > H + 5) Object.assign(f, this.newFlake(false));
    }
    for (const b of this.fogBlobs) {
      b.x -= b.s * dt;
      if (b.x < -200) { b.x = CONFIG.canvas.width + 200; b.y = rand(150, 650); }
    }
  }

  drawSky(ctx, zone, horizon) {
    const W = CONFIG.canvas.width;
    const g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, zone.sky[0]);
    g.addColorStop(0.6, zone.sky[1]);
    g.addColorStop(1, zone.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, horizon + 2);
    for (const s of this.stars) {
      if (s.y > horizon) continue;
      ctx.globalAlpha = 0.4 + Math.sin(this.t * 2 + s.p) * 0.3;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  /** Aurora boreal: bandas onduladas verdes y violetas con degradados. */
  drawAurora(ctx, horizon, strength = 1) {
    const W = CONFIG.canvas.width, t = this.t;
    const bands = [
      { base: horizon * 0.28, amp: 26, h: horizon * 0.45, c1: 'rgba(80,255,170,', c2: 'rgba(60,200,255,', sp: 0.25, ph: 0 },
      { base: horizon * 0.18, amp: 34, h: horizon * 0.38, c1: 'rgba(170,90,255,', c2: 'rgba(80,255,170,', sp: -0.18, ph: 2 },
      { base: horizon * 0.42, amp: 18, h: horizon * 0.3, c1: 'rgba(110,255,200,', c2: 'rgba(200,120,255,', sp: 0.32, ph: 4 },
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bands) {
      const a = (0.16 + Math.sin(t * 0.4 + b.ph) * 0.06) * strength;
      const top = [];
      for (let x = -20; x <= W + 20; x += 16) {
        const y = b.base + Math.sin(x * 0.0045 + t * b.sp + b.ph) * b.amp + Math.sin(x * 0.013 - t * 0.6 + b.ph) * b.amp * 0.35;
        top.push([x, y]);
      }
      const g = ctx.createLinearGradient(0, b.base - b.amp, 0, b.base + b.h);
      g.addColorStop(0, b.c1 + '0)');
      g.addColorStop(0.25, b.c1 + a + ')');
      g.addColorStop(0.6, b.c2 + a * 0.6 + ')');
      g.addColorStop(1, b.c2 + '0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(top[0][0], top[0][1]);
      for (const [x, y] of top) ctx.lineTo(x, y);
      for (let i = top.length - 1; i >= 0; i--) ctx.lineTo(top[i][0], top[i][1] + b.h);
      ctx.closePath();
      ctx.fill();
      // Cortinas verticales
      for (let i = 0; i < top.length; i += 3) {
        const [x, y] = top[i];
        const sh = Math.sin(t * 1.3 + i * 0.7 + b.ph) * 0.5 + 0.5;
        ctx.fillStyle = b.c1 + (a * 0.35 * sh) + ')';
        ctx.fillRect(x, y, 3, b.h * 0.8);
      }
    }
    ctx.restore();
  }

  drawMountains(ctx, zone, horizon, scaleY = 1) {
    const W = CONFIG.canvas.width;
    this.ridges.forEach((pts, layer) => {
      const maxH = (layer ? 55 : 95) * scaleY;
      const g = ctx.createLinearGradient(0, horizon - maxH, 0, horizon);
      g.addColorStop(0, layer ? zone.mountains[1] : zone.mountains[0]);
      g.addColorStop(1, layer ? zone.mountains[1] : zone.mountains[0]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-40, horizon);
      for (const p of pts) ctx.lineTo(p.x, horizon - p.h * maxH);
      ctx.lineTo(W + 40, horizon);
      ctx.closePath();
      ctx.fill();
      // Nieve en las cumbres
      ctx.fillStyle = layer ? 'rgba(235,245,255,0.35)' : 'rgba(235,245,255,0.55)';
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        if (p.h < 0.6) continue;
        const y = horizon - p.h * maxH;
        ctx.beginPath();
        ctx.moveTo(p.x, y);
        ctx.lineTo(p.x - 14, y + 16 * scaleY);
        ctx.lineTo(p.x + 12, y + 14 * scaleY);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  drawTrees(ctx, horizon) {
    const rnd = seeded(5);
    ctx.fillStyle = '#0d1520';
    for (let x = -10; x < CONFIG.canvas.width + 20; x += 18 + rnd() * 20) {
      const h = 25 + rnd() * 35;
      ctx.beginPath();
      ctx.moveTo(x, horizon - h);
      ctx.lineTo(x - h * 0.28, horizon);
      ctx.lineTo(x + h * 0.28, horizon);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawSnow(ctx, alpha = 0.9, storm = false) {
    ctx.fillStyle = '#ffffff';
    if (storm) {
      // Ventisca: copos convertidos en rachas
      const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
      ctx.strokeStyle = '#ffffff';
      this.flakes.forEach((f, i) => {
        const x = (((f.x - this.t * (420 + (i % 5) * 90)) % W) + W) % W, y = (f.y + this.t * 60) % H;
        ctx.globalAlpha = 0.35 + f.r / 6; ctx.lineWidth = f.r;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + f.r * 10, y - 6); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    for (const f of this.flakes) {
      ctx.globalAlpha = alpha * (0.4 + f.r / 4);
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFog(ctx, strength) {
    if (!strength) return;
    for (const b of this.fogBlobs) {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      const a = strength * (0.35 + 0.15 * Math.sin(this.t * 0.5 + b.p));
      g.addColorStop(0, `rgba(210,220,235,${a})`);
      g.addColorStop(1, 'rgba(210,220,235,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  /**
   * Fondo de batalla a pantalla completa (v = zona visible: w, h, ox, oy).
   * El mundo de 1280x720 se dibuja después encima, centrado; aquí se
   * prolongan cielo, aurora, montañas, valla y suelo nevado hasta los bordes.
   */
  drawBackdrop(ctx, zone, v, horizon) {
    const hz = v.oy + horizon;                 // horizonte en coordenadas de pantalla
    const sx = v.w / CONFIG.canvas.width;      // estiramiento horizontal del cielo
    // Cielo
    const g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, zone.sky[0]);
    g.addColorStop(0.6, zone.sky[1]);
    g.addColorStop(1, zone.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, hz + 2);
    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {
      const y = s.y * (hz / CONFIG.canvas.height) * 1.4;
      if (y > hz - 20) continue;
      ctx.globalAlpha = 0.4 + Math.sin(this.t * 2 + s.p) * 0.3;
      ctx.fillRect(s.x * sx, y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Aurora, montañas y árboles estirados a lo ancho
    ctx.save();
    ctx.translate(0, v.oy);
    ctx.scale(sx, 1);
    this.drawAurora(ctx, horizon);
    this.drawMountains(ctx, zone, horizon - 6);
    if (zone.trees) this.drawTrees(ctx, horizon - 6);
    ctx.restore();

    // Suelo exterior nevado
    const og = ctx.createLinearGradient(0, hz - 12, 0, v.h);
    og.addColorStop(0, shade(zone.outside, 0.15));
    og.addColorStop(1, shade(zone.outside, -0.12));
    ctx.fillStyle = og;
    ctx.fillRect(0, hz - 12, v.w, v.h - hz + 12);

    // Valla del fondo, alineada con la del tablero (postes cada 34 px)
    const top = hz - 40, bottom = hz - 2;
    const wood = zone.darkness ? '#6b4a32' : '#9a6a40';
    rrect(ctx, -10, top + 10, v.w + 20, 8, 3, shade(wood, -0.1), { lw: 2.5 });
    rrect(ctx, -10, top + 24, v.w + 20, 8, 3, shade(wood, -0.1), { lw: 2.5 });
    const first = ((v.ox + 112) % 34) - 34;
    for (let x = first; x < v.w + 34; x += 34) {
      const h = bottom - top - 2;
      blob(ctx, (c) => {
        c.moveTo(x - 8, bottom); c.lineTo(x - 8, bottom - h + 8); c.lineTo(x, bottom - h);
        c.lineTo(x + 8, bottom - h + 8); c.lineTo(x + 8, bottom); c.closePath();
      }, wood, { y0: bottom - h, y1: bottom, lw: 2.5 });
      blob(ctx, (c) => {
        c.moveTo(x - 8, bottom - h + 9); c.lineTo(x, bottom - h - 2); c.lineTo(x + 8, bottom - h + 9);
        c.quadraticCurveTo(x, bottom - h + 5, x - 8, bottom - h + 9); c.closePath();
      }, '#ffffff', { lw: 0, fill: '#f6fbff' });
    }
    // Banco de nieve
    ctx.beginPath();
    ctx.moveTo(0, hz + 4);
    for (let x = 0; x <= v.w; x += 24) ctx.quadraticCurveTo(x + 12, hz - 18 + Math.sin(x) * 3, x + 24, hz - 4);
    ctx.lineTo(v.w, hz + 4);
    ctx.closePath();
    ctx.fillStyle = '#f6fbff';
    ctx.fill();

    // Pinos nevados en los márgenes
    const rnd = seeded(31);
    for (let i = 0; i < 40; i++) {
      const x = rnd() * v.w, y = hz + 30 + rnd() * (v.h - hz - 60);
      const inWorld = x > v.ox - 20 && x < v.ox + CONFIG.canvas.width + 20 && y < v.oy + CONFIG.canvas.height;
      if (inWorld) continue;
      for (let j = 0; j < 3; j++) {
        const w = 18 - j * 4, yy = y - j * 11;
        blob(ctx, (c) => { c.moveTo(x - w, yy); c.lineTo(x, yy - 18); c.lineTo(x + w, yy); c.closePath(); }, '#3f6b5a', { y0: yy - 18, y1: yy, lw: 2.5 });
        blob(ctx, (c) => { c.moveTo(x - w * 0.5, yy - 9); c.lineTo(x, yy - 18); c.lineTo(x + w * 0.5, yy - 9); c.closePath(); }, '#ffffff', { lw: 0, fill: '#f6fbff' });
      }
      rrect(ctx, x - 3, y, 6, 8, 2, '#7a4a28', { lw: 2 });
    }

    // Franja inferior (donde va la barra de progreso)
    const by = v.oy + 650, bh = 70;
    const bg = ctx.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, 'rgba(30,40,60,0.35)');
    bg.addColorStop(1, 'rgba(30,40,60,0.6)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, by, v.w, bh);
    if (v.h > by + bh) {
      // Por debajo, otra vez nieve (pantallas más altas que 16:9)
      ctx.fillStyle = '#f6fbff';
      ctx.beginPath();
      ctx.moveTo(0, by + bh);
      for (let x = 0; x <= v.w; x += 30) ctx.quadraticCurveTo(x + 15, by + bh + 10, x + 30, by + bh);
      ctx.lineTo(v.w, by + bh + 6);
      ctx.lineTo(0, by + bh + 6);
      ctx.closePath();
      ctx.fill();
    }

    // Oscuridad de la zona (el bosque es más oscuro)
    if (zone.darkness) {
      ctx.fillStyle = `rgba(5,10,25,${zone.darkness})`;
      ctx.fillRect(0, hz - 10, v.w, v.h - hz + 10);
    }
  }

  /** Fondo completo para menús. */
  drawMenu(ctx, zone) {
    const W = CONFIG.canvas.width, H = CONFIG.canvas.height;
    const horizon = 520;
    this.drawSky(ctx, zone, horizon);
    this.drawAurora(ctx, horizon, 1.4);
    this.drawMountains(ctx, zone, horizon, 2.2);
    const g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, '#c9d9ea');
    g.addColorStop(1, '#eef4fa');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon, W, H - horizon);
    this.drawSnow(ctx, 1);
  }
}
