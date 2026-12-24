// =====================================================================
//  Efectos 3D: partículas del juego llevadas al mundo, fuegos, rayos,
//  alud, tentáculos, anillos en el suelo y pedazos que ruedan.
// =====================================================================
import * as THREE from 'three';
import { Particles } from '../effects.js';
import { time } from './materials.js';
import { X, Z } from './world.js';
import { cached, flame, halo } from './models.js';
import { makeTentacle } from './enemies3d.js';

const rnd = (a, b) => a + Math.random() * (b - a);
export const laneOf = (y) => Math.max(0, Math.min(4, Math.round((y - 200) / 100)));

/** Las reglas siguen pidiendo partículas en píxeles: aquí se convierten en 3D. */
export class Particles3D extends Particles {
  constructor(world, fx) { super(); this.world = world; this.fx = fx; this.n = 0; }
  update() { this.n = 0; }
  draw() {}
  add(p) {
    if (++this.n > 70) return; // tope por paso para no saturar
    const r = laneOf(p.y + 15), base = 230 + r * 100, h = Math.max(0.04, (base - p.y) / 100 + 0.08);
    const rect = p.shape === 'rect', size = (rect ? (p.w || 6) : p.size2 > (p.size || 3) ? (p.size + p.size2) / 2 : p.size || 3) / 100 * (p.glow ? 2.1 : 2.6);
    this.world.sparks.add(X(p.x), h, Z(200 + r * 100) + rnd(-0.16, 0.22), (p.vx || 0) / 100, -(p.vy || 0) / 100, rnd(-0.35, 0.35), p.color || '#fff', size, p.life ?? 1,
      p.glow ? { power: 3.2, gravity: (p.ay || 0) / 100 } : { solid: (p.alpha ?? 1) < 0.6 ? p.alpha * 0.32 : 0.8, power: 0.55, gravity: (p.ay || 0) / 100 });
  }
  explosion(x, y) {
    super.explosion(x, y);
    const z = Z(200 + laneOf(y) * 100);
    this.world.flash = 1.1; this.fx.shock(X(x), z, '#ffb040', 2.6);
    this.world.sparks.burst(40, X(x), 0.4, z, ['#ff7a1c', '#ffd060', '#ff3a0c'], { speed: 4.5, up: 4.5, size: 0.11, life: 0.8, gravity: 5, power: 5 });
    this.world.sparks.burst(14, X(x), 0.5, z, '#5a5460', { speed: 1.4, up: 1.6, size: 0.9, life: 1.5, solid: 0.26, power: 0.4 });
  }
}

