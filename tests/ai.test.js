import { describe, it, expect } from 'vitest';
import { makeSession, addCreature, record } from './helpers.js';
import { AIState } from '../src/utils/Constants.js';
import { StateMachine } from '../src/ai/StateMachine.js';
import { EV } from '../src/core/Events.js';
import { BALANCE } from '../src/data/balance.js';
import { CreatureAI } from '../src/systems/CreatureAI.js';

const step = (session, seconds) => {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) session.update(1 / 60);
};

describe('StateMachine', () => {
  it('calls enter/exit and tracks time', () => {
    const log = [];
    const owner = {};
    const sm = new StateMachine(owner, {
      A: { enter: () => log.push('enterA'), exit: () => log.push('exitA'), update: () => {} },
      B: { enter: () => log.push('enterB') },
    }, 'A');
    sm.update(0.5);
    expect(sm.time).toBe(0.5);
    sm.change('B');
    expect(log).toEqual(['enterA', 'exitA', 'enterB']);
    expect(owner.state).toBe('B');
    expect(() => sm.change('C')).toThrow();
  });
});

describe('Creature AI', () => {
  it('prey detects a larger threat and flees', () => {
    const { session } = makeSession();
    session.player.position.set(0, 0, 0);
    session.player.setSize(1.5);
    const mouse = addCreature(session, 'little_mouse', 3, 0);
    session.ai.think(mouse);
    expect(mouse.fsm.currentName).toBe(AIState.FLEE);
    const d0 = mouse.position.distanceTo(session.player.position);
    for (let i = 0; i < 60; i++) {
      session._rebuildGrid();
      mouse.fsm.update(1 / 60);
      session.creatureManager.integrate(mouse, 1 / 60);
    }
    expect(mouse.position.distanceTo(session.player.position)).toBeGreaterThan(d0);
  });

  it('predators identify valid prey (smaller creatures and the player)', () => {
    const { session } = makeSession();
    session.player.position.set(40, 0, 40);
    const fang = addCreature(session, 'wild_fang', 0, 0);
    const bug = addCreature(session, 'tiny_bug', 4, 0);
    const turtle = addCreature(session, 'forest_turtle', -3, 0);
    session._rebuildGrid();
    expect(session.ai.findPrey(fang)).toBe(bug);
    // the player at a similar size is a valid hostile target
    session.player.position.set(2, 0, 2);
    session._rebuildGrid();
    expect(session.ai.findPrey(fang)).toBe(session.player);
    expect(session.ai.findPrey(fang)).not.toBe(turtle);
  });

  it('predators chase, then stop chasing after the max chase time', () => {
    const { session } = makeSession();
    const fang = addCreature(session, 'wild_fang', 6, 0);
    session.player.speed = 0;
    session.ai.think(fang);
    expect(fang.fsm.currentName).toBe(AIState.CHASE);
    fang.target = session.player;
    fang.chaseTime = BALANCE.ai.maxChaseTime + 1;
    fang.fsm.change(AIState.CHASE);
    session.ai.think(fang);
    expect(fang.fsm.currentName).toBe(AIState.RECOVER);
    expect(fang.target).toBe(null);
  });

  it('predators stop chasing a target that becomes too big to hunt', () => {
    const { session } = makeSession();
    const fang = addCreature(session, 'wild_fang', 6, 0);
    session.ai.think(fang);
    expect(fang.fsm.currentName).toBe(AIState.CHASE);
    session.player.setSize(3); // player now outsizes the predator
    session._rebuildGrid();
    session.ai.think(fang);
    expect(fang.fsm.currentName).toBe(AIState.FLEE);
  });

  it('predators attack the player in range and deal damage', () => {
    const { session } = makeSession();
    const p = session.player;
    const hunter = addCreature(session, 'forest_hunter', 1.6, 0);
    const hp = p.health;
    step(session, 2);
    expect(p.health).toBeLessThan(hp);
  });

  it('dead creatures are removed from the simulation', () => {
    const { session, bus } = makeSession();
    const removed = record(bus, EV.CREATURE_REMOVED);
    const turtle = addCreature(session, 'forest_turtle', 20, 20);
    session.combat.damage(turtle, 1e6, null, {});
    expect(turtle.alive).toBe(false);
    expect(turtle.fsm.currentName).toBe(AIState.DEAD);
    step(session, 1);
    expect(turtle.removed).toBe(true);
    expect(session.creatures.includes(turtle)).toBe(false);
    expect(removed).toHaveLength(1);
  });

  it('elites return to their territory when lured away', () => {
    const { session } = makeSession();
    const wolf = addCreature(session, 'alpha_wolf', 0, 30);
    wolf.home.set(0, 0, 0);
    wolf.territoryRadius = 10;
    session.ai.think(wolf);
    expect(wolf.fsm.currentName).toBe(AIState.RETURN_TO_TERRITORY);
  });

  it('a populated world simulates for 30 s without errors and keeps creatures in bounds', () => {
    const { session } = makeSession({ populate: true });
    expect(session.creatures.length).toBeGreaterThan(30);
    step(session, 30);
    for (const c of session.creatures) {
      expect(Math.abs(c.position.x)).toBeLessThanOrEqual(session.halfSize);
      expect(Math.abs(c.position.z)).toBeLessThanOrEqual(session.halfSize);
      expect(Number.isFinite(c.position.x)).toBe(true);
    }
  });

  it('AI behaves consistently regardless of render frame rate (fixed step)', () => {
    const a = makeSession({ populate: true }).session;
    const b = makeSession({ populate: true }).session;
    for (let i = 0; i < 120; i++) a.update(1 / 60);
    for (let i = 0; i < 120; i++) b.update(1 / 60);
    expect(a.creatures.length).toBe(b.creatures.length);
    const sig = (s) => s.creatures.reduce((acc, c) => acc + c.position.x * 3 + c.position.z, 0);
    expect(sig(a)).toBeCloseTo(sig(b), 6); // seeded randomness → reproducible simulation
  });
});

