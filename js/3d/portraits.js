// =====================================================================
//  Retratos: las propias figuras 3D fotografiadas para cartas, menús y
//  enciclopedia. Se hacen de una en una, sin parar la partida.
// =====================================================================
import * as THREE from 'three';
import { glowK } from './materials.js';
import { nightEnvironment } from './world.js';
import { makeDefender } from './defenders3d.js';
import { makeEnemy } from './enemies3d.js';

const IDLE = {
  def: { attackAnim: 0, flash: 0, frost: 0, hp: 1, maxHp: 1, fuse: 1, armed: 9, cfg: { armTime: 1 }, c: 0, r: 0, timer: 1, charging: false },
  ene: { state: 'idle', biteTimer: 1, biteInterval: 1, slamAnim: 0, castAnim: 0, stunTimer: 0, slowTimer: 0, musicBuff: 1, hp: 1, maxHp: 1 },
};
const W = 288, H = 320;

export class Portraits {
  constructor() { this.done = new Map(); this.queue = []; }

  /** Un canvas del tamaño pedido; se rellena en cuanto el retrato está listo. */
  icon(kind, type, size, variant = null, ratio = 1) {
    const c = document.createElement('canvas'), k = Math.min(2, window.devicePixelRatio || 1) * 1.5;
    c.width = Math.round(size * k); c.height = Math.round(size * ratio * k); c.style.width = `${size}px`; c.style.height = `${size * ratio}px`;
    const key = `${kind}:${type}:${variant || ''}`, img = this.done.get(key);
    if (img) this.paint(c, img); else this.queue.unshift({ key, kind, type, variant, c });
    return c;
  }

  paint(c, img) {
    const x = c.getContext('2d'), k = Math.min(c.width / W, c.height / H);
    x.clearRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    x.drawImage(img, (c.width - W * k) / 2, (c.height - H * k) / 2, W * k, H * k);
  }

  /** Deja preparado un retrato sin mostrarlo. */
  warm(kind, type, variant = null) {
    const key = `${kind}:${type}:${variant || ''}`;
    if (!this.done.has(key) && !this.queue.some((q) => q.key === key)) this.queue.push({ key, kind, type, variant });
  }

  /** Fotografía pendientes durante unos milisegundos. Devuelve si queda trabajo. */
  pump(ms = 8) {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < ms) {
      const q = this.queue.shift();
      if (q.c && !q.c.isConnected && q.seen) continue; // ya no está en pantalla
      if (!this.done.has(q.key)) this.done.set(q.key, this.shoot(q));
      if (q.c) this.paint(q.c, this.done.get(q.key));
    }
    return this.queue.length > 0;
  }

  setup() {
    const canvas = document.createElement('canvas'), r = this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setSize(W * 2, H * 2, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.3; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.s = new THREE.Scene(); s.environment = nightEnvironment(r); s.environmentIntensity = 0.85;
    const key = new THREE.DirectionalLight('#ffe2bd', 3.3), back = new THREE.DirectionalLight('#5ab4ff', 3.2);
    key.position.set(2, 4, 4); key.castShadow = true; back.position.set(-3, 2, -4); s.add(key, back);
    this.cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 40);
  }

  shoot({ kind, type, variant }) {
    if (!this.r) this.setup();
    const m = kind === 'def' ? makeDefender(type, variant, 'se') : makeEnemy(type), U = m.userData;
    for (let i = 0; i < 3; i++) U.anim?.({ ...IDLE[kind], type }, 0.3, 1.2);
    // Los enemigos miran a la izquierda, como en el tablero
    m.rotation.y = kind === 'def' ? -0.78 : Math.PI + (type === 'lindorm' || type === 'lobo' ? 0.5 : 0.85);
    this.s.add(m); m.updateMatrixWorld(true);
    // Encuadre según las piezas talladas (sin contar halos ni llamas)
    const b = new THREE.Box3(), q = new THREE.Box3();
    m.traverse((o) => { if (o.isMesh && o.visible && o.geometry.attributes.aMat) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } });
    if (type === 'hoguera') b.max.y = Math.max(b.max.y, 0.85);
    const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3());
    const d = Math.max(z.y * 1.04, (Math.max(z.x, z.z * 0.8) * 1.0 * H) / W) / (2 * Math.tan((24 * Math.PI) / 360)) * 1.04 + z.z * 0.25;
    this.cam.position.set(c.x, c.y + d * 0.2, c.z + d); this.cam.lookAt(c);
    glowK.value = 0.24; this.r.render(this.s, this.cam); glowK.value = 1;
    const out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(this.r.domElement, 0, 0, W, H);
    this.s.remove(m); U.mat.dispose();
    return out;
  }
}
