import { CONFIG } from './config.js';
import {
  TAU, INK, shade, outline, ball, blob, rrect, softShadow, eye, brow, smile, openMouth, squash, highlight,
} from './art.js';

// =====================================================================
//  Dibujos de sustitución de los ENEMIGOS (estilo cartoon, miran a la izquierda)
//  (x, y) = centro del carril; los pies quedan en y + 36.
// =====================================================================

function stroke2(ctx, build, color, w) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath(); build(ctx);
  ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke();
  ctx.beginPath(); build(ctx);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}

/** Pierna que oscila desde la cadera. */
function leg(ctx, hx, hy, angle, color, len = 22) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  rrect(ctx, -4.5, 0, 9, len, 4, color, { lw: 2.5 });
  rrect(ctx, -9, len - 5, 14, 7, 3, '#3a2c24', { lw: 2.5 });
  ctx.restore();
}

/** Troll del bosque chibi: narizota, orejas caídas, pelo de musgo, cola y garrote. */
function troll(ctx, x, y, t, st, o = {}) {
  const skin = o.skin || '#8fae6a';
  const fur = o.fur || '#7a5236';
  const w = st.walking ? Math.sin(t * 5) : 0;
  const bob = st.walking ? Math.abs(Math.sin(t * 5)) * -2.5 : 0;

  // Cola con borla
  stroke2(ctx, (c) => { c.moveTo(x + 12, y + 14 + bob); c.quadraticCurveTo(x + 32, y + 16, x + 34, y + 2 + Math.sin(t * 4) * 4); }, skin, 4);
  ball(ctx, x + 35, y + Math.sin(t * 4) * 4, 6, 6, '#5a7a3a', { lw: 2.5, hl: false });

  // Piernas cortas con pies grandes
  ctx.save(); ctx.translate(x + 6, y + 14 + bob); ctx.rotate(-w * 0.4);
  rrect(ctx, -5, 0, 10, 16, 4, shade(skin, -0.2), { lw: 2.5 });
  ball(ctx, -4, 19, 10, 5, shade(skin, -0.25), { lw: 2.5, hl: false });
  ctx.restore();
  ctx.save(); ctx.translate(x - 6, y + 14 + bob); ctx.rotate(w * 0.4);
  rrect(ctx, -5, 0, 10, 16, 4, skin, { lw: 2.5 });
  ball(ctx, -4, 19, 10, 5, shade(skin, -0.1), { lw: 2.5, hl: false });
  ctx.restore();

  // Barriga y chaleco de piel
  ball(ctx, x, y + 2 + bob, 20, 19, skin);
  blob(ctx, (c) => {
    c.moveTo(x - 18, y - 6 + bob); c.lineTo(x - 20, y + 14 + bob); c.lineTo(x - 12, y + 10 + bob); c.lineTo(x - 6, y + 18 + bob);
    c.lineTo(x - 4, y - 8 + bob); c.closePath();
  }, fur, { y0: y - 8, y1: y + 18, lw: 2.5 });
  blob(ctx, (c) => {
    c.moveTo(x + 18, y - 6 + bob); c.lineTo(x + 20, y + 14 + bob); c.lineTo(x + 12, y + 10 + bob); c.lineTo(x + 6, y + 18 + bob);
    c.lineTo(x + 4, y - 8 + bob); c.closePath();
  }, fur, { y0: y - 8, y1: y + 18, lw: 2.5 });
  ctx.fillStyle = 'rgba(40,60,20,0.25)';
  ctx.beginPath(); ctx.arc(x + 2, y + 6 + bob, 2, 0, TAU); ctx.fill();

  // Cabeza
  const tilt = Math.sin(t * 2.2) * 0.05;
  ctx.save();
  ctx.translate(x - 4, y - 24 + bob);
  ctx.rotate(tilt);
  // Orejas largas y caídas
  blob(ctx, (c) => { c.moveTo(10, -6); c.quadraticCurveTo(28, -8, 30, 6); c.quadraticCurveTo(20, 2, 12, 4); c.closePath(); }, skin, { y0: -8, y1: 6, lw: 2.5 });
  blob(ctx, (c) => { c.moveTo(-12, -8); c.quadraticCurveTo(-26, -14, -30, -2); c.quadraticCurveTo(-20, -4, -12, 2); c.closePath(); }, shade(skin, -0.1), { y0: -14, y1: 2, lw: 2.5 });
  ball(ctx, 0, 0, 19, 18, skin);
  // Pelo de musgo con ramitas
  blob(ctx, (c) => {
    c.moveTo(-17, -6); c.quadraticCurveTo(-18, -22, -4, -20); c.quadraticCurveTo(2, -28, 10, -20);
    c.quadraticCurveTo(20, -20, 17, -6); c.quadraticCurveTo(8, -12, 0, -10); c.quadraticCurveTo(-8, -12, -17, -6); c.closePath();
  }, '#4f7a3a', { y0: -28, y1: -6, lw: 2.5 });
  stroke2(ctx, (c) => { c.moveTo(4, -22); c.lineTo(10, -34); c.moveTo(8, -28); c.lineTo(14, -30); }, '#7a5236', 2);
  // Ojillos y cejas
  eye(ctx, -9, -4, 4.6, { lookX: -0.8, lw: 2 });
  eye(ctx, 3, -5, 4.2, { lookX: -0.8, lw: 2 });
  brow(ctx, -9, -11, 9, 2, 2.5);
  brow(ctx, 3, -12, 8, -1, 2.5);
  // Narizota de patata
  ball(ctx, -16, 4, 9, 8, shade(skin, 0.05), { lw: 2.5 });
  // Boca con colmillo
  ctx.beginPath(); ctx.moveTo(-10, 12); ctx.quadraticCurveTo(-2, 15 + (st.attacking ? Math.sin(t * 12) * 3 : 0), 6, 11); outline(ctx, 2.5);
  blob(ctx, (c) => { c.moveTo(-6, 12); c.lineTo(-4, 6); c.lineTo(-2, 13); c.closePath(); }, '#f3ecd6', { y0: 6, y1: 13, lw: 1.5 });
  ctx.restore();

  // Brazo con garrote
  const sw = st.attacking ? Math.sin(t * 10) * 0.9 : -0.2 + Math.sin(t * 5) * 0.08;
  ctx.save();
  ctx.translate(x - 12, y - 2 + bob);
  ctx.rotate(-0.6 + sw);
  stroke2(ctx, (c) => { c.moveTo(0, 0); c.lineTo(-14, 0); }, skin, 6);
  blob(ctx, (c) => { c.moveTo(-14, -3); c.quadraticCurveTo(-22, -26, -16, -34); c.quadraticCurveTo(-6, -32, -10, -4); c.closePath(); }, '#8a5a30', { y0: -34, y1: -3, lw: 2.5 });
  ball(ctx, -15, -27, 2, 2, '#5a3a1e', { lw: 0, hl: false });
  ball(ctx, -14, 0, 5.5, 5.5, skin, { lw: 2.5, hl: false });
  ctx.restore();
}

