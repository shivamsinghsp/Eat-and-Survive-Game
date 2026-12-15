import { el, clear, ELEMENT_COLORS } from './dom.js';
import { t } from '../core/I18n.js';
import { getAbility } from '../data/abilities.js';
import { BALANCE } from '../data/balance.js';

const MAX = { health: 700, attack: 60, defense: 36, speed: 8 };

/**
 * Premium evolution selection: current monster, choice cards with artwork, stat comparison bars,
 * abilities and a confirmation step. Selecting applies the evolution to the real player via GameManager.
 */
export class EvolutionScreen {
  constructor(root, game) {
    this.game = game;
    this.node = el('section', { class: 'screen evolution-screen' });
    root.appendChild(this.node);
    this.selected = null;
  }
  get isOpen() {
    return this.node.classList.contains('visible');
  }
  _statsAt(form, level) {
    const g = BALANCE.levelStatGrowth;
    const lv = level - 1;
    return {
      health: Math.round(form.stats.health * (1 + g.health * lv)),
      attack: Math.round(form.stats.attack * (1 + g.attack * lv)),
      defense: Math.round(form.stats.defense * (1 + g.defense * lv)),
      speed: +(form.stats.speed * (1 + g.speed * lv)).toFixed(1),
    };
  }
  _bar(label, cur, next, max) {
    const pc = Math.min(100, (cur / max) * 100);
    const pn = Math.min(100, (next / max) * 100);
    const diff = next - cur;
    return el('div', { class: 'stat' },
      el('span', { class: 'stat-label', text: label }),
      el('div', { class: 'stat-bar' }, el('div', { class: 'stat-next', style: { width: `${pn}%` } }), el('div', { class: 'stat-cur', style: { width: `${pc}%` } })),
      el('span', { class: `stat-val ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`, text: `${next}${diff ? ` (${diff > 0 ? '+' : ''}${Number.isInteger(diff) ? diff : diff.toFixed(1)})` : ''}` }));
  }
  open() {
    const g = this.game;
    const s = g.gm.session;
    if (!s) return;
    const p = s.player;
    const choices = s.evolution.getChoices();
    if (!choices.length) return;
    this.selected = null;
    clear(this.node);
    const cur = this._statsAt(p.form, p.level);
    const curUrl = g.portraits.get(`form:${p.form.id}`, p.form.model);
    const header = el('div', { class: 'evo-header' },
      el('div', { class: 'evo-current' },
        curUrl ? el('img', { class: 'portrait', src: curUrl, alt: '' }) : null,
        el('div', {}, el('div', { class: 'muted', text: `${t('level')} ${p.level}` }), el('div', { class: 'evo-cur-name', text: p.form.name }))),
      el('h1', { class: 'evo-title', text: choices[0].apex ? `👑 ${t('apex')}` : t('chooseEvolution') }));
    const cards = el('div', { class: 'evo-cards' });
    for (const f of choices) {
      const nx = this._statsAt(f, p.level);
      const ab = getAbility(f.activeAbility);
      const url = g.portraits.get(`form:${f.id}`, f.model);
      const card = el('button', { class: `evo-card-big ${f.apex ? 'apex' : ''}`, style: { '--el': ELEMENT_COLORS[f.element] }, onclick: () => this.select(f, card) },
        el('div', { class: 'evo-art' }, url ? el('img', { src: url, alt: f.name }) : el('div', { class: 'portrait placeholder', text: '🧬' })),
        el('div', { class: 'evo-name', text: f.name }),
        el('div', { class: 'evo-element', text: `${f.element.toUpperCase()}${f.apex ? ' · APEX' : ''}` }),
        el('p', { class: 'evo-desc', text: f.description }),
        el('div', { class: 'stats' },
          this._bar(`❤ ${t('health')}`, cur.health, nx.health, MAX.health),
          this._bar(`⚔ ${t('attack')}`, cur.attack, nx.attack, MAX.attack),
          this._bar(`🛡 ${t('defense')}`, cur.defense, nx.defense, MAX.defense),
          this._bar(`💨 ${t('speed')}`, cur.speed, nx.speed, MAX.speed)),
        ab ? el('div', { class: 'evo-ability' }, el('b', { text: `${ab.icon} ${ab.name}` }), el('span', { text: ` – ${ab.description} (${ab.cooldown}s)` })) : null,
        f.passive ? el('div', { class: 'evo-ability passive' }, el('b', { text: `✦ ${f.passive.name}` }), el('span', { text: ` – ${f.passive.description}` })) : null);
      cards.append(card);
    }
    this.confirmBtn = el('button', { class: 'btn btn-primary btn-xl', disabled: true, onclick: () => this.confirm() }, `🧬 ${t('evolve')}`);
    const forced = s.player.level >= (choices[0].requiredLevel + 3); // nudge players who keep postponing
    this.node.append(header, cards, el('div', { class: 'row center' },
      forced ? null : el('button', { class: 'btn btn-ghost', onclick: () => this.later() }, t('laterEvolve')),
      this.confirmBtn));
    this.node.classList.add('visible');
  }
  select(form, card) {
    this.game.audio.play('click');
    this.selected = form;
    this.node.querySelectorAll('.evo-card-big').forEach((c) => c.classList.toggle('selected', c === card));
    this.confirmBtn.disabled = false;
  }
  async confirm() {
    if (!this.selected) return;
    const ok = await this.game.ui.confirm.open(t('confirmEvolve', { name: this.selected.name }), { confirmText: t('evolve') });
    if (!ok) return;
    const res = this.game.chooseEvolution(this.selected.id);
    if (res.ok) {
      if (this.game.gm.state === 'EVOLVING') this.open(); // chained milestone
      else this.hide();
    }
  }
  later() {
    this.game.audio.play('click');
    this.hide();
    this.game.closeEvolution();
  }
  hide() {
    this.node.classList.remove('visible');
  }
}
