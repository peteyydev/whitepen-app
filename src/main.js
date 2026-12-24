import './style.css';
import './covers.css';
import './home.css';
import './more.css';
import './draw.css';
import { store, tune, bookById } from './store.js';
import { load, touch, news, settled, onTrouble, first, disk } from './save.js';
import { lastOf } from './project.js';
import { h, ime, mac } from './ui.js';
import { esc, inkwells } from './page.js';
import { Blueprint } from './blueprint.js';
import { order } from './home.js';
import { theme, quick, prefs, showFiles } from './more.js';
import { everything } from './out.js';
import { feedback } from './feedback.js';
import { whatsNew, worthSaying } from './news.js';
import { look, onRead } from './read.js';

const root = document.documentElement; let app = null, held = false;
/* The look, as it was settled on. */
document.body.append(h(inkwells())); tune.pace = 100 / 85; root.toggleAttribute('data-full', disk.full); root.toggleAttribute('data-pc', !mac); root.toggleAttribute('data-fresh', disk.fresh);
for (const [k, v] of Object.entries({ '--rule-a': '30%', '--glow': 0.6, '--ink-w': 2.3, '--ink-t': 2.3, '--note': 27, '--c-blue': '#2448c8' })) root.style.setProperty(k, String(v));

/* Said only when something is wrong, and it stays until it is put right. */
function warn(t) {
  document.querySelector('.warn')?.remove(); if (!t || !app) return;
  const n = h(`<div class="warn" role="alert"><span>${esc(t.text)}</span><button type="button">${t.act}</button></div>`); n.lastChild.onclick = () => t.run(); n.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); }; app.root.append(n);
}
addEventListener('keydown', (e) => { if (ime(e)) return; if (held || app?.onKey(e)) e.preventDefault(); });

/* ---- What the menus ask for ---- */
const asked = () => app.root.querySelector('dialog[open]'), typing = () => document.activeElement?.matches?.('input, textarea, [contenteditable]');
/* The page knows what its own keys do, so a menu presses the key. */
const press = (key, code, more) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, metaKey: true, bubbles: true, cancelable: true, ...more }));
const home = (v, page) => { if (app.book) { app.close(); app.settle(); } if (page) app.home.page = page; app.home.go(v); };
/* A folder from Finder. What you have is put away first, then all of it is read again with the new one among it. */
async function openFile(at) { if (app.book) { app.close(); app.settle(); } if (!await settled()) return; await load(); look(); home('all'); const b = bookById(await disk.idAt(at)); if (b) app.home.open(b); }
const ALWAYS = {
  full: (v) => { root.toggleAttribute('data-full', v); app.size(); }, flush: () => settled(), show: () => {}, update: (u) => app.home.update(u),
  leaving: async () => { app.editor.stopTyping(); disk.flushed(await settled()); },
  undo: () => (typing() ? document.execCommand('undo') : asked() || press('z', 'KeyZ')), redo: () => (typing() ? document.execCommand('redo') : asked() || press('z', 'KeyZ', { shiftKey: true })), pickall: () => (typing() ? document.execCommand('selectAll') : asked() || press('a', 'KeyA')),
  quick: () => { if (!app.hello?.playing && !app.root.querySelector('.quick')) quick(app); },
};
const DO = {
  about: () => home('settings', 'about'), settings: () => home('settings', 'general'), keys: () => (app.book ? app.keyTo(true) : home('settings', 'keys')),
  sheet: () => { const b = lastOf(order()); if (app.book) app.newSheet(); else if (b) app.home.starters(b); else app.newBook(); }, newfolder: () => { if (app.book) { app.close(); app.settle(); } app.newBook(); },
  feedback: () => feedback(app), updates: () => { home('settings', 'about'); app.home.box.querySelector('[data-act=check]')?.click(); }, bring: () => home('bring'), send: () => app.send(true), export: () => { home('settings', 'saving'); app.home.box.querySelector('[data-act=export]').click(); }, finder: () => showFiles(app),
  /* From a sheet you found, back to what else was found. */
  find: () => { const q = app.seek?.said; home('all'); const f = app.home.find; if (q) { f.value = q; f.oninput(); } f.focus(); f.select(); }, home: () => home('all'), spread: () => app.spread(), in: () => app.zoomBy(true), out: () => app.zoomBy(false), fit: () => (app.over ? app.pick(app.set.at) : app.fit()), paper: () => app.papers(), lights: () => app.lights(), folder: openFile,
};
disk.on((what, arg) => {
  if (!app) return; if (ALWAYS[what]) return ALWAYS[what](arg); if (asked() || held) return;
  /* The welcome has the window to itself, unless you opened a folder. Then that is what you came for. */
  if (app.hello?.playing) { if (what !== 'folder') return; app.hello.end(); }
  app.root.querySelector('.menu')?.shut?.(); app.starting?.(); if (what !== 'lights') app.sender?.close(); app.root.dataset.keyed = ''; DO[what]?.(arg);
});

/* Windows draws its own buttons over the top corner. They are told what is behind them, or they would be black on black. */
const hex = (c) => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return '#' + [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join(''); };
let framed = '';
function frame() {
  const open = 'open' in app.root.dataset, n = app.root.querySelector(open ? '.strap' : '.shelf'), ink = app.hello?.playing ? '#ffffff' : hex(getComputedStyle(n).getPropertyValue('--text').trim() || '#121826'), tall = open ? parseInt(root.style.getPropertyValue('--bar'), 10) : 36;
  if (framed !== (framed = ink + tall)) disk.frame(ink, tall);
}

/* You come back, and something else may have changed your folders. Only looked for when nothing of yours is open. */
const idle = () => app && !app.book && !app.q && !app.hello && !app.carry.li && ['all', 'recent', 'settings', 'deleted'].includes(app.home.was) && !app.root.querySelector('dialog, .menu, .press, .rename') && !app.home.q;
addEventListener('focus', async () => { if (await news(idle, (v) => { held = v; app.root.inert = v; })) { app.home.draw(); look(); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (app && prefs.theme === 'system') theme(app); });

store.touch = () => { touch(); look(); }; onRead(() => { app?.home.heard(); if (app?.book) app.editor.drawSel(); }); onTrouble(warn);
Promise.allSettled([document.fonts.load('20px "Architects Daughter"'), document.fonts.load('500 14px "Instrument Sans"'), document.fonts.load('20px "Whitepen Boxes"', '☐'), load()]).then((r) => {
  r.filter((x) => x.status === 'rejected').forEach((x) => console.error(x.reason));
  const el = document.createElement('main'); el.className = 'app'; document.getElementById('stage').replaceChildren(el); app = new Blueprint(el); app.start(); window.__app = app;
  new MutationObserver(() => disk.at('open' in el.dataset)).observe(el, { attributeFilter: ['data-open'] });
  if (!mac) { frame(); new MutationObserver(frame).observe(root, { subtree: true, attributeFilter: ['data-open', 'data-dark', 'data-side', 'data-step', 'data-fresh'] }); }
  onTrouble(warn); if (first) app.welcome(); else delete root.dataset.fresh; disk.ready(); look(); if (disk.update) app.home.update(disk.update); if (!first && worthSaying(disk.from, disk.version)) whatsNew(app);
});
