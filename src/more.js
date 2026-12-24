/* The rest of home: settings, what you deleted, earlier copies of a sheet, bringing things in, and a quick note. */
import { h, popup, ime, lasts, caps, combo, mac, COMPUTER, FILES } from './ui.js';
import { nothing, ART } from './nothing.js';
import { esc } from './page.js';
import { store, COLORS, tune, uid, bookById, addBook, removeBook, commit } from './store.js';
import { setOf, plural, proof, caption, paintAll, restore, blank, lastOf } from './project.js';
import { GROUPS, coverOf, inkOf, fresh, folder, mini } from './covers.js';
import { PAPERS, corner, inks, paperOf, tiles } from './paper.js';
import { SHEET } from './content.js';
import { ago, bin, hold, copiesOf, settled, disk } from './save.js';
import { everything } from './out.js';
import { feedback } from './feedback.js';
import { whatsNew, short } from './news.js';
import { openPdf, leafOf, wordsOf, asUrl, papery, placed, titled, pageName, LONG } from './pdf.js';
import ICON_L from './assets/icon-light.svg';
import ICON_D from './assets/icon-dark.svg';

const ic = (d, s = 18) => `<svg viewBox="0 0 18 18" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
export const IC = {
  bin: 'M3 5h12M7 5V3h4v2M4.5 5l.7 10h7.6l.7-10M7.5 8v4.5M10.5 8v4.5', set: 'M3 5.5h6M13 5.5h2M3 12.5h2M9 12.5h6M11 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 10.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', back: 'M11 4 6 9l5 5',
  gen: 'M9 3v12M3 9h12M5 5l8 8M13 5l-8 8', look: 'M9 3.5c-4 0-6.5 5.5-6.5 5.5S5 14.5 9 14.5 15.5 9 15.5 9 13 3.5 9 3.5ZM9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z', pen: 'M3 15l1-4 7.5-7.5 3 3L7 14l-4 1ZM10 5l3 3', page: 'M4.5 2.5h6l3 3v10h-9zM10.5 2.5v3h3',
  keys: 'M2.5 5h13v8h-13zM5 7.7h.1M7.7 7.7h.1M10.3 7.7h.1M13 7.7h.1M6 10.5h6', save: 'M9 3v7.5M6 7.7l3 3 3-3M3 12v3h12v-3', say: 'M3 4.5h12v8H8.5l-3 2.5v-2.5H3zM6 7.5h6M6 9.8h3.5', info: 'M9 2.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM9 8.3v4M9 5.7v.1',
  mix: 'M2.5 5.5h2.7l6 7h4M2.5 12.5h2.7l1.6-1.9M9.7 7.3l1.5-1.8h4M13.4 3.5l2 2-2 2M13.4 10.5l2 2-2 2', chev: 'M5 7.5l4 4 4-4', cross: 'M5 5l8 8M13 5l-8 8', undo: 'M6.5 4 3.5 7l3 3M4 7h7a3.5 3.5 0 0 1 0 7H8.5', pencil: 'M3.5 14.5l.8-3.2 7.2-7.2 2.4 2.4-7.2 7.2-3.2.8ZM10.2 5.4l2.4 2.4',
};
export const icon = (k, s) => ic(IC[k], s);
const DAY = 864e5, KEEP = 30;
const val = (s) => (s === 'true' ? true : s === 'false' ? false : s !== '' && !isNaN(+s) ? +s : s);

/* ================= What you have chosen. Kept on this computer, apart from your folders. ================= */
const DEF = { opens: 'folders', quick: 'Ctrl+Alt+KeyN', into: '', ask: true, bar: false, theme: 'light', side: 'cool', size: 'm', point: true, left: true, calm: false, icon: 'light', thick: 1, tidy: true, hold: 450, color: 'blue', paper: 'crosses', mail: '' };
export { bin };
export const prefs = { ...DEF, ...disk.prefs };
/* Whether the computer let Whitepen have the quick note keys. Another app may have them already. */
let keyOk = disk.quickOk;
export const keep = async () => { const r = await disk.setPrefs({ ...prefs }); if (!r.error) keyOk = r.quickOk; };
const SIDES = { cool: ['#dce3ef', 'Cool blue'], white: ['#f9fafc', 'White'], blue: ['#13296a', 'Navy'], green: ['#0f3d2b', 'Forest'], plum: ['#4a1f45', 'Plum'], ink: ['#1b1c21', 'Ink'] };
const THICK = [1.5, 2.3, 3.2, 4.5], NIB = ['fine', 'medium', 'bold', 'heavy'];
/* Everything that shows straight away. */
export function dress(app) {
  const r = app.root, d = document.documentElement; r.dataset.side = prefs.side; r.dataset.size = prefs.size;
  r.toggleAttribute('data-calm', prefs.calm); d.toggleAttribute('data-calm', prefs.calm);
  tune.hold = prefs.tidy ? prefs.hold : 1e9;
}
export function theme(app) { const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); if (dark !== 'dark' in app.root.dataset) app.lights(); }
/* The quick note key, the way this computer writes it. */
const MOD = mac ? { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Meta: '⌘' } : { Ctrl: 'Ctrl', Alt: 'Alt', Shift: 'Shift', Meta: 'Win' };
export const sig = (e) => [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.code].filter(Boolean).join('+');
const NAMED = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '−', Equal: '=', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: '’', Backquote: '`', Backslash: '\\', Enter: '↩' };
const keysOf = (s) => s.split('+').map((k) => MOD[k] || NAMED[k] || k.replace(/^Key|^Digit/, ''));
/* Where quick notes go: the folder you chose, or one called Notes. */
export const intoBook = () => bookById(prefs.into) || store.books.find((b) => b.name === 'Notes');

/* ================= Settings ================= */
export const PAGES = { general: ['General', 'gen'], look: ['Look', 'look'], pen: ['Pen', 'pen'], paper: ['Paper', 'page'], keys: ['Shortcuts', 'keys'], saving: ['Saving', 'save'], about: ['About', 'info'] };
export const setNav = () => `<div class="setnav"><button type="button" class="row" data-act="home">${icon('back')}<span>Back to folders</span><kbd aria-hidden="true">Esc</kbd></button><h2>Settings</h2>${Object.entries(PAGES).map(([k, [n, i]]) => `<button type="button" class="row" data-page="${k}">${icon(i)}<span>${n}</span></button>`).join('')}</div>`;

const on = (k, v) => String(prefs[k] === v);
const seg = (k, L, label) => `<div class="seg" role="radiogroup" aria-label="${label}" data-pref="${k}">${L.map(([v, t, n]) => `<button type="button" role="radio" aria-checked="${on(k, v)}" data-v="${v}"${n ? ` aria-label="${n}"` : ''}>${t}</button>`).join('')}</div>`;
const tog = (k, label) => `<button type="button" class="tog" role="switch" aria-checked="${!!prefs[k]}" aria-label="${label}" data-pref="${k}"></button>`;
const slide = (k, min, max, step, label) => `<input type="range" class="slide" min="${min}" max="${max}" step="${step}" value="${prefs[k]}" data-pref="${k}" aria-label="${label}" style="--v:${(prefs[k] - min) / (max - min)}">`;
const btn = (t, act, cls = 'plain') => `<button type="button" class="${cls}" data-act="${act}">${t}</button>`;
const line = (t, sub, c) => `<div class="srow"><div class="lt"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>${c}</div>`;
const pick = (b, name, act) => `<button type="button" class="pick" data-act="${act}" aria-haspopup="menu">${b ? mini(coverOf(b)) : mini('kraft')}<span>${esc(name)}</span>${icon('chev', 16)}</button>`;
const nib = (w) => `<svg width="34" height="18" viewBox="0 0 34 18" fill="none" aria-hidden="true"><path d="M5 12c4-7 7-7 10-2s7 4 14-4" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/></svg>`;
const mock = (dark) => `<span class="mk${dark ? ' dark' : ''}"><i class="sd"><b></b><b></b><b></b><b></b></i><i class="pg"><b class="bar"></b>${['boat', 'plan', 'walnut', 'gingham', 'denim', 'map'].map((f) => folder(f)).join('')}</i></span>`;
const svgUrl = (s) => `data:image/svg+xml,${encodeURIComponent(s)}`;
/** @type {any[][][]} */
const KEYS = [
  [['Drawing', [['Select', ['V']], ['Pen', ['P']], ['Text', ['T']], ['Eraser', ['E']], ['Line', ['L']], ['Arrow', ['A']], ['Rectangle', ['R']], ['Diamond', ['D']], ['Ellipse', ['O']], ['Picture', ['I']]]], ['Folders', [['Find', ['F']], ['Next one found, one before', ['⌘G', '⇧⌘G']], ['New folder', ['N']], ['Quick note', null], ['Settings', ['⌘,']]]]],
  [['Sheets', [['New sheet', ['N']], ['One back, one on', ['[', ']']], ['All the sheets', ['G']], ['Paper and colour', ['B']], ['Send a copy', ['⇧⌘E']]]], ['With something picked', [['Thicker, thinner', ['W', '⇧W']], ['Shading', ['H']], ['Solid, dashed, centre line', ['K']], ['Duplicate', ['⌘D']], ['To the front, to the back', ['⌘]', '⌘[']], ['Keep together', ['⌘G']]]], ['Anywhere', [['Lights off', ['⇧D']], ['Undo, redo', ['⌘Z', '⇧⌘Z']], ['This list', ['?']]]]],
];

