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

function progress(p, text) {
  if (bar) bar.style.width = `${Math.round(p * 100)}%`;
  if (label && text) label.textContent = text;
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
    loading?.classList.add('done');
    setTimeout(() => loading?.remove(), 700);
  } catch (err) {
    console.error(err);
    loading?.remove();
    UIManager.fatal('The game failed to start.', import.meta.env.DEV ? String(err?.stack || err) : String(err?.message || err));
  }
}

boot();
