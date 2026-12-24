// =====================================================================
//  Enemigos y jefes en 3D. makeEnemy(tipo) devuelve la figura, que se
//  anima con userData.anim(enemigo, dt, t). Lo que mueve a la figura
//  entera (botes, balanceo) queda en userData.pose = { y, rx, ry, rz }.
// =====================================================================
import * as THREE from 'three';
import {
  V, hash, part, figure, ball, box, cyl, ring, limb, lathe, taper, eyes, runes, flame, halo, makeTroll,
  RAW, IRON, GOLD, SNOW, ICE,
} from './models.js';
import { human, breathe, beard, hairBack, legSet, gallop, furRing, FUR, CLOTH, damp, lerp } from './defenders3d.js';

const ease = (k) => k * k * (3 - 2 * k);
const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);

// ----------------------------------------------------------- movimiento
/** Fase del paso; se frena sola cuando el enemigo se detiene. */
function gait(U, e, dt, speed) {
  U.ph = (U.ph ?? Math.random() * 6) + dt * speed * (e.slowTimer > 0 ? 0.5 : 1) * (e.musicBuff || 1);
  U.walk = damp(U.walk ?? 1, e.state === 'walk' && !(e.stunTimer > 0) && !e.jump ? 1 : 0, 8, dt);
  return Math.sin(U.ph) * U.walk;
}
/** 0 = reposo, >0 arma levantada, <0 golpe; sigue el ritmo real de los mordiscos. */
function strike(U, e, dt) {
  const k = e.state === 'attack' ? 1 - Math.max(0, Math.min(1, e.biteTimer / e.biteInterval)) : 0;
  let v = k ? (k < 0.65 ? ease(k / 0.65) : lerp(1, -0.3, ((k - 0.65) / 0.35) ** 2)) : 0;
  if (e.slamAnim > 0) v = e.slamAnim > 0.3 ? 1 : -0.4;
  return (U.sw = damp(U.sw ?? 0, v, 24, dt));
}
const pose = (U) => (U.pose = U.pose || { y: 0, rx: 0, ry: 0, rz: 0 });

// ================================================================ TROLLS
function trollAnim(g, speed = 4.2) {
  const U = g.userData, P = U.parts, o = pose(U);
  U.anim = (e, dt, t) => {
    const s = gait(U, e, dt, speed), c = Math.abs(Math.cos(U.ph)) * U.walk, br = Math.sin(t * 2 + U.ph * 0.1), sw = strike(U, e, dt);
    o.y = c * 0.045; o.ry = s * 0.09; o.rz = s * 0.05 - Math.max(0, -sw) * 0.25;
    P.legs[0].rotation.z = s * 0.62; P.legs[1].rotation.z = -s * 0.62;
    P.body.scale.set(1 + br * 0.012, 1 - br * 0.012, 1 + br * 0.012);
    P.head.rotation.set(s * 0.08, br * 0.12, -s * 0.05 + sw * 0.12); P.head.position.y = 0.76 + br * 0.008;
    P.armR.rotation.z = s * 0.5 - 0.1 + (U.two ? sw * 2 : 0); P.armL.rotation.z = -s * 0.4 + 0.2 + sw * 1.9;
    if (P.shield) { P.shield.visible = !e.shieldBroken; if (!e.shieldBroken) P.armR.rotation.z = 0.35 + s * 0.08; }
  };
  return g;
}

function trollEscudo() {
  const g = makeTroll({ key: 'trs', skin: '#7a8a4a', dark: '#5f6f38', fur: ['#4a3a2a', '#5d4a34', '#3a2c20'], hair: ['#5a4a24', '#6d5a30', '#46391c'] }), P = g.userData.parts;
  const s = part('bark-shield', (c) => {
    // Corteza de árbol con remaches y un ojo pintado
    for (let i = 0; i < 6; i++) c.add(new THREE.BoxGeometry(0.06, 0.62 - Math.abs(i - 2.5) * 0.06, 0.1, 2, 7, 2), i % 2 ? '#6a4a30' : '#543a26', { at: [0.03 - Math.abs(i - 2.5) * 0.018, 0, -0.245 + i * 0.098], ...RAW, cut: 0.024, flat: 0.95 });
    for (const y of [-0.16, 0.16]) c.add(new THREE.BoxGeometry(0.03, 0.05, 0.58), '#6d7885', { at: [0.07, y, 0], ...IRON });
    for (let i = 0; i < 6; i++) c.add(ball(0.02, 8, 6), '#c4ccd6', { at: [0.09, i % 2 ? 0.16 : -0.16, -0.22 + Math.floor(i / 2) * 0.22], ...IRON });
    c.add(ball(0.09, 14, 8), '#c4281e', { at: [0.065, 0, 0], scale: [0.35, 1, 1.4] }); c.add(ball(0.045, 10, 8), '#1a0d08', { at: [0.092, 0, 0], scale: [0.4, 1.3, 0.8], cut: 0 });
    for (let i = 0; i < 7; i++) c.add(ball(0.05, 8, 6), i % 2 ? '#4f7430' : '#6a8a3a', { at: [0.05, 0.27 - (i % 3) * 0.05, -0.24 + i * 0.08], scale: [0.7, 0.5, 1], ...FUR });
  }, g.userData.mat, [0.36, -0.2, -0.06]);
  P.armR.add(s); P.shield = s;
  return trollAnim(g);
}

function bergtroll() {
  const rock = { paint: 0, rough: 0.95, cut: 0.026, flat: 0.95 };
  const g = makeTroll({
    key: 'berg', skin: '#7d838d', dark: '#5f6670', belly: '#969ca6', nose: '#8b919b', fist: '#878e98', eye: '#7af0ff', eyeGlow: 0.45, fur: ['#5a616b', '#6d747e', '#4c535c'], hair: ['#4f7430', '#5f8a3a', '#3c5a26'],
    body: (c) => {
      for (let i = 0; i < 11; i++) { const a = 0.9 + (i / 10) * 4.5; c.add(new THREE.DodecahedronGeometry(0.1 + hash(i, 1, 1) * 0.05, 0), i % 2 ? '#6d747e' : '#858c96', { at: [Math.cos(a) * 0.23, 0.52 + hash(i, 2, 2) * 0.14, Math.sin(a) * 0.27], rot: [i, i * 2, 0], ...rock }); }
      for (const s of [-1, 1]) { c.add(new THREE.DodecahedronGeometry(0.15, 1), '#747b85', { at: [0, 0.65, 0.27 * s], ...rock }); c.add(ball(0.12, 10, 8), '#4f7430', { at: [-0.01, 0.76, 0.27 * s], scale: [1, 0.35, 1], ...FUR }); c.add(cone(0.05, 0.2, 5), '#9fe8ff', { at: [-0.02, 0.82, 0.31 * s], rot: [0.3 * s, 0, 0.1], ...ICE }); }
    },
    weapon: (c) => {
      c.add(taper([V(0, -0.2, 0), V(0, 0.2, 0), V(0, 0.52, 0)], 0.045, 0.05, 12, 9), '#5a3a24', RAW);
      c.add(new THREE.DodecahedronGeometry(0.21, 1), '#5f6670', { at: [0, 0.58, 0], scale: [1.15, 0.95, 1], ...rock }); for (const y of [0.44, 0.7]) c.add(ring(0.17, 0.02, 20), '#3f464f', { at: [0, y, 0], ...IRON });
    },
  });
  return trollAnim(g, 2.6);
}