function pageOf(H, p) {
  const nb = intoBook();
  if (p === 'general') return line('When Whitepen opens', 'Where you land each time.', seg('opens', [['folders', 'My folders'], ['last', 'The last sheet']], 'When Whitepen opens'))
    + line('Quick note', keyOk ? 'Write something down from any app, while Whitepen is running.' : 'Another app already uses these keys. Press Change to pick others.', `<span class="spair">${caps(keysOf(prefs.quick))}${btn('Change', 'quickkey')}</span>`)
    + line('Quick notes go in', 'You can move a note to another folder later.', pick(nb, nb ? nb.name : 'Notes', 'into'))
    + line('Ask before deleting a folder', 'Deleted things wait in Recently deleted for 30 days either way.', tog('ask', 'Ask before deleting a folder'))
    + (mac ? line('Keep Whitepen in the menu bar', 'For quick notes without the Dock.', tog('bar', 'Keep Whitepen in the menu bar')) : line('Keep Whitepen by the clock', 'So quick notes still work after you close the window.', tog('bar', 'Keep Whitepen by the clock')));
  if (p === 'look') return `<div class="looks3" role="radiogroup" aria-label="Light or dark" data-pref="theme">${[['light', 'Light', mock()], ['dark', 'Dark', mock(1)], ['system', `Same as my ${COMPUTER}`, `<span class="halves">${mock()}${mock(1)}</span>`]].map(([v, t, m]) => `<button type="button" role="radio" aria-checked="${on('theme', v)}" data-v="${v}"><span class="shot">${m}</span><span>${t}</span></button>`).join('')}</div>`
    + line('Sidebar colour', 'The paper your folder list is written on.', `<div class="swatches" role="radiogroup" aria-label="Sidebar colour" data-pref="side">${Object.entries(SIDES).map(([k, [c, n]]) => `<button type="button" role="radio" aria-checked="${on('side', k)}" data-v="${k}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join('')}</div>`)
    + line('Folder size', '', seg('size', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], 'Folder size'))
    + line('Open folders when I point at them', 'Shows the sheets inside.', tog('point', 'Open folders when I point at them'))
    + line('Show where I left off', 'Your last four sheets, under your folders.', tog('left', 'Show where I left off'))
    + line('Less movement', `Things fade in place. Always on if your ${COMPUTER} asks for it.`, tog('calm', 'Less movement'))
    + (!mac ? '' : line('App icon', '', `<div class="icons" role="radiogroup" aria-label="App icon" data-pref="icon">${[['light', ICON_L, 'Blue'], ['dark', ICON_D, 'Black']].map(([v, s, n]) => `<button type="button" role="radio" aria-checked="${on('icon', v)}" data-v="${v}" aria-label="${n}"><img src="${svgUrl(s)}" alt="" width="40" height="40"></button>`).join('')}</div>`));
  if (p === 'pen') return `<div class="try c-${prefs.color}"><canvas></canvas><svg class="eg" viewBox="0 0 280 120" width="280" height="120" fill="none" stroke="#fff" stroke-linecap="round" aria-hidden="true"><path d="M74 20c-34-10-66 12-66 42s28 46 58 42 46-30 40-54-22-34-44-32" stroke-dasharray="1 7" stroke-opacity=".65" stroke-width="2.2"/><path d="M136 60h26m-8-7 8 7-8 7" stroke-width="2.6"/><circle cx="232" cy="60" r="46" stroke-width="3.2"/></svg><span class="hint l">draw here to try it</span><span class="hint r">hold still, it tidies up</span></div>`
    + line('Thickness', 'What the pen starts with each time you open Whitepen.', seg('thick', THICK.map((w, i) => [i, nib(w * 1.3), ['Fine', 'Medium', 'Bold', 'Heavy'][i]]), 'Thickness'))
    + line('Tidy shapes when I hold still', 'A rough circle becomes a clean one.', tog('tidy', 'Tidy shapes when I hold still'))
    + line('How long to hold', '', `<span class="spair"><output>${(prefs.hold / 1000).toFixed(2)} seconds</output>${slide('hold', 250, 900, 25, 'How long to hold')}</span>`);
  if (p === 'paper') return `<div class="card"><span class="sample tile c-${prefs.color}">${corner(prefs.paper)}<span>a new sheet</span></span><div class="lt"><b>New sheets start like this</b><span>Change any single sheet while you draw by pressing B. These are only where new ones begin.</span></div></div>`
    + line('Sheet colour', '', `<fieldset class="hues"><legend class="sr">Sheet colour</legend><div class="inks">${inks(prefs.color, 'color')}</div></fieldset>`)
    + line('Paper', 'Crosses, grid, dots, lines, isometric or plain.', `<fieldset class="papers-of c-${prefs.color}"><legend class="sr">Paper</legend><div class="patterns">${tiles(prefs.paper, 'paper')}</div></fieldset>`);
  if (p === 'keys') return `<div class="keys">${KEYS.map((col) => `<div>${col.map(([t, L]) => `<section><h3>${t}</h3>${L.map(([n, k]) => `<p><span>${n}</span>${caps(k || keysOf(prefs.quick))}</p>`).join('')}</section>`).join('')}</div>`).join('')}</div><p class="foot-note">Press ? while drawing to see these over your sheet.</p>`;
  if (p === 'saving') {
    const n = store.books.reduce((a, b) => a + setOf(b).sheets.length, 0), t = Math.max(0, ...store.books.flatMap((b) => setOf(b).sheets.map((s) => s.t || 0)));
    return `<div class="card">${folder('blue')}<div class="lt"><b>Everything is saved</b><span class="num">${plural(store.books.length).replace('sheet', 'folder')} and ${plural(n)}.${t ? ` Last change ${ago(t).toLowerCase()}.` : ''}</span></div>${btn(`Show in ${FILES}`, 'finder', 'white')}</div>`
      + line('Where it is kept', '<span class="place"></span>', btn('Move…', 'move'))
      + line('Go back in time', 'Earlier copies of every sheet, for 30 days.', btn('See copies', 'copies'))
      + line('Bring things in', 'PDFs, pictures and Excalidraw drawings.', btn('Import…', 'import'))
      + line('Take everything with you', 'A PDF for each folder, or a picture of each sheet.', `<button type="button" class="plain" data-act="export" aria-haspopup="menu">Export all…</button>`);
  }
  return `<div class="about"><img src="${svgUrl(ICON_L)}" alt="" width="112" height="112"><h2>Whitepen</h2><span class="num">Version ${esc(disk.version)}</span><p>One white pen on coloured paper.</p><div class="spair">${disk.updates ? btn('Check for updates', 'check') : ''}${btn('What’s new', 'news')}</div><p class="upd-said" role="status"></p><div class="links"><button type="button" class="link" data-act="feedback">Send feedback</button><button type="button" class="link" data-act="keys">Shortcuts</button></div><small>Your sheets live on your ${COMPUTER}. They never leave it unless you send them.</small></div>`;
}

