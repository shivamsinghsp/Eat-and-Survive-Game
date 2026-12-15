import { EventBus } from './EventBus.js';
import { EV } from './Events.js';
import { GameLoop } from './GameLoop.js';
import { GameManager } from './GameManager.js';
import { SceneManager } from './SceneManager.js';
import { AssetManager } from './AssetManager.js';
import { setLanguage, t } from './I18n.js';
import { Renderer } from '../engine/Renderer.js';
import { CameraRig } from '../engine/Camera.js';
import { Lighting } from '../engine/Lighting.js';
import { PhysicsWorld } from '../engine/PhysicsWorld.js';
import { resolveQuality } from '../engine/Quality.js';
import { ViewManager } from '../render/ViewManager.js';
import { Portraits } from '../render/Portraits.js';
import { ParticleManager } from '../effects/ParticleManager.js';
import { DamageEffects } from '../effects/DamageEffects.js';
import { EvolutionEffects } from '../effects/EvolutionEffects.js';
import { UIManager } from '../ui/UIManager.js';
import { InputManager } from '../controls/InputManager.js';
import { TouchInput } from '../controls/TouchInput.js';
import { AudioManager } from '../audio/AudioManager.js';
import { SaveManager } from '../save/SaveManager.js';
import { LocalSave } from '../save/LocalSave.js';
import { CloudSave } from '../save/CloudSave.js';
import { CrazyGamesAdapter, isCrazyGamesHost } from '../platform/CrazyGamesAdapter.js';
import { AdsManager } from '../platform/AdsManager.js';
import { bindPlatformEvents } from '../platform/PlatformEvents.js';
import { GameState } from '../utils/Constants.js';
import { getForm, FORMS } from '../data/evolutions.js';
import { CREATURES } from '../data/creatures.js';
import { getAbility } from '../data/abilities.js';

/**
 * Browser composition root: wires simulation (GameManager/GameSession) to rendering, UI, input,
 * audio, persistence and the platform adapter.
 */
