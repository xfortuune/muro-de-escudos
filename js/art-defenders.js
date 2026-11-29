import { CONFIG } from './config.js';
import {
  TAU, INK, shade, outline, ball, blob, rrect, softShadow, eye, brow, smile, openMouth, squash, highlight,
  FLAGS, nordicCross, wavingFlag,
} from './art.js';

// =====================================================================
//  Dibujos de sustitución de los DEFENSORES (estilo cartoon)
//  (x, y) = centro de la casilla; los pies quedan en y + 36.
//  Miran a la derecha.
// =====================================================================

/** Línea gruesa con contorno: primero tinta, luego color. */
function stroke2(ctx, build, color, w) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath(); build(ctx);
  ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke();
  ctx.beginPath(); build(ctx);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}

function horn(ctx, x, y, dir) {
  blob(ctx, (c) => {
    c.moveTo(x, y + 5);
    c.quadraticCurveTo(x + dir * 15, y + 3, x + dir * 17, y - 15);
    c.quadraticCurveTo(x + dir * 7, y - 5, x - dir * 3, y - 4);
    c.closePath();
  }, '#f3ead0', { y0: y - 15, y1: y + 5, lw: 2.5 });
}

/** Vikingo "chibi": cabeza grande, barba poblada y casco con cuernos. */
function chibiViking(ctx, x, y, o) {
  const { tunic, beard, helm = '#aab6c2', cloak, behind, flag } = o;
  if (cloak) {
    blob(ctx, (c) => {
      c.moveTo(x - 10, y - 4);
      c.quadraticCurveTo(x - 32, y + 14, x - 24, y + 33);
      c.lineTo(x + 2, y + 30); c.closePath();
    }, cloak, { y0: y - 4, y1: y + 33 });
  }
  if (behind) behind();
  // Botas
  rrect(ctx, x - 15, y + 22, 13, 14, 5, '#6b4226');
  rrect(ctx, x + 2, y + 22, 13, 14, 5, '#6b4226');
  // Cuerpo (con la bandera bordada si lleva "flag")
  const body = (c) => {
    c.moveTo(x - 15, y - 6);
    c.quadraticCurveTo(x - 22, y + 24, x - 14, y + 27);
    c.lineTo(x + 14, y + 27);
    c.quadraticCurveTo(x + 22, y + 24, x + 15, y - 6);
    c.closePath();
  };
  blob(ctx, body, flag ? FLAGS[flag].field : tunic, { y0: y - 6, y1: y + 27 });
  if (flag) {
    ctx.save();
    ctx.beginPath(); body(ctx); ctx.clip();
    nordicCross(ctx, x - 24, y - 8, 48, 38, flag, x - 4, y + 4, 7, { field: false });
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 6, y - 8, 20, 38);
    ctx.restore();
    ctx.beginPath(); body(ctx); outline(ctx, 3);
  }
  rrect(ctx, x - 17, y + 12, 34, 7, 3, '#4a2e1a', { lw: 2 });
  rrect(ctx, x - 4, y + 11, 8, 9, 2, '#e0b43a', { lw: 2 });
  // Cabeza
  ball(ctx, x, y - 20, 21, 20, '#f2c29a');
  // Barba
  blob(ctx, (c) => {
    c.moveTo(x - 18, y - 16);
    c.quadraticCurveTo(x - 22, y + 4, x - 7, y + 10);
    c.quadraticCurveTo(x, y + 15, x + 8, y + 9);
    c.quadraticCurveTo(x + 22, y + 3, x + 18, y - 16);
    c.quadraticCurveTo(x + 8, y - 6, x + 1, y - 8);
    c.quadraticCurveTo(x - 7, y - 6, x - 18, y - 16);
    c.closePath();
  }, beard, { y0: y - 16, y1: y + 14 });
  // Bigote y nariz
  ball(ctx, x + 1, y - 9, 8, 3.5, shade(beard, -0.15), { lw: 2, hl: false });
  ball(ctx, x + 7, y - 13, 5, 4.2, '#ec9a78', { lw: 2 });
  // Ojos
  eye(ctx, x - 4, y - 20, 5, { lookX: 0.8 });
  eye(ctx, x + 10, y - 20, 5, { lookX: 0.8 });
  // Casco
  blob(ctx, (c) => {
    c.moveTo(x - 22, y - 27);
    c.bezierCurveTo(x - 22, y - 54, x + 22, y - 54, x + 22, y - 27);
    c.closePath();
  }, helm, { y0: y - 50, y1: y - 27 });
  highlight(ctx, x - 8, y - 42, 7, 3.5, 0.6);
  rrect(ctx, x - 23, y - 32, 46, 7, 3, '#d4a83a', { lw: 2.5 });
  horn(ctx, x - 19, y - 38, -1);
  horn(ctx, x + 19, y - 38, 1);
}

