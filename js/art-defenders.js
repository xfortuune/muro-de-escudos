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

function horn(ctx, x, y, dir, color = '#f3ead0') {
  blob(ctx, (c) => {
    c.moveTo(x, y + 5);
    c.quadraticCurveTo(x + dir * 15, y + 3, x + dir * 17, y - 15);
    c.quadraticCurveTo(x + dir * 7, y - 5, x - dir * 3, y - 4);
    c.closePath();
  }, color, { y0: y - 15, y1: y + 5, lw: 2.5 });
}

/** Vikingo "chibi": cabeza grande, barba poblada y casco con cuernos. */
function chibiViking(ctx, x, y, o) {
  const { tunic, beard, helm = '#aab6c2', cloak, behind, flag, horns = true, hornColor } = o;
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
  if (horns) {
    horn(ctx, x - 19, y - 38, -1, hornColor);
    horn(ctx, x + 19, y - 38, 1, hornColor);
  }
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
  const V = st.variant || '';
  const L = LOOK[type]?.[V] || {};   // colores de la variante
  switch (type) {
    // ---------------------------------------------------------- HOGUERA
    case 'hoguera': {
      softShadow(ctx, x, foot, 40);
      // Resplandor
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 62);
      glow.addColorStop(0, L.glow || 'rgba(255,170,60,0.45)');
      glow.addColorStop(1, 'rgba(255,120,30,0)');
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
      const fc = L.fire || ['#ff7a1c', '#ffa53a', '#ffe07a', '#fffbe0'];
      flame(ctx, x, y + 24, V ? 31 : 27, V ? h * 1.12 : h, sway, fc[0]);
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      flame(ctx, x, y + 22, 21, h * 0.84, sway * 0.8, fc[1]);
      flame(ctx, x + 1, y + 20, 13, h * 0.6, sway * 0.6, fc[2]);
      flame(ctx, x + 2, y + 18, 6, h * 0.35, sway * 0.4, fc[3]);
      // Cara
      eye(ctx, x - 9, y - 2, 5.5, { lookX: 0.4, lookY: -0.2, lw: 2 });
      eye(ctx, x + 9, y - 2, 5.5, { lookX: 0.4, lookY: -0.2, lw: 2 });
      if (V === 'infernal') {
        brow(ctx, x - 9, y - 10, 11, 2.5); brow(ctx, x + 9, y - 10, 11, -2.5);
        openMouth(ctx, x, y + 9, 14, 7);
      } else smile(ctx, x, y + 8, 12, st.attack ? 8 : 5);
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
        tunic: '#5f8f3a', flag: st.flag || 'se', beard: L.beard || '#d98a3a', cloak: L.cloak || '#6b4a30', helm: L.helm, horns: !L.noHorns, hornColor: L.horn,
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
      stroke2(ctx, (c) => c.arc(x + 8, y + 2, 28, -1.2, 1.2), L.bow || '#a0602e', V ? 6 : 5);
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
      if (L.shield) L.shield.forEach((c, i) => g.addColorStop([0, 0.6, 1][i], c)); else { g.addColorStop(0, '#e0a868'); g.addColorStop(0.6, '#b97a3e'); g.addColorStop(1, '#7a4a22'); }
      ctx.fillStyle = g; ctx.fill();
      // Cuartos pintados
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = V === 'hielo' ? 0.45 : 0.9;
      nordicCross(ctx, x - R - 4, y - R - 2, (R + 4) * 2, (R + 4) * 2, st.flag || 'se', x - 9, y + 2, 14, { field: !V });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(80,40,15,0.35)'; ctx.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 11, y - 40); ctx.lineTo(x + i * 11, y + 44); ctx.stroke(); }
      ctx.restore();
      // Borde de hierro
      ctx.beginPath(); ctx.ellipse(x, y + 2, R, R + 2, 0, 0, TAU);
      ctx.strokeStyle = INK; ctx.lineWidth = V ? 11 : 9; ctx.stroke();
      ctx.strokeStyle = L.rim || '#a8b2bc'; ctx.lineWidth = V ? 7 : 5; ctx.stroke();
      if (V === 'espinas') {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU, cx = x + Math.cos(a) * 40, cy = y + 2 + Math.sin(a) * 42;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
          blob(ctx, (c) => { c.moveTo(-3, -6); c.lineTo(15, 0); c.lineTo(-3, 6); c.closePath(); }, '#dfe6ee', { y0: -6, y1: 6, lw: 2 });
          ctx.restore();
        }
      }
      if (V === 'hierro') for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ball(ctx, x + Math.cos(a) * 38, y + 2 + Math.sin(a) * 40, 3.5, 3.5, '#c8d0d8', { lw: 1.5, hl: false }); }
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
        tunic: L.tunic || '#b5432a', beard: L.beard || '#e8682a', helm: L.helm || '#8f9aa6', cloak: L.cloak, horns: !L.noHorns, hornColor: L.horn,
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
      }, L.axe || '#d0d8e0', { y0: -42, y1: -20, lw: 2.5 });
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
      }, L.robe || '#6a4fb0', { y0: y - 18, y1: y + 38 });
      blob(ctx, (c) => {
        c.moveTo(x - 4, y - 10); c.lineTo(x - 10, y + 37); c.lineTo(x + 10, y + 37); c.lineTo(x + 4, y - 10); c.closePath();
      }, L.inner || '#9b84dd', { y0: y - 10, y1: y + 37, lw: 2 });
      // Collar de cuentas
      for (let i = -3; i <= 3; i++) ball(ctx, x + i * 5, y - 8 + Math.abs(i) * -1.2, 2.6, 2.6, '#e0b43a', { lw: 1.2, hl: false });
      // Capucha y cara
      ball(ctx, x, y - 22, 22, 21, L.hood || '#4b3590');
      ball(ctx, x + 3, y - 19, 14, 14, '#f4dcc4', { hl: false });
      // Flequillo
      blob(ctx, (c) => { c.moveTo(x - 11, y - 26); c.quadraticCurveTo(x + 3, y - 36, x + 16, y - 24); c.quadraticCurveTo(x + 4, y - 28, x - 11, y - 26); }, L.hair || '#f0e2b0', { y0: y - 34, y1: y - 24, lw: 2 });
      eye(ctx, x - 2, y - 19, 4.8, { lookX: 0.8, iris: L.iris || '#4aa8ff', pupilScale: 0.4 });
      eye(ctx, x + 9, y - 19, 4.8, { lookX: 0.8, iris: L.iris || '#4aa8ff', pupilScale: 0.4 });
      smile(ctx, x + 4, y - 10, 7, 3, 2);
      // Bastón
      stroke2(ctx, (c) => { c.moveTo(x + 26, y + 36); c.lineTo(x + 26, y - 30); }, '#8a5530', 4);
      ball(ctx, x + 22, y + 2, 6, 6, '#f4dcc4', { lw: 2.5, hl: false });
      const glowR = st.attack ? 26 : 15 + Math.sin(t * 4) * 3;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(x + 26, y - 40, 1, x + 26, y - 40, glowR);
      gg.addColorStop(0, L.gemGlow || 'rgba(210,245,255,0.95)'); gg.addColorStop(1, 'rgba(120,120,255,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x + 26, y - 40, glowR, 0, TAU); ctx.fill();
      ctx.restore();
      blob(ctx, (c) => { c.moveTo(x + 26, y - 52); c.lineTo(x + 33, y - 40); c.lineTo(x + 26, y - 28); c.lineTo(x + 19, y - 40); c.closePath(); }, L.gem || '#9fe4ff', { y0: y - 52, y1: y - 28, lw: 2.5 });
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
      const legs = [[-22, 0], [-10, Math.PI], [12, 0.5], [24, Math.PI + 0.5]];
      if (V === 'sleipnir') legs.unshift([-28, 1.2], [-16, 2.4], [5, 3.4], [18, 4.4]); // ocho patas
      for (const [lx, ph] of legs) {
        const a = Math.sin(ph) * run * 0.5;
        ctx.save(); ctx.translate(x + lx, y + 12); ctx.rotate(a);
        rrect(ctx, -4.5, 0, 9, 23, 4, L.leg || '#7a4e2a', { lw: 2.5 });
        rrect(ctx, -5.5, 19, 11, 6, 3, '#3a2a1e', { lw: 2 });
        ctx.restore();
      }
      // Cola
      ball(ctx, x - 33, y - 2, 7, 6, '#f5efe0', { lw: 2.5 });
      // Cuerpo
      const fur = L.fur || '#a5713f';
      ball(ctx, x - 2, y + 4, 34, 20, fur);
      blob(ctx, (c) => { c.ellipse(x - 2, y + 14, 22, 7, 0, 0, TAU); }, '#f2e4c8', { y0: y + 7, y1: y + 21, lw: 0 });
      // Silla con escudo
      ball(ctx, x - 6, y - 10, 11, 11, L.saddle || '#c4342a', { lw: 2.5 });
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
      }, L.antler || '#f0e2c0', 3.5);
      if (V === 'sleipnir') {
        for (let i = 0; i < 5; i++) ball(ctx, x + 26 - i * 5, y - 34 + down + i * 7 + Math.sin(t * 5 + i) * 1.5, 8, 6, i % 2 ? '#dfe8f4' : '#b8c8e0', { lw: 2.5, hl: false });
      } else { antler(-1); antler(1); }
      ball(ctx, x + 32, y - 22 + down, 15, 13, L.head || '#b47e48');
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
        if (L.stone) L.stone.forEach((c, i) => g.addColorStop(i / 2, c)); else { g.addColorStop(0, '#b3bcc8'); g.addColorStop(0.5, '#8d96a3'); g.addColorStop(1, '#5c6470'); }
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
      ctx.shadowColor = L.rune || '#ffcc4d'; ctx.shadowBlur = (V ? 22 : 12) * p;
      ctx.globalAlpha *= 0.6 + p * 0.4;
      ctx.strokeStyle = L.rune || '#ffd65a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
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
      }, L.hull || '#a86a38', { y0: y + b, y1: y + 40 + b });
      ctx.strokeStyle = 'rgba(70,35,10,0.55)'; ctx.lineWidth = 2;
      for (const k of [12, 22]) { ctx.beginPath(); ctx.moveTo(x - 44, y + 4 + k * 0.4 + b); ctx.quadraticCurveTo(x, y + k + 14 + b, x + 44, y + 4 + k * 0.4 + b); ctx.stroke(); }
      // Escudos
      const cols = L.shields || ['#006aa7', '#ba0c2f', '#fecc00', '#ffffff', '#006aa7'];
      for (let i = 0; i < 5; i++) {
        const sx = x - 32 + i * 16;
        ball(ctx, sx, y + 8 + b, 7.5, 7.5, cols[i], { lw: 2 });
        ball(ctx, sx, y + 8 + b, 2.2, 2.2, '#c8d0d8', { lw: 1, hl: false });
      }
      // Cabeza de dragón
      stroke2(ctx, (c) => { c.moveTo(x + 44, y + 6 + b); c.quadraticCurveTo(x + 58, y - 10 + b, x + 50, y - 26 + b); }, L.hull || '#a86a38', 8);
      ball(ctx, x + 54, y - 30 + b, V ? 12 : 10, V ? 10 : 8, L.hull || '#b87a44', { lw: 2.5 });
      blob(ctx, (c) => { c.moveTo(x + 60, y - 33 + b); c.lineTo(x + 72, y - 28 + b); c.lineTo(x + 60, y - 24 + b); c.closePath(); }, L.hull || '#b87a44', { y0: y - 33 + b, y1: y - 24 + b, lw: 2 });
      blob(ctx, (c) => { c.moveTo(x + 48, y - 36 + b); c.lineTo(x + 46, y - 46 + b); c.lineTo(x + 54, y - 38 + b); c.closePath(); }, '#e0b43a', { y0: y - 46 + b, y1: y - 36 + b, lw: 2 });
      eye(ctx, x + 56, y - 32 + b, 3.5, { lookX: 0.8, lw: 1.5 });
      break;
    }

    // --------------------------------------------------------- VALKIRIA
    case 'valkiria': {
      softShadow(ctx, x, foot, 28);
      const lift = Math.sin(t * 2.6) * 3 - 4;
      const yy = y + lift;
      const flap = Math.sin(t * 5) * 0.16;
      const wing = L.wing || '#ffffff', armor = L.armor || '#c8d4e0', dress = L.dress || '#4f86c0', hair = L.hair || '#f2d06a';
      // Alas
      for (const dir of [-1, 1]) {
        ctx.save(); ctx.translate(x + dir * 9, yy - 6); ctx.scale(dir, 1); ctx.rotate(-0.25 + flap);
        for (let i = 2; i >= 0; i--) {
          blob(ctx, (c) => {
            c.moveTo(0, 2 + i * 4); c.quadraticCurveTo(18, -26 + i * 13, 38 - i * 5, -20 + i * 14);
            c.quadraticCurveTo(30 - i * 3, 0 + i * 10, 4, 12 + i * 4); c.closePath();
          }, shade(wing, -0.06 * i), { y0: -26, y1: 24, lw: 2.5 });
        }
        ctx.restore();
      }
      // Trenzas, falda y coraza
      for (const dir of [-1, 1]) stroke2(ctx, (c) => { c.moveTo(x + dir * 13, yy - 18); c.quadraticCurveTo(x + dir * 19, yy, x + dir * 14, yy + 12); }, hair, 5);
      rrect(ctx, x - 9, yy + 24, 7, 13, 3, '#8a6a4a', { lw: 2.5 });
      rrect(ctx, x + 2, yy + 24, 7, 13, 3, '#8a6a4a', { lw: 2.5 });
      blob(ctx, (c) => { c.moveTo(x - 11, yy + 6); c.lineTo(x - 19, yy + 28); c.quadraticCurveTo(x, yy + 33, x + 19, yy + 28); c.lineTo(x + 11, yy + 6); c.closePath(); }, dress, { y0: yy + 4, y1: yy + 32 });
      blob(ctx, (c) => { c.moveTo(x - 13, yy - 8); c.quadraticCurveTo(x, yy - 12, x + 13, yy - 8); c.lineTo(x + 11, yy + 12); c.lineTo(x - 11, yy + 12); c.closePath(); }, armor, { y0: yy - 10, y1: yy + 12 });
      ball(ctx, x, yy + 1, 4, 4, '#e0b43a', { lw: 2 });
      // Cabeza y casco alado
      ball(ctx, x, yy - 22, 16, 16, '#f6d2b0');
      eye(ctx, x - 1, yy - 21, 4.6, { lookX: 0.8, iris: L.iris || '#3a7ac0', pupilScale: 0.4 });
      eye(ctx, x + 9, yy - 21, 4.6, { lookX: 0.8, iris: L.iris || '#3a7ac0', pupilScale: 0.4 });
      smile(ctx, x + 5, yy - 12, 7, 3, 2);
      blob(ctx, (c) => { c.moveTo(x - 17, yy - 25); c.bezierCurveTo(x - 16, yy - 46, x + 16, yy - 46, x + 17, yy - 25); c.quadraticCurveTo(x, yy - 32, x - 17, yy - 25); c.closePath(); }, L.helm || '#e8c050', { y0: yy - 44, y1: yy - 25 });
      for (const dir of [-1, 1]) blob(ctx, (c) => { c.moveTo(x + dir * 14, yy - 30); c.quadraticCurveTo(x + dir * 24, yy - 36, x + dir * 23, yy - 52); c.quadraticCurveTo(x + dir * 14, yy - 44, x + dir * 9, yy - 38); c.closePath(); }, wing, { y0: yy - 52, y1: yy - 30, lw: 2 });
      // Lanza de luz
      ctx.save(); ctx.translate(x + 17 + (st.attack ? 10 : 0), yy + 2); ctx.rotate(st.attack ? 0.05 : -0.5);
      stroke2(ctx, (c) => { c.moveTo(-22, 0); c.lineTo(28, 0); }, L.spear || '#ffe9a0', 3.5);
      blob(ctx, (c) => { c.moveTo(44, 0); c.lineTo(27, -7); c.lineTo(31, 0); c.lineTo(27, 7); c.closePath(); }, '#fff6d0', { y0: -7, y1: 7, lw: 2.5 });
      ball(ctx, 0, 0, 5.5, 5.5, '#f6d2b0', { lw: 2.5, hl: false });
      ctx.restore();
      break;
    }

    // ----------------------------------------------------------- SKALD
    case 'skald': {
      softShadow(ctx, x, foot, 30);
      const b = Math.sin(t * 4) * 0.04;
      const restore = squash(ctx, x, foot, 1 - b, 1 + b);
      const coat = L.coat || '#b04a78', beard = L.beard || '#8a5a34', cap = L.cap || '#6a2a4e';
      rrect(ctx, x - 14, y + 22, 12, 14, 5, '#5a3a26');
      rrect(ctx, x + 2, y + 22, 12, 14, 5, '#5a3a26');
      blob(ctx, (c) => { c.moveTo(x - 14, y - 6); c.quadraticCurveTo(x - 24, y + 22, x - 18, y + 28); c.lineTo(x + 18, y + 28); c.quadraticCurveTo(x + 24, y + 22, x + 14, y - 6); c.closePath(); }, coat, { y0: y - 6, y1: y + 28 });
      for (let i = 0; i < 3; i++) ball(ctx, x, y + 6 + i * 8, 2.4, 2.4, '#e0b43a', { lw: 1.2, hl: false });
      ball(ctx, x, y - 20, 19, 18, '#f2c29a');
      blob(ctx, (c) => { c.moveTo(x - 16, y - 14); c.quadraticCurveTo(x - 14, y + 8, x + 2, y + 8); c.quadraticCurveTo(x + 18, y + 6, x + 17, y - 14); c.quadraticCurveTo(x + 2, y - 4, x - 16, y - 14); c.closePath(); }, beard, { y0: y - 14, y1: y + 8 });
      // Canta: ojos cerrados y boca abierta
      ctx.beginPath(); ctx.arc(x - 5, y - 20, 4.5, Math.PI + 0.3, -0.3); outline(ctx, 2.5);
      ctx.beginPath(); ctx.arc(x + 9, y - 20, 4.5, Math.PI + 0.3, -0.3); outline(ctx, 2.5);
      openMouth(ctx, x + 3, y - 8, 9, 5 + Math.abs(Math.sin(t * 5)) * 5, { teeth: false });
      blob(ctx, (c) => { c.moveTo(x - 21, y - 26); c.quadraticCurveTo(x - 14, y - 46, x + 10, y - 42); c.quadraticCurveTo(x + 24, y - 38, x + 21, y - 26); c.closePath(); }, cap, { y0: y - 44, y1: y - 26 });
      stroke2(ctx, (c) => { c.moveTo(x - 10, y - 38); c.quadraticCurveTo(x - 22, y - 56, x - 34, y - 52); }, L.feather || '#ffffff', 4);
      if (V === 'guerra') {
        // Tambor
        rrect(ctx, x - 8, y + 6, 38, 22, 6, '#a8402a');
        ball(ctx, x + 11, y + 6, 20, 6, '#f3ead0', { hl: false });
        const h1 = Math.abs(Math.sin(t * 8)) * 12, h2 = Math.abs(Math.cos(t * 8)) * 12;
        for (const [dx, h] of [[3, h1], [19, h2]]) { stroke2(ctx, (c) => { c.moveTo(x + dx + 4, y - 14 - h); c.lineTo(x + dx, y + 4 - h); }, '#e0c9a0', 3); ball(ctx, x + dx, y + 3 - h, 4, 4, '#fff6dc', { lw: 2, hl: false }); }
      } else {
        // Lira
        ctx.save(); ctx.translate(x + 18, y + 10); ctx.rotate(0.15);
        stroke2(ctx, (c) => { c.moveTo(-8, 12); c.quadraticCurveTo(-16, -8, -8, -16); c.moveTo(8, 12); c.quadraticCurveTo(16, -8, 8, -16); c.moveTo(-10, -14); c.lineTo(10, -14); }, L.lyre || '#e0b43a', 4.5);
        ball(ctx, 0, 13, 11, 6, L.lyre || '#e0b43a', { lw: 2.5 });
        ctx.strokeStyle = '#fff6dc'; ctx.lineWidth = 1.4;
        for (const sx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(sx + Math.sin(t * 30 + sx) * 0.8, -12); ctx.lineTo(sx, 9); ctx.stroke(); }
        ball(ctx, -3 + Math.sin(t * 6) * 5, 2, 5, 5, '#f2c29a', { lw: 2.5, hl: false });
        ctx.restore();
      }
      restore();
      // Notas flotando
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.5 + i * 0.5) % 1;
        const nx = x + 24 + Math.sin(k * 6 + i * 3) * 10, ny = y - 20 - k * 36;
        ctx.globalAlpha *= 1 - k * 0.8;
        ball(ctx, nx, ny, 4, 3, L.note || '#ffe07a', { lw: 1.8, hl: false });
        ctx.beginPath(); ctx.moveTo(nx + 4, ny); ctx.lineTo(nx + 4, ny - 13); ctx.lineTo(nx + 10, ny - 10); outline(ctx, 2);
        ctx.globalAlpha /= 1 - k * 0.8;
      }
      break;
    }

    // ---------------------------------------------------------- TRAMPA
    case 'trampa': {
      const by = y + 26, metal = L.metal || '#9aa6b2';
      const open = st.armed === false ? 0.25 : 1; // cerrada mientras se monta
      softShadow(ctx, x, by + 8, 40);
      stroke2(ctx, (c) => { c.moveTo(x - 34, by + 6); c.quadraticCurveTo(x - 46, by + 12, x - 42, by - 2); }, '#6d747e', 3);
      const teeth = (dir) => {
        ctx.save(); ctx.translate(x, by); ctx.scale(1, dir * open);
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * (0.1 + i * 0.133), tx = -Math.cos(a) * 34, ty = -Math.sin(a) * 15;
          blob(ctx, (c) => { c.moveTo(tx - 5, ty); c.lineTo(tx, ty - 13); c.lineTo(tx + 5, ty); c.closePath(); }, '#eef3f8', { y0: ty - 13, y1: ty, lw: 2 });
        }
        ctx.restore();
        ctx.save(); ctx.translate(x, by); ctx.scale(1, 0.42 * open);
        stroke2(ctx, (c) => c.arc(0, 0, 35, dir > 0 ? Math.PI : 0, dir > 0 ? TAU : Math.PI), metal, 7);
        ctx.restore();
      };
      teeth(1);
      ball(ctx, x, by, 13, 6, L.plate || '#c4342a', { lw: 2.5 });
      ctx.save(); ctx.translate(x, by); ctx.scale(1, 0.42 * open);
      stroke2(ctx, (c) => c.arc(0, 0, 35, 0, Math.PI), metal, 7);
      ctx.restore();
      for (const dx of [-36, 36]) ball(ctx, x + dx, by, 6, 6, '#6d747e', { lw: 2.5 });
      if (V === 'reforzada') for (let i = 0; i < (st.usesLeft ?? 3); i++) ball(ctx, x - 12 + i * 12, by + 17, 4, 4, '#ffd24a', { lw: 2, hl: false });
      if (V === 'helada') for (const dx of [-26, -9, 9, 26]) blob(ctx, (c) => { c.moveTo(x + dx - 5, by + 4); c.lineTo(x + dx, by - 16 - Math.abs(dx) * 0.2); c.lineTo(x + dx + 5, by + 4); c.closePath(); }, '#bfeaff', { y0: by - 20, y1: by + 4, lw: 2 });
      break;
    }

    // ------------------------------------------------------- CATAPULTA
    case 'catapulta': {
      softShadow(ctx, x, foot, 42);
      const wood = L.wood || '#a06a3a';
      const swing = st.attack ? 0.75 : -0.95 + Math.sin(t * 2) * 0.03;
      for (const dx of [-22, 22]) { ball(ctx, x + dx, y + 27, 11, 11, shade(wood, -0.25)); ball(ctx, x + dx, y + 27, 3.5, 3.5, L.metal || '#c8d0d8', { lw: 2, hl: false }); }
      rrect(ctx, x - 34, y + 10, 68, 12, 4, wood);
      stroke2(ctx, (c) => { c.moveTo(x - 14, y + 12); c.lineTo(x, y - 20); c.lineTo(x + 14, y + 12); }, shade(wood, -0.12), 7);
      // Cara en el travesaño
      eye(ctx, x + 16, y + 8, 5.5, { lookX: 0.7 }); eye(ctx, x + 28, y + 8, 5.5, { lookX: 0.7 });
      brow(ctx, x + 16, y, 9, 1.5, 2.5); brow(ctx, x + 28, y, 9, -1.5, 2.5);
      // Brazo con cuchara y roca
      ctx.save(); ctx.translate(x, y - 16); ctx.rotate(swing);
      stroke2(ctx, (c) => { c.moveTo(0, 20); c.lineTo(0, -34); }, wood, 7);
      ball(ctx, 0, 21, 9, 8, '#7b8794', { lw: 2.5 });
      ball(ctx, 0, -35, 12, 7, shade(wood, -0.15), { lw: 2.5, hl: false });
      if (!st.attack) ball(ctx, 0, -42, V === 'titan' ? 14 : 10, V === 'titan' ? 13 : 9, L.rock || '#8b929c', { lw: 2.5 });
      ctx.restore();
      ball(ctx, x, y - 18, 5, 5, L.metal || '#c8d0d8', { lw: 2.5 });
      if (V === 'fuego') { flame(ctx, x - 30, y + 10, 7, 20 + Math.sin(t * 11) * 4, Math.sin(t * 7) * 3, '#ff7a1c'); flame(ctx, x - 30, y + 9, 4, 12, 0, '#ffe07a'); }
      break;
    }

    default:
      ball(ctx, x, y, 30, 30, CONFIG.defenders[type]?.color || '#999');
  }
  if (V) accessory(ctx, type, V, x, y, t, st);
}