export async function showFiles(app) { if ((await disk.finder())?.error) app.say('Your Whitepen folder can’t be found right now.'); }
async function moveFiles(app, H) {
  if (!await settled()) return app.say('Your last change isn’t saved yet, so nothing was moved.');
  const r = await disk.move(); if (r.canceled) return; if (r.used) return location.reload();
  if (r.error) return app.say({ TAKEN: 'Something else called Whitepen is there already. Pick another place.', INSIDE: 'That is inside the folder being moved. Pick another place.', ENOSPC: 'There isn’t enough room there. Nothing was moved.' }[r.error.code] || 'That couldn’t be done. Nothing was moved.');
  H.draw(); app.say('Your folders are in their new place.');
}
/* Asked for, so it always says something back. */
async function check(b, said) {
  if (b.ariaDisabled === 'true') return; b.ariaDisabled = 'true'; said.textContent = 'Looking…'; const r = await disk.check(); b.ariaDisabled = null;
  said.textContent = r.error ? 'Couldn’t look just now. Try again in a bit.' : r.ready ? `Whitepen ${short(r.version)} is ready. It goes in when you quit.` : r.coming ? `Whitepen ${short(r.version)} is on its way. Carry on, it comes by itself.` : 'You have the newest one.';
}
export function settings(H) {
  const p = H.page in PAGES ? H.page : 'general', el = h(`<div class="set" data-page="${p}">${p === 'about' ? '' : `<h1>${PAGES[p][0]}</h1>`}${pageOf(H, p)}</div>`), { app } = H;
  const put = (k, v, refocus) => {
    prefs[k] = v; const was = keyOk, kept = keep(); dress(app); if (k === 'theme') theme(app); if (k === 'thick') app.editor.nib = NIB[v]; if (k === 'quick') kept.then(() => { if (was !== keyOk && H.was === 'settings') H.draw(); }); if (k === 'point' && !v) H.unfan(true);
    if (refocus === false) return; H.draw(); (H.box.querySelector(`[data-pref="${k}"] [data-v="${v}"], [data-pref="${k}"], [name="${k}"]:checked`) || H.box.querySelector('.set'))?.focus({ preventScroll: true });
  };
  el.onclick = (e) => {
    const c = e.target.closest('button'); if (!c) return; const g = c.closest('[data-pref]');
    if (c.classList.contains('tog')) return put(c.dataset.pref, !prefs[c.dataset.pref]);
    if (g && 'v' in c.dataset) return put(g.dataset.pref, val(c.dataset.v));
    const a = c.dataset.act; if (!a) return;
    if (a === 'quickkey') {
      c.textContent = 'Type the keys…'; c.setAttribute('aria-pressed', 'true'); disk.grabbing(true);
      const done = () => { removeEventListener('keydown', grab, true); removeEventListener('blur', no); removeEventListener('pointerdown', no, true); }, no = () => { done(); disk.grabbing(false); if (H.was === 'settings') H.draw(); };
      const grab = (k) => { k.preventDefault(); k.stopPropagation(); if (['Alt', 'Shift', 'Meta', 'Control'].includes(k.key)) return; if (k.key !== 'Escape' && (k.altKey || k.metaKey || k.ctrlKey)) { done(); put('quick', sig(k)); } else if (k.key === 'Escape') no(); };
      addEventListener('keydown', grab, true); addEventListener('blur', no); addEventListener('pointerdown', no, true); return;
    }
    if (a === 'into') { const r = c.getBoundingClientRect(); return popup(app, { of: 'into', label: 'Quick notes go in', x: r.left, y: r.bottom + 4, back: c, byMore: true, items: [...(store.books.some((b) => b.name === 'Notes') ? [] : [{ name: 'Notes (a new folder)', on: !intoBook(), run: () => put('into', '') }]), ...store.books.map((b) => ({ name: b.name, on: intoBook() === b, run: () => put('into', b.id) }))] }); }
    if (a === 'copies') { const b = lastOf(); if (b) { H.of = b; H.pickAt = 1; return H.go('time'); } return app.say('There are no folders yet.'); }
    if (a === 'feedback') return feedback(app); if (a === 'news') return whatsNew(app); if (a === 'check') return check(c, el.querySelector('.upd-said'));
    if (a === 'import') return H.go('bring'); if (a === 'keys') { H.page = 'keys'; return H.go('settings'); }
    if (a === 'finder') return showFiles(app); if (a === 'move') return moveFiles(app, H); if (a === 'export') { const r = c.getBoundingClientRect(); return everything(app, r.right - 200, r.bottom + 4, c); }
  };
  el.onchange = (e) => { const t = e.target; if (t.matches('select[data-pref]')) put(t.dataset.pref, t.value); else if (t.name in prefs) put(t.name, t.value); };
  el.oninput = (e) => { const t = e.target; if (!t.matches('.slide')) return; const v = +t.value; t.style.setProperty('--v', (v - t.min) / (t.max - t.min)); put(t.dataset.pref, v, false); const o = t.parentNode.querySelector('output'); if (o) o.value = `${(v / 1000).toFixed(2)} seconds`; };
  el.onkeydown = (e) => {
    const g = e.target.closest?.('[role=radiogroup]'); if (!g || !/^Arrow/.test(e.key)) return; e.preventDefault(); e.stopPropagation();
    const L = [...g.querySelectorAll('[role=radio]')], i = L.indexOf(e.target), n = L[(i + (/Right|Down/.test(e.key) ? 1 : -1) + L.length) % L.length]; n.click();
  };
  if (p === 'saving') disk.where().then((t) => { const n = el.querySelector('.place'); if (n && typeof t === 'string') n.textContent = t; });
  if (p === 'pen') queueMicrotask(() => pad(el.querySelector('.try canvas')));
  return el;
}
/* The pen, to try out. Lines stay until you leave the page. */
function pad(c) {
  if (!c) return; const r = c.getBoundingClientRect(), d = devicePixelRatio, g = c.getContext('2d'); c.width = r.width * d; c.height = r.height * d; g.scale(d, d);
  let at = null; const w = () => THICK[prefs.thick] * 1.35;
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); at = [e.offsetX, e.offsetY]; c.parentNode.dataset.drawn = ''; };
  c.onpointermove = (e) => { if (!at) return; const p = [e.offsetX, e.offsetY], f = 0.6, q = [at[0] + (p[0] - at[0]) * f, at[1] + (p[1] - at[1]) * f]; g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = w() * 1; g.beginPath(); g.moveTo(...at); g.lineTo(...q); g.stroke(); at = q; };
  c.onpointerup = c.onpointercancel = () => { at = null; };
}

