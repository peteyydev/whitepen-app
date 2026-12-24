import { esc } from './page.js';

const svg = (d) => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  select: svg('<path d="M5 3.5 15.5 9l-4.6 1.5L8.6 15 5 3.5Z"/>'),
  pen: svg('<path d="M4 16l.9-3.4L13.2 4.300a1.700 1.700 0 0 1 2.500 2.500L7.400 15.100 4 16Z"/><path d="m11.800 5.700 2.500 2.500"/>'),
  text: svg('<path d="M4.500 6V4.500h11V6M10 4.500v11M8 15.500h4"/>'),
  line: svg('<path d="M4 16 16 4"/>'),
  arrow: svg('<path d="M4 16 16 4M8.500 4H16v7.500"/>'),
  rect: svg('<rect x="3.500" y="5" width="13" height="10" rx=".5"/>'),
  diamond: svg('<path d="M10 3.500 16.500 10 10 16.500 3.500 10Z"/>'),
  ellipse: svg('<ellipse cx="10" cy="10" rx="6.800" ry="5.600"/>'),
  image: svg('<rect x="3" y="4" width="14" height="12" rx=".5"/><path d="m3.500 14 4-4 3 3 2.500-2.500 3.500 3.500"/><circle cx="12.800" cy="7.500" r="1.100"/>'),
  eraser: svg('<path d="m7.500 16-3.800-3.800a1.200 1.200 0 0 1 0-1.700l6.800-6.800a1.200 1.200 0 0 1 1.700 0l4.100 4.100a1.200 1.200 0 0 1 0 1.700L9.800 16H7.500ZM7 7.200l5.800 5.800M9.800 16H16"/>'),
  redo: svg('<path d="M13 4.500 16.500 8 13 11.500M16 8H8.500a4 4 0 0 0 0 8H12"/>'),
  undo: svg('<path d="M7 4.500 3.500 8 7 11.500M4 8h7.500a4 4 0 0 1 0 8H8"/>'),
  more: svg('<path d="M4.500 10h.01M10 10h.01M15.500 10h.01" stroke-width="2.200"/>'),
};
/* What closes leaves from wherever it is, stops catching clicks at once, and can be called back until it is gone. Something with no transition just goes. */
export const lasts = (n) => Math.max(0, ...getComputedStyle(n).transitionDuration.split(',').map(parseFloat)) * 1000;
export function sendOff(n) { if (!n || 'out' in n.dataset) return; const ms = lasts(n); if (ms < 5) return n.remove(); n.dataset.out = ''; n.inert = true; n.going = setTimeout(() => n.remove(), ms + 20); }
export function callBack(n) { clearTimeout(n.going); delete n.dataset.out; n.inert = false; }
/** @param {string} html @returns {any} */
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

/* A Mac, or a computer with Windows. What it calls itself, and where you look at files on it. */
export const mac = /mac/i.test(navigator.userAgent), COMPUTER = mac ? 'Mac' : 'computer', FILES = mac ? 'Finder' : 'File Explorer';
/* Keys the way this computer writes them. */
export const combo = (s) => (mac ? s : s.replace('⇧', 'Shift ').replace('⌘', 'Ctrl ').replace('↩', 'Enter').replace('⌫', 'Del').replace(/(Shift )(Ctrl )/, '$2$1').replace(/ +/g, ' '));

/* And as caps to press: one for each thing you press at once, read out in words. */
const SAY = { '⌘': mac ? 'Command ' : 'Control ', '⇧': 'Shift ', '⌥': 'Option ', '⌃': 'Control ', '↩': mac ? 'Return' : 'Enter', '→': 'Right arrow', '?': 'Question mark', '[': 'Left bracket', ']': 'Right bracket', ',': 'Comma', '+': 'Plus', '−': 'Minus' };
export const caps = (L) => `<span class="keycaps"><span class="sr">${L.map((k) => [...k].map((c) => SAY[c] || esc(c)).join('')).join(', ')}</span>${L.map((k) => `<kbd aria-hidden="true">${esc(combo(k).trim())}</kbd>`).join('')}</span>`;

/* A card on a dimmed desk goes when you press the desk. Not when a press that began on the card ends there. */
export function aside(n, close) { let on = false; n.addEventListener('pointerdown', (e) => { on = e.target === n; }); n.addEventListener('click', (e) => { if (on && e.target === n) close(); }); }
export const CROSS = '<svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8"/></svg>';

/* Return and Escape belong to the keyboard while it is still putting a word together, as it does for Japanese. */
export const ime = (e) => e.isComposing || e.keyCode === 229;

/* A notice leaves by itself, but only counts the time you could have read it: not while you point at it, are on its button, or are somewhere else. */
export function linger(n, ms) {
  let /** @type {any} */ t = 0, left = ms, at; const why = new Set();
  const go = () => { if (t || why.size) return; at = performance.now(); t = setTimeout(end, left); };
  const wait = (r, on) => { if (!on) { why.delete(r); return go(); } why.add(r); if (t) { clearTimeout(t); t = 0; left -= performance.now() - at; } };
  const seen = () => (n.isConnected ? wait('away', document.hidden) : document.removeEventListener('visibilitychange', seen));
  const end = () => { clearTimeout(t); document.removeEventListener('visibilitychange', seen); sendOff(n); };
  n.onpointerenter = () => wait('over', true); n.onpointerleave = () => wait('over', false); n.addEventListener('focusin', () => wait('keys', true)); n.addEventListener('focusout', () => wait('keys', false));
  document.addEventListener('visibilitychange', seen); seen(); return end;
}
export function toast(root, msg) {
  root.querySelectorAll('.toast').forEach((x) => x.remove());
  const n = h(`<div class="toast" role="status"><span>${esc(msg)}</span></div>`);
  root.append(n); linger(n, 6000);
}

