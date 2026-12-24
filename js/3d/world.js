// =====================================================================
//  Escenario 3D: luces, cielo, nieve, partículas, cámara y efectos.
// =====================================================================
import * as THREE from 'three';
import { EffectComposer } from '../../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from '../../vendor/three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/three/addons/postprocessing/OutputPass.js';
import { time, makeSnow, makeCarved, makeAurora, makeGlow, makeWater } from './materials.js';
import { treeGeometry, mountainGeometry, makeHall, fenceGeometry, rockGeometry, torch, iceGeometry, spireGeometry, deadTreeGeometry, FIRE_LIGHT } from './models.js';

// Píxeles del juego 2D -> unidades del mundo (100 px = 1 casilla)
export const X = (px) => (px - 660) / 100;
export const Z = (py) => (py - 400) / 100;
const rnd = (a, b) => a + Math.random() * (b - a);

/** Alrededores azules de noche con aurora y fuego: dan los reflejos del metal y el barniz. */
export function nightEnvironment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0a1530');
  const add = (color, k, pos, size) => { const m = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })); m.position.set(...pos); s.add(m); };
  add('#bcd4ff', 9, [-6, 9, 5], 1.5);      // luna
  add('#35e8a0', 1.3, [0, 3.5, -11], 3.4);  // aurora
  add('#8a5aff', 1.6, [7, 5, -9], 2.6);
  add('#ff7a24', 5, [-8, 0.6, 2], 1.5);     // antorchas
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#33466c' }));
  floor.position.y = -2; s.add(floor);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.05).texture;
  p.dispose();
  return t;
}

