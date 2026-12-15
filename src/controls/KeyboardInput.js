/** Keyboard state: WASD / arrows movement, Space ability, Shift dash, Esc pause, E evolve. */
export class KeyboardInput {
  constructor(target = window) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered this frame
    this.target = target;
    this._down = (e) => {
      if (e.repeat) return;
      const k = this._norm(e);
      if (!k) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
      this.keys.add(k);
      this.pressed.add(k);
    };
    this._up = (e) => {
      const k = this._norm(e);
      if (k) this.keys.delete(k);
    };
    this._blur = () => this.keys.clear();
    target.addEventListener('keydown', this._down);
    target.addEventListener('keyup', this._up);
    window.addEventListener('blur', this._blur);
  }
  _norm(e) {
    const c = e.code;
    if (c === 'ShiftLeft' || c === 'ShiftRight') return 'Shift';
    return c || e.key;
  }
  axis() {
    const k = this.keys;
    let x = 0;
    let z = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z += 1;
    return { x, z };
  }
  consume(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }
  endFrame() {
    this.pressed.clear();
  }
  dispose() {
    this.target.removeEventListener('keydown', this._down);
    this.target.removeEventListener('keyup', this._up);
    window.removeEventListener('blur', this._blur);
  }
}
