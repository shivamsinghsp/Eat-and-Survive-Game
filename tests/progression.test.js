import { describe, it, expect } from 'vitest';
import { makeSession, record } from './helpers.js';
import { EV } from '../src/core/Events.js';
import { BALANCE, xpForLevel } from '../src/data/balance.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';

describe('Progression', () => {
  it('XP thresholds are strictly increasing through level 20 and match the design', () => {
    const t = BALANCE.xpThresholds;
    expect(t).toHaveLength(20);
    expect(t.slice(0, 5)).toEqual([0, 100, 250, 450, 700]);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
  });

  it('XP accumulates and level-up thresholds work', () => {
    const { session, bus } = makeSession();
    session.missions.dispose(); // isolate from mission XP rewards
    const ups = record(bus, EV.LEVEL_UP);
    session.progression.addXp(60);
    expect(session.player.level).toBe(1);
    session.progression.addXp(40);
    expect(session.player.level).toBe(2);
    session.progression.addXp(700);
    expect(session.player.xp).toBe(800);
    expect(session.player.level).toBe(5);
    expect(ups.map((u) => u.level)).toEqual([2, 3, 4, 5]);
  });

  it('levelForXp is consistent with thresholds', () => {
    for (let lv = 1; lv <= 20; lv++) expect(ProgressionSystem.levelForXp(xpForLevel(lv))).toBe(lv);
  });

  it('stats scale with level and stay within valid limits', () => {
    const { session } = makeSession();
    const p = session.player;
    const hp1 = p.maxHealth;
    const atk1 = p.attack;
    session.progression.addXp(1e9);
    expect(p.level).toBe(BALANCE.maxLevel);
    expect(p.xp).toBe(xpForLevel(20));
    expect(p.maxHealth).toBeGreaterThan(hp1);
    expect(p.attack).toBeGreaterThan(atk1);
    expect(p.health).toBeLessThanOrEqual(p.maxHealth);
    expect(p.size).toBeLessThanOrEqual(BALANCE.growth.maxSize);
  });

  it('growth increases size gradually within a level and per level', () => {
    const { session, bus } = makeSession();
    const p = session.player;
    const sizes = record(bus, EV.SIZE_CHANGED);
    const s0 = p.size;
    session.progression.addXp(50); // half of level 1
    expect(p.size).toBeCloseTo(s0 * (1 + BALANCE.growth.perLevel * 0.5), 5);
    session.progression.addXp(50);
    expect(p.size).toBeCloseTo(s0 * (1 + BALANCE.growth.perLevel), 5);
    expect(sizes.length).toBe(2);
    expect(p.radius).toBeCloseTo(p.size * BALANCE.growth.radiusPerSize, 6);
  });

  it('negative or invalid XP is ignored', () => {
    const { session } = makeSession();
    session.progression.addXp(-50);
    session.progression.addXp(NaN);
    expect(session.player.xp).toBe(0);
  });
});
