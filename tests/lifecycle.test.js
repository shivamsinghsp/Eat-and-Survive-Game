import { describe, it, expect } from 'vitest';
import { EventBus } from '../src/core/EventBus.js';
import { GameManager } from '../src/core/GameManager.js';
import { SaveManager } from '../src/save/SaveManager.js';
import { LocalSave } from '../src/save/LocalSave.js';
import { GameState } from '../src/utils/Constants.js';
import { EV } from '../src/core/Events.js';
import { xpForLevel } from '../src/data/balance.js';
import { MemoryStorage, record } from './helpers.js';

function mkGame(storage = new MemoryStorage()) {
  const bus = new EventBus();
  const save = new SaveManager({ local: new LocalSave(storage) });
  save.load();
  const calls = [];
  const platform = { gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop') };
  const gm = new GameManager({ bus, save, platform, seed: 3 });
  return { bus, save, gm, calls, storage };
}

describe('Game lifecycle', () => {
  it('main menu starts gameplay', () => {
    const { gm, calls } = mkGame();
    expect(gm.state).toBe(GameState.MENU);
    expect(gm.startRun('forest')).toBe(true);
    expect(gm.state).toBe(GameState.PLAYING);
    expect(gm.session.creatures.length).toBeGreaterThan(20);
    expect(calls).toEqual(['start']);
  });

  it('locked worlds cannot be started', () => {
    const { gm } = mkGame();
    expect(gm.startRun('dragon')).toBe(false);
    expect(gm.state).toBe(GameState.MENU);
  });

  it('pause freezes gameplay and resume restores it', () => {
    const { gm, calls } = mkGame();
    gm.startRun('forest');
    gm.input.x = 1;
    gm.update(1 / 60);
    gm.pause();
    expect(gm.state).toBe(GameState.PAUSED);
    const pos = gm.session.player.position.clone();
    const t = gm.session.time;
    const snap = gm.session.creatures.map((c) => c.position.clone());
    for (let i = 0; i < 60; i++) gm.update(1 / 60);
    expect(gm.session.time).toBe(t);
    expect(gm.session.player.position.equals(pos)).toBe(true);
    gm.session.creatures.forEach((c, i) => expect(c.position.equals(snap[i])).toBe(true));
    gm.resume();
    expect(gm.state).toBe(GameState.PLAYING);
    gm.update(1 / 60);
    expect(gm.session.time).toBeGreaterThan(t);
    expect(calls).toEqual(['start', 'stop', 'start']);
  });

  it('death triggers the death state with a run summary', () => {
    const { gm, bus } = mkGame();
    const ended = record(bus, EV.RUN_ENDED);
    gm.startRun('forest');
    gm.session.progression.addXp(300);
    gm.session.combat.damage(gm.session.player, 1e6, 'test', { trueDamage: true });
    expect(gm.state).toBe(GameState.DEAD);
    expect(ended).toHaveLength(1);
    expect(ended[0].level).toBe(3);
    expect(ended[0].xp).toBeGreaterThanOrEqual(300);
    expect(gm.meta.run).toBe(null);
    expect(gm.meta.profile.deaths).toBe(1);
    expect(gm.meta.profile.highScore).toBe(ended[0].score);
  });

  it('restart resets run-specific state', () => {
    const { gm } = mkGame();
    gm.startRun('forest');
    gm.session.progression.addXp(xpForLevel(6));
    gm.openEvolution();
    gm.chooseEvolution('thornback');
    gm.session.combat.damage(gm.session.player, 1e6, 'test', { trueDamage: true });
    gm.restart();
    expect(gm.state).toBe(GameState.PLAYING);
    const p = gm.session.player;
    expect(p.level).toBe(1);
    expect(p.xp).toBe(0);
    expect(p.formId).toBe('sprout');
    expect(p.alive).toBe(true);
    expect(gm.session.runStats.eaten).toBe(0);
    // lifetime progression survives
    expect(gm.meta.progression.unlockedForms).toContain('thornback');
  });

  it('evolution pauses the simulation and applies on confirm', () => {
    const { gm } = mkGame();
    gm.startRun('forest');
    gm.session.progression.addXp(xpForLevel(5));
    expect(gm.openEvolution()).toBe(true);
    expect(gm.state).toBe(GameState.EVOLVING);
    const t = gm.session.time;
    gm.update(1 / 60);
    expect(gm.session.time).toBe(t);
    expect(gm.chooseEvolution('nope').ok).toBe(false);
    expect(gm.chooseEvolution('shadowfang').ok).toBe(true);
    expect(gm.state).toBe(GameState.PLAYING);
    expect(gm.meta.run.formId).toBe('shadowfang');
  });

  it('continue restores the saved run after reload', () => {
    const storage = new MemoryStorage();
    const a = mkGame(storage);
    a.gm.startRun('forest');
    a.gm.session.progression.addXp(xpForLevel(5) + 10);
    a.gm.openEvolution();
    a.gm.chooseEvolution('emberclaw');
    a.gm.toMenu();
    const b = mkGame(storage);
    expect(b.gm.hasContinue()).toBe(true);
    b.gm.startRun('forest', { continueRun: true });
    expect(b.gm.session.player.formId).toBe('emberclaw');
    expect(b.gm.session.player.level).toBe(5);
  });

  it('starting a later world offers the missed evolutions immediately', () => {
    const { gm } = mkGame();
    gm.meta.progression.unlockedWorlds.push('ice');
    gm.startRun('ice');
    expect(gm.session.player.level).toBe(12);
    expect(gm.state).toBe(GameState.EVOLVING);
    gm.chooseEvolution('thornback');
    expect(gm.state).toBe(GameState.EVOLVING); // stage 2 also pending
    gm.chooseEvolution('forest_titan');
    expect(gm.state).toBe(GameState.PLAYING);
  });

  it('defeating a boss unlocks the next world and opens a portal that carries the run', () => {
    const { gm, bus } = mkGame();
    const unlocked = record(bus, EV.WORLD_UNLOCKED);
    gm.startRun('forest');
    const s = gm.session;
    s.progression.addXp(xpForLevel(8));
    gm.openEvolution();
    gm.chooseEvolution('emberclaw');
    const a = s.layout.arena;
    s.player.position.set(a.x - 6, 0, a.z);
    s.bossController.update(0);
    s.bossController.awaken();
    const boss = s.boss;
    expect(boss).toBeTruthy();
    s.combat.damage(boss, 1e7, s.player, {});
    expect(gm.meta.progression.unlockedWorlds).toContain('desert');
    expect(unlocked).toHaveLength(1);
    expect(s.bossController.portal).toBeTruthy();
    s.player.position.set(a.x, 0, a.z);
    gm.update(1 / 60);
    expect(gm.session.worldDef.id).toBe('desert');
    expect(gm.session.player.formId).toBe('emberclaw');
    expect(gm.state).toBe(GameState.PLAYING);
  });

  it('rewarded revive works once per run', () => {
    const { gm } = mkGame();
    gm.startRun('forest');
    gm.session.combat.damage(gm.session.player, 1e6, 'x', { trueDamage: true });
    expect(gm.lastSummary.canRevive).toBe(true);
    expect(gm.revive()).toBe(true);
    expect(gm.state).toBe(GameState.PLAYING);
    expect(gm.session.player.health).toBeGreaterThan(0);
    gm.session.player.invulnTimer = 0;
    gm.session.combat.damage(gm.session.player, 1e6, 'x', { trueDamage: true });
    expect(gm.revive()).toBe(false);
  });
});
