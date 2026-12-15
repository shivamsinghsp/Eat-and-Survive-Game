import { getCreature } from '../data/creatures.js';
import { BALANCE } from '../data/balance.js';
import { Creature } from '../entities/Creature.js';

/** Populates the world from its spawn table and keeps the ecosystem topped up after deaths. */
export class SpawnManager {
  constructor(session) {
    this.session = session;
    this.queue = []; // { defId, timer, elite }
  }

  populate() {
    const s = this.session;
    for (const entry of s.worldDef.spawnTable) {
      const def = getCreature(entry.id);
      if (!def) {
        console.warn(`[SpawnManager] unknown creature ${entry.id}`);
        continue;
      }
      for (let i = 0; i < entry.count; i++) this.spawn(def);
    }
    for (const t of s.layout.elites) this.spawnElite(t);
  }

  spawn(def, at = null) {
    const s = this.session;
    if (s.creatureManager.aliveCount >= s.worldDef.maxCreatures + 6) return null;
    const scale = 0.94 + s.rng() * 0.12;
    const c = new Creature(def, def.category === 'tiny' || def.category === 'small' ? scale : 1);
    c.applyLevel(this.levelFor(def), s.worldDef.nativeLevel || 1);
    const p = at || this.findSpawnPoint(c.radius);
    if (!p) return null;
    c.position.set(p.x, 0, p.z);
    c.home.copy(c.position);
    c.heading = s.rng() * Math.PI * 2;
    return s.creatureManager.add(c);
  }

  spawnElite(t) {
    const def = getCreature(t.id);
    if (!def) return null;
    const c = new Creature(def);
    c.applyLevel(this.levelFor(def), this.session.worldDef.nativeLevel || 1);
    c.position.set(t.x, 0, t.z);
    c.home.set(t.x, 0, t.z);
    c.territoryRadius = t.territoryRadius;
    c.territory = t;
    return this.session.creatureManager.add(c);
  }

  /**
   * When the player levels up, living creatures that fell more than `below` levels behind are promoted
   * to a fresh level around the player (health fraction preserved), so the whole area keeps up.
   */
  onPlayerLevelUp() {
    const s = this.session;
    const floor = s.player.level - BALANCE.creatureLevels.below;
    const native = s.worldDef.nativeLevel || 1;
    for (const c of s.creatureManager.creatures) {
      if (!c.alive || c.kind === 'boss' || c.level >= floor) continue;
      const frac = c.healthFraction;
      c.applyLevel(this.levelFor(c.def), native);
      c.health = Math.max(1, Math.round(c.maxHealth * frac));
    }
  }

  /** Level for a newly spawned creature, relative to the player's current level. */
  levelFor(def) {
    const s = this.session;
    const L = BALANCE.creatureLevels;
    const p = s.player.level;
    const r = (a, b) => a + Math.floor(s.rng() * (b - a + 1));
    if (def.category === 'elite') return Math.min(L.maxLevel, r(p + L.elite[0], p + L.elite[1]));
    return Math.max(1, Math.min(L.maxLevel, r(p - L.below, p + L.above)));
  }

  findSpawnPoint(radius) {
    const s = this.session;
    const h = s.halfSize - 4;
    const minD = BALANCE.spawn.minPlayerDistance + s.player.radius;
    for (let tries = 0; tries < 40; tries++) {
      const x = (s.rng() * 2 - 1) * h;
      const z = (s.rng() * 2 - 1) * h;
      const dx = x - s.player.position.x;
      const dz = z - s.player.position.z;
      if (dx * dx + dz * dz < minD * minD) continue;
      if (!s.obstacles.isFree(x, z, radius + 0.3)) continue;
      if (s.isInHazard(x, z, radius)) continue;
      const a = s.layout.arena;
      if (Math.hypot(x - a.x, z - a.z) < a.radius + 2) continue;
      return { x, z };
    }
    return null;
  }

  onRemoved(c) {
    if (c.kind === 'boss' || c.summoned) return;
    if (c.territory) this.queue.push({ defId: c.defId, timer: 45, elite: c.territory });
    else this.queue.push({ defId: c.defId, timer: BALANCE.spawn.respawnDelay + this.session.rng() * 3 });
  }

  update(dt) {
    let spawned = 0;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.timer -= dt;
      if (q.timer > 0 || spawned >= BALANCE.spawn.maxSpawnPerTick) continue;
      const def = getCreature(q.defId);
      const ok = q.elite ? this.spawnElite(q.elite) : this.spawn(def);
      if (ok || !def) {
        this.queue.splice(i, 1);
        spawned++;
      } else q.timer = 1;
    }
  }
}
