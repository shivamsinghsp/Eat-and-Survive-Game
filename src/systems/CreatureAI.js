import { StateMachine } from '../ai/StateMachine.js';
import { seek, flee, wander } from '../ai/Steering.js';
import { AIState } from '../utils/Constants.js';
import { BALANCE } from '../data/balance.js';
import { EatingSystem } from './EatingSystem.js';

const S = AIState;
const AI = BALANCE.ai;

/**
 * Creature brains. Decisions (`think`) are throttled to ~5 Hz per creature and staggered;
 * steering (`update`) runs every fixed step and only writes creature.desired / speedFrac.
 * Behaviour profiles by aiType: prey, forager, neutral, predator, elite (bosses use BossController).
 */
export class CreatureAI {
  constructor(session) {
    this.session = session;
    this._near = [];
    this.rng = session.rng;
    this.states = this._buildStates();
  }

  attach(c) {
    c.fsm = new StateMachine(c, this.states, S.WANDER);
  }

  // ───────────── perception ─────────────
  /** Does `eater` outsize `target` enough to eat it? */
  static outsizes(eater, target) {
    return EatingSystem.sizeAllows(eater.size, target.size);
  }

  /** Is the player a combat threat worth hunting for this predator (similar size or bigger)? */
  static hostileToPlayer(c, player) {
    return c.size >= player.size * 0.85 && !CreatureAI.outsizes(player, c);
  }

