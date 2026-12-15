import { el } from './dom.js';

/** Queued toast notifications and big centre banners. */
export class Toasts {
  constructor(root) {
    this.box = el('div', { class: 'toasts' });
    this.banner = el('div', { class: 'banner' });
    root.append(this.box, this.banner);
    this.bannerTimer = null;
  }
  show(text, { icon = '', kind = 'info', ms = 2600 } = {}) {
    const max = window.innerWidth <= 640 ? 2 : 4;
    while (this.box.children.length >= max) this.box.firstChild.remove();
    const t = el('div', { class: `toast toast-${kind}` }, icon ? el('span', { class: 'toast-icon', text: icon }) : null, el('span', { text }));
    this.box.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => {
      t.classList.remove('in');
      setTimeout(() => t.remove(), 400);
    }, ms);
  }
  big(title, sub = '', color = '#fff', ms = 2200) {
    this.banner.innerHTML = '';
    this.banner.append(el('div', { class: 'banner-title', text: title, style: { color } }));
    if (sub) this.banner.append(el('div', { class: 'banner-sub', text: sub })); // never append null (renders the text "null")
    this.banner.classList.remove('in');
    void this.banner.offsetWidth;
    this.banner.classList.add('in');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('in'), ms);
  }
  clear() {
    this.box.innerHTML = '';
    this.banner.classList.remove('in');
  }
}
