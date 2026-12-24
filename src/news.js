/* What is new in Whitepen: said when it is ready, once after a bigger update, and whenever you ask in About. */
import { h } from './ui.js';
import { esc } from './page.js';
import NOTES from '../news.md';
import ART from './assets/news.svg';

/* “# 1.2.0”, then a line for each thing. What comes before the first full stop is said louder. */
export function told(text) {
  const L = String(text || '').split('\n').map((s) => s.replace(/^[-*]\s+/, '').trim()).filter(Boolean), v = /^#\s*v?(\d+\.\d+\.\d+)$/.exec(L[0] || '')?.[1];
  return { version: v || '', items: (v ? L.slice(1) : L).slice(0, 8).map((s) => { const i = s.search(/\.(\s|$)/) + 1; return i ? [s.slice(0, i), s.slice(i).trim()] : [s, '']; }) };
}
const own = told(NOTES), big = (v) => String(v).split('.').slice(0, 2).join('.');
export const short = (v) => String(v).replace(/^(\d+\.\d+)\.0$/, '$1');
/* A small fix comes in without a word. */
export const worthSaying = (from, now) => !!from && own.version === now && big(from) !== big(now) && own.items.length > 0;

export function whatsNew(app, coming) {
  if (app.root.querySelector('dialog[open]')) return; const n = coming ? { ...told(coming.notes), version: coming.version } : own;
  const d = h(`<dialog class="fb news" aria-labelledby="nw-t"><div class="send">${coming ? '' : `<div class="news-art">${ART}</div>`}<div class="words"><header><h2 id="nw-t">What’s new</h2><span class="num">Version ${esc(short(n.version))}</span></header>
    ${n.items.length ? `<ul>${n.items.map(([a, b]) => `<li><b>${esc(a)}</b>${b ? ` ${esc(b)}` : ''}</li>`).join('')}</ul>` : '<p>Small fixes.</p>'}<div class="ways"><button type="button" class="first">Carry on</button></div></div></div></dialog>`);
  const go = d.querySelector('.first'); go.onclick = () => d.close(); d.onclose = () => d.remove(); d.onkeydown = (e) => e.stopPropagation(); d.onclick = (e) => { if (e.target === d) d.close(); };
  app.root.append(d); d.showModal(); go.focus({ preventScroll: true });
}
