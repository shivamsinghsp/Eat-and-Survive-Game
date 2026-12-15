import * as THREE from 'three';

/** Floating combat text (pooled DOM nodes positioned from world coordinates) + screen flash. */
export class DamageEffects {
  constructor(container, camera) {
    this.container = container;
    this.camera = camera;
    this.pool = [];
    this.active = [];
    this._v = new THREE.Vector3();
    this.flashEl = document.createElement('div');
    this.flashEl.className = 'screen-flash';
    container.appendChild(this.flashEl);
    this.vignette = document.createElement('div');
    this.vignette.className = 'damage-vignette';
    container.appendChild(this.vignette);
  }
  _get() {
    let el = this.pool.pop();
    if (!el) {
      el = document.createElement('div');
      el.className = 'float-text';
      this.container.appendChild(el);
    }
    el.style.display = 'block';
    return el;
  }
  text(x, y, z, str, cls = '') {
    if (this.active.length > 40) return; // cap DOM churn
    const el = this._get();
    el.textContent = str;
    el.className = `float-text ${cls}`;
    this.active.push({ el, x, y, z, t: 0, life: 0.9, dx: (Math.random() - 0.5) * 30 });
  }
  flash(color = 'rgba(255,255,255,0.6)', ms = 250) {
    const f = this.flashEl;
    f.style.transition = 'none';
    f.style.background = color;
    f.style.opacity = '1';
    requestAnimationFrame(() => {
      f.style.transition = `opacity ${ms}ms ease-out`;
      f.style.opacity = '0';
    });
  }
  hurt(intensity = 1) {
    const v = this.vignette;
    v.style.transition = 'none';
    v.style.opacity = String(Math.min(1, 0.4 + intensity * 0.6));
    requestAnimationFrame(() => {
      v.style.transition = 'opacity 450ms ease-out';
      v.style.opacity = '0';
    });
  }
  update(dt, width, height) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      a.t += dt;
      if (a.t >= a.life) {
        a.el.style.display = 'none';
        this.pool.push(a.el);
        this.active.splice(i, 1);
        continue;
      }
      this._v.set(a.x, a.y + a.t * 1.6, a.z).project(this.camera);
      if (this._v.z > 1) continue;
      const sx = (this._v.x * 0.5 + 0.5) * width + a.dx * a.t;
      const sy = (-this._v.y * 0.5 + 0.5) * height;
      const k = a.t / a.life;
      a.el.style.transform = `translate(-50%,-50%) translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${(1.15 - k * 0.3).toFixed(2)})`;
      a.el.style.opacity = String(1 - k * k);
    }
  }
  clear() {
    for (const a of this.active) {
      a.el.style.display = 'none';
      this.pool.push(a.el);
    }
    this.active.length = 0;
  }
}
