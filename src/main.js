import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-800.css';
import './styles/main.css';
import './styles/menu.css';
import './styles/hud.css';
import './styles/responsive.css';
import { Game } from './core/Game.js';
import { UIManager } from './ui/UIManager.js';

const loading = document.getElementById('loading');
const bar = document.getElementById('loading-bar');
const label = document.getElementById('loading-label');
const pct = document.getElementById('loading-pct');
const tip = document.getElementById('loading-tip');
const uiRoot = document.getElementById('ui');
const TIPS = [
  'Green ring = food. Red ring = run!',
  'Prey get tired after a few seconds of running.',
  'Evolve at levels 5, 12 and 20.',
  'Your element is permanent for the whole run.',
  'Bosses flash a red warning before they strike.',
  'Creatures level up with you – stay hungry!',
];
let tipIndex = Math.floor(Math.random() * TIPS.length);
if (tip) tip.textContent = TIPS[tipIndex];
const tipTimer = setInterval(() => {
  tipIndex = (tipIndex + 1) % TIPS.length;
  if (tip) tip.textContent = TIPS[tipIndex];
}, 2200);
// a slow network shows a friendly hint + reload button instead of an endless spinner
const slowTimer = setTimeout(() => document.getElementById('loading-slow')?.classList.add('show'), 15000);

let shown = 0;
function progress(p, text) {
  shown = Math.max(shown, p); // never go backwards
  if (bar) bar.style.width = `${Math.round(shown * 100)}%`;
  if (pct) pct.textContent = `${Math.round(shown * 100)}%`;
  if (label && text) label.textContent = text;
}

function finishLoading() {
  clearInterval(tipTimer);
  clearTimeout(slowTimer);
  uiRoot?.classList.remove('booting');
  loading?.classList.add('done');
  setTimeout(() => loading?.remove(), 450);
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

window.addEventListener('error', (e) => console.error('[Uncaught]', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error('[Unhandled rejection]', e.reason));

async function boot() {
  if (!webglAvailable()) {
    loading?.remove();
    UIManager.fatal('Your browser could not start 3D graphics (WebGL is disabled or unsupported).', 'Try updating your browser or enabling hardware acceleration.');
    return;
  }
  const game = new Game({ canvas: document.getElementById('game-canvas'), uiRoot: document.getElementById('ui'), onProgress: progress });
  try {
    await game.init();
    finishLoading();
  } catch (err) {
    console.error(err);
    clearInterval(tipTimer);
    clearTimeout(slowTimer);
    loading?.remove();
    UIManager.fatal('The game failed to start.', import.meta.env.DEV ? String(err?.stack || err) : String(err?.message || err));
  }
}

boot();
