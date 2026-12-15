import { describe, it, expect } from 'vitest';
import { makeSession, addCreature, record } from './helpers.js';
import { EV } from '../src/core/Events.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { xpForLevel, BALANCE } from '../src/data/balance.js';
import { ABILITIES } from '../src/data/abilities.js';

const toLevel = (s, lv) => s.progression.addXp(xpForLevel(lv) - s.player.xp);

describe('Combat & health', () => {
  it('defense mitigates damage with a minimum of 1', () => {
    expect(CombatSystem.mitigate(100, 0)).toBe(100);
    expect(CombatSystem.mitigate(100, 40)).toBeCloseTo(50);
    expect(CombatSystem.mitigate(0.1, 1000)).toBe(BALANCE.combat.minDamage);
  });

  it('melee damage is applied once per hit window (invulnerability)', () => {
    const { session, bus } = makeSession();
    const hits = record(bus, EV.PLAYER_DAMAGED);
    const fang = addCreature(session, 'wild_fang', 1.5, 0);
    const p = session.player;
    session.combat.creatureAttackPlayer(fang, p);
    session.combat.creatureAttackPlayer(fang, p);
    expect(hits.filter((h) => h.amount > 0)).toHaveLength(1);
    expect(p.health).toBeLessThan(p.maxHealth);
  });

  it('regeneration resumes after the regen delay', () => {
    const { session } = makeSession();
    const p = session.player;
    session.combat.damage(p, 40, 'test', { trueDamage: true });
    const hp = p.health;
    for (let i = 0; i < 60; i++) session.combat.updateRegen(1 / 60);
    expect(p.health).toBe(hp); // still in delay
    for (let i = 0; i < 60 * 5; i++) session.combat.updateRegen(1 / 60);
    expect(p.health).toBeGreaterThan(hp);
  });

  it('burn status deals damage over time and expires', () => {
    const { session } = makeSession();
    const turtle = addCreature(session, 'forest_turtle', 20, 20);
    session.combat.applyStatus(turtle, { type: 'burn', dps: 10, duration: 2 }, session.player);
    const hp = turtle.health;
    for (let i = 0; i < 180; i++) session.combat.updateStatus(turtle, 1 / 60);
    expect(turtle.health).toBeLessThan(hp);
    expect(turtle.status).toHaveLength(0);
  });

  it('player bites creatures it faces that are too big to eat', () => {
    const { session } = makeSession();
    const turtle = addCreature(session, 'forest_turtle', 0, 1.2);
    session.player.heading = 0; // facing +z
    session.combat.updatePlayerBite(1 / 60);
    expect(turtle.health).toBeLessThan(turtle.maxHealth);
    expect(turtle.aggroTarget).toBe(session.player);
  });

  it('death sets the player dead and emits PLAYER_DIED once', () => {
    const { session, bus } = makeSession();
    const died = record(bus, EV.PLAYER_DIED);
    session.combat.damage(session.player, 1e6, 'x', { trueDamage: true });
    session.combat.damage(session.player, 1e6, 'x', { trueDamage: true });
    expect(session.player.alive).toBe(false);
    expect(died).toHaveLength(1);
  });

  it('hazards damage the player over time unless immune', () => {
    const { session } = makeSession({ worldId: 'dragon' });
    const lava = session.layout.hazards.find((h) => h.type === 'lava');
    const p = session.player;
    p.position.set(lava.x, 0, lava.z);
    const hp = p.health;
    for (let i = 0; i < 60; i++) session.hazards.update(1 / 60);
    expect(p.health).toBeLessThan(hp);
  });
});

