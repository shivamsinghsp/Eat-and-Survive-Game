/**
 * Floating virtual joystick: appears where the thumb touches inside its zone (left side of the screen).
 * Output vector length is 0..1; sensitivity scales the travel radius.
 */
export class VirtualJoystick {
  constructor(zone) {
    this.zone = zone;
    this.base = document.createElement('div');
    this.base.className = 'joy-base';
    this.knob = document.createElement('div');
    this.knob.className = 'joy-knob';
    this.base.appendChild(this.knob);
    zone.appendChild(this.base);
    this.pointerId = null;
    this.cx = 0;
    this.cy = 0;
    this.x = 0;
    this.y = 0;
    this.radius = 55;
    this.sensitivity = 1;
    this.deadzone = 0.12;
    zone.addEventListener('pointerdown', (e) => this._start(e));
    window.addEventListener('pointermove', (e) => this._move(e), { passive: false });
    window.addEventListener('pointerup', (e) => this._end(e));
    window.addEventListener('pointercancel', (e) => this._end(e));
  }
  _start(e) {
    if (this.pointerId !== null) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    const r = this.zone.getBoundingClientRect();
    this.cx = e.clientX - r.left;
    this.cy = e.clientY - r.top;
    this.base.style.left = `${this.cx}px`;
    this.base.style.top = `${this.cy}px`;
    this.base.classList.add('active');
    this._apply(e);
  }
  _move(e) {
    if (e.pointerId !== this.pointerId) return;
    e.preventDefault();
    this._apply(e);
  }
  _apply(e) {
    const r = this.zone.getBoundingClientRect();
    let dx = e.clientX - r.left - this.cx;
    let dy = e.clientY - r.top - this.cy;
    const max = this.radius / this.sensitivity;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this.knob.style.transform = `translate(${(dx / max) * this.radius}px, ${(dy / max) * this.radius}px)`;
    let nx = dx / max;
    let ny = dy / max;
    if (Math.hypot(nx, ny) < this.deadzone) nx = ny = 0;
    this.x = nx;
    this.y = ny;
  }
  _end(e) {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.x = 0;
    this.y = 0;
    this.knob.style.transform = 'translate(0,0)';
    this.base.classList.remove('active');
  }
  reset() {
    this.pointerId = null;
    this.x = this.y = 0;
    this.knob.style.transform = 'translate(0,0)';
    this.base.classList.remove('active');
  }
}
