import { el, clear, fmtTime } from './dom.js';
import { t } from '../core/I18n.js';

/** End-of-run screen (death or victory) with run statistics, optional rewarded revive, restart, menu. */
export class DeathScreen {
  constructor(root, game) {
    this.game = game;
    this.node = el('section', { class: 'screen overlay-screen death-screen' });
    root.appendChild(this.node);
  }
  show(sum) {
    const g = this.game;
    clear(this.node);
    const stat = (label, value) => el('div', { class: 'd-stat' }, el('span', { text: label }), el('b', { text: value }));
    const url = g.portraits.get(`form:${sum.formId}`, g.formModel(sum.formId));
    const reviveBtn = sum.canRevive && g.ads.rewardedAvailable
      ? el('button', { class: 'btn btn-reward', onclick: async (e) => {
        e.currentTarget.disabled = true;
        const ok = await g.reviveWithAd();
        if (!ok) e.currentTarget.textContent = '✕';
      } }, `🎬 ${t('revive')}`)
      : null;
    this.node.append(el('div', { class: `panel death-panel ${sum.victory ? 'victory' : ''}` },
      el('h1', { text: sum.victory ? `👑 ${t('victory')}` : t('youDied') }),
      url ? el('img', { class: 'portrait big', src: url, alt: '' }) : null,
      sum.newHighScore ? el('div', { class: 'new-high', text: `🏆 ${t('newHighScore')}` }) : null,
      el('div', { class: 'd-score', text: `${t('score')}: ${sum.score.toLocaleString()}` }),
      el('div', { class: 'd-stats' },
        stat(t('finalLevel'), sum.level),
        stat(t('creaturesEaten'), sum.eaten),
        stat(t('survivalTime'), fmtTime(sum.time)),
        stat(t('highestEvolution'), sum.formName),
        stat(t('xpGained'), sum.xp.toLocaleString())),
      reviveBtn,
      el('div', { class: 'row center' },
        el('button', { class: 'btn btn-primary btn-xl', onclick: () => g.restartWithBreak() }, `↻ ${t('restart')}`),
        el('button', { class: 'btn btn-ghost', onclick: () => g.toMenuWithBreak() }, `⌂ ${t('mainMenu')}`))));
    this.node.classList.add('visible');
  }
  hide() {
    this.node.classList.remove('visible');
  }
}
