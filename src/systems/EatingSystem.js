import { BALANCE } from '../data/balance.js';
import { EV } from '../core/Events.js';
import { AIState } from '../utils/Constants.js';

/**
 * Eating rules: the core mechanic. An eater may consume a target when
 *  - the target is alive and not already consumed,
 *  - eater.size >= target.size * sizeRatio,
 *  - the two are within (radii + padding),
 *  - the target is not a boss (bosses must be defeated in combat).
 * Every consumed/killed creature awards XP at most once (entity.rewarded flag).
 */
export class EatingSystem {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this.eatCooldown = 0;
    this._near = [];
  }

  static sizeAllows(eaterSize, targetSize, ratio = BALANCE.eat.sizeRatio) {
    return eaterSize >= targetSize * ratio;
  }

  canEat(eater, target) {
    if (!target || target === eater) return { ok: false, reason: 'invalid' };
    if (!target.alive || target.consumed || target.removed) return { ok: false, reason: 'unavailable' };
    if (target.kind === 'boss') return { ok: false, reason: 'boss' };
    if (!EatingSystem.sizeAllows(eater.size, target.size)) return { ok: false, reason: 'too_big' };
    const dx = eater.position.x - target.position.x;
    const dz = eater.position.z - target.position.z;
    const reach = eater.radius + target.radius + BALANCE.eat.rangePadding;
    if (dx * dx + dz * dz > reach * reach) return { ok: false, reason: 'out_of_range' };
    return { ok: true, reason: null };
  }

  /** Player attempts to eat a creature. Returns XP awarded (0 if rejected). */
  tryEat(player, creature) {
    if (!player.alive) return 0;
    const check = this.canEat(player, creature);
    if (!check.ok) return 0;
    return this._consume(player, creature, 'eaten');
  }

  /** Award XP for a creature the player killed in combat (its body is devoured). */
  consumeKill(player, creature) {
    if (creature.rewarded) return 0;
    return this._consume(player, creature, 'killed');
  }

  _consume(player, creature, how) {
    if (creature.rewarded) return 0;
    creature.rewarded = true;
    creature.consumed = true;
    if (creature.alive) {
      creature.alive = false;
      creature.health = 0;
      creature.fsm?.change(AIState.DEAD);
    }
    creature.killedBy = player;
    creature.state = AIState.DEAD;
    // boss rewards are tuned absolutely; everything else scales with the world multiplier
    const mult = creature.kind === 'boss' ? 1 : this.session.worldDef?.xpMultiplier || 1;
    const xp = Math.round((creature.xpReward ?? creature.def.xp) * mult);
    player.playAction('eat');
    const heal = Math.round(player.maxHealth * BALANCE.eat.healFraction);
    if (heal > 0 && player.health < player.maxHealth) {
      player.health = Math.min(player.maxHealth, player.health + heal);
    }
    const stats = this.session.runStats;
    if (how === 'eaten') {
      stats.eaten++;
      stats.eatenByCategory[creature.category] = (stats.eatenByCategory[creature.category] || 0) + 1;
    }
    this.bus.emit(how === 'eaten' ? EV.CREATURE_EATEN : EV.CREATURE_KILLED, {
      creature,
      eater: player,
      xp,
      position: creature.position,
      byPlayer: true,
    });
    this.session.progression.addXp(xp, creature.defId);
    return xp;
  }

  /** AI predator eats an AI creature (ecosystem). No XP for the player. */
  creatureEats(predator, prey) {
    if (prey.kind === 'player') return false;
    const check = this.canEat(predator, prey);
    if (!check.ok) return false;
    prey.consumed = true;
    prey.alive = false;
    prey.rewarded = true;
    prey.killedBy = predator;
    prey.fsm?.change(AIState.DEAD);
    predator.health = Math.min(predator.maxHealth, predator.health + predator.maxHealth * 0.15);
    predator.playAction('eat');
    this.bus.emit(EV.CREATURE_EATEN, { creature: prey, eater: predator, xp: 0, position: prey.position, byPlayer: false });
    return true;
  }

  update(dt) {
    const s = this.session;
    const player = s.player;
    if (!player.alive) return;
    this.eatCooldown -= dt;
    if (this.eatCooldown <= 0) {
      const near = s.creatureGrid.query(player.position.x, player.position.z, player.radius + 6, this._near);
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < near.length; i++) {
        const c = near[i];
        if (c === player || c.kind === 'player') continue;
        if (!this.canEat(player, c).ok) continue;
        const d = player.position.distanceToSquared(c.position);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (best) {
        this.tryEat(player, best);
        this.eatCooldown = 0.12;
      }
    }
    // food items (berries etc.) – any size can eat them
    for (const f of s.foods) {
      if (!f.available) {
        f.regrowTimer -= dt;
        if (f.regrowTimer <= 0) f.available = true;
        continue;
      }
      const reach = player.radius + f.radius + 0.3;
      if (player.position.distanceToSquared(f.position) < reach * reach) {
        f.available = false;
        f.regrowTimer = 20;
        const xp = Math.round(f.def.xp * (s.worldDef?.xpMultiplier || 1));
        player.health = Math.min(player.maxHealth, player.health + f.def.heal);
        s.runStats.foodEaten++;
        player.playAction('eat');
        this.bus.emit(EV.FOOD_EATEN, { food: f, xp, position: f.position });
        s.progression.addXp(xp, 'food');
      }
    }
  }
}
