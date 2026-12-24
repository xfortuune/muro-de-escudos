// =====================================================================
//  Materiales de la versión 3D. Todo es procedural: no hay texturas.
//
//  makeCarved(): un único material para figuras talladas. Cada vértice
//  lleva su color y aMat = (pintura, metal, rugosidad, brillo propio):
//    pintura 0 = madera vista con vetas, 1 = pintada y algo desconchada.
// =====================================================================
import * as THREE from 'three';

export const time = { value: 0 };
export const glowK = { value: 1 }; // los retratos, sin resplandor, bajan el brillo propio

// Ruido precalculado en una textura 3D que se repite: una lectura por muestra
const S = 32;
export const noiseTex = (() => {
  const d = new Uint8Array(S * S * S);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256;
  const t = new THREE.Data3DTexture(d, S, S, S);
  t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
})();
const N = { value: noiseTex };

const NOISE = /* glsl */`
uniform highp sampler3D uN;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){
  vec3 i = floor(p), f = p - i; f = f*f*(3.-2.*f);
  return textureLod(uN, (i + f + .5) / 32., 0.).r; // sin derivadas: se puede usar dentro de un if
}
float fbm(vec3 p){ return n3(p)*.54 + n3(p*2.03)*.27 + n3(p*4.1)*.13; }
vec3 bump(vec3 N, vec3 vp, float h, float dir){
  vec3 sx = dFdx(vp), sy = dFdy(vp), r1 = cross(sy, N), r2 = cross(N, sx);
  float det = dot(sx, r1) * dir;
  vec3 r = abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  float l = length(r);
  return l > 1e-12 && l < 1e12 ? r / l : N; // sin esto, un pixel degenerado ennegrece toda la imagen
}`;