function reyTroll() {
  const g = makeTroll({
    key: 'rey', skin: '#5f7f3a', dark: '#48642c', belly: '#b0b86c', eye: '#ffb02a', eyeGlow: 0.35, fur: ['#8a1a24', '#6d1219', '#a32833'], hair: ['#2f4d1c', '#3f6224', '#253d16'],
    body: (c) => {
      // Manto real con cuello de piel y cadena de oro
      c.add(lathe([[0.4, 0.04], [0.37, 0.3], [0.33, 0.52], [0.2, 0.68]], 3.0, 22), '#8a1a24', { rot: [0, Math.PI, 0], ...CLOTH, groove: 9 });
      furRing(c, 0.25, 0.655, '#e8dfc8', 17, 0.075, -0.02);
      for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.2; c.add(ball(0.026, 8, 6), '#e6b13a', { at: [0.02 + Math.cos(a) * 0.27, 0.53 - Math.cos(a) * 0.06, Math.sin(a) * 0.25], ...GOLD }); }
      c.add(ball(0.055, 12, 8), '#e6b13a', { at: [0.315, 0.43, 0], scale: [0.5, 1, 1], ...GOLD }); c.add(ball(0.028, 10, 8), '#d8182a', { at: [0.345, 0.43, 0], rough: 0.08, glow: 0.2, cut: 0 });
    },
    head: (c) => {
      c.add(cyl(0.2, 0.185, 0.1, 26), '#e6b13a', { at: [-0.03, 0.25, 0], ...GOLD });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; c.add(cone(0.045, 0.2, 5), '#f0c04a', { at: [-0.03 + Math.cos(a) * 0.185, 0.38, Math.sin(a) * 0.19], rot: [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2], ...GOLD }); c.add(ball(0.026, 10, 8), i % 2 ? '#1ac45a' : '#d8182a', { at: [-0.03 + Math.cos(a) * 0.2, 0.25, Math.sin(a) * 0.205], rough: 0.08, glow: 0.18, cut: 0 }); }
    },
    weapon: (c) => {
      c.add(taper([V(0, -0.2, 0), V(0.01, 0.15, 0), V(-0.01, 0.4, 0.01), V(-0.02, 0.68, 0)], 0, (k) => 0.036 + 0.12 * k * k, 24, 12), '#5a3a24', { ...RAW, cut: 0.016, flat: 0.85 }); c.add(ball(0.15, 14, 10), '#5a3a24', { at: [-0.02, 0.68, 0], scale: [1, 0.6, 1], ...RAW });
      for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 0.36 + (i % 4) * 0.09, r = 0.07 + (y - 0.3) * 0.22; c.add(cone(0.026, 0.13, 6), '#e6b13a', { at: [Math.cos(a) * (r + 0.03), y, Math.sin(a) * (r + 0.03)], rot: [Math.sin(a) * Math.PI / 2, 0, -Math.cos(a) * Math.PI / 2], ...GOLD }); }
    },
  });
  return trollAnim(g, 2.4);
}

// ================================================================== LOBO
function lobo() {
  const g = figure(), M = g.userData.mat, U = g.userData, o = pose(U), F = { ...FUR, cut: 0.014 }, a = '#4a5263', b = '#2f3542', w = '#aeb8c8';
  const body = part('wolf-body', (c) => {
    c.add(ball(0.19, 22, 16), a, { at: [0.17, 0.5, 0], scale: [1.15, 1.08, 0.95], ...F }); c.add(ball(0.155, 20, 14), a, { at: [-0.17, 0.47, 0], scale: [1.35, 1, 0.9], ...F });
    c.add(ball(0.145, 16, 12), w, { at: [0.2, 0.42, 0], scale: [1.05, 0.9, 0.85], ...F });
    for (let i = 0; i < 42; i++) { const k = (i % 14) / 13, r = Math.floor(i / 14) - 1; c.add(cone(0.05, 0.2, 5), [b, a, '#5d677a'][(i * 7) % 3], { at: [0.3 - k * 0.66, 0.66 - Math.abs(r) * 0.05 - k * 0.06, r * 0.1], rot: [r * 0.7, 0, 1.0 + hash(i, 1, 1) * 0.3], ...F }); }
    for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2; c.add(cone(0.06, 0.2, 5), i % 2 ? w : a, { at: [0.3, 0.55 + Math.cos(an) * 0.14, Math.sin(an) * 0.14], rot: [Math.sin(an) * 0.9, 0, 1.9 - Math.cos(an) * 0.5], ...F }); }
    c.add(ring(0.155, 0.02, 24), '#b8281e', { at: [0.33, 0.58, 0], rot: [0, 0, -1.0], paint: 0, rough: 0.5 }); // cadena rota de Fenrir
    for (let i = 0; i < 4; i++) c.add(new THREE.TorusGeometry(0.03, 0.01, 6, 12), '#8d98a5', { at: [0.37, 0.42 - i * 0.045, 0.05], rot: [0, i % 2 ? 1.5 : 0, 0], ...IRON });
  }, M);
  const head = new THREE.Group(); head.position.set(0.39, 0.66, 0);
  head.add(part('wolf-head', (c) => {
    c.add(ball(0.125, 20, 14), a, { at: [0.02, 0.02, 0], scale: [1.1, 0.95, 1], ...F });
    c.add(taper([V(0.08, 0.0, 0), V(0.2, -0.02, 0), V(0.29, -0.035, 0)], 0.082, 0.05, 12, 12), a, F); c.add(ball(0.03, 10, 8), '#0c0a0c', { at: [0.335, -0.012, 0], rough: 0.12, cut: 0 });
    for (const s of [-1, 1]) {
      c.add(ball(0.07, 12, 10), w, { at: [0.045, -0.055, 0.09 * s], ...F }); c.add(cone(0.055, 0.2, 6), b, { at: [-0.03, 0.17, 0.08 * s], rot: [0.2 * s, 0, 0.2], ...F });
      c.add(ball(0.026, 10, 8), '#ffd23a', { at: [0.118, 0.052, 0.062 * s], scale: [0.8, 0.75, 1], glow: 0.5, cut: 0 }); c.add(ball(0.01, 6, 5), '#160a04', { at: [0.139, 0.052, 0.064 * s], cut: 0 });
      c.add(limb(0.014, 0.05), b, { at: [0.115, 0.088, 0.06 * s], rot: [Math.PI / 2 + 0.5 * s, 0, 0], ...F });
      for (let i = 0; i < 3; i++) c.add(cone(0.012, 0.045, 5), '#f6efdc', { at: [0.29 - i * 0.05, -0.075, 0.036 * s], rot: [Math.PI, 0, 0], ...RAW });
    }
  }, M));
  const jaw = part('wolf-jaw', (c) => { c.add(taper([V(0, 0, 0), V(0.12, -0.02, 0), V(0.2, -0.015, 0)], 0.05, 0.028, 10, 9), '#8a94a6', F); c.add(box(0.13, 0.012, 0.035), '#c4342e', { at: [0.13, 0.022, 0], cut: 0 }); for (const s of [-1, 1]) c.add(cone(0.011, 0.045, 5), '#f6efdc', { at: [0.18, 0.03, 0.022 * s], ...RAW }); }, M, [0.09, -0.07, 0]);
  head.add(jaw);
  const tail = new THREE.Group(); tail.position.set(-0.36, 0.52, 0); tail.add(part('wolf-tail', (c) => c.add(taper([V(0, 0, 0), V(-0.14, -0.02, 0), V(-0.3, -0.12, 0), V(-0.42, -0.1, 0)], 0, (k) => 0.03 + Math.sin(k * 2.7) * 0.055, 18, 9), a, { ...F, tint: (x) => (x < -0.32 ? w : a) }), M));
  const legs = legSet('wolf-leg-', [[0.2, 0.1, 0], [0.2, -0.1, 0.8], [-0.22, 0.095, 3.0], [-0.22, -0.095, 3.8]], M, () => (c) => { c.add(limb(0.055, 0.1), a, { at: [0, -0.07, 0], ...F }); c.add(limb(0.033, 0.14), b, { at: [0.01, -0.24, 0], ...F }); c.add(ball(0.052, 10, 8), b, { at: [0.035, -0.385, 0], scale: [1.35, 0.6, 1], ...F }); });
  g.add(body, head, tail, ...legs);
  U.anim = (e, dt, t) => {
    gait(U, e, dt, 1); const w = U.walk, sw = strike(U, e, dt), run = Math.sin(t * 12 + 1);
    gallop(legs, t + U.ph * 0, 0.75 * w, 1.1); o.y = Math.max(0, run) * 0.09 * w; o.rz = Math.sin(t * 12) * 0.08 * w - sw * 0.12;
    head.rotation.z = -Math.sin(t * 12) * 0.1 * w + sw * 0.45; jaw.rotation.z = -0.1 - Math.max(0, sw) * 0.6 - w * 0.12; tail.rotation.z = 0.4 * w + Math.sin(t * 5) * 0.12; tail.rotation.y = Math.sin(t * 6) * 0.25;
  };
  return g;
}

