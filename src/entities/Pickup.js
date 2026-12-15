import { Vector3 } from 'three';

/** Temporary collectible dropped by elites/bosses: 'heal' or 'xp' orbs. */
export class Pickup {
  constructor(id, type, x, z, amount, lifetime) {
    this.id = id;
    this.type = type;
    this.amount = amount;
    this.position = new Vector3(x, 0.6, z);
    this.radius = 0.6;
    this.life = lifetime;
    this.collected = false;
    this.view = null;
  }
}
