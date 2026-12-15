import { el, clear, hex, panelHeader } from './dom.js';
import { t } from '../core/I18n.js';
import { WORLDS, WORLD_ORDER } from '../data/worlds.js';
import { getCreature } from '../data/creatures.js';

/** Title screen with animated logo, Continue/Play, world select, and links to other screens. */
export class MainMenu {
  constructor(root, game) {
    this.game = game;
    this.node = el('section', { class: 'screen menu-screen', id: 'main-menu' });
    root.appendChild(this.node);
  }
  render() {
    const g = this.game;
    const meta = g.meta;
    const run = meta.run;
    clear(this.node);
    const logo = el('div', { class: 'logo' },
      el('div', { class: 'logo-top', text: 'MONSTER' }),
      el('div', { class: 'logo-main', text: 'EVOLUTION' }),
      el('div', { class: 'logo-sub', text: 'EAT TO SURVIVE' }),
      el('div', { class: 'tagline', text: t('tagline') }));
    const buttons = el('div', { class: 'menu-buttons' });
    if (run) {
      buttons.append(el('button', { class: 'btn btn-primary btn-xl', onclick: () => g.startRun(run.worldId, true) },
        el('span', { text: `▶ ${t('continueRun')}` }),
        el('small', { text: `${WORLDS[run.worldId].name} · ${t('level')} ${run.level}` })));
    }
    buttons.append(
      el('button', { class: `btn ${run ? 'btn-secondary' : 'btn-primary btn-xl'}`, id: 'btn-play', onclick: () => this.showWorlds() }, el('span', { text: run ? t('newRun') : `▶ ${t('play')}` })),
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-ghost', onclick: () => g.ui.openCollection() }, `📖 ${t('collection')}`),
        el('button', { class: 'btn btn-ghost', onclick: () => g.ui.openHowTo() }, `❓ ${t('howToPlay')}`)),
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-ghost', onclick: () => g.ui.openSettings() }, `⚙️ ${t('settings')}`),
        el('button', { class: 'btn btn-ghost', id: 'btn-sound', onclick: () => { g.toggleSound(); this.render(); } }, `${g.audio.muted ? '🔇' : '🔊'} ${t('sound')}: ${g.audio.muted ? t('off') : t('on')}`))
    );
    const best = el('div', { class: 'menu-best', text: meta.profile.highScore ? `🏆 ${t('score')}: ${meta.profile.highScore.toLocaleString()}` : '' });
    this.worldPanel = el('div', { class: 'world-panel hidden' });
    this.node.append(el('div', { class: 'menu-left' }, logo, buttons, best), this.worldPanel);
  }
  showWorlds() {
    const g = this.game;
    g.audio.play('click');
    const p = this.worldPanel;
    clear(p);
    p.classList.remove('hidden');
    p.append(panelHeader(t('selectWorld'), () => p.classList.add('hidden'), t('back')));
    const grid = el('div', { class: 'world-grid' });
    for (const id of WORLD_ORDER) {
      const w = WORLDS[id];
      const unlocked = g.meta.progression.unlockedWorlds.includes(id);
      const boss = getCreature(w.boss.id);
      const gate = w.unlockedBy ? getCreature(w.unlockedBy).name : '';
      const card = el('button', {
        class: `world-card ${unlocked ? '' : 'locked'}`,
        style: { '--sky': hex(w.palette.sky), '--ground': hex(w.palette.ground), '--ground2': hex(w.palette.ground2) },
        disabled: !unlocked,
        onclick: () => unlocked && g.startRun(id, false),
      },
        el('div', { class: 'world-art' }, el('span', { class: 'world-num', text: w.order })),
        el('div', { class: 'world-info' },
          el('h3', { text: w.name }),
          el('div', { class: `difficulty d-${w.order}`, text: w.difficulty }),
          el('p', { text: unlocked ? w.description : `🔒 ${t('defeatToUnlock', { boss: gate })}` }),
          el('div', { class: 'world-meta', text: `${t('startLevel')} ${w.startLevel} · 👑 ${boss.name}` })));
      grid.append(card);
    }
    p.append(grid, el('button', { class: 'btn btn-ghost', onclick: () => p.classList.add('hidden') }, `← ${t('back')}`));
  }
  show() {
    this.render();
    this.node.classList.add('visible');
  }
  hide() {
    this.node.classList.remove('visible');
  }
}