/** Anillo mágico sobre el suelo. */
export function groundRing(color, { size = 1, dash = 0, spin = 0.5, width = 0.06, fill = 0.12, power = 1 } = {}) {
  const m = new THREE.Mesh(cached('ground-ring', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(color) }, uT: time, uP: { value: power }, uD: { value: dash }, uS: { value: spin }, uW: { value: width }, uF: { value: fill } },
    vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform vec3 uC; uniform float uT, uP, uD, uS, uW, uF; void main(){ float r = length(v) * 2., a = atan(v.y, v.x) / 6.2832 + uT * uS * .1;
      float ring = (1. - smoothstep(0., uW, abs(r - .9))); if (uD > 0.) ring *= smoothstep(.3, .36, fract(a * uD)); ring += (1. - smoothstep(0., uW * .5, abs(r - .72))) * .5 * step(.01, uD);
      float k = ring + (1. - smoothstep(.2, 1., r)) * uF; gl_FragColor = vec4(uC * uP * 1.6, clamp(k, 0., 1.)); }`,
  }));
  m.scale.setScalar(size); m.position.y = 0.03; m.renderOrder = 1;
  return m;
}

const chunkGeo = new THREE.DodecahedronGeometry(0.1, 0), snowGeo = new THREE.IcosahedronGeometry(1, 1);
const CHUNK = {
  stone: new THREE.MeshStandardMaterial({ color: '#7d848d', roughness: 0.95, flatShading: true }),
  ice: new THREE.MeshStandardMaterial({ color: '#9adcff', roughness: 0.12, emissive: '#1a4a7a', emissiveIntensity: 0.5, flatShading: true }),
  wood: new THREE.MeshStandardMaterial({ color: '#7a4c2a', roughness: 0.85, flatShading: true }),
};
const snowMat = new THREE.MeshStandardMaterial({ color: '#e4eef8', roughness: 0.9, flatShading: true, emissive: '#1c3050', emissiveIntensity: 0.35 });

export class Effects {
  constructor(world, game) {
    this.world = world; this.game = game; this.scene = world.scene;
    this.fires = new Map(); this.bolts = new Map(); this.chunks = []; this.shocks = [];
    this.balls = new THREE.InstancedMesh(snowGeo, snowMat, 46); this.balls.castShadow = true; this.balls.visible = false; this.balls.frustumCulled = false; this.scene.add(this.balls);
    this.seeds = Array.from({ length: 46 }, () => [rnd(-0.2, 1.7), rnd(-0.46, 0.46), rnd(0.1, 0.3), rnd(0, 6), rnd(0, 0.35)]);
  }

  clear() {
    for (const map of [this.fires, this.bolts]) { for (const m of map.values()) this.scene.remove(m); map.clear(); }
    for (const c of this.chunks.splice(0)) this.scene.remove(c); for (const s of this.shocks.splice(0)) this.scene.remove(s.m);
    this.balls.visible = false;
  }

  /** Rompe una figura en pedazos que ruedan por la nieve. */
  shatter(x, z, kind = 'stone', size = 1, y = 0) {
    const n = Math.round(13 * Math.min(2.6, size)), col = kind === 'ice' ? ['#dff6ff', '#8fd4ff'] : ['#aab3be', '#dfe8f2'];
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(chunkGeo, CHUNK[kind]), a = Math.random() * 6.28, v = 0.5 + Math.random() * 1.7 * Math.sqrt(size), s = 0.9 * Math.min(1.9, size);
      c.position.set(x + Math.cos(a) * 0.16 * size, y + 0.12 + Math.random() * 0.85 * size, z + Math.sin(a) * 0.16 * size); c.scale.set((0.6 + Math.random()) * s, (0.5 + Math.random() * 0.8) * s, (0.6 + Math.random()) * s);
      c.castShadow = true; c.userData = { v: new THREE.Vector3(Math.cos(a) * v + 0.5, 0.8 + Math.random() * 2 * Math.sqrt(size), Math.sin(a) * v), r: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(9), t: Math.random() * 0.4 };
      this.chunks.push(c); this.scene.add(c);
    }
    this.world.sparks.burst(kind === 'ice' ? 34 : 24, x, 0.4 * size, z, col, { speed: 1.5 * size, up: 1.6 * size, size: kind === 'ice' ? 0.09 : 0.2 * size, life: 0.9, gravity: 1.6, ...(kind === 'ice' ? { power: 2.4 } : { solid: 0.5, power: 0.4 }) });
    if (this.game.save.settings.shake) this.world.shake = Math.min(0.5, this.world.shake + 0.16 * size);
  }

  shock(x, z, color, size) { const m = groundRing(color, { size: 0.3, width: 0.16, fill: 0.2, power: 1.5 }); m.position.set(x, 0.05, z); this.scene.add(m); this.shocks.push({ m, t: 0, size }); }

  makeFire(f) {
    const g = new THREE.Group(), n = Math.max(2, Math.min(7, Math.round(f.radius / 21))), w = (f.radius * 1.8) / 100;
    for (let i = 0; i < n; i++) { const q = flame(0.42, 0.6, f.green ? 'green' : 'fire'); q.position.set(-w / 2 + ((i + 0.5) / n) * w, 0, rnd(-0.22, 0.28)); q.userData.h = rnd(0.5, 0.85); g.add(q); }
    const glow = halo(f.green ? '#2cff5a' : '#ff5a14', w * 1.25, 0.6); glow.position.y = 0.15; g.add(glow);
    g.position.set(X(f.x), 0.02, f.lane - 2); return g;
  }

  /** Rayo: cilindros finos en zigzag, del cielo si empieza arriba. */
  makeBolt(b) {
    if (b.tentacle) { const g = makeTentacle(); g.position.set(X(b.x) + 0.42, -1.5, laneOf(b.y) - 2 + 0.12); g.scale.setScalar(1.25); this.world.sparks.burst(20, X(b.x), 0.2, laneOf(b.y) - 2, ['#8fd8f0', '#e8fbff'], { speed: 1.8, up: 2.6, size: 0.08, life: 0.8, gravity: 5, power: 1.6 }); return g; }
    const g = new THREE.Group(), [x0, y0] = b.pts[0], [x1, y1] = b.pts.at(-1), sky = y0 < 60, wide = b.width / 3;
    const A = new THREE.Vector3(X(x0), sky ? 9 : 0.6, sky ? laneOf(y1) - 3 : laneOf(y0 + 10) - 2), B = new THREE.Vector3(X(x1), sky ? 0 : 0.6, laneOf(y1 + (sky ? 0 : 10)) - 2);
    const walk = (P, Q, w, bright) => {
      const n = Math.max(4, Math.round(P.distanceTo(Q) / 0.42)), pts = []; for (let i = 0; i <= n; i++) { const p = P.clone().lerp(Q, i / n); if (i && i < n) p.add(new THREE.Vector3(rnd(-0.2, 0.2), rnd(-0.12, 0.12), rnd(-0.2, 0.2))); pts.push(p); }
      for (const [r, c, o] of [[0.014 * w, new THREE.Color('#fffbe0').multiplyScalar(6 * bright), 1], [0.05 * w, new THREE.Color('#5a9aff').multiplyScalar(1.6 * bright), 0.45]]) {
        const path = new THREE.CurvePath(); for (let i = 0; i < n; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(path, n * 2, r, 5), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
      }
      return pts;
    };
    const pts = walk(A, B, wide, 1);
    if (sky) { for (let i = 0; i < 3; i++) { const p = pts[Math.floor(rnd(3, pts.length - 4))]; walk(p, p.clone().add(new THREE.Vector3(rnd(-1.2, 1.2), rnd(-1.8, -0.8), rnd(-0.5, 0.5))), wide * 0.45, 0.7); } this.world.flash = 1.5; this.shock(B.x, B.z, '#8ac4ff', 1.8); this.world.sparks.burst(16, B.x, 0.1, B.z, ['#fff2a0', '#9fc4ff'], { speed: 2.6, up: 3.2, size: 0.06, life: 0.5, gravity: 6, power: 5 }); } else this.world.flash = Math.max(this.world.flash, 0.45);
    return g;
  }

  update(dt) {
    const { game, scene } = this, live = game.level ? game : { fires: [], bolts: [], event: null };
    for (const f of live.fires) {
      let m = this.fires.get(f); if (!m) { m = this.makeFire(f); this.fires.set(f, m); scene.add(m); }
      const a = Math.min(1, f.life * 1.5, (f.max - f.life) * 5 + 0.1); m.children.forEach((q, i) => { if (q.userData.h) q.scale.set(0.42, q.userData.h * a * (1 + Math.sin(time.value * 9 + i * 2) * 0.12), 1); else q.material.uniforms.uP.value = 0.6 * a; });
    }
    for (const [f, m] of this.fires) if (!live.fires.includes(f)) { scene.remove(m); this.fires.delete(f); }
    for (const b of live.bolts) {
      let m = this.bolts.get(b); if (!m) { m = this.makeBolt(b); this.bolts.set(b, m); scene.add(m); }
      const k = b.life / b.max;
      if (b.tentacle) { const up = Math.min(1, (1 - k) * 3.2), hit = Math.max(0, Math.min(1, (1 - k - 0.32) * 6)); m.position.y = -1.5 * (1 - up) - Math.max(0, 0.25 - k) * 6; m.userData.list.forEach((s, i) => { s.rotation.z = -0.06 + hit * (i > 1 ? 0.42 : 0.08) * Math.min(1, k * 3) + Math.sin(time.value * 9 - i) * 0.05; }); } else m.children.forEach((c) => { c.material.opacity = k * (Math.random() < 0.25 ? 0.4 : 1); });
    }
    for (const [b, m] of this.bolts) if (!live.bolts.includes(b)) { scene.remove(m); if (!b.tentacle) m.children.forEach((c) => { c.geometry.dispose(); c.material.dispose(); }); this.bolts.delete(b); }

    // Alud: bolas de nieve que ruedan por el carril
    const ev = live.event, roll = ev?.kind === 'avalancha' && ev.x !== undefined && ev.x > -150; this.balls.visible = !!roll;
    if (roll) {
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      this.seeds.forEach(([x, z, r, p, h], i) => this.balls.setMatrixAt(i, M.compose(new THREE.Vector3(X(ev.x) + x, r * 0.8 + h * (1 + Math.sin(time.value * 14 + p)) * 0.6, ev.lane - 2 + z), Q.setFromEuler(E.set(p, p, time.value * 9 + p)), new THREE.Vector3(r, r, r)))); this.balls.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 4; i++) this.world.sparks.add(X(ev.x) + rnd(-0.3, 1.8), rnd(0.1, 0.8), ev.lane - 2 + rnd(-0.5, 0.5), rnd(0, 1.6), rnd(0.4, 1.8), rnd(-0.5, 0.5), '#eef5fc', rnd(0.2, 0.55), rnd(0.5, 1.1), { solid: 0.45, power: 0.5, gravity: 1.2 });
    }
    this.world.stormTo = ev?.kind === 'ventisca' ? 1 : 0; this.world.glowTo = ev?.kind === 'aurora' ? 1 : 0;

    for (let i = this.shocks.length - 1; i >= 0; i--) { const s = this.shocks[i]; s.t += dt * 2.2; s.m.scale.setScalar(0.3 + s.size * (1 - (1 - Math.min(1, s.t)) ** 3)); s.m.material.uniforms.uP.value = 1.5 * Math.max(0, 1 - s.t); if (s.t >= 1) { scene.remove(s.m); s.m.material.dispose(); this.shocks.splice(i, 1); } }
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i], u = c.userData; u.t += dt; u.v.y -= 8 * dt; c.position.addScaledVector(u.v, dt);
      if (c.position.y < 0.05) { c.position.y = 0.05; if (u.v.y < -0.6) u.v.y *= -0.33; else u.v.y = 0; u.v.x *= 0.72; u.v.z *= 0.72; u.r.multiplyScalar(0.7); }
      c.rotation.x += u.r.x * dt; c.rotation.y += u.r.y * dt; c.rotation.z += u.r.z * dt;
      if (u.t > 2.2) c.scale.multiplyScalar(Math.exp(-dt * 5)); if (u.t > 3.2) { scene.remove(c); this.chunks.splice(i, 1); }
    }
  }
}
