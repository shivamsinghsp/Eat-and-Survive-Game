import { BALANCE } from '../data/balance.js';
import { EV } from '../core/Events.js';
import { damp, rotateTowards } from '../utils/MathUtils.js';

/**
 * Turns input intent into player motion: smooth acceleration/deceleration, directional rotation,
 * dash, slow/slippery modifiers and collision-aware movement (via session.movePlayer).
 */
export class PlayerController {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this.sensitivity = 1;
    this._moveEmit = 0;
  }

  update(dt, input) {
    const s = this.session;
    const p = s.player;
    s.combat.updateStatus(p, dt);
    if (!p.alive) {
      p.velocity.multiplyScalar(0.8);
      return;
    }
    let ix = input.x;
    let iz = input.z;
    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }
    p.input.x = ix;
    p.input.z = iz;

    if (input.dash) s.abilities.use('dash');
    if (input.ability && p.form.activeAbility) s.abilities.use(p.form.activeAbility);

    const stunned = p.isStunned();
    const hazardSlow = s.hazards.speedFactor();
    const speed = p.speed * p.slowFactor * hazardSlow * (stunned ? 0 : 1);
    if (p.isDashing) {
      p.velocity.x = p.dashDir.x * p.speed * p.dashSpeed;
      p.velocity.z = p.dashDir.z * p.speed * p.dashSpeed;
    } else {
      const moving = len > 0.05;
      const base = moving ? BALANCE.player.acceleration : BALANCE.player.deceleration;
      const rate = (p.slippery ? 1.1 : base / 3) * (moving ? this.sensitivity : 1);
      const k = damp(rate, dt);
      p.velocity.x += (ix * speed - p.velocity.x) * k;
      p.velocity.z += (iz * speed - p.velocity.z) * k;
      if (moving) p.heading = rotateTowards(p.heading, Math.atan2(ix, iz), BALANCE.player.turnRate * dt);
    }
    if (p.isDashing) p.heading = rotateTowards(p.heading, Math.atan2(p.dashDir.x, p.dashDir.z), 30 * dt);
    s.movePlayer(p.velocity.x * dt, p.velocity.z * dt);
    const sp = Math.hypot(p.velocity.x, p.velocity.z);
    p.anim.speed01 = p.speed > 0 ? sp / p.speed : 0;
    this._moveEmit += dt;
    if (this._moveEmit > 0.25 && sp > 0.1) {
      this._moveEmit = 0;
      this.bus.emit(EV.PLAYER_MOVED, { x: p.position.x, z: p.position.z });
    }
  }
}