/** Último retoque: miniatura (desenfoque arriba y abajo), viñeta, color y grano. */
const Grade = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uTilt: { value: 1 }, uT: time, uTx: { value: new THREE.Vector2() }, uAA: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uTilt, uT, uAA; uniform vec2 uTx;
    float lu(vec3 c){ return sqrt(clamp(dot(c, vec3(.299, .587, .114)), 0., 1.)); }
    vec3 tx(vec2 p){ return min(texture2D(tDiffuse, p).rgb, vec3(12.)); }
    /** Suaviza los bordes dentados (FXAA) cuando no hay multimuestreo. */
    vec3 soft(vec2 p, vec3 m){
      float a = lu(tx(p - uTx)), b = lu(tx(p + vec2(uTx.x, -uTx.y))), c = lu(tx(p + vec2(-uTx.x, uTx.y))), d = lu(tx(p + uTx)), l = lu(m);
      float lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d))); if (hi - lo < max(.03, hi * .11)) return m;
      vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03, .008)), -8., 8.) * uTx;
      vec3 s = .5 * (tx(p - g * .1667) + tx(p + g * .1667)), w = s * .5 + .25 * (tx(p - g * .5) + tx(p + g * .5)); float lw = lu(w);
      return lw < lo || lw > hi ? s : w;
    }
    void main(){
      float d = max(smoothstep(.66, 1., vUv.y), (1. - smoothstep(0., .17, vUv.y)) * .55) * uTilt;
      vec3 c = texture2D(tDiffuse, vUv).rgb; if (uAA > .5) c = soft(vUv, c);
      if (d > .01) {
        vec3 s = c; float w = 1.;
        for (int i = 0; i < 22; i++) { float a = float(i) * 2.39996, r = sqrt(float(i) + .6) * 1.15 * d;
          vec3 q = min(texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * uPx).rgb, vec3(6.)); s += q; w += 1.; }
        c = s / w;
      }
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, 1.12);
      c *= mix(vec3(.93, .98, 1.09), vec3(1.05, 1., .95), smoothstep(.02, .6, l)); // sombras frías, luces cálidas
      vec2 q = vUv - .5; c *= 1. - dot(q, q) * .85;
      c += (fract(sin(dot(vUv * 913.7 + uT, vec2(12.98, 78.23))) * 43758.5) - .5) * .012 * (l + .05);
      gl_FragColor = vec4(max(c, 0.), 1.);
    }`,
};

/** Partículas (chispas, nieve, astillas de luz): un solo dibujado para todas. */
class Sparks {
  constructor(max = 1500) {
    this.max = max; this.i = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max);
    this.life = new Float32Array(max); this.full = new Float32Array(max); this.g = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('aC', new THREE.BufferAttribute(this.c, 4)); geo.setAttribute('aS', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uH: { value: 800 } },
      vertexShader: 'attribute vec4 aC; attribute float aS; varying vec4 vC; uniform float uH; void main(){ vC = aC; vec4 m = modelViewMatrix * vec4(position, 1.); gl_PointSize = aS * uH / -m.z; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec4 vC; void main(){ float d = (1. - smoothstep(.12, .5, length(gl_PointCoord - .5))); if (d < .01) discard; gl_FragColor = vec4(vC.rgb * d, vC.a * d); }',
    });
    this.mesh = new THREE.Points(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.base = new Float32Array(max * 4);
  }

  /** solid: 0 = luz que se suma, 1 = opaca (nieve, humo). */
  add(x, y, z, vx, vy, vz, color, size, life, { gravity = 0, solid = 0, power = 1 } = {}) {
    const i = this.i = (this.i + 1) % this.max, c = Sparks.C.set(color);
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.base.set([c.r * power, c.g * power, c.b * power, solid], i * 4);
    this.s[i] = size; this.life[i] = this.full[i] = life; this.g[i] = gravity;
  }

  burst(n, x, y, z, color, { speed = 1.5, up = 1.5, size = 0.05, life = 0.6, ...o } = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * rnd(0.2, 1); this.add(x, y, z, Math.cos(a) * s, up * rnd(0.1, 1), Math.sin(a) * s, Array.isArray(color) ? color[i % color.length] : color, size * rnd(0.6, 1.4), life * rnd(0.6, 1.3), o); }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.c[i * 4 + 3] = 0; this.c[i * 4] = this.c[i * 4 + 1] = this.c[i * 4 + 2] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.full[i]), j = i * 3, f = Math.min(1, k * 1.8);
      this.v[j + 1] -= this.g[i] * dt;
      for (let a = 0; a < 3; a++) this.p[j + a] += this.v[j + a] * dt;
      if (this.p[j + 1] < 0.02 && this.g[i] > 0) { this.p[j + 1] = 0.02; this.v[j] *= 0.6; this.v[j + 2] *= 0.6; this.v[j + 1] = 0; }
      for (let a = 0; a < 4; a++) this.c[i * 4 + a] = this.base[i * 4 + a] * f;
    }
    for (const k of ['position', 'aC', 'aS']) this.mesh.geometry.attributes[k].needsUpdate = true;
  }
}
Sparks.C = new THREE.Color();

// De más a menos bonito; se elige solo según la velocidad del equipo
export const LEVELS = [
  { name: 'ultra', scale: 1, px: 4.2e6, msaa: 4, shadow: 4096, tilt: 1, lights: 6 },
  { name: 'altos', scale: 0.9, px: 2.1e6, msaa: 4, shadow: 2048, tilt: 1, lights: 6 },
  { name: 'medios', scale: 0.8, px: 1.1e6, msaa: 2, shadow: 1536, tilt: 1, lights: 5 },
  { name: 'bajos', scale: 0.72, px: 5.2e5, msaa: 0, shadow: 1024, tilt: 0.7, lights: 4 },
  { name: 'mínimos', scale: 0.6, px: 3.2e5, msaa: 0, shadow: 1024, tilt: 0, lights: 3 },
];

/** Ambiente de cada zona. */
export const ZONES = {
  aldea: { sky: '#050b1c', fog: '#14264a', dense: 0.026, moon: '#b4ccff', moonK: 1.75, hemi: 0.62, tint: '#ffffff', ice: 0, aurora: 1, env: 0.5, rim: '#4dffb4', mount: 1, trees: 1 },
  bosque: { sky: '#030908', fog: '#12302e', dense: 0.05, moon: '#a8d8d0', moonK: 1.35, hemi: 0.55, tint: '#c4dcd8', ice: 0, aurora: 0.35, env: 0.42, rim: '#3affa0', mount: 0, trees: 1, props: 'dead' },
  fiordo: { sky: '#061230', fog: '#1a3c66', dense: 0.03, moon: '#c4dcff', moonK: 1.9, hemi: 0.7, tint: '#eef6ff', ice: 0, aurora: 0.85, env: 0.62, rim: '#4adcff', mount: 1, trees: 0.45, sea: true },
  glaciar: { sky: '#071a34', fog: '#3a78a8', dense: 0.03, moon: '#d4ecff', moonK: 2.0, hemi: 0.85, tint: '#a8dcf4', ice: 1, aurora: 0.7, env: 0.75, rim: '#7ae0ff', mount: 1.2, trees: 0.12, props: 'ice' },
  jotunheim: { sky: '#0a0418', fog: '#30205a', dense: 0.034, moon: '#c8b0ff', moonK: 1.7, hemi: 0.6, tint: '#bcb8e0', ice: 0.55, aurora: 1.25, env: 0.55, rim: '#c04aff', mount: 1.3, trees: 0, props: 'spire' },
};

export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.autoUpdate = false; // se refrescan una imagen sí y otra no
    r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color('#050b1c');
    s.fog = new THREE.FogExp2('#14264a', 0.026);
    s.environment = nightEnvironment(r);
    s.environmentIntensity = 0.5;
    this.camera = new THREE.PerspectiveCamera(33, 1, 0.1, 160);
    this.level = 1; this.fps = 60; this.hold = 0; this.tick = 0;
    this.shake = 0;
    this.mouse = new THREE.Vector2();
    this.look = new THREE.Vector3();
    this.storm = this.glow = 0;
    this.build(); this.setZone('aldea');

    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(s, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.6, 1.0);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(Grade);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  build() {
    const s = this.scene;
    // --- Luces -------------------------------------------------------
    const moon = this.moon = new THREE.DirectionalLight('#b4ccff', 1.75);
    moon.position.set(-5.5, 9.5, 6); moon.target.position.set(-0.3, 0, 0);
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -8.2, right: 7.4, top: 5.6, bottom: -5.2, near: 2, far: 24 });
    moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.018; moon.shadow.radius = 4;
    const rim = this.rim = new THREE.DirectionalLight('#4dffb4', 0.7); rim.position.set(2, 3.6, -8);
    const face = new THREE.DirectionalLight('#ffdcb8', 1.0); face.position.set(1.5, 3.2, 9); // relleno para que se lean las caras
    this.hemi = new THREE.HemisphereLight('#4a6cb8', '#1c2744', 0.62);
    this.flashLight = new THREE.DirectionalLight('#cfe0ff', 0); this.flashLight.position.set(1, 9, 3); // relámpagos y explosiones
    s.add(moon, moon.target, rim, face, this.hemi, this.flashLight);
    // Fuegos: un número fijo de luces que se reparten entre las hogueras más cercanas
    this.fireLights = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#ff6a1c', 0, 5.2, 1.5); l.position.set(0, -5, 0); s.add(l); return l; });

    // --- Suelo -------------------------------------------------------
    const g = new THREE.PlaneGeometry(46, 30, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), C = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const out = Math.max(0, Math.max(-4.95 - x, x - 4.35, Math.abs(z) - 2.62)), k = Math.min(1, out * 1.3);
      const wave = Math.sin(x * 0.9 + z * 0.5) * 0.09 + Math.sin(x * 2.1 - z * 1.7) * 0.05 + Math.sin(z * 1.3 + 2) * 0.07;
      p.setY(i, k * (0.07 + wave) + Math.max(0, -z - 4.2) * 0.12 + (z > 3.2 ? (z - 3.2) * -0.05 : 0));
      const path = x > 4.4 && Math.abs(z) < 2.5 ? 0.9 : 1;
      C.set('#cbd7e8').multiplyScalar(path); col.set([C.r, C.g, C.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    this.ground = new THREE.Mesh(g, makeSnow()); this.ground.receiveShadow = true; this.snow = this.ground.material.userData.u;
    this.flatY = Float32Array.from({ length: p.count }, (_, i) => p.getY(i));
    s.add(this.ground);
    const wm = makeWater();
    this.waters = Array.from({ length: 5 }, (_, r) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(18.2, 1.02).rotateX(-Math.PI / 2), wm); w.position.set(4.2, -0.075, r - 2); w.receiveShadow = true; w.visible = false; s.add(w); return w; });
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 26).rotateX(-Math.PI / 2), wm); this.sea.position.set(0, 0.34, -18); this.sea.visible = false; s.add(this.sea);

    // --- Bosque, rocas, valla, montañas y salón ------------------------
    const wood = this.wood = makeCarved(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const scatter = (geo, spots, shadow = true) => {
      const m = new THREE.InstancedMesh(geo, wood, spots.length);
      spots.forEach(([x, y, z, k, a], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(up, a), new THREE.Vector3(k, k, k))));
      m.castShadow = shadow; m.receiveShadow = true; m.userData.n = spots.length; s.add(m); return m;
    };
    this.trees = []; this.mounts = []; this.props = { dead: [], ice: [], spire: [] };
    let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let t = 0; t < 3; t++) {
      const spots = [];
      for (let i = 0; i < 34; i++) {
        const back = i < 25, x = back ? -9 + R() * 21 : 6.3 + R() * 4.5, z = back ? -4.1 - R() * R() * 7 : -3 + R() * 7.4;
        spots.push([x, Math.max(0, -z - 4.2) * 0.12 - 0.05, z, 0.85 + R() * 0.8, R() * 6]);
      }
      const g = treeGeometry(t + 1);
      // Solo dan sombra los árboles que están junto al tablero
      this.trees.push(scatter(g, spots.filter((p) => p[2] > -5.4), true), scatter(g, spots.filter((p) => p[2] <= -5.4), false));
    }
    for (const [kind, make, n, k] of [['dead', deadTreeGeometry, 7, 1.15], ['ice', iceGeometry, 13, 0.95], ['spire', spireGeometry, 12, 0.95]]) for (let t = 0; t < 2; t++) {
      const spots = [];
      for (let i = 0; i < n; i++) { const back = i < n * 0.62, x = back ? -5.4 + ((i + R() * 0.8) / (n * 0.62)) * 14 : 5.6 + R() * 3.6, z = back ? -3.75 - R() * 2.6 : -2.6 + R() * 5.6; spots.push([x, Math.max(0, -z - 4.2) * 0.12 - 0.04, z, k * (0.75 + R() * 0.6), R() * 6]); }
      const m = scatter(make(t + 1), spots, true); m.visible = false; this.props[kind].push(m);
    }
    for (let t = 0; t < 2; t++) scatter(rockGeometry(t + 1), Array.from({ length: 9 }, () => { const side = R() > 0.5; return [side ? 4.7 + R() * 2.2 : -5 + R() * 9, 0, side ? -2.4 + R() * 5 : 2.85 + R() * 0.5, 0.7 + R() * 1.1, R() * 6]; }));
    for (let t = 0; t < 3; t++) this.mounts.push(scatter(mountainGeometry(t * 2 + 1), Array.from({ length: 5 }, (_, i) => [-24 + (i * 3 + t) * 3.7 + R() * 2, -1.2, -15 - R() * 9 - (i % 2) * 5, 1.1 + R() * 1.15, R() * 6]), false));
    const fence = new THREE.Mesh(fenceGeometry(), wood); fence.position.set(0, 0.04, -2.95); fence.castShadow = fence.receiveShadow = true; s.add(fence);
    const hall = makeHall(); hall.position.set(-7.05, 0, 0); s.add(hall);
    this.torches = [-1.0, 1.0].map((z, i) => { const t = torch(); t.position.set(-5.68, 0, z * 1.02); s.add(t); const l = new THREE.PointLight('#ff7424', 3, 5, 1.6); l.position.set(-5.5, 1.35, z * 1.02); l.userData.i = i * 7; s.add(l); return l; });

    // --- Cielo -------------------------------------------------------
    this.auroras = [];
    [['#1dff9a', '#3a6bff', 1, -30, 6, 62, 15], ['#46ffb0', '#b04aff', 4, -36, 10, 74, 17], ['#12d8a8', '#ff4ab0', 8, -42, 13, 84, 14]].forEach(([a, b, k, z, y, w, h]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 120, 1), makeAurora(a, b, k)); m.position.set(4 - k, y, z); this.auroras.push(m.material.uniforms.uK); s.add(m);
    });
    const stars = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) stars.set([rnd(-70, 70), rnd(2, 60), -60 + rnd(-6, 6)], i * 3);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfe0ff', size: 0.2, fog: false, transparent: true, opacity: 0.9 })));
    const mg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), makeGlow('#a8c8ff', 1.2)); mg.position.set(-17, 20, -50); mg.scale.setScalar(26); s.add(mg);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8f1ff').multiplyScalar(2.2), fog: false })); disc.position.set(-17, 20, -49.5); s.add(disc);

    // --- Nieve que cae y chispas --------------------------------------
    const n = 700, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([rnd(-10, 10), rnd(0, 9), rnd(-8, 8)], i * 3);
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.snowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uH: { value: 800 }, uWind: { value: 0 } },
      vertexShader: `uniform float uT, uH, uWind; varying float vA; void main(){ vec3 p = position; float r = fract(p.x * 7.13 + p.z * 3.7);
        p.y = mod(p.y - uT * (.35 + r * .5), 9.); p.x += sin(uT * (.4 + r) + p.z * 3.) * .35 + uT * .12 - uWind; p.x = mod(p.x + 10., 20.) - 10.; p.z += cos(uT * .5 + r * 9.) * .25;
        vec4 m = modelViewMatrix * vec4(p, 1.); vA = .35 + r * .55; gl_PointSize = (.022 + r * .034) * (1. + min(uWind, 1.) * .5) * uH / -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: 'varying float vA; void main(){ float d = (1. - smoothstep(.1, .5, length(gl_PointCoord - .5))); gl_FragColor = vec4(vec3(.82, .9, 1.), d * vA); }',
    });
    const fall = new THREE.Points(ng, this.snowMat); fall.frustumCulled = false; fall.renderOrder = 6; s.add(fall);
    this.sparks = new Sparks(); s.add(this.sparks.mesh);
  }

  resize(w, h) {
    const q = LEVELS[this.level], dpr = Math.min(Math.min(window.devicePixelRatio || 1, 2) * q.scale, Math.sqrt(q.px / (w * h))); // tope de píxeles por nivel
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.grade.uniforms.uPx.value.set(1 / w, 1 / h).multiplyScalar(h / 760);
    this.grade.uniforms.uTx.value.set(1 / (w * dpr), 1 / (h * dpr));
    const px = (h * dpr) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.snowMat.uniforms.uH.value = this.sparks.mat.uniforms.uH.value = px;
  }

  setLevel(i) {
    this.level = i;
    const q = LEVELS[i], t = this.composer;
    this.moon.shadow.mapSize.setScalar(q.shadow); this.moon.shadow.map?.dispose(); this.moon.shadow.map = null; this.renderer.shadowMap.needsUpdate = true;
    t.renderTarget1.samples = t.renderTarget2.samples = q.msaa; t.renderTarget1.dispose(); t.renderTarget2.dispose();
    this.grade.uniforms.uTilt.value = q.tilt; this.grade.uniforms.uAA.value = q.msaa ? 0 : 1;
    this.fireLights.forEach((l, k) => { l.visible = k < q.lights; });
    this.resize(window.innerWidth, window.innerHeight);
  }

  /** Ajusta la calidad para mantener la fluidez en cada equipo. */
  adapt(real) {
    this.fps += (1 / Math.max(0.004, real) - this.fps) * 0.04;
    if ((this.hold += real) < 2.2) return;
    if (this.fps < 34 && this.level < LEVELS.length - 1) { this.setLevel(this.level + 1); this.hold = 0; this.fps = 45; this.ceiling = this.level; } else if (this.fps > 57 && this.level > (this.ceiling ?? 0) && this.hold > 6) { this.setLevel(this.level - 1); this.hold = 0; }
  }

  /** Cambia el escenario entero: cielo, luces, suelo, agua y vegetación. */
  setZone(key, waterLanes = []) {
    const z = this.zone = ZONES[key], s = this.scene; this.zoneKey = key;
    s.background.set(z.sky); s.fog.color.set(z.fog); s.fog.density = this.fogBase = z.dense; s.environmentIntensity = z.env;
    this.moon.color.set(z.moon); this.moon.intensity = z.moonK; this.hemi.intensity = z.hemi; this.hemi.color.set(z.fog).lerp(new THREE.Color('#5a80d0'), 0.55); this.rim.color.set(z.rim);
    this.snow.uTint.value.set(z.tint); this.snow.uIce.value = z.ice;
    for (const t of this.trees) t.count = Math.round(t.userData.n * z.trees);
    for (const m of this.mounts) m.visible = z.mount > 0; for (const m of this.mounts) m.scale.y = z.mount || 1;
    for (const k in this.props) for (const m of this.props[k]) m.visible = z.props === k;
    this.sea.visible = !!z.sea;
    // Cauces: se hunde el suelo bajo los carriles de agua
    const p = this.ground.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), zz = p.getZ(i), r = Math.round(zz + 2), wet = waterLanes.includes(r) && x > -4.9 && x < 13.2 && Math.abs(zz - (r - 2)) < 0.41;
      p.setY(i, wet ? -0.42 : z.sea && zz < -5.2 ? Math.min(this.flatY[i], 0.1) : this.flatY[i]);
    }
    p.needsUpdate = true; this.ground.geometry.computeVertexNormals();
    this.waters.forEach((w, r) => { w.visible = waterLanes.includes(r); });
    for (const q of this.snow.uLane.value) q.set(0, 0, 0, 0);
    this.storm = this.glow = 0;
  }

  /** Posición de juego de la cámara; se aleja si la ventana es estrecha. */
  playPose() {
    const d = 11.9 * Math.max(1, 1.72 / this.camera.aspect), a = 0.69;
    return { pos: new THREE.Vector3(-0.6, Math.sin(a) * d, Math.cos(a) * d - 0.3), look: new THREE.Vector3(-0.6, 0.1, -0.3) };
  }

  setFires(list) {
    this.fireLights.forEach((l, i) => {
      const f = list[i];
      if (!f) { l.intensity = 0; return; }
      const t = time.value * 9 + i * 13;
      l.position.set(f.x + Math.sin(t * 0.7) * 0.03, 0.62 + Math.sin(t) * 0.04, f.z + 0.05);
      l.color.set(FIRE_LIGHT[f.v] || (f.v === 'green' ? '#2cff5a' : FIRE_LIGHT.base)); l.intensity = 2.5 * (1 + Math.sin(t) * 0.09 + Math.sin(t * 2.3) * 0.07);
    });
  }

  render(dt) {
    time.value += dt;
    this.sparks.update(dt);
    for (const l of this.torches) l.intensity = 2.6 * (1 + Math.sin(time.value * 10 + l.userData.i) * 0.1 + Math.sin(time.value * 23) * 0.06);
    // Ventisca y aurora entran y salen poco a poco
    this.storm += ((this.stormTo || 0) - this.storm) * Math.min(1, dt * 1.2); this.glow += ((this.glowTo || 0) - this.glow) * Math.min(1, dt * 1.2);
    const u = this.snowMat.uniforms; u.uT.value += dt * (1 + this.storm * 1.6); u.uWind.value += dt * this.storm * 7;
    this.scene.fog.density = this.fogBase * (1 + this.storm * 0.9);
    this.auroras.forEach((k) => { k.value = this.zone.aurora * (1 + this.glow * 1.6); });
    this.rim.intensity = 0.7 + Math.sin(time.value * 0.35) * 0.25 + this.glow * 1.8;
    this.flash = Math.max(0, (this.flash || 0) - dt * 4.5); this.flashLight.intensity = Math.min(1, this.flash) ** 2 * 0.9;
    const c = this.camera, keep = c.position.clone();
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.4); const k = this.shake * this.shake * 0.35; c.position.x += rnd(-k, k); c.position.y += rnd(-k, k); }
    c.lookAt(this.look);
    if (this.tick++ % (this.level > 3 ? 3 : 2) === 0) this.renderer.shadowMap.needsUpdate = true;
    this.composer.render(dt);
    c.position.copy(keep);
  }
}
