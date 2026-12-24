// =====================================================================
//  Figuras talladas, modeladas por código. 1 casilla = 1 unidad.
//  Miran hacia +x. Cada figura es un Group con sus piezas móviles en
//  userData.parts y su material (brillo, piedra, escarcha) en userData.u.
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { makeCarved, makeFlame, makeGlow, makeFlag } from './materials.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export const FLAG = {
  se: { field: '#0a5f9e', cross: '#f7c81c' },
  no: { field: '#b80f2e', cross: '#f4f1ea', inner: '#0c2b6b' },
};

// ------------------------------------------------------------ geometrías
const lod = (n) => Math.max(5, Math.round(n * 0.74)); // detalle general de las curvas
export const ball = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, lod(w), lod(h));
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z, 3, 3, 3);
export const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, lod(n), 3);
export const ring = (r, t, n = 30) => new THREE.TorusGeometry(r, t, 6, lod(n)).rotateX(Math.PI / 2);
export const limb = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 11);
/** Pieza torneada: lista de [radio, altura]; el arco se centra en +x. */
export const lathe = (pts, arc = Math.PI * 2, n = 30) => {
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 3), lod(n), -arc / 2 + Math.PI / 2, arc);
  return g;
};
/** Tubo que se afina: cuernos, ramas, colas, arcos. */
export function taper(points, r0, r1, n = 18, sides = 9) {
  n = lod(n); sides = lod(sides);
  const c = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(c, n, 1, sides, false), p = g.attributes.position, q = V(0, 0, 0);
  for (let i = 0; i <= n; i++) {
    const k = i / n, r = typeof r1 === 'function' ? r1(k) : r0 + (r1 - r0) * k, o = c.getPointAt(k);
    for (let j = 0; j <= sides; j++) { const a = i * (sides + 1) + j; q.fromBufferAttribute(p, a).sub(o).multiplyScalar(r).add(o); p.setXYZ(a, q.x, q.y, q.z); }
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Junta piezas en una sola malla. cut = marcas de gubia (relieve),
 * flat = cuánto se notan las facetas del cuchillo.
 */
export class Carving {
  constructor() { this.list = []; }

  add(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, paint = 1, metal = 0, rough = 0.42, glow = 0, cut = 0.006, flat = 0.5, groove = 0, tint = null } = {}) {
    const m = new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), Array.isArray(scale) ? V(...scale) : V(scale, scale, scale));
    let g = geo.clone().applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    if (cut || groove) {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 26;
        let d = (hash(Math.round(x * k), Math.round(y * k), Math.round(z * k)) - 0.5) * 2 * cut;
        if (groove) d += Math.sin(Math.atan2(z - at[2], x - at[0]) * groove) * 0.011;
        p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
      }
      g.computeVertexNormals();
    }
    if (g.index) g = g.toNonIndexed();
    const P = g.attributes.position, N = g.attributes.normal, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), f = V(0, 0, 0);
    const col = new Float32Array(P.count * 3), mat = new Float32Array(P.count * 4), C = new THREE.Color(color), T = new THREE.Color();
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
      f.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
      for (let j = i; j < i + 3; j++) {
        if (flat) { const nx = N.getX(j) * (1 - flat) + f.x * flat, ny = N.getY(j) * (1 - flat) + f.y * flat, nz = N.getZ(j) * (1 - flat) + f.z * flat, l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(j, nx / l, ny / l, nz / l); }
        const k = tint ? T.set(tint(P.getX(j), P.getY(j), P.getZ(j), f)) : C;
        col.set([k.r, k.g, k.b], j * 3); mat.set([paint, metal, rough, glow], j * 4);
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', P); out.setAttribute('normal', N);
    out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
    this.list.push(out);
    return this;
  }

  geometry() { return mergeGeometries(this.list); }

  mesh(material, at = [0, 0, 0]) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = m.receiveShadow = true;
    m.position.set(...at);
    return m;
  }
}

// Las piezas iguales comparten geometría: solo se calculan una vez
const store = new Map();
export const cached = (key, make) => { if (!store.has(key)) store.set(key, make()); return store.get(key); };
export function part(key, build, material, at) {
  const m = new THREE.Mesh(cached(key, () => { const c = new Carving(); build(c); return c.geometry(); }), material);
  m.castShadow = m.receiveShadow = true;
  if (at) m.position.set(...at);
  return m;
}
export function figure() {
  const g = new THREE.Group(), mat = makeCarved();
  g.userData = { u: mat.userData.u, mat, parts: {} };
  return g;
}

export const RAW = { paint: 0, rough: 0.78 };
export const IRON = { paint: 0, metal: 1, rough: 0.36, cut: 0.004, flat: 0.25 };
export const GOLD = { paint: 0, metal: 1, rough: 0.24, cut: 0.002, flat: 0.15 };
export const ICE = { paint: 0, rough: 0.14, glow: 0.035, flat: 1, cut: 0.004 };
export const SNOW = { paint: 0, rough: 0.9, cut: 0.012, flat: 0.1 };
export const SKIN = '#e2a77c';

export function eyes(c, x, y, z, r, iris = '#120c0a', o = {}) {
  for (const s of [-1, 1]) {
    c.add(ball(r, 14, 10), o.white || '#f6efe0', { at: [x, y, z * s], rough: 0.16, cut: 0, flat: 0, glow: o.glow || 0 });
    c.add(ball(r * 0.6, 12, 8), iris, { at: [x + r * 0.56, y, z * s * 0.96], rough: 0.06, cut: 0, flat: 0 });
    c.add(ball(r * 0.17, 8, 6), '#ffffff', { at: [x + r * 1.06, y + r * 0.26, z * s * 0.96 + r * 0.16], rough: 0.05, cut: 0, flat: 0, glow: 0.12 });
  }
}

// ================================================================ ARQUERO
const BOWMAN = {
  base: { cape: '#7d1f1c', helm: '#8d98a5', trim: '#e6b13a', beard: ['#c4691f', '#b85e1b', '#d67a28'], bow: '#a35f2a', horns: true },
  fuego: { cape: '#b8321a', helm: '#c9822a', trim: '#ffd070', beard: ['#b02a12', '#9a2410', '#d0451c'], bow: '#d8641c', horns: true },
  cazador: { cape: '#dfe9f4', helm: '#e8eef5', trim: '#9fc8e8', beard: ['#e8ecf2', '#d5dce6', '#f6f8fc'], bow: '#7fd0ff', fur: true },
  triple: { cape: '#2c5a34', helm: '#35703f', trim: '#c79a3a', beard: ['#6a4326', '#5a3820', '#7d5230'], bow: '#5f8a3a', hood: true },
};