// =====================================================================
//  Colores de cada variante
// =====================================================================
const LOOK = {
  hoguera: {
    runica: { fire: ['#2f7cf0', '#5fb0ff', '#bfe6ff', '#ffffff'], glow: 'rgba(90,170,255,0.55)' },
    infernal: { fire: ['#8a0f1e', '#e0301a', '#ff8a2a', '#ffe07a'], glow: 'rgba(255,50,30,0.5)' },
    aurora: { fire: ['#1a9a72', '#4fe0a0', '#c4a6ff', '#ffffff'], glow: 'rgba(80,255,170,0.5)' },
  },
  arquero: {
    fuego: { helm: '#e8a030', beard: '#d8431e', cloak: '#c4342a', bow: '#ff9a3c', horn: '#ffcf6b' },
    cazador: { helm: '#f0f6fc', beard: '#f4f8ff', cloak: '#c8e0f4', bow: '#7fd4ff', noHorns: true },
    triple: { helm: '#3f7a4a', beard: '#8a5a34', cloak: '#2f6b3a', bow: '#6faa52', noHorns: true },
  },
  muro: {
    hierro: { shield: ['#f4f8fc', '#a8b4c0', '#5c6874'], rim: '#e0b43a' },
    espinas: { shield: ['#8a6a4a', '#5f4630', '#33241a'], rim: '#5f8a3a' },
    hielo: { shield: ['#ffffff', '#9fdcff', '#4a9ad4'], rim: '#dff6ff' },
  },
  lanzador: {
    berserker: { tunic: '#5a4636', beard: '#b0301e', helm: '#7a5236', cloak: '#6b4a30', noHorns: true, axe: '#ff9a7a' },
    jarl: { tunic: '#5a3a8a', beard: '#f0dc9a', helm: '#f0c040', cloak: '#c4342a', noHorns: true, axe: '#ffe07a' },
    rompecraneos: { tunic: '#33363f', beard: '#2a2a30', helm: '#efe9d8', cloak: '#4a505c', horn: '#8a8f99', axe: '#8fa0b0' },
  },
  volva: {
    ventisca: { robe: '#d8ecff', inner: '#6ab8ff', hood: '#9fd0f5' },
    runas: { robe: '#2a2036', inner: '#6a2a8a', hood: '#1d1628', gem: '#c07aff', gemGlow: 'rgba(200,120,255,0.95)', iris: '#8aff6a', hair: '#8a8a9a' },
    tormenta: { robe: '#3a4a6a', inner: '#f0c040', hood: '#26324a', gem: '#ffe36b', gemGlow: 'rgba(255,240,140,0.95)', iris: '#f0b020', hair: '#dfe8f4' },
  },
  reno: {
    odin: { fur: '#efeae0', head: '#f7f3ea', antler: '#ffd24a', saddle: '#2e6aa8', leg: '#c8bca4' },
    sleipnir: { fur: '#8aa0c4', head: '#9fb4d6', saddle: '#e0b43a', leg: '#5f7498' },
    brasas: { fur: '#3a3030', head: '#453838', antler: '#ff7a2a', saddle: '#ff9a3c', leg: '#2a2020' },
  },
  piedra: {
    odin: { stone: ['#8aa0c8', '#5a6e98', '#34405e'], rune: '#ffd65a' },
    thor: { stone: ['#7a8290', '#4a515e', '#282d38'], rune: '#7fe0ff' },
    freyja: { stone: ['#ffd8e8', '#d89ab8', '#9a5a80'], rune: '#fff2a0' },
  },
  drakkar: {
    guerra: { hull: '#6a4f86', shields: ['#e0b43a', '#f7e0a0', '#e0b43a', '#f7e0a0', '#e0b43a'] },
    dragon: { hull: '#b83a2a', shields: ['#2a2026', '#ff9a3c', '#2a2026', '#ff9a3c', '#2a2026'] },
  },
  valkiria: {
    dorada: { wing: '#ffe9a0', armor: '#f0c040', dress: '#c4342a', helm: '#fff0b0', hair: '#e8682a', spear: '#ffffff' },
    guardiana: { wing: '#c8f4d8', armor: '#9fd8b8', dress: '#2f8a5a', helm: '#dff6e8', hair: '#8a5a34', iris: '#2f9a5a' },
  },
  skald: {
    guerra: { coat: '#7a2a1e', beard: '#d0662b', cap: '#3a2a26', feather: '#ff6a4a', note: '#ff8a5a' },
    nana: { coat: '#3a4a8a', beard: '#dfe4f0', cap: '#26305e', feather: '#bfd0ff', lyre: '#dfe8f4', note: '#bfd0ff' },
  },
  trampa: {
    reforzada: { metal: '#e0b43a', plate: '#5a3a8a' },
    helada: { metal: '#8fd4ff', plate: '#3a8ad0' },
  },
  catapulta: {
    titan: { wood: '#5f666f', metal: '#e0b43a', rock: '#4a4f58' },
    fuego: { wood: '#6b2f22', metal: '#ff9a3c', rock: '#d8501e' },
  },
};

