// =====================================================================
//  SpriteManager
//  Lee assets/sprites.json y carga las hojas de sprites (PNG horizontales,
//  celdas de 128x128). Las animaciones van una detrás de otra en la misma
//  fila, en el orden en que aparecen en el JSON (o con "start" explícito).
//  Si un archivo no existe, draw() devuelve false y el juego dibuja la
//  forma de color de sustitución.
// =====================================================================
export class SpriteManager {
  constructor() {
    this.units = {};
    this.loaded = 0;
    this.missing = 0;
  }

  async load(url = 'assets/sprites.json') {
    let data;
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return;
      data = await res.json();
    } catch {
      return; // sin sprites: todo usa formas
    }
    const base = data.basePath || 'assets/sprites/';
    const frameSize = data.frameSize || 128;

    for (const [name, def] of Object.entries(data.units || {})) {
      if (!def || !def.file || !def.animations) continue;
      const u = {
        img: new Image(),
        ready: false,
        size: def.frameSize || frameSize,
        scale: def.scale || 1,
        offsetY: def.offsetY || 0,
        anims: {},
      };
      let cursor = 0;
      for (const [anim, a] of Object.entries(def.animations)) {
        const start = a.start ?? cursor;
        u.anims[anim] = {
          start,
          frames: Math.max(1, a.frames | 0),
          fps: a.fps || def.fps || 8,
          loop: a.loop ?? anim !== 'death',
        };
        cursor = start + u.anims[anim].frames;
      }
      u.img.onload = () => { u.ready = true; this.loaded++; };
      u.img.onerror = () => { u.ready = false; this.missing++; };
      u.img.src = base + def.file;
      this.units[name] = u;
    }
  }

  has(name) {
    return !!this.units[name]?.ready;
  }

  /**
   * Dibuja el frame correspondiente centrado en (x, y).
   * @returns {boolean} false si no hay sprite (usar sustituto)
   */
  draw(ctx, name, anim, t, x, y, size = 110) {
    const u = this.units[name];
    if (!u || !u.ready) return false;
    const a = u.anims[anim] || u.anims.idle || u.anims.walk || Object.values(u.anims)[0];
    if (!a) return false;
    let f = Math.floor(t * a.fps);
    f = a.loop ? f % a.frames : Math.min(f, a.frames - 1);
    const s = u.size;
    const d = size * u.scale;
    ctx.drawImage(u.img, (a.start + f) * s, 0, s, s, x - d / 2, y - d / 2 + u.offsetY, d, d);
    return true;
  }
}
