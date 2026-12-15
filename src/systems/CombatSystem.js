import { BALANCE } from '../data/balance.js';
import { EV } from '../core/Events.js';
import { AIState } from '../utils/Constants.js';

/**
 * Health, damage, status effects (burn/poison/stun/slow), contact bites, death handling.
 * Damage after defense: raw * (1 - def / (def + K)), min 1. Applied exactly once per valid hit.
 */
export class CombatSystem {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this._near = [];
    this.rng = session.rng;
  }

  static mitigate(raw, defense) {
    const k = BALANCE.combat.defenseK;
    return Math.max(BALANCE.combat.minDamage, raw * (1 - defense / (defense + k)));
  }

  /**
   * Apply damage. opts: { status, stun, knockback, melee, source: Entity|'hazard'|'status', ignoreInvuln }
   * Returns the damage actually dealt (0 if blocked/evaded).
   */
  damage(target, raw, source, opts = {}) {
    if (!target.alive || raw <= 0) return 0;
    const isPlayer = target.kind === 'player';
    if (isPlayer) {
      if (target.invulnTimer > 0 && !opts.ignoreInvuln) return 0;
      const fx = target.getPassiveEffects();
      if (opts.melee && fx.evade > 0 && this.rng() < fx.evade) {
        this.bus.emit(EV.PLAYER_DAMAGED, { amount: 0, evaded: true, source, player: target });
        target.invulnTimer = 0.25;
        return 0;
      }
      let dmg = opts.trueDamage ? raw : CombatSystem.mitigate(raw, target.defense);
      dmg *= 1 - fx.damageReduction;
      if (target.isDashing) dmg *= 1 - target.dashDamageReduction;
      dmg = Math.max(1, Math.round(dmg));
      target.health -= dmg;
      target.hitFlash = 0.2;
      target.regenDelayTimer = BALANCE.player.regenDelay;
      if (opts.melee) target.invulnTimer = BALANCE.player.invulnTime;
      target.lastDamageSource = source;
      if (opts.melee && fx.reflect > 0 && source && source.alive && source.kind !== 'player') {
        this.damage(source, dmg * fx.reflect, target, { trueDamage: true });
      }
      if (opts.knockback && source && source.position) this._knock(target, source.position, opts.knockback);
      if (opts.slow) this.applyStatus(target, { type: 'slow', factor: opts.slow, duration: 1.5 }, source);
      if (opts.status) this.applyStatus(target, opts.status, source);
      target.playAction('hurt');
      this.bus.emit(EV.PLAYER_DAMAGED, { amount: dmg, source, player: target, position: target.position });
      if (target.health <= 0) {
        target.health = 0;
        target.alive = false;
        target.playAction('death');
        this.bus.emit(EV.PLAYER_DIED, { player: target, source });
      }
      return dmg;
    }

    // creature / boss
    if (target.invulnTimer > 0 && opts.melee) return 0;
    let dmg = opts.trueDamage ? raw : CombatSystem.mitigate(raw, target.defense);
    dmg = Math.max(1, Math.round(dmg));
    target.health -= dmg;
    target.hitFlash = 0.18;
    target.lastHitBy = source && source.kind ? source : target.lastHitBy;
    if (opts.melee) target.invulnTimer = BALANCE.combat.creatureInvuln;
    if (source && source.kind) {
      target.aggroTarget = source;
      target.aggroTimer = BALANCE.ai.aggroDuration;
    }
    if (opts.stun) target.stunTimer = Math.max(target.stunTimer, target.kind === 'boss' ? opts.stun * 0.4 : opts.stun);
    if (opts.status) this.applyStatus(target, opts.status, source);
    if (opts.knockback && source && source.position && target.kind !== 'boss') this._knock(target, source.position, opts.knockback);
    target.playAction('hurt');
    this.bus.emit(EV.CREATURE_DAMAGED, { creature: target, amount: dmg, source, position: target.position });
    if (target.health <= 0) this.kill(target, source);
    return dmg;
  }

  kill(target, source) {
    if (!target.alive) return;
    target.health = 0;
    target.alive = false;
    target.fsm?.change(AIState.DEAD);
    target.state = AIState.DEAD;
    target.playAction('death');
    const s = this.session;
    const killer = source && source.kind ? source : target.lastHitBy;
    if (killer && killer.kind === 'player') {
      const st = s.runStats;
      st.kills++;
      st.killsByCategory[target.category] = (st.killsByCategory[target.category] || 0) + 1;
      const fx = killer.getPassiveEffects();
      if (fx.healOnKill > 0) killer.health = Math.min(killer.maxHealth, killer.health + killer.maxHealth * fx.healOnKill);
      s.eating.consumeKill(killer, target);
      if (target.category === 'elite' || target.category === 'boss') s.spawnPickups(target);
      if (target.kind === 'boss') s.bossController.onBossDefeated(target);
    } else {
      target.rewarded = true; // nobody may farm XP from creatures killed by others
      this.bus.emit(EV.CREATURE_KILLED, { creature: target, eater: null, xp: 0, position: target.position, byPlayer: false });
    }
  }

  _knock(target, from, strength) {
    const dx = target.position.x - from.x;
    const dz = target.position.z - from.z;
    const d = Math.sqrt(dx * dx + dz * dz) || 1;
    const sizeRes = 1 / Math.max(1, target.size * 0.6);
    target.velocity.x += (dx / d) * strength * sizeRes;
    target.velocity.z += (dz / d) * strength * sizeRes;
  }

  applyStatus(target, status, source) {
    if (!target.alive) return;
    const existing = target.status.find((s) => s.type === status.type);
    if (existing) {
      existing.time = Math.max(existing.time, status.duration);
      existing.dps = Math.max(existing.dps || 0, status.dps || 0);
      existing.source = source;
      return;
    }
    target.status.push({ type: status.type, dps: status.dps || 0, factor: status.factor || 1, time: status.duration, tick: 0, source });
    this.bus.emit(EV.STATUS_APPLIED, { target, type: status.type });
  }

  updateStatus(entity, dt) {
    entity.slowFactor = 1;
    if (entity.stunTimer > 0) entity.stunTimer -= dt;
    if (entity.invulnTimer > 0) entity.invulnTimer -= dt;
    if (entity.hitFlash > 0) entity.hitFlash -= dt;
    for (let i = entity.status.length - 1; i >= 0; i--) {
      const st = entity.status[i];
      st.time -= dt;
      if (st.type === 'slow') entity.slowFactor = Math.min(entity.slowFactor, st.factor);
      if (st.dps > 0) {
        st.tick += dt;
        if (st.tick >= 0.5) {
          st.tick -= 0.5;
          if (entity.alive) this.damage(entity, st.dps * 0.5, st.source, { trueDamage: true, ignoreInvuln: true });
        }
      }
      if (st.time <= 0 || !entity.alive) entity.status.splice(i, 1);
    }
  }

  /** Creature performs a melee attack on the player. */
  creatureAttackPlayer(creature, player) {
    if (!player.alive || !creature.alive) return 0;
    const boss = creature.def.boss;
    const dmg = this.damage(player, creature.attack, creature, {
      melee: true,
      knockback: BALANCE.combat.knockback * Math.min(2, creature.size / Math.max(0.5, player.size)),
      slow: boss?.slowOnHit ? 0.6 : 0,
    });
    creature.playAction('attack');
    this.bus.emit(EV.CREATURE_ATTACK, { creature, target: player, amount: dmg });
    return dmg;
  }

  /** Player contact bite on creatures that are too big to eat outright. */
  updatePlayerBite(dt) {
    const s = this.session;
    const p = s.player;
    if (!p.alive) return;
    p.biteTimer -= dt;
    if (p.biteTimer > 0 || p.isStunned()) return;
    const near = s.creatureGrid.query(p.position.x, p.position.z, p.radius + 8, this._near);
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    let target = null;
    let best = Infinity;
    for (const c of near) {
      if (c.kind === 'player' || !c.alive) continue;
      if (s.eating.canEat(p, c).ok) continue; // will be eaten instead
      if (c.kind === 'boss' && !c.awake) continue;
      const dx = c.position.x - p.position.x;
      const dz = c.position.z - p.position.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const reach = p.radius + c.radius + BALANCE.player.biteRange;
      if (d > reach) continue;
      const facing = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
      if (facing < 0.15) continue;
      if (d < best) {
        best = d;
        target = c;
      }
    }
    if (!target) return;
    p.biteTimer = BALANCE.player.biteCooldown;
    p.playAction('attack');
    const pfx = p.getPassiveEffects();
    const dealt = this.damage(target, p.attack, p, { melee: true, status: pfx.biteStatus, knockback: 2 });
    this.bus.emit(EV.PLAYER_BITE, { target, amount: dealt, position: target.position });
  }

  /** Damaging dashes (Shadow Dash) hit each creature at most once per dash. */
  updateDashContact() {
    const s = this.session;
    const p = s.player;
    if (!p.isDashing || !p.dashContact) return;
    const ab = p.dashContact;
    const near = s.creatureGrid.query(p.position.x, p.position.z, p.radius + ab.range + 4, this._near);
    for (const c of near) {
      if (c.kind === 'player' || !c.alive || p.dashHit.has(c.id)) continue;
      const reach = p.radius + c.radius + ab.range;
      if (p.position.distanceToSquared(c.position) <= reach * reach) {
        p.dashHit.add(c.id);
        this.damage(c, ab.damage + p.attack * ab.attackScale, p, { knockback: 4 });
      }
    }
  }

  updateRegen(dt) {
    const p = this.session.player;
    if (!p.alive) return;
    if (p.regenDelayTimer > 0) {
      p.regenDelayTimer -= dt;
      return;
    }
    if (p.health < p.maxHealth) p.health = Math.min(p.maxHealth, p.health + BALANCE.player.baseRegen * p.regen * dt * (1 + p.level * 0.1));
  }
}
