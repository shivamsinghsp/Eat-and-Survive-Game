import { Creature } from './Creature.js';

/** Boss creature: a Creature with health-bar UI, telegraphed attack patterns and phases. */
export class Boss extends Creature {
  constructor(def) {
    super(def);
    this.awake = false;
    this.pattern = null; // current attack pattern id
    this.patternTimer = 0;
    this.patternIndex = 0;
    this.telegraph = null; // { kind, x, z, radius, dirX, dirZ, length, time, total }
    this.enraged = false;
    this.patternCooldown = 2.5;
    this.chargeDir = { x: 0, z: 0 };
    this.projectiles = [];
  }
}
