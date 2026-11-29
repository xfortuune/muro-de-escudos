import { CONFIG } from './config.js';
import {
  TAU, INK, shade, outline, ball, blob, rrect, softShadow, eye, brow, openMouth, squash, highlight,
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

/** Draugr chibi: cabezón, ojos desparejos y mandíbula colgante. */
function draugr(ctx, x, y, t, st, o = {}) {
  const skin = o.skin || '#9fc08c';
  const cloth = o.cloth || '#5d6b5a';
  const w = st.walking ? Math.sin(t * 5) : 0;
  const bob = st.walking ? Math.abs(Math.sin(t * 5)) * -2.5 : 0;
  const chomp = st.attacking ? (Math.sin(t * 12) + 1) * 0.5 : 0.3;

  // Pierna trasera y brazo trasero
  leg(ctx, x + 6, y + 12 + bob, -w * 0.45, shade(cloth, -0.25));
  stroke2(ctx, (c) => { c.moveTo(x + 2, y - 6 + bob); c.lineTo(x - 26, y - 2 + bob - (st.attacking ? Math.sin(t * 12) * 6 : 0)); }, shade(skin, -0.2), 6.5);
  ball(ctx, x - 28, y - 2 + bob, 5.5, 5.5, shade(skin, -0.2), { lw: 2.5, hl: false });
  leg(ctx, x - 4, y + 12 + bob, w * 0.45, cloth);

  // Torso con harapos
  blob(ctx, (c) => {
    c.moveTo(x - 13, y - 10 + bob);
    c.quadraticCurveTo(x - 18, y + 10 + bob, x - 15, y + 22 + bob);
    c.lineTo(x - 10, y + 17 + bob); c.lineTo(x - 5, y + 24 + bob); c.lineTo(x + 1, y + 18 + bob);
    c.lineTo(x + 7, y + 25 + bob); c.lineTo(x + 12, y + 18 + bob); c.lineTo(x + 16, y + 22 + bob);
    c.quadraticCurveTo(x + 19, y + 8 + bob, x + 13, y - 10 + bob);
    c.closePath();
  }, cloth, { y0: y - 10, y1: y + 25 });
  // Cuerda de cinturón y costillas
  stroke2(ctx, (c) => { c.moveTo(x - 15, y + 10 + bob); c.lineTo(x + 16, y + 9 + bob); }, '#a88a5a', 2.5);
  ctx.strokeStyle = 'rgba(230,240,220,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(x - 6, y - 3 + i * 6 + bob); ctx.lineTo(x + 6, y - 3 + i * 6 + bob); ctx.stroke(); }

  // Cabeza grande, ligeramente inclinada
  const tilt = Math.sin(t * 2.2) * 0.06 - 0.08;
  ctx.save();
  ctx.translate(x - 4, y - 26 + bob);
  ctx.rotate(tilt);
  ball(ctx, 0, 0, 21, 20, skin);
  // Pelos ralos
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(4, -19); ctx.quadraticCurveTo(10, -30, 16, -26); ctx.moveTo(8, -18); ctx.quadraticCurveTo(16, -24, 20, -16); ctx.stroke();
  // Casco abollado con un cuerno roto
  blob(ctx, (c) => { c.moveTo(-20, -6); c.bezierCurveTo(-22, -30, 14, -32, 18, -10); c.quadraticCurveTo(0, -14, -20, -6); c.closePath(); }, '#8a7258', { y0: -30, y1: -6, lw: 2.5 });
  blob(ctx, (c) => { c.moveTo(-14, -20); c.quadraticCurveTo(-26, -24, -26, -34); c.lineTo(-22, -31); c.lineTo(-20, -35); c.quadraticCurveTo(-14, -28, -8, -24); c.closePath(); }, '#e8dcc0', { y0: -35, y1: -20, lw: 2 });
  // Ojos desparejos
  eye(ctx, -11, -2, 7.5, { lookX: -0.7, iris: '#8ff6ff', pupilScale: 0.25, lw: 2.2 });
  eye(ctx, 4, -3, 5.2, { lookX: -0.7, iris: '#8ff6ff', pupilScale: 0.25, lid: 0.45, lidColor: skin, lw: 2 });
  // Boca con mandíbula
  openMouth(ctx, -8, 11, 13, 3 + chomp * 7);
  // Ojeras
  ctx.strokeStyle = 'rgba(60,80,50,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(-11, 3, 6, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.restore();

  // Brazo delantero estirado
  const sw = st.attacking ? Math.sin(t * 12 + 1) * 7 : Math.sin(t * 5 + 1) * 2;
  stroke2(ctx, (c) => { c.moveTo(x - 6, y - 4 + bob); c.lineTo(x - 32, y - 8 + bob + sw); }, skin, 6.5);
  ball(ctx, x - 35, y - 8 + bob + sw, 6, 6, skin, { lw: 2.5, hl: false });
}

export function drawEnemyShape(ctx, type, x, y, t, st = {}) {
  const foot = y + 36;
  switch (type) {
    case 'draugr':
      softShadow(ctx, x, foot, 30);
      draugr(ctx, x, y, t, st);
      break;

    case 'draugrEscudo': {
      softShadow(ctx, x, foot, 32);
      draugr(ctx, x, y, t, st, { skin: '#a8c495', cloth: '#6a5f52' });
      if (!st.shieldBroken) {
        const sy = y + 4 + (st.walking ? Math.sin(t * 5) * 2 : 0);
        const sx = x - 28;
        ball(ctx, sx, sy, 25, 27, '#9a6a3a', { lw: 3, hl: false });
        ctx.save();
        ctx.beginPath(); ctx.ellipse(sx, sy, 25, 27, 0, 0, TAU); ctx.clip();
        ctx.strokeStyle = 'rgba(60,30,10,0.45)'; ctx.lineWidth = 1.5;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(sx + i * 10, sy - 30); ctx.lineTo(sx + i * 10, sy + 30); ctx.stroke(); }
        ctx.fillStyle = 'rgba(60,90,120,0.75)';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.arc(sx, sy, 28, Math.PI, Math.PI * 1.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.arc(sx, sy, 28, 0, Math.PI * 0.5); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.beginPath(); ctx.ellipse(sx, sy, 25, 27, 0, 0, TAU);
        ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
        ctx.strokeStyle = '#8b949e'; ctx.lineWidth = 4; ctx.stroke();
        ball(ctx, sx, sy, 7, 7, '#b8c2cc', { lw: 2.5 });
        highlight(ctx, sx - 10, sy - 13, 7, 3.5, 0.3);
        const hp = st.hpRatio ?? 1;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        if (hp < 0.8) { ctx.beginPath(); ctx.moveTo(sx - 14, sy - 18); ctx.lineTo(sx - 4, sy - 6); ctx.lineTo(sx - 10, sy + 4); ctx.stroke(); }
        if (hp < 0.6) { ctx.beginPath(); ctx.moveTo(sx + 16, sy + 4); ctx.lineTo(sx + 6, sy + 12); ctx.lineTo(sx + 10, sy + 22); ctx.stroke(); }
      }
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

    case 'troll': {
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

    case 'bruja': {
      softShadow(ctx, x, foot, 30);
      const bob = Math.sin(t * 3) * 2;
      const skin = '#a9c98e';
      // Bastón (detrás de la mano)
      stroke2(ctx, (c) => { c.moveTo(x - 30, y + 36); c.lineTo(x - 30, y - 36); }, '#e0d6b8', 3.5);
      // Túnica encorvada
      blob(ctx, (c) => {
        c.moveTo(x - 14, y - 20 + bob);
        c.quadraticCurveTo(x + 14, y - 30 + bob, x + 20, y - 4);
        c.quadraticCurveTo(x + 28, y + 24, x + 24, y + 36);
        c.lineTo(x - 20, y + 36);
        c.quadraticCurveTo(x - 24, y + 10, x - 14, y - 20 + bob);
        c.closePath();
      }, '#4a3d5e', { y0: y - 26, y1: y + 36 });
      // Collar de huesos
      for (let i = 0; i < 5; i++) ball(ctx, x - 12 + i * 5, y - 6 + Math.abs(i - 2) * -1.5 + bob, 2, 3.2, '#f0ead6', { lw: 1.2, hl: false });
      // Capucha y cara
      ball(ctx, x - 10, y - 24 + bob, 18, 17, '#2f2640');
      ball(ctx, x - 15, y - 21 + bob, 11, 11, skin, { hl: false });
      blob(ctx, (c) => { c.moveTo(x - 22, y - 22 + bob); c.quadraticCurveTo(x - 36, y - 16 + bob, x - 34, y - 8 + bob); c.quadraticCurveTo(x - 28, y - 12 + bob, x - 20, y - 16 + bob); c.closePath(); }, skin, { y0: y - 22, y1: y - 8, lw: 2 });
      ball(ctx, x - 30, y - 12 + bob, 2, 2, '#6a8a4a', { lw: 1, hl: false });
      eye(ctx, x - 17, y - 25 + bob, 5.5, { lookX: -0.7, iris: '#7dff9a', pupilScale: 0.3 });
      brow(ctx, x - 17, y - 32 + bob, 10, 2.5, 2.5);
      // Mano y calavera
      ball(ctx, x - 30, y - 2, 5, 5, skin, { lw: 2.5, hl: false });
      ball(ctx, x - 30, y - 42, 9, 8.5, '#f3ecd6', { lw: 2.5 });
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(x - 33, y - 43, 2.4, 0, TAU); ctx.arc(x - 27, y - 43, 2.4, 0, TAU); ctx.fill();
      ctx.fillRect(x - 32, y - 37, 4, 2);
      if (st.cast) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x - 30, y - 42, 2, x - 30, y - 42, 38);
        g.addColorStop(0, 'rgba(140,255,160,0.9)'); g.addColorStop(1, 'rgba(60,255,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x - 30, y - 42, 38, 0, TAU); ctx.fill();
        ctx.restore();
      }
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

    default:
      ball(ctx, x, y, 28, 34, CONFIG.enemies[type]?.color || '#7d9479');
  }
}