export function drawEnemyShape(ctx, type, x, y, t, st = {}) {
  const foot = y + 36;
  switch (type) {
    // ---------------------------------------------------- TROLL DEL BOSQUE
    case 'skogstroll':
      softShadow(ctx, x, foot, 30);
      troll(ctx, x, y, t, st);
      break;

    // ------------------------------------------------- TROLL CON ESCUDO
    case 'trollEscudo': {
      softShadow(ctx, x, foot, 32);
      troll(ctx, x, y, t, st, { skin: '#9cb072', fur: '#6a4a30' });
      if (!st.shieldBroken) {
        const sy = y + 4 + (st.walking ? Math.sin(t * 5) * 2 : 0);
        const sx = x - 28;
        // Escudo de corteza de abedul con hojas
        ball(ctx, sx, sy, 24, 27, '#e8e0cc', { lw: 3, hl: false });
        ctx.save();
        ctx.beginPath(); ctx.ellipse(sx, sy, 24, 27, 0, 0, TAU); ctx.clip();
        ctx.fillStyle = '#3a3a3a';
        for (let i = 0; i < 7; i++) ctx.fillRect(sx - 20 + (i * 37) % 36, sy - 22 + i * 7, 8 + (i % 3) * 4, 2.5);
        ctx.restore();
        ctx.beginPath(); ctx.ellipse(sx, sy, 24, 27, 0, 0, TAU);
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
        ctx.strokeStyle = '#7a5236'; ctx.lineWidth = 3.5; ctx.stroke();
        ball(ctx, sx - 12, sy - 22, 6, 3.5, '#5f9a4a', { lw: 2, rot: -0.6, hl: false });
        ball(ctx, sx - 4, sy - 26, 6, 3.5, '#6faa52', { lw: 2, rot: 0.4, hl: false });
        const hp = st.hpRatio ?? 1;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        if (hp < 0.8) { ctx.beginPath(); ctx.moveTo(sx - 14, sy - 14); ctx.lineTo(sx - 4, sy - 2); ctx.lineTo(sx - 10, sy + 8); ctx.stroke(); }
        if (hp < 0.6) { ctx.beginPath(); ctx.moveTo(sx + 16, sy + 4); ctx.lineTo(sx + 6, sy + 12); ctx.lineTo(sx + 10, sy + 22); ctx.stroke(); }
      }
      break;
    }

    // ------------------------------------------------------------ NISSE
    case 'nisse': {
      softShadow(ctx, x, foot, 22);
      const w = st.walking ? Math.sin(t * 9) : 0;
      const bob = st.walking ? Math.abs(Math.sin(t * 9)) * -3 : 0;
      const up = st.jumping ? -1 : 0;
      // Piernas
      rrect(ctx, x - 9 + w * 3, y + 20, 8, 12, 3, '#5f6670', { lw: 2.5 });
      rrect(ctx, x + 1 - w * 3, y + 20, 8, 12, 3, '#6f7680', { lw: 2.5 });
      ball(ctx, x - 7 + w * 3, y + 34, 7, 4, '#3a2a1e', { lw: 2, hl: false });
      ball(ctx, x + 3 - w * 3, y + 34, 7, 4, '#3a2a1e', { lw: 2, hl: false });
      // Cuerpo
      ball(ctx, x, y + 12 + bob, 13, 12, '#8a929c');
      rrect(ctx, x - 13, y + 14 + bob, 26, 4, 2, '#4a2e1a', { lw: 1.5 });
      // Brazos (arriba si salta)
      stroke2(ctx, (c) => { c.moveTo(x - 8, y + 8 + bob); c.lineTo(x - 18, y + (up ? -6 : 12) + bob); }, '#8a929c', 4);
      ball(ctx, x - 19, y + (up ? -8 : 13) + bob, 4, 4, '#f2c29a', { lw: 2, hl: false });
      // Cabeza, barba y nariz
      ball(ctx, x - 2, y - 6 + bob, 12, 11, '#f2c29a');
      blob(ctx, (c) => {
        c.moveTo(x - 13, y - 4 + bob); c.quadraticCurveTo(x - 14, y + 14 + bob, x - 2, y + 16 + bob);
        c.quadraticCurveTo(x + 10, y + 14 + bob, x + 9, y - 4 + bob); c.quadraticCurveTo(x - 2, y + 2 + bob, x - 13, y - 4 + bob); c.closePath();
      }, '#f4f6fa', { y0: y - 4, y1: y + 16, lw: 2.5 });
      ball(ctx, x - 9, y - 2 + bob, 6, 5.5, '#ef9a80', { lw: 2.5 });
      eye(ctx, x - 6, y - 9 + bob, 3.2, { lookX: -0.8, lw: 1.5 });
      // Gorro rojo puntiagudo caído
      const flop = Math.sin(t * 6) * 3;
      blob(ctx, (c) => {
        c.moveTo(x - 14, y - 10 + bob); c.quadraticCurveTo(x - 6, y - 44 + bob, x + 14, y - 40 + bob + flop);
        c.quadraticCurveTo(x + 22, y - 36 + bob + flop, x + 20, y - 28 + bob + flop);
        c.quadraticCurveTo(x + 14, y - 24 + bob, x + 11, y - 10 + bob); c.closePath();
      }, '#d43a2a', { y0: y - 44, y1: y - 10 });
      ball(ctx, x + 21, y - 27 + bob + flop, 4.5, 4.5, '#ffffff', { lw: 2, hl: false });
      rrect(ctx, x - 15, y - 13 + bob, 27, 6, 3, '#f0ead8', { lw: 2 });
      break;
    }

    // ------------------------------------------------------------ HULDRA
    case 'huldra': {
      softShadow(ctx, x, foot, 28);
      const sway = Math.sin(t * 2.5) * 2;
      const hair = '#f2d06a';
      // Cola de vaca asomando por detrás
      stroke2(ctx, (c) => { c.moveTo(x + 10, y + 16); c.quadraticCurveTo(x + 30, y + 22, x + 30 + sway, y + 4); }, '#e8c8a8', 3.5);
      ball(ctx, x + 31 + sway, y + 2, 5, 6, '#8a5a30', { lw: 2, hl: false });
      // Melena larga por detrás
      blob(ctx, (c) => {
        c.moveTo(x - 10, y - 30); c.quadraticCurveTo(x + 22, y - 30, x + 20 + sway, y + 14);
        c.quadraticCurveTo(x + 10, y + 20, x + 4, y + 4); c.closePath();
      }, hair, { y0: y - 30, y1: y + 18 });
      // Vestido verde
      blob(ctx, (c) => {
        c.moveTo(x - 10, y - 10); c.quadraticCurveTo(x - 24, y + 20, x - 22, y + 36);
        c.quadraticCurveTo(x, y + 40, x + 20, y + 36); c.quadraticCurveTo(x + 18, y + 14, x + 8, y - 10); c.closePath();
      }, '#4f8a4a', { y0: y - 10, y1: y + 38 });
      for (let i = 0; i < 3; i++) ball(ctx, x - 14 + i * 12, y + 32, 3, 3, i % 2 ? '#ffffff' : '#ffd24a', { lw: 1.2, hl: false });
      // Cara
      ball(ctx, x - 2, y - 22, 14, 14, '#f4dcc4');
      eye(ctx, x - 8, y - 23, 4.5, { lookX: -0.7, iris: '#3aa05a', pupilScale: 0.35 });
      eye(ctx, x + 3, y - 23, 4.5, { lookX: -0.7, iris: '#3aa05a', pupilScale: 0.35 });
      ctx.fillStyle = 'rgba(255,110,140,0.45)';
      ctx.beginPath(); ctx.ellipse(x - 12, y - 15, 3.5, 2, 0, 0, TAU); ctx.ellipse(x + 7, y - 15, 3.5, 2, 0, 0, TAU); ctx.fill();
      smile(ctx, x - 4, y - 13, 8, 3, 2);
      // Flequillo y corona de abedul
      blob(ctx, (c) => { c.moveTo(x - 16, y - 24); c.quadraticCurveTo(x - 6, y - 42, x + 14, y - 28); c.quadraticCurveTo(x + 2, y - 32, x - 16, y - 24); c.closePath(); }, hair, { y0: y - 40, y1: y - 24 });
      for (let i = 0; i < 4; i++) ball(ctx, x - 12 + i * 8, y - 36 + Math.abs(i - 1.5) * 2, 4.5, 3, i % 2 ? '#6faa52' : '#5f9a4a', { lw: 1.8, rot: 0.5 * (i - 1.5), hl: false });
      // Ramita mágica
      stroke2(ctx, (c) => { c.moveTo(x - 14, y + 2); c.lineTo(x - 30, y - 14); }, '#e8e0cc', 2.5);
      ball(ctx, x - 14, y + 2, 4.5, 4.5, '#f4dcc4', { lw: 2, hl: false });
      if (st.cast) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x - 30, y - 14, 2, x - 30, y - 14, 30);
        g.addColorStop(0, 'rgba(255,170,220,0.95)'); g.addColorStop(1, 'rgba(255,90,180,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x - 30, y - 14, 30, 0, TAU); ctx.fill();
        ctx.restore();
      }
      break;
    }

    // --------------------------------------------------------- FOSSEGRIM
    case 'fossegrim': {
      softShadow(ctx, x, foot, 28);
      const w = st.walking ? Math.sin(t * 4) : 0;
      const skin = '#9fd4e6';
      leg(ctx, x + 5, y + 12, -w * 0.35, '#3f6a8a');
      leg(ctx, x - 5, y + 12, w * 0.35, '#4a7a9a');
      // Cuerpo con capa de agua
      blob(ctx, (c) => {
        c.moveTo(x - 13, y - 8); c.quadraticCurveTo(x - 18, y + 12, x - 14, y + 18); c.lineTo(x + 14, y + 18);
        c.quadraticCurveTo(x + 18, y + 12, x + 13, y - 8); c.closePath();
      }, '#2f6f9a', { y0: y - 8, y1: y + 18 });
      rrect(ctx, x - 15, y + 8, 30, 5, 2, '#e0b43a', { lw: 1.8 });
      // Cabeza y pelo mojado
      ball(ctx, x - 2, y - 22, 15, 15, skin);
      blob(ctx, (c) => {
        c.moveTo(x - 16, y - 20); c.quadraticCurveTo(x - 10, y - 42, x + 12, y - 34);
        c.quadraticCurveTo(x + 22, y - 20, x + 16, y + 2); c.quadraticCurveTo(x + 10, y - 14, x + 4, y - 26);
        c.quadraticCurveTo(x - 6, y - 26, x - 16, y - 20); c.closePath();
      }, '#2f7f8a', { y0: y - 40, y1: y + 2 });
      eye(ctx, x - 9, y - 21, 4, { lookX: -0.6, lid: 0.45, lidColor: skin });
      eye(ctx, x + 1, y - 21, 4, { lookX: -0.6, lid: 0.45, lidColor: skin });
      smile(ctx, x - 4, y - 12, 7, 3, 2);
      // Violín bajo la barbilla y arco moviéndose
      ctx.save();
      ctx.translate(x - 14, y - 6);
      ctx.rotate(-0.5);
      ball(ctx, 0, 0, 7, 11, '#b0602a', { lw: 2.5 });
      rrect(ctx, -2, -22, 4, 14, 2, '#3a2a1e', { lw: 1.5 });
      ctx.restore();
      const bow = Math.sin(t * 10) * 10;
      stroke2(ctx, (c) => { c.moveTo(x - 30 + bow, y - 18); c.lineTo(x + bow * 0.3, y + 4); }, '#e8dcc0', 1.8);
      ball(ctx, x - 4 + bow * 0.3, y + 2, 4.5, 4.5, skin, { lw: 2, hl: false });
      break;
    }

    // ------------------------------------------------------------- MARA
    case 'mara': {
      const f = Math.sin(t * 3);
      // Capa de sombra flotante con bordes deshilachados
      ctx.save();
      ctx.globalAlpha *= 0.95;
      blob(ctx, (c) => {
        c.moveTo(x - 12, y - 24);
        c.quadraticCurveTo(x - 30, y, x - 26, y + 26);
        for (let i = 0; i < 5; i++) {
          const bx = x - 26 + i * 12;
          c.lineTo(bx + 6, y + 20 + Math.sin(t * 6 + i) * 5);
          c.lineTo(bx + 12, y + 30 + Math.sin(t * 6 + i + 1) * 5);
        }
        c.quadraticCurveTo(x + 32, y, x + 14, y - 24);
        c.closePath();
      }, '#3a3f6a', { y0: y - 24, y1: y + 30 });
      ctx.restore();
      // Melena flotante
      stroke2(ctx, (c) => { c.moveTo(x + 6, y - 36); c.quadraticCurveTo(x + 30, y - 30 + f * 4, x + 38, y - 12 + f * 6); }, '#1d2040', 5);
      // Cara pálida de luna
      ball(ctx, x - 2, y - 26, 14, 14, '#e8ecf8');
      eye(ctx, x - 8, y - 27, 4.4, { lookX: -0.7, white: '#fff6c0', iris: '#ffd24a', pupilScale: 0.25 });
      eye(ctx, x + 3, y - 27, 4.4, { lookX: -0.7, white: '#fff6c0', iris: '#ffd24a', pupilScale: 0.25 });
      openMouth(ctx, x - 3, y - 17, 6, 4, { teeth: false, color: '#2a2040' });
      // Manitas
      ball(ctx, x - 22, y - 4 + f * 3, 4.5, 4.5, '#e8ecf8', { lw: 2, hl: false });
      // Brillo nocturno
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y - 10, 4, x, y - 10, 46);
      g.addColorStop(0, 'rgba(120,130,255,0.25)'); g.addColorStop(1, 'rgba(80,90,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 10, 46, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }

    // ---------------------------------------------------------- LINDORM
    case 'lindorm': {
      softShadow(ctx, x, foot, 46);
      const wave = st.walking ? t * 5 : t * 1.5;
      const green = '#5f8a3a';
      // Cuerpo de serpiente (segmentos de cola a cabeza)
      const segs = 9;
      for (let i = segs - 1; i >= 0; i--) {
        const k = i / (segs - 1);
        const sx = x - 14 + k * 60;
        const sy = y + 18 - Math.sin(wave + k * 4) * 8 * k;
        const r = 14 - k * 8;
        ball(ctx, sx, sy, r + 2, r, i % 2 ? green : shade(green, 0.08), { lw: 2.5, hl: false });
        if (i % 2 === 0 && i > 0) {
          blob(ctx, (c) => { c.moveTo(sx - 4, sy - r + 1); c.lineTo(sx, sy - r - 8); c.lineTo(sx + 4, sy - r + 1); c.closePath(); }, '#e0b43a', { y0: sy - r - 8, y1: sy - r, lw: 1.8 });
        }
      }
      // Patita delantera
      rrect(ctx, x - 16, y + 18, 8, 14, 3, shade(green, -0.15), { lw: 2.5 });
      // Cuello y cabeza de dragón
      stroke2(ctx, (c) => { c.moveTo(x - 10, y + 14); c.quadraticCurveTo(x - 18, y - 4, x - 24, y - 12); }, green, 14);
      ball(ctx, x - 28, y - 16, 15, 12, '#6f9a44');
      blob(ctx, (c) => {
        c.moveTo(x - 36, y - 22); c.quadraticCurveTo(x - 58, y - 18, x - 56, y - 8);
        c.quadraticCurveTo(x - 44, y - 2 + (st.attacking ? Math.sin(t * 12) * 4 : 0), x - 32, y - 6); c.closePath();
      }, '#7aa84e', { y0: y - 22, y1: y - 2 });
      ball(ctx, x - 52, y - 15, 2, 2, INK, { lw: 0, hl: false });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(x - 48, y - 9); ctx.lineTo(x - 46, y - 3); ctx.lineTo(x - 44, y - 9); ctx.fill();
      // Cuernos
      blob(ctx, (c) => { c.moveTo(x - 24, y - 26); c.quadraticCurveTo(x - 18, y - 40, x - 8, y - 42); c.quadraticCurveTo(x - 14, y - 32, x - 18, y - 24); c.closePath(); }, '#f3ead0', { y0: y - 42, y1: y - 24, lw: 2 });
      eye(ctx, x - 32, y - 20, 5, { lookX: -0.8, iris: '#ffd24a', pupilScale: 0.3, lid: 0.3, lidColor: '#6f9a44', lidAngle: -0.3 });
      break;
    }

    case 'lobo': {
      softShadow(ctx, x, foot, 38);
      const r = st.walking ? Math.sin(t * 12) : 0;
      const bob = st.walking ? Math.abs(Math.cos(t * 12)) * -3 : 0;
      const fur = '#5b6170', dark = '#434856';
      // Patas traseras
      for (const [lx, ph, col] of [[-12, Math.PI, dark], [20, Math.PI + 0.6, dark], [-20, 0, fur], [12, 0.6, fur]]) {
        ctx.save(); ctx.translate(x + lx, y + 10 + bob); ctx.rotate(Math.sin(ph) * r * 0.6);
        rrect(ctx, -4.5, 0, 9, 24, 4, col, { lw: 2.5 });
        ctx.restore();
      }
      // Cola
      blob(ctx, (c) => {
        c.moveTo(x + 28, y - 2 + bob); c.quadraticCurveTo(x + 50, y - 6 + r * 4, x + 54, y - 22 + r * 3);
        c.quadraticCurveTo(x + 44, y - 12, x + 30, y + 10 + bob); c.closePath();
      }, fur, { y0: y - 22, y1: y + 10 });
      // Cuerpo
      ball(ctx, x + 4, y + 2 + bob, 33, 17, fur);
      blob(ctx, (c) => c.ellipse(x + 2, y + 11 + bob, 22, 6, 0, 0, TAU), '#a8afbd', { y0: y + 5, y1: y + 17, lw: 0 });
      // Cabeza
      const hb = (st.attacking ? Math.sin(t * 14) * 4 : 0) + bob;
      blob(ctx, (c) => { c.moveTo(x - 30, y - 22 + hb); c.lineTo(x - 26, y - 38 + hb); c.lineTo(x - 17, y - 22 + hb); c.closePath(); }, dark, { y0: y - 38, y1: y - 22, lw: 2.5 });
      ball(ctx, x - 26, y - 10 + hb, 17, 14, fur);
      blob(ctx, (c) => { c.moveTo(x - 36, y - 24 + hb); c.lineTo(x - 38, y - 40 + hb); c.lineTo(x - 26, y - 25 + hb); c.closePath(); }, fur, { y0: y - 40, y1: y - 24, lw: 2.5 });
      blob(ctx, (c) => {
        c.moveTo(x - 34, y - 14 + hb); c.quadraticCurveTo(x - 54, y - 12 + hb, x - 56, y - 4 + hb);
        c.quadraticCurveTo(x - 50, y + 2 + hb, x - 32, y + 0 + hb); c.closePath();
      }, '#6b7282', { y0: y - 14, y1: y + 2 });
      ball(ctx, x - 55, y - 7 + hb, 4, 3.5, '#1d1d24', { lw: 1.5 });
      // Colmillos
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(x - 48, y + 0 + hb); ctx.lineTo(x - 46, y + 6 + hb); ctx.lineTo(x - 44, y + hb); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 40, y + hb); ctx.lineTo(x - 38, y + 5 + hb); ctx.lineTo(x - 36, y + hb); ctx.fill();
      eye(ctx, x - 30, y - 14 + hb, 5.5, { lookX: -0.8, iris: '#ff5a3a', pupilScale: 0.3, angry: 0 });
      brow(ctx, x - 30, y - 22 + hb, 12, 3, 3);
      break;
    }

    case 'bergtroll': {
      softShadow(ctx, x, foot, 48, 10);
      const w = st.walking ? Math.sin(t * 2.5) : 0;
      const bob = st.walking ? Math.abs(Math.sin(t * 2.5)) * -3 : 0;
      rrect(ctx, x - 20 + w * 4, y + 14, 18, 24, 7, '#6d707a');
      rrect(ctx, x + 8 - w * 4, y + 14, 18, 24, 7, '#7d808a');
      // Cuerpo de roca
      ball(ctx, x + 6, y - 8 + bob, 44, 38, '#8d9099');
      ctx.fillStyle = 'rgba(40,45,60,0.25)';
      ctx.beginPath(); ctx.ellipse(x + 24, y + 2 + bob, 18, 22, 0.3, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(40,40,50,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 14, y - 30 + bob); ctx.lineTo(x + 22, y - 16 + bob); ctx.lineTo(x + 16, y - 4 + bob); ctx.stroke();
      // Musgo
      ball(ctx, x - 4, y - 40 + bob, 20, 8, '#6aa04e', { lw: 2.5, rot: 0.15 });
      ball(ctx, x + 28, y - 30 + bob, 11, 6, '#79b05a', { lw: 2, rot: -0.3 });
      // Cabeza
      ball(ctx, x - 24, y - 32 + bob, 18, 17, '#9a9da6');
      ball(ctx, x - 40, y - 28 + bob, 9, 8, '#a8abb4', { lw: 2.5 });
      eye(ctx, x - 26, y - 38 + bob, 4.5, { lookX: -0.7, iris: '#ffd24a', pupilScale: 0.3, lid: 0.35, lidColor: '#9a9da6', lidAngle: 0.3 });
      brow(ctx, x - 26, y - 46 + bob, 14, 3, 4);
      // Colmillos
      blob(ctx, (c) => { c.moveTo(x - 34, y - 20 + bob); c.lineTo(x - 31, y - 30 + bob); c.lineTo(x - 28, y - 20 + bob); c.closePath(); }, '#f3ecd6', { y0: y - 30, y1: y - 20, lw: 2 });
      blob(ctx, (c) => { c.moveTo(x - 22, y - 20 + bob); c.lineTo(x - 19, y - 28 + bob); c.lineTo(x - 16, y - 20 + bob); c.closePath(); }, '#f3ecd6', { y0: y - 28, y1: y - 20, lw: 2 });
      // Brazo y puño
      const sw = st.attacking ? Math.sin(t * 6) * 16 : Math.sin(t * 2.5) * 3;
      stroke2(ctx, (c) => { c.moveTo(x - 14, y - 16 + bob); c.lineTo(x - 42, y + 2 + sw); }, '#8d9099', 13);
      ball(ctx, x - 46, y + 6 + sw, 14, 13, '#9a9da6');
      break;
    }


    case 'nokk': {
      const s = Math.sin(t * 3);
      // Cuerpo de agua translúcido
      const g = ctx.createLinearGradient(0, y - 36, 0, y + 36);
      g.addColorStop(0, 'rgba(110,225,220,0.95)');
      g.addColorStop(0.7, 'rgba(50,150,180,0.6)');
      g.addColorStop(1, 'rgba(40,130,170,0.05)');
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 16);
      ctx.quadraticCurveTo(x - 24, y + 10, x - 28 + s * 4, y + 36);
      ctx.lineTo(x + 28 - s * 4, y + 36);
      ctx.quadraticCurveTo(x + 24, y + 10, x + 16, y - 16);
      ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      outline(ctx, 2.5, 'rgba(20,60,80,0.7)');
      // Melena de algas
      for (let i = 0; i < 4; i++) {
        stroke2(ctx, (c) => { c.moveTo(x - 2 + i * 5, y - 40); c.quadraticCurveTo(x + 16 + i * 3, y - 22 + s * 5, x + 12 + i * 4, y + 6); }, '#3f8a6a', 3);
      }
      ball(ctx, x - 2, y - 26, 16, 15, '#62cdc6');
      eye(ctx, x - 10, y - 28, 6, { lookX: -0.7, white: '#eaffff', iris: '#2a9fd0', pupilScale: 0.28 });
      eye(ctx, x + 3, y - 28, 5, { lookX: -0.7, white: '#eaffff', iris: '#2a9fd0', pupilScale: 0.28 });
      openMouth(ctx, -0 + x - 6, y - 17, 7, st.attacking ? 7 : 4, { teeth: false, color: '#1d4a5a' });
      const sw = st.attacking ? Math.sin(t * 10) * 8 : s * 3;
      stroke2(ctx, (c) => { c.moveTo(x - 10, y - 6); c.quadraticCurveTo(x - 24, y - 10, x - 32, y - 2 + sw); }, '#62cdc6', 5);
      ctx.strokeStyle = 'rgba(230,250,255,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + 32, 32 + s * 3, 6, 0, 0, TAU); ctx.stroke();
      break;
    }

    case 'gigante': {
      // (x, y) = pies del gigante (mide ~230 px)
      const w = st.walking ? Math.sin(t * 1.6) : 0;
      const ice = '#9fd3f0';
      softShadow(ctx, x, y + 36, 80, 14, 0.4);
      if (st.enraged) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const a = ctx.createRadialGradient(x, y - 90, 20, x, y - 90, 150);
        a.addColorStop(0, `rgba(255,80,60,${0.28 + Math.sin(t * 6) * 0.1})`); a.addColorStop(1, 'rgba(255,60,40,0)');
        ctx.fillStyle = a; ctx.beginPath(); ctx.arc(x, y - 90, 150, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // Piernas
      rrect(ctx, x - 34 + w * 6, y - 44, 28, 76, 10, '#6fa8cf');
      rrect(ctx, x + 8 - w * 6, y - 44, 28, 76, 10, '#7fb6da');
      rrect(ctx, x - 40 + w * 6, y + 24, 36, 14, 6, '#4a6a8a');
      rrect(ctx, x + 4 - w * 6, y + 24, 36, 14, 6, '#4a6a8a');
      // Brazo trasero
      rrect(ctx, x + 44, y - 142, 26, 92, 12, '#6fa8cf');
      ball(ctx, x + 57, y - 46, 16, 15, '#8cc6e8');
      // Torso
      blob(ctx, (c) => {
        c.moveTo(x - 54, y - 150); c.quadraticCurveTo(x, y - 166, x + 58, y - 150);
        c.quadraticCurveTo(x + 52, y - 80, x + 42, y - 36); c.lineTo(x - 40, y - 36);
        c.quadraticCurveTo(x - 58, y - 90, x - 54, y - 150); c.closePath();
      }, ice, { fill: (() => {
        const g = ctx.createLinearGradient(x - 60, y - 160, x + 60, y - 40);
        g.addColorStop(0, '#e4f7ff'); g.addColorStop(0.5, ice); g.addColorStop(1, '#4f8cb4');
        return g;
      })() });
      // Cristales en el pecho
      blob(ctx, (c) => { c.moveTo(x - 20, y - 120); c.lineTo(x - 12, y - 140); c.lineTo(x - 4, y - 118); c.closePath(); }, '#e8fbff', { y0: y - 140, y1: y - 118, lw: 2 });
      blob(ctx, (c) => { c.moveTo(x + 14, y - 110); c.lineTo(x + 22, y - 132); c.lineTo(x + 30, y - 108); c.closePath(); }, '#e8fbff', { y0: y - 132, y1: y - 108, lw: 2 });
      // Cinturón de piel
      rrect(ctx, x - 44, y - 58, 90, 18, 6, '#6a5878');
      ball(ctx, x, y - 49, 9, 8, '#e0b43a', { lw: 2.5 });
      // Brazo delantero (golpe)
      ctx.save();
      ctx.translate(x - 50, y - 138);
      const swing = (st.attacking || st.slam) ? Math.sin(t * 5) * 0.45 : Math.sin(t * 1.6) * 0.06;
      ctx.rotate(0.35 + swing);
      rrect(ctx, -15, 0, 30, 100, 13, '#8cc6e8');
      ball(ctx, 0, 106, 22, 20, '#b8e4fa');
      ctx.restore();
      // Cabeza
      ball(ctx, x - 4, y - 176, 30, 28, '#c4e9fb');
      // Barba de carámbanos
      for (let i = 0; i < 7; i++) {
        const bx = x - 30 + i * 8.5;
        blob(ctx, (c) => { c.moveTo(bx, y - 164); c.lineTo(bx + 4.5, y - 130 - (i % 2) * 12); c.lineTo(bx + 9, y - 164); c.closePath(); }, '#eafaff', { y0: y - 164, y1: y - 130, lw: 2 });
      }
      // Corona de hielo
      for (let i = 0; i < 5; i++) {
        const cx = x - 28 + i * 12;
        const hgt = i === 2 ? 34 : 24;
        blob(ctx, (c) => { c.moveTo(cx, y - 196); c.lineTo(cx + 6, y - 196 - hgt); c.lineTo(cx + 12, y - 196); c.closePath(); }, '#dff6ff', { y0: y - 196 - hgt, y1: y - 196, lw: 2.5 });
      }
      const iris = st.enraged ? '#ff3a2a' : '#4ab8ff';
      eye(ctx, x - 16, y - 180, 7.5, { lookX: -0.6, iris, pupilScale: 0.3, lw: 2.5 });
      eye(ctx, x + 6, y - 180, 7.5, { lookX: -0.6, iris, pupilScale: 0.3, lw: 2.5 });
      brow(ctx, x - 16, y - 192, 18, st.enraged ? 5 : 2.5, 4.5);
      brow(ctx, x + 6, y - 192, 18, st.enraged ? -5 : -2.5, 4.5);
      openMouth(ctx, x - 6, y - 160, 18, st.slam || st.enraged ? 10 : 4, { color: '#1d3a5a' });
      break;
    }

    // -------------------------------------------------------- REY TROLL
    case 'reyTroll': {
      const w = st.walking ? Math.sin(t * 2) : 0;
      const skin = st.enraged ? '#a86a4a' : '#7f9f56', fur = '#6a4630';
      softShadow(ctx, x, foot, 84, 14, 0.4);
      stroke2(ctx, (c) => { c.moveTo(x + 46, y + 6); c.quadraticCurveTo(x + 86, y + 26, x + 82, y - 14 + Math.sin(t * 3) * 6); }, skin, 9);
      ball(ctx, x + 82, y - 18 + Math.sin(t * 3) * 6, 11, 12, '#4f7a3a', { hl: false });
      for (const [dx, s] of [[24, -1], [-22, 1]]) {
        rrect(ctx, x + dx - 14 + w * 6 * s, y - 14, 30, 42, 12, shade(skin, -0.12));
        ball(ctx, x + dx - 6 + w * 6 * s, y + 30, 24, 10, shade(skin, -0.2));
      }
      // Brazo trasero, barriga y manto de piel
      stroke2(ctx, (c) => { c.moveTo(x + 44, y - 96); c.quadraticCurveTo(x + 76, y - 60, x + 60, y - 26); }, shade(skin, -0.15), 22);
      ball(ctx, x + 4, y - 58, 62, 58, skin);
      ball(ctx, x - 12, y - 42, 38, 34, shade(skin, 0.22), { lw: 0, hl: false });
      ctx.beginPath(); ctx.arc(x - 16, y - 34, 3, 0, TAU); outline(ctx, 2.5);
      blob(ctx, (c) => {
        c.moveTo(x - 50, y - 104); c.quadraticCurveTo(x, y - 128, x + 60, y - 102); c.lineTo(x + 70, y - 66);
        c.lineTo(x + 52, y - 76); c.lineTo(x + 42, y - 56); c.lineTo(x + 26, y - 78); c.lineTo(x + 8, y - 60); c.lineTo(x - 10, y - 80);
        c.lineTo(x - 28, y - 62); c.lineTo(x - 40, y - 82); c.lineTo(x - 58, y - 70); c.closePath();
      }, fur, { y0: y - 124, y1: y - 56 });
      ball(ctx, x - 30, y - 92, 9, 9, '#e0b43a');
      // Cabeza
      const hy = y - 132 + Math.sin(t * 2) * 2;
      for (const d of [-1, 1]) blob(ctx, (c) => { c.moveTo(x - 8 + d * 34, hy - 8); c.quadraticCurveTo(x - 8 + d * 74, hy - 26, x - 8 + d * 76, hy + 8); c.quadraticCurveTo(x - 8 + d * 52, hy + 4, x - 8 + d * 34, hy + 14); c.closePath(); }, skin, { y0: hy - 24, y1: hy + 14 });
      ball(ctx, x - 8, hy, 42, 36, skin);
      eye(ctx, x - 26, hy - 8, 9, { lookX: -0.6, iris: st.enraged ? '#ff3a2a' : '#e0b43a', pupilScale: 0.35, lw: 2.5 });
      eye(ctx, x + 4, hy - 9, 8, { lookX: -0.6, iris: st.enraged ? '#ff3a2a' : '#e0b43a', pupilScale: 0.35, lw: 2.5 });
      brow(ctx, x - 26, hy - 20, 22, 4, 6); brow(ctx, x + 4, hy - 21, 20, -4, 6);
      openMouth(ctx, x - 14, hy + 22, 40, st.slam || st.attacking ? 22 : 9, { teeth: false });
      for (const dx of [-32, 2]) blob(ctx, (c) => { c.moveTo(x + dx - 5, hy + 24); c.lineTo(x + dx, hy + 4); c.lineTo(x + dx + 6, hy + 24); c.closePath(); }, '#f3ecd6', { y0: hy + 4, y1: hy + 24, lw: 2.5 });
      ball(ctx, x - 40, hy + 6, 19, 16, shade(skin, 0.1));
      // Corona de ramas y oro
      blob(ctx, (c) => {
        c.moveTo(x - 44, hy - 24); c.lineTo(x - 50, hy - 56); c.lineTo(x - 30, hy - 42); c.lineTo(x - 22, hy - 68); c.lineTo(x - 8, hy - 46);
        c.lineTo(x + 6, hy - 68); c.lineTo(x + 14, hy - 42); c.lineTo(x + 34, hy - 56); c.lineTo(x + 28, hy - 24); c.quadraticCurveTo(x - 8, hy - 36, x - 44, hy - 24); c.closePath();
      }, '#e8b83a', { y0: hy - 68, y1: hy - 24 });
      for (const [dx, col] of [[-28, '#c4342a'], [-8, '#4a9ae0'], [12, '#c4342a']]) ball(ctx, x + dx, hy - 37, 5, 5, col, { lw: 2.5 });
      // Brazo con maza
      ctx.save(); ctx.translate(x - 42, y - 90);
      ctx.rotate((st.attacking || st.slam) ? Math.sin(t * 5) * 0.8 - 0.2 : 0.15 + Math.sin(t * 2) * 0.05);
      stroke2(ctx, (c) => { c.moveTo(0, 0); c.quadraticCurveTo(-26, 24, -22, 52); }, skin, 24);
      blob(ctx, (c) => { c.moveTo(-28, 56); c.quadraticCurveTo(-66, 6, -58, -36); c.quadraticCurveTo(-34, -50, -26, -18); c.lineTo(-14, 52); c.closePath(); }, '#8a5a30', { y0: -40, y1: 56 });
      for (const [mx, my] of [[-52, -22], [-40, -34], [-48, -2], [-34, -10]]) ball(ctx, mx, my, 5, 5, '#c8d0d8', { lw: 2.5 });
      ball(ctx, -22, 54, 16, 15, shade(skin, 0.08));
      ctx.restore();
      break;
    }

    // ----------------------------------------------------------- KRAKEN
    case 'kraken': {
      const skin = st.enraged ? '#d0403a' : '#a04a8a', belly = '#e8a8d0';
      const s = Math.sin(t * 2);
      ctx.fillStyle = 'rgba(230,248,255,0.55)';
      ctx.beginPath(); ctx.ellipse(x, y + 32, 96 + s * 4, 14, 0, 0, TAU); ctx.fill();
      // Tentáculos (los de detrás y los de delante)
      const arm = (bx, h, dir, ph, w) => {
        const sw = Math.sin(t * 2.4 + ph) * 14, hit = st.slam || st.attacking ? Math.sin(t * 7 + ph) * 26 : 0;
        const tx = bx + dir * 34 + sw - hit, ty = y + 30 - h;
        stroke2(ctx, (c) => { c.moveTo(bx, y + 34); c.quadraticCurveTo(bx + dir * 44, y - h * 0.4, tx, ty); c.quadraticCurveTo(tx - dir * 14, ty - 18, tx - dir * 22, ty - 4); }, skin, w);
        for (let i = 1; i < 5; i++) { const k = i / 5; const px = (1 - k) * (1 - k) * bx + 2 * k * (1 - k) * (bx + dir * 44) + k * k * tx, py = (1 - k) * (1 - k) * (y + 34) + 2 * k * (1 - k) * (y - h * 0.4) + k * k * ty; ball(ctx, px - dir * w * 0.2, py, w * 0.2, w * 0.2, belly, { lw: 1.6, hl: false }); }
      };
      arm(x + 54, 130, 1, 0, 19); arm(x - 48, 116, -1, 1.4, 18); arm(x + 30, 92, 1, 2.6, 17);
      // Cabeza
      blob(ctx, (c) => {
        c.moveTo(x - 46, y + 32); c.quadraticCurveTo(x - 66, y - 50, x - 44, y - 104);
        c.quadraticCurveTo(x - 20, y - 162 + s * 4, x + 6, y - 168 + s * 4); c.quadraticCurveTo(x + 44, y - 152, x + 52, y - 92);
        c.quadraticCurveTo(x + 62, y - 40, x + 50, y + 32); c.closePath();
      }, skin, { y0: y - 168, y1: y + 32 });
      highlight(ctx, x - 18, y - 128, 16, 9, 0.4);
      for (const [dx, dy, r] of [[24, -120, 8], [34, -98, 5], [10, -140, 5], [38, -66, 7]]) ball(ctx, x + dx, y + dy, r, r * 0.8, shade(belly, -0.1), { lw: 0, hl: false });
      eye(ctx, x - 26, y - 62, 17, { lookX: -0.6, iris: '#ffe36b', pupilScale: 0.35, lw: 3 });
      eye(ctx, x + 16, y - 62, 15, { lookX: -0.6, iris: '#ffe36b', pupilScale: 0.35, lw: 3 });
      brow(ctx, x - 26, y - 86, 34, 6, 6); brow(ctx, x + 16, y - 86, 30, -6, 6);
      // Pico
      blob(ctx, (c) => { c.moveTo(x - 24, y - 34); c.quadraticCurveTo(x - 6, y - 44, x + 12, y - 34); c.quadraticCurveTo(x - 2, y - 22, x - 8, y - 8 + (st.attacking ? Math.sin(t * 10) * 4 : 0)); c.quadraticCurveTo(x - 14, y - 22, x - 24, y - 34); c.closePath(); }, '#f0c040', { y0: y - 42, y1: y - 6 });
      arm(x - 26, 74, -1, 3.2, 20); arm(x + 14, 58, 1, 4.4, 18);
      ctx.strokeStyle = 'rgba(240,252,255,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y + 34, 78 + s * 5, 10, 0, 0, TAU); ctx.stroke();
      break;
    }

    // ------------------------------------------------- DRAGÓN DE HIELO
    case 'dragon': {
      const skin = st.enraged ? '#8a7ae8' : '#6ab4e4', belly = '#e8f8ff';
      const hov = Math.sin(t * 2.2) * 5, yy = y - 14 + hov, flap = Math.sin(t * 4.4);
      softShadow(ctx, x, foot, 82, 13, 0.35);
      const wing = (dir, dark) => {
        ctx.save(); ctx.translate(x + 10 + dir * 14, yy - 84); ctx.scale(dir, 1); ctx.rotate(-0.35 - flap * 0.28);
        blob(ctx, (c) => {
          c.moveTo(0, 0); c.quadraticCurveTo(30, -66, 92, -72); c.quadraticCurveTo(84, -46, 96, -28); c.quadraticCurveTo(72, -30, 70, -4);
          c.quadraticCurveTo(48, -14, 42, 12); c.quadraticCurveTo(22, 4, 0, 26); c.closePath();
        }, shade(skin, dark), { y0: -72, y1: 26 });
        for (const [ex, ey] of [[92, -72], [96, -28], [70, -4]]) { ctx.beginPath(); ctx.moveTo(2, 4); ctx.quadraticCurveTo(ex * 0.5, ey * 0.7 - 12, ex, ey); outline(ctx, 2.5, 'rgba(20,50,90,0.55)'); }
        ctx.restore();
      };
      wing(1, -0.2);
      // Cola
      stroke2(ctx, (c) => { c.moveTo(x + 40, yy - 22); c.quadraticCurveTo(x + 92, yy + 24, x + 104, yy - 24 + flap * 8); }, skin, 16);
      blob(ctx, (c) => { c.moveTo(x + 94, yy - 22 + flap * 8); c.lineTo(x + 106, yy - 58 + flap * 8); c.lineTo(x + 118, yy - 20 + flap * 8); c.closePath(); }, '#dff6ff', { y0: yy - 58, y1: yy - 20 });
      // Patas y cuerpo
      for (const dx of [-14, 26]) { rrect(ctx, x + dx, yy + 4, 20, 30, 8, shade(skin, -0.15)); for (let i = 0; i < 3; i++) ball(ctx, x + dx + 2 + i * 7, yy + 35, 4, 4, '#ffffff', { lw: 2, hl: false }); }
      ball(ctx, x + 10, yy - 40, 50, 46, skin);
      blob(ctx, (c) => { c.ellipse(x - 8, yy - 34, 28, 36, 0.15, 0, TAU); }, belly, { y0: yy - 70, y1: yy, lw: 0 });
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 30, yy - 54 + i * 14); ctx.quadraticCurveTo(x - 8, yy - 48 + i * 14, x + 14, yy - 54 + i * 14); outline(ctx, 2, 'rgba(60,120,170,0.4)'); }
      for (let i = 0; i < 4; i++) { const px = x + 18 + i * 13, py = yy - 84 + i * i * 4; blob(ctx, (c) => { c.moveTo(px - 8, py + 8); c.lineTo(px + 4, py - 18); c.lineTo(px + 10, py + 12); c.closePath(); }, '#dff6ff', { y0: py - 18, y1: py + 10, lw: 2.5 }); }
      wing(-1, 0.06);
      // Cuello y cabeza
      stroke2(ctx, (c) => { c.moveTo(x - 10, yy - 72); c.quadraticCurveTo(x - 24, yy - 116, x - 46, yy - 122); }, skin, 27);
      const hx = x - 52, hy = yy - 132, open = st.slam || st.cast || st.attacking ? 13 + Math.sin(t * 12) * 3 : 4;
      for (const [dx, dy] of [[24, -10], [12, -18]]) blob(ctx, (c) => { c.moveTo(hx + dx - 10, hy + dy + 4); c.quadraticCurveTo(hx + dx + 14, hy + dy - 16, hx + dx + 38, hy + dy - 26); c.quadraticCurveTo(hx + dx + 26, hy + dy, hx + dx + 4, hy + dy + 10); c.closePath(); }, '#eafaff', { y0: hy + dy - 26, y1: hy + dy + 10 });
      blob(ctx, (c) => { c.moveTo(hx + 10, hy + 14); c.lineTo(hx - 42, hy + 14 + open); c.quadraticCurveTo(hx - 30, hy + 28 + open, hx + 12, hy + 26); c.closePath(); }, shade(skin, -0.12), { y0: hy + 10, y1: hy + 34 });
      ball(ctx, hx + 2, hy, 28, 23, skin);
      blob(ctx, (c) => { c.moveTo(hx - 10, hy - 16); c.quadraticCurveTo(hx - 50, hy - 12, hx - 52, hy + 8); c.quadraticCurveTo(hx - 34, hy + 18, hx - 4, hy + 15); c.closePath(); }, shade(skin, 0.12), { y0: hy - 16, y1: hy + 18 });
      for (const dx of [-44, -32, -20]) blob(ctx, (c) => { c.moveTo(hx + dx - 4, hy + 12); c.lineTo(hx + dx, hy + 22); c.lineTo(hx + dx + 4, hy + 12); c.closePath(); }, '#ffffff', { y0: hy + 12, y1: hy + 22, lw: 1.8 });
      ball(ctx, hx - 45, hy - 3, 3, 2.5, INK, { lw: 0, hl: false });
      eye(ctx, hx - 2, hy - 8, 9, { lookX: -0.7, iris: st.enraged ? '#ff4a6a' : '#ffe36b', pupilScale: 0.35, lw: 2.5 });
      brow(ctx, hx - 2, hy - 20, 20, 5, 5);
      break;
    }

    default:
      ball(ctx, x, y, 28, 34, CONFIG.enemies[type]?.color || '#7d9479');
  }
}
