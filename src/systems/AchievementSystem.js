import { ACHIEVEMENTS } from '../data/achievements.js';
import { EV } from '../core/Events.js';

/**
 * Tracks lifetime statistics in meta.profile and unlocks achievements (meta.achievements[id] = timestamp).
 */
export class AchievementSystem {
  constructor(bus, meta) {
    this.bus = bus;
    this.meta = meta;
    this.session = null;
    this.dirty = true;
    this.timer = 0;
    const on = (ev, fn) =>
      bus.on(ev, (e) => {
        fn(e);
        this.dirty = true;
      });
    on(EV.CREATURE_EATEN, (e) => {
      if (!e.byPlayer) return;
      this.meta.profile.totalEaten++;
      const id = e.creature.defId;
      this.meta.progression.eaten[id] = (this.meta.progression.eaten[id] || 0) + 1;
    });
    on(EV.CREATURE_KILLED, (e) => {
      if (!e.byPlayer) return;
      this.meta.profile.totalKills++;
      if (e.creature.category === 'predator') this.meta.profile.predatorsKilled++;
      if (e.creature.category === 'elite') this.meta.profile.elitesKilled++;
      const id = e.creature.defId;
      this.meta.progression.eaten[id] = (this.meta.progression.eaten[id] || 0) + 1;
    });
    on(EV.ABILITY_USED, () => this.meta.profile.abilitiesUsed++);
    on(EV.EVOLUTION_APPLIED, (e) => {
      this.meta.profile.evolutions++;
      this.meta.profile.highestStage = Math.max(this.meta.profile.highestStage, e.form.stage);
      if (!this.meta.progression.unlockedForms.includes(e.to)) this.meta.progression.unlockedForms.push(e.to);
    });
    on(EV.LEVEL_UP, (e) => (this.meta.profile.bestLevel = Math.max(this.meta.profile.bestLevel, e.level)));
    on(EV.BOSS_DEFEATED, (e) => {
      if (!this.meta.profile.bossesDefeated.includes(e.bossId)) this.meta.profile.bossesDefeated.push(e.bossId);
    });
    on(EV.CREATURE_DISCOVERED, (e) => {
      if (!this.meta.progression.discovered.includes(e.defId)) this.meta.progression.discovered.push(e.defId);
    });
  }

  attach(session) {
    this.session = session;
    this.dirty = true;
  }

  stats() {
    const pr = this.meta.profile;
    const st = {
      totalEaten: pr.totalEaten,
      evolutions: pr.evolutions,
      highestStage: pr.highestStage,
      bestLevel: pr.bestLevel,
      predatorsKilled: pr.predatorsKilled,
      elitesKilled: pr.elitesKilled,
      abilitiesUsed: pr.abilitiesUsed,
      discovered: this.meta.progression.discovered.length,
      runTime: this.session ? this.session.runStats.time : 0,
    };
    for (const b of pr.bossesDefeated) st[`boss_${b}`] = 1;
    return st;
  }

  check() {
    const st = this.stats();
    const unlocked = [];
    for (const a of ACHIEVEMENTS) {
      if (this.meta.achievements[a.id]) continue;
      if ((st[a.condition.stat] || 0) >= a.condition.gte) {
        this.meta.achievements[a.id] = Date.now();
        unlocked.push(a);
        this.bus.emit(EV.ACHIEVEMENT_UNLOCKED, { achievement: a });
      }
    }
    this.dirty = false;
    return unlocked;
  }

  update(dt) {
    this.timer += dt;
    if (this.timer > 1) {
      this.timer = 0;
      this.dirty = true; // time-based stats
    }
    if (this.dirty) this.check();
  }
}