export function makeArcher(kind = 'se', variant = null) {
  const O = BOWMAN[variant || 'base'], vk = variant || 'base';
  const F = FLAG[kind], g = figure(), M = g.userData.mat, P = g.userData.parts;

  const body = part(`arc-body-${kind}-${vk}`, (c) => {
    for (const s of [-1, 1]) {
      c.add(ball(0.085), '#4a2a18', { at: [0.045, 0.06, 0.1 * s], scale: [1.35, 0.78, 0.92], paint: 0, rough: 0.6 });
      c.add(cyl(0.07, 0.075, 0.12), '#5b3621', { at: [0, 0.13, 0.1 * s], paint: 0, rough: 0.7 });
      c.add(ring(0.077, 0.018), '#d9cbb2', { at: [0, 0.19, 0.1 * s], ...SNOW });
    }
    const coat = [[0.215, 0.15], [0.25, 0.2], [0.225, 0.34], [0.185, 0.48], [0.12, 0.575], [0.02, 0.6]];
    const wrap = (o) => coat.map(([r, y]) => [r + o, y]);
    c.add(lathe(coat, Math.PI * 2, 34), F.field, { rough: 0.4, cut: 0.0025 });
    // Cruz nórdica pintada que envuelve la túnica
    c.add(lathe([[0.238, 0.335], [0.222, 0.395], [0.21, 0.445]]), F.cross, { rough: 0.38, cut: 0.002 });
    c.add(lathe(wrap(0.0125), 0.46, 8), F.cross, { rough: 0.38, cut: 0.002 });
    if (F.inner) {
      c.add(lathe([[0.2405, 0.363], [0.2265, 0.392], [0.2205, 0.417]]), F.inner, { rough: 0.38, cut: 0 });
      c.add(lathe(wrap(0.0185), 0.22, 6), F.inner, { rough: 0.38, cut: 0 });
    }
    c.add(ring(0.238, 0.034, 36), '#efe5d2', { at: [0, 0.165, 0], ...SNOW });
    c.add(ring(0.232, 0.021, 36), '#2f1a10', { at: [0, 0.285, 0], paint: 0, rough: 0.5 });
    c.add(box(0.03, 0.062, 0.075), '#e6b13a', { at: [0.244, 0.285, 0], ...GOLD });
    // Capa, cuello de piel y broches
    c.add(lathe([[0.285, 0.1], [0.262, 0.3], [0.222, 0.47], [0.13, 0.592]], 2.7, 20), O.cape, { rot: [0, Math.PI, 0], rough: 0.75, cut: 0.011, flat: 0.35 });
    for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2; c.add(ball(0.052, 10, 8), i % 2 ? '#6d4a30' : '#8a6242', { at: [Math.cos(a) * 0.128, 0.565, Math.sin(a) * 0.142], paint: 0, rough: 0.95, cut: 0.014 }); }
    for (const s of [-1, 1]) c.add(ball(0.026, 12, 8), '#e6b13a', { at: [0.15, 0.525, 0.082 * s], ...GOLD });
    // Carcaj con flechas
    c.add(cyl(0.06, 0.048, 0.34), '#6b4024', { at: [-0.25, 0.45, -0.1], rot: [0.34, 0, 0.2], ...RAW });
    c.add(ring(0.062, 0.013), '#e6b13a', { at: [-0.285, 0.6, -0.043], rot: [0.34, 0, 0.2], ...GOLD });
    for (let i = 0; i < 5; i++) {
      const x = -0.3 + Math.cos(i * 1.3) * 0.028, z = -0.02 + Math.sin(i * 1.3) * 0.03;
      c.add(cyl(0.007, 0.007, 0.16, 6), '#d6b98a', { at: [x, 0.68, z], rot: [0.34, 0, 0.2], ...RAW });
      for (const r of [0, Math.PI / 2]) c.add(box(0.004, 0.075, 0.034), i % 2 ? '#c4281e' : '#f2ead8', { at: [x - 0.011, 0.725, z + 0.014], rot: [0.34, r, 0.2], cut: 0 });
    }
  }, M);

  const head = part(`arc-head-${vk}`, (c) => {
    c.add(ball(0.175, 26, 20), SKIN, { scale: [1, 1.02, 1.02], rough: 0.48 });
    for (const s of [-1, 1]) {
      c.add(ball(0.045, 12, 10), SKIN, { at: [-0.01, -0.01, 0.176 * s], scale: [0.75, 1.15, 0.5] });
      c.add(ball(0.045, 12, 8), '#d9705a', { at: [0.133, -0.035, 0.09 * s], scale: [0.5, 0.75, 0.9], cut: 0, flat: 0 });
      c.add(limb(0.018, 0.055), '#b5611f', { at: [0.158, 0.076, 0.066 * s], rot: [Math.PI / 2 - 0.25 * s, 0, 0.1] });
    }
    c.add(ball(0.05, 16, 12), '#e08a63', { at: [0.185, -0.012, 0], scale: [1.05, 0.92, 1.08] });
    eyes(c, 0.15, 0.03, 0.07, 0.045);
    // Barba tallada en mechones y bigote
    c.add(lathe([[0.01, -0.36], [0.055, -0.3], [0.125, -0.19], [0.165, -0.07], [0.12, 0.0]], Math.PI * 1.15, 40), O.beard[0], { at: [0.028, 0, 0], groove: 15, rough: 0.6, flat: 0.62 });
    c.add(ball(0.13, 20, 14), O.beard[1], { at: [0.05, -0.12, 0], scale: [0.98, 1.1, 1.05], groove: 13, rough: 0.6 });
    for (const s of [-1, 1]) c.add(taper([V(0.186, -0.05, 0.012 * s), V(0.194, -0.074, 0.07 * s), V(0.156, -0.11, 0.137 * s), V(0.13, -0.075, 0.172 * s)], 0.034, 0.007), O.beard[2], { rough: 0.55 });
    c.add(ring(0.034, 0.012, 16), '#e6b13a', { at: [0.083, -0.285, 0], ...GOLD });
    // Yelmo de hierro con banda dorada, remaches, nasal y cuernos
    if (O.hood) {
      // Capucha en pico con pluma
      c.add(lathe([[0.222, 0.0], [0.232, 0.07], [0.2, 0.2], [0.1, 0.32], [0.01, 0.4]], Math.PI * 2, 26), O.helm, { at: [-0.02, 0.03, 0], rot: [0, 0, 0.18], rough: 0.8, cut: 0.01 });
      c.add(ring(0.226, 0.026, 26), '#24482b', { at: [-0.015, 0.06, 0], rough: 0.8 });
      c.add(taper([V(0.02, 0.1, 0.21), V(-0.09, 0.28, 0.26), V(-0.26, 0.38, 0.25)], 0.026, 0.004), '#d8321e', { scale: [1, 1, 0.95], rough: 0.6 });
      return;
    }
    if (O.fur) {
      // Gorro de piel blanca con borla
      c.add(new THREE.SphereGeometry(0.2, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2), O.helm, { at: [0, 0.055, 0], scale: [1, 1.1, 1], rough: 0.92, cut: 0.012 });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; c.add(ball(0.056, 10, 8), i % 2 ? '#ffffff' : '#dbe6f1', { at: [Math.cos(a) * 0.2, 0.066, Math.sin(a) * 0.2], ...SNOW }); }
      c.add(ball(0.068, 12, 10), '#ffffff', { at: [0, 0.31, 0], ...SNOW });
      return;
    }
    c.add(new THREE.SphereGeometry(0.198, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2), O.helm, { at: [0, 0.055, 0], scale: [1, 1.08, 1], ...IRON });
    for (const r of [0, Math.PI / 2]) c.add(new THREE.TorusGeometry(0.203, 0.017, 8, 28, Math.PI), '#e6b13a', { at: [0, 0.055, 0], rot: [0, r, 0], scale: [1, 1.08, 1], ...GOLD });
    c.add(ring(0.2, 0.027, 36), '#e6b13a', { at: [0, 0.068, 0], ...GOLD });
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; c.add(ball(0.013, 8, 6), '#c4ccd6', { at: [Math.cos(a) * 0.225, 0.068, Math.sin(a) * 0.225], ...IRON }); }
    c.add(box(0.019, 0.105, 0.036), '#8d98a5', { at: [0.21, 0.03, 0], ...IRON });
    c.add(new THREE.ConeGeometry(0.03, 0.085, 10), '#e6b13a', { at: [0, 0.298, 0], ...GOLD });
    for (const s of [-1, 1]) {
      c.add(ring(0.052, 0.014, 18), '#e6b13a', { at: [0, 0.137, 0.172 * s], rot: [1.05 * s, 0, 0], ...GOLD });
      c.add(taper([V(0, 0.12, 0.15 * s), V(0, 0.165, 0.26 * s), V(0.012, 0.262, 0.322 * s), V(0.035, 0.392, 0.3 * s)], 0.05, 0.005, 22, 12), '#eadfc4', { paint: 0, rough: 0.34, cut: 0.003, tint: (x, y) => (y > 0.31 ? '#5a4632' : y > 0.24 ? '#b9a27c' : '#eadfc4') });
    }
  }, M, [0.01, 0.72, 0]);

  // Brazo del arco (gira en el hombro)
  const bowArm = new THREE.Group();
  bowArm.position.set(0.03, 0.49, 0.17);
  bowArm.add(part(`arc-arm1-${kind}-${vk}`, (c) => {
    c.add(limb(0.058, 0.13), F.field, { at: [0.08, -0.012, 0.012], rot: [0, 0, Math.PI / 2 + 0.1] });
    c.add(cyl(0.05, 0.054, 0.1), '#5b3621', { at: [0.205, -0.02, 0.016], rot: [0, 0, Math.PI / 2], paint: 0, rough: 0.6 });
    c.add(ball(0.05, 14, 10), SKIN, { at: [0.29, -0.02, 0.016] });
    const curve = []; for (let i = 0; i <= 10; i++) { const k = i / 5 - 1; curve.push(V(0.35 - 0.17 * k * k + (Math.abs(k) > 0.8 ? 0.05 * (Math.abs(k) - 0.8) * 5 : 0), -0.02 + k * 0.38, 0.016)); }
    c.add(taper(curve, 0, (k) => 0.008 + 0.018 * Math.sin(k * Math.PI), 34, 9), O.bow, vk === 'cazador' ? { rough: 0.12, glow: 0.05, cut: 0.004 } : { ...RAW, rough: 0.4, cut: 0.002 });
    for (const y of [-0.09, 0.05]) c.add(ring(0.029, 0.011, 14), '#e6b13a', { at: [0.345, y, 0.016], ...GOLD });
  }, M));
  // Cuerda: dos tramos que se colocan cada fotograma
  const stringMat = new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 0.6 });
  const s1 = new THREE.Mesh(cached('string', () => new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5)), stringMat), s2 = s1.clone();
  bowArm.add(s1, s2);

  // Brazo que tensa, con la flecha
  const pullArm = new THREE.Group();
  pullArm.position.set(0.0, 0.49, -0.16);
  pullArm.add(part(`arc-arm2-${kind}`, (c) => {
    c.add(limb(0.058, 0.12), F.field, { at: [0.0, -0.025, -0.02], rot: [0.5, 0, 0.9] });
    c.add(limb(0.046, 0.15), F.field, { at: [0.09, -0.028, 0.115], rot: [Math.PI / 2 - 0.25, 0, -0.75] });
    c.add(ball(0.047, 14, 10), SKIN, { at: [0.15, -0.012, 0.225] });
  }, M));
  const arrow = makeArrow(M);
  arrow.position.set(0.36, 0.005, 0.262);
  pullArm.add(arrow);
  if (variant === 'triple') for (const s of [-1, 1]) { const a = arrow.clone(); a.rotation.y = s * 0.24; a.position.z += s * 0.035; pullArm.add(a); }
  if (variant === 'fuego') { const f = flame(0.2, 0.3, 'fire'); f.position.set(0.64, -0.02, 0.262); pullArm.add(f); const p = flame(0.24, 0.42, 'fire'); p.position.set(0.01, 1.0, 0); g.add(p); }

  // Bandera a la espalda
  const pole = part('arc-pole', (c) => {
    c.add(cyl(0.012, 0.015, 0.95, 8), '#8a5a34', { at: [0, 0.47, 0], ...RAW });
    c.add(new THREE.ConeGeometry(0.026, 0.07, 8), '#e6b13a', { at: [0, 0.98, 0], ...GOLD });
  }, M, [-0.27, 0.3, 0.1]);
  const cloth = new THREE.Mesh(cached('cloth', () => new THREE.PlaneGeometry(0.4, 0.25, 16, 5).translate(0.2, 0, 0)), makeFlag(kind));
  cloth.position.set(-0.27, 1.08, 0.1); cloth.rotation.y = Math.PI * 0.86; cloth.castShadow = true;

  g.add(body, head, bowArm, pullArm, pole, cloth);
  if (variant === 'cazador') g.add(part('skis', (c) => { for (const s of [-1, 1]) c.add(new THREE.BoxGeometry(0.02, 1.0, 0.06, 1, 10, 1), '#b8322a', { at: [-0.3, 0.6, 0.02 + s * 0.075], rot: [s * 0.16, 0, 0.1], rough: 0.35 }); }, M));
  Object.assign(P, { body, head, bowArm, pullArm, arrow, s1, s2 });
  g.userData.string = (pull) => {
    // Puntas del arco y mano, en coordenadas del brazo del arco
    const hand = V(0.17 - pull * 0.13, -0.02, 0.016);
    [[s1, V(0.23, 0.36, 0.016)], [s2, V(0.23, -0.4, 0.016)]].forEach(([m, tip]) => {
      const d = tip.clone().sub(hand);
      m.position.copy(hand).addScaledVector(d, 0.5); m.scale.y = d.length();
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    });
  };
  g.userData.string(0);
  return g;
}