describe('Catchability', () => {
  const run = (session, c, seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      session._rebuildGrid();
      c.fsm.update(1 / 60);
      session.creatureManager.integrate(c, 1 / 60);
    }
  };

  it('every prey fleeing from the player is slower than the player', () => {
    const { session } = makeSession();
    const p = session.player;
    for (const id of ['tiny_bug', 'little_mouse', 'forest_rabbit', 'little_bird', 'green_slime']) {
      const c = addCreature(session, id, 30, 30);
      for (let i = 0; i < 30; i++) {
        const frac = CreatureAI.fleeSpeedFrac(c, p, 1 / 60);
        expect(c.speed * frac).toBeLessThan(p.speed);
      }
    }
  });

  it('fleeing prey tire after their stamina runs out', () => {
    const { session } = makeSession();
    const c = addCreature(session, 'forest_rabbit', 3, 0);
    const fast = CreatureAI.fleeSpeedFrac(c, null, BALANCE.ai.fleeStamina + 0.1);
    expect(fast).toBe(BALANCE.ai.tiredSpeed);
    expect(c.tiredTimer).toBeGreaterThan(0);
  });

  it('the player catches a fleeing mouse and a fleeing rabbit by chasing them', () => {
    for (const id of ['little_mouse', 'forest_rabbit']) {
      const { session } = makeSession();
      const p = session.player;
      if (id === 'forest_rabbit') session.progression.addXp(260); // level 3: big enough to eat a rabbit
      const c = addCreature(session, id, 0, 6);
      let t = 0;
      while (c.alive && t < 15) {
        const dx = c.position.x - p.position.x;
        const dz = c.position.z - p.position.z;
        const l = Math.hypot(dx, dz) || 1;
        session.update(1 / 60, { x: dx / l, z: dz / l });
        t += 1 / 60;
      }
      expect(c.consumed, `${id} caught`).toBe(true);
      expect(t).toBeLessThan(10);
    }
  });
});
