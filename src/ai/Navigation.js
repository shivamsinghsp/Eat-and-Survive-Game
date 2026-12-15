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

