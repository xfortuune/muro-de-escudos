// =====================================================================
//  Muro de Escudos en 3D. Las reglas viven en la clase Game (sin dibujo):
//  aquí se representa su estado en 3D y se le pasan los clics y teclas.
// =====================================================================
import * as THREE from 'three';
import { Game } from '../game.js';
import { CONFIG } from '../config.js';
import { WaveManager } from '../waves.js';
import { deathStyle } from '../enemies.js';
import { World, LEVELS, X, Z } from './world.js';
import { makeRaven, makeEmber, makeArrow, halo, flame, part, figure, cached } from './models.js';
import { makeDefender, makeAxe, makeSpear, makeRock, HEIGHT } from './defenders3d.js';
import { makeEnemy, SIZE } from './enemies3d.js';
import { Effects, Particles3D, groundRing } from './fx3d.js';
import { Portraits } from './portraits.js';
import { Hud } from './hud3d.js';

const $ = (s) => document.querySelector(s);
const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TILT = 0.62; // las figuras se giran un poco hacia la cámara
const YAW = { hoguera: 0, muro: 0.84, piedra: 0.9, trampa: 0.15, drakkar: 0.1, catapulta: 0.5 };
const FACE = { lobo: 0.32, lindorm: 0.3, dragon: 0.5, kraken: 0.75, gigante: 0.75, reyTroll: 0.75 };

// ------------------------------------------------------------- el juego
const view = $('#view'), stage = $('#stage'), overlay = $('#overlay');
const world = new World(view), { scene, sparks, camera } = world;
const game = new Game({ getContext: () => ({}) }, overlay);
const fx = new Effects(world, game), portraits = new Portraits();
game.particles = new Particles3D(world, fx);
game.bg = { update() {} };
game.sprites.load = () => {}; // en 3D no se usan las hojas de sprites
game.ui.defIcon = (type, size, variant = null) => portraits.icon('def', type, size, variant);
game.ui.enemyIcon = (type, size) => portraits.icon('ene', type, size);

const box = { w: 1280, h: 720, s: 1 };
const toStage = (v) => ({ x: ((v.x + 1) / 2) * box.w, y: ((1 - v.y) / 2) * box.h });
const tmp = new THREE.Vector3();
const project = (d) => { const y = units.get(d)?.position.y || 0, a = toStage(tmp.set(X(d.x), y + (HEIGHT[d.type] || 1) + 0.1, Z(d.y)).project(camera)), b = toStage(tmp.set(X(d.x), 0, Z(d.y) + 0.4).project(camera)); return { x: a.x, top: a.y, bottom: b.y }; };
const hud = new Hud(game, $('#hud'), portraits, project);
game.ui.hud = hud;
const flag = (r) => (r % 2 ? 'no' : 'se');

// ------------------------------------------- objetos 3D de cada entidad
const units = new Map(), foes = new Map(), shots = new Map(), rocks = new Map(), embers = new Map(), dying = [];
let ravens = [], battle = null;
const drop = (m) => { scene.remove(m); if (m.userData.bar) scene.remove(m.userData.bar); for (const e of m.userData.extra || []) scene.remove(e); m.userData.mat?.dispose(); };

const barGeo = new THREE.PlaneGeometry(1, 1), barMat = {};
function lifeBar(color, w = 0.6) {
  const g = new THREE.Group(), mk = (c, sx, sy, o) => { const m = new THREE.Mesh(barGeo, barMat[c + o] = barMat[c + o] || new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false, toneMapped: false })); m.scale.set(sx, sy, 1); m.renderOrder = o; g.add(m); return m; };
  mk('#0a0705', w, 0.085, 8); g.userData = { fill: mk(color, w - 0.04, 0.05, 9), w: w - 0.04 }; g.visible = false; scene.add(g);
  return g;
}
function setBar(bar, k, x, y, z) {
  bar.visible = k > 0 && k < 0.999; if (!bar.visible) return;
  const U = bar.userData; bar.position.set(x, y, z); bar.quaternion.copy(camera.quaternion);
  U.fill.scale.x = U.w * k; U.fill.position.x = (-U.w / 2) * (1 - k);
}

// Chispas y humos que piden las propias figuras
const EMIT = {
  fire: [13, (x, y, z, m) => { const c = { runica: '#4aa0ff', aurora: '#4affa8', infernal: '#ff3a0c' }[m.userData.variant] || '#ff7a1c'; sparks.add(x + (Math.random() - 0.5) * 0.3, y + 0.35, z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.4) * 0.35, 0.8 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3, c, 0.028, 1.3, { power: 5, gravity: -0.1 }); if (Math.random() < 0.3) sparks.add(x, y + 0.95, z, 0.12, 0.42, -0.05, '#39415a', 0.42, 2, { solid: 0.13, power: 0.12 }); }],
  fuse: [30, (x, y, z) => sparks.add(x + 0.02, y + 0.95, z, (Math.random() - 0.5) * 1.4, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4, '#ffc04a', 0.035, 0.4, { power: 6, gravity: 3 })],
  note: [2.4, (x, y, z, m) => sparks.add(x + 0.3, y + 0.7, z + 0.1, 0.25 + Math.random() * 0.3, 0.55, (Math.random() - 0.5) * 0.4, { guerra: '#ff8a3a', nana: '#a8c4ff' }[m.userData.variant] || '#ffe07a', 0.09, 1.3, { power: 2.6 })],
  kick: [26, (x, y, z) => sparks.add(x - 0.3, 0.1, z + (Math.random() - 0.5) * 0.3, -0.8, 0.9 * Math.random() + 0.3, (Math.random() - 0.5) * 0.6, '#eaf2fa', 0.2, 0.7, { solid: 0.5, power: 0.6, gravity: 2 })],
  embers: [40, (x, y, z) => sparks.add(x - 0.2, y + 0.3 + Math.random() * 0.5, z, -0.8, 0.6, (Math.random() - 0.5) * 0.5, '#ff6a1c', 0.05, 0.7, { power: 5 })],
  mist: [9, (x, y, z) => sparks.add(x + 0.15 + (Math.random() - 0.5) * 0.3, y + 0.1, z, 0.25, -0.12, (Math.random() - 0.5) * 0.2, '#4a4fa0', 0.34, 1.1, { solid: 0.12, power: 0.5 })],
  ripple: [7, (x, y, z) => sparks.add(x + (Math.random() - 0.3) * 0.7, 0.0, z + (Math.random() - 0.5) * 0.6, 0.2, 0.35, 0, '#bfeaf4', 0.07, 0.6, { power: 1, gravity: 1 })],
  cold: [14, (x, y, z) => sparks.add(x + (Math.random() - 0.5) * 1.1, y + Math.random() * 2, z + (Math.random() - 0.5) * 0.9, -0.1, -0.35, 0.1, '#aee4ff', 0.05, 1.2, { power: 2 })],
  frostbreath: [12, (x, y, z) => sparks.add(x - 1.35, y + 2.2, z + 0.75, -0.7 - Math.random() * 0.5, -0.12, 0.15, '#c4f0ff', 0.16, 0.8, { solid: 0.12, power: 0.9 })],
};
function wire(m, dt) { m.userData.emit = (k) => { const [rate, fn] = EMIT[k]; if (Math.random() < rate * (m.userData.dt || 0.016)) fn(m.position.x, m.position.y, m.position.z, m); }; m.userData.dt = dt; }

