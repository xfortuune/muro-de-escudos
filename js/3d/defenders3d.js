// =====================================================================
//  Defensores en 3D (la hoguera, el arquero y el muro están en models.js).
//  makeDefender(tipo, variante, bandera) devuelve la figura; se anima con
//  userData.anim(defensor, dt, t, game).
// =====================================================================
import * as THREE from 'three';
import {
  V, hash, cached, part, figure, Carving, ball, box, cyl, ring, limb, lathe, taper, eyes, runes, flame, halo, shieldInto,
  RAW, IRON, GOLD, SNOW, ICE, SKIN, FLAG, makeArcher, makeFire, makeWall,
} from './models.js';

export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, v, dt) => lerp(a, b, 1 - Math.exp(-dt * v));
export const FUR = { paint: 0, rough: 0.95, cut: 0.012, flat: 0.8 };
export const CLOTH = { rough: 0.7, cut: 0.006, flat: 0.4 };

/** Anillo de mechones de piel. */
export function furRing(c, r, y, color, n = 13, s = 0.05, x = 0) {
  const b = new THREE.Color(color), l = '#' + b.clone().offsetHSL(0, 0, 0.07).getHexString();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; c.add(ball(s, 9, 7), i % 2 ? color : l, { at: [x + Math.cos(a) * r, y, Math.sin(a) * r * 1.08], ...FUR }); }
}

// ================================================================ HUMANOS
/**
 * Cuerpo humano tallado: piernas, túnica, cabeza y dos brazos con mano.
 * o: { key, coat, trim, belt, cape, pants, robe, slim, skin, iris, collar,
 *      face(c), hat(c), extra(c) }
 */
export function human(o) {
  const g = figure(), M = g.userData.mat, P = g.userData.parts, k = o.key, skin = o.skin || SKIN, w = o.slim ? 0.84 : 1;
  const body = part(`${k}-body`, (c) => {
    if (o.robe) {
      c.add(lathe([[0.27 * w, 0.02], [0.262 * w, 0.1], [0.215 * w, 0.3], [0.165 * w, 0.47], [0.11, 0.57], [0.02, 0.6]], Math.PI * 2, 32), o.coat, { ...CLOTH, groove: 11 });
      c.add(lathe([[0.285 * w, 0.02], [0.276 * w, 0.1], [0.226 * w, 0.3], [0.176 * w, 0.47]], 0.62, 9), o.trim, { ...CLOTH });
      c.add(ring(0.27 * w, 0.022, 34), o.hem || o.trim, { at: [0, 0.045, 0], ...CLOTH });
    } else {
      for (const s of [-1, 1]) {
        c.add(ball(0.085), '#4a2a18', { at: [0.045, 0.06, 0.1 * s * w], scale: [1.35, 0.78, 0.92], paint: 0, rough: 0.6 });
        c.add(cyl(0.07, 0.075, 0.13), o.pants || '#5b3621', { at: [0, 0.13, 0.1 * s * w], ...CLOTH });
      }
      c.add(lathe([[0.215 * w, 0.15], [0.25 * w, 0.2], [0.22 * w, 0.34], [0.182 * w, 0.48], [0.12, 0.575], [0.02, 0.6]], Math.PI * 2, 30), o.coat, { rough: 0.45, cut: 0.003 });
      c.add(ring(0.24 * w, 0.03, 32), o.hem || '#efe5d2', { at: [0, 0.165, 0], ...SNOW });
    }
    c.add(ring((o.robe ? 0.205 : 0.232) * w, 0.021, 32), o.belt || '#2f1a10', { at: [0, o.robe ? 0.34 : 0.285, 0], paint: 0, rough: 0.5 });
    c.add(box(0.03, 0.06, 0.07), '#e6b13a', { at: [(o.robe ? 0.218 : 0.244) * w, o.robe ? 0.34 : 0.285, 0], ...GOLD });
    if (o.cape) c.add(lathe([[0.295, 0.08], [0.266, 0.3], [0.224, 0.47], [0.13, 0.592]], 2.7, 20), o.cape, { rot: [0, Math.PI, 0], rough: 0.75, cut: 0.011, flat: 0.35, groove: 9 });
    if (o.collar) furRing(c, 0.13, 0.565, o.collar);
    o.extra?.(c);
  }, M);
  const head = part(`${k}-head`, (c) => {
    c.add(ball(o.slim ? 0.158 : 0.175, 24, 18), skin, { scale: [1, 1.03, 1.02], rough: 0.48 });
    for (const s of [-1, 1]) c.add(ball(0.045, 12, 8), o.cheek || '#d9705a', { at: [0.133 * w, -0.035, 0.09 * s * w], scale: [0.5, 0.75, 0.9], cut: 0, flat: 0 });
    c.add(ball(o.slim ? 0.028 : 0.05, 14, 10), o.nose || '#e08a63', { at: [o.slim ? 0.165 : 0.185, -0.012, 0] });
    eyes(c, 0.15 * w + 0.004, 0.03, 0.07 * w, 0.045, o.iris);
    o.face?.(c); o.hat?.(c);
  }, M, [0.01, 0.72, 0]);
  // Cada brazo gira en el hombro; hand es el punto donde se sujeta el arma
  const arm = (s) => {
    const a = new THREE.Group(); a.position.set(0.02, 0.5, 0.185 * s * w);
    a.add(part(`${k}-arm`, (c) => {
      c.add(limb(0.056 * w, 0.1), o.sleeve || o.coat, { at: [0.045, -0.055, 0], rot: [0, 0, 0.72], ...CLOTH });
      c.add(limb(0.049 * w, 0.09), o.sleeve || o.coat, { at: [0.14, -0.115, 0], rot: [0, 0, 1.25], ...CLOTH });
      c.add(ring(0.053 * w, 0.014, 16), o.trim || '#e6b13a', { at: [0.185, -0.127, 0], rot: [0, 0, 1.25], rough: 0.5 });
      c.add(ball(0.05 * w, 14, 10), skin, { at: [0.225, -0.135, 0] });
    }, M));
    const hand = new THREE.Group(); hand.position.set(0.225, -0.135, 0); a.add(hand); a.userData.hand = hand;
    return a;
  };
  const armL = arm(1), armR = arm(-1);
  g.add(body, head, armL, armR);
  Object.assign(P, { body, head, armL, armR, handL: armL.userData.hand, handR: armR.userData.hand });
  return g;
}
export const breathe = (P, t, s = 0) => { const b = Math.sin(t * 2.1 + s); P.body.scale.y = 1 + b * 0.012; P.head.position.y = 0.72 + b * 0.008; P.head.rotation.y = Math.sin(t * 0.7 + s) * 0.15; };

export const beard = (c, col, dark, long = 1) => {
  c.add(lathe([[0.01, -0.36 * long], [0.055, -0.3 * long], [0.125, -0.19 * long], [0.165, -0.07], [0.12, 0]], Math.PI * 1.15, 40), col, { at: [0.028, 0, 0], groove: 15, rough: 0.6, flat: 0.62 });
  c.add(ball(0.13, 20, 14), dark, { at: [0.05, -0.12, 0], scale: [0.98, 1.1, 1.05], groove: 13, rough: 0.6 });
  for (const s of [-1, 1]) {
    c.add(taper([V(0.186, -0.05, 0.012 * s), V(0.194, -0.074, 0.07 * s), V(0.156, -0.11, 0.137 * s), V(0.13, -0.075, 0.172 * s)], 0.034, 0.007), col, { rough: 0.55 });
    c.add(limb(0.018, 0.055), dark, { at: [0.158, 0.082, 0.066 * s], rot: [Math.PI / 2 - 0.3 * s, 0, 0.1] });
  }
};
export const helmet = (c, col, trim, mat = IRON) => {
  c.add(new THREE.SphereGeometry(0.198, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2), col, { at: [0, 0.055, 0], scale: [1, 1.08, 1], ...mat });
  for (const r of [0, Math.PI / 2]) c.add(new THREE.TorusGeometry(0.203, 0.017, 6, 24, Math.PI), trim, { at: [0, 0.055, 0], rot: [0, r, 0], scale: [1, 1.08, 1], ...GOLD });
  c.add(ring(0.2, 0.027, 32), trim, { at: [0, 0.068, 0], ...GOLD });
};
export const horns = (c, tip = '#5a4632', base = '#eadfc4') => {
  for (const s of [-1, 1]) c.add(taper([V(0, 0.12, 0.15 * s), V(0, 0.165, 0.26 * s), V(0.012, 0.262, 0.322 * s), V(0.035, 0.392, 0.3 * s)], 0.05, 0.005, 20, 12), base, { paint: 0, rough: 0.34, cut: 0.003, tint: (x, y) => (y > 0.31 ? tip : base) });
};
export const hairBack = (c, col, long = 1) => {
  c.add(ball(0.172, 18, 14), col, { at: [-0.045, 0.02, 0], scale: [0.95, 1.06, 1.12], groove: 17, rough: 0.55 });
  for (const s of [-1, 1]) c.add(taper([V(0.0, 0.05, 0.15 * s), V(0.045, -0.12, 0.185 * s), V(0.02, -0.28 * long, 0.17 * s), V(0.045, -0.42 * long, 0.15 * s)], 0.052, 0.018, 18, 9), col, { groove: 5, rough: 0.55 });
};

