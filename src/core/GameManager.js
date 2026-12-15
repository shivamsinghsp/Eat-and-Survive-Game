import { EV } from './Events.js';
import { GameSession } from './GameSession.js';
import { GameState } from '../utils/Constants.js';
import { WORLDS, getWorld } from '../data/worlds.js';
import { AchievementSystem } from '../systems/AchievementSystem.js';

/**
 * Game lifecycle state machine (MENU → PLAYING ⇄ PAUSED/EVOLVING → DEAD/VICTORY → …).
 * Owns the active GameSession, persists progression through SaveManager and talks to the
 * platform adapter. Contains no rendering – usable headless in tests.
 */
export class GameManager {
  constructor({ bus, save, physics = null, platform = null, seed = Date.now() >>> 0 }) {
    this.bus = bus;
    this.save = save;
    this.physics = physics;
    this.platform = platform;
    this.seed = seed;
    this.state = GameState.MENU;
    this.session = null;
    this.worldId = 'forest';
    this.revivesUsed = 0;
    this.lastSummary = null;
    this.input = { x: 0, z: 0, ability: false, dash: false };
    this.achievements = new AchievementSystem(bus, save.data);
    this._wire();
  }

  get meta() {
    return this.save.data;
  }

  _wire() {
    const b = this.bus;
    b.on(EV.PLAYER_DIED, () => this._onDeath());
    b.on(EV.LEVEL_UP, () => this.checkpoint());
    b.on(EV.EVOLUTION_APPLIED, () => this.checkpoint(true));
    b.on(EV.MISSION_COMPLETED, () => this.save.requestSave());
    b.on(EV.ACHIEVEMENT_UNLOCKED, () => this.save.requestSave());
    b.on(EV.BOSS_DEFEATED, (e) => this._onBossDefeated(e));
    b.on(EV.PORTAL_ENTERED, (e) => this.travel(e.worldId));
    b.on(EV.GAME_VICTORY, () => this._onVictory());
    b.on(EV.CREATURE_DISCOVERED, () => this.save.requestSave(3000));
  }

  setState(s) {
    if (this.state === s) return;
    const prev = this.state;
    this.state = s;
    this.bus.emit(EV.STATE_CHANGED, { from: prev, to: s });
    if (s === GameState.PLAYING) this.platform?.gameplayStart();
    else if (prev === GameState.PLAYING) this.platform?.gameplayStop();
  }

  isWorldUnlocked(id) {
    return this.meta.progression.unlockedWorlds.includes(id);
  }

  hasContinue() {
    return !!this.meta.run;
  }

  /** Start a run. continueRun resumes the saved run snapshot (level, xp, evolution chain). */
  startRun(worldId = 'forest', { continueRun = false } = {}) {
    let carry = null;
    if (continueRun && this.meta.run) {
      carry = { ...this.meta.run };
      worldId = carry.worldId;
    }
    if (!getWorld(worldId)) throw new Error(`Unknown world ${worldId}`);
    if (!this.isWorldUnlocked(worldId)) return false;
    this._createSession(worldId, carry);
    this.revivesUsed = 0;
    this.meta.profile.runs++;
    this.save.saveNow();
    this.bus.emit(EV.GAME_STARTED, { worldId, continued: !!carry });
    this.setState(GameState.PLAYING);
    // Starting above the first evolution milestone: offer evolutions immediately.
    if (this.session.evolution.checkAvailable()) this.openEvolution();
    return true;
  }

  _createSession(worldId, carry) {
    if (this.session) this.session.dispose();
    this.worldId = worldId;
    this.session = new GameSession({ bus: this.bus, worldId, meta: this.meta, physics: this.physics, carry, seed: (this.seed = (this.seed * 1664525 + 1013904223) >>> 0) });
    this.achievements.attach(this.session);
    this.bus.emit(EV.WORLD_LOADED, { worldId, world: getWorld(worldId), session: this.session });
  }

  /** Move the current run to another world (through a boss portal), keeping the creature. */
  travel(worldId) {
    if (!this.session || !getWorld(worldId)) return;
    const snap = this.session.snapshot();
    const carry = { level: snap.level, xp: snap.xp, evolutionHistory: snap.evolutionHistory, runStats: this.session.runStats };
    this.setState(GameState.TRANSITION);
    this._createSession(worldId, carry);
    this.checkpoint(true);
    this.setState(GameState.PLAYING);
  }

  update(dt) {
    if (this.state !== GameState.PLAYING || !this.session) return;
    this.session.update(dt, this.input);
    this.input.ability = false;
    this.input.dash = false;
    this.achievements.update(dt);
    this.meta.profile.totalPlayTime += dt;
  }

  pause() {
    if (this.state !== GameState.PLAYING) return false;
    this.setState(GameState.PAUSED);
    this.bus.emit(EV.GAME_PAUSED, {});
    this.save.flush();
    return true;
  }

