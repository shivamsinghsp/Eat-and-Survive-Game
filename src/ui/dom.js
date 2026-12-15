// Tiny DOM helpers (no framework).
export function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return e;
}

/** Sticky panel header: ← Back button + title (+ optional extra node). Always reachable while scrolling. */
export function panelHeader(title, onBack, backLabel = 'Back', extra = null) {
  return el('div', { class: 'panel-head sticky' },
    el('button', { class: 'btn btn-ghost btn-small back-btn', 'aria-label': backLabel, onclick: onBack }, `← ${backLabel}`),
    el('h2', { text: title }),
    extra || el('span', { class: 'head-spacer' }));
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function fmtTime(sec) {
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function hex(c) {
  return `#${c.toString(16).padStart(6, '0')}`;
}

export const ELEMENT_COLORS = { neutral: '#3fd6b0', fire: '#ff6b2d', nature: '#5cd65c', shadow: '#9b5cff' };