const iceGeo = new THREE.BoxGeometry(0.86, 1.05, 0.8, 2, 3, 2), iceMat = new THREE.MeshStandardMaterial({ color: '#a4dcff', roughness: 0.06, transparent: true, opacity: 0.42, flatShading: true, emissive: '#2a6aa0', emissiveIntensity: 0.35, depthWrite: false });
{ const p = iceGeo.attributes.position; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 91 + p.getY(i) * 47 + p.getZ(i) * 73) * 0.07; p.setXYZ(i, p.getX(i) * (1 - p.getY(i) * 0.2) + h, p.getY(i) + h, p.getZ(i) + h); } iceGeo.computeVertexNormals(); }

function buildUnit(d, old) {
  const g = makeDefender(d.type, d.variant, flag(d.r)), U = g.userData; wire(g, 0.016);
  Object.assign(U, { variant: d.variant, born: old ? 9 : 0, bar: lifeBar(d.variant ? '#ffd24a' : '#6fe07a'), extra: [] });
  if (d.variant && d.type !== 'drakkar') { U.base = groundRing('#ffb83a', { size: 1.02, dash: 14, spin: 0.35, width: 0.05, fill: 0.16, power: 0.75 }); scene.add(U.base); U.extra.push(U.base); }
  scene.add(g); units.set(d, g);
  const [x, z] = [X(d.x), Z(d.y)];
  if (old) { fx.shock(x, z, '#ffc84a', 1.7); sparks.burst(34, x, 0.3, z, ['#ffd060', '#fff0b0'], { speed: 1.6, up: 3.4, size: 0.06, life: 1, gravity: 1.4, power: 4 }); U.pop = 1; } else sparks.burst(16, x, 0.08, z, '#e8f1fb', { speed: 1.6, up: 1.4, size: 0.13, life: 0.7, gravity: 3, solid: 0.8, power: 0.75 });
  return g;
}
const boatY = (r, t) => -0.02 + Math.sin(t * 1.6 + r * 2) * 0.025;

function syncUnit(d, dt, t) {
  let m = units.get(d);
  if (!m) m = buildUnit(d, null); else if (m.userData.variant !== d.variant) { drop(m); m = buildUnit(d, m); }
  const U = m.userData, k = Math.min(1, (U.born += dt) / 0.42), boat = d.type === 'drakkar', x = X(d.x), z = Z(d.y); U.dt = dt;
  // Cae sobre la nieve y se asienta con un pequeño aplastamiento
  const fall = (1 - ease(k)) * 1.3, sq = Math.sin(Math.max(0, U.born - 0.3) * 19) * Math.exp(-Math.max(0, U.born - 0.3) * 8) * 0.14 * (k >= 0.7 ? 1 : 0);
  U.pop = Math.max(0, (U.pop || 0) - dt * 1.6); const s = (boat ? 0.84 : 1) * (1 + Math.sin(U.pop * Math.PI * 3) * 0.14 * U.pop);
  const base = boat ? boatY(d.c, t) : d.onPlatform && !d.charging ? 0.14 + boatY(d.c, t) : 0;
  U.aim = !d.dead && game.level && d.type === 'arquero' ? game.hasEnemyAhead(d.r, d.x) : false;
  m.rotation.set(0, d.charging ? (d.returning ? Math.PI - 0.15 : -0.15) : -(YAW[d.type] ?? TILT), 0);
  U.anim?.(d, dt, t);
  m.position.set(x, base + fall + (U.lift || 0), z); m.scale.set(s * (1 - sq * 0.6), s * (1 + sq), s * (1 - sq * 0.6));
  U.u.uFlash.value = Math.max(d.type === 'barril' ? U.u.uFlash.value * 0.9 : 0, d.flash / 0.12, U.pop * 0.9); U.u.uFrost.value = d.frozen ? 1 : (d.frost / 100) * 0.6;
  if (d.dead) { m.rotation.z = -Math.min(1.4, d.deathTime * 3); m.position.y -= d.deathTime * (boat ? 1.1 : 0.4); }
  if (U.base) { U.base.position.set(x, base + 0.035, z); U.base.visible = !d.dead && !d.charging; }
  if (d.buffed && !U.buff) { U.buff = groundRing('#ffd24a', { size: 0.8, width: 0.12, fill: 0.22, power: 0.45 }); scene.add(U.buff); U.extra.push(U.buff); }
  if (U.buff) { U.buff.visible = d.buffed && !d.dead && !d.charging; U.buff.position.set(x, base + 0.045, z); }
  if (d.frozen && !U.ice) { U.ice = new THREE.Mesh(iceGeo, iceMat); U.ice.renderOrder = 4; scene.add(U.ice); U.extra.push(U.ice); }
  if (U.ice) { U.ice.visible = d.frozen && !d.dead; U.ice.position.set(x, base + 0.5, z); }
  setBar(U.bar, d.dead || d.type === 'barril' ? 0 : d.hp / d.maxHp, x, base + HEIGHT[d.type] + (boat && game.grid.cells[d.r][d.c].unit ? 0.75 : 0.18), z);
}

