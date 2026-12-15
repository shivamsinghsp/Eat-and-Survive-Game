import { el, clear, ELEMENT_COLORS } from './dom.js';
import { t } from '../core/I18n.js';
import { CREATURES } from '../data/creatures.js';
import { FORMS } from '../data/evolutions.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { WORLDS } from '../data/worlds.js';
import { getAbility } from '../data/abilities.js';

/** Bestiary of creatures, evolution tree and achievements with discovery/lock status. */
export class CollectionScreen {
  constructor(root, game) {
    this.game = game;
    this.node = el('div', { class: 'modal collection-modal' });
    root.appendChild(this.node);
    this.tab = 'creatures';
  }
  open(tab = this.tab) {
    this.tab = tab;
    const g = this.game;
    clear(this.node);
    const tabs = el('div', { class: 'tabs' }, ...['creatures', 'evolutions', 'achievements'].map((k) =>
      el('button', { class: `tab ${k === tab ? 'active' : ''}`, onclick: () => { g.audio.play('click'); this.open(k); } }, t(k))));
    const body = el('div', { class: 'collection-body' });
    if (tab === 'creatures') this._creatures(body);
    else if (tab === 'evolutions') this._evolutions(body);
    else this._achievements(body);
    this.node.append(el('div', { class: 'panel collection-panel' },
      el('div', { class: 'panel-head' }, el('h2', { text: t('collection') }), el('button', { class: 'btn btn-ghost btn-small', onclick: () => this.close() }, `✕`)),
      tabs, body));
    this.node.classList.add('visible');
  }
  _portrait(id, model, known) {
    const url = this.game.portraits.get(id, model, { silhouette: !known });
    return url ? el('img', { src: url, alt: '', class: 'portrait', loading: 'lazy' }) : el('div', { class: 'portrait placeholder', text: known ? '🐾' : '?' });
  }
  _creatures(body) {
    const meta = this.game.meta;
    const disc = new Set(meta.progression.discovered);
    const total = Object.keys(CREATURES).length;
    body.append(el('p', { class: 'muted', text: `${t('discovered')}: ${disc.size} / ${total}` }));
    for (const wid of Object.keys(WORLDS)) {
      const list = Object.values(CREATURES).filter((c) => c.worlds.includes(wid));
      const grid = el('div', { class: 'card-grid' });
      for (const c of list) {
        const known = disc.has(c.id);
        const eaten = meta.progression.eaten[c.id] || 0;
        grid.append(el('div', { class: `c-card cat-${c.category} ${known ? '' : 'unknown'}` },
          this._portrait(c.id, c.model, known),
          el('div', { class: 'c-name', text: known ? c.name : t('undiscovered') }),
          el('div', { class: 'c-cat', text: c.category.toUpperCase() }),
          known ? el('div', { class: 'c-desc', text: c.description }) : null,
          known ? el('div', { class: 'c-stats', text: `❤ ${c.health} ⚔ ${c.attack} 🛡 ${c.defense} · ${t('eatenTimes', { n: eaten })}` }) : null));
      }
      body.append(el('h3', { class: 'world-head', text: WORLDS[wid].name }), grid);
    }
  }
  _evolutions(body) {
    const unlocked = new Set(this.game.meta.progression.unlockedForms);
    const stages = [0, 1, 2, 3];
    for (const st of stages) {
      const grid = el('div', { class: 'card-grid evo-grid' });
      for (const f of Object.values(FORMS).filter((x) => x.stage === st)) {
        const known = unlocked.has(f.id);
        const ab = getAbility(f.activeAbility);
        grid.append(el('div', { class: `c-card evo-card ${known ? '' : 'unknown'}`, style: { '--el': ELEMENT_COLORS[f.element] } },
          this._portrait(`form:${f.id}`, f.model, known),
          el('div', { class: 'c-name', text: known ? f.name : '???' }),
          el('div', { class: 'c-cat', text: `${t('stage')} ${st} · ${f.element} · ${t('level')} ${f.requiredLevel}` }),
          known ? el('div', { class: 'c-desc', text: f.description }) : el('div', { class: 'c-desc', text: t('requires', { n: f.requiredLevel }) }),
          known && ab ? el('div', { class: 'c-ability', text: `${ab.icon} ${ab.name}: ${ab.description}` }) : null,
          known && f.passive ? el('div', { class: 'c-ability passive', text: `✦ ${f.passive.name}: ${f.passive.description}` }) : null));
      }
      body.append(el('h3', { class: 'world-head', text: st === 0 ? 'Origin' : st === 3 ? `${t('apex')} (Lv 20)` : `${t('stage')} ${st} (Lv ${st === 1 ? 5 : 12})` }), grid);
    }
  }
  _achievements(body) {
    const got = this.game.meta.achievements;
    const grid = el('div', { class: 'ach-grid' });
    for (const a of ACHIEVEMENTS) {
      const has = !!got[a.id];
      grid.append(el('div', { class: `ach ${has ? 'got' : ''}` }, el('div', { class: 'ach-icon', text: has ? a.icon : '🔒' }), el('div', {}, el('div', { class: 'ach-name', text: a.name }), el('div', { class: 'ach-desc', text: a.description }))));
    }
    body.append(el('p', { class: 'muted', text: `${Object.keys(got).length} / ${ACHIEVEMENTS.length}` }), grid);
  }
  close() {
    this.game.audio.play('click');
    this.node.classList.remove('visible');
  }
  get isOpen() {
    return this.node.classList.contains('visible');
  }
}
