import { describe, it, expect } from 'vitest';
import { PhysicsWorld } from '../src/engine/PhysicsWorld.js';
import { EventBus } from '../src/core/EventBus.js';
import { GameSession } from '../src/core/GameSession.js';
import { createDefaultSave } from '../src/save/schema.js';

describe('Rapier physics (real engine)', () => {
  it('initialises, blocks the player at obstacles and lets giants trample small props', async () => {
    const physics = new PhysicsWorld();
    expect(await physics.init()).toBe(true);
    const session = new GameSession({ bus: new EventBus(), worldId: 'forest', meta: createDefaultSave(), physics, populate: false, seed: 1 });
    expect(session.physics).toBe(physics);
    const p = session.player;
    // small player is blocked by a small rock
    const small = { x: 0, z: 4, r: 0.8 };
    physics.build([small, { x: 0, z: 16, r: 2.6 }], 70, { x: 0, z: 0 }, p.radius);
    session.obstacles = new (session.obstacles.constructor)(70);
    session.obstacles.add(small.x, small.z, small.r);
    session.obstacles.add(0, 16, 2.6);
    for (let i = 0; i < 120; i++) session.update(1 / 60, { x: 0, z: 1 });
    expect(p.position.z).toBeLessThan(4 - 0.8);
    // a giant tramples the small rock but is still stopped by the big one
    p.setSize(4.6);
    physics.setPlayerRadius(p.radius);
    for (let i = 0; i < 240; i++) session.update(1 / 60, { x: 0, z: 1 });
    expect(p.position.z).toBeGreaterThan(6);
    expect(p.position.z).toBeLessThan(16 - 2.6);
    physics.dispose();
  });
});
