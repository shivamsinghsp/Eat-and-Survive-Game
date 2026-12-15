/**
 * Uniform spatial hash grid for fast neighbour queries (detection, separation, obstacle avoidance).
 * Rebuilt every fixed step for dynamic entities; built once for static obstacles.
 * Query results are written into a caller-supplied array to avoid per-frame garbage.
 */
export class SpatialGrid {
  constructor(halfSize, cellSize = 8) {
    this.halfSize = halfSize;
    this.cellSize = cellSize;
    this.cols = Math.ceil((halfSize * 2) / cellSize) + 1;
    this.cells = new Array(this.cols * this.cols);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];
  }
  _index(x, z) {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor((x + this.halfSize) / this.cellSize)));
    const cz = Math.min(this.cols - 1, Math.max(0, Math.floor((z + this.halfSize) / this.cellSize)));
    return cz * this.cols + cx;
  }
  clear() {
    for (const c of this.cells) c.length = 0;
  }
  insert(item) {
    this.cells[this._index(item.position.x, item.position.z)].push(item);
  }
  /** Insert an item covering a radius (for large obstacles). */
  insertRadius(item, r) {
    const { x, z } = item.position;
    const minX = Math.floor((x - r + this.halfSize) / this.cellSize);
    const maxX = Math.floor((x + r + this.halfSize) / this.cellSize);
    const minZ = Math.floor((z - r + this.halfSize) / this.cellSize);
    const maxZ = Math.floor((z + r + this.halfSize) / this.cellSize);
    for (let cz = Math.max(0, minZ); cz <= Math.min(this.cols - 1, maxZ); cz++)
      for (let cx = Math.max(0, minX); cx <= Math.min(this.cols - 1, maxX); cx++) this.cells[cz * this.cols + cx].push(item);
  }
  query(x, z, radius, out) {
    out.length = 0;
    const minX = Math.max(0, Math.floor((x - radius + this.halfSize) / this.cellSize));
    const maxX = Math.min(this.cols - 1, Math.floor((x + radius + this.halfSize) / this.cellSize));
    const minZ = Math.max(0, Math.floor((z - radius + this.halfSize) / this.cellSize));
    const maxZ = Math.min(this.cols - 1, Math.floor((z + radius + this.halfSize) / this.cellSize));
    for (let cz = minZ; cz <= maxZ; cz++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const cell = this.cells[cz * this.cols + cx];
        for (let i = 0; i < cell.length; i++) {
          const it = cell[i];
          if (out.indexOf(it) === -1) out.push(it);
        }
      }
    }
    return out;
  }
}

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
  resolveCircle(pos, radius) {
    let hit = false;
    const list = this.near(pos.x, pos.z, radius);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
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
