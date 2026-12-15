import { KeyboardInput } from './KeyboardInput.js';
import { TouchInput } from './TouchInput.js';

/** Merges keyboard and touch input into the simulation input record. */
export class InputManager {
  constructor(uiRoot, handlers = {}) {
    this.keyboard = new KeyboardInput(window);
    this.touch = new TouchInput(uiRoot, handlers);
    this.touch.setEnabled(TouchInput.isTouchDevice());
    this.handlers = handlers;
    // a real keypress on a touch-capable laptop hides the touch controls
    window.addEventListener('keydown', () => this.touch.enabled && !matchMedia('(pointer: coarse)').matches && this.touch.setEnabled(false), { once: true });
  }
  setSensitivity(s) {
    this.touch.joystick.sensitivity = s;
  }
  /** Fill `out` ({x,z,ability,dash}) for this frame; returns meta-actions. */
  poll(out) {
    const k = this.keyboard.axis();
    const t = this.touch.enabled ? this.touch.axis() : { x: 0, z: 0 };
    out.x = k.x + t.x;
    out.z = k.z + t.z;
    if (this.keyboard.consume('Space') || this.touch.consumeAbility()) out.ability = true;
    if (this.keyboard.consume('Shift') || this.touch.consumeDash()) out.dash = true;
    const actions = {
      pause: this.keyboard.consume('Escape') || this.keyboard.consume('KeyP'),
      evolve: this.keyboard.consume('KeyE'),
      fps: this.keyboard.consume('F3'),
    };
    this.keyboard.endFrame();
    return actions;
  }
  clear() {
    this.keyboard.keys.clear();
    this.touch.joystick.reset();
  }
}
