import * as THREE from 'three';
import { buildCreatureModel } from './CreatureFactory.js';

/**
 * Renders creature "artwork" portraits (PNG data URLs) from the same procedural models used in-game.
 * One small offscreen renderer, results cached; used by the evolution and collection screens.
 */
export class Portraits {
  constructor(size = 192) {
    this.size = size;
    this.cache = new Map();
    this.renderer = null;
    this.failed = false;
  }
  _init() {
    if (this.renderer || this.failed) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = this.size;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.renderer.setSize(this.size, this.size, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.scene = new THREE.Scene();
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.4));
      const d = new THREE.DirectionalLight(0xffffff, 2.2);
      d.position.set(2, 4, 3);
      this.scene.add(d);
      this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    } catch (e) {
      this.failed = true;
      console.warn('[Portraits] unavailable', e);
    }
  }
  /** @returns {string|null} data URL */
  get(id, modelDesc, { silhouette = false } = {}) {
    const key = `${id}|${silhouette ? 's' : 'c'}`;
    if (this.cache.has(key)) return this.cache.get(key);
    this._init();
    if (this.failed) return null;
    const model = buildCreatureModel(modelDesc);
    if (silhouette) {
      const black = new THREE.MeshBasicMaterial({ color: 0x0b0820 });
      model.traverse((o) => {
        if (o.isMesh) o.material = black;
      });
    }
    model.rotation.y = -0.55;
    const shadow = model.userData.parts.shadow;
    if (shadow) shadow.visible = false;
    this.scene.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    this.camera.position.set(center.x, center.y + size * 0.25, center.z + size * 1.55);
    this.camera.lookAt(center);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL('image/png');
    this.scene.remove(model);
    this.cache.set(key, url);
    return url;
  }
  dispose() {
    this.renderer?.dispose();
    this.renderer = null;
  }
}