  findThreat(c) {
    const s = this.session;
    const range = c.def.detectionRange;
    const near = s.creatureGrid.query(c.position.x, c.position.z, range, this._near);
    let best = null;
    let bestD = range * range;
    const playerRange2 = (range * AI.playerNoticeFactor) ** 2;
    for (const e of near) {
      if (e === c || !e.alive) continue;
      const isHunter = e.kind === 'player' || e.def?.aiType === 'predator' || e.def?.aiType === 'elite' || e.kind === 'boss';
      if (!isHunter || !CreatureAI.outsizes(e, c)) continue;
      if (e.kind === 'boss' && !e.awake) continue;
      const d = c.position.distanceToSquared(e.position);
      if (e.kind === 'player' && d > playerRange2) continue; // the player is stealthier than wild hunters
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  findPrey(c) {
    const s = this.session;
    const range = c.def.detectionRange;
    const near = s.creatureGrid.query(c.position.x, c.position.z, range, this._near);
    let best = null;
    let bestScore = Infinity;
    const elite = c.def.aiType === 'elite';
    for (const e of near) {
      if (e === c || !e.alive || e.consumed) continue;
      let valid = false;
      if (e.kind === 'player') valid = CreatureAI.outsizes(c, e) || CreatureAI.hostileToPlayer(c, e);
      else if (e.kind === 'creature' && (e.category === 'tiny' || e.category === 'small')) valid = CreatureAI.outsizes(c, e);
      if (!valid) continue;
      if (elite && e.position.distanceTo(c.home) > c.territoryRadius * 1.3) continue;
      let d = c.position.distanceToSquared(e.position);
      if (e.kind === 'player') d *= 0.6; // prefer the player
      if (d < range * range && d < bestScore) {
        bestScore = d;
        best = e;
      }
    }
    return best;
  }

  findFood(c) {
    let best = null;
    let bestD = 15 * 15;
    for (const f of this.session.foods) {
      if (!f.available) continue;
      const d = c.position.distanceToSquared(f.position);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  /**
   * Flee speed fraction with stamina: runners tire after AI.fleeStamina seconds (slow for AI.tiredDuration),
   * and anything fleeing from the player is capped below the player's own speed so chases can be won.
   */
  static fleeSpeedFrac(c, threat, dt) {
    let frac = c.def.fleeSpeedMul;
    c.fleeTime = (c.fleeTime || 0) + dt;
    if (c.tiredTimer > 0) {
      c.tiredTimer -= dt;
      frac = AI.tiredSpeed;
      if (c.tiredTimer <= 0) c.fleeTime = 0;
    } else if (c.fleeTime > AI.fleeStamina) {
      c.tiredTimer = AI.tiredDuration;
      frac = AI.tiredSpeed;
    }
    if (threat && threat.kind === 'player' && c.speed > 0) {
      const cap = (threat.speed * (threat.slowFactor || 1) * AI.fleeCapVsPlayer) / c.speed;
      frac = Math.min(frac, cap);
    }
    return frac;
  }

  // ───────────── decision step ─────────────
  think(c) {
    if (!c.alive) return;
    const fsm = c.fsm;
    const type = c.def.aiType;
    const st = fsm.currentName;
    const lowHp = c.healthFraction < AI.lowHealthFlee;
    if (c.aggroTimer > 0 && (!c.aggroTarget || !c.aggroTarget.alive)) c.aggroTimer = 0;

    if (type === 'prey' || type === 'forager') {
      const threat = this.findThreat(c);
      if (threat) {
        c.target = threat;
        fsm.change(S.FLEE);
        return;
      }
      if (st === S.FLEE) {
        if (fsm.time > AI.fleeCalmTime) fsm.change(S.WANDER);
        return;
      }
      if (type === 'forager' && st !== S.SEEK_FOOD && this.rng() < 0.08) {
        const food = this.findFood(c);
        if (food) {
          c.targetFood = food;
          fsm.change(S.SEEK_FOOD);
          return;
        }
      }
      this._idleWander(c);
      return;
    }

    if (type === 'neutral') {
      if (c.aggroTimer > 0) {
        if (lowHp) {
          c.target = c.aggroTarget;
          fsm.change(S.FLEE);
        } else {
          c.target = c.aggroTarget;
          this._chaseOrAttack(c);
        }
        return;
      }
      const threat = this.findThreat(c);
      if (threat && threat.kind === 'player') {
        c.target = threat;
        fsm.change(S.FLEE);
        return;
      }
      if (st === S.FLEE && fsm.time < AI.fleeCalmTime) return;
      this._idleWander(c);
      return;
    }

    // predator & elite
    const elite = type === 'elite';
    if (elite && st === S.RETURN_TO_TERRITORY) {
      if (c.position.distanceTo(c.home) < c.territoryRadius * 0.5) fsm.change(S.IDLE);
      return;
    }
    if (elite && c.position.distanceTo(c.home) > c.territoryRadius * 2.2) {
      c.target = null;
      fsm.change(S.RETURN_TO_TERRITORY);
      return;
    }
    if (!elite) {
      if (lowHp && st !== S.RECOVER) {
        c.target = c.aggroTarget || c.lastHitBy || this.findThreat(c);
        if (c.target) {
          fsm.change(S.FLEE);
          return;
        }
      }
      const threat = this.findThreat(c);
      if (threat) {
        c.target = threat;
        fsm.change(S.FLEE);
        return;
      }
      if (st === S.FLEE) {
        if (fsm.time > AI.fleeCalmTime) fsm.change(S.RECOVER);
        return;
      }
    }
    if (st === S.RECOVER) {
      if (fsm.time > AI.recoverTime) fsm.change(S.WANDER);
      return;
    }
    if (c.aggroTimer > 0 && c.aggroTarget) {
      c.target = c.aggroTarget;
      this._chaseOrAttack(c);
      return;
    }
    if ((st === S.CHASE || st === S.ATTACK) && c.target && c.target.alive && !c.target.consumed) {
      if (c.chaseTime > AI.maxChaseTime) {
        c.target = null;
        c.chaseTime = 0;
        fsm.change(elite ? S.RETURN_TO_TERRITORY : S.RECOVER);
        return;
      }
      const d = c.position.distanceTo(c.target.position);
      if (d > c.def.detectionRange * 1.6) {
        c.target = null;
        fsm.change(elite ? S.RETURN_TO_TERRITORY : S.WANDER);
        return;
      }
      this._chaseOrAttack(c);
      return;
    }
    const prey = this.findPrey(c);
    if (prey) {
      c.target = prey;
      c.chaseTime = 0;
      this._chaseOrAttack(c);
      return;
    }
    this._idleWander(c);
  }

  _idleWander(c) {
    const fsm = c.fsm;
    if (fsm.currentName !== S.IDLE && fsm.currentName !== S.WANDER) {
      fsm.change(S.WANDER);
      return;
    }
    if (fsm.time > 2 && this.rng() < 0.15) fsm.change(fsm.currentName === S.IDLE ? S.WANDER : S.IDLE);
  }

  _chaseOrAttack(c) {
    const t = c.target;
    if (!t) return;
    const d = c.position.distanceTo(t.position);
    const reach = c.radius + t.radius + c.def.attackRange + BALANCE.combat.attackRangePadding;
    c.fsm.change(d <= reach ? S.ATTACK : S.CHASE);
  }

  // ───────────── per-step state behaviour ─────────────
  _buildStates() {
    const ai = this;
    const setDesired = (c, frac) => {
      c.speedFrac = frac;
    };
    return {
      [S.IDLE]: {
        enter: (c) => {
          c.desired.set(0, 0, 0);
          c.speedFrac = 0;
        },
        update: (c) => {
          c.desired.set(0, 0, 0);
          setDesired(c, 0);
        },
      },
      [S.WANDER]: {
        update: (c, dt) => {
          if (c.fleeTime > 0) c.fleeTime = Math.max(0, c.fleeTime - dt);
          c.desired.set(0, 0, 0);
          wander(c, AI.wanderJitter, dt, ai.rng, c.desired);
          if (c.territoryRadius > 0 && c.position.distanceTo(c.home) > c.territoryRadius * 0.8) {
            seek(c, c.home.x, c.home.z, 1.5, c.desired);
          }
          setDesired(c, 0.4);
        },
      },
      [S.SEEK_FOOD]: {
        update: (c, dt, ctx, fsm) => {
          const f = c.targetFood;
          if (!f || !f.available || fsm.time > 8) {
            fsm.change(S.WANDER);
            return;
          }
          c.desired.set(0, 0, 0);
          seek(c, f.position.x, f.position.z, 1, c.desired);
          setDesired(c, 0.6);
          if (c.position.distanceTo(f.position) < c.radius + f.radius + 0.2) {
            f.available = false;
            f.regrowTimer = 25;
            c.playAction('eat');
            fsm.change(S.IDLE);
          }
        },
      },
      [S.FLEE]: {
        update: (c, dt) => {
          c.desired.set(0, 0, 0);
          const t = c.target;
          if (t && t.alive) flee(c, t.position.x, t.position.z, 1, c.desired);
          setDesired(c, CreatureAI.fleeSpeedFrac(c, t, dt));
        },
      },
      [S.CHASE]: {
        enter: (c) => {
          c.chaseTime = c.chaseTime || 0;
        },
        update: (c, dt) => {
          const t = c.target;
          c.desired.set(0, 0, 0);
          if (!t || !t.alive) {
            setDesired(c, 0);
            return;
          }
          c.chaseTime += dt;
          seek(c, t.position.x, t.position.z, 1, c.desired);
          let frac = 1;
          const abilities = c.def.abilities;
          c.lungeCooldown = (c.lungeCooldown || 0) - dt;
          if (c.lungeTimer > 0) {
            c.lungeTimer -= dt;
            frac = c.lungeMul;
          } else if (abilities.length && c.lungeCooldown <= 0) {
            const d = c.position.distanceTo(t.position) - c.radius - t.radius;
            if (abilities.includes('pounce') && d < 4) {
              c.lungeTimer = 0.35;
              c.lungeMul = 2.3;
              c.lungeCooldown = 3;
              c.playAction('attack');
            } else if (abilities.includes('charge') && d < 9 && d > 3) {
              c.lungeTimer = 0.6;
              c.lungeMul = 2.4;
              c.lungeCooldown = 5;
            }
          }
          setDesired(c, frac);
          const reach = c.radius + t.radius + c.def.attackRange + BALANCE.combat.attackRangePadding;
          if (c.position.distanceTo(t.position) <= reach) c.fsm.change(S.ATTACK);
        },
      },
      [S.ATTACK]: {
        update: (c, dt, ctx, fsm) => {
          const t = c.target;
          c.chaseTime += dt;
          if (!t || !t.alive || t.consumed) {
            fsm.change(S.WANDER);
            return;
          }
          const d = c.position.distanceTo(t.position);
          const reach = c.radius + t.radius + c.def.attackRange + BALANCE.combat.attackRangePadding;
          c.desired.set(0, 0, 0);
          seek(c, t.position.x, t.position.z, 1, c.desired);
          setDesired(c, d > reach * 0.8 ? 0.6 : 0.05);
          if (d > reach * 1.5) {
            fsm.change(S.CHASE);
            return;
          }
          c.attackTimer -= dt;
          if (c.attackTimer <= 0 && d <= reach && !c.isStunned()) {
            c.attackTimer = c.def.attackCooldown;
            const s = ai.session;
            if (t.kind === 'player') s.combat.creatureAttackPlayer(c, t);
            else if (!s.eating.creatureEats(c, t)) s.combat.damage(t, c.attack, c, { melee: true });
          }
        },
      },
      [S.RECOVER]: {
        update: (c, dt) => {
          c.desired.set(0, 0, 0);
          wander(c, AI.wanderJitter, dt, ai.rng, c.desired);
          setDesired(c, 0.2);
          c.health = Math.min(c.maxHealth, c.health + c.maxHealth * 0.03 * dt);
        },
      },
      [S.RETURN_TO_TERRITORY]: {
        update: (c, dt) => {
          c.desired.set(0, 0, 0);
          seek(c, c.home.x, c.home.z, 1, c.desired);
          setDesired(c, 0.8);
          c.health = Math.min(c.maxHealth, c.health + c.maxHealth * 0.05 * dt);
          c.aggroTimer = 0;
        },
      },
      [S.DEAD]: {
        enter: (c) => {
          c.desired.set(0, 0, 0);
          c.speedFrac = 0;
          c.alive = false;
        },
      },
    };
  }
}
