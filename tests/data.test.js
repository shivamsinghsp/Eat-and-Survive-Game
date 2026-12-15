import { describe, it, expect } from 'vitest';
import { CREATURES } from '../src/data/creatures.js';
import { WORLDS, WORLD_ORDER } from '../src/data/worlds.js';
import { FORMS } from '../src/data/evolutions.js';
import { MISSIONS } from '../src/data/missions.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { STRINGS } from '../src/data/strings.js';
import { AssetManager } from '../src/core/AssetManager.js';
import { generateLayout } from '../src/systems/WorldManager.js';

const REQUIRED = ['id', 'name', 'description', 'modelPath', 'animations', 'size', 'health', 'attack', 'defense', 'speed', 'xp', 'aiType', 'detectionRange', 'evolutionPath', 'abilities', 'worlds'];

describe('Data integrity', () => {
  it('every creature has all required definition fields', () => {
    for (const c of Object.values(CREATURES)) for (const k of REQUIRED) expect(c[k], `${c.id}.${k}`).not.toBeUndefined();
  });
  it('every model reference resolves (no broken assets)', () => {
    expect(AssetManager.validateDefinitions([...Object.values(CREATURES), ...Object.values(FORMS)])).toEqual([]);
  });
  it('spawn tables only reference creatures available in that world', () => {
    for (const w of Object.values(WORLDS)) {
      for (const e of [...w.spawnTable, ...w.elites, w.boss]) {
        expect(CREATURES[e.id], `${w.id}:${e.id}`).toBeTruthy();
        expect(CREATURES[e.id].worlds).toContain(w.id);
      }
      expect(CREATURES[w.boss.id].category).toBe('boss');
    }
  });
  it('worlds form an unlock chain via their bosses', () => {
    for (let i = 1; i < WORLD_ORDER.length; i++) expect(WORLDS[WORLD_ORDER[i]].unlockedBy).toBe(WORLDS[WORLD_ORDER[i - 1]].boss.id);
  });
  it('the forest always contains prey a fresh Sprout can eat', () => {
    const edible = WORLDS.forest.spawnTable.filter((e) => 1.0 >= CREATURES[e.id].size * 1.2);
    expect(edible.length).toBeGreaterThanOrEqual(3);
  });
  it('world layouts are deterministic, inside bounds and keep the spawn clear', () => {
    for (const w of Object.values(WORLDS)) {
      const a = generateLayout(w);
      const b = generateLayout(w);
      expect(a.colliders).toEqual(b.colliders);
      for (const c of a.colliders) {
        expect(Math.abs(c.x)).toBeLessThan(w.halfSize);
        expect(Math.hypot(c.x, c.z)).toBeGreaterThan(6);
      }
      expect(a.hazards.length).toBeGreaterThan(0);
    }
  });
  it('missions & achievements have unique ids', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    expect(new Set(ACHIEVEMENTS.map((m) => m.id)).size).toBe(ACHIEVEMENTS.length);
  });
  it('every translation has the same keys as English', () => {
    const en = Object.keys(STRINGS.en).sort();
    for (const [lang, table] of Object.entries(STRINGS)) expect(Object.keys(table).sort(), lang).toEqual(en);
  });
});
