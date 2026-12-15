/**
 * Rapier-backed physics for the player character controller against static world colliders
 * (trees, rocks, ponds, world walls). Decorative props and AI creatures do not get physics bodies:
 * creatures use the lightweight ObstacleMap solver (see CollisionManager.js) for performance.
 * If Rapier fails to initialise, `ready` stays false and the game falls back to ObstacleMap.
 */
import { BALANCE } from '../data/balance.js';

const SMALL_OBSTACLE_RADIUS = BALANCE.growth.trampleObstacleRadius;
const GROUP_BIG = (0x0001 << 16) | 0xffff;
const GROUP_SMALL = (0x0002 << 16) | 0xffff;
// query filters (memberships the player's movement should collide with)
const FILTER_ALL = (0xffff << 16) | 0xffff;
const FILTER_BIG_ONLY = (0xffff << 16) | 0x0001;

export class PhysicsWorld {
  constructor() {
    this.RAPIER = null;
    this.world = null;
    this.ready = false;
    this.error = null;
    this.playerBody = null;
    this.playerCollider = null;
    this.controller = null;
    this.radius = 0.5;
    this.staticCount = 0;
  }

  async init() {
    try {
      const mod = await import('@dimforge/rapier3d-compat');
      const RAPIER = mod.default || mod;
      await RAPIER.init();
      this.RAPIER = RAPIER;
      this.ready = true;
    } catch (err) {
      this.error = err;
      this.ready = false;
      console.warn('[PhysicsWorld] Rapier unavailable, using fallback collision.', err);
    }
    return this.ready;
  }

  /** Rebuild the static world for a new level layout. */
  build(colliders, halfSize, spawn, radius) {
    if (!this.ready) return;
    this.dispose();
    const R = this.RAPIER;
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    for (const c of colliders) {
      // collision groups: bit 1 = big obstacle, bit 2 = small (tramplable) obstacle; all collide with everything
      const group = c.r < SMALL_OBSTACLE_RADIUS ? GROUP_SMALL : GROUP_BIG;
      this.world.createCollider(R.ColliderDesc.cylinder(2, c.r).setTranslation(c.x, 2, c.z).setCollisionGroups(group));
    }
    const t = 2;
    const L = halfSize + t;
    this.world.createCollider(R.ColliderDesc.cuboid(t, 4, L).setTranslation(L, 4, 0));
    this.world.createCollider(R.ColliderDesc.cuboid(t, 4, L).setTranslation(-L, 4, 0));
    this.world.createCollider(R.ColliderDesc.cuboid(L, 4, t).setTranslation(0, 4, L));
    this.world.createCollider(R.ColliderDesc.cuboid(L, 4, t).setTranslation(0, 4, -L));
    this.staticCount = colliders.length + 4;
    this.playerBody = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, 1.0, spawn.z));
    this.controller = this.world.createCharacterController(0.02);
    this.controller.setSlideEnabled(true);
    this._makePlayerCollider(radius);
    this.world.step();
  }

  _makePlayerCollider(radius) {
    const R = this.RAPIER;
    if (this.playerCollider) this.world.removeCollider(this.playerCollider, false);
    this.radius = radius;
    this.playerCollider = this.world.createCollider(R.ColliderDesc.cylinder(0.5, radius), this.playerBody);
  }

  setPlayerRadius(radius) {
    if (!this.ready || !this.world) return;
    this._makePlayerCollider(radius);
  }

  setPlayerPosition(x, z) {
    if (!this.ready || !this.world) return;
    this.playerBody.setTranslation({ x, y: 1.0, z }, true);
    this.world.step();
  }

  /** Move the player by (dx, dz) with collision sliding. Returns corrected position {x, z}. */
  movePlayer(dx, dz) {
    const cur = this.playerBody.translation();
    const trample = this.radius >= BALANCE.growth.tramplePlayerRadius;
    this.controller.computeColliderMovement(this.playerCollider, { x: dx, y: 0, z: dz }, undefined, trample ? FILTER_BIG_ONLY : FILTER_ALL);
    const m = this.controller.computedMovement();
    const nx = cur.x + m.x;
    const nz = cur.z + m.z;
    this.playerBody.setTranslation({ x: nx, y: 1.0, z: nz }, true);
    this.world.step();
    return { x: nx, z: nz };
  }

  get active() {
    return this.ready && !!this.world;
  }

  dispose() {
    if (this.world) {
      this.world.free();
      this.world = null;
      this.playerBody = null;
      this.playerCollider = null;
      this.controller = null;
    }
  }
}
