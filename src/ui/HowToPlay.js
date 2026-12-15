import { el, clear, panelHeader } from './dom.js';
import { t } from '../core/I18n.js';

export class HowToPlay {
  constructor(root, game) {
    this.game = game;
    this.node = el('div', { class: 'modal' });
    root.appendChild(this.node);
  }
  open() {
    clear(this.node);
    const items = [
      ['🕹️', t('howMove')],
      ['😋', t('howEat')],
      ['⚠️', t('howAvoid')],
      ['🧬', t('howEvolve')],
      ['💥', t('howAbility')],
      ['👑', t('howBoss')],
    ];
    this.node.append(el('div', { class: 'panel howto-panel' },
      panelHeader(t('howToPlay'), () => this.close(), t('back')),
      el('div', { class: 'howto-list' }, items.map(([i, s]) => el('div', { class: 'howto-item' }, el('span', { class: 'howto-icon', text: i }), el('p', { text: s })))),
      el('div', { class: 'keys' },
        ...[['WASD / ←↑→↓', 'Move'], ['Space', t('ability')], ['Shift', 'Dash'], ['E', t('evolve')], ['Esc', t('pause')]].map(([k, v]) => el('div', { class: 'key-row' }, el('kbd', { text: k }), el('span', { text: v })))),
      el('button', { class: 'btn btn-primary', onclick: () => this.close() }, t('back'))));
    this.node.classList.add('visible');
  }
  close() {
    this.game.audio.play('click');
    this.node.classList.remove('visible');
  }
  get isOpen() {
    return this.node.classList.contains('visible');
  }
}