const AURA = { curse: new THREE.Color('#8a2aff'), burn: new THREE.Color('#ff4a0c'), rage: new THREE.Color('#ff1c08'), none: new THREE.Color(0, 0, 0), aura: new THREE.Color() };
function syncFoe(e, dt, t) {
  const [size, tall] = SIZE[e.type]; let m = foes.get(e);
  if (!m) {
    m = makeEnemy(e.type); wire(m, dt); const U = m.userData; U.k = size * (e.isBoss ? 1 : 0.97 + Math.random() * 0.08); m.scale.setScalar(U.k); U.bar = lifeBar('#ff7a4a', e.type === 'bergtroll' ? 0.8 : 0.6); U.extra = [];
    if (e.cfg.auraRange) { U.ring = groundRing('#ffe07a', { size: (e.cfg.auraRange * 2) / 100, dash: 18, spin: 1, width: 0.02, fill: 0.05, power: 0.55 }); scene.add(U.ring); U.extra.push(U.ring); }
    scene.add(m); foes.set(e, m);
  }
  const U = m.userData, o = U.pose, x = X(e.x), z = Z(e.y); U.dt = dt;
  U.anim(e, dt, e.stunTimer > 0 ? (U.frozenT ??= t) : ((U.frozenT = undefined), t));
  const rise = e.rising > 0 ? (e.rising / 0.8) * tall : 0;
  m.position.set(x + e.recoil * 0.014, o.y * U.k - rise + (e.cfg.water ? -0.06 : 0), z);
  m.rotation.set(o.rx, Math.PI + (FACE[e.type] ?? TILT) + o.ry, -e.recoil * 0.028 + o.rz);
  U.u.uFlash.value = Math.max(0, e.flash / 0.12); U.u.uFrost.value = lerp(U.u.uFrost.value, e.slowTimer > 0 ? 0.42 : 0, Math.min(1, dt * 8));
  const a = e.curseTimer > 0 ? AURA.curse : e.burnTimer > 0 ? AURA.burn : e.enraged ? AURA.rage : AURA.none; U.u.uAura.value.lerp(a, Math.min(1, dt * 7));
  if (U.ring) U.ring.position.set(x, 0.05, z);
  setBar(U.bar, e.isBoss || e.rising > 0 ? 0 : e.hp / e.maxHp, x, tall + 0.1 + Math.max(0, o.y - 0.2), z);
}

/** Cada criatura desaparece a su manera (los trolls, de piedra). */
function die(e, m) {
  if (m.userData.bar) scene.remove(m.userData.bar); for (const q of m.userData.extra || []) scene.remove(q);
  m.userData.u.uFlash.value = 0; m.userData.u.uAura.value.set(0, 0, 0); dying.push({ m, t: 0, style: deathStyle(e.type), size: SIZE[e.type][1] / 1.4, water: e.cfg.water });
}
function updateDying(dt) {
  for (let i = dying.length - 1; i >= 0; i--) {
    const d = dying[i], { m } = d, u = m.userData.u; d.t += dt; let end = 0.8;
    if (d.style === 'stone' || d.style === 'ice') {
      end = d.size > 1.8 ? 1.1 : 0.48; u[d.style === 'ice' ? 'uFrost' : 'uStone'].value = Math.min(1, d.t / (end * 0.5)); if (d.size > 1.8) m.position.x += Math.sin(d.t * 60) * 0.012;
      if (d.t > end) fx.shatter(m.position.x, m.position.z, d.style, d.size);
    } else if (d.style === 'splash') { m.position.y -= dt * (d.t * 4 + 0.6); m.rotation.y += dt * 4; end = d.size > 1.6 ? 1.6 : 0.8; } else if (d.style === 'smoke') { m.scale.multiplyScalar(1 - dt * 2.6); m.position.y += dt * 1.1; m.rotation.y += dt * 9; end = 0.7; } else if (d.style === 'petals') { m.scale.multiplyScalar(1 - dt * 3.4); m.rotation.y += dt * 14; m.position.y += dt * 0.7; end = 0.7; } else if (d.style === 'fly') { m.position.x += dt * 2.6; m.position.y += dt * (3.4 - d.t * 8); m.rotation.z += dt * 11; end = 1.1; } else { m.rotation.z = -Math.min(1.5, d.t * 4.5); m.position.y = Math.max(0, 0.2 - d.t) - Math.max(0, d.t - 0.7) * 1.2; end = 1.3; }
    if (d.t > end) { scene.remove(m); m.userData.mat.dispose(); dying.splice(i, 1); }
  }
}

