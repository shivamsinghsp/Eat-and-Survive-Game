import { Vector3 } from 'three';

/** Static edible food (berries, fruit). Regrows after a delay. */
export class Food {
  constructor(id, def, x, z) {
    this.id = id;
    this.def = def;
    this.position = new Vector3(x, 0, z);
    this.radius = 0.35;
    this.available = true;
    this.regrowTimer = 0;
    this.view = null;
  }
}
