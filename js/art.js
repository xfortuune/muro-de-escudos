// =====================================================================
//  Kit de dibujo "cartoon": contorno grueso, sombreado con degradados,
//  brillos y ojos expresivos. Lo usan los dibujos de sustitución de
//  defensores y enemigos (mientras no haya sprites).
// =====================================================================

export const TAU = Math.PI * 2;
export const INK = '#2a1a12';

// ---------------------------------------------------------------- color
const cache = new Map();
function rgb(hex) {
  let c = cache.get(hex);
  if (!c) {
    if (hex.startsWith('rgb')) { c = hex.match(/\d+/g).slice(0, 3).map(Number); cache.set(hex, c); return c; } // color ya sombreado
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    cache.set(hex, c);
  }
  return c;
}

/** Aclara (amt > 0) u oscurece (amt < 0) un color hex. */
export function shade(hex, amt) {
  const [r, g, b] = rgb(hex);
  const f = (v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

// ------------------------------------------------------------- trazos
export function outline(ctx, lw = 3, color = INK) {
  if (!lw) return;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/** Degradado radial con luz arriba a la izquierda. */
export function ballGrad(ctx, x, y, r, base) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.15);
  g.addColorStop(0, shade(base, 0.38));
  g.addColorStop(0.55, base);
  g.addColorStop(1, shade(base, -0.38));
  return g;
}

/** Degradado vertical: claro arriba, oscuro abajo. */
export function vGrad(ctx, y0, y1, base, light = 0.3, dark = -0.3) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(base, light));
  g.addColorStop(1, shade(base, dark));
  return g;
}

export function highlight(ctx, x, y, rx, ry, a = 0.5, rot = -0.5) {
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
  ctx.fill();
}

/** Elipse sombreada con contorno y brillo. */
export function ball(ctx, x, y, rx, ry, base, { lw = 3, rot = 0, hl = true } = {}) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = ballGrad(ctx, x, y, Math.max(rx, ry), base);
  ctx.fill();
  outline(ctx, lw);
  if (hl) highlight(ctx, x - rx * 0.38, y - ry * 0.45, rx * 0.3, ry * 0.18);
}

/** Rellena un camino construido por build() con sombreado vertical y contorno. */
export function blob(ctx, build, base, { y0 = -40, y1 = 40, lw = 3, fill } = {}) {
  ctx.beginPath();
  build(ctx);
  ctx.fillStyle = fill || vGrad(ctx, y0, y1, base);
  ctx.fill();
  outline(ctx, lw);
}

export function rrect(ctx, x, y, w, h, r, base, { lw = 3, light = 0.3, dark = -0.3 } = {}) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = vGrad(ctx, y, y + h, base, light, dark);
  ctx.fill();
  outline(ctx, lw);
}

/** Sombra suave en el suelo. */
export function softShadow(ctx, x, y, w, h = 9, a = 0.32) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, w);
  g.addColorStop(0, `rgba(20,30,50,${a})`);
  g.addColorStop(1, 'rgba(20,30,50,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, h / w);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, w, 0, TAU); ctx.fill();
  ctx.restore();
}

// --------------------------------------------------------------- caras
/**
 * Ojo cartoon: esclerótica con contorno, pupila que mira, brillo y
 * párpado opcional (lid 0..1, color del párpado lidColor).
 */
export function eye(ctx, x, y, r, o = {}) {
  const { lookX = 0.35, lookY = 0, lid = 0, lidColor = '#e8b98f', white = '#ffffff',
    pupil = '#1d1410', iris = null, lw = 2, pupilScale = 0.52, angry = 0, lidAngle = 0 } = o;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.1, 0, 0, TAU);
  ctx.fillStyle = white;
  ctx.fill();
  outline(ctx, lw);
  const px = x + lookX * r * 0.42, py = y + lookY * r * 0.4;
  if (iris) {
    ctx.fillStyle = iris;
    ctx.beginPath(); ctx.arc(px, py, r * (pupilScale + 0.18), 0, TAU); ctx.fill();
  }
  ctx.fillStyle = pupil;
  ctx.beginPath(); ctx.arc(px, py, r * pupilScale, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px - r * 0.2, py - r * 0.25, r * 0.18, 0, TAU); ctx.fill();
  if (lid > 0) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.1, 0, 0, TAU); ctx.clip();
    ctx.translate(x, y); ctx.rotate(lidAngle);
    ctx.fillStyle = lidColor;
    ctx.fillRect(-r * 1.5, -r * 1.2, r * 3, r * 2.2 * lid);
    ctx.beginPath(); ctx.moveTo(-r * 1.5, -r * 1.2 + r * 2.2 * lid); ctx.lineTo(r * 1.5, -r * 1.2 + r * 2.2 * lid);
    ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(lidAngle);
    ctx.beginPath(); ctx.moveTo(-r, -r * 1.2 + r * 2.2 * lid); ctx.lineTo(r, -r * 1.2 + r * 2.2 * lid);
    outline(ctx, lw);
    ctx.restore();
  }
  if (angry) {
    ctx.beginPath();
    ctx.moveTo(x - r * 1.1 * angry, y - r * 1.25 - r * 0.35);
    ctx.lineTo(x + r * 1.1 * angry, y - r * 1.25 + r * 0.25);
    outline(ctx, lw + 1.2);
  }
}