// ----------------------------------------------------- lanzador de hachas
const axeInto = (c, col = '#c4ccd6', trim = '#e6b13a', s = 1) => {
  c.add(cyl(0.014 * s, 0.017 * s, 0.5 * s, 9), '#7a4c2a', { at: [0, 0.12 * s, 0], ...RAW });
  const sh = new THREE.Shape(); sh.moveTo(0, -0.045); sh.quadraticCurveTo(0.08, -0.03, 0.13, -0.12); sh.quadraticCurveTo(0.2, 0.01, 0.13, 0.13); sh.quadraticCurveTo(0.08, 0.05, 0, 0.055);
  c.add(new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.009, bevelSegments: 1, curveSegments: 8 }), col, { at: [0.008, 0.3 * s, -0.009], scale: s, ...IRON });
  c.add(ring(0.024 * s, 0.009 * s, 12), trim, { at: [0, 0.24 * s, 0], ...GOLD });
  c.add(ball(0.024 * s, 10, 8), trim, { at: [0, -0.13 * s, 0], ...GOLD });
};
export const makeAxe = (M, col, s) => part(`axe-${col}-${s || 1}`, (c) => axeInto(c, col, '#e6b13a', s || 1), M || figure().userData.mat);

function lanzador(v, flag) {
  const F = FLAG[flag];
  const L = {
    base: { coat: '#a8351e', cape: null, collar: '#6d4a30', beard: ['#d0561c', '#b84614'], axe: '#c4ccd6', trim: F.cross },
    berserker: { coat: '#5a4030', cape: '#4a3222', collar: '#4a3222', beard: ['#a8281a', '#8a1e14'], axe: '#ff8a5a', trim: '#c4281e' },
    jarl: { coat: '#4a2a7a', cape: '#8a1a24', collar: '#efe5d2', beard: ['#e8c878', '#d4ae58'], axe: '#ffcf5a', trim: '#e6b13a' },
    rompecraneos: { coat: '#2a2d36', cape: '#1c1e26', collar: '#5a606c', beard: ['#1f1f26', '#15151b'], axe: '#8d98a5', trim: '#8d98a5' },
  }[v || 'base'];
  const g = human({
    key: `lz-${v}-${v ? '' : flag}`, ...L, sleeve: L.coat,
    face: (c) => {
      beard(c, ...L.beard);
      if (v === 'berserker') for (const s of [-1, 1]) c.add(box(0.012, 0.03, 0.085), '#e0241a', { at: [0.166, -0.012, 0.085 * s], rot: [0.5 * s, 0, 0] });
    },
    hat: (c) => {
      if (v === 'berserker') {
        // Cabeza de oso por capucha
        c.add(ball(0.215, 20, 14), '#5a3c26', { at: [-0.03, 0.09, 0], scale: [1.05, 0.95, 1.05], ...FUR });
        c.add(ball(0.105, 16, 12), '#6d4a30', { at: [0.165, 0.175, 0], scale: [1.2, 0.72, 0.95], ...FUR });
        c.add(ball(0.034, 10, 8), '#140c08', { at: [0.29, 0.195, 0], cut: 0, rough: 0.2 });
        for (const s of [-1, 1]) {
          c.add(ball(0.066, 12, 10), '#5a3c26', { at: [-0.03, 0.27, 0.145 * s], ...FUR }); c.add(ball(0.036, 10, 8), '#b07a5a', { at: [0.005, 0.27, 0.15 * s] });
          c.add(ball(0.018, 8, 6), '#ffb030', { at: [0.17, 0.235, 0.075 * s], glow: 0.3, cut: 0 });
          c.add(new THREE.ConeGeometry(0.014, 0.05, 6), '#f0e6cc', { at: [0.23, 0.108, 0.05 * s], rot: [Math.PI, 0, 0], ...RAW });
        }
      } else if (v === 'jarl') {
        c.add(ball(0.18, 18, 12), '#e8c878', { at: [-0.03, 0.045, 0], groove: 15 });
        c.add(cyl(0.19, 0.18, 0.09, 24), '#e6b13a', { at: [0, 0.135, 0], ...GOLD });
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; c.add(new THREE.ConeGeometry(0.04, 0.17, 6), '#e6b13a', { at: [Math.cos(a) * 0.18, 0.25, Math.sin(a) * 0.18], ...GOLD }); c.add(ball(0.022, 10, 8), i % 2 ? '#d8182a' : '#1a7adf', { at: [Math.cos(a) * 0.2, 0.135, Math.sin(a) * 0.2], rough: 0.08, glow: 0.12, cut: 0 }); }
      } else if (v === 'rompecraneos') {
        // Yelmo de calavera
        c.add(ball(0.2, 20, 14), '#e8dfc8', { at: [-0.01, 0.1, 0], scale: [1.05, 0.95, 1], paint: 0, rough: 0.5 });
        for (const s of [-1, 1]) { c.add(ball(0.046, 12, 8), '#120a08', { at: [0.17, 0.135, 0.072 * s], cut: 0 }); c.add(ball(0.014, 8, 6), '#ff3a1a', { at: [0.207, 0.135, 0.07 * s], glow: 0.9, cut: 0 }); }
        horns(c, '#1a1a1f', '#6a6a72');
      } else { helmet(c, '#7a8592', '#c79a3a'); horns(c); }
    },
  });
  const U = g.userData, P = U.parts, M = U.mat;
  const weapon = v === 'rompecraneos' ? part('maul', (c) => {
    c.add(cyl(0.018, 0.02, 0.62, 9), '#5a3a24', { at: [0, 0.14, 0], ...RAW });
    c.add(new THREE.BoxGeometry(0.3, 0.17, 0.17, 4, 3, 3), '#7d8794', { at: [0.02, 0.42, 0], ...IRON });
    for (const s of [-1, 1]) { c.add(new THREE.BoxGeometry(0.03, 0.19, 0.19), '#e6b13a', { at: [0.02 + s * 0.13, 0.42, 0], ...GOLD }); c.add(new THREE.ConeGeometry(0.035, 0.1, 6), '#c4ccd6', { at: [0.02 + s * 0.2, 0.42, 0], rot: [0, 0, -s * Math.PI / 2], ...IRON }); }
  }, M) : makeAxe(M, L.axe, v === 'jarl' ? 1.3 : 1.05);
  P.handL.add(weapon); // el brazo que ve la cámara
  if (v === 'berserker') P.handR.add(makeAxe(M, L.axe, 1.05));
  else { const s = makeAxe(M, L.axe, 0.85); s.position.set(-0.27, 0.42, 0.06); s.rotation.set(0.5, 0, 0.35); g.add(s); }
  U.anim = (d, dt, t) => {
    breathe(P, t, d.c + d.r);
    const hot = d.attackAnim > 0.12;
    U.sw = damp(U.sw ?? 0, hot ? 1 : 0, hot ? 34 : 9, dt);
    P.armL.rotation.z = lerp(1.15 + Math.sin(t * 2) * 0.05, -0.75, U.sw); P.armR.rotation.z = v === 'berserker' ? lerp(1.0, -0.6, 1 - U.sw) * 0.9 : 0.15;
    P.handL.rotation.z = lerp(-0.35, -1.3, U.sw); P.handR.rotation.z = v === 'berserker' ? -0.4 : 0; P.body.rotation.z = -U.sw * 0.13; weapon.visible = v === 'rompecraneos' || d.attackAnim < 0.22;
  };
  return g;
}

