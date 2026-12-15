import * as THREE from 'three';

/** Hemisphere + directional sun with a shadow frustum that follows the player. */
export class Lighting {
  constructor(scene) {
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.position.set(18, 30, 12);
    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = -28;
    cam.right = 28;
    cam.top = 28;
    cam.bottom = -28;
    cam.near = 1;
    cam.far = 90;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.hemi, this.sun, this.sun.target);
  }
  applyPalette(p) {
    this.hemi.color.setHex(p.hemiSky);
    this.hemi.groundColor.setHex(p.hemiGround);
    this.hemi.intensity = 1.0 + p.ambient;
    this.sun.color.setHex(p.sun);
    this.sun.intensity = p.sunIntensity;
  }
  applyQuality(q) {
    this.sun.castShadow = q.shadows;
    if (this.sun.shadow.mapSize.x !== q.shadowMapSize) {
      this.sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }
  follow(x, z, zoom = 1) {
    this.sun.position.set(x + 18, 30, z + 12);
    this.sun.target.position.set(x, 0, z);
    const s = 24 * Math.max(1, zoom * 0.9);
    const cam = this.sun.shadow.camera;
    if (Math.abs(cam.right - s) > 0.5) {
      cam.left = -s;
      cam.right = s;
      cam.top = s;
      cam.bottom = -s;
      cam.updateProjectionMatrix();
    }
  }
}
