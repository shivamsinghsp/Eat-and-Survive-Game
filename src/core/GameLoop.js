import { FIXED_DT, MAX_STEPS_PER_FRAME } from '../utils/Constants.js';

/**
 * Fixed-timestep simulation loop with variable-rate rendering.
 * Simulation runs at 60 Hz regardless of display refresh, so AI and physics behave
 * identically at 30, 60 or 144 FPS.
 */
export class GameLoop {
  constructor({ update, render, raf = globalThis.requestAnimationFrame?.bind(globalThis) }) {
    this.update = update;
    this.render = render;
    this.raf = raf;
    this.accumulator = 0;
    this.last = 0;
    this.running = false;
    this.frameId = 0;
    this.fps = 60;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this.frameTimeMs = 0;
    this._tick = this._tick.bind(this);
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.frameId = this.raf(this._tick);
  }
  stop() {
    this.running = false;
    if (this.frameId && globalThis.cancelAnimationFrame) cancelAnimationFrame(this.frameId);
  }
  _tick(now) {
    if (!this.running) return;
    const t0 = performance.now();
    let frameDt = (now - this.last) / 1000;
    this.last = now;
    if (frameDt > 0.25) frameDt = 0.25; // tab switch / hitch guard
    if (frameDt < 0) frameDt = 0;
    this.accumulator += frameDt;
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      this.update(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;
    this.render(frameDt, this.accumulator / FIXED_DT);
    this._fpsAcc += frameDt;
    this._fpsFrames++;
    if (this._fpsAcc >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAcc);
      this._fpsAcc = 0;
      this._fpsFrames = 0;
    }
    this.frameTimeMs = performance.now() - t0;
    this.frameId = this.raf(this._tick);
  }
}
