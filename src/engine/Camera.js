import * as THREE from 'three';
import { BALANCE } from '../data/balance.js';
import { damp, clamp } from '../utils/MathUtils.js';

/** Top-down angled follow camera with smooth follow, look-ahead, size-based zoom, shake and bounds. */
export class CameraRig {
  constructor(aspect) {
    const c = BALANCE.camera;
    this.camera = new THREE.PerspectiveCamera(c.fov, aspect, 0.5, 400);
    this.target = new THREE.Vector3();
    this.zoom = 1;
    this.shake = 0;
    this.halfSize = 70;
    this.menuOrbit = 0;
    this.camera.position.set(0, c.baseHeight, c.baseDistance);
    this.camera.lookAt(0, 0, 0);
  }
  setAspect(a) {
    this.camera.aspect = a;
    // narrow portrait screens need a wider field of view to keep the action visible
    this.camera.fov = a < 0.8 ? 62 : BALANCE.camera.fov;
    this.camera.updateProjectionMatrix();
  }
  snapTo(x, z, size = 1) {
    this.target.set(x, 0, z);
    this.zoom = this._zoomFor(size);
    this._apply(1);
  }
  _zoomFor(size) {
    const c = BALANCE.camera;
    return clamp(1 + (size - 1) * c.zoomPerSize, 1, c.maxZoom);
  }
  addShake(amount) {
    this.shake = Math.min(1.2, this.shake + amount);
  }
  follow(entity, dt) {
    const c = BALANCE.camera;
    const look = c.lookAhead;
    const tx = entity.position.x + entity.velocity.x * 0.12 * look;
    const tz = entity.position.z + entity.velocity.z * 0.12 * look;
    const k = damp(c.followRate, dt);
    this.target.x += (tx - this.target.x) * k;
    this.target.z += (tz - this.target.z) * k;
    const lim = this.halfSize - 4;
    this.target.x = clamp(this.target.x, -lim, lim);
    this.target.z = clamp(this.target.z, -lim, lim);
    this.zoom += (this._zoomFor(entity.visualSize ?? entity.size) - this.zoom) * damp(c.zoomRate, dt);
    this._apply(dt);
  }
  _apply(dt) {
    const c = BALANCE.camera;
    const h = c.baseHeight * this.zoom;
    const d = c.baseDistance * this.zoom;
    let sx = 0;
    let sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    this.camera.position.set(this.target.x + sx, h + sy, this.target.z + d);
    this.camera.lookAt(this.target.x, 0, this.target.z - 0.5);
  }
  /** Slow cinematic orbit used behind the main menu. */
  orbit(dt, cx = 0, cz = 0) {
    this.menuOrbit += dt * 0.08;
    // tall phone screens: pull back and aim higher so the monster line-up sits in the lower third,
    // clear of the logo and menu buttons
    const portrait = this.camera.aspect < 0.8;
    const r = portrait ? 15 : 11;
    this.camera.position.set(cx + Math.sin(this.menuOrbit) * r, portrait ? 4.2 : 5.5, cz + Math.cos(this.menuOrbit) * r);
    this.camera.lookAt(cx, portrait ? 4.6 : 1.0, cz);
  }
}