  resume() {
    if (this.state !== GameState.PAUSED && this.state !== GameState.EVOLVING) return false;
    this.setState(GameState.PLAYING);
    this.bus.emit(EV.GAME_RESUMED, {});
    return true;
  }

  openEvolution() {
    if (!this.session || !this.session.evolution.isAvailable()) return false;
    if (this.state !== GameState.PLAYING && this.state !== GameState.PAUSED) return false;
    this.setState(GameState.EVOLVING);
    return true;
  }

  chooseEvolution(formId) {
    if (this.state !== GameState.EVOLVING) return { ok: false, reason: 'not_evolving' };
    const res = this.session.evolution.evolve(formId);
    if (res.ok) {
      this.meta.lastEvolutionHistory = this.session.player.evolutionHistory.map((e) => ({ ...e }));
      if (this.session.evolution.isAvailable()) return res; // another milestone pending → stay on screen
      this.setState(GameState.PLAYING);
    }
    return res;
  }

  closeEvolution() {
    if (this.state === GameState.EVOLVING) this.setState(GameState.PLAYING);
  }

  /** Save the run snapshot (Continue) after important progression events. */
  checkpoint(immediate = false) {
    if (!this.session || !this.session.player.alive) return;
    this.meta.run = this.session.snapshot();
    const p = this.session.player;
    this.meta.profile.bestLevel = Math.max(this.meta.profile.bestLevel, p.level);
    if (immediate) this.save.saveNow();
    else this.save.requestSave();
  }

  _summary(victory = false) {
    const s = this.session;
    const st = s.runStats;
    const score = s.computeScore();
    const prof = this.meta.profile;
    const newHigh = score > prof.highScore;
    if (newHigh) prof.highScore = score;
    return {
      victory,
      worldId: s.worldDef.id,
      level: s.player.level,
      formId: s.player.formId,
      formName: s.player.form.name,
      highestStage: s.player.form.stage,
      eaten: st.eaten,
      kills: st.kills,
      time: st.time,
      xp: Math.round(st.xpGained),
      score,
      newHighScore: newHigh,
      highScore: prof.highScore,
      bosses: [...st.bossesDefeated],
      canRevive: !victory && this.revivesUsed < 1,
    };
  }

  _onDeath() {
    if (!this.session || this.state === GameState.DEAD) return;
    this.meta.profile.deaths++;
    this.lastSummary = this._summary(false);
    this.meta.run = null; // death ends the run
    this.save.saveNow();
    this.setState(GameState.DEAD);
    this.bus.emit(EV.RUN_ENDED, this.lastSummary);
  }

  _onVictory() {
    this.lastSummary = this._summary(true);
    this.meta.run = null;
    this.save.saveNow(true);
    this.setState(GameState.VICTORY);
    this.bus.emit(EV.RUN_ENDED, this.lastSummary);
  }

  _onBossDefeated(e) {
    const prof = this.meta.profile;
    if (!prof.bossesDefeated.includes(e.bossId)) prof.bossesDefeated.push(e.bossId);
    if (e.nextWorld && !this.isWorldUnlocked(e.nextWorld)) {
      this.meta.progression.unlockedWorlds.push(e.nextWorld);
      this.bus.emit(EV.WORLD_UNLOCKED, { worldId: e.nextWorld, name: WORLDS[e.nextWorld].name });
    }
    this.checkpoint(true);
  }

  /** Rewarded-ad revive: once per run, restores half health. */
  revive() {
    if (this.state !== GameState.DEAD || !this.session || this.revivesUsed >= 1) return false;
    const p = this.session.player;
    this.revivesUsed++;
    p.alive = true;
    p.health = Math.round(p.maxHealth * 0.5);
    p.invulnTimer = 3;
    p.status.length = 0;
    p.playAction('idle');
    this.meta.profile.deaths = Math.max(0, this.meta.profile.deaths - 1);
    this.meta.run = this.session.snapshot();
    this.save.saveNow();
    this.setState(GameState.PLAYING);
    this.bus.emit(EV.PLAYER_REVIVED, {});
    return true;
  }

  restart() {
    const world = this.session ? this.session.worldDef.id : this.worldId;
    this.meta.run = null;
    return this.startRun(this.isWorldUnlocked(world) ? world : 'forest');
  }

  toMenu() {
    if (this.session && this.session.player.alive && (this.state === GameState.PAUSED || this.state === GameState.PLAYING)) {
      this.checkpoint(true); // keep Continue available
    }
    if (this.session) this.session.dispose();
    this.session = null;
    this.setState(GameState.MENU);
  }

  resetProgress() {
    this.save.reset();
    this.achievements.meta = this.save.data;
  }
}
