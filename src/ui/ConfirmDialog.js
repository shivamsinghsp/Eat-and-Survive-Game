import { el } from './dom.js';
import { t } from '../core/I18n.js';

/** Modal confirmation used for evolution choices and progress reset (prevents accidental actions). */
export class ConfirmDialog {
  constructor(root, audio) {
    this.audio = audio;
    this.node = el('div', { class: 'modal confirm-modal' });
    root.appendChild(this.node);
  }
  open(message, { confirmText = t('confirm'), danger = false } = {}) {
    return new Promise((resolve) => {
      const close = (v) => {
        this.node.classList.remove('visible');
        this.audio?.play('click');
        document.removeEventListener('keydown', onKey, true);
        resolve(v);
      };
      const onKey = (e) => {
        if (e.code === 'Escape') {
          e.stopPropagation();
          close(false);
        }
        if (e.code === 'Enter') close(true);
      };
      this.node.innerHTML = '';
      this.node.append(
        el('div', { class: 'panel confirm-panel' },
          el('p', { class: 'confirm-text', text: message }),
          el('div', { class: 'row' },
            el('button', { class: 'btn btn-ghost', text: t('cancel'), onclick: () => close(false) }),
            el('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, text: confirmText, onclick: () => close(true) })))
      );
      this.node.classList.add('visible');
      document.addEventListener('keydown', onKey, true);
    });
  }
}