export function makeCarved() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const u = { uN: N, uFlash: { value: 0 }, uStone: { value: 0 }, uFrost: { value: 0 }, uFade: { value: 1 }, uAura: { value: new THREE.Color(0, 0, 0) }, uGlowK: glowK };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMat; varying vec4 vMat; varying vec3 vP; varying float vWY;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMat = aMat; vP = position;
        vec4 wq = vec4(position, 1.);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; vP += instanceMatrix[3].xyz;
        #endif
        vWY = (modelMatrix * wq).y;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vMat; varying vec3 vP; varying float vWY;
        uniform float uFlash, uStone, uFrost, uFade, uGlowK; uniform vec3 uAura; float gH; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dist = length(fwidth(vP));
        float detail = clamp(1.2 - dist * 34., 0., 1.);
        // Vetas: anillos deformados alrededor del eje vertical y fibras largas
        // Los detalles que no se van a ver (lejos o en otro material) no se calculan
        float ring = .5, fibre = .5; float isMetal = step(.5, vMat.y);
        float soft = (1. - smoothstep(.84, .89, vMat.z)) * step(vMat.w, .01); // nieve, piel, piedra y hojas no tienen veta
        float near = clamp(1.3 - dist * 16., 0., 1.) * soft;
        if (near > .02 && isMetal < .5) { float warp = n3(vP * vec3(5., 1.6, 5.) + 3.); ring = mix(.5, .5 + .5 * sin((length(vP.xz + .13) + warp * .16) * 92. + n3(vP * vec3(22., 3., 22.)) * 3.), near); }
        if (detail > .02 && isMetal < .5) fibre = mix(.5, n3(vP * vec3(130., 9., 130.)), detail * (.35 + .65 * soft));
        float chip = 0.; if (vMat.x * soft > .01) chip = smoothstep(.755, .80, n3(vP * 21.) * .55 + n3(vP * 74.) * .45) * vMat.x * soft;
        vec3 base = diffuseColor.rgb;
        vec3 bare = vec3(.46, .27, .13) * (.62 + .55 * ring) * (.8 + .4 * fibre);
        vec3 raw = base * (.66 + .5 * ring) * (.78 + .44 * fibre);
        vec3 paint = base * (.88 + .1 * ring) * (.86 + .28 * fibre) * (.86 + .28 * n3(vP * 4.));
        vec3 wood = mix(raw, mix(paint, bare, chip), step(.01, vMat.x));
        float dent = .5; if (isMetal > .5) dent = n3(vP * 34.) * .6 + n3(vP * 90.) * .4;
        vec3 metal = base * (.72 + .5 * dent);
        diffuseColor.rgb = mix(wood, metal, isMetal);
        gH = mix((ring * .5 + fibre * .5) * mix(.0065, .0028, vMat.x) - chip * .004, dent * .007, isMetal) * detail;
        // Piedra (los trolls al morir) y escarcha
        if (uStone > .001) { float grit = fbm(vP * 26.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .36, .39) * (.55 + grit), uStone); gH = mix(gH, grit * .016 * detail, uStone); }
        float fr = 0.; if (uFrost > .01) fr = smoothstep(1. - uFrost, 1.25 - uFrost, fbm(vP * 9.) + .25);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .9, 1.), fr * .85);
        // Oscurecido suave junto al suelo: asienta las figuras en la nieve
        diffuseColor.rgb *= mix(.5, 1., smoothstep(-.02, .2, vWY));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(vMat.z + chip * .3 + (fibre - .5) * .16, .08, 1.), .9, max(uStone, fr * .4));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y * (1. - uStone);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = bump(normal, -vViewPosition, gH, faceDirection);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * vMat.w * 7. * uGlowK * (1. - uStone);
        totalEmissiveRadiance += vec3(1., .62, .32) * min(uFlash, 1.) * .26;
        totalEmissiveRadiance += uAura * (.12 + pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2) * 1.6);`);
  };
  m.customProgramCacheKey = () => 'carved';
  return m;
}

/** Nieve: tablero en damero suave, relieve, destellos y azul en la sombra. */
export function makeSnow() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, vertexColors: true });
  const u = m.userData.u = { uTint: { value: new THREE.Color('#ffffff') }, uIce: { value: 0 }, uWet: { value: new THREE.Vector2(-9, -9) }, uLane: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.uniforms.uT = time; s.uniforms.uN = N;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uT, uIce; uniform vec3 uTint; uniform vec2 uWet; uniform vec4 uLane[5]; ${NOISE}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16 + .4 * n3(vW * 3.), uIce * .85);')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 cell = vec2(vW.x + 4.8, vW.z + 2.5);
        float inB = step(0., cell.x) * step(cell.x, 9.) * step(0., cell.y) * step(cell.y, 5.);
        float chk = mod(floor(cell.x) + floor(cell.y), 2.);
        vec2 e = abs(fract(cell) - .5);
        float edge = smoothstep(.485, .5, max(e.x, e.y) + n3(vW * 9.) * .012);
        diffuseColor.rgb *= mix(1., mix(.74, 1.0, chk) * (1. - edge * .2), inB);
        diffuseColor.rgb *= .9 + .16 * fbm(vW * 2.2);
        diffuseColor.rgb *= uTint;
        // Grietas del hielo: donde dos ruidos se cruzan
        float cr = 0.; if (uIce > .01) cr = 1. - smoothstep(0., .035, abs(n3(vW * vec3(1.1, 1., 1.1) + 5.) - .5 + (n3(vW * 5.) - .5) * .12));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .42, .68), cr * uIce * .7);
        float drop = (1. - smoothstep(-.16, -.02, vW.y)); diffuseColor.rgb *= mix(vec3(1.), vec3(.3, .42, .5), drop); // orilla mojada`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float far = clamp(1.25 - length(fwidth(vW)) * 18., 0., 1.);
        normal = bump(normal, -vViewPosition, (fbm(vW * vec3(7., 1., 7.)) * .05 + n3(vW * 70.) * .003) * far, faceDirection);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Cristales que centellean al mover la cámara
        vec3 g = floor(vW * 62.); float r = h31(g + 7.);
        vec3 vd = normalize(vViewPosition);
        float tw = pow(max(0., sin(r * 90. + dot(vd, vec3(31., 17., 23.)) * 5. + uT * (.6 + r))), 26.);
        float dotm = (1. - smoothstep(.1, .45, length(fract(vW.xz * 62.) - .5)));
        totalEmissiveRadiance += vec3(.8, .92, 1.) * step(.982, r) * tw * dotm * 2.6 * far;
        totalEmissiveRadiance += vec3(.012, .026, .06);
        // Carriles marcados: color y fuerza (aliento helado, alud, poderes)
        float ln = floor(cell.y); if (ln >= 0. && ln < 5. && vW.x > -4.8) { vec4 q = uLane[int(ln)]; totalEmissiveRadiance += q.rgb * q.a * (.65 + .35 * sin(vW.x * 3. + uT * 7.)); }`);
  };
  return m;
}

/** Agua del fiordo: olas, espuma en la orilla y reflejos de la noche. */
export function makeWater() {
  const m = new THREE.MeshStandardMaterial({ color: '#0b3350', roughness: 0.09, metalness: 0.0, transparent: true, opacity: 0.93, envMapIntensity: 2.2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uN = N;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz; vQ = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec2 vQ; uniform float uT; ${NOISE}\nfloat wv;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vec3(vW.x * 1.6 + uT * .35, uT * .35, vW.z * 3.2);
        wv = fbm(q) + .5 * n3(q * 2.7 + uT * .2);
        float bank = smoothstep(.36, .5, abs(vQ.y - .5) + (n3(vec3(vW.x * 4. + uT * .5, uT * .4, vW.z * 3.)) - .5) * .13);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .9, 1.), bank * .75);
        diffuseColor.rgb += vec3(.05, .16, .2) * smoothstep(.62, .95, wv);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = bump(normal, -vViewPosition, wv * .07, faceDirection);`);
  };
  return m;
}