export function makeArrow(material = makeCarved()) {
  return part('arrow', (c) => {
    c.add(cyl(0.0095, 0.0095, 0.5, 7), '#d6b98a', { rot: [0, 0, Math.PI / 2], ...RAW, cut: 0 });
    c.add(new THREE.ConeGeometry(0.027, 0.085, 4), '#dfe6ee', { at: [0.285, 0, 0], rot: [0, 0, -Math.PI / 2], ...IRON });
    for (const r of [0, Math.PI / 2]) c.add(box(0.1, 0.052, 0.004), '#c4281e', { at: [-0.2, 0, 0], rot: [r, 0, 0], cut: 0 });
  }, material);
}

/** Llama suelta para antorchas, flechas y fuegos. */
export function flame(w, h, colors = 'fire') {
  const f = new THREE.Mesh(cached('flame-plane', () => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), makeFlame(Math.random() * 20, colors));
  f.scale.set(w, h, 1); f.renderOrder = 3; f.userData.h = h; f.castShadow = false;
  return f;
}
export function halo(color, size, power = 0.5) {
  const m = new THREE.Mesh(cached('quad', () => new THREE.PlaneGeometry(1, 1)), makeGlow(color, power));
  m.scale.setScalar(size); m.renderOrder = 2;
  return m;
}