// ----------------------------------------------------------------- völva
function volva(v) {
  const L = {
    base: { coat: '#4a2f8a', trim: '#8a6ad0', hood: '#3a2470', gem: '#7ad0ff', hair: '#e8dcc0', iris: '#1a5a9a' },
    ventisca: { coat: '#c8e0f4', trim: '#5aa8e8', hood: '#e4f0fa', gem: '#aee8ff', hair: '#ffffff', iris: '#1a7ad0' },
    runas: { coat: '#1c1428', trim: '#5a1f86', hood: '#140e1e', gem: '#c04aff', hair: '#6a6a78', iris: '#3aff5a' },
    tormenta: { coat: '#26364f', trim: '#d8a42a', hood: '#1a2740', gem: '#ffd840', hair: '#dfe6ef', iris: '#c48a10' },
  }[v || 'base'];
  const g = human({
    key: `vo-${v}`, robe: true, slim: true, ...L, nose: '#e6a27c', belt: '#c79a3a', cape: L.hood,
    face: (c) => {
      c.add(lathe([[0.206, -0.14], [0.216, -0.02], [0.2, 0.12], [0.12, 0.24], [0.01, 0.29]], Math.PI * 1.42, 26), L.hood, { at: [-0.03, 0, 0], rot: [0, Math.PI, 0.08], ...CLOTH });
      for (const s of [-1, 1]) c.add(taper([V(0.09, 0.15, 0.05 * s), V(0.125, 0.03, 0.135 * s), V(0.12, -0.16, 0.13 * s), V(0.14, -0.34, 0.1 * s)], 0.034, 0.014, 18, 8), L.hair, { groove: 5, rough: 0.55 });
      for (const s of [-1, 1]) c.add(ring(0.03, 0.008, 12), '#e6b13a', { at: [0.128, -0.24, 0.12 * s], ...GOLD });
      c.add(ball(0.02, 10, 8), '#b8453a', { at: [0.158, -0.072, 0], scale: [0.6, 0.45, 1.4], cut: 0 });
      for (const s of [-1, 1]) c.add(box(0.01, 0.045, 0.012), v === 'runas' ? '#c04aff' : '#2a4a8a', { at: [0.146, -0.045, 0.072 * s], glow: v === 'runas' ? 0.5 : 0, cut: 0 });
    },
    hat: (c) => {
      if (v === 'ventisca') for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; c.add(new THREE.CylinderGeometry(0.004, 0.028, 0.17 + (i % 2) * 0.09, 5), '#bfeaff', { at: [-0.02 + Math.cos(a) * 0.17, 0.24, Math.sin(a) * 0.17], rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], ...ICE }); }
      if (v === 'runas') { horns(c, '#1a1a1f', '#cfc4aa'); c.add(ball(0.09, 14, 10), '#e4dac2', { at: [0.07, 0.24, 0], scale: [0.9, 0.95, 0.9], paint: 0, rough: 0.5 }); for (const s of [-1, 1]) c.add(ball(0.02, 8, 6), '#c04aff', { at: [0.142, 0.25, 0.033 * s], glow: 0.8, cut: 0 }); }
      if (v === 'tormenta') for (const s of [-1, 1]) c.add(taper([V(0, 0.18, 0.13 * s), V(0.02, 0.3, 0.19 * s), V(-0.01, 0.35, 0.13 * s), V(0.02, 0.48, 0.2 * s)], 0.018, 0.003, 10, 6), '#ffd840', { glow: 0.5, flat: 1, cut: 0 });
      if (!v) c.add(ring(0.17, 0.012, 24), '#e6b13a', { at: [-0.01, 0.12, 0], rot: [0, 0, -0.1], ...GOLD });
    },
    extra: (c) => { for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; c.add(ball(0.02, 8, 6), ['#e6b13a', '#d8321e', '#4ab8d8'][i % 3], { at: [Math.cos(a) * 0.155, 0.5 - Math.cos(a) * 0.05, Math.sin(a) * 0.15], rough: 0.2, cut: 0 }); } },
  });
  const U = g.userData, P = U.parts, M = U.mat;
  const staff = part(`staff-${v}`, (c) => {
    c.add(taper([V(0, -0.36, 0), V(0.012, 0.1, 0.008), V(-0.008, 0.45, -0.006), V(0, 0.58, 0)], 0.018, 0.022, 18, 8), '#6b4024', { ...RAW, cut: 0.005 });
    for (let i = 0; i < 4; i++) { const a = i * 1.571; c.add(taper([V(0, 0.55, 0), V(Math.cos(a) * 0.075, 0.64, Math.sin(a) * 0.075), V(Math.cos(a) * 0.055, 0.77, Math.sin(a) * 0.055)], 0.015, 0.004, 10, 6), v === 'tormenta' ? '#c9822a' : '#6b4024', v === 'tormenta' ? GOLD : RAW); }
    c.add(new THREE.OctahedronGeometry(0.062, 0), L.gem, { at: [0, 0.68, 0], scale: [1, 1.45, 1], glow: 0.55, flat: 1, cut: 0 });
    for (const y of [0.2, 0.5]) c.add(ring(0.024, 0.008, 12), '#e6b13a', { at: [0, y, 0], ...GOLD });
  }, M);
  const aura = halo(L.gem, 0.6, 0.9); aura.position.y = 0.68;
  const st = new THREE.Group(); st.add(staff, aura); P.handR.add(st);
  U.anim = (d, dt, t) => {
    breathe(P, t, d.c);
    U.sw = damp(U.sw ?? 0, d.attackAnim > 0.1 ? 1 : 0, d.attackAnim > 0.1 ? 26 : 7, dt);
    P.armR.rotation.z = 0.35 + U.sw * 0.35; st.rotation.z = -0.35 - U.sw * 0.95; P.armL.rotation.z = 0.35 + Math.sin(t * 1.4) * 0.12 + U.sw * 0.7;
    aura.scale.setScalar(0.55 + Math.sin(t * 4) * 0.06 + U.sw * 0.8);
  };
  return g;
}