// ----------------------------------------------------------- proyectiles
const ORB = { frost: '#7ad0ff', curse: '#b04aff', spark: '#ffe04a' };
function makeShot(p) {
  if (p.type === 'axe') { const g = figure(); const a = makeAxe(g.userData.mat, p.opts.elite ? '#ffcf5a' : '#c4ccd6', p.opts.elite ? 1.15 : 0.95); a.position.y = -0.12; const s = new THREE.Group(); s.add(a); s.rotation.x = 0.35; g.add(s); g.userData.spin = s; return g; }
  if (p.type === 'spear') return makeSpear();
  if (ORB[p.type]) { const g = figure(), c = ORB[p.type]; g.add(part(`orb-${p.type}`, (k) => k.add(new THREE.OctahedronGeometry(0.085, 0), c, { scale: [1.5, 1, 1], glow: 0.9, flat: 1, cut: 0 }), g.userData.mat), halo(c, p.elite ? 1 : 0.75, 1.5)); return g; }
  const g = makeArrow(); if (p.type === 'firearrow') { const f = flame(0.32, 0.36), h = halo('#ff7a1c', 0.6, 1); f.position.set(0.22, -0.08, 0); h.position.x = 0.22; g.add(f, h); } else if (p.type === 'icearrow') { const h = halo('#7ad8ff', 0.5, 1.3); h.position.x = 0.22; g.add(h); }
  return g;
}
const TRAIL = { arrow: '#9fc4ff', icearrow: '#aee8ff', axe: '#c4d4e8' };
function syncShots(dt) {
  for (const p of game.projectiles) {
    let m = shots.get(p); if (!m) { m = makeShot(p); m.userData.born = 0; shots.set(p, m); scene.add(m); m.userData.h = p.target ? 0.75 : 0.52; }
    const z = Z(p.y + 8), U = m.userData, dx = X(p.x) - m.position.x, dz = z - m.position.z;
    if (p.target) U.h = lerp(U.h, 1.05, dt * 3);
    m.rotation.y = U.born ? -Math.atan2(dz, Math.max(0.01, dx)) * 0.8 : 0; m.position.set(X(p.x), U.h, z); U.born = 1;
    if (U.spin) U.spin.rotation.z -= dt * 17; else if (!ORB[p.type]) m.rotation.x += dt * 9; else m.children[0].rotation.x += dt * 8;
    if (TRAIL[p.type] && Math.random() < 0.7) sparks.add(m.position.x - 0.25, U.h, z, -0.4, 0, 0, p.buffed ? '#ffd24a' : TRAIL[p.type], 0.035, 0.22, { power: p.buffed ? 3 : 0.9 });
    U.last = p.x;
  }
  for (const [p, m] of shots) if (!game.projectiles.includes(p)) { shots.delete(p); drop(m); if (m.userData.last < 1290) sparks.burst(9, m.position.x + 0.15, m.userData.h, m.position.z, ORB[p.type] ? [ORB[p.type], '#ffffff'] : ['#ffe2a8', '#c79a63'], { speed: 1.9, up: 1.3, size: 0.05, life: 0.32, gravity: 4, power: 2.4 }); }
  for (const r of game.rocks) {
    let m = rocks.get(r); if (!m) { m = makeRock(r.pool ? 'fuego' : r.stunTime ? 'titan' : null); m.scale.setScalar(r.stunTime ? 1.7 : 1.35); rocks.set(r, m); scene.add(m); }
    const k = Math.min(1, r.t); m.position.set(X(r.x), Math.sin(k * Math.PI) * 1.9 + (1 - k) * 0.95 + 0.1, lerp(Z(r.y0 + 34), Z(r.y1 - 20), k)); m.children[0].rotation.set(r.t * 6, r.t * 3, 0);
  }
  for (const [r, m] of rocks) if (!game.rocks.includes(r)) { rocks.delete(r); drop(m); fx.shock(m.position.x, m.position.z, '#ffd8a0', 1.5); fx.shatter(m.position.x, m.position.z, 'stone', 0.45); }
}

function syncEmbers(dt) {
  for (const e of game.embers) {
    let m = embers.get(e); if (!m) { m = makeEmber(); m.userData.ring = groundRing('#ff6a10', { size: 1, width: 0.14, fill: 0.3, power: 0.95 }); m.userData.ring.material.blending = THREE.NormalBlending; m.add(m.userData.ring); embers.set(e, m); scene.add(m); }
    const U = m.userData; let y = 0.36 + Math.sin(e.t * 2.6) * 0.06, z = Z(e.y);
    if (e.state === 'falling') { y += (e.targetY - e.y) / 115; z = Z(e.targetY); } else if (e.state === 'pop') { z = Z(e.sy + 20 + (e.ty - e.sy - 20) * Math.min(1, e.pop)); y += Math.sin(Math.min(1, e.pop) * Math.PI) * 0.6; }
    if (e.state === 'collecting') { // vuela hasta el contador de la esquina
      U.k = Math.min(1, (U.k || 0) + dt * 2.6); U.from = U.from || m.position.clone();
      const dir = new THREE.Vector3((62 / box.w) * 2 - 1, 1 - (60 / box.h) * 2, 0.5).unproject(camera).sub(camera.position).normalize(); m.position.lerpVectors(U.from, camera.position.clone().addScaledVector(dir, 5), ease(U.k));
    } else m.position.set(X(e.x), y, z);
    U.parts.core.rotation.set(e.t * 0.8, e.t * 1.7, 0);
    const blink = e.state === 'landed' && e.life < 2 ? 0.55 + 0.45 * Math.abs(Math.sin(e.t * 9)) : 1;
    U.parts.glow.scale.setScalar(1.75 * blink * (1 + Math.sin(e.t * 5) * 0.1)); U.ring.visible = e.state !== 'collecting'; U.ring.position.y = 0.05 - m.position.y; U.ring.scale.setScalar(0.85 * blink * (1 + Math.sin(e.t * 5) * 0.12)); m.scale.setScalar(Math.max(0.01, e.alpha ?? 1) * (e.state === 'collecting' ? 1 - (U.k || 0) * 0.45 : 1));
    if (Math.random() < dt * 9) sparks.add(m.position.x + (Math.random() - 0.5) * 0.2, m.position.y + 0.1, m.position.z, (Math.random() - 0.5) * 0.3, 0.7, (Math.random() - 0.5) * 0.2, '#ffb04a', 0.036, 0.9, { power: 3 });
  }
  for (const [e, m] of embers) if (!game.embers.includes(e)) { embers.delete(e); drop(m); }
}

function syncRavens(dt, t) {
  ravens.forEach((m, i) => {
    const r = game.ravens[i], { bird, wings, cloth } = m.userData.parts;
    if (r.flying) {
      bird.position.set(X(r.x) - m.position.x, 0.75, 0); bird.rotation.z = -0.35; bird.scale.setScalar(1.9); wings.forEach((w, k) => { w.rotation.x = Math.sin(t * 34) * 1.1 * (k ? 1 : -1); });
      for (let k = 0; k < 2; k++) sparks.add(X(r.x) - 0.2, 0.75 + Math.random() * 0.4, m.position.z, -1, 0.3, Math.random() - 0.5, '#ffd060', 0.07, 0.6, { power: 4 });
    } else { bird.visible = !r.used; bird.position.y = 1.2 + Math.sin(t * 1.6 + i) * 0.01; bird.rotation.y = -TILT + Math.sin(t * 0.6 + i * 2) * 0.4; }
    cloth.position.y = lerp(cloth.position.y, r.used ? 0.42 : 0.94, Math.min(1, dt * 2));
  });
}

