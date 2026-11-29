import { CONFIG } from './config.js';
import { Game } from './game.js';

const W = CONFIG.canvas.width;
const H = CONFIG.canvas.height;

const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const game = new Game(canvas, overlay);
window.__game = game; // útil para depurar desde la consola

// ---------------------------------------------------------------------
//  Escalado responsive: el escenario lógico de 1280x720 se adapta a la
//  ventana manteniendo la proporción; el canvas usa la resolución real.
// ---------------------------------------------------------------------
function resize() {
  const vw = window.innerWidth || W, vh = window.innerHeight || H;
  const s = Math.min(vw / W, vh / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  stage.style.transform = `translate(${(vw - W * s) / 2}px, ${(vh - H * s) / 2}px) scale(${s})`;
  canvas.width = Math.max(1, Math.round(W * s * dpr));
  canvas.height = Math.max(1, Math.round(H * s * dpr));
  game.k = canvas.width / W;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ---------------------------------------------------------------------
//  Entrada (ratón y táctil con Pointer Events)
// ---------------------------------------------------------------------
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.audio.unlock();
  const p = toLogical(e);
  game.pointerMove(p.x, p.y);
  game.pointerDown(p.x, p.y, e.button);
});
canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  game.pointerMove(p.x, p.y);
});
canvas.addEventListener('pointerleave', () => { game.hover = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Cualquier toque desbloquea el audio (también en los menús HTML)
window.addEventListener('pointerdown', () => game.audio.unlock(), { once: false, passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'P') {
    game.togglePause();
  } else if ((e.key === 'f' || e.key === 'F') && game.state === 'playing') {
    game.toggleSpeed();
  } else if (e.key === 'Escape') {
    if (game.state === 'playing' && (game.selected >= 0 || game.tool)) { game.selected = -1; game.tool = null; }
    else game.togglePause();
  } else if (game.state === 'playing' && /^[1-6]$/.test(e.key)) {
    // Atajos de teclado para las cartas
    const i = +e.key - 1;
    if (game.cards[i]) {
      const r = game.ui.hud.cardRect(i);
      game.pointerDown(r.x + 10, r.y + 10, 0);
    }
  }
});

// Pausa automática al cambiar de pestaña
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.togglePause();
});

// ---------------------------------------------------------------------
//  Bucle principal con delta time
// ---------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); // límite para evitar saltos
  last = now;
  game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}

(document.fonts?.ready ?? Promise.resolve()).finally(() => {
  game.init();
  requestAnimationFrame(frame);
});