// ================================================================ HOGUERA
export const FIRE_LIGHT = { base: '#ff6a1c', runica: '#3a8cff', infernal: '#ff2408', aurora: '#2cffa0' };
export function makeFire(variant = null) {
  const g = figure(), M = g.userData.mat, set = { runica: 'rune', infernal: 'hell', aurora: 'aurora' }[variant] || 'fire';
  g.add(part('fire-base', (c) => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2, s = 0.8 + hash(i, 2, 1) * 0.5;
      c.add(new THREE.DodecahedronGeometry(0.085, 1), i % 2 ? '#6d747d' : '#868d95', { at: [Math.cos(a) * 0.34, 0.05, Math.sin(a) * 0.34], rot: [i, i * 2, 0], scale: [s, s * 0.85, s], paint: 0, rough: 0.9, cut: 0.012, flat: 0.8 });
      if (i % 3 === 0) c.add(ball(0.06, 10, 8), '#eef4fb', { at: [Math.cos(a) * 0.36, 0.115, Math.sin(a) * 0.36], scale: [1.2, 0.4, 1], ...SNOW });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, at = [Math.cos(a) * 0.11, 0.19, Math.sin(a) * 0.11], rot = [Math.sin(a) * -0.72, 0, Math.cos(a) * 0.72];
      c.add(cyl(0.042, 0.052, 0.44, 9), '#4a2c1a', { at, rot, paint: 0, rough: 0.95, cut: 0.012, flat: 0.75, tint: (x, y) => (y > 0.25 ? '#20120b' : '#5a3520') });
    }
    // Brasas al rojo
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.03 + (i / 22) * 0.2; c.add(new THREE.IcosahedronGeometry(0.036, 0), i % 3 ? '#ff4a0c' : '#ffa02a', { at: [Math.cos(a) * r, 0.05 + (i % 4) * 0.012, Math.sin(a) * r], rot: [i, i, i], glow: 0.35 + (i % 3) * 0.3, flat: 1 }); }
  }, M));
  const plane = cached('flame-plane', () => new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0));
  const flames = [[0, 0, 0.7, 1.06, 0], [0.1, 0.07, 0.42, 0.66, 5], [-0.11, 0.05, 0.4, 0.58, 11]].map(([x, z, w, h, s]) => {
    const f = new THREE.Mesh(plane, makeFlame(s + Math.random() * 9, set));
    f.position.set(x, 0.06, z); f.scale.set(w, h, 1); f.renderOrder = 3; f.userData.h = h;
    g.add(f); return f;
  });
  const glow = new THREE.Mesh(cached('quad', () => new THREE.PlaneGeometry(1, 1)), makeGlow({ rune: '#1c6cff', hell: '#ff1400', aurora: '#12e88a' }[set] || '#ff4a0c', 0.24));
  glow.position.y = 0.4; glow.scale.setScalar(2.3); glow.renderOrder = 2;
  g.add(glow);
  const orbit = new THREE.Group(); orbit.position.y = 0.55; g.add(orbit);
  if (variant === 'runica') for (let i = 0; i < 3; i++) {
    const s = part(`rune-chip${i}`, (c) => { c.add(new THREE.BoxGeometry(0.05, 0.19, 0.13, 1, 4, 3), '#56657d', { paint: 0, rough: 0.9, cut: 0.008, flat: 0.8 }); runes(c, [i], 0.028, 0, 0, 0.055, '#6ab8ff'); }, M);
    s.position.set(Math.cos(i * 2.094) * 0.47, 0, Math.sin(i * 2.094) * 0.47); s.rotation.y = -i * 2.094; orbit.add(s);
  }
  if (variant === 'aurora') for (let i = 0; i < 4; i++) { const h = halo(i % 2 ? '#a06aff' : '#4fffb0', 0.3, 2); h.position.set(Math.cos(i * 1.57) * 0.45, (i % 2) * 0.2, Math.sin(i * 1.57) * 0.45); orbit.add(h); }
  if (variant === 'infernal') g.add(part('brazier', (c) => {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, x = Math.cos(a), z = Math.sin(a); c.add(taper([V(x * 0.3, 0.05, z * 0.3), V(x * 0.46, 0.25, z * 0.46), V(x * 0.42, 0.55, z * 0.42), V(x * 0.28, 0.72, z * 0.28)], 0.052, 0.006), '#2a2226', { ...IRON, rough: 0.5 }); }
    c.add(ring(0.42, 0.03, 30), '#3a2c2c', { at: [0, 0.2, 0], ...IRON });
  }, M));
  Object.assign(g.userData.parts, { flames, glow, orbit });
  return g;
}

// ================================================================== MURO
export function shieldInto(c, kind, at, rot, r, variant = null) {
  const F = variant === 'hierro' ? { field: '#7f8b99', cross: '#e6b13a' } : variant === 'hielo' ? { field: '#7cc4f0', cross: '#eefaff' } : FLAG[kind], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), inv = q.clone().invert(), o = V(...at), p = V(0, 0, 0);
  const local = (x, y, z) => p.set(x, y, z).sub(o).applyQuaternion(inv);
  const dome = new THREE.CircleGeometry(r, 72).toNonIndexed();
  // Disco con anillos para que la cruz pintada salga nítida
  const rings = new THREE.RingGeometry(0.001, r, 64, 18); dome.dispose();
  const P = rings.attributes.position;
  for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getY(i)) / r, plank = Math.abs(((P.getX(i) / r * 3.5 + 10) % 1) - 0.5); P.setZ(i, 0.085 * (1 - d * d) * (r / 0.36) - (plank > 0.455 ? 0.007 : 0)); }
  rings.computeVertexNormals(); rings.rotateY(Math.PI / 2);
  c.add(rings, '#fff', { at, rot, cut: 0.0015, flat: 0.2, rough: 0.4, tint: (x, y, z) => {
    const l = local(x, y, z), a = Math.abs(l.z + r * 0.16), b = Math.abs(l.y), w = Math.min(a, b);
    return F.inner && w < r * 0.075 ? F.inner : w < r * 0.16 ? F.cross : F.field;
  } });
  const put = (geo, col, x, y, z, rr, opt) => { const v = V(x, y, z).applyQuaternion(q).add(o); c.add(geo.clone().applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rr))).applyQuaternion(q), col, { at: [v.x, v.y, v.z], ...opt }); };
  put(new THREE.TorusGeometry(r, 0.03, 7, 38), '#8d98a5', 0, 0, 0, [0, Math.PI / 2, 0], IRON);
  put(new THREE.CylinderGeometry(r * 0.99, r * 0.99, 0.02, 40), '#7a4c2a', -0.015, 0, 0, [0, 0, Math.PI / 2], RAW);
  put(new THREE.SphereGeometry(r * 0.24, 22, 12), '#aab4c0', 0.075 * (r / 0.36), 0, 0, [0, 0, 0], IRON);
  put(new THREE.TorusGeometry(r * 0.25, 0.013, 8, 26), '#e6b13a', 0.085 * (r / 0.36), 0, 0, [0, Math.PI / 2, 0], GOLD);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; put(ball(0.0135, 8, 6), '#e6b13a', 0.026, Math.cos(a) * r, Math.sin(a) * r, [0, 0, 0], GOLD); }
}

/** Trazos de runas en relieve luminoso sobre la cara +x. */
export function runes(c, list, x, y, z, s, color, glow = 0.55) {
  const R = [[[0, -1, 0, 1], [0, 0.2, 0.7, 1], [0, 0.2, -0.7, 1]], [[-0.5, -1, -0.5, 1], [-0.5, 1, 0.5, 0.3], [0.5, 0.3, -0.5, -0.1], [-0.3, 0, 0.55, -1]], [[-0.5, -1, 0.5, 0.2], [0.5, -1, -0.5, 0.2], [-0.5, 0.2, 0, 1], [0.5, 0.2, 0, 1]], [[0, -1, 0, 1], [0, 1, 0.6, 0.4], [0, 0.35, 0.6, -0.25]], [[-0.4, -1, -0.4, 1], [0.4, -1, 0.4, 1], [-0.4, 0.4, 0.4, -0.3]]];
  list.forEach((n, i) => R[n % R.length].forEach(([z0, y0, z1, y1]) => {
    const dz = (z1 - z0) * s, dy = (y1 - y0) * s;
    c.add(new THREE.BoxGeometry(0.012, Math.hypot(dz, dy) + s * 0.16, s * 0.2), color, { at: [x, y - i * s * 2.7 + ((y0 + y1) / 2) * s, z - ((z0 + z1) / 2) * s], rot: [Math.atan2(-dz, dy), 0, 0], glow, cut: 0, flat: 1 });
  }));
}

