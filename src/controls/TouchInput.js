import { VirtualJoystick } from './VirtualJoystick.js';

/** Mobile controls: joystick zone + ability, dash, evolve and pause buttons. */
export class TouchInput {
  constructor(root, handlers) {
    this.root = root;
    this.enabled = false;
    this.abilityPressed = false;
    this.dashPressed = false;
    const zone = root.querySelector('#joy-zone');
    this.joystick = new VirtualJoystick(zone);
    const bind = (sel, fn) => {
      const el = root.querySelector(sel);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
    };
    bind('#btn-ability', () => (this.abilityPressed = true));
    bind('#btn-dash', () => (this.dashPressed = true));
    bind('#btn-evolve-touch', () => handlers.onEvolve?.());
    // prevent page scroll / zoom gestures during play
    root.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }
  static isTouchDevice() {
    return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || window.matchMedia?.('(pointer: coarse)').matches;
  }
  setEnabled(on) {
    this.enabled = on;
    this.root.classList.toggle('touch-on', on);
    if (!on) this.joystick.reset();
  }
  axis() {
    return { x: this.joystick.x, z: this.joystick.y };
  }
  consumeAbility() {
    const v = this.abilityPressed;
    this.abilityPressed = false;
    return v;
  }
  consumeDash() {
    const v = this.dashPressed;
    this.dashPressed = false;
    return v;
  }
}