// ---------------------------------------------------------------- valkiria
function valkiria(v) {
  const L = {
    base: { coat: '#2f6aa8', trim: '#e6e0d0', hair: '#e8b84a', wing: '#f4f2ec', wing2: '#c9d4e2', plate: '#b8c4d2', helm: '#e6b13a' },
    dorada: { coat: '#a81c22', trim: '#ffd77a', hair: '#d8541c', wing: '#ffe49a', wing2: '#f0b440', plate: '#f0c04a', helm: '#fff0b0' },
    guardiana: { coat: '#1f6a48', trim: '#d8f0dc', hair: '#6a4326', wing: '#d8f4e2', wing2: '#7cc49a', plate: '#8fd0ac', helm: '#e4f8ea' },
  }[v || 'base'];
  const g = human({
    key: `vk-${v}`, robe: true, slim: true, ...L, sleeve: SKIN, nose: '#eaa57e', iris: v === 'guardiana' ? '#1f7a48' : '#1a5a9a', belt: '#7a4c2a',
    face: (c) => {
      hairBack(c, L.hair, 1.15);
      c.add(ball(0.02, 10, 8), '#c43a34', { at: [0.158, -0.07, 0], scale: [0.6, 0.5, 1.5], cut: 0 });
    },
    hat: (c) => {
      c.add(new THREE.SphereGeometry(0.18, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2.1), L.helm, { at: [-0.005, 0.06, 0], scale: [1, 1.05, 1.02], ...GOLD });
      c.add(ring(0.18, 0.02, 28), L.plate, { at: [0, 0.075, 0], ...IRON });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.add(box(0.05, 0.2 - i * 0.03, 0.014), i % 2 ? L.wing2 : L.wing, { at: [-0.03 - i * 0.04, 0.2 - i * 0.022, (0.185 + i * 0.006) * s], rot: [0.16 * s, 0, 0.35 + i * 0.2], rough: 0.5 });
    },
    extra: (c) => {
      c.add(lathe([[0.176, 0.33], [0.182, 0.42], [0.158, 0.52], [0.1, 0.585]], Math.PI * 2, 26), L.plate, { ...IRON, rough: 0.28 });
      c.add(ball(0.03, 12, 8), '#e6b13a', { at: [0.172, 0.46, 0], ...GOLD });
      for (const s of [-1, 1]) c.add(ball(0.075, 14, 10), L.plate, { at: [0.01, 0.525, 0.16 * s], scale: [1, 0.75, 1], ...IRON });
    },
  });
  const U = g.userData, P = U.parts, M = U.mat;
  P.wings = [-1, 1].map((s) => {
    const w = part(`vk-wing-${v}-${s}`, (c) => {
      c.add(taper([V(0, 0, 0), V(-0.05, 0.16, 0.13 * s), V(-0.1, 0.24, 0.3 * s), V(-0.14, 0.18, 0.46 * s)], 0.035, 0.014, 14, 8), L.wing2, { rough: 0.5 });
      for (let i = 0; i < 9; i++) { const k = i / 8, z = (0.05 + k * 0.42) * s, y = 0.1 + Math.sin(k * 2.4) * 0.12, len = 0.24 + Math.sin(k * 2.7) * 0.2; for (const r of [0, 1]) c.add(new THREE.CapsuleGeometry(0.034 - r * 0.006, len * (1 - r * 0.42), 3, 7), (i + r) % 2 ? L.wing2 : L.wing, { at: [-0.06 - k * 0.07 + r * 0.02, y - len * (0.45 - r * 0.2), z], rot: [(0.16 + k * 0.42) * -s, 0, -0.14], scale: [0.42, 1, 1.15], rough: 0.5 }); }
    }, M, [-0.13, 0.5, 0.05 * s]);
    g.add(w); return w;
  });
  const spear = part(`spear-${v}`, (c) => spearInto(c, v === 'dorada' ? '#fff0b0' : '#ffe08a'), M);
  P.handR.add(spear);
  const tip = halo('#ffd060', 0.45, 0.8); tip.position.x = 0.62; spear.add(tip);
  if (v === 'dorada') { const h = part('halo-ring', (c) => c.add(new THREE.TorusGeometry(0.16, 0.013, 8, 34).rotateX(Math.PI / 2), '#ffd860', { glow: 0.9, cut: 0, flat: 0 }), M, [-0.02, 1.13, 0]); g.add(h); }
  if (v === 'guardiana') P.handL.add(part('vk-shield', (c) => { shieldInto(c, 'se', [0, 0, 0], [0, 0, 0], 0.21, 'hielo'); }, M, [0.05, 0.03, 0.02]));
  U.hover = 0.1;
  U.anim = (d, dt, t) => {
    breathe(P, t, d.c); U.lift = 0.09 + Math.sin(t * 2.4 + d.c) * 0.035;
    P.wings.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * (-0.12 + Math.sin(t * 5 + d.c) * 0.22); w.rotation.y = (i ? 1 : -1) * 0.2; });
    U.sw = damp(U.sw ?? 0, d.attackAnim > 0.1 ? 1 : 0, d.attackAnim > 0.1 ? 30 : 7, dt);
    P.armR.rotation.z = lerp(0.95, 0.1, U.sw); spear.rotation.z = -lerp(0.95, 0.1, U.sw) + 0.12; spear.position.x = U.sw * 0.2; P.armL.rotation.z = 0.35;
  };
  return g;
}
function spearInto(c, col) {
  c.add(cyl(0.013, 0.013, 0.98, 8), '#e6c98a', { at: [0.05, 0, 0], rot: [0, 0, Math.PI / 2], ...RAW });
  c.add(new THREE.OctahedronGeometry(0.055, 0), col, { at: [0.62, 0, 0], scale: [2.3, 0.9, 0.45], glow: 0.55, flat: 1, cut: 0 });
  c.add(ring(0.02, 0.01, 12), '#e6b13a', { at: [0.5, 0, 0], rot: [0, 0, Math.PI / 2], ...GOLD });
}
export const makeSpear = () => { const g = figure(); g.add(part('spear-shot', (c) => spearInto(c, '#ffe08a'), g.userData.mat)); const h = halo('#ffc84a', 0.8, 1.1); h.position.x = 0.6; g.add(h); return g; };

// ------------------------------------------------------------------ skald
function skald(v) {
  const L = {
    base: { coat: '#9a2f62', trim: '#e6b13a', cap: '#5a1f40', beard: ['#7a4a2a', '#663c20'], feather: '#f4efe2' },
    guerra: { coat: '#8a2a18', trim: '#2a1a12', cap: '#2a1f1c', beard: ['#c4541c', '#a84414'], feather: '#ff4a1c' },
    nana: { coat: '#26367a', trim: '#c4d0f0', cap: '#1a2550', beard: ['#dfe4f0', '#c4cce0'], feather: '#a8c0ff' },
  }[v || 'base'];
  const g = human({
    key: `sk-${v}`, ...L, hem: L.trim, cape: L.cap, collar: null,
    face: (c) => beard(c, ...L.beard, 0.75),
    hat: (c) => {
      c.add(lathe([[0.225, 0.0], [0.235, 0.05], [0.2, 0.13], [0.09, 0.19], [0.01, 0.2]], Math.PI * 2, 26), L.cap, { at: [-0.02, 0.06, 0.02], rot: [0.2, 0, 0.1], ...CLOTH });
      c.add(ring(0.226, 0.022, 28), L.trim, { at: [-0.01, 0.085, 0.01], rot: [0.2, 0, 0.1], ...CLOTH });
      c.add(taper([V(-0.02, 0.14, 0.2), V(-0.14, 0.32, 0.27), V(-0.32, 0.4, 0.25)], 0, (k) => 0.012 + 0.03 * Math.sin(k * 3), 16, 8), L.feather, { scale: [1, 1, 0.97], rough: 0.6 });
    },
  });
  const U = g.userData, P = U.parts, M = U.mat;
  if (v === 'guerra') {
    g.add(part('drum', (c) => {
      c.add(cyl(0.2, 0.17, 0.2, 24), '#a8321e', { at: [0.28, 0.36, 0], rot: [0, 0, -0.25], groove: 12 });
      c.add(cyl(0.196, 0.196, 0.014, 24), '#f0e4c8', { at: [0.306, 0.463, 0], rot: [0, 0, -0.25], paint: 0, rough: 0.7 });
      for (const [x, y, r] of [[0.305, 0.455, 0.2], [0.256, 0.264, 0.172]]) c.add(ring(r, 0.015, 28), '#e6b13a', { at: [x, y, 0], rot: [0, 0, -0.25], ...GOLD });
    }, M));
    for (const h of [P.handL, P.handR]) h.add(part('stick', (c) => { c.add(cyl(0.011, 0.013, 0.25, 8), '#d6b98a', { at: [0.09, 0.03, 0], rot: [0, 0, -1.25], ...RAW }); c.add(ball(0.034, 10, 8), '#f4ead6', { at: [0.21, 0.075, 0], ...SNOW }); }, M));
  } else {
    const lyre = part(`lyre-${v}`, (c) => {
      const col = v === 'nana' ? '#dfe6f4' : '#e0a83a';
      for (const s of [-1, 1]) c.add(taper([V(0, -0.13, 0.03 * s), V(0, -0.02, 0.14 * s), V(0, 0.12, 0.1 * s), V(0, 0.23, 0.135 * s)], 0.02, 0.013, 16, 8), col, GOLD);
      c.add(cyl(0.012, 0.012, 0.27, 8), col, { at: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0], ...GOLD });
      c.add(ball(0.09, 16, 10), '#7a4c2a', { at: [0, -0.12, 0], scale: [0.5, 0.62, 1.15], ...RAW });
      for (let i = -2; i < 3; i++) c.add(cyl(0.003, 0.003, 0.3, 4), '#fff6dc', { at: [0.012, 0.05, i * 0.026], glow: 0.08, cut: 0 });
    }, M, [0.27, 0.42, 0.07]);
    lyre.rotation.y = -0.35; g.add(lyre);
  }
  if (v === 'nana') { const m = part('moonlet', (c) => c.add(new THREE.TorusGeometry(0.085, 0.032, 10, 22, 4), '#fff0b0', { glow: 0.6, cut: 0, flat: 0.2 }), M, [0, 1.2, 0]); m.rotation.z = 0.6; const mh = halo('#cfe0ff', 0.7, 0.5); mh.position.y = 1.2; g.add(m, mh); P.moon = m; }
  U.anim = (d, dt, t) => {
    breathe(P, t, d.c);
    P.head.rotation.x = Math.sin(t * 3.4) * 0.1;
    if (v === 'guerra') { P.armL.rotation.z = 0.5 + Math.max(0, Math.sin(t * 9)) * 0.6; P.armR.rotation.z = 0.5 + Math.max(0, -Math.sin(t * 9)) * 0.6; } else { P.armR.rotation.set(0, -0.75, 0.42 + Math.sin(t * 6) * 0.1); P.armL.rotation.set(0, 0.35, 0.3 + Math.sin(t * 4.5) * 0.06); }
    if (P.moon) P.moon.position.y = 1.2 + Math.sin(t * 1.5) * 0.03;
    U.note = (U.note || 0) - dt;
    if (U.note <= 0 && U.emit) { U.note = v === 'guerra' ? 0.24 : 0.42; U.emit('note'); }
  };
  return g;
}