export function makeWall(kind = 'se', variant = null) {
  const g = figure(), M = g.userData.mat, other = kind === 'se' ? 'no' : 'se', ice = variant === 'hielo', iron = variant === 'hierro';
  // Empalizada
  g.add(part(`wall-logs-${variant}`, (c) => {
    if (ice) {
      // Muralla de cristales de hielo
      for (let i = 0; i < 15; i++) { const z = -0.42 + (i % 8) * 0.12, h = 0.6 + hash(i, 4, 2) * 0.55, x = -0.1 - (i > 7 ? 0.13 : 0); c.add(new THREE.CylinderGeometry(0.015, 0.085, h, 6, 2), i % 3 ? '#8fd4ff' : '#d8f4ff', { at: [x, h / 2, z], rot: [(hash(i, 1, 1) - 0.5) * 0.4, i, 0.1 + hash(i, 2, 2) * 0.14], paint: 0, rough: 0.14, glow: 0.035, flat: 1, cut: 0.004 }); }
      return;
    }
    for (let i = 0; i < 6; i++) {
      const z = -0.38 + i * 0.152, h = 0.72 + hash(i, 1, 4) * 0.16;
      c.add(cyl(0.072, 0.08, h, 10), iron ? '#6d7885' : '#6f4426', { at: [-0.12, h / 2, z], rot: [0, i, 0.04 * (i % 2 ? 1 : -1)], ...(iron ? IRON : RAW), cut: 0.01, flat: 0.7 });
      c.add(new THREE.ConeGeometry(0.073, iron ? 0.24 : 0.16, 10), iron ? '#e6b13a' : '#c79a63', { at: [-0.12, h + 0.075, z], ...(iron ? GOLD : RAW), flat: 0.8 });
      if (!iron) c.add(ball(0.062, 10, 8), '#eef4fb', { at: [-0.135, h + 0.045, z], scale: [1.1, 0.55, 1.1], ...SNOW });
    }
    if (variant === 'espinas') {
      for (let i = 0; i < 17; i++) { const z = -0.42 + (i % 6) * 0.165 + (i > 5 ? 0.07 : 0), y = 0.16 + Math.floor(i / 6) * 0.25; c.add(new THREE.ConeGeometry(0.03, 0.42, 7), '#b9c4d0', { at: [0.2, y, z], rot: [(hash(i, 1, 2) - 0.5) * 0.5, 0, -Math.PI / 2 + 0.2 * (hash(i, 3, 3) - 0.2)], ...IRON }); }
      for (const s of [0, 1]) c.add(taper([V(0.04, 0.1, -0.46), V(0.12, 0.5 - s * 0.2, -0.2), V(0.1, 0.25 + s * 0.3, 0.12), V(0.06, 0.68 - s * 0.3, 0.46)], 0.026, 0.012, 24), '#3f6a26', { paint: 0, rough: 0.95 });
    }
    for (const y of [0.27, 0.56]) c.add(cyl(0.024, 0.024, 0.94, 8), '#b99a6a', { at: [-0.045, y, 0], rot: [Math.PI / 2, 0, 0], ...RAW, groove: 9 });
    for (const s of [-1, 1]) c.add(cyl(0.032, 0.036, 0.72, 8), '#6f4426', { at: [-0.32, 0.27, 0.27 * s], rot: [0, 0, -0.75], ...RAW });
  }, M));
  const shields = [
    [`sh-a-${other}`, other, [0.03, 0.55, -0.23], [0.12, 0.1, -0.06], 0.265],
    [`sh-b-${other}`, other, [0.05, 0.5, 0.27], [-0.15, -0.12, -0.04], 0.245],
    [`sh-c-${kind}`, kind, [0.14, 0.4, 0.02], [0.05, -0.05, 0.1], 0.36],
  ].map(([key, k, at, rot, r]) => { const m = part(`${key}-${variant}`, (c) => shieldInto(c, k, [0, 0, 0], rot, r, variant), M, at); if (variant === 'espinas') m.scale.setScalar(0.72); g.add(m); return m; });
  g.userData.parts.shields = shields;
  return g;
}

