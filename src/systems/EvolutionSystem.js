import { EVOLUTION_TREE, getForm } from '../data/evolutions.js';
import { EV } from '../core/Events.js';

/**
 * Branching evolution. Choices come from EVOLUTION_TREE[currentForm] once the level requirement is met.
 * evolve() validates the choice and transforms the REAL player entity (form, stats, size, ability,
 * collider), records history and emits EVOLUTION_APPLIED for presentation (model swap + VFX).
 */
export class EvolutionSystem {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this.announced = null;
  }

  getChoices(player = this.session.player) {
    const node = EVOLUTION_TREE[player.formId];
    if (!node || player.level < node.level) return [];
    return node.choices.map(getForm).filter(Boolean);
  }

  isAvailable(player = this.session.player) {
    return this.getChoices(player).length > 0;
  }

  checkAvailable() {
    const p = this.session.player;
    const choices = this.getChoices(p);
    if (choices.length && this.announced !== p.formId) {
      this.announced = p.formId;
      this.bus.emit(EV.EVOLUTION_AVAILABLE, { formId: p.formId, choices: choices.map((f) => f.id), level: p.level });
    }
    return choices.length > 0;
  }

  evolve(formId) {
    const p = this.session.player;
    if (!p.alive) return { ok: false, reason: 'dead' };
    const choices = this.getChoices(p);
    if (!choices.length) return { ok: false, reason: 'not_available' };
    const form = choices.find((f) => f.id === formId);
    if (!form) return { ok: false, reason: 'invalid_choice' };
    const from = p.formId;
    p.applyForm(form.id);
    p.health = p.maxHealth;
    p.cooldowns = {};
    p.evolutionHistory.push({ from, to: form.id, level: p.level, time: Math.round(this.session.runStats.time) });
    p.playAction('evolve');
    const st = this.session.runStats;
    st.evolutions++;
    st.highestStage = Math.max(st.highestStage, form.stage);
    this.session.physics?.setPlayerRadius(p.radius);
    this.bus.emit(EV.EVOLUTION_SELECTED, { from, to: form.id });
    this.bus.emit(EV.EVOLUTION_APPLIED, { from, to: form.id, form, player: p });
    this.announced = null;
    this.checkAvailable(); // chained milestones (e.g. starting a later world)
    return { ok: true, form };
  }

  /** Replay a saved evolution chain onto a fresh player. Invalid links stop the replay. */
  replayHistory(history) {
    const p = this.session.player;
    const applied = [];
    for (const step of history || []) {
      const node = EVOLUTION_TREE[p.formId];
      if (!node || !node.choices.includes(step.to) || p.level < node.level) break;
      const prev = p.formId;
      p.applyForm(step.to);
      applied.push({ from: prev, to: step.to, level: Math.min(p.level, step.level || p.level), time: step.time || 0 });
      this.session.runStats.highestStage = Math.max(this.session.runStats.highestStage, p.form.stage);
    }
    p.evolutionHistory = applied;
    p.health = p.maxHealth;
    return applied;
  }
}