// ================================================================= BARRIL
function barril() {
  const g = figure(), M = g.userData.mat, P = g.userData.parts;
  const body = new THREE.Group(); g.add(body); P.body = body;
  body.add(part('barrel', (c) => {
    const col = ['#8a5a30', '#7a4c26', '#9a683a'], pro = [[0.2, 0.02], [0.27, 0.2], [0.29, 0.36], [0.27, 0.52], [0.2, 0.7]];
    for (let i = 0; i < 14; i++) c.add(lathe(pro, (Math.PI * 2) / 14 - 0.025, 5), col[i % 3], { rot: [0, (i / 14) * Math.PI * 2, 0], ...RAW, cut: 0.004, flat: 0.6 });
    c.add(lathe(pro.map(([r, y]) => [r - 0.012, y]), Math.PI * 2, 24), '#2a160c', { ...RAW, cut: 0 });
    c.add(cyl(0.2, 0.2, 0.02, 24), '#a8743f', { at: [0, 0.685, 0], ...RAW });
    for (const [r, y] of [[0.24, 0.1], [0.287, 0.25], [0.287, 0.47], [0.24, 0.62]]) c.add(ring(r, 0.018, 34), '#6d7885', { at: [0, y, 0], scale: [1, 1.7, 1], ...IRON });
    // Cara enfadada tallada
    eyes(c, 0.272, 0.41, 0.085, 0.052, '#c4280e');
    for (const s of [-1, 1]) c.add(limb(0.02, 0.1), '#2a160c', { at: [0.305, 0.485, 0.085 * s], rot: [Math.PI / 2 + 0.45 * s, 0, 0] });
    c.add(box(0.03, 0.075, 0.2), '#1a0c06', { at: [0.285, 0.29, 0], cut: 0 });
    for (let i = 0; i < 6; i++) c.add(new THREE.ConeGeometry(0.017, 0.045, 5), '#f4ead0', { at: [0.306, i % 2 ? 0.27 : 0.312, -0.075 + i * 0.03], rot: [i % 2 ? 0 : Math.PI, 0, 0], ...RAW });
    c.add(taper([V(0, 0.68, 0), V(0.03, 0.78, 0.02), V(-0.02, 0.86, 0.03), V(0.03, 0.94, 0.01)], 0.017, 0.012, 14, 7), '#d8c49a', { ...RAW, groove: 8 });
  }, M));
  const f = flame(0.3, 0.4), h = halo('#ff9a30', 0.8, 1.2); f.position.set(0.03, 0.9, 0.01); h.position.set(0.03, 0.98, 0.01); body.add(f, h);
  g.userData.anim = (d, dt, t) => { const k = 1 - Math.max(0, d.fuse); body.scale.setScalar(1 + k * 0.22 + Math.sin(t * 40) * 0.02 * k); body.rotation.z = Math.sin(t * 34) * 0.05 * (0.3 + k); f.position.y = 0.9 - k * 0.18; g.userData.u.uFlash.value = Math.max(g.userData.u.uFlash.value, k * (0.5 + 0.5 * Math.sin(t * 26))); if (g.userData.emit) g.userData.emit('fuse'); };
  return g;
}

// ============================================================ CUADRÚPEDOS
/** Reno, Sleipnir y (en enemies3d) el lobo comparten patas y andares. */
export function legSet(key, spots, M, build) {
  return spots.map(([x, z, ph], i) => { const l = new THREE.Group(); l.position.set(x, 0, z); l.userData.ph = ph; l.userData.y = 0.42; l.position.y = l.userData.y; l.add(part(key + (x < 0 ? 'b' : 'f'), build(x < 0), M)); return l; });
}
export const gallop = (legs, t, amp, sp = 1) => legs.forEach((l) => { l.rotation.z = Math.sin(t * 11 * sp + l.userData.ph) * amp; });

function reno(v) {
  const L = {
    base: { fur: '#8a5a34', dark: '#5f3b20', belly: '#d8bf98', antler: '#d9c49a', saddle: '#b8281e' },
    odin: { fur: '#ece6da', dark: '#c4b89f', belly: '#ffffff', antler: '#f0bf4a', saddle: '#1f5a9e' },
    sleipnir: { fur: '#6f86ad', dark: '#465a80', belly: '#b4c4dd', antler: null, saddle: '#d8a42a' },
    brasas: { fur: '#2a2122', dark: '#161112', belly: '#4a2a22', antler: '#ff6a1c', saddle: '#e06a1a' },
  }[v || 'base'];
  const g = figure(), M = g.userData.mat, P = g.userData.parts, U = g.userData, kk = `rn-${v}`;
  const body = part(`${kk}-body`, (c) => {
    c.add(ball(0.2, 24, 18), L.fur, { at: [-0.02, 0.5, 0], scale: [1.55, 0.95, 0.92], paint: 0, rough: 0.8, cut: 0.01, flat: 0.6 });
    c.add(ball(0.165, 20, 14), L.fur, { at: [0.2, 0.55, 0], scale: [1, 1.1, 0.95], paint: 0, rough: 0.8, cut: 0.01, flat: 0.6 });
    c.add(ball(0.17, 18, 12), L.belly, { at: [0, 0.43, 0], scale: [1.45, 0.8, 0.88], paint: 0, rough: 0.85 });
    // Manta, silla y escudo
    c.add(new THREE.SphereGeometry(0.215, 22, 10, 0, Math.PI * 2, 0, 1.25), L.saddle, { at: [-0.04, 0.512, 0], scale: [0.95, 0.98, 0.97], rough: 0.6 });
    c.add(new THREE.TorusGeometry(0.186, 0.016, 6, 28), '#e6b13a', { at: [-0.04, 0.565, 0], rot: [Math.PI / 2, 0, 0], ...GOLD });
    for (const s of [-1, 1]) { c.add(cyl(0.085, 0.085, 0.02, 20), '#e6b13a', { at: [-0.04, 0.55, 0.2 * s], rot: [Math.PI / 2 - 0.25 * s, 0, 0], ...GOLD }); c.add(ball(0.03, 10, 8), '#b8c4d2', { at: [-0.04, 0.552, 0.213 * s], ...IRON }); }
    c.add(ball(0.055, 12, 8), L.belly, { at: [-0.33, 0.57, 0], scale: [1, 1.3, 0.8], ...FUR });
    c.add(taper([V(0.22, 0.58, 0), V(0.34, 0.7, 0), V(0.37, 0.85, 0)], 0.125, 0.085, 12, 12), L.fur, { paint: 0, rough: 0.8, cut: 0.01, flat: 0.6 });
    for (let i = 0; i < 9; i++) c.add(new THREE.ConeGeometry(0.045, 0.15, 6), i % 2 ? L.belly : L.dark, { at: [0.33 + (i % 3) * 0.02, 0.52 + (i / 9) * 0.16, (((i * 5) % 9) / 8 - 0.5) * 0.17], rot: [0, 0, 2.7], ...FUR });
  }, M);
  const head = new THREE.Group(); head.position.set(0.37, 0.86, 0);
  head.add(part(`${kk}-head`, (c) => {
    c.add(ball(0.1, 18, 14), L.fur, { at: [0.02, 0.02, 0], scale: [1.15, 1, 0.92], paint: 0, rough: 0.8 });
    c.add(taper([V(0.05, 0.005, 0), V(0.16, -0.045, 0), V(0.23, -0.075, 0)], 0.082, 0.056, 10, 12), L.belly, { paint: 0, rough: 0.8 });
    c.add(ball(0.042, 12, 10), v === 'brasas' ? '#ff5a1a' : v === 'odin' ? '#ffd060' : '#d8241a', { at: [0.262, -0.065, 0], rough: 0.12, glow: v ? 0.35 : 0.08, cut: 0 });
    eyes(c, 0.085, 0.045, 0.072, 0.026, '#120a06', v === 'brasas' ? { white: '#ffb040', glow: 0.4 } : {});
    for (const s of [-1, 1]) c.add(taper([V(-0.02, 0.07, 0.07 * s), V(-0.05, 0.1, 0.14 * s), V(-0.07, 0.09, 0.19 * s)], 0.03, 0.006, 8, 7), L.dark, { paint: 0, rough: 0.85 });
    if (L.antler) for (const s of [-1, 1]) {
      const O = v === 'brasas' ? { glow: 0.3, paint: 0, rough: 0.6 } : v === 'odin' ? GOLD : { ...RAW, rough: 0.45 };
      c.add(taper([V(0, 0.09, 0.04 * s), V(-0.07, 0.24, 0.15 * s), V(-0.03, 0.4, 0.23 * s), V(0.06, 0.52, 0.2 * s)], 0.024, 0.008, 18, 8), L.antler, O);
      for (const [a, b] of [[[-0.05, 0.2, 0.12], [0.09, 0.3, 0.13]], [[-0.05, 0.31, 0.195], [-0.17, 0.42, 0.22]], [[-0.03, 0.4, 0.23], [-0.09, 0.53, 0.27]]]) c.add(taper([V(a[0], a[1], a[2] * s), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.02, ((a[2] + b[2]) / 2) * s), V(b[0], b[1], b[2] * s)], 0.016, 0.004, 8, 6), L.antler, O);
    } else for (let i = 0; i < 12; i++) c.add(new THREE.ConeGeometry(0.036, 0.19, 6), i % 2 ? '#e4ecf8' : '#b4c8ea', { at: [0.02 - i * 0.024, 0.12 - i * i * 0.0035, ((i % 3) - 1) * 0.022], rot: [((i % 3) - 1) * 0.3, 0, 0.7 + i * 0.05], ...FUR });
  }, M));
  const spots = v === 'sleipnir' ? [[0.24, 0.1, 0], [0.24, -0.1, 3.1], [0.13, 0.12, 1.2], [0.13, -0.12, 4.3], [-0.13, 0.12, 2], [-0.13, -0.12, 5.1], [-0.25, 0.1, 3.1], [-0.25, -0.1, 0]] : [[0.21, 0.1, 0], [0.21, -0.1, 1.2], [-0.21, 0.1, 3.1], [-0.21, -0.1, 4.3]];
  const legs = legSet(`${kk}-leg`, spots, M, () => (c) => {
    c.add(limb(0.045, 0.1), L.fur, { at: [0, -0.07, 0], paint: 0, rough: 0.8 }); c.add(limb(0.03, 0.15), L.dark, { at: [0, -0.23, 0], paint: 0, rough: 0.8 });
    c.add(cyl(0.036, 0.045, 0.065, 9), v === 'brasas' ? '#ff7a2a' : '#1a100a', { at: [0.005, -0.375, 0], paint: 0, rough: 0.3, glow: v === 'brasas' ? 0.4 : 0 });
  });
  g.add(body, head, ...legs); Object.assign(P, { body, head, legs });
  const fl = v === 'brasas' ? [[-0.2, 0.62], [-0.02, 0.68], [0.24, 0.8]].map(([x, y]) => { const f = flame(0.3, 0.42); f.position.set(x, y, 0); g.add(f); return f; }) : [];
  U.anim = (d, dt, t) => {
    const run = U.run = damp(U.run ?? 0, d.charging ? 1 : 0, 12, dt);
    gallop(legs, t, 0.05 + run * 0.95, 1.7); body.position.y = Math.abs(Math.sin(t * 19)) * 0.07 * run; head.position.y = 0.86 + body.position.y + Math.sin(t * 1.8) * 0.01;
    head.rotation.z = -run * 0.55 + Math.sin(t * 1.3 + d.c) * 0.05; head.rotation.y = Math.sin(t * 0.8 + d.c) * 0.25 * (1 - run); U.run2 = run; fl.forEach((f, i) => { f.scale.y = 0.42 + Math.sin(t * 9 + i * 2) * 0.06; });
    if (run > 0.5 && U.emit) U.emit(v === 'brasas' ? 'embers' : 'kick');
  };
  return g;
}