// ================================================================= TROLL
export function makeTroll(o = {}) {
  const g = figure(), M = g.userData.mat, P = g.userData.parts, k = o.key || 'troll';
  const skin = o.skin || '#6f8a45', dark = o.dark || '#56703a', furs = o.fur || ['#6d4a2e', '#523420', '#7d5a3a'], fist = o.fist || '#7d9850';
  const hair = o.hair || ['#3f6224', '#547c30', '#2f4d1c'];
  const body = part(`${k}-body`, (c) => {
    o.body?.(c);
    c.add(ball(0.27, 26, 20), skin, { at: [0, 0.4, 0], scale: [1.02, 1.0, 1.04], rough: 0.6, cut: 0.012, flat: 0.62 });
    c.add(ball(0.215, 22, 16), o.belly || '#a9b472', { at: [0.098, 0.37, 0], scale: [0.9, 1, 0.98], rough: 0.6, cut: 0.009 });
    c.add(ball(0.018, 8, 6), '#3f4f28', { at: [0.293, 0.345, 0], cut: 0 });
    // Chaleco de piel: mechones superpuestos, abierto por delante
    for (let row = 0; row < 4; row++) for (let i = 0; i < 17; i++) {
      const a = 0.62 + ((i + (row % 2) * 0.5) / 17) * (Math.PI * 2 - 1.24), r = [0.17, 0.235, 0.268, 0.272][row];
      c.add(new THREE.ConeGeometry(0.052, 0.17, 6), furs[(i + row) % 3], { at: [Math.cos(a) * r, 0.63 - row * 0.092, Math.sin(a) * r * 1.03], rot: [Math.sin(a) * -0.32 + Math.PI, 0, Math.cos(a) * -0.32], paint: 0, rough: 0.95, cut: 0.008, flat: 0.8 });
    }
    c.add(ring(0.262, 0.024, 30), '#2f1a10', { at: [0, 0.265, 0], paint: 0, rough: 0.55 });
    // Cinturón con huesos y hebilla
    for (const z of [-0.12, 0.13]) c.add(limb(0.015, 0.085), '#e9dfc6', { at: [0.25, 0.215, z], rot: [0.2, 0, 0.2], ...RAW });
    c.add(cyl(0.048, 0.048, 0.02, 14), '#b8873a', { at: [0.272, 0.265, 0], rot: [0, 0, Math.PI / 2], ...GOLD });
    c.add(taper([V(-0.2, 0.26, 0), V(-0.36, 0.16, 0.05), V(-0.46, 0.22, 0.02), V(-0.5, 0.38, -0.05)], 0.05, 0.017), skin, { rough: 0.6 });
    for (let i = 0; i < 9; i++) c.add(new THREE.ConeGeometry(0.026, 0.16, 5), hair[i % 2], { at: [-0.5 + Math.cos(i) * 0.018, 0.45, -0.055 + Math.sin(i) * 0.018], rot: [Math.sin(i * 0.7) * 0.5, 0, Math.cos(i * 0.7) * 0.5], paint: 0, rough: 0.95, flat: 0.8 });
  }, M);

  const head = part(`${k}-head`, (c) => {
    o.head?.(c);
    c.add(ball(0.215, 26, 20), skin, { scale: [1, 0.92, 1.1], rough: 0.58, cut: 0.012, flat: 0.62 });
    c.add(ball(0.13, 18, 14), skin, { at: [0.09, -0.085, 0], scale: [1.05, 0.72, 1.35], rough: 0.58 });
    // Narizota con verruga, ceño y ojos que brillan
    c.add(taper([V(0.17, 0.045, 0), V(0.265, 0.02, 0), V(0.335, -0.045, 0)], 0, (k) => 0.05 + 0.052 * Math.sin(k * 2.1), 16, 14), o.nose || '#8a9a55', { rough: 0.5 });
    c.add(ball(0.098, 18, 14), o.nose || '#93a05c', { at: [0.325, -0.038, 0], scale: [0.95, 0.9, 1.08], rough: 0.5 });
    c.add(ball(0.02, 8, 6), '#c08a5a', { at: [0.365, 0.03, 0.045], cut: 0 });
    for (const s of [-1, 1]) c.add(ball(0.02, 8, 6), '#2c3518', { at: [0.39, -0.085, 0.036 * s], cut: 0 });
    c.add(limb(0.042, 0.23), dark, { at: [0.168, 0.105, 0], rot: [Math.PI / 2, 0, 0.25], cut: 0.011, flat: 0.8 });
    eyes(c, 0.186, 0.045, 0.092, 0.042, '#1a0d05', { white: o.eye || '#ffcf4a', glow: o.eyeGlow ?? 0.1 });
    c.add(ball(0.095, 16, 10), '#2a100c', { at: [0.158, -0.127, 0], scale: [0.62, 0.32, 1.35], cut: 0 });
    for (const s of [-1, 1]) c.add(new THREE.ConeGeometry(0.022, 0.1, 7), '#f0e6cc', { at: [0.222, -0.088, 0.084 * s], rot: [0.12 * s, 0, -0.15], ...RAW, rough: 0.35 });
    for (const s of [-1, 1]) {
      c.add(taper([V(-0.01, 0.02, 0.2 * s), V(-0.045, 0.055, 0.34 * s), V(-0.1, 0.0, 0.47 * s)], 0, (k) => 0.062 * Math.sin(0.55 + k * 2.55) + 0.004, 16, 10), skin, { scale: [0.62, 1, 1], rough: 0.58, flat: 0.6 });
      c.add(ring(0.028, 0.007, 14), '#e6b13a', { at: [-0.055, -0.035, 0.4 * s], rot: [Math.PI / 2, 0, 0], ...GOLD });
    }
    // Melena de musgo, ramas y setas
    for (let i = 0; i < 46; i++) {
      const a = i * 2.399, k = Math.sqrt(i / 46), r = k * 0.215, x = -0.035 + Math.cos(a) * r * 0.95, z = Math.sin(a) * r * 1.12;
      if (x > 0.13) continue;
      c.add(new THREE.ConeGeometry(0.04, 0.16, 5), hair[i % 3], { at: [x, 0.19 - k * k * 0.15, z], rot: [z * 3.4, 0, -x * 3.6], paint: 0, rough: 1, cut: 0.008, flat: 0.85 });
    }
    c.add(taper([V(-0.03, 0.16, 0.06), V(-0.05, 0.32, 0.1), V(-0.02, 0.43, 0.17)], 0.019, 0.005), '#5a3a24', RAW);
    c.add(taper([V(-0.047, 0.3, 0.095), V(-0.1, 0.36, 0.07), V(-0.11, 0.42, 0.075)], 0.012, 0.004), '#5a3a24', RAW);
    c.add(cyl(0.013, 0.016, 0.07, 8), '#efe4cc', { at: [-0.06, 0.245, -0.1], ...RAW });
    c.add(new THREE.SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#c4281e', { at: [-0.06, 0.27, -0.1], rough: 0.3 });
    for (let i = 0; i < 5; i++) c.add(ball(0.009, 6, 5), '#fff6e6', { at: [-0.06 + Math.cos(i * 1.4) * 0.032, 0.302, -0.1 + Math.sin(i * 1.4) * 0.032], cut: 0 });
  }, M, [0.1, 0.76, 0]);

  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(0, 0.24, 0.125 * s);
    l.add(part(`${k}-leg`, (c) => {
      c.add(limb(0.078, 0.08), dark, { at: [0, -0.07, 0], rough: 0.6 });
      c.add(ball(0.105, 16, 12), skin, { at: [0.055, -0.185, 0], scale: [1.5, 0.55, 1.02], rough: 0.6 });
      for (let i = -1; i < 2; i++) { c.add(ball(0.037, 10, 8), skin, { at: [0.19, -0.195, i * 0.058] }); c.add(ball(0.019, 8, 6), '#d8caa2', { at: [0.217, -0.183, i * 0.058], rough: 0.3 }); }
    }, M));
    return l;
  });
  const arm = (s) => {
    const a = new THREE.Group(); a.position.set(0.02, 0.57, 0.245 * s);
    a.add(part(`${k}-arm`, (c) => {
      c.add(limb(0.07, 0.14), skin, { at: [0.045, -0.09, 0], rot: [0, 0, 0.45], rough: 0.6 });
      c.add(limb(0.062, 0.13), skin, { at: [0.165, -0.21, 0], rot: [0, 0, 1.05], rough: 0.6 });
      c.add(ring(0.071, 0.019, 18), '#4a2a18', { at: [0.2, -0.228, 0], rot: [0, 0, 1.05], paint: 0 });
      c.add(ball(0.088, 16, 12), fist, { at: [0.275, -0.265, 0], rough: 0.6 });
      for (let i = -1; i < 2; i++) c.add(ball(0.038, 10, 8), fist, { at: [0.345, -0.25, i * 0.05] });
    }, M));
    return a;
  };
  const armL = arm(1), armR = arm(-1);
  const club = part(`${k}-club`, o.weapon || ((c) => {
    c.add(taper([V(0, -0.16, 0), V(0.005, 0.1, 0), V(0.0, 0.34, 0.01), V(-0.02, 0.56, 0)], 0, (k) => 0.03 + 0.085 * k * k + (k > 0.93 ? -0.05 : 0), 22, 11), '#7a4c2a', { ...RAW, cut: 0.013, flat: 0.8 });
    c.add(ball(0.1, 14, 10), '#7a4c2a', { at: [-0.02, 0.545, 0], scale: [1, 0.6, 1], ...RAW });
    for (let i = 0; i < 11; i++) { const a = i * 2.4, y = 0.3 + (i % 4) * 0.075, r = 0.062 + (y - 0.3) * 0.17; c.add(new THREE.ConeGeometry(0.019, 0.085, 6), '#c4ccd6', { at: [-0.008 + Math.cos(a) * (r + 0.03), y, Math.sin(a) * (r + 0.03)], rot: [Math.sin(a) * Math.PI / 2, 0, -Math.cos(a) * Math.PI / 2], ...IRON }); }
    c.add(ring(0.06, 0.015, 18), '#8d98a5', { at: [0, 0.23, 0], ...IRON });
  }), M, [0.285, -0.26, 0]);
  club.rotation.z = -0.5;
  armL.add(club);
  g.add(body, head, ...legs, armL, armR);
  Object.assign(P, { body, head, legs, armL, armR, club });
  return g;
}

// ================================================================ CUERVO
export function makeRaven(kind = 'se') {
  const g = figure(), M = g.userData.mat;
  const pole = part('rv-pole', (c) => {
    c.add(cyl(0.026, 0.034, 1.16, 10), '#8a5a34', { at: [0, 0.58, 0], ...RAW });
    c.add(ball(0.045, 14, 10), '#e6b13a', { at: [0, 1.18, 0], ...GOLD });
    c.add(ball(0.12, 12, 8), '#eef4fb', { at: [0, 0.02, 0], scale: [1.3, 0.5, 1.3], ...SNOW });
  }, M);
  const cloth = new THREE.Mesh(cached('cloth-b', () => new THREE.PlaneGeometry(0.56, 0.35, 18, 6).translate(0.28, 0, 0)), makeFlag(kind));
  cloth.position.set(0.025, 0.94, 0); cloth.castShadow = true;
  const bird = new THREE.Group(); bird.position.set(0, 1.2, 0);
  const K = { rough: 0.25, cut: 0.005, flat: 0.6 };
  bird.add(part('rv-body', (c) => {
    c.add(ball(0.1, 20, 14), '#191c28', { at: [0, 0.12, 0], scale: [1.35, 1, 0.9], rot: [0, 0, 0.5], ...K });
    c.add(ball(0.066, 18, 12), '#1f2333', { at: [0.115, 0.23, 0], ...K });
    c.add(taper([V(0.16, 0.238, 0), V(0.22, 0.238, 0), V(0.262, 0.212, 0)], 0.029, 0.004), '#e6a83a', { ...GOLD, rough: 0.35 });
    for (const s of [-1, 1]) { c.add(ball(0.014, 8, 6), '#ffc83a', { at: [0.158, 0.25, 0.043 * s], glow: 0.35, cut: 0 }); c.add(cyl(0.007, 0.007, 0.06, 6), '#c4882a', { at: [0.01, 0.02, 0.035 * s], ...GOLD }); }
    for (let i = -1; i < 2; i++) c.add(box(0.17, 0.012, 0.04), '#141722', { at: [-0.17, 0.03, i * 0.026], rot: [0, i * 0.15, 0.55], ...K });
  }, M));
  const wings = [-1, 1].map((s) => {
    const w = part(`rv-wing${s}`, (c) => { for (let i = 0; i < 6; i++) c.add(box(0.2 - i * 0.018, 0.013, 0.055), i % 2 ? '#161926' : '#232840', { at: [-0.06 - i * 0.012, 0.0, (0.03 + i * 0.042) * s], rot: [0, 0.1 * i * s, 0], ...K }); }, M, [0.02, 0.155, 0.055 * s]);
    bird.add(w); return w;
  });
  g.add(pole, cloth, bird);
  Object.assign(g.userData.parts, { bird, wings, cloth });
  return g;
}