// =============================================================== LINDORM
function lindorm() {
  const g = figure(), M = g.userData.mat, U = g.userData, P = U.parts; pose(U);
  const A = '#4f8a3a', B = '#386a2a', C = '#d8cf8a', S = { rough: 0.35, cut: 0.01, flat: 0.7, paint: 0.4 };
  const live = new THREE.Group(); g.add(live);
  const segs = Array.from({ length: 8 }, (_, i) => {
    const r = [0.17, 0.19, 0.185, 0.17, 0.145, 0.115, 0.08, 0.045][i], s = new THREE.Group();
    s.add(part(`lin-seg${i}`, (c) => {
      c.add(ball(r, 18, 14), i % 2 ? B : A, { scale: [1.15, 0.95, 1], ...S }); c.add(ball(r * 0.9, 14, 10), C, { at: [0, -r * 0.24, 0], scale: [1.1, 0.85, 0.88], ...S });
      for (const z of [-0.3, 0, 0.3]) c.add(cone(r * 0.3, r * (z ? 0.6 : 1.1), 5), z ? '#8ab04a' : '#c4342a', { at: [-r * 0.1, r * (z ? 0.92 : 1.2), z * r * 1.6], rot: [z * 1.4, 0, 0.35], ...S });
    }, M)); live.add(s); return s;
  });
  const head = new THREE.Group(); live.add(head);
  head.add(part('lin-head', (c) => {
    c.add(ball(0.17, 22, 16), A, { scale: [1.15, 0.85, 1], ...S }); c.add(taper([V(0.08, 0.0, 0), V(0.24, -0.005, 0), V(0.36, -0.02, 0)], 0.13, 0.082, 12, 12), A, S); c.add(ball(0.075, 14, 10), '#5f9a46', { at: [0.37, 0.0, 0], scale: [0.9, 0.8, 1.15], ...S });
    for (const s of [-1, 1]) {
      c.add(ball(0.017, 8, 6), '#1a2a10', { at: [0.42, 0.03, 0.04 * s], cut: 0 }); c.add(ball(0.045, 12, 8), '#ffb82a', { at: [0.11, 0.09, 0.105 * s], glow: 0.3, cut: 0 }); c.add(ball(0.02, 8, 6), '#1a0804', { at: [0.143, 0.095, 0.115 * s], scale: [0.7, 1.6, 0.6], cut: 0 }); c.add(limb(0.022, 0.08), B, { at: [0.11, 0.138, 0.1 * s], rot: [Math.PI / 2 + 0.4 * s, 0, 0.3], ...S });
      c.add(taper([V(-0.04, 0.09, 0.08 * s), V(-0.16, 0.2, 0.13 * s), V(-0.27, 0.22, 0.12 * s)], 0.035, 0.005, 12, 8), '#e6dcc0', RAW);
      for (let i = 0; i < 3; i++) c.add(taper([V(-0.06, 0, 0.13 * s), V(-0.12, 0.04 - i * 0.06, 0.24 * s), V(-0.2, 0.06 - i * 0.08, 0.28 * s)], 0.022, 0.004, 8, 6), '#c4342a', S);
      for (let i = 0; i < 4; i++) c.add(cone(0.014, 0.06, 5), '#f6efdc', { at: [0.4 - i * 0.055, -0.075, (0.055 + i * 0.012) * s], rot: [Math.PI, 0, 0], ...RAW });
    }
  }, M));
  const jaw = part('lin-jaw', (c) => { c.add(taper([V(0, 0, 0), V(0.16, -0.02, 0), V(0.29, -0.01, 0)], 0.09, 0.055, 10, 10), C, S); c.add(taper([V(0.1, 0.05, 0), V(0.3, 0.04, 0), V(0.4, 0.09, 0)], 0.018, 0.006, 10, 6), '#d8241a', { cut: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.add(cone(0.012, 0.05, 5), '#f6efdc', { at: [0.27 - i * 0.06, 0.06, (0.03 + i * 0.012) * s], ...RAW }); }, M, [0.08, -0.09, 0]);
  head.add(jaw);
  const claws = [-1, 1].map((s) => { const l = part('lin-leg', (c) => { c.add(limb(0.05, 0.12), B, { at: [0.03, -0.06, 0], rot: [0, 0, 0.6], ...S }); c.add(ball(0.055, 10, 8), A, { at: [0.09, -0.15, 0], scale: [1.3, 0.6, 1], ...S }); for (let i = -1; i < 2; i++) c.add(cone(0.014, 0.06, 5), '#e6dcc0', { at: [0.17, -0.155, i * 0.035], rot: [0, 0, -1.7], ...RAW }); }, M); l.position.set(0, 0.19, 0.17 * s); live.add(l); return l; });
  const mound = part('lin-mound', (c) => {
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt(i / 22) * 0.4; c.add(new THREE.DodecahedronGeometry(0.1 + hash(i, 1, 1) * 0.06, 0), i % 3 ? '#6a4e34' : '#e6eef6', { at: [Math.cos(a) * r * 1.2, 0.12 - r * 0.25, Math.sin(a) * r], rot: [i, i, 0], paint: 0, rough: 0.98, cut: 0.02, flat: 0.95 }); }
    for (let i = 0; i < 4; i++) c.add(cone(0.05, 0.22, 5), '#c4342a', { at: [-0.24 + i * 0.15, 0.27, 0], rot: [0, 0, 0.3], ...S });
  }, M); mound.visible = false; g.add(mound);
  U.anim = (e, dt, t) => {
    const under = !!e.underground && !e.dead; mound.visible = under; live.visible = !under;
    if (under) { mound.position.y = Math.sin(t * 9) * 0.03; mound.rotation.y = Math.sin(t * 4) * 0.12; return; }
    gait(U, e, dt, 5); const sw = strike(U, e, dt), up = e.castAnim > 0 ? e.castAnim * 0.9 : 0;
    segs.forEach((s, i) => { const k = i / 7; s.position.set(0.12 - i * 0.165, 0.17 + Math.max(0, 1 - i / 2.2) * (0.24 + up + sw * 0.1), Math.sin(U.ph * 1.2 - i * 0.85) * 0.13 * Math.min(1, k * 2.4)); s.rotation.z = i < 2 ? 0.7 : 0; });
    head.position.set(0.28 + Math.max(0, -sw) * 0.3, 0.58 + up + Math.sin(t * 2.4) * 0.02 + Math.max(0, sw) * 0.14, Math.sin(U.ph * 1.2) * 0.04); head.rotation.z = -sw * 0.35 - 0.05; jaw.rotation.z = -0.14 - Math.max(0, sw) * 0.55 - up;
    claws.forEach((l, i) => { l.position.x = 0.06; l.rotation.z = Math.sin(U.ph * 1.2 + i * Math.PI) * 0.6 * U.walk; });
  };
  P.live = live;
  return g;
}

// ================================================================= NISSE
function nisse() {
  const g = human({
    key: 'nisse', coat: '#6a7480', trim: '#b8281e', pants: '#8a3a24', hem: '#8d98a5', nose: '#e8836a', iris: '#2a5a1a', cheek: '#e0604a',
    face: (c) => { beard(c, '#eceef2', '#d5dae2', 1.15); for (const s of [-1, 1]) c.add(taper([V(0, 0.02, 0.16 * s), V(-0.02, 0.05, 0.25 * s), V(-0.06, 0.1, 0.32 * s)], 0.035, 0.006, 8, 7), '#e2a77c', { scale: [0.6, 1, 1] }); },
    hat: (c) => { c.add(taper([V(0, 0.08, 0), V(-0.03, 0.28, 0), V(-0.09, 0.46, 0.03), V(-0.22, 0.56, 0.08), V(-0.36, 0.5, 0.12)], 0, (k) => 0.2 * (1 - k) ** 0.75 + 0.022, 26, 18), '#c8261c', { ...CLOTH, cut: 0.01 }); furRing(c, 0.185, 0.09, '#f4f6fa', 15, 0.048); c.add(ball(0.06, 12, 10), '#ffffff', { at: [-0.37, 0.49, 0.125], ...SNOW }); },
  });
  const U = g.userData, P = U.parts, o = pose(U);
  P.handR.add(part('nisse-lamp', (c) => { c.add(cyl(0.05, 0.06, 0.11, 8), '#ffb84a', { at: [0, -0.13, 0], glow: 0.7, cut: 0 }); for (const y of [-0.065, -0.195]) c.add(cyl(0.065, 0.065, 0.02, 8), '#4a3a2a', { at: [0, y, 0], ...IRON }); c.add(new THREE.TorusGeometry(0.045, 0.007, 6, 14, Math.PI), '#8d98a5', { at: [0, -0.055, 0], ...IRON }); }, U.mat));
  const h = halo('#ffa83a', 0.7, 0.6); h.position.y = -0.13; P.handR.add(h);
  P.handL.add(part('nisse-fork', (c) => { c.add(cyl(0.012, 0.014, 0.8, 8), '#7a4c2a', { at: [0, 0.1, 0], ...RAW }); for (let i = -1; i < 2; i++) c.add(cyl(0.007, 0.004, 0.17, 6), '#c4ccd6', { at: [0, 0.58, i * 0.045], ...IRON }); c.add(cyl(0.01, 0.01, 0.11, 6), '#c4ccd6', { at: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0], ...IRON }); }, U.mat));
  g.children.forEach((c) => c.scale.multiplyScalar(1));
  U.anim = (e, dt, t) => {
    const s = gait(U, e, dt, 9), sw = strike(U, e, dt); breathe(P, t);
    const j = e.jump ? Math.min(1, e.jump.t) : 0; o.y = Math.abs(s) * 0.12 + (e.jump ? Math.sin(j * Math.PI) * 1.05 : 0); o.rx = s * 0.12; o.rz = e.jump ? -j * Math.PI * 2 : 0;
    P.armL.rotation.z = 0.35 + s * 0.3 + sw * 1.2; P.handL.rotation.z = -0.35 - (sw < 0 ? 0.9 : 0); P.armR.rotation.z = 0.3 - s * 0.3;
  };
  return g;
}

