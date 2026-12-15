import * as THREE from 'three';

/** WebGL renderer wrapper: quality-aware pixel ratio & shadows, resize handling, stats, disposal. */
export class Renderer {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.quality = quality;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance', alpha: false });
    } catch (err) {
      throw new Error(`WebGL is not available in this browser (${err.message}).`);
    }
    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQuality(quality);
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[Renderer] WebGL context lost');
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });
  }
  applyQuality(q) {
    this.quality = q;
    this.renderer.shadowMap.enabled = q.shadows;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.resize();
  }
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.width = w;
    this.height = h;
    this.onResize?.(w, h);
  }
  render(scene, camera) {
    if (this.contextLost) return;
    this.renderer.render(scene, camera);
  }
  get info() {
    return this.renderer.info;
  }
  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
