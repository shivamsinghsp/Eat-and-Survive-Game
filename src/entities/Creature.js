import { Vector3 } from 'three';
import { Entity } from './Entity.js';
import { AIState } from '../utils/Constants.js';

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
  }
}