/** Ceja (dir > 0: inclinada hacia el centro = enfado). */
export function brow(ctx, x, y, w, tilt, lw = 3) {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - tilt);
  ctx.lineTo(x + w / 2, y + tilt);
  outline(ctx, lw);
}

export function smile(ctx, x, y, w, depth = 6, lw = 2.5) {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x, y + depth, x + w / 2, y);
  outline(ctx, lw);
}

/** Boca abierta con dientes. */
export function openMouth(ctx, x, y, w, h, { teeth = true, color = '#3a1414' } = {}) {
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, Math.max(1, h / 2), 0, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  outline(ctx, 2);
  if (teeth && h > 4) {
    ctx.fillStyle = '#f3ecd6';
    ctx.fillRect(x - w * 0.3, y - h / 2 + 0.5, w * 0.18, h * 0.32);
    ctx.fillRect(x + w * 0.05, y - h / 2 + 0.5, w * 0.16, h * 0.28);
  }
}

/**
 * Aplica "squash & stretch" respecto a los pies (footY).
 * Devuelve una función para deshacer la transformación.
 */
export function squash(ctx, x, footY, sx, sy) {
  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(sx, sy);
  ctx.translate(-x, -footY);
  return () => ctx.restore();
}

// ------------------------------------------------------------ banderas
/** Colores de las banderas: Suecia (se) y Noruega (no). */
export const FLAGS = {
  se: { field: '#006aa7', cross: '#fecc00' },
  no: { field: '#ba0c2f', cross: '#ffffff', inner: '#00205b' },
};

/** Los carriles alternan: pares = Suecia, impares = Noruega. */
export const laneFlag = (r) => (r % 2 ? 'no' : 'se');

/**
 * Pinta una cruz nórdica en el rectángulo (normalmente dentro de un clip).
 * (cx, cy) = centro de la cruz; bar = grosor del brazo.
 */
export function nordicCross(ctx, x, y, w, h, kind, cx, cy, bar, { field = true } = {}) {
  const f = FLAGS[kind] || FLAGS.se;
  if (field) { ctx.fillStyle = f.field; ctx.fillRect(x, y, w, h); }
  ctx.fillStyle = f.cross;
  ctx.fillRect(cx - bar / 2, y, bar, h);
  ctx.fillRect(x, cy - bar / 2, w, bar);
  if (f.inner) {
    const b2 = bar * 0.5;
    ctx.fillStyle = f.inner;
    ctx.fillRect(cx - b2 / 2, y, b2, h);
    ctx.fillRect(x, cy - b2 / 2, w, b2);
  }
}

/** Bandera ondeando al viento, sujeta por su borde izquierdo en (x, y). */
export function wavingFlag(ctx, x, y, w, h, kind, t) {
  const f = FLAGS[kind] || FLAGS.se;
  const step = 2;
  const cxRel = w * 0.36, bar = h * 0.24, b2 = bar * 0.5;
  const off = (i) => Math.sin(t * 5 - i * 0.18) * 3.2 * (i / w);
  for (let i = 0; i < w; i += step) {
    const yy = y + off(i);
    const cw = step + 0.6;
    ctx.fillStyle = f.field;
    ctx.fillRect(x + i, yy, cw, h);
    ctx.fillStyle = f.cross;
    if (Math.abs(i - cxRel) < bar / 2) ctx.fillRect(x + i, yy, cw, h);
    else ctx.fillRect(x + i, yy + h / 2 - bar / 2, cw, bar);
    if (f.inner) {
      ctx.fillStyle = f.inner;
      if (Math.abs(i - cxRel) < b2 / 2) ctx.fillRect(x + i, yy, cw, h);
      else ctx.fillRect(x + i, yy + h / 2 - b2 / 2, cw, b2);
    }
  }
  // Sombra suave y contorno
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < w; i += step) {
    const s = Math.cos(t * 5 - i * 0.18);
    if (s > 0.3) ctx.fillRect(x + i, y + off(i), step + 0.6, h);
  }
  ctx.beginPath();
  for (let i = 0; i <= w; i += 4) ctx.lineTo(x + i, y + off(i));
  for (let i = w; i >= 0; i -= 4) ctx.lineTo(x + i, y + h + off(i));
  ctx.closePath();
  outline(ctx, 2);
}
