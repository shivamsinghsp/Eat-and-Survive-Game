import { getAbility } from '../data/abilities.js';
import { BALANCE } from '../data/balance.js';
import { EV } from '../core/Events.js';

/** Data-driven ability execution: cooldowns, requirements and effect kinds (aoe, cone, dash, blink). */
export class AbilitySystem {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this._near = [];
  }

  primaryId(player = this.session.player) {
    return player.form.activeAbility;
  }

  isUnlocked(player, ability) {
    const u = ability.unlock || {};
    if (u.level && player.level < u.level) return false;
    if (u.form && player.formId !== u.form) return false;
    return true;
  }

  canUse(player, id) {
    const ab = getAbility(id);
    if (!ab) return { ok: false, reason: 'unknown' };
    if (!player.alive) return { ok: false, reason: 'dead' };
    if (!this.isUnlocked(player, ab)) return { ok: false, reason: 'locked' };
    if ((player.cooldowns[id] || 0) > 0) return { ok: false, reason: 'cooldown' };
    if (ab.requirements?.notStunned && player.isStunned()) return { ok: false, reason: 'stunned' };
    return { ok: true };
  }

  cooldownFraction(player, id) {
    const ab = getAbility(id);
    if (!ab) return 0;
    return Math.max(0, (player.cooldowns[id] || 0) / ab.cooldown);
  }

  use(id) {
    const s = this.session;
    const p = s.player;
    const check = this.canUse(p, id);
    if (!check.ok) {
      this.bus.emit(EV.ABILITY_FAILED, { id, reason: check.reason });
      return false;
    }
    const ab = getAbility(id);
    p.cooldowns[id] = ab.cooldown;
    const e = ab.effect;
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    let hits = 0;
    switch (e.kind) {
      case 'dash': {
        let dx = p.input.x;
        let dz = p.input.z;
        const l = Math.hypot(dx, dz);
        if (l < 0.1) {
          dx = fx;
          dz = fz;
        } else {
          dx /= l;
          dz /= l;
        }
        p.dashDir.x = dx;
        p.dashDir.z = dz;
        p.dashTimer = ab.duration;
        p.dashSpeed = e.speedMultiplier;
        p.dashDamageReduction = e.damageReduction || 0;
        p.dashContact = e.contactDamage ? ab : null;
        p.dashHit.clear();
        this.bus.emit(EV.PLAYER_DASH, { ability: ab });
        break;
      }
      case 'blink': {
        const dist = e.distance + p.radius;
        s.teleportPlayer(p.position.x + fx * dist, p.position.z + fz * dist);
        p.invulnTimer = Math.max(p.invulnTimer, e.invulnerable || 0);
        hits = this._aoe(ab, p.position.x, p.position.z, ab.range + p.radius, null);
        break;
      }
      case 'cone':
        hits = this._aoe(ab, p.position.x, p.position.z, ab.range + p.radius, { fx, fz, cos: Math.cos(e.angle) });
        break;
      case 'aoe':
      default:
        hits = this._aoe(ab, p.position.x, p.position.z, ab.range + p.radius, null);
        break;
    }
    if (e.heal) p.health = Math.min(p.maxHealth, p.health + p.maxHealth * e.heal);
    p.playAction('ability');
    s.runStats.abilitiesUsed++;
    this.bus.emit(EV.ABILITY_USED, {
      ability: ab,
      position: p.position,
      radius: ab.range + p.radius,
      heading: p.heading,
      hits,
    });
    return true;
  }

  _aoe(ab, x, z, radius, cone) {
    const s = this.session;
    const p = s.player;
    const near = s.creatureGrid.query(x, z, radius + 6, this._near);
    const dmg = ab.damage + p.attack * ab.attackScale;
    let hits = 0;
    for (const c of near) {
      if (c.kind === 'player' || !c.alive) continue;
      if (c.kind === 'boss' && !c.awake) continue;
      const dx = c.position.x - x;
      const dz = c.position.z - z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > radius + c.radius) continue;
      if (cone && d > 0.01 && (dx * cone.fx + dz * cone.fz) / d < cone.cos) continue;
      hits++;
      s.combat.damage(c, dmg, p, {
        status: ab.effect.status,
        stun: ab.effect.stun,
        knockback: ab.effect.knockback || 0,
      });
    }
    return hits;
  }

  update(dt) {
    const p = this.session.player;
    for (const k in p.cooldowns) if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt);
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      if (p.dashTimer <= 0) {
        p.dashTimer = 0;
        p.dashContact = null;
        p.dashDamageReduction = 0;
      }
    }
  }
}

export const DASH_ID = 'dash';
export const DASH_UNLOCK_LEVEL = BALANCE.dash.unlockLevel;