/* One list of things to do, under what it is about. Point, or use the arrow keys. */
/** @param {any} app @param {{ of: string, label: string, cls?: string, x: number, y: number, back?: any, byMore?: boolean, items: any[] }} what */
export function popup(app, { of, label, cls = '', x, y, back, byMore, items }) {
  const old = app.root.querySelector('.menu'); if (old?.of === of && byMore) return 'out' in old.dataset ? old.open() : old.shut(true); old?.shut?.(); old?.remove();
  const m = h(`<div class="menu ${cls}" role="menu" aria-label="${esc(label)}"></div>`), r = app.root.getBoundingClientRect(); app.root.append(m); m.of = of;
  const all = () => [...m.querySelectorAll('button:not(:disabled), input')];
  /* The same list with other things in it, so choosing where to move something does not open a second one. */
  /* With a title, the things are colours: a row of spots, and the name of the one you are on beside the title. */
  m.fill = (L, title) => {
    m.classList.toggle('dyes', !!title); if (title) m.setAttribute('aria-label', title);
    m.replaceChildren(...(title ? [h(`<p aria-hidden="true">${title}</p>`)] : []), ...L.map((i) => { if (i === '-') return h('<hr role="separator">'); const n = h(`<button type="button" role="menuitem${i.on === undefined ? '' : 'radio'}"${i.on === undefined ? '' : ` aria-checked="${i.on}"`}${i.cls ? ` class="${i.cls}"` : ''}>${i.dot ? `<i class="dot c-${i.dot}"></i>` : ''}<span>${esc(i.name)}</span>${i.key ? `<kbd aria-hidden="true">${combo(i.key)}</kbd>` : ''}</button>`); n.disabled = !!i.off; n.onclick = () => { if (!i.keep) m.shut(); i.run(m, n); }; return n; }));
    const left = Math.max(8, Math.min(x - r.left, r.width - m.offsetWidth - 8)); m.style.left = left + 'px'; m.style.setProperty('--from', `${x - r.left - left + (byMore ? 12 : 0)}px`); const top = Math.max(8, Math.min(y - r.top, r.height - m.offsetHeight - 8)); m.style.top = top + 'px'; m.style.setProperty('--drop', `${Math.max(0, y - r.top - top)}px`);
  };
  const close = m.shut = (/** @type {boolean} */ focus = false) => { back?.removeAttribute('aria-expanded'); sendOff(m); removeEventListener('pointerdown', out, true); if (focus) back?.focus(); };
  /* The button that opened it closes it too, so a press there is left for its own click. */
  const out = (e) => { if (!m.contains(e.target) && !(byMore && back.contains(e.target))) close(); };
  m.open = () => { callBack(m); if (byMore) back.setAttribute('aria-expanded', 'true'); addEventListener('pointerdown', out, true); ('keyed' in app.root.dataset ? all()[0] : m).focus({ preventScroll: true }); };
  /* One thing is lit at a time, whether you got there with the keys or by pointing. */
  m.tabIndex = -1; m.onpointermove = (e) => { const b = e.target.closest('button'); if (e.pointerType === 'mouse' && b && b !== document.activeElement && document.activeElement?.tagName !== 'INPUT') b.focus({ preventScroll: true }); };
  m.onpointerleave = () => { if (m.contains(document.activeElement) && document.activeElement.tagName !== 'INPUT') m.focus({ preventScroll: true }); };
  let typed = '', since = 0;
  m.onkeydown = (e) => {
    e.stopPropagation(); if (ime(e)) return; app.root.dataset.keyed = ''; const row = m.classList.contains('dyes'), L = all(), i = L.indexOf(document.activeElement), put = (n) => { e.preventDefault(); n?.focus(); }, field = e.target.matches('input');
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(true); }
    if (e.key === 'ArrowDown' || (row && e.key === 'ArrowRight')) put(L[(i + 1) % L.length]); if (e.key === 'ArrowUp' || (row && e.key === 'ArrowLeft')) put(L[(Math.max(i, 0) - 1 + L.length) % L.length]);
    if (e.key === 'Home' && !field) put(L[0]); if (e.key === 'End' && !field) put(L.at(-1));
    /* Type the start of a name to go to it. The same letter again is the next one. */
    if (!field && e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) { typed = e.timeStamp - since > 1000 ? '' : typed; since = e.timeStamp; const c = e.key.toLowerCase(); typed = typed === c ? c : typed + c; const from = typed.length === 1 ? i + 1 : Math.max(i, 0), n = [...L.slice(from), ...L.slice(0, from)].find((b) => b.textContent.toLowerCase().startsWith(typed)); put(n); }
  };
  m.fill(items); m.open(); return m;
}