/* ================= The page where a folder is chosen, for a new one or one you have ================= */
export function folderPage(H, b) {
  const { app } = H, nu = !b, tmp = nu ? { id: 'new-' + uid(), name: '', color: prefs.color, pages: [[]] } : null, S = setOf(b || tmp);
  const was = b && { cover: b.cover, color: b.color, name: b.name, sheets: S.sheets.map((s) => [s.color, s.paper]) };
  let cover = b ? coverOf(b) : fresh(), own = !nu; const paper0 = nu ? prefs.paper : paperOf(S.sheets[S.at]), color0 = nu ? prefs.color : S.sheets[S.at].color;
  if (nu) S.sheets.forEach((s) => { s.color = color0; s.paper = paper0; });
  H.view = nu ? 'make' : 'choose';
  const tabs = ['All', ...Object.keys(GROUPS)], f = h(`<form class="fpage" id="fpage" autocomplete="off">
    <aside class="fcard">
      <ul class="peek" aria-hidden="true"><li data-fan data-book="${S.b.id}">${folder(cover, '<span class="fan"></span>')}</li></ul>
      <label class="fname"><input name="name" value="${esc(b?.name || '')}" placeholder="Untitled" maxlength="120" spellcheck="false" aria-label="Folder name">${icon('pencil', 16)}</label>
      <span class="fcount">${nu ? 'A new folder' : plural(S.sheets.length)}</span>
      <fieldset class="hues"><legend>Sheet colour</legend><div class="inks">${inks(color0, 'color')}</div></fieldset>
      <fieldset class="papers-of c-${color0}"><legend>Sheet paper</legend><div class="patterns">${tiles(paper0, 'paper')}</div></fieldset>
      <div class="fgo"><button type="button" class="ghost" data-act="surprise">${icon('mix', 16)}Surprise me</button><span class="gap"></span><button type="button" class="ghost" data-act="cancel">Cancel</button><button class="new">${nu ? 'Create folder' : 'Done'}</button></div>
    </aside>
    <div class="fright"><div class="tabs" role="tablist" aria-label="Kinds of folder">${tabs.map((t, i) => `<button type="button" role="tab" aria-selected="${!i}" data-g="${t}">${t === 'Cloth and hide' ? 'Cloth' : t === 'Fur and nature' ? 'Nature' : t}</button>`).join('')}</div>
      <fieldset class="kinds"><legend class="sr">Folder</legend>${Object.entries(GROUPS).flatMap(([g, L]) => Object.entries(L).map(([id, n]) => `<label data-g="${g}"><input type="radio" name="cover" value="${id}"${id === cover ? ' checked' : ''}>${folder(id)}<span>${n}</span></label>`)).join('')}</fieldset></div></form>`), E = f.elements;
  const li = f.querySelector('.peek li'), fo = li.querySelector('.fo');
  const show = () => { delete li.querySelector('.fan').dataset.at; H.fill(li, S); li.querySelectorAll('.sh').forEach((n) => { n.tabIndex = -1; }); };
  const paint = (c) => { paintAll(S, c); f.querySelector('.papers-of').className = `papers-of c-${c}`; show(); };
  const wear = (id) => { cover = id; fo.className = `fo m-${id}`; if (b) { b.cover = id; const m = H.row(b)?.querySelector('.mini'); if (m) m.outerHTML = mini(id); } if (!own) { E.color.value = inkOf(id); paint(inkOf(id)); } };
  f.onchange = (e) => { const t = e.target; if (t.name === 'cover') wear(t.value); if (t.name === 'color') { own = true; paint(t.value); } if (t.name === 'paper') { S.sheets.forEach((s) => { s.paper = t.value; }); show(); } };
  f.onclick = (e) => {
    const c = e.target.closest('button'); if (!c) return;
    if (c.dataset.g) { f.querySelectorAll('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === c))); f.querySelectorAll('.kinds label').forEach((l) => { l.hidden = c.dataset.g !== 'All' && l.dataset.g !== c.dataset.g; }); return; }
    if (c.dataset.act === 'cancel') return f.back();
    if (c.dataset.act === 'surprise') { const L = [...f.querySelectorAll('.kinds input')].filter((x) => !x.checked), n = L[Math.floor(Math.random() * L.length)], P = Object.keys(PAPERS); n.checked = true; own = false; wear(n.value); E.paper.value = P[Math.floor(Math.random() * P.length)]; S.sheets.forEach((s) => { s.paper = E.paper.value; }); show(); n.closest('label').hidden = false; n.closest('label').scrollIntoView({ block: 'nearest' }); }
  };
  const home = (x) => { H.view = 'all'; H.draw(); const n = x && H.item(x); n?.scrollIntoView({ block: 'nearest' }); (n?.querySelector('.open') || H.el.querySelector('.new'))?.focus({ preventScroll: true }); };
  f.back = () => { if (b) { Object.assign(b, { cover: was.cover, color: was.color }); if (!was.cover) delete b.cover; S.sheets.forEach((s, i) => { [s.color, s.paper] = was.sheets[i]; }); } home(b); };
  f.onsubmit = (e) => {
    e.preventDefault();
    if (b) { b.name = E.name.value.trim() || was.name; store.touch?.(); return home(b); }
    const r = H.sheetIn(fo), nb = addBook(E.name.value, E.color.value); nb.cover = cover; setOf(nb).sheets.forEach((s) => { s.paper = E.paper.value; });
    H.view = 'all'; app.openFrom(nb, r, true);
  };
  queueMicrotask(() => { show(); if (nu) E.name.focus(); else f.querySelector('.kinds :checked')?.focus({ preventScroll: true }); f.querySelector('.kinds :checked')?.closest('label').scrollIntoView({ block: 'nearest' }); });
  return H.typed(f);
}

/* ================= Recently deleted. Thirty days, then gone. ================= */
const left = (x) => Math.max(0, KEEP - Math.floor((Date.now() - x.at) / DAY));
const leftText = (x) => { const n = left(x); return n <= 1 ? 'Last day' : `${n} days left`; };
export const purge = () => { const n = bin.length; for (let i = bin.length - 1; i >= 0; i--) if (!left(bin[i])) bin.splice(i, 1); if (n !== bin.length) store.touch?.(); };
/* Deleting puts it here, whatever else happens. */
export function trash(H, b) { removeBook(b.id); bin.unshift({ kind: 'folder', at: Date.now(), b }); store.touch?.(); if (H.of === b) H.view = 'all'; }
function putBack(H, x) {
  const i = bin.indexOf(x); if (i < 0) return; bin.splice(i, 1); let to;
  if (x.kind === 'folder') { to = x.b; to.seen = Date.now(); store.books.unshift(to); }
  else { to = bookById(x.from.id) || store.books.find((b) => b.name === x.from.name); const s = x.s; if (!to) { to = addBook(x.from.name, s.color); setOf(to).sheets[0].pages[0] = s.pages[0]; setOf(to).sheets[0].paper = s.paper; } else setOf(to).sheets.push(Object.assign(blank(to, s.pages[0]), { paper: s.paper, color: s.color, t: s.t })); }
  store.touch?.(); H.app.regroup(() => H.draw()); H.app.say(x.kind === 'folder' ? `“${x.b.name}” is back with your folders.` : `The sheet is back in ${to.name}.`);
}
export function deletedView(H) {
  purge(); const F = bin.filter((x) => x.kind === 'folder'), L = bin.filter((x) => x.kind === 'sheet'), n = (x) => bin.indexOf(x);
  H.head('Recently deleted', bin.length ? btn('Empty now', 'empty') : '', 'Things wait here for 30 days, then they’re gone for good.');
  H.top.onclick = (e) => { if (e.target.closest('[data-act=empty]')) emptyBin(H); };
  if (!bin.length) return nothing(ART.deleted(), 'Nothing deleted', 'Folders and sheets you delete wait here for 30 days, so you can put them back.');
  const el = h(`<div class="binv">${F.length ? `<h2>Folders</h2><ul class="binf">${F.map((x) => `<li><button type="button" class="it" data-bin="${n(x)}" aria-haspopup="menu" aria-label="${esc(x.b.name)}, ${plural(setOf(x.b).sheets.length)}, ${leftText(x)}">${folder(coverOf(x.b))}<b title="${esc(x.b.name)}">${esc(x.b.name)}</b><span>${plural(setOf(x.b).sheets.length)}</span><span class="${left(x) <= 2 ? 'late' : ''}">${leftText(x)}</span></button><button type="button" class="back" data-put="${n(x)}">${icon('undo', 14)}Put back</button></li>`).join('')}</ul>` : ''}
    ${L.length ? `<h2>Sheets</h2><ul class="bins">${L.map((x) => { const c = caption(x.s); return `<li><button type="button" class="it" data-bin="${n(x)}" aria-haspopup="menu" aria-label="${esc(c)}, from ${esc(x.from.name)}, ${leftText(x)}"><span class="th"></span><b title="${esc(c)}">${esc(c)}</b><span>From ${esc(x.from.name)}</span><span class="${left(x) <= 2 ? 'late' : ''}">${leftText(x)}</span></button><button type="button" class="back" data-put="${n(x)}">${icon('undo', 14)}Put back in ${esc(x.from.name)}</button></li>`; }).join('')}</ul>` : ''}</div>`);
  el.querySelectorAll('.bins .th').forEach((t, i) => t.append(proof({ b: { id: 'bin', name: L[i].from.name, color: L[i].s.color }, at: 0, sheets: [L[i].s] }, 0, 236)));
  el.onclick = (e) => {
    const p = e.target.closest('[data-put]'); if (p) return putBack(H, bin[+p.dataset.put]);
    const it = e.target.closest('[data-bin]'); if (!it) return; const x = bin[+it.dataset.bin], r = it.getBoundingClientRect();
    popup(H.app, { of: 'bin' + it.dataset.bin, label: 'Deleted', x: e.clientX || r.left, y: e.clientY || r.bottom, back: it, items: [{ name: x.kind === 'folder' ? 'Put back' : `Put back in ${x.from.name}`, run: () => putBack(H, x) }, { name: 'Delete now…', cls: 'bad', run: () => ask(H.app, { title: `Delete “${x.kind === 'folder' ? x.b.name : caption(x.s)}” now?`, text: 'It will be gone for good. You can’t undo this.', go: 'Delete now', run: () => { const i = bin.indexOf(x); if (i >= 0) bin.splice(i, 1); store.touch?.(); H.draw(); } }) }] });
  };
  return el;
}
export function emptyBin(H) { ask(H.app, { title: 'Empty Recently deleted?', text: `${bin.length === 1 ? 'The one thing' : `All ${bin.length} things`} in it will be gone for good. You can’t undo this.`, go: 'Empty now', run: () => { bin.length = 0; store.touch?.(); H.draw(); H.rows(H.view); } }); }
/* A question with a careful answer and a quick one. */
export function ask(app, { title, text, keep: k = 'Keep it', go, run }) {
  const d = h(`<dialog class="ask" aria-labelledby="ask-t"><h2 id="ask-t">${esc(title)}</h2><p>${esc(text)}</p><div><button type="button">${k}</button><button type="button" class="danger">${go}</button></div></dialog>`); app.root.append(d); d.showModal();
  const [no, yes] = d.querySelectorAll('button'); d.onkeydown = (e) => { e.stopPropagation(); app.root.dataset.keyed = ''; };
  d.onclose = () => { const ms = lasts(d); if (ms < 5) d.remove(); else setTimeout(() => d.remove(), ms + 20); };
  no.onclick = () => d.close(); yes.onclick = () => { run(); d.close(); };
}

/* ================= Going back in time ================= */
const day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
function when(t) {
  const d = new Date(t), n = Math.round((+day0(new Date()) - +day0(d)) / DAY), hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return n <= 0 ? `Today, ${hm}` : n === 1 ? `Yesterday, ${hm}` : n < 7 ? `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, ${hm}` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}
const what = (L) => { const lines = L.filter((e) => e.type !== 'text' && e.type !== 'image').length, words = L.filter((e) => e.type === 'text').reduce((a, e) => a + e.text.split(/\s+/).filter(Boolean).length, 0), pics = L.filter((e) => e.type === 'image').length, p = [lines && `${lines} ${lines === 1 ? 'line' : 'lines'}`, words && `${words} ${words === 1 ? 'word' : 'words'}`, pics && `${pics} ${pics === 1 ? 'picture' : 'pictures'}`].filter(Boolean); return p.join(', '); };
/* How the sheet is now, and each copy that is different from the one after it. What a copy added is worked out against the one before. */
function earlier(s, had) {
  const out = [{ name: 'Now', els: s.pages[0] }]; let last = JSON.stringify(s.pages[0]);
  for (const c of had) { const j = JSON.stringify(c.els); if (j !== last) out.push({ name: when(c.t), els: c.els }); last = j; }
  return out.map((x, i) => {
    const old = out[i + 1]; if (!i) return { ...x, sub: 'What’s in the folder' }; if (!x.els.length) return { ...x, sub: 'An empty sheet' }; if (!old) return { ...x, sub: what(x.els) };
    const was = new Set(old.els.map((e) => e.id)), is = new Set(x.els.map((e) => e.id)), more = what(x.els.filter((e) => !was.has(e.id))), less = what(old.els.filter((e) => !is.has(e.id)));
    return { ...x, sub: more ? `${more} added` : less ? `${less} rubbed out` : 'Moved or changed' };
  });
}
export function timeView(H) {
  const b = H.of, S = setOf(b), k = S.at, s = S.sheets[k], L = s.pages[0];
  if (H.had?.s !== s) { const had = H.had = { s, list: null }; copiesOf(b, s).then((list) => { if (H.had !== had) return; had.list = list; if (H.was === 'time') H.draw(); }); }
  const C = earlier(s, H.had.list || []), sel = Math.min(H.pickAt ?? 1, C.length - 1), c = C[sel], in0 = new Set(c.els.map((e) => e.id)), none = H.had.list && C.length === 1;
  H.head(caption(s), `<button type="button" class="ghost" data-act="cancel">Cancel</button>${none ? '' : `${btn('Keep both', 'both')}<button type="button" class="new" data-act="bring">Bring this one back</button>`}`, none ? 'There is nothing earlier to look at yet.' : 'Pick a copy to look at it. Nothing changes until you bring one back.');
  H.top.querySelectorAll('[data-act=both], [data-act=bring]').forEach((n) => { n.disabled = !sel; });
  const room = Math.max(420, Math.min(900, H.box.clientWidth - 2 * 64 - 280 - 48)), shown = [...c.els, ...(H.diff !== false && sel ? L.filter((e) => !in0.has(e.id) && e.type !== 'text' && e.type !== 'image').map((e) => ({ ...e, line: 'dash' })) : [])];
  const el = h(`<div class="time"><div class="look"><div class="pv"><span class="badge">${esc(c.name)}</span></div>
    ${none ? '' : `<label class="show"><button type="button" class="tog" role="switch" aria-checked="${H.diff !== false}" data-act="diff" aria-label="Show what changed"></button><span><b>Show what changed</b><span>Lines drawn since this copy come back dashed.</span></span></label>`}</div>
    <div class="copies"><h3>Copies</h3><div role="radiogroup" aria-label="Copies">${C.map((x, i) => `<button type="button" role="radio" aria-checked="${i === sel}" data-i="${i}" tabindex="${i === sel ? 0 : -1}"><i></i><b>${esc(x.name)}</b><span>${esc(x.sub)}</span></button>`).join('')}</div><p>${none ? 'The first copy is kept the next time you change this sheet.' : 'Kept every hour while you draw today, then one a day for 30 days.'}</p></div></div>`);
  el.querySelector('.pv').append(proof({ b, at: 0, sheets: [{ ...s, pages: [shown], name: b.name }] }, 0, room));
  H.top.onclick = (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return; H.top.onclick = null;
    if (a === 'cancel') return H.go('all');
    const old = JSON.parse(JSON.stringify(c.els));
    if (a === 'bring') { const before = JSON.stringify(L); hold.add(s.id); s.pages[0] = old; commit(s, 0, before); store.touch?.(); return H.open(b, k); }
    if (a === 'both') { S.sheets.splice(k + 1, 0, Object.assign(blank(b, old), { paper: s.paper, color: s.color, t: Date.now() })); store.touch?.(); return H.open(b, k + 1); }
  };
  el.onclick = (e) => { const r = e.target.closest('[data-i]'); if (r) { H.pickAt = +r.dataset.i; H.draw(); H.box.querySelector('[role=radio][aria-checked=true]')?.focus({ preventScroll: true }); } if (e.target.closest('[data-act=diff]')) { H.diff = H.diff === false; H.draw(); H.box.querySelector('[data-act=diff]').focus({ preventScroll: true }); } };
  el.onkeydown = (e) => { if (!e.target.closest('[data-i]') || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); H.pickAt = Math.max(0, Math.min(C.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); H.draw(); H.box.querySelector('[role=radio][aria-checked=true]')?.focus({ preventScroll: true }); };
  return el;
}

/* ================= Bringing things in ================= */
const W0 = SHEET.w, H0 = SHEET.h;
let seedN = 1; export const mk = (type, x, y, o) => ({ id: 'n' + uid(), type, x, y, seed: (seedN++ * 7919) % 2147483, ...o });
/* An Excalidraw drawing, as lines you can still pick up and change. */
function fromExcalidraw(j) {
  const E = (j.elements || []).filter((e) => !e.isDeleted && ['rectangle', 'diamond', 'ellipse', 'line', 'arrow', 'freedraw', 'text'].includes(e.type)); if (!E.length) return [];
  const x0 = Math.min(...E.map((e) => e.x)), y0 = Math.min(...E.map((e) => e.y)), x1 = Math.max(...E.map((e) => e.x + Math.abs(e.width))), y1 = Math.max(...E.map((e) => e.y + Math.abs(e.height)));
  const k = Math.min(2.4, (W0 - 320) / Math.max(1, x1 - x0), (H0 - 360) / Math.max(1, y1 - y0)), X = (v) => 160 + (v - x0) * k, Y = (v) => 140 + (v - y0) * k;
  return E.map((e) => {
    if (e.type === 'text') return mk('text', X(e.x), Y(e.y), { text: e.text, w: Math.max(80, e.width * k), size: e.fontSize * k > 50 ? 'head' : 'note' });
    if (['line', 'arrow', 'freedraw'].includes(e.type)) return mk(e.type === 'freedraw' ? 'pen' : e.type, X(e.x), Y(e.y), { pts: e.points.map(([a, c]) => [a * k, c * k]) });
    return mk(e.type === 'rectangle' ? 'rect' : e.type, X(e.x), Y(e.y), { w: e.width * k, h: e.height * k });
  });
}
const readAs = (f, how) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r[how](f); });
const sizeOf = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok([im.width, im.height]); im.onerror = () => ok(null); im.src = src; });
export const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
/* `into` is the folder you were in, if you were in one. */
export async function take(H, files, into) {
  if (H.bringing) return H.app.say('Still bringing the others in. Try again in a moment.');
  const L = (H.incoming ||= []), to = into || (lastOf() || store.books[0])?.id, pdfs = [];
  for (const f of files) {
    const x = { id: uid(), name: f.name, into: to };
    if (isPdf(f)) { Object.assign(x, { kind: 'pdf', file: f, sub: 'Opening…', given: !!into }); pdfs.push(x); }
    else if (/\.(excalidraw|json)$/i.test(f.name)) { try { const els = fromExcalidraw(JSON.parse(await readAs(f, 'readAsText'))); Object.assign(x, els.length ? { kind: 'draw', els, sub: `1 drawing, ${els.length} ${els.length === 1 ? 'shape' : 'shapes'}, still editable` } : { kind: 'bad', sub: 'Nothing in it to bring in' }); } catch { Object.assign(x, { kind: 'bad', sub: 'This isn’t a drawing Whitepen can read' }); } }
    else if (f.type.startsWith('image/')) { const src = await readAs(f, 'readAsDataURL'), wh = await sizeOf(src); if (wh) { const k = Math.min((H0 - 300) / wh[1], (W0 - 400) / wh[0], 1.6), w = wh[0] * k, hh = wh[1] * k; Object.assign(x, { kind: 'pic', src, els: [{ id: uid(), type: 'image', src, w, h: hh, seed: 7, x: (W0 - w) / 2, y: (H0 - hh) / 2 - 40 }], sub: '1 picture, on its own sheet' }); } else Object.assign(x, { kind: 'bad', sub: 'Whitepen can’t read this picture' }); }
    else Object.assign(x, { kind: 'bad', sub: 'Whitepen can’t read this kind of file' });
    L.push(x);
  }
  if (H.view === 'bring') H.draw(); else H.go('bring');
  await Promise.all(pdfs.map((x) => unlock(H, x)));
}
/* Opened as far as its first page, which is enough to say what is in it. */
async function unlock(H, x, password) {
  const r = await openPdf(x.file, password); if (r.error) { Object.assign(x, { lock: r.error !== 'bad', wrong: r.error === 'wrong', sub: r.error === 'bad' ? 'This PDF is damaged, so Whitepen can’t read it' : 'It needs a password to open' }); return shown(H, x, r.error !== 'bad'); }
  if (x.gone) return r.end();
  try { const c = await leafOf(r, 1, 420); x.ink = papery(c); x.small = new Map([[1, await asUrl(c, 0.86)]]); } catch { r.end(); Object.assign(x, { lock: false, sub: 'This PDF is damaged, so Whitepen can’t read it' }); return shown(H, x); }
  /* A scan is only pictures of words. A few pages from here and there are enough to tell. */
  let read = false; for (const p of new Set([1, 2, 3, Math.ceil(r.n / 2), r.n])) if (p <= r.n && !read) read = !!await wordsOf(r, p);
  if (x.gone) return r.end(); const had = x.lock;
  Object.assign(x, { pdf: r, lock: false, n: r.n, on: new Set(Array.from({ length: r.n }, (_, i) => i + 1)), nu: r.n > 1 && !x.given, sub: (r.n > 1 ? `${r.n} pages, a sheet each` : '1 page, on its own sheet') + (read ? '' : `. ${r.n > 1 ? 'They’re scans' : 'It’s a scan'}, ${disk.reads ? `so your Mac reads ${r.n > 1 ? 'them' : 'it'} for Find once ${r.n > 1 ? 'they’re' : 'it’s'} in` : 'so Find can’t read the words'}`) }); shown(H, x, had);
}
const shutPdf = (x) => { x.gone = true; x.pdf?.end(); x.pdf = null; };
/* You left without bringing them in. */
export function empty(H) { if (H.bringing) return; (H.incoming || []).forEach(shutPdf); H.incoming = []; }
/* A row that has something new to say, without disturbing the rest. */
function shown(H, x, focus) { const li = H.was === 'bring' && H.box.querySelector(`.incoming [data-x="${x.id}"]`); if (!li) return; const n = rowOf(H, x); li.replaceWith(n); H.box.querySelector('.bring')?.count(); if (focus) n.querySelector('input[type=password], [data-act=choose], .pick')?.focus({ preventScroll: true }); }
const sheetsIn = (x) => (x.els ? 1 : x.pdf ? x.on.size : 0);
const nice = (x) => titled(x.name);