function sync(dt) {
  const t = game.time;
  for (const d of game.defenders) syncUnit(d, dt, t);
  for (const [d, m] of units) if (!game.defenders.includes(d)) { units.delete(d); drop(m); }
  for (const e of game.enemies) if (!e.dead) syncFoe(e, dt, t);
  for (const [e, m] of foes) if (e.dead || !game.enemies.includes(e)) { foes.delete(e); if (e.dead) die(e, m); else drop(m); }
  syncShots(dt); syncEmbers(dt); syncRavens(dt, t);
  const fires = []; for (const d of game.defenders) if (d.type === 'hoguera' && !d.dead) fires.push({ x: X(d.x), z: Z(d.y), v: d.variant }); for (const f of game.fires) fires.push({ x: X(f.x), z: f.lane - 2, v: f.green ? 'green' : null, big: 1 });
  world.setFires(fires.sort((a, b) => (b.big || 0) - (a.big || 0) || Math.abs(a.x + 1) - Math.abs(b.x + 1)));
  if (game.shakeT > 0) world.shake = Math.max(world.shake, Math.min(0.62, game.shakeI / 20)); 
  // Carriles iluminados: aliento helado, alud y poderes
  const L = world.snow.uLane.value, ev = game.event;
  for (let r = 0; r < 5; r++) {
    let c = null, a = 0; if (game.laneFlash[r] > 0) { c = [0.35, 0.75, 1]; a = game.laneFlash[r] * 0.9; }
    if (ev?.kind === 'avalancha' && ev.lane === r && ev.x === undefined) { c = [1, 0.16, 0.06]; a = 0.35 + Math.abs(Math.sin(ev.t * 6)) * 0.5; }
    if (game.tool && CONFIG.gods[game.tool]?.target === 'lane' && cell?.r === r) { c = [1, 0.8, 0.25]; a = 0.45; }
    if (c) L[r].set(...c, a); else L[r].w *= 0.85;
  }
}

// ------------------------------------------------ colocar: vista previa
const ghosts = new Map(), tile = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd060', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
tile.position.y = 0.035; tile.visible = false; scene.add(tile);
let cell = null;
function preview(t) {
  for (const g of ghosts.values()) g.visible = false; tile.visible = false;
  if (!battle || game.state !== 'playing' || !cell || game.cine) return;
  const x = X(game.grid.colX(cell.c)), z = Z(game.grid.laneY(cell.r)), wet = game.grid.isWater(cell.r);
  if (game.tool) { const god = CONFIG.gods[game.tool]; if (god?.target === 'lane') return; tile.visible = game.tool !== 'axe' || !!game.grid.top(cell.r, cell.c); tile.position.set(x, 0.05, z); tile.scale.setScalar(god ? 3 : 1); tile.material.color.set(god ? god.color : '#ff2a1a'); return; }
  if (game.selected < 0) return;
  const type = game.cards[game.selected].type, ok = game.grid.canPlace(type, cell.r, cell.c); tile.visible = true; tile.scale.setScalar(1); tile.position.set(x, 0.05, z); tile.material.color.set(ok ? '#ffb040' : '#ff2a1a');
  if (!ok) return;
  let g = ghosts.get(type); if (!g) { g = makeDefender(type); g.traverse((o) => { o.castShadow = false; }); ghosts.set(type, g); scene.add(g); }
  g.visible = true; g.position.set(x, (wet && type !== 'drakkar' ? 0.16 : 0.04) + Math.sin(t * 5) * 0.03, z); g.rotation.y = -(YAW[type] ?? TILT); g.scale.setScalar(type === 'drakkar' ? 0.84 : 1); g.userData.u.uFlash.value = 0.16 + Math.sin(t * 6) * 0.08;
}

