import * as THREE from 'three';

const VERT = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
uniform float uScale;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.1, d) * vAlpha;
  gl_FragColor = vec4(vColor, a);
}`;

/**
 * Pooled GPU particle system (single draw call). Capacity is fixed by the quality preset,
 * so bursts can never create unbounded objects: when full, the oldest particles are recycled.
 */
export class ParticleManager {
  constructor(scene, capacity = 1000) {
    this.capacity = capacity;
    this.count = 0;
    this.cursor = 0;
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.baseSize = new Float32Array(capacity);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uScale: { value: 300 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this._c = new THREE.Color();
    this._c2 = new THREE.Color();
  }

  setViewportHeight(h) {
    this.material.uniforms.uScale.value = h * 0.6;
  }

  _alloc() {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
    return i;
  }

  emit(x, y, z, vx, vy, vz, color, size, life, gravity = 0) {
    const i = this._alloc();
    const i3 = i * 3;
    this.pos[i3] = x;
    this.pos[i3 + 1] = y;
    this.pos[i3 + 2] = z;
    this.vel[i3] = vx;
    this.vel[i3 + 1] = vy;
    this.vel[i3 + 2] = vz;
    this.col[i3] = color.r;
    this.col[i3 + 1] = color.g;
    this.col[i3 + 2] = color.b;
    this.baseSize[i] = size;
    this.size[i] = size;
    this.alpha[i] = 1;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.grav[i] = gravity;
  }

  /** Radial burst. o: { count, color, color2, speed, life, size, gravity, up, spread } */
  burst(x, y, z, o = {}) {
    const n = o.count ?? 20;
    const c1 = this._c.setHex(o.color ?? 0xffffff);
    const c2 = this._c2.setHex(o.color2 ?? o.color ?? 0xffffff);
    const tmp = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (o.speed ?? 4) * (0.4 + Math.random() * 0.8);
      const up = (o.up ?? 2) * (0.5 + Math.random());
      tmp.copy(c1).lerp(c2, Math.random());
      this.emit(
        x + (Math.random() - 0.5) * (o.spread ?? 0.3),
        y + Math.random() * 0.3,
        z + (Math.random() - 0.5) * (o.spread ?? 0.3),
        Math.cos(a) * sp,
        up,
        Math.sin(a) * sp,
        tmp,
        (o.size ?? 0.5) * (0.6 + Math.random() * 0.8),
        (o.life ?? 0.7) * (0.6 + Math.random() * 0.6),
        o.gravity ?? -6
      );
    }
  }

  /** Expanding ring of particles on the ground (ability shockwaves). */
  ring(x, z, radius, o = {}) {
    const n = o.count ?? 40;
    const c1 = this._c.setHex(o.color ?? 0xffffff);
    const c2 = this._c2.setHex(o.color2 ?? o.color ?? 0xffffff);
    const tmp = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.1;
      const sp = radius * (2.2 + Math.random() * 0.6);
      tmp.copy(c1).lerp(c2, Math.random());
      this.emit(x + Math.cos(a) * 0.5, 0.4 + Math.random() * 0.5, z + Math.sin(a) * 0.5, Math.cos(a) * sp, 1 + Math.random() * 2, Math.sin(a) * sp, tmp, (o.size ?? 0.8) * (0.7 + Math.random() * 0.6), 0.45, -4);
    }
  }

  update(dt) {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const i3 = i * 3;
      this.vel[i3 + 1] += this.grav[i] * dt;
      this.vel[i3] *= 1 - 2.2 * dt;
      this.vel[i3 + 2] *= 1 - 2.2 * dt;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] = Math.max(0.05, this.pos[i3 + 1] + this.vel[i3 + 1] * dt);
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      this.alpha[i] = k;
      this.size[i] = this.baseSize[i] * (0.4 + k * 0.6);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
    g.setDrawRange(0, n);
  }

  clear() {
    this.life.fill(0);
    this.alpha.fill(0);
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.points.removeFromParent();
  }
}

/** Ambient world particles (pollen, sand, snow, embers) that wrap around the camera target. */
export class AmbientParticles {
  constructor(scene, kind, count) {
    this.kind = kind;
    this.count = count;
    const cfg = {
      pollen: { color: 0xfff59d, size: 0.18, vy: 0.15, drift: 0.4 },
      sand: { color: 0xffe0b2, size: 0.12, vy: -0.05, drift: 2.2 },
      snow: { color: 0xffffff, size: 0.2, vy: -1.2, drift: 0.5 },
      embers: { color: 0xff6d00, size: 0.16, vy: 0.9, drift: 0.5 },
    }[kind] || { color: 0xffffff, size: 0.15, vy: 0, drift: 0.3 };
    this.cfg = cfg;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * 60;
      this.pos[i * 3 + 1] = Math.random() * 10;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
      this.seed[i] = Math.random() * 100;
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.PointsMaterial({
      color: cfg.color,
      size: cfg.size,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: kind === 'embers' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    if (count > 0) scene.add(this.points);
  }
  update(dt, t, cx, cz) {
    if (!this.count) return;
    const c = this.cfg;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const s = this.seed[i];
      this.pos[i3] += (Math.sin(t * 0.7 + s) * c.drift + (this.kind === 'sand' ? c.drift : 0)) * dt;
      this.pos[i3 + 1] += (c.vy + Math.sin(t + s) * 0.2) * dt;
      this.pos[i3 + 2] += Math.cos(t * 0.5 + s) * c.drift * 0.5 * dt;
      let dx = this.pos[i3] - cx;
      let dz = this.pos[i3 + 2] - cz;
      if (dx > 30) this.pos[i3] -= 60;
      if (dx < -30) this.pos[i3] += 60;
      if (dz > 30) this.pos[i3 + 2] -= 60;
      if (dz < -30) this.pos[i3 + 2] += 60;
      if (this.pos[i3 + 1] > 10) this.pos[i3 + 1] = 0;
      if (this.pos[i3 + 1] < 0) this.pos[i3 + 1] = 10;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.points.removeFromParent();
  }
}