/** Orbita n veces una figura alrededor de (x, y). */
function orbit(ctx, x, y, rx, ry, n, t, draw) {
  for (let i = 0; i < n; i++) { const a = t + (i / n) * TAU; draw(x + Math.cos(a) * rx, y + Math.sin(a) * ry, i, a); }
}

function boltMark(ctx, x, y, s, color = '#ffe36b') {
  blob(ctx, (c) => { c.moveTo(x + 2 * s, y - 9 * s); c.lineTo(x - 5 * s, y + 1 * s); c.lineTo(x, y + 1 * s); c.lineTo(x - 2 * s, y + 9 * s); c.lineTo(x + 6 * s, y - 2 * s); c.lineTo(x + 1 * s, y - 2 * s); c.closePath(); }, color, { y0: y - 9 * s, y1: y + 9 * s, lw: 2 });
}

/** Detalles que hacen reconocible la silueta de cada variante. */
function accessory(ctx, type, V, x, y, t, st) {
  switch (`${type}:${V}`) {
    case 'hoguera:runica':
      orbit(ctx, x, y + 4, 40, 12, 3, t * 1.6, (px, py, i) => {
        ctx.save(); ctx.translate(px, py - 10);
        rrect(ctx, -6, -8, 12, 16, 3, '#dfeaf8', { lw: 2 });
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.moveTo(0, -1); ctx.lineTo(i % 2 ? 3 : -3, -5); outline(ctx, 1.8, '#2f7cf0');
        ctx.restore();
      });
      break;
    case 'hoguera:infernal':
      horn(ctx, x - 16, y - 20, -1, '#3a1418'); horn(ctx, x + 16, y - 20, 1, '#3a1418');
      break;
    case 'hoguera:aurora':
      orbit(ctx, x, y - 6, 38, 34, 5, t * 0.9, (px, py, i) => ball(ctx, px, py, 4, 4, i % 2 ? '#d8b8ff' : '#b6ffd8', { lw: 1.8 }));
      break;
    case 'arquero:fuego':
      flame(ctx, x - 6, y - 44, 7, 22 + Math.sin(t * 11) * 4, Math.sin(t * 7) * 4, '#ff5a1c');
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      flame(ctx, x - 6, y - 45, 4, 13, 0, '#ffe07a');
      if (!st.attack) { flame(ctx, x + 47, y + 6, 5, 17 + Math.sin(t * 13) * 3, 2, '#ff8a2a'); flame(ctx, x + 47, y + 5, 3, 9, 0, '#fff0a0'); }
      break;
    case 'arquero:cazador':
      // Gorro de piel blanca y esquís a la espalda
      for (let i = 0; i < 6; i++) ball(ctx, x - 27 + i * 8.4, y - 27, 6, 5.5, i % 2 ? '#ffffff' : '#e4eef8', { lw: 2, hl: false });
      ball(ctx, x - 6, y - 50, 7, 7, '#ffffff', { lw: 2.5 });
      break;
    case 'arquero:triple':
      // Capucha en pico y tres flechas en abanico
      blob(ctx, (c) => { c.moveTo(x - 28, y - 28); c.quadraticCurveTo(x - 24, y - 58, x - 38, y - 60); c.quadraticCurveTo(x - 2, y - 62, x + 15, y - 28); c.closePath(); }, '#3f8a4e', { y0: y - 60, y1: y - 28 });
      stroke2(ctx, (c) => { c.moveTo(x - 2, y - 40); c.quadraticCurveTo(x + 6, y - 58, x + 16, y - 60); }, '#e04a3a', 3.5);
      if (!st.attack) for (const a of [-0.35, 0.35]) { ctx.save(); ctx.translate(x + 14, y + 2); ctx.rotate(a); stroke2(ctx, (c) => { c.moveTo(0, 0); c.lineTo(28, 0); }, '#8a6a4a', 2.5); blob(ctx, (c) => { c.moveTo(36, 0); c.lineTo(27, -5); c.lineTo(27, 5); c.closePath(); }, '#c8d0d8', { y0: -5, y1: 5, lw: 2 }); ctx.restore(); }
      break;
    case 'muro:espinas':
      for (const [dx, dy] of [[-22, 24], [24, 20], [-28, -12]]) ball(ctx, x + dx, y + dy, 6, 4, '#6faa52', { lw: 2, rot: 0.6, hl: false });
      break;
    case 'muro:hielo':
      for (const [dx, h] of [[-26, 14], [-13, 20], [2, 16], [15, 22], [28, 13]]) blob(ctx, (c) => { c.moveTo(x + dx - 6, y - 32 + Math.abs(dx) * 0.35); c.lineTo(x + dx, y - 34 - h + Math.abs(dx) * 0.35); c.lineTo(x + dx + 6, y - 32 + Math.abs(dx) * 0.35); c.closePath(); }, '#dff6ff', { y0: y - 56, y1: y - 26, lw: 2.5 });
      break;
    case 'lanzador:berserker': {
      // Piel de oso con orejas y pintura de guerra; segunda hacha
      for (const dx of [-20, 12]) { ball(ctx, x + dx, y - 44, 8, 8, '#6b4a30', { lw: 2.5 }); ball(ctx, x + dx, y - 43, 4, 4, '#c08a68', { lw: 0, hl: false }); }
      ball(ctx, x + 4, y - 36, 7, 5, '#8a6a4a', { lw: 2.5 }); ball(ctx, x + 9, y - 37, 2.5, 2, INK, { lw: 0, hl: false });
      ctx.strokeStyle = '#e02a1a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 14, y - 12); ctx.lineTo(x - 6, y - 8); ctx.moveTo(x + 9, y - 8); ctx.lineTo(x + 15, y - 12); ctx.stroke();
      ctx.save(); ctx.translate(x - 24, y + 6); ctx.rotate(st.attack ? -1 : 0.5 + Math.sin(t * 3) * 0.1);
      stroke2(ctx, (c) => { c.moveTo(0, 4); c.lineTo(0, -28); }, '#8a5530', 4);
      blob(ctx, (c) => { c.moveTo(1, -30); c.quadraticCurveTo(-18, -34, -17, -14); c.quadraticCurveTo(-8, -18, 1, -18); c.closePath(); }, '#ff9a7a', { y0: -34, y1: -14, lw: 2.5 });
      ctx.restore();
      break;
    }
    case 'lanzador:jarl':
      blob(ctx, (c) => { c.moveTo(x - 24, y - 30); c.lineTo(x - 26, y - 54); c.lineTo(x - 14, y - 43); c.lineTo(x - 4, y - 60); c.lineTo(x + 6, y - 43); c.lineTo(x + 18, y - 54); c.lineTo(x + 16, y - 30); c.closePath(); }, '#ffd24a', { y0: y - 60, y1: y - 30 });
      for (const [dx, col] of [[-16, '#c4342a'], [-4, '#4a9ae0'], [8, '#4fae5a']]) ball(ctx, x + dx, y - 37, 3.4, 3.4, col, { lw: 1.8 });
      break;
    case 'lanzador:rompecraneos':
      // Yelmo de calavera
      ball(ctx, x - 10, y - 37, 5, 5.5, '#2a1a12', { lw: 0, hl: false }); ball(ctx, x + 4, y - 37, 5, 5.5, '#2a1a12', { lw: 0, hl: false });
      ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); ctx.arc(x - 9, y - 37, 1.8, 0, TAU); ctx.arc(x + 5, y - 37, 1.8, 0, TAU); ctx.fill();
      break;
    case 'volva:ventisca':
      orbit(ctx, x, y - 14, 38, 30, 4, t, (px, py, i) => {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t + i); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
        for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); }
        ctx.restore();
      });
      break;
    case 'volva:runas':
      horn(ctx, x - 16, y - 36, -1, '#cfc6b0'); horn(ctx, x + 16, y - 36, 1, '#cfc6b0');
      orbit(ctx, x - 4, y + 2, 34, 12, 2, t * 1.4, (px, py) => { ball(ctx, px, py, 6, 5.5, '#efe9d8', { lw: 2 }); ctx.fillStyle = '#8a2ae0'; ctx.fillRect(px - 3, py - 1, 2, 2); ctx.fillRect(px + 1, py - 1, 2, 2); });
      break;
    case 'volva:tormenta':
      for (let i = 0; i < 3; i++) ball(ctx, x - 14 + i * 13, y - 48 + Math.sin(t * 2 + i) * 1.5, 11, 7, '#5a6880', { lw: 2.5 });
      if (Math.sin(t * 5) > 0.2) boltMark(ctx, x - 14, y - 34, 0.9);
      break;
    case 'reno:odin':
      ball(ctx, x - 6, y - 10, 5, 5, '#ffd24a', { lw: 2 });
      break;
    case 'reno:brasas':
      for (let i = 0; i < 4; i++) { const px = x - 26 + i * 13; flame(ctx, px, y - 10 - (i % 2) * 3, 6, 18 + Math.sin(t * 11 + i * 2) * 5, -5, '#ff6a1c'); flame(ctx, px, y - 11 - (i % 2) * 3, 3, 10, -3, '#ffe07a'); }
      break;
    case 'piedra:odin':
      eye(ctx, x, y - 30, 8, { lookX: 0.6 * Math.sin(t), iris: '#3a8ad0', pupilScale: 0.35 });
      break;
    case 'piedra:thor':
      // Mjölnir encima
      stroke2(ctx, (c) => { c.moveTo(x, y - 48); c.lineTo(x, y - 34); }, '#8a5530', 5);
      rrect(ctx, x - 18, y - 66, 36, 19, 4, '#aab6c2');
      boltMark(ctx, x, y - 56, 0.7, '#ffe36b');
      break;
    case 'piedra:freyja':
      for (let i = 0; i < 5; i++) { const px = x - 22 + i * 11, py = y - 45 + Math.abs(i - 2) * 4; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + i; ball(ctx, px + Math.cos(a) * 4, py + Math.sin(a) * 4, 3, 3, i % 2 ? '#ffffff' : '#ff9ac8', { lw: 1.4, hl: false }); } ball(ctx, px, py, 2.4, 2.4, '#ffd24a', { lw: 1, hl: false }); }
      break;
    case 'drakkar:guerra':
      stroke2(ctx, (c) => { c.moveTo(x - 38, y + 6); c.lineTo(x - 38, y - 28); }, '#8a5a34', 4);
      blob(ctx, (c) => { c.moveTo(x - 36, y - 28); c.quadraticCurveTo(x - 22, y - 26 + Math.sin(t * 5) * 3, x - 12, y - 21); c.lineTo(x - 36, y - 12); c.closePath(); }, '#e0b43a', { y0: y - 28, y1: y - 12, lw: 2.5 });
      break;
    case 'drakkar:dragon': {
      const s = 1 + Math.sin(t * 9) * 0.2, b = Math.sin(t * 2) * 2.2;
      ctx.save(); ctx.translate(x + 71, y - 26 + b); ctx.rotate(1.6);
      flame(ctx, 0, 0, 7, (st.attack ? 42 : 18) * s, 0, '#ff6a1c'); flame(ctx, 0, 0, 4, (st.attack ? 26 : 10) * s, 0, '#ffe07a');
      ctx.restore();
      break;
    }
    case 'valkiria:dorada':
      ctx.save(); ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 3; ctx.globalAlpha *= 0.85;
      ctx.beginPath(); ctx.ellipse(x, y - 58 + Math.sin(t * 2.6) * 3, 16, 5, 0, 0, TAU); ctx.stroke(); ctx.restore();
      break;
    case 'valkiria:guardiana': {
      const yy = y + Math.sin(t * 2.6) * 3;
      ball(ctx, x - 16, yy + 10, 14, 15, '#5fc48a'); ball(ctx, x - 16, yy + 10, 5, 5, '#ffe07a', { lw: 2 });
      break;
    }
    case 'skald:nana':
      blob(ctx, (c) => { c.arc(x + 2, y - 58 + Math.sin(t * 2) * 2, 10, 0.6, TAU - 0.9); c.quadraticCurveTo(x - 1, y - 58, x + 10, y - 52); c.closePath(); }, '#fff2b0', { y0: y - 68, y1: y - 48, lw: 2 });
      break;
    default: break;
  }
}