// ------------------------------------------------------ ratón y táctil
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(), ndc = new THREE.Vector2(), b3 = new THREE.Box3();
let orbit = { a: 0, b: 0, z: 1 }, drag = false, mode = 'menu', intro = 0;
function locate(ev) {
  ndc.set((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2); if (ev.pointerType !== 'touch') world.mouse.copy(ndc);
  cell = null; if (!battle || !game.grid) { game.hover = null; return; }
  ray.setFromCamera(ndc, camera);
  let px = null, py = null;
  // Sin nada que colocar, se apunta a la figura; si no, al suelo
  if (game.selected < 0 && (!game.tool || game.tool === 'axe')) {
    let best = Infinity;
    for (const d of game.defenders) { if (d.dead || d.charging) continue; const x = X(d.x), z = Z(d.y), y = d.onPlatform ? 0.15 : 0; b3.min.set(x - 0.33, y, z - 0.3); b3.max.set(x + 0.33, y + HEIGHT[d.type] * 0.92, z + 0.34); if (ray.ray.intersectBox(b3, hitP)) { const q = hitP.distanceTo(camera.position); if (q < best) { best = q; px = d.x; py = d.y; } } }
  }
  if (px === null && ray.ray.intersectPlane(plane, hitP)) { px = hitP.x * 100 + 660; py = hitP.z * 100 + 400; }
  if (px === null) return;
  game.hover = { x: px, y: py }; cell = game.grid.cellAt(px, py);
}
/** Recoge las brasas que estén cerca del cursor en la pantalla. */
function sweep(ev) {
  if (!battle || game.state !== 'playing' || game.cine) return;
  const reach = 54 * Math.max(0.8, box.s) * (ev.pointerType === 'touch' ? 1.5 : 1);
  for (const [e, m] of embers) { if (e.state === 'collecting' || !e.collectable) continue; tmp.copy(m.position).project(camera); if (Math.hypot((tmp.x * 0.5 + 0.5) * innerWidth - ev.clientX, (0.5 - tmp.y * 0.5) * innerHeight - ev.clientY) < reach) { e.collect(game); ev.took = true; } }
}
view.addEventListener('pointermove', (ev) => {
  if (drag) { orbit.a -= ev.movementX * 0.006; orbit.b = clamp(orbit.b + ev.movementY * 0.004, -0.52, 0.5); }
  locate(ev); sweep(ev);
  view.style.cursor = cell && !drag && game.state === 'playing' && game.selected < 0 && !game.tool && game.upgradableAt(cell.r, cell.c) ? 'pointer' : '';
});
view.addEventListener('pointerdown', (ev) => {
  game.audio.unlock(); locate(ev); sweep(ev);
  if (!battle) return;
  if (ev.button === 2 || ev.button === 1) { drag = true; view.setPointerCapture(ev.pointerId); game.pointerDown(0, 0, 2); return; }
  if (intro < 2.6 && mode === 'play' && !game.cine) intro = 99;
  if (ev.took && game.selected < 0 && !game.tool) return;
  if (!game.hover) return;
  const keep = game.embers; game.embers = []; game.pointerDown(game.hover.x, game.hover.y, 0); game.embers = keep; // las brasas ya se han mirado arriba
});
view.addEventListener('pointerup', () => { drag = false; });
view.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch' && !ev.relatedTarget?.closest?.('.h-menu')) { cell = null; game.hover = null; } });
view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('wheel', (e) => { orbit.z = clamp(orbit.z * (1 + e.deltaY * 0.0008), 0.42, 1.15); }, { passive: true });
addEventListener('pointerdown', () => game.audio.unlock(), { passive: true });
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(), on = game.state === 'playing';
  if (k === 'p') game.togglePause(); else if (k === 'f' && on) game.toggleSpeed(); else if (k === 'escape') { if (on && (game.selected >= 0 || game.tool || game.menu)) { game.selected = -1; game.tool = null; game.menu = null; } else game.togglePause(); } else if (k === ' ' && battle) { orbit = { a: 0, b: 0, z: 1 }; e.preventDefault(); } else if (on && !game.cine && /^[1-6]$/.test(k) && game.cards[+k - 1]) game.pressHud({ kind: 'card', index: +k - 1 }); else if (on && !game.cine && 'qwe'.includes(k) && game.gods['qwe'.indexOf(k)]) game.pressHud({ kind: 'god', index: 'qwe'.indexOf(k) });
});

// ------------------------------------------- textos flotantes sobre el 3D
const lab = $('#labels'), lx = lab.getContext('2d'), where = new WeakMap();
function place(tx) {
  let w = where.get(tx); if (w) return w;
  const b = game.boss && !game.boss.removed && Math.abs(tx.x - game.boss.x) < 12 && Math.abs(tx.y - game.boss.y + 150) < 4 ? game.boss : null, r = clamp(Math.round((tx.y + 54 - 200) / 100), 0, 4);
  w = { z: b ? Z(b.y) : r - 2, h: b ? SIZE[b.type][1] * 0.8 : 1.15, y0: tx.y }; where.set(tx, w); return w;
}
function labels(t) {
  lx.setTransform(lab.width / box.w, 0, 0, lab.width / box.w, 0, 0); lx.clearRect(0, 0, box.w, box.h); if (!battle) return;
  lx.textAlign = 'center'; lx.lineJoin = 'round';
  const at = (x, y, z) => toStage(tmp.set(x, y, z).project(camera));
  const text = (s, p, font, color, a, w = 4) => { lx.globalAlpha = a; lx.font = font; lx.lineWidth = w; lx.strokeStyle = 'rgba(12,8,6,.85)'; lx.strokeText(s, p.x, p.y); lx.fillStyle = color; lx.fillText(s, p.x, p.y); };
  for (const tx of game.texts) { const w = place(tx); text(tx.text, at(X(tx.x), w.h + (w.y0 - tx.y) / 90, w.z), tx.big ? "30px 'Pirata One', serif" : '700 19px Cinzel, serif', tx.color, Math.min(1, tx.life * 2)); }
  for (const d of game.defenders) {
    if (d.dead) continue; const y = (units.get(d)?.position.y || 0) + HEIGHT[d.type];
    if (d.charmTimer > 0) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; text('z', at(X(d.x) + k * 0.35, y + 0.1 + k * 0.7, Z(d.y)), `700 ${16 + k * 14}px Cinzel, serif`, '#ffb0dc', 1 - k); }
    if (game.state === 'playing' && !game.cine && d.canUpgrade && game.selected < 0 && !game.tool && game.menu?.def !== d && Math.min(...Object.values(d.cfg.variants).map((v) => v.cost)) <= game.emberCount) { const p = at(X(d.x) + 0.34, 0.05, Z(d.y) + 0.36), b = Math.sin(t * 4 + d.c) * 2; lx.globalAlpha = 0.95; lx.beginPath(); for (const [a, c] of [[0, -10], [9, 1], [4, 1], [4, 9], [-4, 9], [-4, 1], [-9, 1]]) lx.lineTo(p.x + a, p.y + c + b); lx.closePath(); lx.fillStyle = '#ffd24a'; lx.strokeStyle = '#2a1206'; lx.lineWidth = 3; lx.stroke(); lx.fill(); }
  }
  for (const e of game.enemies) if (!e.dead && e.stunTimer > 0) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.09, h = SIZE[e.type][1]; text('★', at(X(e.x) + Math.cos(a) * 0.26, h - 0.05, Z(e.y) + Math.sin(a) * 0.26), '18px serif', '#ffe07a', 1, 3); }
  lx.globalAlpha = 1;
}

