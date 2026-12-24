// =====================================================================
//  Interfaz de la batalla en HTML: cartas, dioses, jefe, avisos y menú
//  de mejoras. Lee el estado de Game y le devuelve las pulsaciones.
// =====================================================================
import { CONFIG } from '../config.js';

const GOD = {
  thor: '<path d="M5 6h22v10H5z"/><path d="M14 16h4v13h-4z"/>',
  loki: '<path d="M16 2c1 7 9 10 9 18a9 9 0 0 1-18 0c0-5 3-7 4-11 2 2 3 3 3 5 2-3 3-7 2-12z"/>',
  freyja: '<path d="M16 28C4 19 4 9 10 7c3-1 5 1 6 4 1-3 3-5 6-4 6 2 6 12-6 21z"/>',
};
const set = (el, k, v) => { if (el[`_${k}`] !== v) { el[`_${k}`] = v; if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v; else el.style[k] = v; } };
const cls = (el, c, on) => { const k = `_c${c}`; if (el[k] !== !!on) { el[k] = !!on; el.classList.toggle(c, !!on); } };

export class Hud {
  constructor(game, root, portraits, project) {
    this.game = game; this.root = root; this.portraits = portraits; this.project = project; this.over = false; this.big = false;
    root.innerHTML = `
      <div class="h-top"><div class="h-embers"><i></i><b>0</b></div><div class="h-cards"></div><button class="h-axe" aria-label="Quitar un defensor"><svg viewBox="0 0 32 32"><path d="M20 3l3 2-13 24-3-2z"/><path d="M18 5c5-2 10 0 12 6-4-1-7 1-9 4l-6-4z"/></svg><span>Quitar</span></button></div>
      <div class="h-right"><span class="h-name"></span><button class="h-speed" aria-label="Velocidad">x1</button><button class="h-pause" aria-label="Pausa"><i></i><i></i></button></div>
      <div class="h-boss"><b></b><div><i></i><u></u></div></div>
      <div class="h-left"><span class="h-ravens"></span><span class="h-cold"></span></div>
      <div class="h-gods"></div>
      <div class="h-prog"><span></span><div class="h-bar"><i></i></div></div>
      <div class="h-msg"></div><div class="h-banners"></div>
      <div class="h-menu"></div>
      <div class="h-cine"><i></i><i></i><div><b></b><span></span></div></div>`;
    const q = (s) => root.querySelector(s), press = (el, fn) => el.addEventListener('click', () => { game.audio.unlock(); if (game.state === 'playing' && !game.cine) fn(); });
    this.el = { embers: q('.h-embers'), num: q('.h-embers b'), cards: q('.h-cards'), axe: q('.h-axe'), name: q('.h-name'), speed: q('.h-speed'), pause: q('.h-pause'), boss: q('.h-boss'), ravens: q('.h-ravens'), cold: q('.h-cold'), gods: q('.h-gods'), prog: q('.h-prog'), bar: q('.h-bar'), msg: q('.h-msg'), banners: q('.h-banners'), menu: q('.h-menu'), cine: q('.h-cine') };
    press(this.el.axe, () => game.pressHud({ kind: 'axe' })); press(this.el.speed, () => game.toggleSpeed()); press(this.el.pause, () => game.togglePause());
    const m = this.el.menu; m.addEventListener('pointerenter', () => { this.over = true; }); m.addEventListener('pointerleave', (e) => { if (e.pointerType === 'touch') return; this.over = false; if (e.relatedTarget?.id !== 'view') game.hover = null; });
    this.press = press;
  }

  // Lo que Game pregunta a su interfaz
  hit() { return null; }
  menuHit() { return null; }
  menuContains(game, x, y) { const d = game.menu.def; return this.over || (Math.abs(x - d.x) <= 50 && Math.abs(y - d.y) <= 50); }

  /** Monta las piezas que dependen del nivel. */
  build() {
    const { game, el } = this;
    el.cards.innerHTML = ''; el.gods.innerHTML = ''; el.banners.innerHTML = ''; this.shown = new Map(); this.closeMenu();
    this.cards = game.cards.map((c, i) => {
      const cfg = CONFIG.defenders[c.type], b = document.createElement('button');
      b.className = `h-card k-${cfg.kind}`; b.title = `${cfg.name}: ${cfg.desc}`; b.innerHTML = `<span class="nm">${cfg.name}</span><span class="cost">${cfg.cost}</span><em>${i + 1}</em><i></i>`;
      b.prepend(this.portraits.icon('def', c.type, 90, null, 1.05)); this.press(b, () => game.pressHud({ kind: 'card', index: i })); el.cards.append(b); b.cd = b.querySelector('i'); return b;
    });
    this.gods = game.gods.map((g, i) => {
      const cfg = CONFIG.gods[g.key], b = document.createElement('button'); b.className = 'h-god'; b.style.setProperty('--c', cfg.color);
      b.innerHTML = `<svg viewBox="0 0 32 32">${GOD[g.key]}</svg><i></i><b></b><span><strong>${cfg.name}</strong>${cfg.desc}</span>`; this.press(b, () => game.pressHud({ kind: 'god', index: i })); el.gods.append(b); b.cd = b.querySelector('i'); b.n = b.querySelector('b'); return b;
    });
    set(el.name, 'text', game.level.endless ? game.level.name : `${game.level.id} · ${game.level.name}`);
    el.bar.querySelectorAll('u').forEach((u) => u.remove()); this.marks = '';
  }

