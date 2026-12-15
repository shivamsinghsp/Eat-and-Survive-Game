import { separation, avoidObstacles, containment } from '../ai/Steering.js';
import { BALANCE } from '../data/balance.js';
import { EV } from '../core/Events.js';
import { damp, rotateTowards } from '../utils/MathUtils.js';
import { AIState } from '../utils/Constants.js';

const DEATH_TIME = 0.7;

/** Owns the creature list: AI scheduling, movement integration, death timers and removal. */
export class CreatureManager {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this.creatures = [];
    this._near = [];
    this._steer = { x: 0, z: 0 };
  }

  add(c) {
    // seeded randomness keeps simulations reproducible (tests, balance sim)
    const rng = this.session.rng;
    c.thinkTimer = rng() * BALANCE.ai.thinkInterval;
    c.wanderAngle = rng() * Math.PI * 2;
    this.creatures.push(c);
    if (c.kind !== 'boss') this.session.ai.attach(c);
    this.bus.emit(EV.CREATURE_SPAWNED, { creature: c });
    return c;
  }

  get aliveCount() {
    let n = 0;
    for (const c of this.creatures) if (c.alive) n++;
    return n;
  }

  countOf(defId) {
    let n = 0;
    for (const c of this.creatures) if (c.defId === defId && !c.removed) n++;
    return n;
  }

  update(dt) {
    const s = this.session;
    const player = s.player;
    const interval = BALANCE.ai.thinkInterval;
    const far2 = BALANCE.ai.animationCullDistance ** 2;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      s.combat.updateStatus(c, dt);
      if (!c.alive) {
        c.deathTimer += dt;
        c.velocity.multiplyScalar(0.85);
        if (c.deathTimer >= DEATH_TIME && !c.removed) {
          c.removed = true;
          this.bus.emit(EV.CREATURE_REMOVED, { creature: c });
          s.spawner.onRemoved(c);
        }
        continue;
      }
      if (c.aggroTimer > 0) c.aggroTimer -= dt;
      c.attackTimer -= c.fsm?.currentName === AIState.ATTACK ? 0 : dt * 0.5; // recover between engagements
      if (c.kind !== 'boss') {
        const farAway = c.position.distanceToSquared(player.position) > far2;
        c.thinkTimer -= dt;
        if (c.thinkTimer <= 0) {
          c.thinkTimer += farAway ? interval * 3 : interval;
          s.ai.think(c);
        }
        c.fsm.update(dt);
      }
      this.integrate(c, dt);
    }
    // compact removed creatures (no allocation in the common case)
    let w = 0;
    for (let r = 0; r < this.creatures.length; r++) {
      const c = this.creatures[r];
      if (!c.removed) this.creatures[w++] = c;
    }
    this.creatures.length = w;
  }

  /** Shared movement integration for creatures and bosses. */
  integrate(c, dt) {
    const s = this.session;
    const steer = this._steer;
    steer.x = c.desired.x;
    steer.z = c.desired.z;
    const near = s.creatureGrid.query(c.position.x, c.position.z, c.radius + 4, this._near);
    separation(c, near, BALANCE.ai.separationWeight, steer);
    avoidObstacles(c, s.obstacles, BALANCE.ai.avoidWeight, steer);
    containment(c, s.halfSize, 2, steer);
    const len = Math.hypot(steer.x, steer.z);
    if (len > 1) {
      steer.x /= len;
      steer.z /= len;
    }
    const stunned = c.stunTimer > 0;
    const speed = stunned ? 0 : c.speed * (c.speedFrac || 0) * c.slowFactor;
    const k = damp(6, dt);
    c.velocity.x += (steer.x * speed - c.velocity.x) * k;
    c.velocity.z += (steer.z * speed - c.velocity.z) * k;
    c.position.x += c.velocity.x * dt;
    c.position.z += c.velocity.z * dt;
    s.obstacles.resolveCircle(c.position, c.radius);
    const sp = Math.hypot(c.velocity.x, c.velocity.z);
    if (sp > 0.15) c.heading = rotateTowards(c.heading, Math.atan2(c.velocity.x, c.velocity.z), 8 * dt);
    else if (c.target && c.target.alive && (c.state === AIState.ATTACK || c.kind === 'boss')) {
      c.heading = rotateTowards(c.heading, Math.atan2(c.target.position.x - c.position.x, c.target.position.z - c.position.z), 6 * dt);
    }
    c.anim.speed01 = c.speed > 0 ? sp / c.speed : 0;
  }

  clear() {
    this.creatures.length = 0;
  }
}