export class Game {
  constructor({ canvas, uiRoot, onProgress }) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.onProgress = onProgress || (() => {});
    this.bus = new EventBus();
    this.isTouch = TouchInput.isTouchDevice();
  }

  async init() {
    const params = new URLSearchParams(location.search);
    this.onProgress(0.08, 'Starting engine');
    this.audio = new AudioManager();
    const sdkWanted = isCrazyGamesHost() && import.meta.env?.VITE_DISABLE_SDK !== 'true';
    this.platform = new CrazyGamesAdapter({ enabled: sdkWanted, onMuteChange: (m) => this.audio.setPlatformMuted(m) });
    this.physics = new PhysicsWorld();
    const physicsP = this.physics.init().then((r) => (this.onProgress(0.3, 'Physics ready'), r));
    const [sdkOk] = await Promise.all([this.platform.init(), physicsP]);
    this.platform.loadingStart();
    this.onProgress(0.38, 'Loading save');

    this.save = new SaveManager({ local: new LocalSave(), cloud: sdkOk ? new CloudSave(this.platform) : null });
    const status = this.save.load();
    if (status === 'corrupted') console.warn('[Save] corrupted save detected – defaults restored (backup kept).');
    const st = this.meta.settings;
    setLanguage(st.language);
    this.audio.setVolumes(st.musicVolume, st.sfxVolume);
    this.audio.setMuted(!!this.meta.settings.muted);

    this.onProgress(0.5, 'Building graphics');
    this.quality = resolveQuality(st.quality);
    this.renderer = new Renderer(this.canvas, this.quality);
    this.rig = new CameraRig(this.renderer.width / this.renderer.height);
    this.sceneManager = new SceneManager(null, this.quality);
    this.lighting = new Lighting(this.sceneManager.scene);
    this.lighting.applyQuality(this.quality);
    this.sceneManager.attachLighting(this.lighting);
    this.assets = new AssetManager();
    const problems = AssetManager.validateDefinitions([...Object.values(CREATURES), ...Object.values(FORMS)]);
    if (problems.length) console.error('[Assets] definition problems', problems);
    this.views = new ViewManager(this.sceneManager.scene, this.bus);
    this.views.setShadows(this.quality.shadows);
    this.particles = new ParticleManager(this.sceneManager.scene, this.quality.maxParticles);
    this.fx = new EvolutionEffects(this.sceneManager.scene, this.particles);
    this.damage = new DamageEffects(this.uiRoot, this.rig.camera);
    this.portraits = new Portraits(192);
    this.renderer.onResize = (w, h) => {
      this.rig?.setAspect(w / h);
      this.particles?.setViewportHeight(h);
    };
    this.renderer.resize();

    this.onProgress(0.7, 'Waking up the monsters');
    this.gm = new GameManager({ bus: this.bus, save: this.save, physics: this.physics, platform: this.platform });
    this.ads = new AdsManager(this.platform, {
      pause: () => this.gm.state === GameState.PLAYING && this.gm.pause(),
      mute: (m) => this.audio.setPlatformMuted(m),
    });
    bindPlatformEvents(this.bus, this.platform);
    this.ui = new UIManager(this.uiRoot, this);
    this.input = new InputManager(this.uiRoot, { onEvolve: () => this.openEvolution() });
    this.input.setSensitivity(st.sensitivity);
    this._bindPresentation();
    this._bindLifecycle();

    this.onProgress(0.85, 'Growing the forest');
    this.sceneManager.loadMenu();
    this.loop = new GameLoop({ update: (dt) => this.update(dt), render: (dt) => this.render(dt) });
    this.loop.start();
    this.gm.setState(GameState.MENU);
    this.ui.onState(GameState.MENU);
    this.platform.loadingStop();
    // wait for the UI fonts and two rendered frames so the menu appears fully formed (no flash of half-drawn UI)
    await Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    this.onProgress(1, 'Ready');
    this.audio.playMusic(getWorldMusic('forest'));
    if (params.has('debug')) {
      window.__game = this;
      window.__data = { CREATURES, FORMS };
    }
    if (params.has('cover')) this.uiRoot.classList.add('cover-mode'); // marketing captures: logo only
    window.__gameReady = true;
  }

  get meta() {
    return this.save.data;
  }

  // ───────────── public actions used by UI ─────────────
  startRun(worldId, continueRun = false) {
    this.audio.unlock();
    this.damage.clear();
    this.particles.clear();
    this.fx.clear();
    const ok = this.gm.startRun(worldId, { continueRun });
    if (!ok) this.ui.toasts.show(t('locked'), { icon: '🔒', kind: 'warn' });
  }
  pause() {
    this.gm.pause();
  }
  resume() {
    if (this.ui.closeTopModal()) return;
    this.gm.resume();
  }
  restart() {
    this.startRun(this.gm.session?.worldDef.id || 'forest');
  }
  toMenu() {
    this.gm.toMenu();
  }
  openEvolution() {
    if (this.gm.state === GameState.PLAYING) this.gm.openEvolution();
  }
  chooseEvolution(id) {
    return this.gm.chooseEvolution(id);
  }
  closeEvolution() {
    this.gm.closeEvolution();
  }
  async reviveWithAd() {
    const res = await this.ads.rewarded();
    if (res.shown) return this.gm.revive();
    this.ui.toasts.show('Ad unavailable – try again later', { icon: '🎬', kind: 'warn' });
    return false;
  }
  async restartWithBreak() {
    await this.ads.midgameBreak();
    this.restart();
  }
  async toMenuWithBreak() {
    await this.ads.midgameBreak();
    this.toMenu();
  }
  toggleSound() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    this.meta.settings.muted = this.audio.muted;
    this.save.saveNow();
  }
  formModel(id) {
    return getForm(id)?.model || getForm('sprout').model;
  }
  applySettings(partial) {
    const s = this.meta.settings;
    Object.assign(s, partial);
    if ('musicVolume' in partial || 'sfxVolume' in partial) this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    if ('sensitivity' in partial) {
      this.input.setSensitivity(s.sensitivity);
      if (this.gm.session) this.gm.session.controller.sensitivity = s.sensitivity;
    }
    if ('language' in partial) {
      setLanguage(s.language);
      this.ui.refresh();
    }
    if ('quality' in partial) {
      this.quality = resolveQuality(s.quality);
      this.renderer.applyQuality(this.quality);
      this.lighting.applyQuality(this.quality);
      this.views.setShadows(this.quality.shadows);
      this.sceneManager.setQuality(this.quality);
      const sess = this.gm.session;
      if (sess) this.sceneManager.loadWorld(sess.worldDef, sess.layout);
      else this.sceneManager.loadMenu();
    }
    this.save.requestSave(500);
  }
  resetProgress() {
    this.gm.resetProgress();
    this.ui.toasts.show(t('reset'), { icon: '🗑', kind: 'warn' });
    this.ui.settings.close();
    this.ui.refresh();
  }

  // ───────────── loop ─────────────
  update(dt) {
    const actions = this.input.poll(this.gm.input);
    const st = this.gm.state;
    if (actions.fps) this.applySettings({ showFps: !this.meta.settings.showFps });
    if (actions.pause) {
      if (this.ui.closeTopModal()) {
        /* closed a modal */
      } else if (st === GameState.PLAYING) this.gm.pause();
      else if (st === GameState.PAUSED) this.gm.resume();
      else if (st === GameState.EVOLVING) this.ui.evolution.later();
    }
    if (actions.evolve && st === GameState.PLAYING) this.openEvolution();
    if (st !== GameState.PLAYING) {
      this.gm.input.ability = false;
      this.gm.input.dash = false;
    }
    this.gm.update(dt);
  }

  render(dt) {
    const s = this.gm.session;
    const st = this.gm.state;
    const realDt = st === GameState.PLAYING || st === GameState.DEAD || st === GameState.VICTORY ? dt : 0;
    if (s) {
      this.rig.follow(s.player, dt);
      this.lighting.follow(this.rig.target.x, this.rig.target.z, this.rig.zoom);
      this.views.update(realDt, this.rig.camera);
    } else {
      this.rig.orbit(dt, 0, -1.5);
      this.lighting.follow(0, 0, 1);
    }
    this.sceneManager.update(realDt || (s ? 0 : dt), this.rig.target.x, this.rig.target.z);
    this.particles.update(realDt || (s ? 0 : dt));
    this.fx.update(realDt);
    this.damage.update(realDt, this.renderer.width, this.renderer.height);
    this.ui.update(dt);
    this.renderer.render(this.sceneManager.scene, this.rig.camera);
  }

  // ───────────── events → visuals & audio ─────────────
  _bindPresentation() {
    const b = this.bus;
    const P = this.particles;
    const A = this.audio;
    b.on(EV.WORLD_LOADED, ({ world, session }) => {
      this.sceneManager.loadWorld(world, session.layout);
      this.views.attach(session);
      this.rig.halfSize = world.halfSize;
      this.rig.snapTo(session.player.position.x, session.player.position.z, session.player.size);
      session.controller.sensitivity = this.meta.settings.sensitivity;
      this.audio.playMusic(world.music);
      this.particles.clear();
    });
    b.on(EV.CREATURE_EATEN, (e) => {
      const c = e.creature;
      const col = c.def.model.body;
      P.burst(c.position.x, 0.4 + c.size * 0.3, c.position.z, { count: 10 + Math.min(20, c.size * 6), color: col, color2: 0xffffff, speed: 3 + c.size, up: 3, size: 0.35 + c.size * 0.15, life: 0.6 });
      if (e.byPlayer) {
        A.play('chomp');
        this.damage.text(c.position.x, 1 + c.size * 0.5, c.position.z, `+${e.xp} XP`, 'xp');
      }
    });
    b.on(EV.CREATURE_KILLED, (e) => {
      const c = e.creature;
      P.burst(c.position.x, 0.5 + c.size * 0.3, c.position.z, { count: 16 + Math.min(40, c.size * 6), color: c.def.model.body, color2: 0xffeb3b, speed: 4 + c.size, up: 4, size: 0.4 + c.size * 0.15, life: 0.8 });
      if (e.byPlayer) {
        A.play('chomp');
        this.damage.text(c.position.x, 1.5 + c.size * 0.6, c.position.z, `+${e.xp} XP`, 'xp big');
        this.rig.addShake(Math.min(0.8, c.size * 0.12));
      }
    });
    b.on(EV.FOOD_EATEN, (e) => {
      P.burst(e.position.x, 0.5, e.position.z, { count: 8, color: e.food.def.color, speed: 2, up: 2, size: 0.3, life: 0.5 });
      A.play('xp');
      this.damage.text(e.position.x, 1, e.position.z, `+${e.xp}`, 'xp small');
    });
    b.on(EV.CREATURE_DAMAGED, (e) => {
      const c = e.creature;
      if (e.source && e.source.kind === 'player') {
        this.damage.text(c.position.x, 1 + c.size * 0.7, c.position.z, String(e.amount), 'dmg');
        P.burst(c.position.x, 0.6 + c.size * 0.3, c.position.z, { count: 5, color: 0xffffff, color2: 0xffd54f, speed: 3, up: 2, size: 0.3, life: 0.35 });
      }
    });
    b.on(EV.PLAYER_BITE, () => A.play('bite'));
    b.on(EV.PLAYER_DAMAGED, (e) => {
      const p = e.player;
      if (e.evaded) {
        this.damage.text(p.position.x, 1.5 + p.size * 0.5, p.position.z, 'MISS', 'miss');
        return;
      }
      if (e.amount <= 0) return;
      this.damage.text(p.position.x, 1.4 + p.size * 0.5, p.position.z, `-${e.amount}`, 'hurt');
      if (e.source && typeof e.source === 'object' && e.source.kind) {
        A.play('hurt');
        this.damage.hurt(Math.min(1, e.amount / Math.max(1, p.maxHealth) * 6));
        this.rig.addShake(0.35);
      } else if (Math.random() < 0.4) A.play('hit');
    });
    b.on(EV.PLAYER_DIED, (e) => {
      const p = e.player;
      P.burst(p.position.x, 1, p.position.z, { count: 50, color: p.form.model.body, color2: 0xffffff, speed: 6, up: 6, size: 0.6, life: 1.2 });
      A.play('death');
      this.rig.addShake(1);
    });
    b.on(EV.PLAYER_REVIVED, () => {
      const p = this.gm.session.player;
      this.fx.shockwave(p.position.x, p.position.z, 6, 0x7dffd6);
      A.play('levelup');
    });
    b.on(EV.PLAYER_DASH, (e) => {
      const p = this.gm.session.player;
      const col = e.ability.vfx.color;
      P.burst(p.position.x, 0.4, p.position.z, { count: e.ability.vfx.particles, color: col, color2: e.ability.vfx.color2 ?? col, speed: 2, up: 1, size: 0.5, life: 0.5, spread: p.radius });
      A.play(e.ability.sfx);
    });
    b.on(EV.ABILITY_USED, (e) => {
      const ab = e.ability;
      const p = this.gm.session.player;
      if (ab.effect.kind === 'dash') return;
      const x = p.position.x;
      const z = p.position.z;
      if (ab.effect.kind === 'cone') {
        const fx = Math.sin(e.heading);
        const fz = Math.cos(e.heading);
        for (let i = 0; i < ab.vfx.particles; i++) {
          const spread = (Math.random() - 0.5) * ab.effect.angle * 1.6;
          const c = Math.cos(spread);
          const s = Math.sin(spread);
          const dx = fx * c - fz * s;
          const dz = fx * s + fz * c;
          const sp = 8 + Math.random() * 10;
          P.emit(x + fx * p.radius, 0.8 + p.size * 0.3, z + fz * p.radius, dx * sp, Math.random() * 2, dz * sp, P._c.setHex(Math.random() < 0.5 ? ab.vfx.color : ab.vfx.color2), 0.8 + Math.random() * 0.8, 0.7, -2);
        }
      } else {
        this.fx.shockwave(x, z, e.radius, ab.vfx.color, 0.45);
        P.ring(x, z, e.radius, { count: ab.vfx.particles, color: ab.vfx.color, color2: ab.vfx.color2, size: 0.9 });
      }
      if (ab.effect.kind === 'blink') {
        P.burst(x, 1, z, { count: 40, color: ab.vfx.color, color2: ab.vfx.color2, speed: 5, up: 3, size: 0.6, life: 0.6 });
      }
      if (ab.sfx === 'apex') this.damage.flash('rgba(255,255,255,0.45)', 400);
      this.rig.addShake(ab.sfx === 'apex' ? 0.9 : 0.35);
      A.play(ab.sfx);
    });
    b.on(EV.ABILITY_FAILED, (e) => {
      if (e.reason === 'cooldown') A.play('hover');
    });
    // Open the evolution screen automatically as soon as a milestone is reached (the game pauses while it is open).
    // Deferred slightly so the level-up feedback is seen first; skipped during boss fights (button stays available).
    b.on(EV.EVOLUTION_AVAILABLE, () => {
      setTimeout(() => {
        const s = this.gm.session;
        if (!s || this.gm.state !== GameState.PLAYING || !s.evolution.isAvailable()) return;
        if (s.boss && s.boss.alive) return;
        this.gm.openEvolution();
      }, 900);
    });
    b.on(EV.LEVEL_UP, () => {
      const p = this.gm.session.player;
      this.fx.shockwave(p.position.x, p.position.z, 3 + p.radius * 2, 0xffe066, 0.6);
      P.burst(p.position.x, 1, p.position.z, { count: 30, color: 0xffe066, color2: 0xffffff, speed: 3, up: 5, size: 0.5, life: 0.9 });
      A.play('levelup');
    });
    b.on(EV.EVOLUTION_APPLIED, (e) => {
      const p = e.player;
      this.fx.evolve(p.position.x, p.position.z, p.size, e.form.transformation.color);
      this.damage.flash(e.form.apex ? 'rgba(255,240,160,0.85)' : 'rgba(255,255,255,0.7)', e.form.apex ? 900 : 500);
      this.rig.addShake(e.form.apex ? 1.2 : 0.6);
      A.play(e.form.apex ? 'apex' : 'evolve');
      const ab = getAbility(e.form.activeAbility);
      if (ab) {
        setTimeout(() => {
          const s = this.gm.session;
          if (this.gm.state === GameState.PLAYING && s?.player.form.activeAbility === ab.id) this.ui.toasts.show(`${ab.icon} ${ab.name}${this.isTouch ? '' : ' – SPACE'}`, { kind: 'evo', ms: 3500 });
        }, 1200);
      }
    });
    b.on(EV.BOSS_AWAKENED, (e) => {
      const bss = e.boss;
      this.fx.shockwave(bss.position.x, bss.position.z, 18, 0xff1744, 0.9);
      P.burst(bss.position.x, 1, bss.position.z, { count: 80, color: 0x6d4c41, color2: 0xff1744, speed: 8, up: 8, size: 1, life: 1.2 });
      this.rig.addShake(1.2);
      A.play('roar');
      const m = this.sceneManager.env?.animated.arena?.userData.mound;
      if (m) m.visible = false;
    });
    b.on(EV.BOSS_TELEGRAPH, (e) => {
      if (e.kind === 'enrage') {
        A.play('roar');
        this.ui.toasts.show(`${e.boss.def.name} is enraged!`, { icon: '🔥', kind: 'warn' });
      } else if (e.kind === 'slam' || e.kind === 'charge') A.play('warning');
      else if (e.kind === 'summon') A.play('roar');
    });
    b.on(EV.BOSS_ATTACK, (e) => {
      this.fx.shockwave(e.x, e.z, e.radius * 1.2, 0xff5252, 0.5);
      P.ring(e.x, e.z, e.radius, { count: 50, color: 0x8d6e63, color2: 0xff5252, size: 1 });
      this.rig.addShake(0.9);
      A.play('boom');
    });
    b.on(EV.BOSS_DEFEATED, () => {
      const bss = this.gm.session.boss;
      if (bss) {
        this.fx.evolve(bss.position.x, bss.position.z, bss.size * 0.5, 0xffd740);
        P.burst(bss.position.x, 2, bss.position.z, { count: 150, color: 0xffd740, color2: bss.def.model.body, speed: 10, up: 10, size: 1.2, life: 1.6 });
      }
      this.damage.flash('rgba(255,236,150,0.8)', 800);
      this.rig.addShake(1.2);
      A.play('victory');
    });
    b.on(EV.PORTAL_OPENED, () => A.play('portal'));
    b.on(EV.PORTAL_ENTERED, () => {
      A.play('portal');
      this.damage.flash('rgba(180,140,255,0.9)', 900);
    });
    b.on(EV.PICKUP_COLLECTED, (e) => {
      A.play('pickup');
      P.burst(e.pickup.position.x, 0.8, e.pickup.position.z, { count: 12, color: e.pickup.type === 'heal' ? 0xff4081 : 0x40c4ff, speed: 3, up: 3, size: 0.4, life: 0.5 });
    });
    b.on(EV.MISSION_COMPLETED, () => A.play('mission'));
    b.on(EV.ACHIEVEMENT_UNLOCKED, () => A.play('achievement'));
    b.on(EV.GAME_VICTORY, () => A.play('victory'));
    b.on(EV.STATE_CHANGED, (e) => {
      if (e.to === GameState.MENU) {
        this.views.detach();
        this.sceneManager.loadMenu();
        this.rig.halfSize = 70;
        this.audio.playMusic(getWorldMusic('forest'));
      }
    });
  }

  _bindLifecycle() {
    // auto-pause when the tab is hidden or the window loses focus (browser focus changes)
    const autoPause = () => {
      if (this.gm.state === GameState.PLAYING) this.gm.pause();
      this.save.flush();
    };
    document.addEventListener('visibilitychange', () => document.hidden && autoPause());
    window.addEventListener('blur', autoPause);
    window.addEventListener('pagehide', () => this.save.flush());
    window.addEventListener('beforeunload', () => {
      if (this.gm.session && this.gm.state !== GameState.DEAD) this.gm.checkpoint(true);
      this.save.flush();
    });
    // prevent the browser context menu / double-tap zoom on the game surface
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

import { WORLDS } from '../data/worlds.js';
function getWorldMusic(id) {
  return WORLDS[id].music;
}