// ================================================================= PIEDRA
function piedra(v) {
  const L = { base: ['#6d7680', '#ffb83a'], odin: ['#3c5178', '#ffd060'], thor: ['#343a46', '#4ad0ff'], freyja: ['#b06a8c', '#fff0a0'] }[v || 'base'];
  const g = figure(), M = g.userData.mat, U = g.userData, P = U.parts;
  g.add(part(`stone-${v}`, (c) => {
    const s = new THREE.CylinderGeometry(0.2, 0.27, 0.92, 14, 9).toNonIndexed(); s.dispose();
    const b = new THREE.CylinderGeometry(0.2, 0.27, 0.92, 16, 10), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.max(0, (y - 0.2) / 0.26); p.setX(i, p.getX(i) * 0.62); p.setZ(i, p.getZ(i) * (1.12 - k * k * 0.5)); if (k > 0) p.setY(i, y + (1 - (p.getZ(i) / 0.22) ** 2) * 0.05); }
    b.computeVertexNormals();
    c.add(b, L[0], { at: [0, 0.46, 0], rot: [0.03, 0, 0.05], paint: 0, rough: 0.92, cut: 0.016, flat: 0.85 });
    runes(c, [0, 1, 2], 0.158, 0.66, 0.1, 0.068, L[1]); runes(c, [3, 4], 0.158, 0.66, -0.1, 0.068, L[1]);
    // Serpiente tallada que rodea las runas
    const sn = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 5.4 - 1.1; sn.push(V(0.158 - Math.max(0, Math.sin(a)) * 0.035, 0.45 + Math.sin(a) * 0.36, Math.cos(a) * 0.2)); }
    c.add(taper(sn, 0.017, 0.011, 44, 7), v === 'odin' ? '#e6b13a' : '#4a525c', v === 'odin' ? GOLD : { paint: 0, rough: 0.8 });
    for (let i = 0; i < 7; i++) c.add(ball(0.075, 10, 8), i % 2 ? '#4f7430' : '#3c5a26', { at: [Math.cos(i * 0.9) * 0.2, 0.03, Math.sin(i * 0.9) * 0.28], scale: [1, 0.55, 1], ...FUR });
    if (v !== 'freyja') c.add(ball(0.15, 14, 8), '#e8f0f8', { at: [-0.01, 0.93, 0], scale: [0.85, 0.35, 1.15], ...SNOW });
    if (v === 'odin') eyes(c, 0.16, 0.83, 0, 0.055, '#1a7ae0', { glow: 0.12 });
    if (v === 'freyja') for (let i = 0; i < 16; i++) { const a = i * 0.72, y = i < 9 ? 0.95 - Math.abs(i - 4) * 0.025 : 0.08, x = i < 9 ? 0.03 : Math.cos(a) * 0.24, z = i < 9 ? (i - 4) * 0.058 : Math.sin(a) * 0.3; for (let k = 0; k < 5; k++) c.add(ball(0.024, 7, 5), i % 3 ? '#ff8ac0' : '#ffffff', { at: [x + Math.cos(k * 1.257) * 0.028, y + 0.012, z + Math.sin(k * 1.257) * 0.028], scale: [1, 0.5, 1], cut: 0 }); c.add(ball(0.017, 7, 5), '#ffd040', { at: [x, y + 0.022, z], glow: 0.12, cut: 0 }); }
  }, M));
  const h = halo(L[1], 1.3, 0.22); h.position.set(0.12, 0.5, 0); g.add(h);
  if (v === 'thor') {
    const m = part('mjolnir', (c) => {
      c.add(cyl(0.025, 0.025, 0.24, 10), '#5a3a24', { at: [0, -0.1, 0], ...RAW });
      c.add(new THREE.BoxGeometry(0.17, 0.16, 0.38, 3, 3, 5), '#9aa8b8', { at: [0, 0.07, 0], ...IRON });
      for (const s of [-1, 1]) c.add(new THREE.BoxGeometry(0.185, 0.175, 0.035), '#e6b13a', { at: [0, 0.07, 0.15 * s], ...GOLD });
      runes(c, [1], 0.09, 0.07, 0, 0.05, '#4ad0ff');
    }, M, [0, 1.2, 0]);
    g.add(m); P.hammer = m;
  }
  U.anim = (d, dt, t) => { h.material.uniforms.uP.value = 0.18 + Math.sin(t * 2.2 + d.c) * 0.08 + (d.attackAnim > 0 ? 0.6 : 0); if (P.hammer) { P.hammer.position.y = 1.2 + Math.sin(t * 1.7) * 0.05; P.hammer.rotation.y = t * 0.6; } };
  return g;
}

