import { describe, it, expect } from 'vitest';
import { makeSession, record } from './helpers.js';
import { EV } from '../src/core/Events.js';
import { xpForLevel } from '../src/data/balance.js';
import { FORMS, EVOLUTION_TREE } from '../src/data/evolutions.js';
import { getAbility } from '../src/data/abilities.js';

const toLevel = (session, lv) => session.progression.addXp(xpForLevel(lv) - session.player.xp);

describe('EvolutionSystem', () => {
  it('no evolution before level 5', () => {
    const { session } = makeSession();
    toLevel(session, 4);
    expect(session.evolution.getChoices()).toEqual([]);
    expect(session.evolution.evolve('emberclaw').ok).toBe(false);
  });

  it('level 5 unlocks the three first-stage choices', () => {
    const { session, bus } = makeSession();
    const avail = record(bus, EV.EVOLUTION_AVAILABLE);
    toLevel(session, 5);
    expect(session.evolution.getChoices().map((f) => f.id)).toEqual(['emberclaw', 'thornback', 'shadowfang']);
    expect(avail).toHaveLength(1);
  });

  it('an invalid evolution is rejected', () => {
    const { session } = makeSession();
    toLevel(session, 5);
    expect(session.evolution.evolve('inferno_rex')).toEqual({ ok: false, reason: 'invalid_choice' });
    expect(session.evolution.evolve('nonsense')).toEqual({ ok: false, reason: 'invalid_choice' });
    expect(session.player.formId).toBe('sprout');
  });

  it('the selected evolution updates the actual player entity', () => {
    const { session, bus } = makeSession();
    const applied = record(bus, EV.EVOLUTION_APPLIED);
    toLevel(session, 5);
    const p = session.player;
    const before = { hp: p.maxHealth, atk: p.attack, size: p.size };
    expect(session.evolution.evolve('emberclaw').ok).toBe(true);
    expect(p.formId).toBe('emberclaw');
    expect(p.form.activeAbility).toBe('fire_burst');
    expect(p.maxHealth).toBeGreaterThan(before.hp);
    expect(p.attack).toBeGreaterThan(before.atk);
    expect(p.size).toBeGreaterThan(before.size);
    expect(p.radius).toBeCloseTo(p.size * 0.5, 6);
    expect(p.health).toBe(p.maxHealth);
    expect(applied).toHaveLength(1);
    expect(session.abilities.canUse(p, 'fire_burst').ok).toBe(true);
  });

  it('level 12 unlocks advanced evolutions for every branch', () => {
    for (const [stage1, advanced] of [
      ['emberclaw', ['inferno_rex', 'magma_drake']],
      ['thornback', ['forest_titan', 'venom_beast']],
      ['shadowfang', ['phantom_stalker', 'night_reaper']],
    ]) {
      const { session } = makeSession();
      toLevel(session, 5);
      session.evolution.evolve(stage1);
      expect(session.evolution.getChoices()).toEqual([]);
      toLevel(session, 12);
      expect(session.evolution.getChoices().map((f) => f.id)).toEqual(advanced);
      for (const id of advanced) expect(getAbility(FORMS[id].activeAbility)).toBeTruthy();
    }
  });

  it('every branch can reach its apex form at level 20 and keeps its stage-2 passive', () => {
    for (const [s1, s2, apex] of [
      ['emberclaw', 'magma_drake', 'solar_tyrant'],
      ['thornback', 'venom_beast', 'gaia_colossus'],
      ['shadowfang', 'night_reaper', 'void_sovereign'],
    ]) {
      const { session } = makeSession();
      toLevel(session, 20);
      expect(session.evolution.evolve(s1).ok).toBe(true);
      expect(session.evolution.evolve(s2).ok).toBe(true);
      expect(session.evolution.evolve(apex).ok).toBe(true);
      const p = session.player;
      expect(p.stage).toBe(3);
      expect(p.passives.map((x) => x.id)).toContain(FORMS[s2].passive.id);
      expect(p.evolutionHistory.map((h) => h.to)).toEqual([s1, s2, apex]);
    }
  });

  it('evolution history replays onto a fresh player (persistence)', () => {
    const { session } = makeSession();
    toLevel(session, 12);
    session.evolution.evolve('shadowfang');
    session.evolution.evolve('phantom_stalker');
    const snap = session.snapshot();
    const { session: s2 } = makeSession({ carry: { level: snap.level, xp: snap.xp, evolutionHistory: snap.evolutionHistory } });
    expect(s2.player.formId).toBe('phantom_stalker');
    expect(s2.player.level).toBe(12);
    expect(s2.player.evolutionHistory).toHaveLength(2);
  });

  it('every evolution-tree choice references a defined form with a defined ability', () => {
    for (const [from, node] of Object.entries(EVOLUTION_TREE)) {
      expect(FORMS[from]).toBeTruthy();
      for (const c of node.choices) {
        expect(FORMS[c]).toBeTruthy();
        expect(FORMS[c].requiredLevel).toBe(node.level);
        expect(getAbility(FORMS[c].activeAbility)).toBeTruthy();
      }
    }
  });
});