// ================================================================= BRASA
export function makeEmber() {
  const g = figure();
  const core = part('ember', (c) => {
    c.add(new THREE.IcosahedronGeometry(0.105, 0), '#ff7a1a', { glow: 0.75, flat: 1, cut: 0.012 });
    c.add(new THREE.IcosahedronGeometry(0.07, 0), '#ffd060', { glow: 1.1, flat: 1, scale: [1.12, 1.6, 1.12] });
  }, g.userData.mat);
  const glow = new THREE.Mesh(cached('quad', () => new THREE.PlaneGeometry(1, 1)), makeGlow('#ff5a08', 0.62));
  glow.renderOrder = 4; core.scale.setScalar(1.5);
  const fire = flame(0.52, 0.8); fire.position.y = -0.2; fire.renderOrder = 5;
  g.add(core, glow, fire);
  g.userData.parts = { core, glow, fire };
  return g;
}

// ============================================================= ESCENARIO
export function treeGeometry(seed) {
  const c = new Carving();
  c.add(cyl(0.05, 0.08, 0.4, 8), '#4a2e1c', { at: [0, 0.2, 0], ...RAW });
  for (let i = 0; i < 5; i++) {
    const r = 0.46 - i * 0.082, y = 0.36 + i * 0.27;
    const cone = new THREE.ConeGeometry(r, 0.46, 13, 3);
    c.add(cone, '#1f4632', { at: [0, y + 0.1, 0], rot: [0.03 * (i % 2 ? 1 : -1), i + seed, 0], paint: 0, rough: 0.9, cut: 0.03, flat: 0.85, tint: (x, yy, z) => (yy > y + 0.17 ? '#dce8f3' : hash(Math.round(x * 9), Math.round(z * 9), seed) > 0.62 ? '#c6d8e8' : i % 2 ? '#1c4130' : '#26533a') });
  }
  return c.geometry();
}

export function mountainGeometry(seed) {
  const g = new THREE.ConeGeometry(4.2, 5.2, 26, 12).toNonIndexed(), i0 = new THREE.ConeGeometry(4.2, 5.2, 26, 12);
  g.dispose();
  const p = i0.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (2.6 - y) / 5.2, a = Math.atan2(z, x);
    const d = 1 + (Math.sin(a * 3 + seed) * 0.22 + Math.sin(a * 7 + seed * 2 + y * 2) * 0.13 + (hash(Math.round(a * 9), Math.round(y * 5), seed) - 0.5) * 0.3) * k;
    p.setXYZ(i, x * d, y + (hash(Math.round(x * 3), Math.round(z * 3), seed) - 0.5) * 0.34 * k, z * d);
  }
  i0.computeVertexNormals();
  const c = new Carving();
  c.add(i0, '#fff', { at: [0, 2.6, 0], paint: 0, rough: 0.9, cut: 0, flat: 0.95, tint: (x, y, z, n) => (n.y > 0.52 + hash(Math.round(x * 4), Math.round(y * 4), 3) * 0.16 || y > 4.2 ? '#cfdeee' : hash(Math.round(x * 5), Math.round(y * 6), 1) > 0.5 ? '#2c3a52' : '#38485f') });
  return c.geometry();
}

/** Gran salón: iglesia de madera de tejados escalonados con cabezas de dragón. */
export function makeHall() {
  const g = figure(), c = new Carving();
  const roof = (y, w, h, d) => {
    for (const s of [-1, 1]) {
      const len = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
      for (let r = 0; r < 5; r++) for (let i = 0; i < Math.round(d / 0.2); i++) {
        const k = (r + 0.5) / 5, x = s * (w / 2) * (1 - k), yy = y + h * k;
        c.add(new THREE.BoxGeometry(len / 4.2, 0.045, 0.19), (i * 7 + r * 3) % 5 ? '#33221a' : '#48301f', { at: [x, yy + 0.03, -d / 2 + 0.1 + i * 0.2], rot: [0, 0, -s * (ang - 0.06)], ...RAW, cut: 0.004, flat: 0.9 });
      }
      c.add(new THREE.BoxGeometry(len * 0.92, 0.07, d * 0.97, 8, 1, 12), '#e8f0f8', { at: [s * w * 0.235, y + h * 0.56 + 0.07, 0], rot: [0, 0, -s * ang], ...SNOW, cut: 0.03 });
    }
    // Cabezas de dragón en los extremos del caballete
    for (const e of [-1, 1]) {
      c.add(taper([V(0, y + h, e * d * 0.46), V(0, y + h + 0.18, e * (d / 2 + 0.14)), V(0, y + h + 0.46, e * (d / 2 + 0.2)), V(0, y + h + 0.54, e * (d / 2 + 0.42))], 0, (k) => 0.07 - k * 0.035, 22, 10), '#a8742f', { ...RAW, rough: 0.5 });
      c.add(new THREE.ConeGeometry(0.05, 0.2, 8), '#a8742f', { at: [0, y + h + 0.53, e * (d / 2 + 0.5)], rot: [e * Math.PI / 2, 0, 0], ...RAW });
      c.add(ball(0.018, 8, 6), '#ffb030', { at: [0.035, y + h + 0.58, e * (d / 2 + 0.4)], glow: 0.8, cut: 0 });
    }
  };
  // Muros de tablones con columnas, puerta y ventanas encendidas
  for (let i = 0; i < 28; i++) c.add(new THREE.BoxGeometry(0.13, 1.5, 0.185, 1, 5, 1), i % 3 ? '#4d3220' : '#5d3e27', { at: [1.02, 0.75, -2.55 + i * 0.189], ...RAW, cut: 0.008, flat: 0.9 });
  for (let i = 0; i < 6; i++) {
    const z = -2.55 + i * 1.02;
    c.add(cyl(0.085, 0.1, 1.55, 12), '#7a4c2a', { at: [1.14, 0.77, z], ...RAW, groove: 7 });
    for (const y of [0.22, 1.36]) c.add(ring(0.11, 0.025, 18), '#c4281e', { at: [1.14, y, z], rough: 0.45 });
  }
  for (const z of [-1.53, 1.53]) {
    c.add(new THREE.BoxGeometry(0.04, 0.42, 0.34), '#ffa23a', { at: [1.085, 0.86, z], glow: 0.42, cut: 0, flat: 1 });
    for (const dz of [-0.09, 0.09]) c.add(box(0.06, 0.46, 0.028), '#33221a', { at: [1.11, 0.86, z + dz], ...RAW });
    c.add(box(0.06, 0.028, 0.4), '#33221a', { at: [1.11, 0.86, z], ...RAW });
  }
  c.add(new THREE.BoxGeometry(0.08, 1.15, 0.86, 1, 4, 5), '#6b3a1e', { at: [1.12, 0.57, 0], ...RAW, flat: 0.9 });
  c.add(new THREE.TorusGeometry(0.46, 0.055, 10, 26, Math.PI), '#b8873a', { at: [1.16, 0.98, 0], rot: [0, Math.PI / 2, 0], ...RAW });
  for (const z of [-0.2, 0.2]) c.add(new THREE.TorusGeometry(0.07, 0.014, 8, 20), '#8d98a5', { at: [1.18, 0.6, z], rot: [0, Math.PI / 2, 0], ...IRON });
  roof(1.45, 3.1, 1.15, 5.7);
  for (let i = 0; i < 18; i++) c.add(new THREE.BoxGeometry(0.1, 0.7, 0.16), '#5d3e27', { at: [0.62, 2.35, -1.45 + i * 0.17], ...RAW, flat: 0.9 });
  roof(2.6, 1.8, 0.85, 3.3);
  g.add(c.mesh(g.userData.mat));
  return g;
}