// ================================================================ DRAKKAR
function drakkar(v) {
  const L = { base: ['#7a4c2a', '#a87440', null], guerra: ['#4a3468', '#8a6ab8', '#e6b13a'], dragon: ['#8a2018', '#c4402a', '#ff9a30'] }[v || 'base'];
  const g = figure(), M = g.userData.mat, U = g.userData;
  g.add(part(`ship-${v}`, (c) => {
    // Casco: media almendra con tracas
    const n = 26, m = 9, pos = [], idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const u = (i / n) * 2 - 1, a = (j / m - 0.5) * Math.PI, w = 0.36 * Math.sqrt(Math.max(0, 1 - u * u * 0.97)), lap = 1 + ((j * 2) % 3) * 0.03;
      pos.push(u * 0.62, 0.02 - Math.cos(a) * 0.17 * (1 - u * u * 0.55) + Math.abs(u) ** 3 * 0.16 + 0.1, Math.sin(a) * w * lap);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
    const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
    c.add(hull, L[0], { ...RAW, cut: 0.006, flat: 0.9, tint: (x, y, z) => (Math.floor((y + z * 0.3) * 24) % 2 ? L[0] : L[1]) });
    for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, w = 0.33 * Math.sqrt(Math.max(0, 1 - u * u * 0.97)); c.add(new THREE.BoxGeometry(0.125, 0.02, Math.max(0.06, w * 2)), i % 2 ? '#8a5e38' : '#9c6c42', { at: [u * 0.56, 0.1 + Math.abs(u) ** 3 * 0.12, 0], ...RAW }); }
    // Borda, escudos, proa de dragón y popa enroscada
    for (const s of [-1, 1]) {
      const rail = []; for (let i = 0; i <= 10; i++) { const u = (i / 10) * 2 - 1; rail.push(V(u * 0.62, 0.125 + Math.abs(u) ** 3 * 0.16, s * 0.365 * Math.sqrt(Math.max(0, 1 - u * u * 0.97)))); }
      c.add(taper(rail, 0.02, 0.02, 30, 7), L[2] || L[1], L[2] ? GOLD : RAW);
      for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.33, z = s * 0.37 * Math.sqrt(1 - u * u * 0.97), col = v === 'guerra' ? '#e6b13a' : v === 'dragon' ? ['#1a1012', '#ff8a2a'][i % 2] : ['#0a5f9e', '#b80f2e', '#f7c81c', '#f4f1ea', '#0a5f9e'][i]; c.add(cyl(0.088, 0.088, 0.02, 20), col, { at: [u * 0.62, 0.1, z + s * 0.012], rot: [Math.PI / 2, 0, 0], rough: 0.4 }); c.add(new THREE.TorusGeometry(0.088, 0.01, 6, 20), '#8d98a5', { at: [u * 0.62, 0.1, z + s * 0.02], ...IRON }); c.add(ball(0.023, 8, 6), '#c4ccd6', { at: [u * 0.62, 0.1, z + s * 0.027], ...IRON }); }
    }
    c.add(taper([V(0.56, 0.1, 0), V(0.72, 0.28, 0), V(0.68, 0.5, 0), V(0.76, 0.64, 0), V(0.86, 0.62, 0)], 0, (k) => 0.062 - k * 0.018, 26, 10), L[0], { ...RAW, rough: 0.5 });
    c.add(ball(0.075, 14, 10), L[1], { at: [0.83, 0.645, 0], scale: [1.35, 0.85, 0.9], ...RAW }); c.add(taper([V(0.87, 0.63, 0), V(0.96, 0.61, 0), V(1.0, 0.585, 0)], 0.05, 0.022, 8, 9), L[1], RAW);
    for (const s of [-1, 1]) { c.add(ball(0.02, 8, 6), '#ffb030', { at: [0.87, 0.685, 0.05 * s], glow: 0.7, cut: 0 }); c.add(taper([V(0.8, 0.69, 0.035 * s), V(0.72, 0.78, 0.06 * s), V(0.66, 0.77, 0.07 * s)], 0.018, 0.004, 8, 6), L[2] || '#e6b13a', GOLD); }
    c.add(taper([V(-0.56, 0.1, 0), V(-0.72, 0.28, 0), V(-0.7, 0.5, 0), V(-0.58, 0.55, 0), V(-0.56, 0.45, 0), V(-0.63, 0.43, 0)], 0.055, 0.018, 28, 9), L[0], RAW);
  }, M));
  const f = v === 'dragon' ? flame(0.32, 0.5, 'hell') : null; if (f) { f.position.set(1.0, 0.5, 0); g.add(f); }
  U.anim = (d, dt, t) => { g.rotation.z = Math.sin(t * 1.3 + d.c) * 0.03; g.rotation.x = Math.sin(t * 1.7 + d.r) * 0.045; if (f) { const k = d.attackAnim > 0 ? 1 : 0.35; f.scale.set(0.32 * (0.6 + k * 0.6), 0.55 * k + Math.sin(t * 9) * 0.03, 1); } };
  return g;
}

// ================================================================= TRAMPA
function trampa(v) {
  const L = { base: ['#8d98a5', '#b8281e'], reforzada: ['#e0a83a', '#4a2a7a'], helada: ['#8fd4f4', '#1a6ab8'] }[v || 'base'];
  const g = figure(), M = g.userData.mat, U = g.userData;
  g.add(part(`trap-${v}`, (c) => {
    c.add(cyl(0.13, 0.14, 0.03, 20), L[1], { at: [0, 0.05, 0], rough: 0.35 }); c.add(ball(0.045, 12, 8), '#e6b13a', { at: [0, 0.07, 0], scale: [1, 0.5, 1], ...GOLD });
    c.add(new THREE.BoxGeometry(0.06, 0.03, 0.86), '#5a646f', { at: [0, 0.025, 0], ...IRON });
    for (const s of [-1, 1]) c.add(new THREE.TorusGeometry(0.052, 0.018, 7, 16), '#6d7885', { at: [0, 0.06, 0.4 * s], rot: [0, Math.PI / 2, 0], ...IRON });
    for (let i = 0; i < 7; i++) c.add(new THREE.TorusGeometry(0.034, 0.01, 6, 12), '#6d7885', { at: [-0.1 - i * 0.055, 0.03, -0.42 - Math.sin(i) * 0.02], rot: [i % 2 ? Math.PI / 2 : 0.3, i * 0.2, 0], ...IRON });
    if (v === 'helada') for (let i = 0; i < 10; i++) { const a = i * 0.628; c.add(new THREE.CylinderGeometry(0.004, 0.036, 0.16 + (i % 3) * 0.08, 5), '#bfeaff', { at: [Math.cos(a) * 0.43, 0.08, Math.sin(a) * 0.43], rot: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], ...ICE }); }
  }, M));
  const jaws = [-1, 1].map((s) => {
    const j = part(`jaw-${v}-${s}`, (c) => {
      c.add(new THREE.TorusGeometry(0.36, 0.022, 7, 26, Math.PI).rotateX(Math.PI / 2).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2), L[0], v === 'helada' ? { ...IRON, rough: 0.12 } : v ? GOLD : IRON);
      for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * Math.PI, x = Math.sin(a) * 0.36 * s, z = Math.cos(a) * 0.36; c.add(new THREE.ConeGeometry(0.023, 0.11, 6), '#e4eaf2', { at: [x, 0.055, z], ...IRON }); }
    }, M, [0, 0.06, 0]);
    g.add(j); return j;
  });
  U.anim = (d, dt) => { const ready = d.armed >= d.cfg.armTime; U.o = damp(U.o ?? 0, d.attackAnim > 0.2 || !ready ? 1 : 0, d.attackAnim > 0.2 ? 60 : 5, dt); jaws[0].rotation.z = -U.o * 1.4; jaws[1].rotation.z = U.o * 1.4; };
  U.anim({ armed: 9, attackAnim: 0, cfg: { armTime: 1 } }, 9);
  return g;
}

