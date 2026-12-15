import { el, clear } from './dom.js';
import { t } from '../core/I18n.js';

export class PauseMenu {
  constructor(root, game) {
    this.game = game;
    this.node = el('section', { class: 'screen overlay-screen' });
    root.appendChild(this.node);
  }
  show() {
    const g = this.game;
    clear(this.node);
    const s = g.gm.session;
    this.node.append(el('div', { class: 'panel pause-panel' },
      el('h1', { text: t('paused') }),
      s ? el('p', { class: 'muted', text: `${s.worldDef.name} · ${s.player.form.name} · ${t('level')} ${s.player.level}` }) : null,
      el('button', { class: 'btn btn-primary btn-xl', onclick: () => g.resume() }, `▶ ${t('resume')}`),
      el('button', { class: 'btn btn-secondary', onclick: async () => {
        const ok = await g.ui.confirm.open(`${t('restart')}?`, { confirmText: t('restart') });
        if (ok) g.restart();
      } }, `↻ ${t('restart')}`),
      el('button', { class: 'btn btn-ghost', onclick: () => g.ui.openSettings() }, `⚙️ ${t('settings')}`),
      el('button', { class: 'btn btn-ghost', onclick: () => g.toMenu() }, `⌂ ${t('mainMenu')}`)));
    this.node.classList.add('visible');
  }
  hide() {
    this.node.classList.remove('visible');
  }
}
