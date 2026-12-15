import { el } from './dom.js';
import { t } from '../core/I18n.js';
import { EV } from '../core/Events.js';
import { GameState } from '../utils/Constants.js';
import { MainMenu } from './MainMenu.js';
import { GameHUD } from './GameHUD.js';
import { EvolutionScreen } from './EvolutionScreen.js';
import { PauseMenu } from './PauseMenu.js';
import { DeathScreen } from './DeathScreen.js';
import { SettingsScreen } from './SettingsScreen.js';
import { CollectionScreen } from './CollectionScreen.js';
import { HowToPlay } from './HowToPlay.js';
import { ConfirmDialog } from './ConfirmDialog.js';
import { Toasts } from './Toasts.js';
import { getWorld } from '../data/worlds.js';

/** Owns every screen and reacts to game state + events. */
export class UIManager {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.hud = new GameHUD(root, game);
    this.menu = new MainMenu(root, game);
    this.evolution = new EvolutionScreen(root, game);
    this.pause = new PauseMenu(root, game);
    this.death = new DeathScreen(root, game);
    this.settings = new SettingsScreen(root, game);
    this.collection = new CollectionScreen(root, game);
    this.howto = new HowToPlay(root, game);
    this.confirm = new ConfirmDialog(root, game.audio);
    this.toasts = new Toasts(root);
    this._wire();
    // UI click sounds
    root.addEventListener('click', (e) => {
      if (e.target.closest('button')) game.audio.play('click');
    });
  }

  _wire() {
    const b = this.game.bus;
    const g = this.game;
    b.on(EV.STATE_CHANGED, (e) => this.onState(e.to, e.from));
    b.on(EV.RUN_ENDED, (sum) => setTimeout(() => this.death.show(sum), sum.victory ? 1500 : 900));
    b.on(EV.LEVEL_UP, (e) => {
      this.toasts.big(t('levelUp', { n: e.level }), '', '#ffe066', 1500);
      if (e.level === 3) this.toasts.show(t('dashUnlocked'), { icon: '💨', kind: 'good' });
    });
    b.on(EV.EVOLUTION_AVAILABLE, () => {
      // defer: the state may switch to EVOLVING in the same tick (chained milestones / world start)
      setTimeout(() => {
        if (g.gm.state === GameState.PLAYING && g.gm.session?.evolution.isAvailable()) this.toasts.show(`${t('evolveReady')} ${g.isTouch ? '' : t('pressE')}`, { icon: '🧬', kind: 'evo', ms: 4000 });
      }, 50);
    });
    b.on(EV.EVOLUTION_APPLIED, (e) => this.toasts.big(e.form.name, e.form.description, '#fff', 2600));
    b.on(EV.MISSION_COMPLETED, (e) => this.toasts.show(`${t('missionComplete')}: ${e.mission.title} (+${e.mission.rewardXp} XP)`, { icon: '🎯', kind: 'good' }));
    b.on(EV.ACHIEVEMENT_UNLOCKED, (e) => this.toasts.show(`${t('achievementUnlocked')}: ${e.achievement.name}`, { icon: e.achievement.icon, kind: 'ach', ms: 3500 }));
    b.on(EV.BOSS_LOCKED, (e) => this.toasts.show(t('bossLocked', { n: e.requiredLevel, boss: e.name }), { icon: '🔒', kind: 'warn', ms: 3500 }));
    b.on(EV.BOSS_AWAKENED, (e) => this.toasts.big(t('bossAwake', { boss: e.name }), '', '#ff5252', 2500));
    b.on(EV.BOSS_DEFEATED, (e) => this.toasts.big(t('bossDefeated', { boss: e.name }), '', '#ffd740', 3000));
    b.on(EV.PORTAL_OPENED, (e) => setTimeout(() => this.toasts.show(t('portalOpen', { world: getWorld(e.worldId).name }), { icon: '🌀', kind: 'evo', ms: 6000 }), 2500));
    b.on(EV.WORLD_UNLOCKED, (e) => this.toasts.show(t('worldUnlocked', { world: e.name }), { icon: '🗺️', kind: 'good', ms: 4500 }));
    b.on(EV.WORLD_LOADED, (e) => this.toasts.clear() || this.toasts.big(e.world.name, e.world.difficulty, '#fff', 2200));
    b.on(EV.HAZARD_DAMAGE, (e) => {
      if (e.entered) this.toasts.show(e.immune ? `${t(`hazard_${e.type}`)} (${t('immune')})` : t(`hazard_${e.type}`), { icon: '⚠️', kind: 'warn', ms: 1500 });
    });
  }

  onState(state) {
    const g = this.game;
    if (state !== GameState.PAUSED) this.pause.hide();
    if (state !== GameState.EVOLVING) this.evolution.hide();
    if (state !== GameState.DEAD && state !== GameState.VICTORY) this.death.hide();
    switch (state) {
      case GameState.MENU:
        this.hud.hide();
        this.toasts.clear();
        this.menu.show();
        break;
      case GameState.PLAYING:
        this.menu.hide();
        this.hud.show();
        break;
      case GameState.PAUSED:
        this.pause.show();
        break;
      case GameState.EVOLVING:
        this.evolution.open();
        break;
      default:
        break;
    }
    this.root.dataset.state = state;
    g.input?.clear();
  }

  /** Close the top-most modal (Esc handling). Returns true if something was closed. */
  closeTopModal() {
    for (const m of [this.settings, this.collection, this.howto]) {
      if (m.isOpen) {
        m.close();
        return true;
      }
    }
    return false;
  }

  openSettings() {
    this.settings.open();
  }
  openCollection() {
    this.collection.open();
  }
  openHowTo() {
    this.howto.open();
  }

  refresh() {
    if (this.game.gm.state === GameState.MENU) this.menu.render();
    if (this.game.gm.state === GameState.PAUSED) this.pause.show();
  }

  update(dt) {
    if (this.game.gm.session && this.hud.node.classList.contains('visible')) this.hud.update(dt);
  }

  static fatal(message, detail = '') {
    const box = el('div', { class: 'fatal' }, el('h2', { text: '😵 Oops!' }), el('p', { text: message }), detail ? el('pre', { text: detail }) : null, el('button', { class: 'btn btn-primary', onclick: () => location.reload() }, 'Reload'));
    document.body.appendChild(box);
  }
}
