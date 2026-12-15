import { describe, it, expect } from 'vitest';
import { SaveManager } from '../src/save/SaveManager.js';
import { LocalSave } from '../src/save/LocalSave.js';
import { createDefaultSave, sanitizeSave, migrate, validateRun } from '../src/save/schema.js';
import { SAVE_KEY, SAVE_VERSION } from '../src/utils/Constants.js';
import { MemoryStorage } from './helpers.js';

const mk = (storage = new MemoryStorage()) => ({ storage, sm: new SaveManager({ local: new LocalSave(storage) }) });

describe('SaveManager', () => {
  it('creates a default save when none exists', () => {
    const { sm } = mk();
    expect(sm.load()).toBe('new');
    expect(sm.data.version).toBe(SAVE_VERSION);
    expect(sm.data.progression.unlockedWorlds).toEqual(['forest']);
    expect(sm.data.run).toBe(null);
  });

  it('valid data round-trips and progression is preserved', () => {
    const { sm, storage } = mk();
    sm.load();
    sm.data.progression.unlockedWorlds.push('desert');
    sm.data.profile.highScore = 1234;
    sm.data.run = { worldId: 'desert', level: 6, xp: 1100, formId: 'thornback', evolutionHistory: [{ from: 'sprout', to: 'thornback', level: 5, time: 60 }], time: 300 };
    sm.data.achievements.first_bite = 1;
    sm.data.settings.musicVolume = 0.25;
    sm.saveNow();
    const sm2 = new SaveManager({ local: new LocalSave(storage) });
    expect(sm2.load()).toBe('loaded');
    expect(sm2.data.progression.unlockedWorlds).toEqual(['forest', 'desert']);
    expect(sm2.data.profile.highScore).toBe(1234);
    expect(sm2.data.run.formId).toBe('thornback');
    expect(sm2.data.run.evolutionHistory).toHaveLength(1);
    expect(sm2.data.achievements.first_bite).toBe(1);
    expect(sm2.data.settings.musicVolume).toBe(0.25);
  });

  it('corrupted JSON is rejected safely, backed up and replaced by defaults', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{not json!!');
    const { sm } = mk(storage);
    expect(sm.load()).toBe('corrupted');
    expect(sm.data.profile.highScore).toBe(0);
    expect(storage.getItem(`${SAVE_KEY}-corrupt-backup`)).toBe('{not json!!');
    expect(JSON.parse(storage.getItem(SAVE_KEY)).version).toBe(SAVE_VERSION);
  });

  it('invalid / tampered values are sanitised', () => {
    const bad = {
      version: 2,
      profile: { highScore: -50, bestLevel: 999, bossesDefeated: ['tiny_bug', 'forest_guardian', 'fake'] },
      progression: { unlockedWorlds: ['dragon', 'mars'], unlockedForms: ['god_mode'], discovered: [1, 'tiny_bug'] },
      run: { worldId: 'forest', level: 20, xp: 5, formId: 'sprout', evolutionHistory: [] },
      settings: { musicVolume: 7, quality: 'ultra', language: 'xx', sensitivity: -3 },
      achievements: { fake: 1, apex: 'x' },
      missions: { f1: { progress: 9999, completed: 'yes' } },
    };
    const d = sanitizeSave(bad);
    expect(d.profile.highScore).toBe(0);
    expect(d.profile.bestLevel).toBe(20);
    expect(d.profile.bossesDefeated).toEqual(['forest_guardian']);
    expect(d.progression.unlockedWorlds).toEqual(['forest', 'dragon']);
    expect(d.progression.unlockedForms).toEqual(['sprout']);
    expect(d.progression.discovered).toEqual(['tiny_bug']);
    expect(d.run).toBe(null); // xp 5 is impossible at level 20
    expect(d.settings.musicVolume).toBe(1);
    expect(d.settings.quality).toBe('auto');
    expect(d.settings.language).toBe('en');
    expect(d.settings.sensitivity).toBe(0.5);
    expect(d.achievements).toEqual({ apex: expect.any(Number) });
    expect(d.missions.f1).toEqual({ progress: 5, completed: false });
  });

  it('rejects runs whose evolution chain is impossible for the level', () => {
    const run = { worldId: 'forest', level: 6, xp: 1100, evolutionHistory: [{ from: 'sprout', to: 'emberclaw' }, { from: 'emberclaw', to: 'inferno_rex' }] };
    const v = validateRun(run, ['forest']);
    expect(v.evolutionHistory).toHaveLength(1);
    expect(v.formId).toBe('emberclaw');
    expect(validateRun({ ...run, formId: 'inferno_rex' }, ['forest'])).toBe(null);
    expect(validateRun({ ...run, worldId: 'desert' }, ['forest'])).toBe(null);
  });

  it('migrates a v1 save to the current version', () => {
    const v1 = { version: 1, level: 6, xp: 1100, form: 'emberclaw', worlds: ['forest'], highScore: 900, music: 40, sfx: 70, evolutions: ['emberclaw'] };
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify(v1));
    const { sm } = mk(storage);
    expect(sm.load()).toBe('migrated');
    expect(sm.data.version).toBe(SAVE_VERSION);
    expect(sm.data.profile.highScore).toBe(900);
    expect(sm.data.settings.musicVolume).toBeCloseTo(0.4);
    expect(sm.data.run.formId).toBe('emberclaw');
    expect(sm.data.progression.unlockedForms).toContain('emberclaw');
    expect(migrate({ version: 0.5 })).toBe(null);
  });

  it('works without localStorage (memory fallback)', () => {
    const broken = { setItem() { throw new Error('denied'); }, getItem() { throw new Error('denied'); }, removeItem() {} };
    const local = new LocalSave(broken);
    expect(local.persistent).toBe(false);
    const sm = new SaveManager({ local });
    expect(sm.load()).toBe('new');
    sm.data.profile.highScore = 5;
    expect(sm.saveNow()).toBe(true);
  });

  it('reset clears progress but keeps settings', () => {
    const { sm } = mk();
    sm.load();
    sm.data.profile.highScore = 99;
    sm.data.settings.sfxVolume = 0.1;
    sm.reset();
    expect(sm.data.profile.highScore).toBe(0);
    expect(sm.data.settings.sfxVolume).toBe(0.1);
  });

  it('default save passes its own sanitiser unchanged', () => {
    const d = createDefaultSave();
    const s = sanitizeSave(JSON.parse(JSON.stringify(d)));
    expect({ ...s, createdAt: 0, updatedAt: 0 }).toEqual({ ...d, createdAt: 0, updatedAt: 0 });
  });
});