function rowOf(H, x) {
  const b = bookById(x.into), ready = x.els || x.pdf, to = x.nu ? pick(null, `New folder, “${nice(x)}”`, 'to') : b ? pick(b, b.name, 'to') : '';
  const li = h(`<li data-x="${x.id}"${ready || x.lock ? '' : ' data-off'}><span class="th"></span><span class="tx"><b title="${esc(x.name)}">${esc(x.name)}</b><span${x.lock || !ready ? ' role="status"' : ''}>${esc(x.sub)}</span></span>${ready && to ? `<span class="into">Into</span>${to}` : ready ? '<span class="into">Into</span><span class="tx"><b>Brought in</b><span>A new folder</span></span>' : '<span></span><span></span>'}<button type="button" class="x" data-act="drop" aria-label="Leave out ${esc(x.name)}">${icon('cross', 16)}</button>
    ${x.lock ? `<form class="also"><input type="password" class="pw" aria-label="Password for ${esc(x.name)}" placeholder="Password" autocomplete="off"${x.wrong ? ' aria-invalid="true"' : ''}><button class="plain">Open</button>${x.wrong ? '<span class="no" role="alert">That password didn’t open it. Try again.</span>' : ''}</form>` : ''}
    ${x.pdf ? `<div class="also">${x.n > 1 ? `<button type="button" class="plain" data-act="choose" aria-expanded="${!!x.open}">Choose pages${icon('chev', 16)}</button>` : ''}<div class="seg" role="radiogroup" aria-label="How the pages look">${[[1, 'Like a blueprint'], [0, 'As it looks']].map(([v, t]) => `<button type="button" role="radio" aria-checked="${!!x.ink === !!v}" tabindex="${!!x.ink === !!v ? 0 : -1}" data-ink="${v}">${t}</button>`).join('')}</div><span class="why">${why(x)}</span></div>` : ''}</li>`), t = li.querySelector('.th');
  if (x.kind === 'pic') t.style.backgroundImage = `url("${x.src}")`;
  else if (x.kind === 'draw') t.append(proof({ b: b || { name: '' }, at: 0, sheets: [Object.assign(blank(b || { id: 'x', color: 'blue', name: '' }, x.els), { color: b ? setOf(b).sheets[0].color : 'blue' })] }, 0, 64));
  else if (x.pdf) { t.classList.add('leaf', `c-${dyeOf(x)}`); t.toggleAttribute('data-ink', !!x.ink); t.append(h(`<img alt="" src="${x.small.get(1)}">`)); }
  else t.textContent = x.name.split('.').pop().toUpperCase().slice(0, 4);
  if (x.open) li.append(pagesOf(H, x)); return li;
}
const why = (x) => (x.ink ? 'Printed in the sheet’s ink, so your pen shows up on it.' : 'Your pen won’t show on white parts. Write beside it.');
/* The colour of the paper it will land on. */
const dyeOf = (x) => { const b = !x.nu && bookById(x.into); return b ? setOf(b).sheets.at(-1).color : prefs.color; };

