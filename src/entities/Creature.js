import { Vector3 } from 'three';
import { Entity } from './Entity.js';
import { AIState } from '../utils/Constants.js';
import { BALANCE } from '../data/balance.js';

/** An AI-controlled ecosystem creature built from a data definition (data/creatures.js). */
export class Creature extends Entity {
  constructor(def, scaleMul = 1) {
    super(def.category === 'boss' ? 'boss' : 'creature');
    this.def = def;
    this.defId = def.id;
    this.category = def.category;
    this.setSize(def.size * scaleMul);
    this.maxHealth = def.health;
    this.health = def.health;
    this.attack = def.attack;
    this.defense = def.defense;
    this.speed = def.speed;
    this.home = new Vector3();
    this.territoryRadius = 0;
    this.target = null; // Entity being chased / fled from
    this.targetFood = null;
    this.stateTime = 0;
    this.thinkTimer = Math.random() * 0.2; // stagger AI thinking across frames
    this.attackTimer = 0;
    this.chaseTime = 0;
    this.aggroTarget = null;
    this.aggroTimer = 0;
    this.wanderAngle = Math.random() * Math.PI * 2;
    this.desired = new Vector3();
    this.deathTimer = 0;
    this.killedBy = null;
    this.lungeTimer = 0;
    this.fsm = null; // attached by CreatureAI
    this.state = AIState.IDLE;
    this.lastHitBy = null;
    this.level = 1;
    this.levelMul = 1;
    this.xpReward = def.xp;
  }

  /** Scale stats & reward for `level`, relative to the level the data is tuned for (`nativeLevel`). */
  applyLevel(level, nativeLevel) {
    const L = BALANCE.creatureLevels;
    const lv = Math.max(1, Math.min(L.maxLevel, Math.round(level)));
    const d = lv - nativeLevel;
    const clampMul = (m) => Math.max(L.minMul, Math.min(L.maxMul, m));
    const m = clampMul(1 + L.statPerLevel * d);
    this.level = lv;
    this.levelMul = m;
    this.maxHealth = Math.max(1, Math.round(this.def.health * m));
    this.health = this.maxHealth;
    this.attack = this.def.attack * m;
    this.defense = this.def.defense * clampMul(1 + L.defensePerLevel * d);
    this.xpReward = Math.max(1, Math.round(this.def.xp * clampMul(1 + L.xpPerLevel * d)));
    return this;
  }
}
