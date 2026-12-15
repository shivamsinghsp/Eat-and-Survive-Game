import { getCreature } from '../data/creatures.js';
import { Boss } from '../entities/Boss.js';
import { EV } from '../core/Events.js';
import { seek } from '../ai/Steering.js';
import { BALANCE } from '../data/balance.js';

/**
 * Boss encounters. The boss sleeps under its arena until the player enters the arena at or above
 * the world's required level. Then it cycles through telegraphed patterns:
 *   slam   – red circle at the player's position, damage after wind-up
 *   charge – red lane toward the player, boss rushes along it
 *   volley – ring of projectiles (aimed fan when enraged)
 *   summon – calls minions
 * Melee contact attacks happen between patterns. Enrages below `enrageAt` health.
 */
export class BossController {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this.boss = null;
    this.defeated = false;
    this.lockedNotified = false;
    this.projectiles = [];
    this.portal = null;
  }

  get def() {
    return getCreature(this.session.worldDef.boss.id);
  }

  get requiredLevel() {
    return this.session.worldDef.boss.requiredLevel;
  }

  update(dt) {
    const s = this.session;
    const p = s.player;
    const a = s.layout.arena;
    this._updateProjectiles(dt);
    if (this.portal) {
      this.portal.time += dt;
      if (p.alive && Math.hypot(p.position.x - this.portal.x, p.position.z - this.portal.z) < this.portal.radius + p.radius * 0.5) {
        if (!this.portal.entered) {
          this.portal.entered = true;
          this.bus.emit(EV.PORTAL_ENTERED, { worldId: this.portal.worldId });
        }
      }
    }
    if (this.defeated) return;
    const inArena = Math.hypot(p.position.x - a.x, p.position.z - a.z) < a.radius;
    if (!this.boss) {
      if (inArena && p.alive) {
        if (p.level >= this.requiredLevel) this.awaken();
        else if (!this.lockedNotified) {
          this.lockedNotified = true;
          this.bus.emit(EV.BOSS_LOCKED, { bossId: this.def.id, name: this.def.name, requiredLevel: this.requiredLevel });
        }
      } else if (!inArena) this.lockedNotified = false;
      return;
    }
    const b = this.boss;
    if (!b.alive) return;
    this._think(b, dt);
    s.creatureManager.integrate(b, dt);
  }

  awaken() {
    const s = this.session;
    const a = s.layout.arena;
    const b = new Boss(this.def);
    const req = this.requiredLevel;
    b.applyLevel(Math.max(req, s.player.level + BALANCE.creatureLevels.bossAbove), req);
    b.position.set(a.x, 0, a.z);
    b.home.set(a.x, 0, a.z);
    b.awake = true;
    b.patternCooldown = 2.5;
    b.target = s.player;
    this.boss = b;
    s.creatureManager.add(b);
    b.playAction('evolve');
    this.bus.emit(EV.BOSS_AWAKENED, { boss: b, name: b.def.name });
  }

  _think(b, dt) {
    const s = this.session;
    const p = s.player;
    const a = s.layout.arena;
    const bd = b.def.boss;
    if (!b.enraged && b.healthFraction <= bd.enrageAt) {
      b.enraged = true;
      b.speed = b.def.speed * 1.25;
      this.bus.emit(EV.BOSS_TELEGRAPH, { boss: b, kind: 'enrage' });
    }
    const leash = a.radius * 2.6;
    const playerFar = !p.alive || Math.hypot(p.position.x - a.x, p.position.z - a.z) > leash;
    b.desired.set(0, 0, 0);
    if (b.isStunned()) {
      b.speedFrac = 0;
      return;
    }
    if (playerFar) {
      b.telegraph = null;
      b.pattern = null;
      seek(b, a.x, a.z, 1, b.desired);
      b.speedFrac = Math.hypot(b.position.x - a.x, b.position.z - a.z) > 2 ? 0.9 : 0;
      b.leashTime = (b.leashTime || 0) + dt;
      // slow regeneration only after the player has really left (prevents cheese without making retreats pointless)
      if (b.leashTime > 8) b.health = Math.min(b.maxHealth, b.health + b.maxHealth * 0.003 * dt);
      return;
    }
    b.leashTime = 0;

    // executing a telegraphed pattern
    if (b.telegraph) {
      const t = b.telegraph;
      t.time += dt;
      b.speedFrac = 0;
      if (t.kind === 'charge' && t.time >= t.total) {
        // rush
        b.desired.set(t.dirX, 0, t.dirZ);
        b.speedFrac = 3.4;
        t.rush = (t.rush || 0) + dt;
        const reach = b.radius + p.radius + 0.5;
        if (!t.hit && b.position.distanceTo(p.position) < reach) {
          t.hit = true;
          s.combat.damage(p, b.attack * 1.6, b, { melee: true, knockback: 14 });
        }
        if (t.rush > t.length / (b.speed * 3.4)) this._endPattern(b);
        return;
      }
      if (t.time >= t.total) {
        if (t.kind === 'slam') {
          const d = Math.hypot(p.position.x - t.x, p.position.z - t.z);
          if (d < t.radius + p.radius * 0.5) s.combat.damage(p, b.attack * 1.8, b, { knockback: 12, ignoreInvuln: true });
          this.bus.emit(EV.BOSS_ATTACK, { boss: b, kind: 'slam', x: t.x, z: t.z, radius: t.radius });
        }
        this._endPattern(b);
      }
      return;
    }

    b.patternCooldown -= dt;
    if (b.patternCooldown <= 0) {
      this._startPattern(b);
      return;
    }
    // chase + melee
    seek(b, p.position.x, p.position.z, 1, b.desired);
    const reach = b.radius + p.radius + 0.8;
    const d = b.position.distanceTo(p.position);
    b.speedFrac = d > reach * 0.9 ? 1 : 0.1;
    b.attackTimer -= dt;
    if (d < reach && b.attackTimer <= 0) {
      b.attackTimer = b.def.attackCooldown;
      s.combat.creatureAttackPlayer(b, p);
    }
  }

  _startPattern(b) {
    const s = this.session;
    const p = s.player;
    const patterns = b.def.boss.patterns;
    const kind = patterns[b.patternIndex % patterns.length];
    b.patternIndex += this.session.rng() < 0.3 ? 2 : 1;
    b.pattern = kind;
    const windup = b.enraged ? 0.75 : 1.05;
    if (kind === 'slam') {
      b.telegraph = { kind, x: p.position.x, z: p.position.z, radius: 3.2 + b.radius * 0.45, time: 0, total: windup };
      b.playAction('ability');
    } else if (kind === 'charge') {
      const dx = p.position.x - b.position.x;
      const dz = p.position.z - b.position.z;
      const l = Math.hypot(dx, dz) || 1;
      b.heading = Math.atan2(dx, dz);
      b.telegraph = { kind, x: b.position.x, z: b.position.z, dirX: dx / l, dirZ: dz / l, length: Math.min(28, l + 8), width: b.radius * 2, time: 0, total: windup * 0.9 };
    } else if (kind === 'volley') {
      const n = b.enraged ? 16 : 10;
      const aim = Math.atan2(p.position.x - b.position.x, p.position.z - b.position.z);
      for (let i = 0; i < n; i++) {
        const ang = aim + (i / n) * Math.PI * 2;
        this._fire(b, ang, 9 + (b.enraged ? 3 : 0));
      }
      b.playAction('attack');
      b.telegraph = { kind, x: b.position.x, z: b.position.z, radius: b.radius, time: 0, total: 0.5 };
    } else if (kind === 'summon') {
      const def = getCreature(b.def.boss.summon);
      for (let i = 0; i < 3 && def; i++) {
        const ang = this.session.rng() * Math.PI * 2;
        const r = b.radius + 2.5;
        const c = s.spawner.spawn(def, { x: b.position.x + Math.sin(ang) * r, z: b.position.z + Math.cos(ang) * r });
        if (c) c.summoned = true;
      }
      b.playAction('ability');
      b.telegraph = { kind, x: b.position.x, z: b.position.z, radius: b.radius + 2, time: 0, total: 0.6 };
    }
    this.bus.emit(EV.BOSS_TELEGRAPH, { boss: b, telegraph: b.telegraph, kind });
  }

  _endPattern(b) {
    b.telegraph = null;
    b.pattern = null;
    b.patternCooldown = b.enraged ? 2.6 : 3.8;
  }

  _fire(b, angle, speed) {
    this.projectiles.push({
      x: b.position.x + Math.sin(angle) * b.radius,
      z: b.position.z + Math.cos(angle) * b.radius,
      vx: Math.sin(angle) * speed,
      vz: Math.cos(angle) * speed,
      radius: 0.6 + b.size * 0.04,
      life: 3.2,
      damage: b.attack * 0.9,
      color: b.def.boss.projectileColor,
      owner: b,
      view: null,
    });
  }

  _updateProjectiles(dt) {
    const p = this.session.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      pr.life -= dt;
      let dead = pr.life <= 0;
      if (!dead && p.alive) {
        const r = pr.radius + p.radius;
        const dx = pr.x - p.position.x;
        const dz = pr.z - p.position.z;
        if (dx * dx + dz * dz < r * r) {
          this.session.combat.damage(p, pr.damage, pr.owner, { knockback: 4 });
          dead = true;
        }
      }
      if (dead) {
        pr.dead = true;
        this.projectiles.splice(i, 1);
      }
    }
  }

  onBossDefeated(b) {
    if (this.defeated) return;
    this.defeated = true;
    this.projectiles.length = 0;
    const s = this.session;
    s.runStats.bossesDefeated.push(b.defId);
    s.runStats.score += BALANCE.scoring.bossBonus;
    const next = s.worldDef.nextWorld;
    const a = s.layout.arena;
    if (next) this.portal = { x: a.x, z: a.z, radius: 2.4, worldId: next, time: 0, entered: false };
    this.bus.emit(EV.BOSS_DEFEATED, { bossId: b.defId, name: b.def.name, worldId: s.worldDef.id, nextWorld: next });
    if (next) this.bus.emit(EV.PORTAL_OPENED, { worldId: next, x: a.x, z: a.z });
    else this.bus.emit(EV.GAME_VICTORY, { worldId: s.worldDef.id });
  }
}