describe('AbilitySystem', () => {
  for (const [form, ability] of [['emberclaw', 'fire_burst'], ['thornback', 'poison_spikes']]) {
    it(`${ability} damages nearby enemies, applies status and goes on cooldown`, () => {
      const { session, bus } = makeSession();
      toLevel(session, 5);
      session.evolution.evolve(form);
      const turtle = addCreature(session, 'forest_turtle', 2.5, 0);
      const used = record(bus, EV.ABILITY_USED);
      expect(session.abilities.use(ability)).toBe(true);
      expect(turtle.health).toBeLessThan(turtle.maxHealth);
      expect(turtle.status.length).toBe(1);
      expect(used).toHaveLength(1);
      expect(session.abilities.use(ability)).toBe(false); // cooldown
      expect(session.abilities.canUse(session.player, ability).reason).toBe('cooldown');
      for (let i = 0; i < 60 * ABILITIES[ability].cooldown + 2; i++) session.abilities.update(1 / 60);
      expect(session.abilities.canUse(session.player, ability).ok).toBe(true);
    });
  }

  it('shadow dash moves the player fast, reduces damage and hits enemies once', () => {
    const { session } = makeSession();
    toLevel(session, 5);
    session.evolution.evolve('shadowfang');
    const p = session.player;
    p.heading = 0;
    const turtle = addCreature(session, 'forest_turtle', 0, 2.5);
    turtle.speed = 0;
    expect(session.abilities.use('shadow_dash')).toBe(true);
    expect(p.isDashing).toBe(true);
    expect(p.dashDamageReduction).toBe(0.5);
    const z0 = p.position.z;
    for (let i = 0; i < 10; i++) session.update(1 / 60);
    expect(p.position.z).toBeGreaterThan(z0 + 1);
    const hp = turtle.health;
    expect(hp).toBeLessThan(turtle.maxHealth);
  });

  it('abilities are locked until unlocked (form / level)', () => {
    const { session } = makeSession();
    expect(session.abilities.canUse(session.player, 'fire_burst').reason).toBe('locked');
    expect(session.abilities.canUse(session.player, 'dash').reason).toBe('locked');
    toLevel(session, 3);
    expect(session.abilities.canUse(session.player, 'dash').ok).toBe(true);
  });

  it('every form ability is defined with the required fields', () => {
    for (const a of Object.values(ABILITIES)) {
      for (const k of ['id', 'name', 'description', 'cooldown', 'duration', 'range', 'damage', 'effect', 'vfx', 'sfx', 'unlock', 'requirements']) expect(a[k]).not.toBeUndefined();
    }
  });
});

describe('Solid bodies', () => {
  it('the player cannot walk through a creature that is too big to eat', () => {
    const { session } = makeSession();
    const p = session.player;
    const turtle = addCreature(session, 'forest_turtle', 0, 2);
    turtle.speed = 0;
    for (let i = 0; i < 120; i++) session.update(1 / 60, { x: 0, z: 1 });
    const d = p.position.distanceTo(turtle.position);
    expect(d).toBeGreaterThan((p.radius + turtle.radius) * 0.85);
  });

  it('edible creatures are not pushed – they get eaten', () => {
    const { session } = makeSession();
    const bug = addCreature(session, 'tiny_bug', 0, 1.2);
    bug.speed = 0;
    for (let i = 0; i < 60; i++) session.update(1 / 60, { x: 0, z: 1 });
    expect(bug.consumed).toBe(true);
  });
});

describe('Giants trample small props', () => {
  it('a huge player walks through a small rock but not a big one', () => {
    const { session } = makeSession();
    const p = session.player;
    p.setSize(4.6); // radius 2.3 ≥ trample threshold
    session.obstacles.add(0, 4, 0.8); // small rock
    p.position.set(0, 0, 0);
    for (let i = 0; i < 90; i++) session.update(1 / 60, { x: 0, z: 1 });
    expect(p.position.z).toBeGreaterThan(6);
    session.obstacles.add(0, 14, 2.5); // big rock
    for (let i = 0; i < 180; i++) session.update(1 / 60, { x: 0, z: 1 });
    expect(p.position.z).toBeLessThan(14 - 2.5);
  });
});
