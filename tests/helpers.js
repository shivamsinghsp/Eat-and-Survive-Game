import { EventBus } from '../src/core/EventBus.js';
import { GameSession } from '../src/core/GameSession.js';
import { createDefaultSave } from '../src/save/schema.js';
import { Creature } from '../src/entities/Creature.js';
import { getCreature } from '../src/data/creatures.js';

export function makeSession(opts = {}) {
  const bus = new EventBus();
  const meta = createDefaultSave();
  const session = new GameSession({ bus, worldId: opts.worldId || 'forest', meta, populate: opts.populate ?? false, seed: 7, carry: opts.carry || null });
  return { bus, meta, session };
}

export function addCreature(session, id, x = 0, z = 0) {
  const c = new Creature(getCreature(id));
  c.position.set(x, 0, z);
  c.home.copy(c.position);
  session.creatureManager.add(c);
  session._rebuildGrid();
  return c;
}

export function record(bus, type) {
  const list = [];
  bus.on(type, (e) => list.push(e));
  return list;
}

export class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}