export function fenceGeometry() {
  const c = new Carving();
  for (let i = 0; i < 46; i++) {
    const x = -5 + i * 0.29, h = 0.42 + hash(i, 3, 3) * 0.1;
    c.add(cyl(0.05, 0.058, h, 8), i % 3 ? '#6a4328' : '#7d5232', { at: [x, h / 2, 0], rot: [0, i, (hash(i, 1, 1) - 0.5) * 0.1], ...RAW, cut: 0.008, flat: 0.8 });
    c.add(new THREE.ConeGeometry(0.052, 0.1, 8), '#c79a63', { at: [x, h + 0.045, 0], ...RAW, flat: 0.8 });
    c.add(ball(0.055, 8, 6), '#e8f0f8', { at: [x, h + 0.02, 0.012], scale: [1.1, 0.6, 1.1], ...SNOW });
  }
  for (const y of [0.16, 0.33]) c.add(cyl(0.022, 0.022, 13.3, 8), '#8a5a34', { at: [1.55, y, 0.05], rot: [0, 0, Math.PI / 2], ...RAW });
  return c.geometry();
}

/** Cristales de hielo del glaciar. */
export function iceGeometry(seed) {
  const c = new Carving();
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, r = i ? 0.12 + hash(i, seed, 1) * 0.22 : 0, h = (i ? 0.5 : 1.3) + hash(i, seed, 2) * 0.8; c.add(new THREE.CylinderGeometry(0.01, 0.12 + (i ? 0 : 0.07), h, 6, 3), i % 2 ? '#7cc4f0' : '#c4ecff', { at: [Math.cos(a) * r, h / 2 - 0.05, Math.sin(a) * r], rot: [Math.sin(a) * 0.4 * (i ? 1 : 0.1), i, -Math.cos(a) * 0.4 * (i ? 1 : 0.1)], ...ICE, glow: 0.02, cut: 0.012 }); }
  return c.geometry();
}
/** Agujas de basalto de Jotunheim con runas encendidas. */
export function spireGeometry(seed) {
  const c = new Carving();
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + seed, r = i ? 0.16 + hash(i, seed, 1) * 0.2 : 0, h = (i ? 0.6 : 2.1) + hash(i, seed, 2) * 1.1; c.add(new THREE.CylinderGeometry(0.1, 0.17, h, 6, 4), i % 2 ? '#2a2640' : '#3a3556', { at: [Math.cos(a) * r, h / 2 - 0.05, Math.sin(a) * r], rot: [Math.sin(a) * 0.14, i, -Math.cos(a) * 0.14], paint: 0, rough: 0.9, cut: 0.02, flat: 0.95, tint: (x, y, z, n) => (n.y > 0.55 ? '#cfd6ee' : i % 2 ? '#2a2640' : '#3a3556') }); }
  if (seed % 2) c.add(new THREE.OctahedronGeometry(0.09, 0), '#b04aff', { at: [0.1, 1.2, 0.18], scale: [0.7, 1.7, 0.5], glow: 0.6, flat: 1, cut: 0 });
  return c.geometry();
}
/** Árbol viejo y retorcido del bosque oscuro, con ojos en el tronco. */
export function deadTreeGeometry(seed) {
  const c = new Carving(), R = (i) => hash(i, seed, 7) - 0.5, bark = { ...RAW, rough: 0.95, cut: 0.02, flat: 0.9 };
  c.add(taper([V(0, -0.1, 0), V(0.05, 0.7, 0.03), V(-0.08, 1.4, 0), V(0.06, 2.2, 0.05)], 0.27, 0.1, 22, 11), '#33291f', { ...bark, groove: 7 });
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + seed; c.add(taper([V(0, 0.1, 0), V(Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3), V(Math.cos(a) * 0.6, -0.1, Math.sin(a) * 0.6)], 0.11, 0.03, 9, 7), '#2b221a', bark); }
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + seed, y = 1.1 + i * 0.15, l = 0.95 - i * 0.05; c.add(taper([V(0, y, 0), V(Math.cos(a) * l * 0.5, y + 0.22 + R(i) * 0.3, Math.sin(a) * l * 0.5), V(Math.cos(a) * l, y + 0.55 + R(i) * 0.4, Math.sin(a) * l), V(Math.cos(a + 0.4) * l * 1.25, y + 0.72, Math.sin(a + 0.4) * l * 1.25)], 0.075, 0.008, 14, 7), '#3a2e22', { ...bark, tint: (x, yy, z, n) => (n.y > 0.75 ? '#dfe8f2' : '#33291f') }); }
  if (seed % 2) for (const s of [-1, 1]) c.add(ball(0.03, 8, 6), '#ffc43a', { at: [s * 0.075 + 0.04, 0.85, 0.2], scale: [1.3, 0.6, 0.5], glow: 0.9, cut: 0 });
  for (let i = 0; i < 4; i++) c.add(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#5affc0', { at: [Math.cos(i * 1.3) * 0.24, 0.2 + i * 0.13, Math.sin(i * 1.3) * 0.24], scale: [1, 0.6, 1], glow: 0.32, cut: 0 });
  return c.geometry();
}

export function rockGeometry(seed) {
  const c = new Carving();
  c.add(new THREE.DodecahedronGeometry(0.17, 1), '#5f6873', { at: [0, 0.08, 0], rot: [seed, seed * 2, 0], scale: [1.3, 0.85, 1], paint: 0, rough: 0.95, cut: 0.03, flat: 0.9, tint: (x, y) => (y > 0.13 ? '#dfe9f3' : hash(Math.round(x * 20), Math.round(y * 20), seed) > 0.5 ? '#525b67' : '#6d7681') });
  return c.geometry();
}

export function torch() {
  const g = figure();
  g.add(part('torch', (c) => {
    c.add(cyl(0.03, 0.045, 1.05, 9), '#5a3a24', { at: [0, 0.52, 0], ...RAW });
    c.add(cyl(0.085, 0.05, 0.13, 12), '#6d747d', { at: [0, 1.06, 0], ...IRON });
    for (let i = 0; i < 6; i++) c.add(new THREE.IcosahedronGeometry(0.035, 0), '#ff6a14', { at: [Math.cos(i) * 0.035, 1.13, Math.sin(i) * 0.035], glow: 0.6, flat: 1 });
  }, g.userData.mat));
  const f = new THREE.Mesh(cached('flame-plane', () => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), makeFlame(Math.random() * 20));
  f.position.y = 1.08; f.scale.set(0.34, 0.56, 1); f.renderOrder = 3;
  g.add(f);
  return g;
}
