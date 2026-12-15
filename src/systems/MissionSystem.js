import { missionsForWorld } from '../data/missions.js';
import { EV } from '../core/Events.js';

/**
 * Per-world mission chains. Progress is persisted in meta.missions[id] = { progress, completed }.
 * All incomplete missions of the current world progress; the HUD shows the first incomplete one.
 */
export class MissionSystem {
  constructor(session, meta) {
    this.session = session;
    this.bus = session.bus;
    this.meta = meta;
    this.missions = missionsForWorld(session.worldDef.id);
    this.offs = [];
    for (const m of this.missions) {
      const rec = this._rec(m);
      if (m.type === 'survive_time' && !rec.completed) rec.progress = 0; // single-run mission
    }
    const on = (ev, fn) => this.offs.push(this.bus.on(ev, fn));
    on(EV.CREATURE_EATEN, (e) => e.byPlayer && this._bump('eat_count', 1));
    on(EV.FOOD_EATEN, () => this._bump('eat_food', 1));
    on(EV.EVOLUTION_APPLIED, () => this._bump('evolve', 1));
    on(EV.LEVEL_UP, (e) => this._set('reach_level', e.level));
    on(EV.CREATURE_KILLED, (e) => e.byPlayer && this._bump('kill_category', 1, e.creature.category));
    on(EV.BOSS_DEFEATED, () => this._bump('defeat_boss', 1));
    this._set('reach_level', session.player.level);
    this._surviveAcc = 0;
  }

  _rec(m) {
    if (!this.meta.missions[m.id]) this.meta.missions[m.id] = { progress: 0, completed: false };
    return this.meta.missions[m.id];
  }

  get active() {
    return this.missions.find((m) => !this._rec(m).completed) || null;
  }

  progressOf(m) {
    return this._rec(m).progress;
  }

  _bump(type, amount, category) {
    for (const m of this.missions) {
      if (m.type !== type) continue;
      if (m.category && m.category !== category) continue;
      const r = this._rec(m);
      if (r.completed) continue;
      r.progress = Math.min(m.count, r.progress + amount);
      this._check(m, r);
    }
  }

  _set(type, value) {
    for (const m of this.missions) {
      if (m.type !== type) continue;
      const r = this._rec(m);
      if (r.completed) continue;
      r.progress = Math.min(m.count, Math.max(r.progress, value));
      this._check(m, r);
    }
  }

  _check(m, r) {
    this.bus.emit(EV.MISSION_PROGRESS, { mission: m, progress: r.progress });
    if (r.progress >= m.count && !r.completed) {
      r.completed = true;
      this.bus.emit(EV.MISSION_COMPLETED, { mission: m, rewardXp: m.rewardXp });
      this.session.progression.addXp(m.rewardXp * (this.session.worldDef.xpMultiplier || 1), 'mission');
    }
  }

  update(dt) {
    this._surviveAcc += dt;
    if (this._surviveAcc >= 1) {
      this._surviveAcc -= 1;
      this._bump('survive_time', 1);
    }
  }

  dispose() {
    for (const off of this.offs) off();
    this.offs.length = 0;
  }
}