// ----------------------------------- escenas de los menús (sin partida)
const PACK = {
  aldea: [['hoguera', null, -2.3, 0.1], ['arquero', null, -1.3, -0.9], ['arquero', 'fuego', -1.5, 1], ['muro', null, 0.05, 0.2], ['valkiria', null, -2.6, -1.4], ['skogstroll', null, 1.9, 0.3], ['trollEscudo', null, 2.8, -0.9], ['skogstroll', null, 3.1, 1]],
  bosque: [['hoguera', 'runica', -2.2, 0.2], ['lanzador', 'berserker', -1.2, -0.8], ['volva', null, -1.4, 0.9], ['muro', 'espinas', 0, 0.1], ['lobo', null, 1.7, 0.7], ['huldra', null, 2.4, -0.8], ['reyTroll', null, 4.1, -0.4]],
  fiordo: [['hoguera', null, -2.6, 0], ['valkiria', null, -1.4, 1], ['arquero', 'triple', -1.5, 0], ['drakkar', null, 0.1, -1], ['drakkar', 'guerra', 0.3, 1], ['fossegrim', null, 2.2, 0], ['nokk', null, 2, 1], ['kraken', null, 3.9, -1]],
  glaciar: [['hoguera', 'infernal', -2.2, 0.3], ['catapulta', null, -2.6, -1], ['valkiria', 'dorada', -1.1, -0.6], ['muro', 'hielo', 0.1, 0.3], ['mara', null, 1.6, 0.9], ['dragon', null, 3.6, -0.5]],
  jotunheim: [['hoguera', 'aurora', -2.3, 0.2], ['lanzador', 'jarl', -1.2, -0.7], ['volva', 'tormenta', -1.4, 0.9], ['piedra', 'thor', -0.2, -1.2], ['bergtroll', null, 1.7, 0.7], ['gigante', null, 3.7, -0.4]],
};
const REST = { attackAnim: 0, flash: 0, frost: 0, hp: 1, maxHp: 1, fuse: 1, armed: 9, cfg: { armTime: 1 }, timer: 1, state: 'idle', biteTimer: 1, biteInterval: 1, slamAnim: 0, castAnim: 0, stunTimer: 0, slowTimer: 0, musicBuff: 1 };
let cast = [], castZone = null;
function showcase(zone) {
  castZone = zone; for (const c of cast) drop(c.m); cast = []; world.setZone(zone, CONFIG.zones[zone].waterLanes || []);
  for (const [type, v, x, z] of PACK[zone]) {
    const foe = !!CONFIG.enemies[type], m = foe ? makeEnemy(type) : makeDefender(type, v, flag(Math.round(z + 2))), U = m.userData; U.variant = v; wire(m, 0.016);
    U.k = foe ? SIZE[type][0] * (CONFIG.enemies[type].boss ? 0.86 : 1) : 1; m.scale.setScalar(type === 'drakkar' ? 0.84 : U.k); m.position.set(x, 0, z); m.rotation.y = foe ? Math.PI + (FACE[type] ?? TILT) : -(YAW[type] ?? TILT); U.yaw = m.rotation.y; scene.add(m);
    cast.push({ m, e: { ...REST, type, c: x, r: Math.round(z + 2) }, foe });
  }
}
function playCast(dt, t) {
  for (const { m, e, foe } of cast) { const U = m.userData, o = U.pose; U.dt = dt; U.anim?.(e, dt, t); if (foe) { m.position.y = o.y * U.k; m.rotation.set(o.rx, U.yaw + o.ry, o.rz); } else m.position.y = (e.type === 'drakkar' ? boatY(e.c, t) : 0) + (U.lift || 0); }
  world.setFires(cast.filter((c) => c.e.type === 'hoguera').map((c) => ({ x: c.m.position.x, z: c.m.position.z, v: c.m.userData.variant })));
}

// -------------------------------------------------------------- partida
let warm = [];
function enter() {
  battle = game.ravens; for (const c of cast) drop(c.m); cast = []; castZone = null; clear();
  world.setZone(game.level.zone, game.zone.waterLanes || []); fx.clear(); hud.build(); mode = 'play'; intro = 0; orbit = { a: 0, b: 0, z: 1 }; cell = null; from.set = false;
  ravens = game.ravens.map((r, i) => { const m = makeRaven(flag(i)); m.position.set(X(134), 0, Z(r.y)); scene.add(m); return m; });
  // Figuras del nivel, preparadas durante la entrada para que nada dé tirones
  const foesIn = game.level.endless ? Object.keys(CONFIG.enemies).filter((k) => !CONFIG.enemies[k].boss && !CONFIG.enemies[k].water) : WaveManager.typesIn(game.level);
  warm = [...game.cards.map((c) => () => makeDefender(c.type, null, 'no').userData.mat.dispose()), ...foesIn.map((t) => () => makeEnemy(t).userData.mat.dispose())];
  for (const c of game.cards) for (const v in CONFIG.defenders[c.type].variants || {}) portraits.warm('def', c.type, v);
}
function clear() {
  for (const map of [units, foes, shots, rocks, embers]) { for (const m of map.values()) drop(m); map.clear(); }
  for (const d of dying.splice(0)) scene.remove(d.m); for (const r of ravens) drop(r); ravens = [];
}
function leave() { battle = null; clear(); fx.clear(); tile.visible = false; for (const g of ghosts.values()) g.visible = false; world.stormTo = world.glowTo = 0; mode = 'menu'; }