// ================================================================ HULDRA
function huldra() {
  const g = human({
    key: 'huldra', robe: true, slim: true, coat: '#3f7a48', trim: '#e8dcb8', hem: '#c4342a', belt: '#7a4c2a', skin: '#f0c4a0', sleeve: '#efe6d2', iris: '#1f8a4a', nose: '#f0b088', cheek: '#e88a80',
    face: (c) => {
      hairBack(c, '#e0a83a', 1.5); c.add(ball(0.021, 10, 8), '#c4283a', { at: [0.158, -0.07, 0], scale: [0.6, 0.5, 1.5], cut: 0 });
      c.add(taper([V(-0.12, 0.05, 0), V(-0.2, -0.15, 0), V(-0.21, -0.4, 0), V(-0.24, -0.58, 0)], 0.12, 0.05, 20, 12), '#d49a30', { groove: 7, rough: 0.55 });
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) c.add(limb(0.007, 0.035), '#6a4a1a', { at: [0.155, 0.055 + i * 0.008, (0.095 + i * 0.012) * s], rot: [Math.PI / 2 - 0.5 * s, 0, 0], cut: 0 });
    },
    hat: (c) => { // corona de flores
      for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2, x = Math.cos(a) * 0.165 - 0.01, z = Math.sin(a) * 0.17; c.add(ball(0.03, 8, 6), '#3f7a2a', { at: [x, 0.115, z], ...FUR }); const col = ['#ff5a8a', '#ffffff', '#ffd23a'][i % 3]; for (let k = 0; k < 5; k++) c.add(ball(0.018, 6, 5), col, { at: [x * 1.12, 0.135 + Math.cos(k * 1.257) * 0.024, z * 1.12 + Math.sin(k * 1.257) * 0.024], cut: 0 }); }
    },
    extra: (c) => { for (let i = 0; i < 14; i++) c.add(ball(0.016, 6, 5), '#ffd23a', { at: [Math.cos(i * 0.449) * 0.222, 0.1 + (i % 2) * 0.03, Math.sin(i * 0.449) * 0.222], cut: 0 }); },
  });
  const U = g.userData, P = U.parts, o = pose(U);
  // La cola de vaca que la delata
  const tail = new THREE.Group(); tail.position.set(-0.2, 0.26, 0); tail.add(part('hul-tail', (c) => { c.add(taper([V(0, 0, 0), V(-0.16, -0.05, 0), V(-0.26, 0.1, 0), V(-0.36, 0.2, 0)], 0.022, 0.014, 16, 8), '#c48a5a', { rough: 0.6 }); for (let i = 0; i < 7; i++) c.add(cone(0.026, 0.13, 5), i % 2 ? '#5a3420' : '#7a4a2c', { at: [-0.38, 0.23, 0], rot: [Math.sin(i) * 0.5, 0, 1 + Math.cos(i) * 0.4], ...FUR }); }, U.mat)); g.add(tail);
  const orb = halo('#ff6ac0', 0.5, 1.3); orb.position.set(0.05, 0.05, 0); P.handR.add(orb);
  U.anim = (e, dt, t) => {
    const s = gait(U, e, dt, 5), sw = strike(U, e, dt), cast = damp(U.cast ?? 0, e.castAnim > 0 ? 1 : 0, 12, dt); U.cast = cast; breathe(P, t);
    o.y = Math.abs(s) * 0.03; o.rx = s * 0.06; tail.rotation.y = Math.sin(t * 2.4) * 0.6; P.head.rotation.x = Math.sin(t * 1.3) * 0.12;
    P.armR.rotation.z = 0.5 + cast * 1.1 + Math.sin(t * 2) * 0.08 + sw; P.armL.rotation.z = 0.2 + cast * 1.1 - s * 0.2; orb.scale.setScalar(0.3 + cast * 1.3 + Math.sin(t * 6) * 0.05);
  };
  return g;
}

// ============================================================= FOSSEGRIM
function fossegrim() {
  const g = human({
    key: 'fosse', coat: '#1f6a8a', trim: '#7ad8e8', hem: '#d8f4fa', pants: '#17506a', skin: '#8fc8d0', nose: '#7ab8c4', cheek: '#6ab0c8', iris: '#0a4a6a', cape: '#164a62', belt: '#3a6a4a',
    face: (c) => { hairBack(c, '#d8eef4', 1.1); beard(c, '#e4f4f8', '#b8dce6', 1.25); for (const s of [-1, 1]) c.add(taper([V(0, 0.02, 0.16 * s), V(-0.03, 0.06, 0.24 * s), V(-0.09, 0.13, 0.29 * s)], 0.035, 0.005, 8, 7), '#8fc8d0', { scale: [0.6, 1, 1] }); },
    hat: (c) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; c.add(taper([V(Math.cos(a) * 0.13, 0.13, Math.sin(a) * 0.14), V(Math.cos(a) * 0.19, 0.24, Math.sin(a) * 0.2), V(Math.cos(a) * 0.17, 0.33 + (i % 2) * 0.07, Math.sin(a) * 0.18)], 0.026, 0.004, 8, 6), i % 2 ? '#e86a5a' : '#f0a07a', { rough: 0.5 }); } c.add(ball(0.045, 12, 8), '#f4f8ff', { at: [0.155, 0.16, 0], rough: 0.1, glow: 0.15, cut: 0 }); },
    extra: (c) => { for (let i = 0; i < 8; i++) c.add(taper([V(Math.cos(i * 0.8) * 0.22, 0.29, Math.sin(i * 0.8) * 0.22), V(Math.cos(i * 0.8) * 0.27, 0.2, Math.sin(i * 0.8) * 0.27), V(Math.cos(i * 0.8 + 0.2) * 0.27, 0.08, Math.sin(i * 0.8 + 0.2) * 0.27)], 0.02, 0.008, 8, 5), '#3f7a3a', { rough: 0.5 }); },
  });
  const U = g.userData, P = U.parts, o = pose(U);
  const violin = part('violin', (c) => {
    const w = { paint: 0, rough: 0.22, cut: 0.002, flat: 0.1 };
    for (const [x, r] of [[0, 0.078], [0.125, 0.062]]) c.add(cyl(r, r, 0.045, 24), '#a8481c', { at: [x, 0, 0], ...w }); c.add(cyl(0.045, 0.045, 0.043, 16), '#a8481c', { at: [0.066, 0, 0], ...w });
    c.add(new THREE.BoxGeometry(0.26, 0.018, 0.024), '#1a0e08', { at: [0.25, 0.028, 0], cut: 0 }); c.add(ball(0.024, 10, 8), '#7a3414', { at: [0.39, 0.03, 0], ...w }); for (const z of [-0.008, 0.008]) c.add(cyl(0.002, 0.002, 0.36, 4), '#fff6dc', { at: [0.18, 0.041, z], rot: [0, 0, Math.PI / 2], cut: 0, glow: 0.06 });
  }, U.mat, [0.12, 0.555, 0.1]); violin.rotation.set(0.35, -0.75, 0.05); g.add(violin);
  const bow = part('violin-bow', (c) => { c.add(cyl(0.006, 0.006, 0.5, 6), '#5a2c14', { at: [0.02, 0.012, 0], rot: [Math.PI / 2, 0, 0], ...RAW }); c.add(cyl(0.003, 0.003, 0.48, 4), '#ffffff', { at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], cut: 0 }); }, U.mat); P.handR.add(bow);
  U.anim = (e, dt, t) => {
    const s = gait(U, e, dt, 5), sw = strike(U, e, dt); breathe(P, t); o.y = Math.abs(s) * 0.035; o.rx = s * 0.07 + Math.sin(t * 3) * 0.03; o.rz = sw * -0.12;
    P.armL.rotation.set(0, -0.6, 0.65); const b = Math.sin(t * 7); P.armR.rotation.set(0, -0.35 + b * 0.35, 0.72); bow.rotation.set(0.2, 0.7 - b * 0.35, 0); P.head.rotation.set(0.32, 0.15, Math.sin(t * 3) * 0.05);
  };
  return g;
}