function flame(ctx, x, y, w, h, sway, color) {
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w * 1.25, y - h * 0.5, x - w * 0.2 + sway, y - h * 0.7, x + sway, y - h);
  ctx.bezierCurveTo(x + w * 0.3 + sway, y - h * 0.65, x + w * 1.25, y - h * 0.5, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.7, x - w, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawDefenderShape(ctx, type, x, y, t, st = {}) {
  const foot = y + 36;
  const elite = (st.level || 1) > 1;
  switch (type) {
    // ---------------------------------------------------------- HOGUERA
    case 'hoguera': {
      softShadow(ctx, x, foot, 40);
      // Resplandor
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 62);
      glow.addColorStop(0, elite ? 'rgba(90,170,255,0.55)' : 'rgba(255,170,60,0.45)');
      glow.addColorStop(1, elite ? 'rgba(60,120,255,0)' : 'rgba(255,120,30,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 62, 0, TAU); ctx.fill();
      ctx.restore();
      // Troncos cruzados
      ctx.save();
      ctx.translate(x, y + 26); ctx.rotate(-0.28);
      rrect(ctx, -30, -6, 60, 12, 6, '#8a5530');
      ball(ctx, 28, 0, 5, 6, '#e0b07a', { lw: 2, hl: false });
      ctx.restore();
      ctx.save();
      ctx.translate(x, y + 26); ctx.rotate(0.28);
      rrect(ctx, -30, -6, 60, 12, 6, '#7a4a28');
      ball(ctx, -28, 0, 5, 6, '#e0b07a', { lw: 2, hl: false });
      ctx.restore();
      // Llama con carita
      const bob = Math.sin(t * 9) * 3, sway = Math.sin(t * 6) * 5;
      const h = 66 + bob + (st.attack ? 10 : 0);
      const restore = squash(ctx, x, y + 24, 1 + Math.sin(t * 9) * 0.03, 1 - Math.sin(t * 9) * 0.03);
      const fc = elite ? ['#2f7cf0', '#5fb0ff', '#bfe6ff', '#ffffff'] : ['#ff7a1c', '#ffa53a', '#ffe07a', '#fffbe0'];
      flame(ctx, x, y + 24, elite ? 31 : 27, elite ? h * 1.12 : h, sway, fc[0]);
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      flame(ctx, x, y + 22, 21, h * 0.84, sway * 0.8, fc[1]);
      flame(ctx, x + 1, y + 20, 13, h * 0.6, sway * 0.6, fc[2]);
      flame(ctx, x + 2, y + 18, 6, h * 0.35, sway * 0.4, fc[3]);
      // Cara
      eye(ctx, x - 9, y - 2, 5.5, { lookX: 0.4, lookY: -0.2, lw: 2 });
      eye(ctx, x + 9, y - 2, 5.5, { lookX: 0.4, lookY: -0.2, lw: 2 });
      smile(ctx, x, y + 8, 12, st.attack ? 8 : 5);
      ctx.fillStyle = 'rgba(255,90,90,0.45)';
      ctx.beginPath(); ctx.ellipse(x - 15, y + 6, 4, 2.5, 0, 0, TAU); ctx.ellipse(x + 15, y + 6, 4, 2.5, 0, 0, TAU); ctx.fill();
      restore();
      // Piedras delante
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.15 + i * 0.175);
        ball(ctx, x + Math.cos(a) * 32, y + 31 + Math.sin(a) * 4, 9, 6.5, i % 2 ? '#8b939f' : '#9aa3ae', { lw: 2.5 });
      }
      break;
    }

    // ---------------------------------------------------------- ARQUERO
    case 'arquero': {
      softShadow(ctx, x, foot, 30);
      const b = Math.sin(t * 3) * 0.025;
      const restore = squash(ctx, x, foot, 1 - b, 1 + b);
      chibiViking(ctx, x - 6, y + 2, {
        tunic: '#5f8f3a', flag: st.flag || 'se', beard: elite ? '#f0dc9a' : '#d98a3a', cloak: elite ? '#e0b43a' : '#6b4a30', helm: elite ? '#e8c050' : undefined,
        behind: () => {
          // Banderita a la espalda (Suecia o Noruega según el carril)
          rrect(ctx, x - 33, y - 62, 4, 74, 2, '#8a5a34', { lw: 2 });
          ball(ctx, x - 31, y - 63, 3.5, 3.5, '#e0b43a', { lw: 1.5, hl: false });
          ctx.save();
          ctx.translate(x - 31, 0);
          ctx.scale(-1, 1);
          wavingFlag(ctx, 0, y - 60, 28, 19, st.flag || 'se', t);
          ctx.restore();
          rrect(ctx, x - 30, y - 12, 11, 30, 4, '#7a4a28', { lw: 2.5 });
          for (let i = 0; i < 3; i++) stroke2(ctx, (c) => { c.moveTo(x - 27 + i * 3, y - 12); c.lineTo(x - 29 + i * 3, y - 22); }, '#f0f0f0', 2);
        },
      });
      // Arco
      const pull = st.attack ? 2 : 10;
      stroke2(ctx, (c) => c.arc(x + 8, y + 2, 28, -1.2, 1.2), elite ? '#e0b43a' : '#a0602e', 5);
      const sx = x + 8 + Math.cos(1.2) * 28, ty = y + 2 - Math.sin(1.2) * 28, by = y + 2 + Math.sin(1.2) * 28;
      ctx.strokeStyle = '#f5f0e0'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sx, ty); ctx.lineTo(x + 8 + pull - 10, y + 2); ctx.lineTo(sx, by); ctx.stroke();
      if (!st.attack) {
        stroke2(ctx, (c) => { c.moveTo(x + pull - 2, y + 2); c.lineTo(x + 44, y + 2); }, '#8a6a4a', 2.5);
        blob(ctx, (c) => { c.moveTo(x + 50, y + 2); c.lineTo(x + 41, y - 4); c.lineTo(x + 41, y + 8); c.closePath(); }, '#c8d0d8', { y0: y - 4, y1: y + 8, lw: 2 });
      }
      ball(ctx, x + 34, y + 2, 6, 6, '#f2c29a', { lw: 2.5, hl: false });
      restore();
      break;
    }

    // ------------------------------------------------- MURO DE ESCUDOS
    case 'muro': {
      softShadow(ctx, x, foot, 40);
      const hp = st.hpRatio ?? 1;
      const wob = Math.sin(t * 2) * 0.02;
      const restore = squash(ctx, x, foot, 1 + wob, 1 - wob);
      // Manos agarrando el escudo
      ball(ctx, x - 37, y + 8, 8, 8, '#f2c29a', { lw: 2.5, hl: false });
      ball(ctx, x + 37, y + 8, 8, 8, '#f2c29a', { lw: 2.5, hl: false });
      // Escudo
      const R = 38;
      ctx.beginPath(); ctx.ellipse(x, y + 2, R, R + 2, 0, 0, TAU);
      const g = ctx.createRadialGradient(x - 14, y - 16, 4, x, y, R * 1.2);
      if (elite) { g.addColorStop(0, '#eef2f6'); g.addColorStop(0.6, '#a8b4c0'); g.addColorStop(1, '#5c6874'); } else { g.addColorStop(0, '#e0a868'); g.addColorStop(0.6, '#b97a3e'); g.addColorStop(1, '#7a4a22'); }
      ctx.fillStyle = g; ctx.fill();
      // Cuartos pintados
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = elite ? 1 : 0.9;
      nordicCross(ctx, x - R - 4, y - R - 2, (R + 4) * 2, (R + 4) * 2, st.flag || 'se', x - 9, y + 2, 14, { field: !elite });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(80,40,15,0.35)'; ctx.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 11, y - 40); ctx.lineTo(x + i * 11, y + 44); ctx.stroke(); }
      ctx.restore();
      // Borde de hierro
      ctx.beginPath(); ctx.ellipse(x, y + 2, R, R + 2, 0, 0, TAU);
      ctx.strokeStyle = INK; ctx.lineWidth = elite ? 11 : 9; ctx.stroke();
      ctx.strokeStyle = elite ? '#e0b43a' : '#a8b2bc'; ctx.lineWidth = elite ? 7 : 5; ctx.stroke();
      if (elite) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ball(ctx, x + Math.cos(a) * 38, y + 2 + Math.sin(a) * 40, 3.5, 3.5, '#c8d0d8', { lw: 1.5, hl: false }); }
      highlight(ctx, x - 16, y - 20, 12, 6, 0.35);
      // Umbo
      ball(ctx, x, y + 20, 9, 8, '#b8c2cc', { lw: 2.5 });
      // Cara: preocupada según el daño
      const look = 0.5 + Math.sin(t * 0.7) * 0.3;
      eye(ctx, x - 12, y - 8, 7.5, { lookX: look, lw: 2.5 });
      eye(ctx, x + 12, y - 8, 7.5, { lookX: look, lw: 2.5 });
      if (hp > 0.66) {
        brow(ctx, x - 12, y - 19, 12, 1.5); brow(ctx, x + 12, y - 19, 12, -1.5);
        ctx.beginPath(); ctx.moveTo(x - 6, y + 6); ctx.lineTo(x + 6, y + 6); outline(ctx, 2.5);
      } else if (hp > 0.33) {
        brow(ctx, x - 12, y - 20, 12, -2.5); brow(ctx, x + 12, y - 20, 12, 2.5);
        ctx.beginPath(); ctx.moveTo(x - 7, y + 7); ctx.quadraticCurveTo(x - 3, y + 3, x, y + 7); ctx.quadraticCurveTo(x + 3, y + 11, x + 7, y + 7); outline(ctx, 2.5);
      } else {
        brow(ctx, x - 12, y - 21, 12, -4); brow(ctx, x + 12, y - 21, 12, 4);
        openMouth(ctx, x, y + 8, 10, 8, { teeth: false });
        ctx.fillStyle = '#8fd4ff';
        ctx.beginPath(); ctx.ellipse(x + 22, y - 2 + (t * 20) % 10, 2.5, 4, 0, 0, TAU); ctx.fill();
      }
      // Grietas
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      if (hp < 0.66) { ctx.beginPath(); ctx.moveTo(x - 26, y - 26); ctx.lineTo(x - 18, y - 16); ctx.lineTo(x - 24, y - 6); ctx.stroke(); }
      if (hp < 0.33) {
        ctx.beginPath(); ctx.moveTo(x + 30, y + 12); ctx.lineTo(x + 20, y + 22); ctx.lineTo(x + 26, y + 34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 10, y + 22); ctx.lineTo(x - 20, y + 32); ctx.stroke();
      }
      restore();
      break;
    }

    // ------------------------------------------------ LANZADOR DE HACHAS
    case 'lanzador': {
      softShadow(ctx, x, foot, 30);
      const b = Math.sin(t * 3 + 1) * 0.025;
      const restore = squash(ctx, x, foot, 1 - b, 1 + b);
      chibiViking(ctx, x - 4, y + 2, {
        tunic: elite ? '#3a2e3e' : '#b5432a', beard: elite ? '#c4342a' : '#e8682a', helm: elite ? '#4a505c' : '#8f9aa6', cloak: elite ? '#7a7f8a' : undefined,
        behind: () => {
          // Hacha de repuesto a la espalda
          ctx.save(); ctx.translate(x - 22, y + 4); ctx.rotate(-0.4);
          stroke2(ctx, (c) => { c.moveTo(0, 14); c.lineTo(0, -18); }, '#8a5530', 3);
          blob(ctx, (c) => { c.moveTo(0, -20); c.quadraticCurveTo(-14, -22, -13, -8); c.lineTo(0, -10); c.closePath(); }, '#c8d0d8', { y0: -22, y1: -8, lw: 2 });
          ctx.restore();
        },
      });
      const ang = st.attack ? 1.0 : -0.6 + Math.sin(t * 2) * 0.08;
      ctx.save();
      ctx.translate(x + 16, y + 2);
      ctx.rotate(ang);
      stroke2(ctx, (c) => { c.moveTo(0, 4); c.lineTo(0, -36); }, '#8a5530', 4);
      blob(ctx, (c) => {
        c.moveTo(-1, -38); c.quadraticCurveTo(20, -42, 19, -20); c.quadraticCurveTo(10, -24, -1, -24); c.closePath();
      }, elite ? '#ff8a6a' : '#d0d8e0', { y0: -42, y1: -20, lw: 2.5 });
      highlight(ctx, 9, -33, 5, 2, 0.7, 0);
      ctx.restore();
      ball(ctx, x + 16, y + 2, 6.5, 6.5, '#f2c29a', { lw: 2.5, hl: false });
      restore();
      break;
    }

    // ----------------------------------------------------------- VÖLVA
    case 'volva': {
      softShadow(ctx, x, foot, 30);
      const b = Math.sin(t * 2.5) * 0.03;
      const restore = squash(ctx, x, foot, 1 - b, 1 + b);
      // Túnica acampanada
      blob(ctx, (c) => {
        c.moveTo(x - 10, y - 18);
        c.quadraticCurveTo(x - 30, y + 20, x - 26, y + 36);
        c.quadraticCurveTo(x, y + 40, x + 26, y + 36);
        c.quadraticCurveTo(x + 30, y + 20, x + 10, y - 18);
        c.closePath();
      }, elite ? '#d8ecff' : '#6a4fb0', { y0: y - 18, y1: y + 38 });
      blob(ctx, (c) => {
        c.moveTo(x - 4, y - 10); c.lineTo(x - 10, y + 37); c.lineTo(x + 10, y + 37); c.lineTo(x + 4, y - 10); c.closePath();
      }, elite ? '#6ab8ff' : '#9b84dd', { y0: y - 10, y1: y + 37, lw: 2 });
      // Collar de cuentas
      for (let i = -3; i <= 3; i++) ball(ctx, x + i * 5, y - 8 + Math.abs(i) * -1.2, 2.6, 2.6, '#e0b43a', { lw: 1.2, hl: false });
      // Capucha y cara
      ball(ctx, x, y - 22, 22, 21, elite ? '#9fd0f5' : '#4b3590');
      ball(ctx, x + 3, y - 19, 14, 14, '#f4dcc4', { hl: false });
      // Flequillo
      blob(ctx, (c) => { c.moveTo(x - 11, y - 26); c.quadraticCurveTo(x + 3, y - 36, x + 16, y - 24); c.quadraticCurveTo(x + 4, y - 28, x - 11, y - 26); }, '#f0e2b0', { y0: y - 34, y1: y - 24, lw: 2 });
      eye(ctx, x - 2, y - 19, 4.8, { lookX: 0.8, iris: '#4aa8ff', pupilScale: 0.4 });
      eye(ctx, x + 9, y - 19, 4.8, { lookX: 0.8, iris: '#4aa8ff', pupilScale: 0.4 });
      smile(ctx, x + 4, y - 10, 7, 3, 2);
      // Bastón
      stroke2(ctx, (c) => { c.moveTo(x + 26, y + 36); c.lineTo(x + 26, y - 30); }, '#8a5530', 4);
      ball(ctx, x + 22, y + 2, 6, 6, '#f4dcc4', { lw: 2.5, hl: false });
      const glowR = st.attack ? 26 : 15 + Math.sin(t * 4) * 3;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(x + 26, y - 40, 1, x + 26, y - 40, glowR);
      gg.addColorStop(0, 'rgba(210,245,255,0.95)'); gg.addColorStop(1, 'rgba(80,170,255,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x + 26, y - 40, glowR, 0, TAU); ctx.fill();
      ctx.restore();
      blob(ctx, (c) => { c.moveTo(x + 26, y - 52); c.lineTo(x + 33, y - 40); c.lineTo(x + 26, y - 28); c.lineTo(x + 19, y - 40); c.closePath(); }, '#9fe4ff', { y0: y - 52, y1: y - 28, lw: 2.5 });
      highlight(ctx, x + 24, y - 44, 2, 4, 0.8, 0);
      restore();
      break;
    }

    // --------------------------------------------------------- BARRIL
    case 'barril': {
      softShadow(ctx, x, foot, 34);
      const jitter = Math.sin(t * 40) * 1.2;
      ctx.save(); ctx.translate(jitter, 0);
      blob(ctx, (c) => {
        c.moveTo(x - 24, y - 30);
        c.quadraticCurveTo(x - 36, y + 3, x - 24, y + 36);
        c.lineTo(x + 24, y + 36);
        c.quadraticCurveTo(x + 36, y + 3, x + 24, y - 30);
        c.closePath();
      }, '#b0703a', { y0: y - 30, y1: y + 36, fill: (() => {
        const g = ctx.createLinearGradient(x - 32, 0, x + 32, 0);
        g.addColorStop(0, '#7a4a22'); g.addColorStop(0.35, '#d0904e'); g.addColorStop(1, '#6b3e1c');
        return g;
      })() });
      ctx.strokeStyle = 'rgba(70,35,10,0.5)'; ctx.lineWidth = 1.5;
      for (const dx of [-14, -5, 5, 14]) { ctx.beginPath(); ctx.moveTo(x + dx, y - 29); ctx.quadraticCurveTo(x + dx * 1.35, y + 3, x + dx, y + 35); ctx.stroke(); }
      for (const by of [y - 20, y + 24]) {
        rrect(ctx, x - 30 + (by > y ? 1 : 1), by - 4, 58, 8, 3, '#5f6670', { lw: 2.5 });
        for (const rx of [-20, 0, 20]) ball(ctx, x + rx, by, 1.8, 1.8, '#c8d0d8', { lw: 0, hl: false });
      }
      // Tapa
      ball(ctx, x, y - 30, 24, 6, '#c08048', { lw: 2.5, hl: false });
      // Cara enfadada
      eye(ctx, x - 10, y - 4, 6.5, { lookX: 0.6, lid: 0.35, lidColor: '#b0703a', lidAngle: 0.35 });
      eye(ctx, x + 10, y - 4, 6.5, { lookX: 0.6, lid: 0.35, lidColor: '#b0703a', lidAngle: -0.35 });
      brow(ctx, x - 10, y - 13, 13, -3, 3.5); brow(ctx, x + 10, y - 13, 13, 3, 3.5);
      openMouth(ctx, x, y + 9, 16, 7, { teeth: true });
      // Mecha
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.quadraticCurveTo(x + 10, y - 44, x + 5, y - 52); ctx.stroke();
      ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const s = 8 + Math.sin(t * 35) * 4;
      const sg = ctx.createRadialGradient(x + 5, y - 53, 0, x + 5, y - 53, s * 2);
      sg.addColorStop(0, 'rgba(255,250,200,1)'); sg.addColorStop(0.4, 'rgba(255,190,60,0.9)'); sg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x + 5, y - 53, s * 2, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.restore();
      break;
    }

    // ----------------------------------------------------------- RENO
    case 'reno': {
      softShadow(ctx, x, foot, 40);
      const run = st.charging ? Math.sin(t * 22) : 0;
      const b = st.charging ? 0 : Math.sin(t * 2.5) * 0.02;
      const restore = squash(ctx, x, foot, 1 - b, 1 + b);
      // Patas
      for (const [lx, ph] of [[-22, 0], [-10, Math.PI], [12, 0.5], [24, Math.PI + 0.5]]) {
        const a = Math.sin(ph) * run * 0.5;
        ctx.save(); ctx.translate(x + lx, y + 12); ctx.rotate(a);
        rrect(ctx, -4.5, 0, 9, 23, 4, '#7a4e2a', { lw: 2.5 });
        rrect(ctx, -5.5, 19, 11, 6, 3, '#3a2a1e', { lw: 2 });
        ctx.restore();
      }
      // Cola
      ball(ctx, x - 33, y - 2, 7, 6, '#f5efe0', { lw: 2.5 });
      // Cuerpo
      const fur = elite ? '#efeae0' : '#a5713f';
      ball(ctx, x - 2, y + 4, 34, 20, fur);
      blob(ctx, (c) => { c.ellipse(x - 2, y + 14, 22, 7, 0, 0, TAU); }, '#f2e4c8', { y0: y + 7, y1: y + 21, lw: 0 });
      // Silla con escudo
      ball(ctx, x - 6, y - 10, 11, 11, elite ? '#2e6aa8' : '#c4342a', { lw: 2.5 });
      ball(ctx, x - 6, y - 10, 3.5, 3.5, '#c8d0d8', { lw: 1.5, hl: false });
      // Cuello y cabeza
      const down = st.charging ? 14 : Math.sin(t * 2.5) * 1.5;
      blob(ctx, (c) => {
        c.moveTo(x + 16, y - 4); c.quadraticCurveTo(x + 24, y - 22 + down, x + 30, y - 22 + down);
        c.lineTo(x + 36, y - 8 + down); c.quadraticCurveTo(x + 30, y + 4, x + 22, y + 8); c.closePath();
      }, fur, { y0: y - 22, y1: y + 8 });
      // Cornamenta
      const ax = x + 28, ay = y - 30 + down;
      const antler = (dir) => stroke2(ctx, (c) => {
        c.moveTo(ax + dir * 2, ay + 4); c.lineTo(ax + dir * 8, ay - 18); c.lineTo(ax + dir * 2, ay - 30);
        c.moveTo(ax + dir * 8, ay - 18); c.lineTo(ax + dir * 20, ay - 26);
        c.moveTo(ax + dir * 5, ay - 8); c.lineTo(ax + dir * 16, ay - 10);
      }, elite ? '#ffd24a' : '#f0e2c0', 3.5);
      antler(-1); antler(1);
      ball(ctx, x + 32, y - 22 + down, 15, 13, elite ? '#f7f3ea' : '#b47e48');
      ball(ctx, x + 44, y - 16 + down, 9, 7, '#f2e4c8', { lw: 2.5, hl: false });
      ball(ctx, x + 51, y - 18 + down, 5, 4.5, '#e0453a', { lw: 2 });
      blob(ctx, (c) => { c.ellipse(x + 22, y - 30 + down, 7, 4, -0.6, 0, TAU); }, '#8a5a30', { y0: y - 34, y1: y - 26, lw: 2 });
      eye(ctx, x + 33, y - 26 + down, 5.5, { lookX: 0.9, angry: st.charging ? 1 : 0 });
      restore();
      break;
    }

    // ---------------------------------------------------- PIEDRA RÚNICA
    case 'piedra': {
      softShadow(ctx, x, foot, 32);
      blob(ctx, (c) => {
        c.moveTo(x - 24, y + 36); c.lineTo(x - 28, y - 8);
        c.quadraticCurveTo(x - 24, y - 46, x + 1, y - 48);
        c.quadraticCurveTo(x + 27, y - 44, x + 26, y - 6);
        c.lineTo(x + 24, y + 36); c.closePath();
      }, '#8d96a3', { y0: y - 48, y1: y + 36, fill: (() => {
        const g = ctx.createLinearGradient(x - 28, y - 48, x + 26, y + 36);
        if (elite) { g.addColorStop(0, '#8aa0c8'); g.addColorStop(0.5, '#5a6e98'); g.addColorStop(1, '#34405e'); } else { g.addColorStop(0, '#b3bcc8'); g.addColorStop(0.5, '#8d96a3'); g.addColorStop(1, '#5c6470'); }
        return g;
      })() });
      // Musgo y nieve
      ball(ctx, x - 18, y + 28, 9, 6, '#5f9a4a', { lw: 2, hl: false });
      ball(ctx, x + 18, y + 30, 7, 5, '#6faa52', { lw: 2, hl: false });
      blob(ctx, (c) => {
        c.moveTo(x - 22, y - 30); c.quadraticCurveTo(x - 18, y - 50, x + 1, y - 50); c.quadraticCurveTo(x + 22, y - 48, x + 24, y - 30);
        c.quadraticCurveTo(x + 14, y - 34, x + 8, y - 28); c.quadraticCurveTo(x - 2, y - 36, x - 10, y - 28); c.quadraticCurveTo(x - 16, y - 34, x - 22, y - 30);
        c.closePath();
      }, '#ffffff', { y0: y - 50, y1: y - 28, lw: 2.5, fill: '#f4faff' });
      // Cara dormida
      ctx.beginPath(); ctx.arc(x - 9, y - 16, 5, 0.2, Math.PI - 0.2); outline(ctx, 2.5);
      ctx.beginPath(); ctx.arc(x + 9, y - 16, 5, 0.2, Math.PI - 0.2); outline(ctx, 2.5);
      smile(ctx, x, y - 6, 8, 3, 2);
      // Runas brillantes
      const p = 0.6 + Math.sin(t * 3) * 0.4;
      ctx.save();
      ctx.shadowColor = '#ffcc4d'; ctx.shadowBlur = (elite ? 22 : 12) * p;
      ctx.strokeStyle = `rgba(255,214,90,${0.6 + p * 0.4})`; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y + 2); ctx.lineTo(x, y + 26); ctx.moveTo(x, y + 10); ctx.lineTo(x - 8, y + 2); ctx.moveTo(x, y + 10); ctx.lineTo(x + 8, y + 2);
      ctx.moveTo(x - 16, y + 4); ctx.lineTo(x - 16, y + 18); ctx.lineTo(x - 11, y + 13);
      ctx.moveTo(x + 15, y + 4); ctx.lineTo(x + 15, y + 20); ctx.moveTo(x + 15, y + 6); ctx.lineTo(x + 19, y + 11); ctx.lineTo(x + 15, y + 14);
      ctx.stroke();
      ctx.restore();
      if (Math.sin(t * 1.3) > 0.6) {
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('z', x + 18, y - 26 - (t * 8) % 8);
      }
      break;
    }

    // --------------------------------------------------------- DRAKKAR
    case 'drakkar': {
      const b = Math.sin(t * 2) * 2.2;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 28, 50, 6, 0, 0, TAU); ctx.fill();
      // Cola enroscada
      stroke2(ctx, (c) => { c.moveTo(x - 42, y + 8 + b); c.quadraticCurveTo(x - 58, y - 4 + b, x - 50, y - 18 + b); c.quadraticCurveTo(x - 44, y - 24 + b, x - 40, y - 16 + b); }, '#9a6234', 6);
      // Casco
      blob(ctx, (c) => {
        c.moveTo(x - 48, y + 2 + b);
        c.quadraticCurveTo(x - 30, y + 42 + b, x, y + 38 + b);
        c.quadraticCurveTo(x + 30, y + 42 + b, x + 48, y + 2 + b);
        c.closePath();
      }, elite ? '#5a4468' : '#a86a38', { y0: y + b, y1: y + 40 + b });
      ctx.strokeStyle = 'rgba(70,35,10,0.55)'; ctx.lineWidth = 2;
      for (const k of [12, 22]) { ctx.beginPath(); ctx.moveTo(x - 44, y + 4 + k * 0.4 + b); ctx.quadraticCurveTo(x, y + k + 14 + b, x + 44, y + 4 + k * 0.4 + b); ctx.stroke(); }
      // Escudos
      const cols = elite ? ['#e0b43a', '#e0b43a', '#e0b43a', '#e0b43a', '#e0b43a'] : ['#006aa7', '#ba0c2f', '#fecc00', '#ffffff', '#006aa7'];
      for (let i = 0; i < 5; i++) {
        const sx = x - 32 + i * 16;
        ball(ctx, sx, y + 8 + b, 7.5, 7.5, cols[i], { lw: 2 });
        ball(ctx, sx, y + 8 + b, 2.2, 2.2, '#c8d0d8', { lw: 1, hl: false });
      }
      // Cabeza de dragón
      stroke2(ctx, (c) => { c.moveTo(x + 44, y + 6 + b); c.quadraticCurveTo(x + 58, y - 10 + b, x + 50, y - 26 + b); }, '#a86a38', 8);
      ball(ctx, x + 54, y - 30 + b, 10, 8, '#b87a44', { lw: 2.5 });
      blob(ctx, (c) => { c.moveTo(x + 60, y - 33 + b); c.lineTo(x + 72, y - 28 + b); c.lineTo(x + 60, y - 24 + b); c.closePath(); }, '#b87a44', { y0: y - 33 + b, y1: y - 24 + b, lw: 2 });
      blob(ctx, (c) => { c.moveTo(x + 48, y - 36 + b); c.lineTo(x + 46, y - 46 + b); c.lineTo(x + 54, y - 38 + b); c.closePath(); }, '#e0b43a', { y0: y - 46 + b, y1: y - 36 + b, lw: 2 });
      eye(ctx, x + 56, y - 32 + b, 3.5, { lookX: 0.8, lw: 1.5 });
      break;
    }

    default:
      ball(ctx, x, y, 30, 30, CONFIG.defenders[type]?.color || '#999');
  }
}
