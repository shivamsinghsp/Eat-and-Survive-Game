import { el, clear, panelHeader } from './dom.js';
import { t } from '../core/I18n.js';

/** Settings: music/sfx volume, graphics quality, sensitivity, language, FPS, reset progress. */
export class SettingsScreen {
  constructor(root, game) {
    this.game = game;
    this.node = el('div', { class: 'modal' });
    root.appendChild(this.node);
  }
  open() {
    const g = this.game;
    const s = g.meta.settings;
    clear(this.node);
    const slider = (key, label, min, max, step) => {
      const val = el('span', { class: 'slider-val', text: key === 'sensitivity' ? s[key].toFixed(1) : `${Math.round(s[key] * 100)}%` });
      const input = el('input', { type: 'range', min, max, step, value: s[key], 'aria-label': label });
      input.addEventListener('input', () => {
        const v = Number(input.value);
        val.textContent = key === 'sensitivity' ? v.toFixed(1) : `${Math.round(v * 100)}%`;
        g.applySettings({ [key]: v });
      });
      return el('label', { class: 'setting' }, el('span', { text: label }), el('div', { class: 'slider-wrap' }, input, val));
    };
    const select = (key, label, options) => {
      const sel = el('select', { 'aria-label': label }, options.map(([v, l]) => el('option', { value: v, text: l, selected: s[key] === v })));
      sel.addEventListener('change', () => {
        g.applySettings({ [key]: sel.value });
        if (key === 'language') this.open();
      });
      return el('label', { class: 'setting' }, el('span', { text: label }), sel);
    };
    const fps = el('input', { type: 'checkbox', checked: s.showFps });
    fps.addEventListener('change', () => g.applySettings({ showFps: fps.checked }));
    this.node.append(el('div', { class: 'panel settings-panel' },
      panelHeader(t('settings'), () => this.close(), t('back')),
      slider('musicVolume', t('musicVolume'), 0, 1, 0.05),
      slider('sfxVolume', t('sfxVolume'), 0, 1, 0.05),
      select('quality', t('quality'), [['auto', t('auto')], ['low', t('low')], ['medium', t('medium')], ['high', t('high')]]),
      slider('sensitivity', t('sensitivity'), 0.5, 2, 0.1),
      select('language', t('language'), [['en', 'English'], ['es', 'Español'], ['fr', 'Français']]),
      el('label', { class: 'setting checkbox' }, el('span', { text: t('showFps') }), fps),
      el('div', { class: 'row space' },
        el('button', { class: 'btn btn-danger btn-small', onclick: async () => {
          const ok = await g.ui.confirm.open(t('resetConfirm'), { confirmText: t('reset'), danger: true });
          if (ok) g.resetProgress();
        } }, `🗑 ${t('resetProgress')}`),
        el('button', { class: 'btn btn-primary', onclick: () => this.close() }, t('back')))));
    this.node.classList.add('visible');
  }
  close() {
    this.game.audio.play('click');
    this.node.classList.remove('visible');
    this.game.save.saveNow();
    this.game.ui.refresh();
  }
  get isOpen() {
    return this.node.classList.contains('visible');
  }
}
