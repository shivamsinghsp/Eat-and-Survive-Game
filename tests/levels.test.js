import { describe, it, expect } from 'vitest';
import { makeSession } from './helpers.js';
import { xpForLevel, BALANCE } from '../src/data/balance.js';
import { getCreature } from '../src/data/creatures.js';
import { Creature } from '../src/entities/Creature.js';

describe('Creature levels follow the player', () => {
  it('a level-10 player meets creatures between level 7 and 15', () => {
    const { session } = makeSession();
    session.progression.addXp(xpForLevel(10) - session.player.xp);
    session.missions.dispose();
    const p = session.player.level;
    for (let i = 0; i < 300; i++) {
      const lv = session.spawner.levelFor(getCreature('wild_fang'));
      expect(lv).toBeGreaterThanOrEqual(p - BALANCE.creatureLevels.below);
      expect(lv).toBeLessThanOrEqual(p + BALANCE.creatureLevels.above);
    }
    expect(p).toBe(10);
  });

  it('stats and XP scale with level relative to the native level', () => {
    const def = getCreature('wild_fang');
    const low = new Creature(def).applyLevel(3, 3);
    const high = new Creature(def).applyLevel(13, 3);
    expect(low.maxHealth).toBe(def.health);
    expect(high.maxHealth).toBeGreaterThan(low.maxHealth * 1.8);
    expect(high.attack).toBeGreaterThan(low.attack * 1.8);
    expect(high.defense).toBeGreaterThan(low.defense);
    expect(high.xpReward).toBeGreaterThan(low.xpReward);
    const weak = new Creature(def).applyLevel(1, 18);
    expect(weak.maxHealth).toBe(Math.round(def.health * BALANCE.creatureLevels.minMul));
  });

  it('a populated world spawns creatures around the player level, elites above it', () => {
    const { session } = makeSession({ populate: true, worldId: 'forest' });
    for (const c of session.creatures) {
      if (c.category === 'elite') expect(c.level).toBeGreaterThanOrEqual(session.player.level + 2);
      else expect(c.level).toBeLessThanOrEqual(session.player.level + BALANCE.creatureLevels.above);
    }
  });

  it('travelling to a new world spawns creatures at the arriving player level', () => {
    const carry = { level: 14, xp: xpForLevel(14), evolutionHistory: [{ from: 'sprout', to: 'emberclaw', level: 5 }, { from: 'emberclaw', to: 'inferno_rex', level: 12 }] };
    const { session } = makeSession({ populate: true, worldId: 'desert', carry });
    const regular = session.creatures.filter((c) => c.category !== 'elite');
    const avg = regular.reduce((a, c) => a + c.level, 0) / regular.length;
    expect(avg).toBeGreaterThan(12);
    expect(Math.min(...regular.map((c) => c.level))).toBeGreaterThanOrEqual(11);
  });

  it('eating awards the levelled XP reward', () => {
    const { session } = makeSession();
    const c = new Creature(getCreature('tiny_bug')).applyLevel(8, 3);
    c.position.set(0.5, 0, 0);
    session.creatureManager.add(c);
    session._rebuildGrid();
    const xp = session.eating.tryEat(session.player, c);
    expect(xp).toBe(Math.round(c.xpReward * session.worldDef.xpMultiplier));
    expect(xp).toBeGreaterThan(Math.round(c.def.xp * session.worldDef.xpMultiplier));
  });

  it('bosses are levelled to at least player + 2', () => {
    const { session } = makeSession();
    session.progression.addXp(xpForLevel(12) - session.player.xp);
    session.bossController.awaken();
    expect(session.boss.level).toBeGreaterThanOrEqual(14);
    expect(session.boss.maxHealth).toBeGreaterThan(session.boss.def.health);
  });
});

describe('Existing creatures keep up with the player', () => {
  it('creatures more than 3 levels behind are promoted when the player levels up', () => {
    const { session } = makeSession({ populate: true });
    session.missions.dispose();
    session.progression.addXp(xpForLevel(10) - session.player.xp);
    const p = session.player.level;
    for (const c of session.creatures) {
      if (c.kind === 'boss' || !c.alive) continue;
      expect(c.level).toBeGreaterThanOrEqual(p - BALANCE.creatureLevels.below);
    }
  });
});
