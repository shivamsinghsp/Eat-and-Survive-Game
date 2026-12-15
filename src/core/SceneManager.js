import * as THREE from 'three';
import { buildEnvironment } from '../render/EnvironmentBuilder.js';
import { AmbientParticles } from '../effects/ParticleManager.js';
import { buildCreatureModel } from '../render/CreatureFactory.js';
import { animateCreature } from '../render/CreatureAnimator.js';
import { generateLayout } from '../systems/WorldManager.js';
import { getWorld } from '../data/worlds.js';
import { getForm } from '../data/evolutions.js';

/** Owns the THREE.Scene: world environment, sky/fog, ambient particles and the animated menu backdrop. */
export class SceneManager {
  constructor(lighting, quality) {
    this.scene = new THREE.Scene();
    this.lighting = lighting;
    this.quality = quality;
    this.env = null;
    this.ambient = null;
    this.worldId = null;
    this.menuActors = [];
    this.time = 0;
  }

  attachLighting(lighting) {
    this.lighting = lighting;
  }

  loadWorld(world, layout) {
    this.unloadWorld();
    const p = world.palette;
    this.scene.background = new THREE.Color(p.sky);
    this.scene.fog = new THREE.Fog(p.fog, p.fogNear * this.quality.fogScale * 1.4, p.fogFar * this.quality.fogScale * 1.4);
    this.lighting.applyPalette(p);
    this.env = buildEnvironment(world, layout, this.quality);
    this.scene.add(this.env.group);
    this.ambient = new AmbientParticles(this.scene, world.ambient, this.quality.ambientParticles);
    this.worldId = world.id;
    this.layout = layout;
  }

  unloadWorld() {
    if (this.env) {
      this.env.group.removeFromParent();
      this.env.dispose();
      this.env = null;
    }
    if (this.ambient) {
      this.ambient.dispose();
      this.ambient = null;
    }
    this.clearMenuActors();
    this.worldId = null;
  }

  /** Menu backdrop: the Green Forest with Sprout and its three possible evolutions showing off. */
  loadMenu() {
    const world = getWorld('forest');
    this.loadWorld(world, generateLayout(world));
    this.clearMenuActors();
    const lineup = [['sprout', 0, 0, 1.5], ['emberclaw', -3.2, -2.4, 1.6], ['thornback', 0, -3.6, 1.7], ['shadowfang', 3.2, -2.4, 1.55]];
    for (const [id, x, z, s] of lineup) {
      const f = getForm(id);
      const v = buildCreatureModel(f.model);
      v.position.set(x, 0, z);
      v.scale.setScalar(s);
      v.rotation.y = Math.atan2(-x, 8 - z) * 0.4;
      const fake = { anim: { action: 'idle', time: 0, speed01: 0 }, hitFlash: 0 };
      v.userData.fake = fake;
      this.scene.add(v);
      this.menuActors.push(v);
    }
  }

  clearMenuActors() {
    for (const v of this.menuActors) v.removeFromParent();
    this.menuActors.length = 0;
  }

  setQuality(q) {
    this.quality = q;
  }

  update(dt, cx, cz) {
    this.time += dt;
    this.env?.update(this.time);
    this.ambient?.update(dt, this.time, cx, cz);
    for (let i = 0; i < this.menuActors.length; i++) {
      const v = this.menuActors[i];
      const f = v.userData.fake;
      f.anim.time += dt;
      // occasional happy hop / chomp for life
      if (f.anim.time > 3 + i) {
        f.anim.action = ['eat', 'ability', 'attack'][Math.floor(Math.random() * 3)];
        f.anim.time = 0;
      }
      animateCreature(v, f, dt, this.time, { idleBob: 0.06 });
    }
  }
}