// ================================================================== MARA
function mara() {
  const g = figure(), M = g.userData.mat, U = g.userData, o = pose(U), D = { paint: 0, rough: 0.88, cut: 0.012, flat: 0.45 };
  const body = part('mara-body', (c) => {
    c.add(lathe([[0.03, -0.02], [0.13, 0.12], [0.19, 0.32], [0.17, 0.5], [0.1, 0.62], [0.02, 0.65]], Math.PI * 2, 26), '#1c1f3a', { ...D, groove: 9 });
    for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2; c.add(taper([V(Math.cos(a) * 0.17, 0.3, Math.sin(a) * 0.17), V(Math.cos(a) * 0.23, 0.12, Math.sin(a) * 0.23), V(Math.cos(a) * 0.17 - 0.1, -0.08 - (i % 3) * 0.07, Math.sin(a) * 0.17)], 0.07, 0.008, 12, 6), i % 2 ? '#262a4e' : '#15172c', { ...D, scale: [1, 1, 1] }); }
    runes(c, [0, 3, 2], 0.186, 0.44, 0, 0.035, '#8a7aff', 0.6);
  }, M);
  const head = part('mara-head', (c) => {
    c.add(ball(0.15, 22, 16), '#d4d8ea', { scale: [0.95, 1.12, 0.95], rough: 0.5, paint: 0 });
    for (const s of [-1, 1]) { c.add(ball(0.05, 12, 10), '#0a0a18', { at: [0.118, 0.025, 0.06 * s], scale: [0.6, 1.25, 0.9], cut: 0 }); c.add(ball(0.019, 10, 8), '#8af0ff', { at: [0.147, 0.02, 0.06 * s], glow: 1.1, cut: 0 }); }
    c.add(ball(0.045, 12, 10), '#0a0a18', { at: [0.115, -0.1, 0], scale: [0.6, 1.5, 0.8], cut: 0 });
    c.add(lathe([[0.2, -0.16], [0.215, -0.02], [0.2, 0.12], [0.11, 0.24], [0.01, 0.3]], Math.PI * 1.4, 26), '#1a1d36', { at: [-0.035, 0, 0], rot: [0, Math.PI, 0.1], ...D });
    for (const s of [-1, 1]) c.add(taper([V(0, 0.2, 0.1 * s), V(-0.05, 0.36, 0.17 * s), V(0.03, 0.47, 0.18 * s)], 0.03, 0.004, 12, 7), '#3a3f6a', D);
  }, M, [0.02, 0.77, 0]);
  const hairs = part('mara-hair', (c) => { for (let i = 0; i < 9; i++) { const z = (i / 8 - 0.5) * 0.26; c.add(taper([V(-0.1, 0.06, z), V(-0.26, 0.05 + (i % 2) * 0.06, z * 1.5), V(-0.42, -0.04, z * 1.9), V(-0.58, 0.02 - (i % 3) * 0.05, z * 2.2)], 0.034, 0.004, 14, 6), i % 2 ? '#2a2f58' : '#4a4f8a', D); } }, M, [0, 0.77, 0]);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(0.03, 0.54, 0.13 * s); a.add(part('mara-arm', (c) => { c.add(taper([V(0, 0, 0), V(0.12, -0.05, 0), V(0.26, 0.02, 0)], 0.045, 0.028, 12, 8), '#1c1f3a', D); for (let i = -2; i < 3; i++) c.add(taper([V(0.26, 0.02, i * 0.012), V(0.33, 0.05, i * 0.03), V(0.4, 0.0, i * 0.036)], 0.013, 0.003, 8, 5), '#c4c8de', { paint: 0, rough: 0.5 }); }, M)); g.add(a); return a; });
  const mist = halo('#5a5aff', 1.5, 0.4); mist.position.y = 0.35; g.add(body, head, hairs, mist);
  U.anim = (e, dt, t) => { U.ph = U.ph ?? Math.random() * 6; const k = t * 2.2 + U.ph; o.y = 0.42 + Math.sin(k) * 0.07; o.rx = Math.sin(k * 0.7) * 0.12; o.rz = -0.16; hairs.rotation.set(0, Math.sin(t * 3 + U.ph) * 0.16, Math.sin(t * 4) * 0.08); arms.forEach((a, i) => { a.rotation.z = 0.35 + Math.sin(k + i * 2) * 0.3; }); body.rotation.y = Math.sin(k * 0.8) * 0.1; U.emit?.('mist'); };
  return g;
}

// ================================================================== NØKK
function nokk() {
  const g = figure(), M = g.userData.mat, U = g.userData, o = pose(U), W = { paint: 0, rough: 0.28, cut: 0.012, flat: 0.55 };
  const body = part('nokk-body', (c) => {
    c.add(lathe([[0.26, -0.08], [0.27, 0.08], [0.22, 0.28], [0.13, 0.42], [0.02, 0.46]], Math.PI * 2, 26), '#1f5a58', { ...W, groove: 7 });
    for (let i = 0; i < 16; i++) { const a = i * 2.4; c.add(taper([V(Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12), V(Math.cos(a) * 0.25, 0.26, Math.sin(a) * 0.25), V(Math.cos(a + 0.2) * 0.3, 0.02, Math.sin(a + 0.2) * 0.3)], 0.03, 0.012, 10, 5), ['#3f8a4a', '#2c6a3c', '#5aa04a'][i % 3], W); }
  }, M);
  const head = part('nokk-head', (c) => {
    c.add(ball(0.23, 24, 18), '#2f7a74', { scale: [1.05, 0.9, 1.15], ...W }); c.add(ball(0.17, 18, 12), '#4a9a8c', { at: [0.075, -0.07, 0], scale: [1, 0.7, 1.2], ...W });
    for (const s of [-1, 1]) { // ojos saltones de luz bajo el agua
      c.add(ball(0.088, 16, 12), '#256460', { at: [0.1, 0.145, 0.115 * s], ...W }); c.add(ball(0.072, 16, 12), '#e8ff9a', { at: [0.135, 0.155, 0.12 * s], glow: 0.28, rough: 0.06, cut: 0, flat: 0 }); c.add(ball(0.03, 10, 8), '#0a1a14', { at: [0.195, 0.155, 0.122 * s], scale: [0.6, 1.4, 0.8], cut: 0 });
      for (let i = 0; i < 3; i++) c.add(taper([V(-0.02, -0.02, 0.23 * s), V(-0.08, 0.05 - i * 0.05, 0.33 * s), V(-0.14, 0.09 - i * 0.08, 0.38 * s)], 0.022, 0.004, 8, 6), '#c4543a', W);
    }
    c.add(ball(0.12, 16, 10), '#0c2420', { at: [0.165, -0.075, 0], scale: [0.6, 0.35, 1.3], cut: 0 }); for (let i = 0; i < 7; i++) c.add(cone(0.013, 0.05, 5), '#f0f4dc', { at: [0.225 - Math.abs(i - 3) * 0.014, -0.055, (i - 3) * 0.038], rot: [Math.PI, 0, 0], ...RAW });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); if (x > 0.55) continue; c.add(taper([V(x * 0.05 - 0.04, 0.2, z * 0.08), V(x * 0.21 - 0.03, 0.12, z * 0.25), V(x * 0.27 - 0.05, -0.12, z * 0.29), V(x * 0.27 - 0.07, -0.3 - (i % 3) * 0.05, z * 0.3)], 0.03, 0.01, 12, 5), ['#2c6a3c', '#4a8a3a', '#1f5236'][i % 3], W); }
    c.add(cyl(0.085, 0.085, 0.012, 16), '#5aa04a', { at: [-0.05, 0.225, 0.02], ...W }); for (let k = 0; k < 6; k++) c.add(cone(0.024, 0.09, 5), '#ffd0e4', { at: [-0.05 + Math.cos(k * 1.047) * 0.032, 0.265, 0.02 + Math.sin(k * 1.047) * 0.032], rot: [Math.sin(k * 1.047) * 0.5, 0, -Math.cos(k * 1.047) * 0.5], cut: 0 });
  }, M, [0.06, 0.52, 0]);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(0.04, 0.33, 0.2 * s); a.add(part('nokk-arm', (c) => { c.add(taper([V(0, 0, 0), V(0.16, -0.04, 0), V(0.32, -0.02, 0)], 0.055, 0.04, 12, 9), '#2f7a74', W); c.add(ball(0.055, 12, 8), '#3a8a80', { at: [0.35, -0.02, 0], ...W }); for (let i = -1; i < 2; i++) c.add(taper([V(0.37, -0.02, i * 0.03), V(0.44, 0, i * 0.055), V(0.5, -0.03, i * 0.065)], 0.019, 0.004, 8, 6), '#4a9a8c', W); }, M)); g.add(a); return a; });
  g.add(body, head);
  U.anim = (e, dt, t) => { const s = gait(U, e, dt, 4), sw = strike(U, e, dt); o.y = -0.06 + Math.sin(t * 2.2 + U.ph) * 0.045; o.rx = Math.sin(t * 1.4) * 0.07; head.rotation.z = Math.sin(t * 1.7) * 0.06 + sw * 0.2; arms[0].rotation.z = s * 0.6 + sw * 1.1; arms[1].rotation.z = -s * 0.6 + sw * 1.1; if (U.walk > 0.5) U.emit?.('ripple'); };
  return g;
}