/* Every page, small. Each is only drawn when you get to it. */
function pagesOf(H, x) {
  const box = h(`<div class="pages"><header><output></output><button type="button" class="link" data-act="every">All</button><button type="button" class="link" data-act="none">None</button></header><div class="leaves c-${dyeOf(x)}" role="group" aria-label="Pages of ${esc(x.name)}"${x.ink ? ' data-ink' : ''}>${Array.from({ length: x.n }, (_, i) => `<label data-p="${i + 1}"><input type="checkbox" class="sr" aria-label="Page ${i + 1}" tabindex="${i ? -1 : 0}"${x.on.has(i + 1) ? ' checked' : ''}><span class="leaf">${TICK}</span><small>${i + 1}</small></label>`).join('')}</div></div>`), grid = box.querySelector('.leaves'), all = [...grid.children];
  const tell = () => { box.querySelector('output').textContent = `${x.on.size} of ${x.n} pages`; H.box.querySelector('.bring')?.count(); }, put = (i, on) => { all[i].firstChild.checked = on; x.on[on ? 'add' : 'delete'](i + 1); };
  let from = -1, held = false; grid.onpointerdown = (e) => { held = e.shiftKey; }; grid.onmousedown = (e) => { if (e.shiftKey) e.preventDefault(); };
  /* Shift, and everything between this one and the last goes the same way. */
  grid.onchange = (e) => { const i = all.indexOf(e.target.parentElement), on = e.target.checked; if (held && from >= 0) for (let k = Math.min(i, from); k <= Math.max(i, from); k++) put(k, on); else put(i, on); from = i; held = false; tell(); };
  grid.onfocusin = (e) => { all.forEach((n) => { n.firstChild.tabIndex = n === e.target.parentElement ? 0 : -1; }); };
  grid.onkeydown = (e) => {
    const i = all.indexOf(e.target.parentElement), cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length, to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: all.length - 1 }[e.key]; held = e.shiftKey; if (to === undefined) return;
    e.preventDefault(); e.stopPropagation(); all[Math.max(0, Math.min(all.length - 1, to))]?.firstChild.focus();
  };
  box.querySelector('header').onclick = (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return; e.stopPropagation(); all.forEach((_, i) => put(i, a === 'every')); tell(); };
  const show = (n, p) => n.querySelector('.leaf').prepend(h(`<img alt="" src="${x.small.get(p)}">`)), near = new Set();
  const eye = new IntersectionObserver((E) => E.forEach(async ({ target: n, isIntersecting: on }) => {
    const p = +n.dataset.p; if (!on) return near.delete(p); near.add(p); if (n.dataset.has) return; n.dataset.has = '';
    try { if (!x.small.has(p)) { const c = await leafOf(x.pdf, p, 300, () => near.has(p) && box.isConnected && x.pdf); if (!c) return void delete n.dataset.has; x.small.set(p, await asUrl(c, 0.8)); } show(n, p); eye.unobserve(n); } catch { n.dataset.bad = ''; }
  }), { root: grid, rootMargin: '160px' });
  all.forEach((n) => eye.observe(n)); box.querySelector('output').textContent = `${x.on.size} of ${x.n} pages`; return box;
}
const TICK = '<i><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.4 5 8.8l4.6-5.3"/></svg></i>';