  openMenu(d) {
    const { game } = this, m = this.el.menu; this.menuDef = d;
    m.innerHTML = `<h4>Mejorar ${d.cfg.name}</h4><div></div>`;
    for (const [key, v] of Object.entries(d.cfg.variants)) {
      const b = document.createElement('button'); b.innerHTML = `<b>${v.name}</b><p>${v.desc}</p><span class="cost">${v.cost}</span>`; b.cost = v.cost; b.prepend(this.portraits.icon('def', d.type, 132, key, 0.95));
      this.press(b, () => { if (game.chooseVariant(d, key)) this.over = false; }); m.lastChild.append(b);
    }
    m.classList.add('on');
  }
  closeMenu() { this.menuDef = null; this.over = false; this.el.menu.classList.remove('on'); }

  update(stage) {
    const { game, el } = this;
    set(el.num, 'text', String(game.emberCount)); cls(el.embers, 'pulse', game.emberPulse > 0);
    this.cards.forEach((b, i) => {
      const c = game.cards[i]; cls(b, 'on', game.selected === i); cls(b, 'poor', game.emberCount < CONFIG.defenders[c.type].cost); cls(b, 'wait', c.cooldown > 0); cls(b, 'shake', c.shake > 0);
      set(b.cd, 'transform', `scaleY(${(c.cooldown / c.max).toFixed(2)})`);
    });
    cls(el.axe, 'on', game.tool === 'axe'); set(el.speed, 'text', `x${game.speed}`); cls(el.speed, 'on', game.speed > 1);
    this.gods.forEach((b, i) => { const g = game.gods[i]; cls(b, 'on', game.tool === g.key); cls(b, 'ready', g.cooldown <= 0); set(b.cd, 'background', g.cooldown > 0 ? `conic-gradient(rgba(6,8,18,.78) ${Math.round((g.cooldown / g.max) * 100)}%, transparent 0)` : 'none'); set(b.n, 'text', g.cooldown > 0 ? String(Math.ceil(g.cooldown)) : ''); });
    // Jefe
    const boss = game.boss && !game.boss.removed ? game.boss : null; cls(el.boss, 'show', !!boss);
    if (boss) { set(el.boss.firstChild, 'text', boss.enraged ? `${boss.cfg.name}, en furia` : boss.cfg.name); cls(el.boss, 'rage', boss.enraged); const f = el.boss.querySelector('i'); set(f, 'width', `${(Math.max(0, boss.hp / boss.maxHp) * 100).toFixed(1)}%`); set(f, 'background', boss.enraged ? 'linear-gradient(90deg,#ff3a1a,#ffb36b)' : `linear-gradient(90deg,${boss.cfg.bossColor.join(',')})`); }
    set(el.ravens, 'text', `Cuervos de Odín: ${game.ravens.filter((r) => !r.used).length}`); set(el.cold, 'text', game.coldEnabled ? (game.coldMult > 1 ? 'Frío intenso' : 'Frío activo') : '');
    // Progreso
    set(el.prog.firstChild, 'text', game.level.endless ? `Oleada ${game.waves.wave}` : 'Progreso'); set(el.bar.firstChild, 'width', `${(game.waves.progress * 100).toFixed(1)}%`);
    const marks = (game.waves.hornMarks || []).map((m) => m.toFixed(3)).join(); if (marks !== this.marks) { this.marks = marks; el.bar.querySelectorAll('u').forEach((u) => u.remove()); if (marks) for (const m of marks.split(',')) { const u = document.createElement('u'); u.style.left = `${m * 100}%`; el.bar.append(u); } }
    // Avisos
    for (const b of game.banners) { let n = this.shown.get(b); if (!n) { n = document.createElement('div'); n.textContent = b.text; n.className = b.big ? 'big' : ''; n.style.color = b.color; el.banners.append(n); this.shown.set(b, n); } set(n, 'opacity', Math.max(0, Math.min(1, b.t * 4, (b.dur - b.t) * 3)).toFixed(2)); }
    for (const [b, n] of this.shown) if (!game.banners.includes(b)) { n.remove(); this.shown.delete(b); }
    const m = game.message; cls(el.msg, 'show', m && m.t < m.dur - 0.4); if (m) set(el.msg, 'text', m.text);
    // Menú de mejoras, pegado a la figura
    const d = game.menu?.def || null; if (d !== this.menuDef) { if (d) this.openMenu(d); else this.closeMenu(); }
    if (d) {
      const p = this.project(d), e = el.menu, w = e.offsetWidth, h = e.offsetHeight, up = p.top - h - 4 > 146, side = !up && p.bottom + h + 4 > stage.h - 6; // sin tapar las cartas ni la figura
      set(e, 'left', `${side ? (p.x + 56 + w < stage.w - 8 ? p.x + 56 : p.x - 56 - w) : Math.max(8, Math.min(stage.w - w - 8, p.x - w / 2))}px`); set(e, 'top', `${Math.max(146, Math.min(stage.h - h - 6, side ? (p.top + p.bottom - h) / 2 : up ? p.top - h - 4 : p.bottom + 4))}px`);
      e.querySelectorAll('button').forEach((b) => cls(b, 'poor', game.emberCount < b.cost));
    }
    // Entrada del jefe
    const c = game.cine; cls(el.cine, 'on', !!c); if (c) { const [b, s] = el.cine.lastElementChild.children; set(b, 'text', c.boss.cfg.name); set(b, 'color', c.boss.cfg.bossColor[1]); set(s, 'text', c.boss.cfg.intro); cls(el.cine, 'name', c.t > 0.9 && c.t < c.dur - 0.4); }
  }
}