// ================================================================ KRAKEN
const KS = { paint: 0, rough: 0.24, cut: 0.012, flat: 0.5 }, KSEG = 8;
const krakenSeg = (M, i) => part(`kr-seg${i}`, (c) => {
  const r = 0.13 * (1 - i / (KSEG + 1.2)), r2 = 0.13 * (1 - (i + 1) / (KSEG + 1.2));
  c.add(new THREE.CylinderGeometry(r2, r, 0.2, 11, 2), '#7a2f5a', { at: [0, 0.09, 0], ...KS }); c.add(ball(r2 * 1.02, 11, 8), '#7a2f5a', { at: [0, 0.18, 0], ...KS });
  for (const z of [-1, 1]) c.add(ball(r * 0.4, 9, 6), '#f0b0cc', { at: [r * 0.8, 0.07, z * r * 0.42], scale: [0.6, 1, 1], ...KS });
}, M);
/** Tentáculo suelto que sube del suelo y golpea. */
export function makeTentacle() {
  const g = figure(), list = []; let cur = g;
  for (let i = 0; i < KSEG; i++) { const s = new THREE.Group(); s.position.y = i ? 0.178 : 0; s.add(krakenSeg(g.userData.mat, i)); cur.add(s); cur = s; list.push(s); }
  g.userData.list = list; return g;
}
function kraken() {
  const g = figure(), M = g.userData.mat, U = g.userData, P = U.parts, o = pose(U), K = { paint: 0, rough: 0.24, cut: 0.012, flat: 0.5 }, A = '#7a2f5a', B = '#a04a7a';
  const head = part('kr-head', (c) => {
    c.add(lathe([[0.34, -0.1], [0.42, 0.1], [0.46, 0.35], [0.5, 0.65], [0.42, 0.95], [0.22, 1.18], [0.02, 1.26]], Math.PI * 2, 34), A, { ...K, rot: [0, 0, 0.18], tint: (x, y, z) => (hash(Math.round(x * 11), Math.round(y * 11), Math.round(z * 11)) > 0.72 ? B : A) });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.5 + (i / 26) * 0.6, r = 0.46 - Math.max(0, y - 0.65) * 0.55; c.add(ball(0.03 + hash(i, 1, 2) * 0.035, 9, 7), i % 2 ? '#c46a94' : '#5a1f42', { at: [Math.cos(a) * r - y * 0.17, y, Math.sin(a) * r], scale: [1, 0.7, 1], ...K }); }
    for (const s of [-1, 1]) {
      c.add(ball(0.15, 20, 14), '#5a1f42', { at: [0.32, 0.4, 0.24 * s], ...K }); c.add(ball(0.125, 20, 14), '#ffe25a', { at: [0.37, 0.41, 0.26 * s], glow: 0.22, rough: 0.05, cut: 0, flat: 0 }); c.add(ball(0.06, 14, 10), '#140510', { at: [0.468, 0.41, 0.29 * s], scale: [0.5, 0.55, 1.35], cut: 0 });
      c.add(limb(0.05, 0.2), '#5a1f42', { at: [0.36, 0.55, 0.25 * s], rot: [Math.PI / 2 + 0.45 * s, 0, 0.3], ...K });
    }
    c.add(cone(0.12, 0.24, 9), '#2a1820', { at: [0.42, 0.1, 0], rot: [0, 0, -2.2], paint: 0, rough: 0.2 }); c.add(cone(0.09, 0.15, 9), '#3a222c', { at: [0.4, 0.0, 0], rot: [0, 0, -0.8], paint: 0, rough: 0.2 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.add(new THREE.TorusGeometry(0.045, 0.02, 7, 12), '#d8d0b8', { at: [Math.cos(a) * 0.44, 0.16 + (i % 3) * 0.07, Math.sin(a) * 0.44], rot: [0, -a + Math.PI / 2, 0], paint: 0, rough: 0.8 }); }
  }, M);
  const arms = [[0.36, 0.66], [0.4, -0.64], [0.0, 0.74], [-0.02, -0.74], [-0.42, 0.52], [-0.42, -0.52]].map(([x, z], n) => {
    const root = new THREE.Group(); root.position.set(x, -0.12, z); root.rotation.y = -Math.atan2(z, x) * 0.6; let cur = root; const list = [];
    for (let i = 0; i < KSEG; i++) { const s = new THREE.Group(); s.position.y = i ? 0.178 : 0; s.add(krakenSeg(M, i)); cur.add(s); cur = s; list.push(s); }
    g.add(root); return { list, n };
  });
  g.add(head); P.head = head;
  U.anim = (e, dt, t) => {
    gait(U, e, dt, 2); const sw = strike(U, e, dt), rage = e.enraged ? 1.5 : 1; o.y = Math.sin(t * 1.4) * 0.05 - 0.05; head.rotation.set(Math.sin(t * 0.9) * 0.06, 0, Math.sin(t * 1.2) * 0.05 + sw * 0.12); const p = 1 + Math.sin(t * 2.2) * 0.025; head.scale.set(p, 2 - p, p);
    for (const a of arms) a.list.forEach((s, i) => { const front = a.n < 2; s.rotation.z = (i ? 0.16 : -0.45) + Math.sin(t * 2 * rage - i * 0.55 + a.n * 1.9) * (0.1 + i * 0.025) - (front ? sw * (i < 3 ? -0.25 : 0.12) : 0); s.rotation.x = Math.cos(t * 1.6 * rage - i * 0.5 + a.n) * 0.1; });
    U.emit?.('ripple');
  };
  return g;
}