export function bringView(H) {
  const L = (H.incoming ||= []), going = H.bringing;
  H.head('Bring things in', '', 'PDFs, pictures and Excalidraw drawings become sheets you can write on.');
  const el = h(`<div class="bring"${L.length ? ' data-has' : ''}><label class="drop"><input type="file" multiple accept="image/*,.pdf,application/pdf,.excalidraw,.json" class="sr"><span class="stack"><i></i><i></i><i></i></span><b>Drop ${L.length ? 'more ' : ''}files here</b><span>${L.length ? '' : 'or '}<span class="plain white">Choose files…</span></span></label>
    ${L.length ? '<h3>Coming in <span></span></h3><ul class="incoming"></ul><div class="go-row"></div>' : ''}</div>`), go = el.querySelector('.go-row');
  el.querySelector('ul')?.append(...L.map((x) => rowOf(H, x)));
  el.count = () => {
    if (!go) return; const n = L.reduce((a, x) => a + sheetsIn(x), 0); el.querySelector('h3 span').textContent = `${L.length} ${L.length === 1 ? 'file' : 'files'}, ${plural(n)}`;
    if (H.bringing) { if (!go.querySelector('[data-act=stop]')) go.innerHTML = '<span class="far" role="status"></span><button type="button" class="ghost" data-act="stop">Stop</button>'; go.firstChild.textContent = `Bringing in ${H.bringing.i} of ${H.bringing.n}…`; return; }
    if (!go.querySelector('[data-act=bring]')) go.innerHTML = '<button type="button" class="ghost" data-act="cancel">Cancel</button><button type="button" class="new" data-act="bring"></button>'; go.lastChild.disabled = !n; go.lastChild.textContent = n ? `Bring in ${plural(n)}` : 'Bring in';
  };
  el.count(); for (const n of el.querySelectorAll('.drop, .incoming')) n.inert = !!going; el.toggleAttribute('data-going', !!going);
  const inp = el.querySelector('input'); inp.onchange = () => { const F = [...inp.files]; inp.value = ''; if (F.length) take(H, F); };
  el.onsubmit = (e) => { e.preventDefault(); const x = L.find((y) => y.id === e.target.closest('li').dataset.x), i = e.target.querySelector('input'); if (!i.value) return i.focus(); i.disabled = e.target.querySelector('button').disabled = true; unlock(H, x, i.value); };
  el.onkeydown = (e) => { if (!e.target.matches('.incoming .seg button') || !/^Arrow/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); (e.target.nextElementSibling || e.target.previousElementSibling).click(); };
  el.onclick = (e) => {
    const c = e.target.closest('button'); if (!c) return; const li = c.closest('li'), x = li && L.find((y) => y.id === li.dataset.x), a = c.dataset.act;
    if (c.dataset.ink) { x.ink = c.dataset.ink === '1'; shown(H, x); return H.box.querySelector(`[data-x="${x.id}"] .seg [aria-checked=true]`)?.focus({ preventScroll: true }); }
    if (a === 'drop') { shutPdf(x); L.splice(L.indexOf(x), 1); return H.draw(); }
    if (a === 'choose') { x.open = !x.open; c.setAttribute('aria-expanded', x.open); if (x.open) li.append(pagesOf(H, x)); else li.querySelector('.pages').remove(); return; }
    if (a === 'to') { const r = c.getBoundingClientRect(), set = (o) => { Object.assign(x, o); shown(H, x); H.box.querySelector(`[data-x="${x.id}"] .pick`)?.focus({ preventScroll: true }); }; return popup(H.app, { of: 'to' + x.id, label: 'Into', x: r.left, y: r.bottom + 4, back: c, byMore: true, items: [...(x.pdf ? [{ name: `New folder, “${nice(x)}”`, on: !!x.nu, run: () => set({ nu: true }) }, ...(store.books.length ? ['-'] : [])] : []), ...store.books.map((b) => ({ name: b.name, on: !x.nu && b.id === x.into, run: () => set({ into: b.id, nu: false }) }))] }); }
    if (a === 'cancel') { empty(H); return H.go('all'); }
    if (a === 'stop') { H.bringing.stop = true; return; }
    if (a === 'bring') bringIn(H, L.filter(sheetsIn));
  };
  return el;
}
/* A page as it goes on the sheet. */
async function leafIn(c, said, name, ink) { const { width: w, height: hh } = c; return placed(await asUrl(c), w, hh, { name, ...(ink ? { ink: true } : {}), ...(said ? { said } : {}) }); }
/* Every page is read first, and only then does anything change in your folders. So stopping, or quitting, leaves them as they were. */
async function bringIn(H, L) {
  const job = H.bringing = { i: 0, n: L.reduce((a, x) => a + sheetsIn(x), 0), stop: false }, tell = () => { if (H.was === 'bring') H.box.querySelector('.bring')?.count(); }, slow = L.some((x) => x.pdf); let bad = 0;
  if (slow) { H.draw(); H.box.querySelector('[data-act=stop]')?.focus({ preventScroll: true }); }
  const ready = [];
  for (const x of L) {
    if (x.els) { ready.push([x, [x.els]]); job.i++; continue; } const out = [];
    for (const p of [...x.on].sort((a, b) => a - b)) {
      if (job.stop) break; job.i++; tell();
      try { const l = await leafOf(x.pdf, p, LONG); out.push([await leafIn(l, await wordsOf(x.pdf, p), pageName(x.name, p, x.n), x.ink)]); } catch (e) { console.warn(e); bad++; }
    }
    ready.push([x, out]); if (job.stop) break;
  }
  H.bringing = null; if (job.stop) { if (H.was === 'bring') H.draw(); return H.app.say('Stopped. Nothing was brought in.'); }
  const A = H.app, undo = [], books = new Set(); let made, n = 0;
  for (const [x, pages] of ready) {
    if (!pages.length) continue; const own = () => { const c = fresh(), b = addBook(nice(x), prefs.color); b.cover = c; undo.push(() => removeBook(b.id)); return b; }, rest = () => { const b = addBook('Brought in', prefs.color); undo.push(() => removeBook(b.id)); return b; };
    const b = (x.nu ? own() : bookById(x.into)) || (made ||= rest()), S = setOf(b), last = S.sheets.at(-1), look = { paper: paperOf(last), color: last.color }; books.add(b); let L2 = pages;
    if (S.sheets.length === 1 && !last.pages[0].length) { last.pages[0] = pages[0]; last.t = Date.now(); L2 = pages.slice(1); undo.push(() => { last.pages[0] = []; }); }
    const add = L2.map((els) => Object.assign(blank(b, els), look, { t: Date.now() })), at = S.at; S.sheets.push(...add); undo.push(() => { const out = new Set(add); S.sheets = S.sheets.filter((s) => !out.has(s)); S.at = Math.min(at, S.sheets.length - 1); }); n += pages.length;
  }
  store.touch?.(); empty(H);
  /* You may have gone somewhere else while it worked. */
  if (A.book) { if (books.has(A.set.b)) { if (A.over) A.spreadOut(); else A.title(); } } else if (H.view === 'bring') H.go('all'); else if (!['make', 'choose'].includes(H.was)) H.draw();
  if (!n) return A.say(bad === 1 ? 'That page couldn’t be read, so nothing was brought in.' : 'Those pages couldn’t be read, so nothing was brought in.');
  A.say(`${plural(n)} brought in${bad ? `. ${bad} ${bad === 1 ? 'page' : 'pages'} couldn’t be read` : ''}`, 'Undo', () => { if (A.book) { A.close(); A.settle(); } undo.reverse().forEach((f) => f()); store.touch?.(); H.draw(); });
}
/* Put down on the sheet you have open. One page goes where you let go of it. A longer one asks which pages, and where. */
export async function onto(app, files, e) {
  const H = app.home, all = [...files], S = app.set, s = app.book, r = all.length === 1 ? await openPdf(all[0]) : {}; if (app.book !== s) return r.end?.();
  if (r.n === 1) {
    try { const c = await leafOf(r, 1, LONG), el = await leafIn(c, await wordsOf(r, 1), pageName(all[0].name, 1, 1), papery(c)); if (app.book === s) app.editor.addPage(el, e); } catch { app.say(`“${all[0].name}” looks damaged, so it wasn’t added`); } return r.end();
  }
  r.end?.(); if (r.error === 'bad') return app.say(`“${all[0].name}” looks damaged, so it wasn’t added`);
  app.close(); app.settle(); empty(H); take(H, all, S.b.id);
}

