import { SpatialGrid } from '../ai/Navigation.js';

/**
 * Static obstacle set (circles) with grid lookup. Used for creature steering/collision and as the
 * fallback collision solver for the player when the physics engine is unavailable.
 */
export class ObstacleMap {
  constructor(halfSize) {
    this.halfSize = halfSize;
    this.obstacles = [];
    this.grid = new SpatialGrid(halfSize, 6);
    this._tmp = [];
  }
  add(x, z, radius) {
    const o = { position: { x, z }, radius };
    this.obstacles.push(o);
    this.grid.insertRadius(o, radius);
    return o;
  }
  near(x, z, r) {
    return this.grid.query(x, z, r + 3, this._tmp);
  }
  /** Push a circle out of obstacles and keep it inside the world. Mutates pos. Returns true on contact. */
  /** Push a circle out of obstacles; obstacles with radius < ignoreBelow are skipped (trampling giants). */
  resolveCircle(pos, radius, ignoreBelow = 0) {
    let hit = false;
    const list = this.near(pos.x, pos.z, radius);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.radius < ignoreBelow) continue;
      const dx = pos.x - o.position.x;
      const dz = pos.z - o.position.z;
      const minD = radius + o.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.0001;
        const push = minD - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
        hit = true;
      }
    }
    const lim = this.halfSize - radius;
    if (pos.x > lim) { pos.x = lim; hit = true; }
    if (pos.x < -lim) { pos.x = -lim; hit = true; }
    if (pos.z > lim) { pos.z = lim; hit = true; }
    if (pos.z < -lim) { pos.z = -lim; hit = true; }
    return hit;
  }
  isFree(x, z, radius) {
    const list = this.near(x, z, radius);
    for (const o of list) {
      const dx = x - o.position.x;
      const dz = z - o.position.z;
      const m = radius + o.radius;
      if (dx * dx + dz * dz < m * m) return false;
    }
    return Math.abs(x) < this.halfSize - radius && Math.abs(z) < this.halfSize - radius;
  }
}