// ================================================================ DRAGÓN
function dragon() {
  const g = figure(), M = g.userData.mat, U = g.userData, P = U.parts, o = pose(U), D = { paint: 0, rough: 0.26, cut: 0.012, flat: 0.8 }, A = '#5aa4d8', B = '#3a7ab4', C = '#e4f4fc', E = '#a8dcf6';
  const spike = (c, x, y, z, h, rz, rx = 0) => c.add(new THREE.CylinderGeometry(0.003, h * 0.2, h, 5), '#d8f4ff', { at: [x, y, z], rot: [rx, 0, rz], ...ICE });
  const body = part('dr-body', (c) => {
    c.add(ball(0.3, 26, 18), A, { at: [0.08, 0.58, 0], scale: [1.25, 1.02, 0.95], ...D }); c.add(ball(0.24, 22, 16), B, { at: [-0.3, 0.52, 0], scale: [1.3, 0.95, 0.9], ...D });
    for (let i = 0; i < 7; i++) c.add(ball(0.2, 16, 8), i % 2 ? C : '#c4e4f4', { at: [0.27 - i * 0.1, 0.43 - Math.sin(i * 0.5) * 0.035, 0], scale: [0.5, 0.72, 0.85], ...D });
    for (let i = 0; i < 8; i++) spike(c, 0.32 - i * 0.12, 0.9 - Math.abs(i - 2) * 0.03, 0, 0.26 - Math.abs(i - 2) * 0.02, 0.5);
  }, M);
  const neck = new THREE.Group(); neck.position.set(0.3, 0.7, 0);
  neck.add(part('dr-neck', (c) => {
    c.add(taper([V(-0.06, -0.06, 0), V(0.16, 0.16, 0), V(0.18, 0.42, 0), V(0.32, 0.6, 0)], 0.2, 0.11, 26, 14), A, D); c.add(taper([V(0.02, -0.1, 0), V(0.225, 0.13, 0), V(0.25, 0.4, 0), V(0.36, 0.55, 0)], 0.15, 0.08, 22, 12), C, D);
    for (const [x, y] of [[0.0, 0.2], [0.04, 0.32], [0.06, 0.45], [0.13, 0.58], [0.22, 0.69]]) spike(c, x, y, 0, 0.17, 0.95);
  }, M));
  const head = new THREE.Group(); head.position.set(0.34, 0.64, 0); neck.add(head);
  head.add(part('dr-head', (c) => {
    c.add(ball(0.15, 22, 16), A, { scale: [1.15, 0.9, 1], ...D }); c.add(taper([V(0.06, 0.01, 0), V(0.23, 0, 0), V(0.38, -0.03, 0)], 0.12, 0.07, 14, 12), A, D); c.add(ball(0.065, 14, 10), E, { at: [0.385, -0.01, 0], scale: [1, 0.8, 1.15], ...D }); spike(c, 0.33, 0.1, 0, 0.12, -0.2);
    for (const s of [-1, 1]) {
      c.add(ball(0.04, 12, 10), '#ff5a3a', { at: [0.115, 0.07, 0.09 * s], glow: 0.55, cut: 0 }); c.add(ball(0.017, 8, 6), '#1a0404', { at: [0.146, 0.074, 0.1 * s], scale: [0.6, 1.6, 0.7], cut: 0 }); c.add(limb(0.026, 0.1), B, { at: [0.11, 0.118, 0.085 * s], rot: [Math.PI / 2 + 0.5 * s, 0, 0.3], ...D }); c.add(ball(0.014, 8, 6), '#14324a', { at: [0.43, 0.02, 0.034 * s], cut: 0 });
      c.add(taper([V(-0.05, 0.09, 0.07 * s), V(-0.2, 0.2, 0.13 * s), V(-0.36, 0.2, 0.17 * s), V(-0.48, 0.28, 0.17 * s)], 0.045, 0.006, 18, 8), '#e8f8ff', ICE); for (let i = 0; i < 3; i++) spike(c, -0.08, 0.02 - i * 0.05, 0.13 * s, 0.17, 1.3, 0.7 * s);
      for (let i = 0; i < 5; i++) c.add(cone(0.014, 0.065, 5), '#ffffff', { at: [0.4 - i * 0.055, -0.075, (0.045 + i * 0.01) * s], rot: [Math.PI, 0, 0], ...RAW });
    }
  }, M));
  const jaw = part('dr-jaw', (c) => { c.add(taper([V(0, 0, 0), V(0.17, -0.03, 0), V(0.32, -0.02, 0)], 0.085, 0.045, 12, 10), C, D); c.add(taper([V(0.06, 0.05, 0), V(0.2, 0.03, 0), V(0.29, 0.05, 0)], 0.03, 0.012, 8, 7), '#3a6ad8', { cut: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.add(cone(0.012, 0.055, 5), '#ffffff', { at: [0.3 - i * 0.055, 0.04, (0.026 + i * 0.011) * s], ...RAW }); }, M, [0.06, -0.09, 0]); head.add(jaw);
  const breath = halo('#8adcff', 0.6, 1.6); breath.position.set(0.5, -0.06, 0); breath.visible = false; head.add(breath);
  // Alas: dedos de hueso y membrana translúcida de hielo
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(0.05, 0.8, 0.14 * s);
    w.add(part(`dr-wing${s}`, (c) => {
      const tips = [[0.3, 0.55, 0.72], [0.02, 0.5, 1.05], [-0.32, 0.3, 1.0], [-0.55, 0.05, 0.7]], el = [0.12, 0.4, 0.3], pos = [], idx = [];
      c.add(taper([V(0, 0, 0), V(0.1, 0.2, 0.12 * s), V(el[0], el[1], el[2] * s)], 0.055, 0.035, 12, 9), B, D);
      for (const t of tips) c.add(taper([V(el[0], el[1], el[2] * s), V((el[0] + t[0]) / 2, (el[1] + t[1]) / 2 + 0.09, ((el[2] + t[2]) / 2) * s), V(t[0], t[1], t[2] * s)], 0.03, 0.007, 14, 7), E, D);
      c.add(cone(0.028, 0.14, 6), '#ffffff', { at: [el[0] + 0.05, el[1] + 0.06, el[2] * s], rot: [0, 0, -0.7], ...ICE });
      const rows = [tips[0], tips[1], tips[2], tips[3], [-0.32, -0.12, 0.02]], N = 5;
      for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, v = j / N, sag = Math.sin(u * Math.PI) * v, p = [0, 1, 2].map((q) => el[q] * (1 - v) + (rows[r][q] * (1 - u) + rows[r + 1][q] * u) * v * (1 - Math.sin(u * Math.PI) * 0.16) + 0); pos.push(p[0], p[1] - sag * 0.05, p[2] * s); }
      for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = r * (N + 1) ** 2 + i * (N + 1) + j; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setIndex(idx); m.computeVertexNormals(); c.add(m, '#4a94d0', { paint: 0, rough: 0.3, glow: 0.03, cut: 0, flat: 0.3 });
    }, M)); g.add(w); return w;
  });
  const tail = []; let cur = new THREE.Group(); cur.position.set(-0.58, 0.5, 0); g.add(cur);
  for (let i = 0; i < 7; i++) { const s = new THREE.Group(); s.position.x = i ? -0.17 : 0; s.add(part(`dr-tail${i}`, (c) => { const r = 0.165 * (1 - i / 8); c.add(ball(r, 14, 10), i % 2 ? A : B, { at: [-0.07, 0, 0], scale: [1.25, 0.95, 0.95], ...D }); spike(c, -0.08, r + 0.04, 0, 0.17 - i * 0.012, 0.6); if (i === 6) for (const z of [-1, 0, 1]) spike(c, -0.2, 0, z * 0.05, 0.26, 1.57 + z * 0.1, z * 0.5); }, M)); cur.add(s); cur = s; tail.push(s); }
  const legs = legSet('dr-leg-', [[0.24, 0.23, 0], [0.24, -0.23, 3.1], [-0.36, 0.22, 3.1], [-0.36, -0.22, 0]], M, () => (c) => { c.add(limb(0.095, 0.1), A, { at: [0, -0.06, 0], ...D }); c.add(limb(0.062, 0.12), B, { at: [0.02, -0.23, 0], ...D }); c.add(ball(0.085, 12, 9), B, { at: [0.06, -0.37, 0], scale: [1.4, 0.6, 1.1], ...D }); for (let i = -1; i < 2; i++) c.add(cone(0.022, 0.1, 5), '#ffffff', { at: [0.2, -0.385, i * 0.055], rot: [0, 0, -1.75], ...ICE }); });
  g.add(body, neck, ...legs); Object.assign(P, { head, neck });
  U.anim = (e, dt, t) => {
    const s = gait(U, e, dt, 3.4), sw = strike(U, e, dt), rage = e.enraged ? 1.4 : 1; legs.forEach((l) => { l.rotation.z = Math.sin(U.ph + l.userData.ph) * 0.45 * U.walk; });
    o.y = Math.abs(s) * 0.03; o.rx = s * 0.03; const flap = Math.sin(t * 2.6 * rage); wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * (flap * 0.32 - 0.1 - Math.max(0, sw) * 0.3); w.rotation.z = flap * 0.06; });
    neck.rotation.z = Math.sin(t * 1.5) * 0.05 + sw * 0.4; neck.rotation.y = Math.sin(t * 0.8) * 0.12; head.rotation.z = -sw * 0.55 - 0.18 - Math.sin(t * 1.5) * 0.05; jaw.rotation.z = -0.12 - (sw < -0.05 || e.slamAnim > 0 ? 0.6 : Math.max(0, sw) * 0.2);
    breath.visible = e.slamAnim > 0; breath.scale.setScalar(0.6 + (0.6 - Math.max(0, e.slamAnim || 0)) * 1.6);
    tail.forEach((q, i) => { q.rotation.y = Math.sin(t * 1.8 - i * 0.6) * 0.16; q.rotation.z = i ? 0.05 : 0.32; }); U.emit?.('frostbreath');
  };
  return g;
}