const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), set: false }, sph = new THREE.Spherical(), off = new THREE.Vector3();
let cineK = 0;
function moveCamera(dt) {
  const play = world.playPose();
  if (!battle) {
    const a = Math.sin(performance.now() * 0.00013) * 0.6, big = game.state !== 'menu';
    camera.position.set(0.5 + Math.sin(a) * 1.7, (big ? 2.1 : 1.15) + Math.sin(a * 2) * 0.12, (big ? 7.4 : 6.1) - Math.abs(a) * 0.5); world.look.set(0.35 + Math.sin(a) * 0.4, big ? 1.9 : 1.75, -2);
    return;
  }
  if (!from.set) { from.set = true; from.pos.set(-3.4, 0.9, 4.4); from.look.set(0.8, 0.7, -1.2); }
  intro += dt; const k = ease(clamp(intro / 2.6, 0, 1));
  off.copy(play.pos).sub(play.look); sph.setFromVector3(off); sph.theta += orbit.a + world.mouse.x * 0.035; sph.phi = clamp(sph.phi + orbit.b - world.mouse.y * 0.02, 0.2, 1.5); sph.radius *= orbit.z; off.setFromSpherical(sph).add(play.look);
  if (k < 1) { camera.position.lerpVectors(from.pos, off, k); camera.position.y += Math.sin(k * Math.PI) * 0.8; world.look.lerpVectors(from.look, play.look, k); } else { const q = 1 - Math.exp(-dt * 7); camera.position.lerp(off, q); world.look.lerp(play.look, q); }
  // El jefe entra: la cámara baja hasta él
  const c = game.cine; cineK = c ? ease(clamp(Math.min(c.t / 0.8, (c.dur - c.t) / 0.7), 0, 1)) : Math.max(0, cineK - dt * 3);
  if (cineK > 0 && game.boss) { const h = SIZE[game.boss.type][1], bx = Math.min(X(game.boss.x), 4.4), bz = Z(game.boss.y); camera.position.lerp(tmp.set(bx - 2.5 - h * 0.45, h * 0.42, bz + 2.6 + h * 0.95), cineK); world.look.lerp(tmp.set(bx - h * 0.42, h * 0.62, bz), cineK); }
}

// -------------------------------------------------------------- calidad
const QKEY = 'muro-de-escudos:graficos'; let auto = true;
function quality(v) { auto = v === 'auto'; world.ceiling = 0; world.setLevel(auto ? 2 : clamp(+v, 0, LEVELS.length - 1)); try { localStorage.setItem(QKEY, v); } catch { /* sin almacenamiento */ } }
const options = game.ui.showOptions.bind(game.ui);
game.ui.showOptions = (back) => {
  options(back); const row = document.createElement('label'); row.className = 'row'; row.innerHTML = `Gráficos <select id="o-gfx"><option value="auto">Automático</option>${LEVELS.map((l, i) => `<option value="${i}">${l.name[0].toUpperCase()}${l.name.slice(1)}</option>`).join('')}</select>`;
  const s = row.querySelector('select'); s.value = auto ? 'auto' : String(world.level); s.addEventListener('change', () => quality(s.value)); overlay.querySelector('.row.check').before(row);
};

const credits = game.ui.showCredits.bind(game.ui);
game.ui.showCredits = () => { credits(); const p = overlay.querySelectorAll('.panel p'); p[1].textContent = 'Hecho en 3D con Three.js. Todas las figuras se tallan por código, sin modelos ni imágenes.'; p[2].innerHTML = 'Los sonidos y la música también se generan por código. La versión anterior en 2D sigue en <a href="clasico.html">la versión clásica</a>.'; };

// ---------------------------------------------- tamaño, bucle y arranque
const coarse = matchMedia('(pointer: coarse)'), rotateBox = $('#rotate'); let skipped = false;
function resize() {
  const vw = innerWidth || 1280, vh = innerHeight || 720, a = vw / vh; box.w = Math.max(1280, 720 * a); box.h = Math.max(720, 1280 / a); box.s = vw / box.w;
  Object.assign(stage.style, { width: `${box.w}px`, height: `${box.h}px`, transform: `scale(${box.s})` }); stage.style.setProperty('--ox', `${(box.w - 1280) / 2}px`); stage.style.setProperty('--oy', `${(box.h - 720) / 2}px`);
  const d = Math.min(devicePixelRatio || 1, 2); lab.width = Math.round(vw * d); lab.height = Math.round(vh * d); world.resize(vw, vh);
  const small = coarse.matches && Math.min(vw, vh) < 620, ask = small && vh > vw && !skipped; hud.big = small; document.body.classList.toggle('touch', small); rotateBox.classList.toggle('on', ask); if (ask && game.state === 'playing') game.togglePause();
}
$('#rotate-skip').addEventListener('click', () => { skipped = true; resize(); });
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { game.audio.setHidden(document.hidden); if (document.hidden && game.state === 'playing') game.togglePause(); });

let frames = 0;
function step(dt) {
  game.update(dt);
  const inBattle = game.level && ['playing', 'paused', 'victory', 'defeat'].includes(game.state);
  if (inBattle && battle !== game.ravens) enter(); else if (!inBattle && battle) leave();
  if (!battle && castZone !== (game.ui.menuZone || 'aldea')) showcase(game.ui.menuZone || 'aldea');
  const pdt = game.state === 'paused' ? 0 : dt;
  moveCamera(dt); camera.lookAt(world.look);
  if (battle) { sync(pdt); preview(game.time); hud.update(box); } else playCast(dt, game.time);
  updateDying(pdt); fx.update(pdt); labels(game.time);
  document.body.classList.toggle('battle', !!battle); document.body.classList.toggle('cine', !!(battle && game.cine));
  // Trabajo de fondo: figuras del nivel y retratos
  if (battle && warm.length) warm.shift()(); else if (!battle || intro < 6 || game.menu || ++frames % 40 === 0) portraits.pump(6);
}
let last = performance.now(), n = 0;
function frame(now) {
  const real = (now - last) / 1000, dt = clamp(real, 0.001, 0.05); last = now;
  step(dt); world.render(dt);
  if (++n > 40 && auto && !document.hidden && real < 0.25 && !warm.length && !portraits.queue.length) world.adapt(real);
  requestAnimationFrame(frame);
}
window.__v = { game, world, step, hud, fx, portraits, units, foes, quality, orbit: (o) => { orbit = { ...orbit, ...o }; }, skip: () => { intro = 99; } };
let stored = 'auto'; try { stored = localStorage.getItem(QKEY) || 'auto'; } catch { /* sin almacenamiento */ }
quality(stored); resize();
(document.fonts?.ready ?? Promise.resolve()).finally(() => { game.init(); step(0.016); world.render(0.016); document.body.classList.remove('loading'); last = performance.now(); requestAnimationFrame(frame); });
