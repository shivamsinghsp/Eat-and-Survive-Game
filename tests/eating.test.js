import { describe, it, expect } from 'vitest';
import { makeSession, addCreature, record } from './helpers.js';
import { EV } from '../src/core/Events.js';
import { EatingSystem } from '../src/systems/EatingSystem.js';

describe('EatingSystem', () => {
  it('size rule uses the configurable 1.2 ratio', () => {
    expect(EatingSystem.sizeAllows(1.2, 1.0)).toBe(true);
    expect(EatingSystem.sizeAllows(1.19, 1.0)).toBe(false);
  });

  it('a smaller creature in range can be consumed and awards XP', () => {
    const { session, bus } = makeSession();
    const p = session.player;
    const bug = addCreature(session, 'tiny_bug', 0.5, 0);
    const eaten = record(bus, EV.CREATURE_EATEN);
    const xp = session.eating.tryEat(p, bug);
    const expected = Math.round(bug.def.xp * session.worldDef.xpMultiplier);
    expect(xp).toBe(expected);
    expect(p.xp).toBe(expected);
    expect(bug.alive).toBe(false);
    expect(bug.consumed).toBe(true);
    expect(eaten).toHaveLength(1);
    expect(session.runStats.eaten).toBe(1);
  });

  it('a larger creature cannot be consumed', () => {
    const { session } = makeSession();
    const fang = addCreature(session, 'wild_fang', 0.5, 0);
    expect(session.eating.canEat(session.player, fang)).toEqual({ ok: false, reason: 'too_big' });
    expect(session.eating.tryEat(session.player, fang)).toBe(0);
    expect(fang.alive).toBe(true);
  });

  it('an out-of-range creature cannot be consumed', () => {
    const { session } = makeSession();
    const bug = addCreature(session, 'tiny_bug', 10, 0);
    expect(session.eating.canEat(session.player, bug).reason).toBe('out_of_range');
    expect(session.eating.tryEat(session.player, bug)).toBe(0);
  });

  it('duplicate eating is prevented – XP is awarded once', () => {
    const { session, bus } = makeSession();
    const bug = addCreature(session, 'tiny_bug', 0.3, 0);
    const xpEvents = record(bus, EV.XP_GAINED);
    session.eating.tryEat(session.player, bug);
    session.eating.tryEat(session.player, bug);
    session.eating.consumeKill(session.player, bug);
    expect(xpEvents).toHaveLength(1);
    expect(session.player.xp).toBe(Math.round(bug.def.xp * session.worldDef.xpMultiplier));
  });

  it('bosses can never be eaten', () => {
    const { session } = makeSession();
    const boss = addCreature(session, 'forest_guardian', 1, 0);
    session.player.setSize(100);
    expect(session.eating.canEat(session.player, boss).reason).toBe('boss');
  });

  it('the update loop eats eligible creatures automatically', () => {
    const { session } = makeSession();
    const bug = addCreature(session, 'tiny_bug', 0.6, 0);
    bug.speed = 0;
    session.update(1 / 60);
    expect(bug.consumed).toBe(true);
    expect(session.player.xp).toBeGreaterThan(0);
  });

  it('creatures killed in combat award XP exactly once', () => {
    const { session } = makeSession();
    const fang = addCreature(session, 'wild_fang', 1.4, 0);
    session.combat.damage(fang, 99999, session.player, {});
    expect(fang.alive).toBe(false);
    expect(fang.rewarded).toBe(true);
    const xp = session.player.xp;
    expect(xp).toBe(Math.round(fang.def.xp * session.worldDef.xpMultiplier));
    session.combat.damage(fang, 99999, session.player, {});
    expect(session.player.xp).toBe(xp);
  });

  it('AI predators can eat AI prey without giving the player XP', () => {
    const { session } = makeSession();
    const fang = addCreature(session, 'wild_fang', 0, 20);
    const bug = addCreature(session, 'tiny_bug', 0.5, 20);
    expect(session.eating.creatureEats(fang, bug)).toBe(true);
    expect(bug.alive).toBe(false);
    expect(session.player.xp).toBe(0);
  });
});