// =============================================================== GIGANTE
function gigante() {
  const g = figure(), M = g.userData.mat, U = g.userData, P = U.parts, o = pose(U), S = { paint: 0, rough: 0.42, cut: 0.018, flat: 0.92 }, A = '#7fb4d8', B = '#5a8cb8', C = '#b8dcf0';
  const shard = (c, at, rot, h, r = 0.05, col = '#dcf4ff') => c.add(new THREE.CylinderGeometry(0.004, r, h, 6), col, { at, rot, ...ICE });
  const body = part('gi-body', (c) => {
    c.add(lathe([[0.2, 0.34], [0.27, 0.42], [0.3, 0.6], [0.37, 0.8], [0.3, 0.98], [0.12, 1.05], [0.02, 1.06]], Math.PI * 2, 22), A, { ...S, scale: [0.85, 1, 1.08], tint: (x, y, z) => (hash(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9)) > 0.62 ? C : A) });
    for (const s of [-1, 1]) { c.add(ball(0.15, 14, 10), C, { at: [0.2, 0.82, 0.13 * s], scale: [0.6, 0.75, 1], ...S }); for (let i = 0; i < 3; i++) c.add(ball(0.06, 10, 8), C, { at: [0.235 - i * 0.012, 0.65 - i * 0.08, 0.065 * s], scale: [0.6, 0.7, 1], ...S }); }
    // Faldón de pieles, cinturón con calavera de troll y grietas de luz
    for (let r = 0; r < 2; r++) for (let i = 0; i < 18; i++) { const a = (i + r * 0.5) / 18 * Math.PI * 2; c.add(cone(0.07, 0.3, 5), ['#dfe6ee', '#a8b4c2', '#c4ced8'][(i + r) % 3], { at: [Math.cos(a) * 0.23, 0.36 - r * 0.07, Math.sin(a) * 0.27], rot: [Math.PI - Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25], ...FUR }); }
    c.add(ring(0.27, 0.035, 28), '#4a3424', { at: [0, 0.47, 0], scale: [0.9, 1, 1.05], paint: 0, rough: 0.6 }); c.add(ball(0.085, 14, 10), '#e8dfc8', { at: [0.27, 0.46, 0], scale: [0.7, 1, 0.9], ...RAW }); for (const s of [-1, 1]) c.add(ball(0.022, 8, 6), '#3adcff', { at: [0.32, 0.475, 0.032 * s], glow: 0.7, cut: 0 });
    for (const pts of [[[0.27, 0.92, 0.02], [0.29, 0.84, -0.04], [0.27, 0.77, 0.01]], [[0.1, 1.0, 0.24], [0.12, 0.88, 0.33], [0.06, 0.78, 0.36]], [[0.2, 0.72, -0.24], [0.17, 0.63, -0.26], [0.2, 0.57, -0.2]]]) c.add(taper(pts.map((p) => V(...p)), 0.02, 0.008, 8, 5), '#4ae0ff', { glow: 0.6, cut: 0 });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) shard(c, [-0.06 + (i % 3) * 0.08 - 0.04, 1.02 + (i % 2) * 0.05, (0.31 + (i % 3) * 0.045) * s], [(0.35 + i * 0.1) * s, 0, (i % 3 - 1) * -0.4], 0.24 + (i % 3) * 0.09, 0.055);
  }, M);
  const head = part('gi-head', (c) => {
    c.add(ball(0.19, 20, 14), A, { scale: [1, 1.05, 0.98], ...S }); c.add(limb(0.04, 0.2), B, { at: [0.155, 0.075, 0], rot: [Math.PI / 2, 0, 0], ...S }); c.add(cone(0.055, 0.16, 5), C, { at: [0.2, -0.005, 0], rot: [0, 0, -0.3], ...S });
    for (const s of [-1, 1]) { c.add(ball(0.034, 10, 8), '#3adcff', { at: [0.158, 0.03, 0.074 * s], glow: 1.0, cut: 0 }); c.add(taper([V(0, 0.13, 0.15 * s), V(-0.02, 0.2, 0.32 * s), V(0.06, 0.38, 0.4 * s), V(0.13, 0.54, 0.34 * s)], 0.07, 0.008, 20, 9), '#cfeaf8', { ...ICE, glow: 0.02 }); }
    for (let i = 0; i < 17; i++) { const a = ((i / 16) - 0.5) * 2.7, k = 1 - Math.abs(i - 8) / 11; shard(c, [Math.cos(a) * 0.145, -0.13 - k * 0.15, Math.sin(a) * 0.17], [Math.PI + Math.sin(a) * 0.12, 0, Math.cos(a) * 0.2], 0.2 + k * 0.26, 0.045, i % 2 ? '#eafaff' : '#b4e0f6'); }
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; shard(c, [Math.cos(a) * 0.14 - 0.02, 0.22, Math.sin(a) * 0.14], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], 0.18 + (i % 2) * 0.1, 0.045); }
  }, M, [0.06, 1.2, 0]);
  const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(0, 0.4, 0.15 * s); l.add(part('gi-leg', (c) => { c.add(limb(0.1, 0.12), B, { at: [0, -0.12, 0], ...S }); c.add(cyl(0.12, 0.13, 0.16, 12), '#c4ced8', { at: [0, -0.23, 0], ...FUR }); c.add(ball(0.13, 14, 10), A, { at: [0.06, -0.34, 0], scale: [1.4, 0.55, 1], ...S }); }, M)); g.add(l); return l; });
  const arm = (s) => { const a = new THREE.Group(); a.position.set(0.02, 0.93, 0.36 * s); a.add(part('gi-arm', (c) => { c.add(limb(0.105, 0.16), A, { at: [0.05, -0.13, 0], rot: [0, 0, 0.4], ...S }); c.add(limb(0.092, 0.17), A, { at: [0.2, -0.32, 0], rot: [0, 0, 0.95], ...S }); for (let i = 0; i < 7; i++) c.add(cone(0.05, 0.18, 5), i % 2 ? '#dfe6ee' : '#a8b4c2', { at: [0.23 + Math.sin(i * 0.9) * 0.05, -0.32 + Math.sin(i * 0.9) * 0.07, Math.cos(i * 0.9) * 0.1], rot: [0, 0, 2.3], ...FUR }); c.add(ball(0.115, 14, 10), C, { at: [0.33, -0.41, 0], ...S }); for (let i = -1; i < 2; i++) c.add(ball(0.05, 9, 7), C, { at: [0.42, -0.39, i * 0.065], ...S }); }, M)); g.add(a); return a; };
  const armL = arm(1), armR = arm(-1);
  const axe = part('gi-axe', (c) => {
    c.add(taper([V(0, -0.42, 0), V(0.01, 0.1, 0), V(0, 0.68, 0)], 0.035, 0.04, 14, 9), '#4a3424', RAW); for (let i = 0; i < 5; i++) c.add(ring(0.042, 0.012, 12), '#8d98a5', { at: [0, -0.1 + i * 0.05, 0], ...IRON });
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, -0.1); sh.lineTo(0.14, -0.13); sh.lineTo(0.3, -0.27); sh.lineTo(0.36, 0); sh.lineTo(0.3, 0.27); sh.lineTo(0.14, 0.1); sh.lineTo(0, 0.1); c.add(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 1 }), '#a8e4ff', { at: [0, 0.52, -0.025 * s], rot: [0, s > 0 ? 0 : Math.PI, 0], scale: s > 0 ? 1 : 0.72, ...ICE, glow: 0.07 }); }
    shard(c, [0, 0.8, 0], [0, 0, 0], 0.26, 0.055);
  }, M, [0.35, -0.42, 0]); armL.add(axe);
  g.add(body, head); Object.assign(P, { body, head });
  U.anim = (e, dt, t) => {
    const s = gait(U, e, dt, 2.1), sw = strike(U, e, dt), br = Math.sin(t * 1.5); o.y = Math.abs(Math.cos(U.ph)) * 0.05 * U.walk; o.ry = s * 0.08; o.rz = s * 0.04 - Math.max(0, -sw) * 0.3;
    legs[0].rotation.z = s * 0.5; legs[1].rotation.z = -s * 0.5; body.scale.set(1 + br * 0.012, 1, 1 + br * 0.012); head.rotation.set(0, br * 0.12, sw * 0.2); head.position.y = 1.2 + br * 0.01;
    armL.rotation.z = -s * 0.25 + 0.1 + Math.max(sw, 0) * 2 + Math.min(0, sw) * 0.8; axe.rotation.z = 0.15 - sw * 0.5; armR.rotation.z = s * 0.35 + Math.max(0, sw) * 0.8; U.emit?.('cold');
  };
  return g;
}

// ====================================================================
const MAKERS = { skogstroll: () => trollAnim(makeTroll()), trollEscudo, bergtroll, lobo, lindorm, nisse, huldra, fossegrim, mara, nokk, reyTroll, kraken, dragon, gigante };
export const makeEnemy = (type) => MAKERS[type]();
/** Escala en el tablero y altura (ya escalada) de la barra de vida. */
export const SIZE = {
  skogstroll: [1.06, 1.4], trollEscudo: [1.1, 1.45], bergtroll: [1.42, 1.85], lobo: [1.12, 1.15], lindorm: [1.12, 1.2], nisse: [0.8, 1.25], huldra: [1.05, 1.25], fossegrim: [1.05, 1.35],
  mara: [1.1, 1.85], nokk: [1.12, 1.15], reyTroll: [2.3, 3], kraken: [1.75, 2.6], dragon: [1.75, 3], gigante: [1.95, 3.4],
};
