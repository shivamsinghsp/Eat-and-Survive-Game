import { Vector3 } from 'three';
import { BALANCE } from '../data/balance.js';

let nextId = 1;

/**
 * Base simulation entity. Holds only gameplay state; the 3D view is attached separately
 * (entity.view) by the presentation layer so the simulation can run headless in tests.
 */
export class Entity {
  constructor(kind) {
    this.id = nextId++;
    this.kind = kind; // 'player' | 'creature' | 'boss'
    this.position = new Vector3();
    this.velocity = new Vector3();
    this.heading = 0;
    this.size = 1;
    this.radius = BALANCE.growth.radiusPerSize;
    this.maxHealth = 1;
    this.health = 1;
    this.attack = 0;
    this.defense = 0;
    this.speed = 1;
    this.alive = true;
    this.consumed = false; // eaten -> never awards XP twice
    this.rewarded = false; // XP already awarded for this entity
    this.removed = false;
    this.status = []; // active status effects
    this.stunTimer = 0;
    this.slowFactor = 1;
    this.invulnTimer = 0;
    this.hitFlash = 0;
    this.anim = { action: 'idle', time: 0, speed01: 0 };
    this.view = null;
  }
  setSize(size) {
    this.size = size;
    this.radius = size * BALANCE.growth.radiusPerSize;
  }
  get healthFraction() {
    return this.maxHealth > 0 ? this.health / this.maxHealth : 0;
  }
  playAction(action) {
    this.anim.action = action;
    this.anim.time = 0;
  }
  isStunned() {
    return this.stunTimer > 0;
  }
}

export function resetEntityIds() {
  nextId = 1;
}
