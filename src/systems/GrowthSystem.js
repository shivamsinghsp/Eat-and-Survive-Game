import { BALANCE } from '../data/balance.js';
import { damp } from '../utils/MathUtils.js';

/** Smooths the visible size toward the gameplay size and keeps the physics collider in sync. */
export class GrowthSystem {
  constructor(session) {
    this.session = session;
    this.lastColliderRadius = 0;
  }
  update(dt) {
    const p = this.session.player;
    p.visualSize += (p.size - p.visualSize) * damp(BALANCE.growth.smoothing, dt);
    if (Math.abs(p.radius - this.lastColliderRadius) > 0.02) {
      this.lastColliderRadius = p.radius;
      this.session.physics?.setPlayerRadius(p.radius);
    }
  }
}
