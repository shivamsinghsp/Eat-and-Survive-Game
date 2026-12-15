import { buildCreatureModel } from '../render/CreatureFactory.js';

/**
 * Model loading with caching. All shipped creatures use `procedural:<plan>` model paths (original
 * models built in code). External GLB/GLTF paths are supported for future art drops: they are loaded
 * once (lazy GLTFLoader import), cloned per use, and fall back to the procedural model on any error
 * so a missing file can never leave an invisible entity.
 */
export class AssetManager {
  constructor() {
    this.gltfCache = new Map();
    this.errors = [];
    this.loader = null;
  }

  isProcedural(path) {
    return !path || path.startsWith('procedural:');
  }

  async _gltf(path) {
    if (!this.gltfCache.has(path)) {
      this.gltfCache.set(
        path,
        (async () => {
          if (!this.loader) {
            const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
            this.loader = new GLTFLoader();
          }
          const gltf = await this.loader.loadAsync(path);
          return gltf.scene;
        })()
      );
    }
    return this.gltfCache.get(path);
  }

  /** Resolve a model for a definition ({ modelPath, model }). Always returns a usable Object3D. */
  async getModel(def) {
    if (this.isProcedural(def.modelPath)) return buildCreatureModel(def.model);
    try {
      const scene = await this._gltf(def.modelPath);
      return scene.clone(true);
    } catch (err) {
      this.errors.push({ path: def.modelPath, error: String(err) });
      console.warn(`[AssetManager] failed to load ${def.modelPath}, using procedural fallback`, err);
      return buildCreatureModel(def.model);
    }
  }

  /** Validates that every definition references a resolvable model (used by tests and boot checks). */
  static validateDefinitions(defs) {
    const problems = [];
    for (const d of defs) {
      if (!d.modelPath) problems.push(`${d.id}: missing modelPath`);
      else if (d.modelPath.startsWith('procedural:') && !d.model?.plan) problems.push(`${d.id}: procedural model without plan`);
    }
    return problems;
  }
}