/* ================= A quick note, from anywhere ================= */
export function quick(app) {
  if (app.root.querySelector('.quick')) return;
  const nb = intoBook(), col = nb ? setOf(nb).sheets.at(-1).color : prefs.color, opts = [...(store.books.some((b) => b.name === 'Notes') ? [] : [['', 'Notes (new)']]), ...store.books.map((b) => [b.id, b.name])];
  const d = h(`<dialog class="quick" aria-label="Quick note"><header><b>Quick note</b><span class="gap"></span><span class="into">Into</span><label class="pick sel"><select aria-label="Into">${opts.map(([v, n]) => `<option value="${v}"${(nb ? nb.id : '') === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${icon('chev', 16)}</label><button type="button" class="new" data-act="done">Done</button></header>
    <div class="qsheet c-${col}"><textarea aria-label="Note" spellcheck="false" placeholder="Write it down…"></textarea><small>Esc throws it away · ${combo('⌘↩')} saves it</small></div></dialog>`);
  app.root.append(d); d.showModal(); const ta = d.querySelector('textarea'), sel = d.querySelector('select');
  sel.onchange = () => { const b = bookById(sel.value); d.querySelector('.qsheet').className = `qsheet c-${b ? setOf(b).sheets.at(-1).color : prefs.color}`; };
  const save = () => {
    const text = ta.value.trim(); d.close(); if (!text) return;
    let b = bookById(sel.value); if (!b) { b = addBook('Notes', prefs.color); b.cover = 'kraft'; }
    const S = setOf(b), last = S.sheets.at(-1), els = [mk('text', 160, 150, { text, w: 1800, size: 'head' })];
    if (S.sheets.length === 1 && !last.pages[0].length) { last.pages[0] = els; last.t = Date.now(); } else S.sheets.push(Object.assign(blank(b, els), { paper: paperOf(last), color: last.color, t: Date.now() }));
    store.touch?.(); app.say(`Saved in ${b.name}.`);
    /* The folder you put it in may be the one you have open. */
    if (!app.book) { if (!['make', 'choose'].includes(app.home.was)) app.home.draw(); } else if (app.set === S) { if (app.over) app.spreadOut(); else if (app.book === last && last.pages[0] === els) app.lay(); else app.title(); }
  };
  d.onkeydown = (e) => { e.stopPropagation(); if (ime(e)) return; if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } };
  d.querySelector('[data-act=done]').onclick = save; d.onclose = () => { d.remove(); disk.quickDone(); }; d.oncancel = () => {};
  ta.focus();
}
