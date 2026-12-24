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
//  Pantalla completa sin franjas: el escenario lógico (1280x720) se
//  agranda por los lados o por arriba/abajo hasta tener la misma forma
//  que la ventana. El tablero queda centrado y el fondo (cielo, montañas,
//  suelo) se prolonga hasta los bordes.
// ---------------------------------------------------------------------
function resize() {
  const vw = window.innerWidth || W, vh = window.innerHeight || H;
  const aspect = vw / vh;
  const vwL = Math.max(W, H * aspect);   // ancho lógico visible
  const vhL = Math.max(H, W / aspect);   // alto lógico visible
  const s = vw / vwL;                    // == vh / vhL
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  game.view = { w: vwL, h: vhL, ox: (vwL - W) / 2, oy: (vhL - H) / 2 };
  stage.style.width = `${vwL}px`;
  stage.style.height = `${vhL}px`;
  stage.style.transform = `scale(${s})`;
  canvas.style.width = `${vwL}px`;
  canvas.style.height = `${vhL}px`;
  canvas.width = Math.max(1, Math.round(vwL * s * dpr));
  canvas.height = Math.max(1, Math.round(vhL * s * dpr));
  game.k = canvas.width / vwL;
  stage.style.setProperty('--ox', `${game.view.ox}px`);
  stage.style.setProperty('--oy', `${game.view.oy}px`);
}
// Móvil: botones más grandes y aviso para girar la pantalla
const coarse = window.matchMedia('(pointer: coarse)');
const rotateBox = document.getElementById('rotate');
let rotateSkipped = false;
function adaptTouch() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 620;
  game.ui.hud.big = coarse.matches && small;
  document.body.classList.toggle('touch', coarse.matches && small);
  const portrait = window.innerHeight > window.innerWidth;
  const ask = coarse.matches && small && portrait && !rotateSkipped;
  rotateBox.classList.toggle('on', ask);
  if (ask && game.state === 'playing') game.togglePause();
}
document.getElementById('rotate-skip').addEventListener('click', () => { rotateSkipped = true; adaptTouch(); });
window.addEventListener('resize', () => { resize(); adaptTouch(); });
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();
adaptTouch();

// ---------------------------------------------------------------------
//  Entrada (ratón y táctil con Pointer Events)
// ---------------------------------------------------------------------
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  const v = game.view;
  return {
    x: ((e.clientX - r.left) / r.width) * v.w - v.ox,
    y: ((e.clientY - r.top) / r.height) * v.h - v.oy,
  };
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
// En táctil el dedo se levanta tras cada toque: se conserva la posición para no cerrar el menú
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') game.hover = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Cualquier toque desbloquea el audio (también en los menús HTML)
window.addEventListener('pointerdown', () => game.audio.unlock(), { once: false, passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'P') {
    game.togglePause();
  } else if ((e.key === 'f' || e.key === 'F') && game.state === 'playing') {
    game.toggleSpeed();
  } else if (e.key === 'Escape') {
    if (game.state === 'playing' && (game.selected >= 0 || game.tool || game.menu)) { game.selected = -1; game.tool = null; game.menu = null; }
    else game.togglePause();
  } else if (game.state === 'playing' && /^[1-6]$/.test(e.key)) {
    // Atajos de teclado para las cartas
    const i = +e.key - 1;
    if (game.cards[i] && !game.cine) game.pressHud({ kind: 'card', index: i });
  } else if (game.state === 'playing' && 'qwe'.includes(e.key.toLowerCase())) {
    // Q, W, E: poderes de los dioses
    const i = 'qwe'.indexOf(e.key.toLowerCase());
    if (game.gods[i] && !game.cine) game.pressHud({ kind: 'god', index: i });
  }
});

// Pausa automática al cambiar de pestaña
document.addEventListener('visibilitychange', () => {
  game.audio.setHidden(document.hidden);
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