/** Llama en un plano que mira a la cámara; colores por encima de 1 para que resplandezca. */
const FIRE = {
  fire: [[0.95, 0.085, 0.006], [1.5, 0.36, 0.025], [2.0, 0.98, 0.22]],
  rune: [[0.02, 0.1, 0.95], [0.06, 0.45, 1.6], [0.6, 1.4, 2.2]],
  hell: [[0.55, 0.0, 0.01], [1.5, 0.08, 0.01], [2.2, 0.7, 0.1]],
  aurora: [[0.25, 0.05, 0.75], [0.02, 1.05, 0.45], [0.9, 2.0, 1.3]],
  green: [[0.03, 0.35, 0.02], [0.12, 1.2, 0.1], [0.9, 2.0, 0.5]],
};
export function makeFlame(seed = 0, set = 'fire') {
  const [A, B, C] = FIRE[set].map((v) => new THREE.Vector3(...v));
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uN: N, uT: time, uSeed: { value: seed }, uPow: { value: 1 }, uA: { value: A }, uB: { value: B }, uC: { value: C } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv;
      vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.);
      vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
      float sx = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
      vec3 right = normalize(cross(up, vec3(0., 0., 1.)));
      c.xyz += right * position.x * sx + up * position.y * sy;
      gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vUv; uniform float uT, uSeed, uPow; uniform vec3 uA, uB, uC; ${NOISE}
      void main(){
        vec2 p = vec2(vUv.x * 2. - 1., vUv.y);
        float t = uT * 1.5 + uSeed;
        float w1 = fbm(vec3(p.x * 2.1, p.y * 1.7 - t * 1.25, uSeed + t * .22));
        float w2 = fbm(vec3(p.x * 5.2 + 9., p.y * 3.6 - t * 2.3, uSeed));
        p.x += (w1 - .47) * 1.0 * p.y + (w2 - .47) * .38 * p.y;
        float width = .62 * pow(max(0., 1. - p.y), .72) * smoothstep(-.06, .2, p.y) + .02;
        float body = 1. - smoothstep(width * .25, width, abs(p.x));
        body *= (1. - smoothstep(.5, 1., p.y + w2 * .5));
        body = pow(clamp(body - (w2 - .4) * .55 * p.y, 0., 1.), 1.25);
        float core = smoothstep(.45, 1., body) * (1. - p.y * .75);
        vec3 c = mix(uA, uB, smoothstep(.08, .6, body));
        c = mix(c, uC, core);
        c *= body * uPow; float a = clamp(max(c.r, max(c.g, c.b)), 0.001, 1.); gl_FragColor = vec4(c / a, a);
      }`,
  });
}

/** Halo redondo y suave (brasas, fuego, luna). */
export function makeGlow(color, power = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: new THREE.Color(color) }, uP: { value: power } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.,0.,0.,1.);
      c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'varying vec2 vUv; uniform vec3 uC; uniform float uP; void main(){ float d = max(0., 1. - length(vUv - .5) * 2.); vec3 c = uC * d * d * d * uP; float a = clamp(max(c.r, max(c.g, c.b)), 0.001, 1.); gl_FragColor = vec4(c / a, a); }',
  });
}

/** Cortinas de aurora boreal. */
export function makeAurora(a, b, seed) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uN: N, uT: time, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uS: { value: seed }, uK: { value: 1 } },
    vertexShader: `varying vec2 vUv; uniform float uT, uS; void main(){ vUv = uv; vec3 p = position;
      p.z += sin(p.x * .16 + uT * .13 + uS) * 3.4 + sin(p.x * .41 - uT * .2 + uS * 2.) * 1.3;
      p.y += sin(p.x * .11 + uT * .1 + uS) * 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uT, uS, uK; uniform vec3 uA, uB; ${NOISE}
      void main(){
        float rays = fbm(vec3(vUv.x * 46. + uS, vUv.y * .5, uT * .16)) * fbm(vec3(vUv.x * 9. - uT * .05, uS, uT * .08)) * 3.4;
        float v = smoothstep(0., .12, vUv.y) * pow(max(0., 1. - vUv.y), 1.7);
        float ends = smoothstep(0., .16, vUv.x) * (1. - smoothstep(.84, 1., vUv.x));
        vec3 c = mix(uA, uB, smoothstep(.08, .75, vUv.y + (rays - .5) * .25));
        gl_FragColor = vec4(c * rays * v * ends * 1.55 * uK, 1.);
      }`,
  });
}

/** Tela de bandera que ondea; la textura se pinta en un canvas. */
const flags = {}; // una sola textura por país
export function makeFlag(kind) { return flags[kind] ||= paintFlag(kind); }
function paintFlag(kind) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const x = c.getContext('2d');
  const [f, cr, inner] = kind === 'no' ? ['#b80f2e', '#f4f1ea', '#0c2b6b'] : ['#0a5f9e', '#f7c81c', null];
  x.fillStyle = f; x.fillRect(0, 0, 256, 160);
  x.fillStyle = cr; x.fillRect(76, 0, 40, 160); x.fillRect(0, 60, 256, 40);
  if (inner) { x.fillStyle = inner; x.fillRect(86, 0, 20, 160); x.fillRect(0, 70, 256, 20); }
  x.globalAlpha = 0.09; // trama del tejido
  for (let i = 0; i < 256; i += 3) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect(i, 0, 1, 160); x.fillRect(0, i, 256, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <beginnormal_vertex>', `float ph = position.x * 9. - uT * 5. + modelMatrix[3].z * 3.; float am = uv.x * .055;
        vec3 objectNormal = normalize(vec3(-cos(ph) * am * 9., 0., 1.));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += sin(ph) * am; transformed.y -= uv.x * uv.x * .03;');
  };
  m.customProgramCacheKey = () => 'flag';
  return m;
}
