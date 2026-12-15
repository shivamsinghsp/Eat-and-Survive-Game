import * as THREE from 'three';
import { geo } from '../render/Materials.js';

/** Pooled shockwave rings, light pillars and evolution transformation sequences. */
export class EvolutionEffects {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.rings = [];
    this.pillars = [];
    this.active = [];
  }

  _ring() {
    let r = this.rings.pop();
    if (!r) {
      r = new THREE.Mesh(geo('ring', 0.82, 1, 64), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      r.rotation.x = -Math.PI / 2;
      r.renderOrder = 5;
    }
    this.scene.add(r);
    return r;
  }

  _pillar() {
    let p = this.pillars.pop();
    if (!p) {
      p = new THREE.Mesh(geo('cyl', 1, 1, 1, 24, 1), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      p.renderOrder = 6;
    }
    this.scene.add(p);
    return p;
  }

  shockwave(x, z, radius, color, life = 0.45) {
    const m = this._ring();
    m.material.color.setHex(color);
    m.position.set(x, 0.12, z);
    this.active.push({ kind: 'ring', mesh: m, t: 0, life, radius });
  }

  pillar(x, z, radius, color, life = 1.4) {
    const m = this._pillar();
    m.material.color.setHex(color);
    m.position.set(x, 0, z);
    this.active.push({ kind: 'pillar', mesh: m, t: 0, life, radius });
  }

  /** Full evolution sequence: pillar of light, double shockwave, spiral particles. */
  evolve(x, z, size, color) {
    this.pillar(x, z, 0.8 + size * 0.5, color, 1.6);
    this.shockwave(x, z, 3 + size * 2, color, 0.7);
    setTimeout(() => this.shockwave(x, z, 5 + size * 3, 0xffffff, 0.8), 250);
    for (let i = 0; i < 3; i++) setTimeout(() => this.particles.burst(x, 0.5 + i, z, { count: 40, color, color2: 0xffffff, speed: 6, up: 6, life: 1.2, size: 0.9, gravity: -3 }), i * 180);
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      a.t += dt;
      const k = a.t / a.life;
      if (k >= 1) {
        a.mesh.removeFromParent();
        (a.kind === 'ring' ? this.rings : this.pillars).push(a.mesh);
        this.active.splice(i, 1);
        continue;
      }
      if (a.kind === 'ring') {
        const e = 1 - (1 - k) * (1 - k);
        a.mesh.scale.setScalar(Math.max(0.01, a.radius * e));
        a.mesh.material.opacity = 1 - k;
      } else {
        const h = 30;
        a.mesh.scale.set(a.radius * (1 - k * 0.5), h, a.radius * (1 - k * 0.5));
        a.mesh.position.y = h / 2;
        a.mesh.material.opacity = 0.55 * Math.sin(k * Math.PI);
      }
    }
  }

  clear() {
    for (const a of this.active) {
      a.mesh.removeFromParent();
      (a.kind === 'ring' ? this.rings : this.pillars).push(a.mesh);
    }
    this.active.length = 0;
  }
}