// ============================================================== CATAPULTA
function catapulta(v) {
  const L = { base: ['#8a5a32', '#8d98a5', '#7d858f'], titan: ['#4a535f', '#e6b13a', '#3a4048'], fuego: ['#4a2018', '#c9822a', '#ff5a14'] }[v || 'base'];
  const W = v === 'titan' ? { ...IRON, rough: 0.5 } : RAW, g = figure(), M = g.userData.mat, U = g.userData;
  g.add(part(`cat-${v}`, (c) => {
    for (const s of [-1, 1]) {
      c.add(new THREE.BoxGeometry(0.86, 0.075, 0.075, 8, 1, 1), L[0], { at: [0, 0.2, 0.2 * s], ...W });
      c.add(new THREE.BoxGeometry(0.06, 0.52, 0.06, 1, 5, 1), L[0], { at: [0.06, 0.44, 0.2 * s], rot: [0, 0, 0.3], ...W }); c.add(new THREE.BoxGeometry(0.06, 0.55, 0.06, 1, 5, 1), L[0], { at: [0.24, 0.42, 0.2 * s], rot: [0, 0, -0.45], ...W });
      for (const x of [-0.3, 0.3]) {
        c.add(cyl(0.15, 0.15, 0.055, 20), v === 'titan' ? '#39414b' : '#6a4326', { at: [x, 0.15, 0.27 * s], rot: [Math.PI / 2, 0, 0], ...W }); c.add(new THREE.TorusGeometry(0.15, 0.02, 7, 24), L[1], { at: [x, 0.15, 0.27 * s], ...IRON });
        for (let i = 0; i < 4; i++) c.add(new THREE.BoxGeometry(0.27, 0.028, 0.02), L[1], { at: [x, 0.15, 0.302 * s], rot: [0, 0, i * 0.785], ...IRON }); c.add(ball(0.035, 10, 8), '#e6b13a', { at: [x, 0.15, 0.31 * s], ...GOLD });
      }
    }
    for (const [x, y] of [[-0.38, 0.2], [0.38, 0.2], [0.14, 0.66]]) c.add(cyl(0.04, 0.04, 0.48, 10), L[0], { at: [x, y, 0], rot: [Math.PI / 2, 0, 0], ...W });
    for (let i = 0; i < 6; i++) c.add(ring(0.058, 0.014, 14), '#d8c49a', { at: [-0.02, 0.27, -0.075 + i * 0.03], rot: [Math.PI / 2, 0, 0], ...RAW });
    // Cabeza de jabalí en el frente
    c.add(ball(0.09, 14, 10), L[1], { at: [0.47, 0.25, 0], scale: [1.2, 1, 1], ...IRON }); c.add(cyl(0.04, 0.05, 0.08, 10), L[1], { at: [0.58, 0.235, 0], rot: [0, 0, Math.PI / 2], ...IRON });
    for (const s of [-1, 1]) { c.add(ball(0.015, 8, 6), '#ffb030', { at: [0.54, 0.295, 0.045 * s], glow: 0.7, cut: 0 }); c.add(taper([V(0.56, 0.2, 0.045 * s), V(0.63, 0.22, 0.07 * s), V(0.65, 0.29, 0.07 * s)], 0.016, 0.003, 8, 6), '#f0e6cc', RAW); }
  }, M));
  const arm = new THREE.Group(); arm.position.set(-0.02, 0.27, 0); g.add(arm);
  arm.add(part(`cat-arm-${v}`, (c) => { c.add(taper([V(0, 0, 0), V(0, 0.35, 0), V(0, 0.68, 0)], 0.04, 0.03, 10, 9), L[0], W); c.add(new THREE.SphereGeometry(0.13, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), v === 'titan' ? '#39414b' : '#6a4326', { at: [0.03, 0.74, 0], rot: [0, 0, -1.2], ...W }); for (const y of [0.2, 0.45]) c.add(ring(0.04, 0.012, 12), L[1], { at: [0, y, 0], ...IRON }); }, M));
  const load = makeRock(v); load.position.set(0.09, 0.76, 0); load.scale.setScalar(v === 'titan' ? 1.1 : 0.85); arm.add(load);
  U.anim = (d, dt) => { const go = d.attackAnim > 0.25; U.a = damp(U.a ?? 1.25, go ? -0.35 : 1.25, go ? 26 : 2.6, dt); arm.rotation.z = U.a; load.visible = U.a > 0.9 && !go; };
  return g;
}
export function makeRock(v) {
  const g = figure(); g.add(part(`rock-${v}`, (c) => { c.add(new THREE.DodecahedronGeometry(0.115, 1), v === 'fuego' ? '#3a1a12' : v === 'titan' ? '#3f464f' : '#7d858f', { paint: 0, rough: 0.92, cut: 0.02, flat: 0.95 }); if (v === 'fuego') for (let i = 0; i < 9; i++) c.add(new THREE.IcosahedronGeometry(0.034, 0), '#ff6a14', { at: [Math.sin(i * 2.4) * 0.1, Math.cos(i * 1.3) * 0.1, Math.cos(i * 2.4) * 0.1], glow: 0.8, flat: 1 }); }, g.userData.mat));
  if (v === 'fuego') { const f = flame(0.42, 0.5); f.position.y = -0.05; g.add(f); }
  return g;
}

// --------------------------------------------- animación de los tres primeros
function animArcher(g) {
  const U = g.userData, P = U.parts;
  U.anim = (d, dt, t) => {
    const left = Math.max(0, d.timer ?? 1), aim = U.aim ? 1 : 0;
    U.pull = damp(U.pull || 0, d.attackAnim > 0.16 ? 0 : aim * (1 - Math.min(1, left / 1.1)), d.attackAnim > 0.16 ? 60 : 9, dt);
    U.kick = damp(U.kick || 0, d.attackAnim > 0.12 ? 1 : 0, 16, dt);
    const br = Math.sin(t * 2.1 + d.c + d.r * 2);
    P.body.scale.y = 1 + br * 0.012; P.head.position.y = 0.72 + br * 0.008; P.head.rotation.set(0, Math.sin(t * 0.7 + d.r) * 0.16 * (1 - U.pull), br * 0.02 - U.pull * 0.05);
    P.pullArm.position.set(-U.pull * 0.13, 0.49 + br * 0.006, -0.16); P.arrow.visible = !(d.attackAnim >= 0.1);
    P.bowArm.position.y = 0.49 + br * 0.006; P.bowArm.rotation.z = (1 - aim) * -0.16 + U.kick * 0.1;
    U.string(U.pull);
  };
  return g;
}
function animFire(g) {
  const U = g.userData, P = U.parts;
  U.anim = (d, dt, t) => {
    const burst = d.attackAnim > 0 ? 1.3 : 1;
    P.flames.forEach((f, i) => { f.scale.y = f.userData.h * burst * (1 + Math.sin(t * 8 + i * 2) * 0.07); });
    P.glow.scale.setScalar(2.3 * burst + Math.sin(t * 9) * 0.08); P.orbit.rotation.y = t * 0.7;
    U.emit?.('fire');
  };
  return g;
}
function animWall(g) {
  const U = g.userData, [a, b, c] = U.parts.shields;
  U.anim = (d, dt) => {
    // Los escudos se descuelgan según el daño
    const h = d.hp / d.maxHp, k = Math.min(1, dt * 6);
    a.rotation.x = lerp(a.rotation.x, h < 0.66 ? 0.95 : 0, k); a.position.y = lerp(a.position.y, h < 0.66 ? 0.36 : 0.55, k);
    b.rotation.x = lerp(b.rotation.x, h < 0.33 ? -1.05 : 0, k); b.position.y = lerp(b.position.y, h < 0.33 ? 0.28 : 0.5, k);
    c.rotation.z = -Math.max(0, d.flash) * 0.5;
  };
  return g;
}

// ====================================================================
const MAKERS = {
  hoguera: (v) => animFire(makeFire(v)), arquero: (v, f) => animArcher(makeArcher(f, v)), muro: (v, f) => animWall(makeWall(f, v)),
  lanzador, volva, valkiria, skald, barril, reno, piedra, drakkar, trampa, catapulta,
};
export const makeDefender = (type, variant = null, flag = 'se') => MAKERS[type](variant, flag);
/** Altura aproximada (para barras de vida, estrellas y retratos). */
export const HEIGHT = { hoguera: 1.0, arquero: 1.2, muro: 0.95, lanzador: 1.2, volva: 1.3, valkiria: 1.3, skald: 1.2, barril: 1.05, reno: 1.35, piedra: 1.1, drakkar: 0.75, trampa: 0.35, catapulta: 1.05 };
