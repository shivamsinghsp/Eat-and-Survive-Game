import { Entity } from './Entity.js';
import { BALANCE } from '../data/balance.js';
import { getForm } from '../data/evolutions.js';
import { clamp } from '../utils/MathUtils.js';

/** The player-controlled monster. Stats are always derived from (form, level) – never trusted from saves. */
export class Player extends Entity {
  constructor() {
    super('player');
    this.level = 1;
    this.xp = 0;
    this.formId = 'sprout';
    this.form = getForm('sprout');
    this.evolutionHistory = [];
    this.passives = [];
    this.regen = 1;
    this.regenDelayTimer = 0;
    this.biteTimer = 0;
    this.dashTimer = 0; // > 0 while dashing
    this.dashDir = { x: 0, z: 1 };
    this.dashDamageReduction = 0;
    this.dashContact = null; // ability def while a damaging dash is active
    this.dashHit = new Set();
    this.cooldowns = {}; // abilityId -> remaining seconds
    this.input = { x: 0, z: 0 };
    this.targetSize = 1;
    this.visualSize = 1;
    this.sizeProgress = 0; // fraction through current level (drives gradual growth)
    this.hazard = null; // current hazard zone def
    this.slippery = false;
    this.lastDamageSource = null;
    this.applyForm('sprout');
  }

  /** Re-derives all combat stats from form + level. Preserves health fraction. */
  recalcStats() {
    const s = this.form.stats;
    const g = BALANCE.levelStatGrowth;
    const lv = this.level - 1;
    const mods = this.getPassiveEffects();
    const frac = this.maxHealth > 0 ? this.health / this.maxHealth : 1;
    this.maxHealth = Math.round(s.health * (1 + g.health * lv));
    this.attack = s.attack * (1 + g.attack * lv) * mods.attackMul;
    this.defense = s.defense * (1 + g.defense * lv);
    this.speed = s.speed * (1 + g.speed * lv);
    this.regen = s.regen * mods.regenMul;
    this.health = clamp(Math.round(this.maxHealth * frac), 1, this.maxHealth);
    this.updateSize();
  }

  updateSize() {
    const base = this.form.stats.sizeBase;
    const levels = this.level - 1 + clamp(this.sizeProgress, 0, 1);
    const size = Math.min(BALANCE.growth.maxSize, base * (1 + BALANCE.growth.perLevel * levels));
    this.targetSize = size;
    this.setSize(size);
  }

  applyForm(formId) {
    const form = getForm(formId);
    if (!form) throw new Error(`Unknown form: ${formId}`);
    const prevPassive = this.form?.passive;
    this.formId = formId;
    this.form = form;
    // Apex forms keep the passive of the stage-2 form they evolved from.
    this.passives = form.inheritPassive && prevPassive && prevPassive !== form.passive ? [prevPassive] : [];
    this.recalcStats();
  }

  getPassiveEffects() {
    const out = { attackMul: 1, regenMul: 1, damageReduction: 0, evade: 0, reflect: 0, healOnKill: 0, biteStatus: null, hazardImmune: [] };
    const list = [...this.passives];
    if (this.form?.passive) list.push(this.form.passive);
    for (const p of list) {
      const e = p.effects || {};
      if (e.attackMul) out.attackMul *= e.attackMul;
      if (e.regenMul) out.regenMul *= e.regenMul;
      if (e.damageReduction) out.damageReduction = 1 - (1 - out.damageReduction) * (1 - e.damageReduction);
      if (e.evade) out.evade += e.evade;
      if (e.reflect) out.reflect += e.reflect;
      if (e.healOnKill) out.healOnKill += e.healOnKill;
      if (e.biteStatus) out.biteStatus = e.biteStatus;
      if (e.hazardImmune) out.hazardImmune.push(...e.hazardImmune);
    }
    out.evade = Math.min(out.evade, 0.5);
    return out;
  }

  get activeAbilityId() {
    return this.form.activeAbility;
  }

  get stage() {
    return this.form.stage;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  /** Reset to a fresh level-1 Sprout. */
  resetRun() {
    this.level = 1;
    this.xp = 0;
    this.sizeProgress = 0;
    this.evolutionHistory = [];
    this.passives = [];
    this.form = getForm('sprout');
    this.formId = 'sprout';
    this.maxHealth = 0;
    this.applyForm('sprout');
    this.health = this.maxHealth;
    this.alive = true;
    this.consumed = false;
    this.status.length = 0;
    this.stunTimer = 0;
    this.invulnTimer = 0;
    this.dashTimer = 0;
    this.cooldowns = {};
    this.velocity.set(0, 0, 0);
    this.visualSize = this.size;
  }
}
