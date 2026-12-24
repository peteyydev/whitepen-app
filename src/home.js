/* Home. Down the side: find, everything, what you drew last, and your folders. Beside it, the folders themselves. Point at one and it opens far enough to show you what is really in it. */
import { h, popup, lasts, ime, combo, ICON } from './ui.js';
import { esc } from './page.js';
import { store, COLORS, bookById, addBook, removeBook, reduced } from './store.js';
import { setOf, plural, proof, caption, paintAll, lastOf, blank } from './project.js';
import { GROUPS, coverOf, inkOf, fresh, folder, mini } from './covers.js';
import { paperOf } from './paper.js';
import { ago, disk } from './save.js';
import { prefs, keep, icon, setNav, PAGES, settings, folderPage, deletedView, timeView, bringView, take, empty, trash, bin, purge, ask } from './more.js';
import { starters } from './starts.js';
import { nothing, ART } from './nothing.js';
import { asked, plain, best, around, wordsIn } from './find.js';
import { feedback } from './feedback.js';
import { whatsNew, short } from './news.js';
import { Seek } from './seek.js';
import { waiting } from './read.js';

const line = (d, w = 1.5) => `<svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const PIC = {
  find: line('m15 15-3.200-3.200M8 13A5 5 0 1 0 8 3a5 5 0 0 0 0 10Z'), all: line('M3 6h9v9H3zM6 3h9v9'), recent: line('M3 3h5v5H3zM10 3h5v5h-5zM3 10h5v5H3zM10 10h5v5h-5z'),
  moon: line('M14.500 10.700A6 6 0 0 1 7.300 3.500a6 6 0 1 0 7.200 7.200Z'), sun: line('M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 1.800v1.400M9 14.800v1.400M16.200 9h-1.400M3.200 9H1.800M14.100 3.900l-1 1M4.900 13.100l-1 1M14.100 14.100l-1-1M4.900 4.900l-1-1'),
  sort: line('M5 4v10M2.500 11.500 5 14l2.500-2.500M10 4.500h5.500M10 9h4M10 13.500h2.500', 1.4), plus: '<svg viewBox="0 0 12 12" width="12" height="12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 1v10M1 6h10"/></svg>',
};
const PIN = '<svg class="pin" viewBox="0 0 14 18" width="9" height="12" fill="currentColor" aria-hidden="true"><path d="M3 1h8v1.600L9.800 3.500l.5 4.200L13 10.200V12H7.800v5h-1.600v-5H1v-1.800l2.700-2.500.5-4.200L3 2.600Z"/></svg>';
const SORTS = { last: 'Last opened', name: 'Name', own: 'My order' };
/* How long the pointer has to rest before a folder opens, and how long after one has been open the next opens at once. */
const WAIT = 70, WARM = 300, WIDE = 136, TILE = 236, MOST = 24, HITS = 40;
const inkIn = (S) => S.sheets.map((s, k) => k).filter((k) => S.sheets[k].pages[0].length);

/* The order you see them in. Pinned ones keep the front. */
export function order() {
  const L = [...store.books], by = store.sort === 'name' ? (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) : store.sort === 'own' ? null : (a, b) => (b.seen || 0) - (a.seen || 0);
  if (by) L.sort(by); return [...L.filter((b) => b.pin), ...L.filter((b) => !b.pin)];
}
/* The sheets you drew on last. Ones from before Whitepen kept the time come after, folder by folder. */
const recent = () => order().flatMap((b) => { const S = setOf(b); return inkIn(S).map((k) => ({ b, k, t: S.sheets[k].t || 0 })); }).sort((a, b) => b.t - a.t).slice(0, MOST);
/* Names first, then anything you wrote, then the pages of your PDFs. */
function hits(q) {
  const low = asked(q), names = [], notes = [], pages = [], says = (t) => { const w = { text: t, ...plain(t) }, m = best(w, low); return m && around(w, m.spot, true); }; if (!low) return [];
  for (const b of order()) {
    const S = setOf(b), name = says(b.name); if (name) names.push({ b, k: S.at, name, line: ['', '', plural(S.sheets.length)] });
    /* One row for a sheet: what you wrote on it, else what the page on it says, else what the page is called. */
    S.sheets.forEach((s, k) => {
      let own, page, called; for (const el of s.pages[0]) { if (own || (page && el.type !== 'text')) continue; const w = wordsIn(el), m = w && best(w, low); if (m) { const x = { b, k, line: around(w, m.spot, el.type === 'text'), at: { id: el.id, n: m.n } }; if (el.type === 'text') own = x; else page = x; } else if (el.name) called ||= says(el.name); }
      if (own) notes.push(own); else if (page) pages.push(page); else if (called) pages.push({ b, k, line: called });
    });
  }
  return [...names, ...notes, ...pages];
}
const left = () => { const n = waiting(); return n ? `Your Mac is still reading ${n === 1 ? 'one scan or picture' : `${n} scans and pictures`}, so more may turn up.` : ''; }, still = () => h(`<p class="still" role="status">${left()}</p>`);
const lit = ([a, m, z]) => `${esc(a)}${m ? `<mark>${esc(m)}</mark>` : ''}${esc(z)}`;

const NEW = `<button type="button" class="new" aria-keyshortcuts="N">${PIC.plus}New folder</button>`;
export class Home {
  constructor(app) {
    this.app = app; this.view = 'all'; this.el = app.shelfEl; this.on = null;
    this.side = h(`<nav class="side" aria-label="Folders">
      <label class="row look">${PIC.find}<input type="text" placeholder="Find" autocomplete="off" spellcheck="false" aria-label="Find a folder or a sheet" aria-keyshortcuts="F"><kbd aria-hidden="true">F</kbd></label>
      <button type="button" class="row" data-view="all">${PIC.all}<span>All folders</span><i></i></button>
      <button type="button" class="row" data-view="recent">${PIC.recent}<span>Recent sheets</span><i></i></button>
      <h2>Folders</h2><ul></ul>${setNav()}<div class="upd" role="status"></div>
      <div class="foot"><button type="button" class="row" data-view="deleted">${icon('bin')}<span>Recently deleted</span><i></i></button><button type="button" class="row" data-act="feedback">${icon('say')}<span>Send feedback</span></button><button type="button" class="row" data-view="settings" aria-keyshortcuts="Meta+Comma">${icon('set')}<span>Settings</span><kbd aria-hidden="true">${combo('⌘ ,')}</kbd></button>
      <button type="button" class="row lamp" aria-keyshortcuts="L"></button></div></nav>`); purge();
    app.root.append(this.side); this.find = this.side.querySelector('.look input'); this.lamp = this.side.querySelector('.lamp'); this.light();
    this.el.append(h('<header class="top"></header>'), h('<div class="scroll" tabindex="-1"></div>')); [this.top, this.box] = this.el.children;
    this.box.addEventListener('scroll', () => this.el.toggleAttribute('data-under', this.box.scrollTop > 2), { passive: true });

    this.side.onclick = (e) => { const c = e.target.closest('button'); if (!c || app.book) return; if (c === this.lamp) return app.lights(); if (c.dataset.page) { this.page = c.dataset.page; return this.go('settings'); } if (c.dataset.act === 'home') return this.go('all'); if (c.dataset.act === 'feedback') return feedback(app); if (c.dataset.act === 'news') return whatsNew(app, this.coming); if (c.dataset.act === 'restart') return this.restart(c); if (c.dataset.view) return this.go(c.dataset.view); this.open(bookById(c.closest('[data-book]').dataset.book)); };
    this.find.oninput = () => { this.side.querySelector('.look').toggleAttribute('data-has', !!this.q); this.draw(); };
    this.find.onkeydown = (e) => {
      e.stopPropagation(); if (ime(e)) return;
      if (e.key === 'Escape') { e.preventDefault(); this.find.value = ''; this.find.oninput(); this.find.blur(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); app.root.dataset.keyed = ''; this.walk('arrowdown'); }
      if (e.key === 'Enter') { e.preventDefault(); this.box.querySelector('[data-hit]')?.click(); }
    };
    this.el.addEventListener('click', (e) => this.press(e));
    for (const n of [this.box, this.side]) n.addEventListener('contextmenu', (e) => { const b = bookById(e.target.closest('[data-book]')?.dataset.book); if (b) { e.preventDefault(); this.menu(b, e.clientX, e.clientY); } });
    for (const n of [this.box, this.side]) n.addEventListener('keydown', (e) => this.key(e));
    this.reach();
    /* Files dropped anywhere at home are brought in. */
    this.el.addEventListener('dragover', (e) => { if (app.book || !e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); this.el.dataset.dropping = ''; });
    this.el.addEventListener('dragleave', (e) => { if (!this.el.contains(e.relatedTarget)) delete this.el.dataset.dropping; });
    this.el.addEventListener('drop', (e) => { delete this.el.dataset.dropping; if (app.book || !e.dataTransfer?.files.length) return; e.preventDefault(); take(this, [...e.dataTransfer.files]); });
  }

  /* ---- What is on show ---- */
  get q() { return this.find.value.trim(); }
  go(v) { this.find.value = ''; this.side.querySelector('.look').removeAttribute('data-has'); this.view = v; this.box.scrollTop = 0; if (v === 'time') this.had = null; this.draw(); }
  draw() {
    this.unfan(true); this.top.onclick = null; const v = this.q ? 'find' : this.view, top = this.box.scrollTop, room = v === 'find' ? this.results() : this[v]();
    if (v === 'settings') this.side.dataset.mode = 'set'; else delete this.side.dataset.mode;
    this.el.dataset.view = v; this.rows(v); this.box.replaceChildren(room, ...[this.app.carry?.live].filter(Boolean)); this.box.scrollTop = v === this.was ? top : 0; this.was = v; this.el.toggleAttribute('data-under', this.box.scrollTop > 2);
  }
  head(title, right = '', sub = '') { this.top.innerHTML = `<div class="tt"><h1 title="${esc(title)}">${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div><span class="gap"></span>${right}`; this.top.toggleAttribute('data-sub', !!sub); }
  settings() { return settings(this); }
  deleted() { return deletedView(this); }
  time() { return timeView(this); }
  bring() { return bringView(this); }
  rows(v) {
    const L = order(), [all, late, gone] = this.side.querySelectorAll('[data-view=all], [data-view=recent], [data-view=deleted]'), ul = this.side.querySelector('ul'), keep = this.side.contains(document.activeElement) && document.activeElement.closest('[data-book]')?.dataset.book;
    all.lastChild.textContent = L.length || ''; late.lastChild.textContent = recent().length || ''; gone.lastChild.textContent = bin.length || ''; [all, late, gone, ...this.side.querySelectorAll('[data-page]')].forEach((n) => { if (n.dataset.view === v || (v === 'settings' && n.dataset.page === (this.page in PAGES ? this.page : 'general'))) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
    this.side.toggleAttribute('data-none', !L.length); const top = this.side.scrollTop;
    ul.innerHTML = L.map((b) => `<li data-book="${b.id}"${['choose', 'time'].includes(v) && this.of === b ? ' aria-current="true"' : ''}><button type="button" class="row" title="${esc(b.name)}">${mini(coverOf(b))}<span>${esc(b.name)}</span><i>${setOf(b).sheets.length}</i></button></li>`).join(''); this.side.scrollTop = top;
    if (keep) ul.querySelector(`[data-book="${keep}"] button`)?.focus({ preventScroll: true });
  }
  row(b) { return this.side.querySelector(`[data-book="${b.id}"]`); }
  item(b) { return this.box.querySelector(`.folders [data-book="${b.id}"]`); }
  sorted() { this.rows('all'); const n = this.top.querySelector('.by span'); if (n) n.textContent = SORTS[store.sort]; }

  all() {
    const L = order(); this.head('All folders', L.length ? `<button type="button" class="by" aria-haspopup="menu" aria-label="Sorted by ${SORTS[store.sort].toLowerCase()}. Change"><span>${SORTS[store.sort]}</span>${PIC.sort}</button><button type="button" class="new" aria-keyshortcuts="N">${PIC.plus}New folder</button>` : '');
    if (!L.length) return nothing(folder('blue'), 'No folders yet', 'Make one for anything you draw or write. Your sheets live inside it.', NEW);
    return h(`<ul class="folders">${L.map((b) => { const n = setOf(b).sheets.length; return `<li data-book="${b.id}"${b.pin ? ' data-pin' : ''}><button type="button" class="open" aria-label="Open ${esc(b.name)}, ${plural(n)}${b.pin ? ', pinned' : ''}"></button>${folder(coverOf(b), '<span class="fan"></span>')}<span class="hit"></span><span class="name" title="${esc(b.name)}">${esc(b.name)}</span><span class="n">${b.pin ? PIN : ''}<span>${plural(n)}</span></span><button type="button" class="more" aria-label="Change ${esc(b.name)}" aria-haspopup="menu">${ICON.more}</button></li>`; }).join('')}</ul>`);
  }
  recent() {
    const L = this.list = recent(); this.head('Recent sheets'); if (!L.length) return nothing(ART.recent(), 'Nothing drawn yet', 'Sheets you draw or write on show up here, newest first.', store.books.length ? `<button type="button" class="new" data-act="first">${PIC.plus}New sheet</button>` : NEW);
    const el = h(`<ul class="tiles">${L.map(({ b, k, t }, i) => { const c = caption(setOf(b).sheets[k]); return `<li><button type="button" data-hit="${i}" aria-label="${esc(c)}, sheet ${k + 1} in ${esc(b.name)}"><span class="th"></span><b title="${esc(c)}">${esc(c)}</b><span class="in">${mini(coverOf(b))}<span>${esc(b.name)}</span>${t ? `<time>${ago(t)}</time>` : ''}</span></button></li>`; }).join('')}</ul>`);
    el.querySelectorAll('.th').forEach((n, i) => n.append(proof(setOf(L[i].b), L[i].k, TILE))); return el;
  }
  results() { const q = this.q, all = hits(q); this.told = all.length; const L = this.list = all.slice(0, HITS), nf = new Set(all.map((x) => x.b)).size; this.head(`Find “${q}”`, '', all.length ? `${plural(all.length)} in ${nf} ${nf === 1 ? 'folder' : 'folders'}` : '');
    if (!L.length) { const n = nothing(ART.find(q), `Nothing says “${esc(q)}”`, 'Find looks at folder names, what you’ve written, and the words in your PDFs and pictures.', '<button type="button" class="plain" data-act="clear">Clear</button><kbd aria-hidden="true">Esc</kbd>'); n.prepend(h('<p class="sr" role="status">0 found</p>')); n.append(still()); return n; }
    const el = h(`<div class="found"><p class="sr" role="status">${all.length} found</p><ul>${L.map(({ b, k, name, line: t }, i) => { const c = caption(setOf(b).sheets[k]); return `<li><button type="button" data-hit="${i}"><span class="th"></span><span class="tx"><b title="${esc(name ? b.name : c)}">${name ? lit(name) : esc(c)}</b><span title="${esc(t.join(''))}">${lit(t)}</span></span><span class="in">${mini(coverOf(b))}<span>${esc(b.name)}</span><i>· Sheet ${k + 1}</i></span></button></li>`; }).join('')}</ul><p class="hint">Find looks at folder names, what you’ve written, and the words in your PDFs and pictures. ↑↓ to move, Return to open.</p>${all.length > HITS ? `<p class="rest">The first ${HITS} of ${all.length}. Type a bit more to narrow it down.</p>` : ''}</div>`);
    el.append(still()); el.querySelectorAll('.th').forEach((n, i) => n.append(proof(setOf(L[i].b), L[i].k, 108))); return el;
  }
  /* Another scan has been read. If it says what you are looking for it joins the rest, unless you are already on your way down the list. */
  heard() {
    if (this.app.book || this.was !== 'find') return; const line = this.box.querySelector('.still'); if (!line) return;
    if (!this.box.contains(document.activeElement) && this.told !== hits(this.q).length) return this.draw(); line.textContent = left();
  }

  /* ---- Choosing what a folder is made of ---- */
  covers(now) { return Object.entries(GROUPS).map(([g, L]) => `<fieldset><legend>${g}</legend><div class="kinds">${Object.entries(L).map(([id, n]) => `<label><input type="radio" name="cover" value="${id}"${id === now ? ' checked' : ''}>${folder(id)}<span>${n}</span></label>`).join('')}</div></fieldset>`).join(''); }
  choose(b = this.of) { this.of = b; return folderPage(this, b); }
  make() { return folderPage(this, null); }
  typed(f) { f.onkeydown = (e) => { if (e.key === 'Escape' && !ime(e)) { e.stopPropagation(); e.preventDefault(); f.back(); } }; return f; }
  /* Where a sheet lying in this folder would be. */
  sheetIn(n) { const r = n.getBoundingClientRect(), w = r.width * 0.9; return { left: r.left + r.width * 0.05, top: r.top + r.height * 0.2, width: w, height: w * 0.459 }; }

  /* ---- Pointing at a folder. The folder itself never moves, so it is never out from under you. ---- */
  reach() {
    let x = 0, y = 0, t = 0, at = null, last = -1e4; const { box } = this;
    const off = () => { clearTimeout(t); at = null; if (this.on) last = performance.now(); this.unfan(); };
    box.addEventListener('pointermove', (e) => {
      /* Things that scroll past under a pointer that is not moving do not open. */
      if (e.pointerType !== 'mouse' || (e.clientX === x && e.clientY === y)) return; x = e.clientX; y = e.clientY; if (this.app.carry.li || this.app.book) return;
      const li = prefs.point ? e.target.closest('.folders > li') : null; if (li !== at) { off(); at = li; if (li) t = setTimeout(() => this.fan(li), performance.now() - last < WARM ? 0 : WAIT); }
      if (li && this.on === li) this.raise(li, e.target.closest('.sh'));
    });
    box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
    box.addEventListener('focusin', (e) => { const li = e.target.closest('.folders > li'); if (!li || !('keyed' in this.app.root.dataset) || e.target.matches('input')) return; this.fan(li); this.raise(li, e.target.closest('.sh')); });
    box.addEventListener('focusout', (e) => { const li = e.target.closest('.folders > li'); if (li && li === this.on && !li.contains(e.relatedTarget) && !li.matches(':hover')) this.unfan(); });
  }
  /* The sheet you were on is in front, with up to two of its neighbours behind it. Nothing is drawn until you ask to see it. */
  fill(li, S = setOf(bookById(li.dataset.book))) {
    const fan = li.querySelector('.fan'), key = `${S.at}`; if (fan.dataset.at === key && fan.firstChild) return fan; fan.dataset.at = key;
    const near = inkIn(S).filter((k) => k !== S.at).sort((a, b) => Math.abs(a - S.at) - Math.abs(b - S.at) || a - b).slice(0, 2).sort((a, b) => a - b), side = near.length === 2 ? ['l', 'r'] : [near[0] < S.at ? 'l' : 'r'];
    fan.replaceChildren(...[...near.map((k, i) => [k, side[i]]), [S.at, 'm']].map(([k, w]) => { const n = h(`<button type="button" class="sh ${w}" data-k="${k}" tabindex="-1" aria-label="Open sheet ${k + 1}, ${esc(caption(S.sheets[k]))}"></button>`); n.append(proof(S, k, WIDE)); return n; }));
    fan.getBoundingClientRect(); return fan;
  }
  fan(li) { if (this.on === li || !li.isConnected || this.app.carry.li) return; this.unfan(); this.on = li; this.fill(li).querySelectorAll('.sh').forEach((n) => { n.tabIndex = 0; }); li.dataset.fan = ''; const r = this.row({ id: li.dataset.book }); if (r) r.dataset.near = ''; }
  unfan(now) {
    const li = this.on; this.side.querySelectorAll('[data-near]').forEach((n) => delete n.dataset.near); if (!li) return; this.on = null; this.raise(li, null); li.querySelectorAll('.sh').forEach((n) => { n.tabIndex = -1; });
    if (now) { li.dataset.still = ''; delete li.dataset.fan; li.getBoundingClientRect(); delete li.dataset.still; } else delete li.dataset.fan;
  }
  /* A sheet you point at comes up a little, and the folder says which one it is. */
  raise(li, sh) {
    if (li.up === sh) return; li.up && delete li.up.dataset.up; li.up = sh; if (sh) sh.dataset.up = ''; const b = bookById(li.dataset.book), name = li.querySelector('.name'), n = li.querySelector('.n span'); if (!b || !name) return; const S = setOf(b), k = sh && +sh.dataset.k;
    name.textContent = sh ? caption(S.sheets[k]) : b.name; n.textContent = sh ? `Sheet ${k + 1} of ${S.sheets.length}` : plural(S.sheets.length);
  }

  /* ---- Opening and putting away ---- */
  press(e) {
    const { app } = this; if (app.book) return; if (e.target.closest('.new[aria-keyshortcuts]')) return app.newBook();
    const act = e.target.closest('.none [data-act]')?.dataset.act; if (act === 'first') return this.starters(lastOf(order())); if (act === 'clear') { this.find.value = ''; this.find.oninput(); return this.find.focus(); }
    const by = e.target.closest('.by:not([data-act])'); if (by) return this.sorts(by);
    const hit = e.target.closest('[data-hit]'); if (hit) { const { b, k, at } = this.list[+hit.dataset.hit]; return this.open(b, k, hit.querySelector('.proof'), at && { q: this.q, at }); }
    const li = e.target.closest('.folders > li'); if (!li || e.target.closest('input')) return; const b = bookById(li.dataset.book), more = e.target.closest('.more'), sh = e.target.closest('.sh');
    if (more) { const r = more.getBoundingClientRect(); return this.menu(b, r.left, r.bottom + 4, more); }
    if (sh) return this.open(b, +sh.dataset.k, sh); if (e.target.closest('.open, .hit')) this.open(b);
  }
  /* Opened from Find, it goes on to the words you were looking for. */
  open(b, k, from, found) {
    if (k !== undefined) setOf(b).at = k; const r = this.flat(from || this.spot(b)); b.seen = Date.now(); if (this.find.value) this.find.value = '';
    const { app } = this; app.openFrom(b, r, false, 0, found && (() => { if (app.set?.b !== b || !app.book) return; const s = new Seek(app, found.q, found.at); if (s.cur) { app.seek = s; s.see(); } }));
  }
  /* The thing a sheet comes out of, and goes back into: itself in an open folder, its picture, or the folder's row down the side. */
  spot(b) {
    const S = setOf(b), li = this.item(b), seen = (n) => { const r = n.getBoundingClientRect(), o = this.box.getBoundingClientRect(); return r.bottom > o.top && r.top < o.bottom; };
    if (li && seen(li)) return this.fill(li).querySelector(`[data-k="${S.at}"]`);
    if (this.was === 'recent') { const n = this.box.querySelectorAll('[data-hit] .proof')[this.list.findIndex((x) => x.b === b && x.k === S.at)]; if (n && seen(n)) return n; }
    return this.row(b).querySelector('.mini');
  }
  /* Where it is with the lean taken out, and how much it leans. */
  flat(n) { const p = n.matches('.sh') ? n.firstElementChild : n, r = p.getBoundingClientRect(), w = p.offsetWidth, hh = p.offsetHeight, m = getComputedStyle(n).transform, lean = m === 'none' ? 0 : new DOMMatrix(m); return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - hh) / 2, width: w, height: n.matches('.mini') ? w * 0.459 : hh, lean: lean ? Math.atan2(lean.b, lean.a) * 180 / Math.PI : 0 }; }
  hide(b, on) { if (this.gone) this.gone.style.visibility = ''; this.gone = null; if (!on || !this.box.firstChild) return; const n = this.spot(b); if (n.matches('.mini')) return; this.gone = n; n.style.visibility = 'hidden'; }
  /* Coming home. The folder is open and waiting, the sheet arrives just above it, and then it goes in and the folder shuts. */
  back(b) {
    this.draw(); (this.item(b) || this.row(b)).scrollIntoView({ block: 'nearest' }); const n = this.spot(b), li = n.closest('.folders > li');
    if (li) { li.dataset.still = ''; this.fan(li); li.dataset.coming = ''; li.getBoundingClientRect(); delete li.dataset.still; }
    const r = this.flat(n); this.hide(b, true); return r;
  }
  put(b) {
    this.hide(b, false); const li = this.item(b), n = li && 'coming' in li.dataset ? li : null; this.box.querySelectorAll('[data-coming]').forEach((x) => delete x.dataset.coming);
    if (n) setTimeout(() => { if (this.on === n && !n.matches(':hover') && !(n.contains(document.activeElement) && 'keyed' in this.app.root.dataset)) this.unfan(); }, reduced() ? 0 : 200);
    (li?.querySelector('.open') || this.box.querySelector('[data-hit]') || this.row(b)?.querySelector('button'))?.focus({ preventScroll: true });
  }

  /* ---- Changing a folder ---- */
  sorts(by) {
    const r = by.getBoundingClientRect(); popup(this.app, { of: 'sort', label: 'Sort by', x: r.left, y: r.bottom + 4, back: by, byMore: true, items: Object.entries(SORTS).map(([k, name]) => ({ name, on: k === store.sort, run: () => { if (k === 'own' && store.sort !== 'own') store.books = order(); store.sort = k; store.touch?.(); this.app.regroup(() => this.draw()); this.top.querySelector('.by')?.focus({ preventScroll: true }); } })) });
  }
  menu(b, x, y, more) {
    const back = more || this.item(b)?.querySelector('.open') || this.row(b).querySelector('button'), S = setOf(b), again = () => this.app.regroup(() => this.draw());
    const dyes = () => Object.entries(COLORS).map(([k, name]) => ({ name, dot: k, on: S.sheets.every((s) => s.color === k), run: () => { paintAll(S, k); store.touch?.(); this.draw(); } }));
    popup(this.app, { of: b.id, label: b.name, x, y, back, byMore: !!more, items: [{ name: 'Rename', run: () => this.rename(b) }, { name: 'New sheet…', run: () => this.starters(b) }, '-', { name: 'Change folder…', run: () => { this.of = b; this.go('choose'); } }, { name: 'Go back in time…', run: () => { this.of = b; this.pickAt = 1; this.go('time'); } }, { name: 'Sheet colour…', keep: true, run: (m) => { m.fill(dyes(), 'Sheet colour'); ('keyed' in this.app.root.dataset ? m.querySelector('[aria-checked="true"]') || m.querySelector('button') : m).focus(); } }, { name: b.pin ? 'Unpin' : 'Pin to the front', run: () => { if (b.pin) delete b.pin; else b.pin = true; store.touch?.(); again(); } }, '-', { name: 'Delete…', cls: 'bad', run: () => this.remove(b) }] });
  }
  rename(b) {
    if (!this.item(b)) this.go('all'); const li = this.item(b), name = li.querySelector('.name'), f = h('<input class="rename" aria-label="Folder name" maxlength="120" spellcheck="false">'); this.unfan(); li.scrollIntoView({ block: 'nearest' });
    f.value = b.name; name.replaceWith(f); f.focus({ preventScroll: true }); f.select(); let done = false;
    const end = (save) => { if (done) return; done = true; if (save) { b.name = f.value.trim() || 'Untitled'; store.touch?.(); } this.draw(); this.item(b)?.querySelector('.open').focus({ preventScroll: true }); };
    f.onblur = () => end(true); f.onkeydown = (e) => { e.stopPropagation(); if (ime(e)) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); end(e.key === 'Enter'); } };
  }
  /* Deleting a folder puts it in Recently deleted, where it waits for 30 days. */
  remove(b) {
    const { app } = this, go = () => { trash(this, b); app.regroup(() => this.draw()); (this.box.querySelector('.open') || this.el.querySelector('.new'))?.focus({ preventScroll: true }); app.say(`“${b.name}” is in Recently deleted.`, 'Undo', () => { const i = bin.findIndex((x) => x.b === b); if (i >= 0) { bin.splice(i, 1); store.books.push(b); store.touch?.(); app.regroup(() => this.draw()); } }); };
    if (!prefs.ask) return go();
    ask(app, { title: `Delete “${b.name}”?`, text: `${app.loses(b)} It waits in Recently deleted for 30 days, so you can put it back.`, go: 'Delete folder', run: go });
  }
  starters(b) { starters(this.app, b, (els) => { const S = setOf(b), at = S.sheets[S.at]; S.sheets.push(Object.assign(blank(b, els), { paper: paperOf(at), color: at.color, t: Date.now() })); S.at = S.sheets.length - 1; store.touch?.(); this.draw(); this.open(b); }, () => { this.of = b; this.go('choose'); }); }

  /* ---- Keys ---- */
  key(e) {
    const b = bookById(e.target.closest?.('[data-book]')?.dataset.book); if (!b || e.target.matches('input') || this.app.book) return;
    if (e.key === 'F2') { e.preventDefault(); this.rename(b); } if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.remove(b); }
  }
  walk(k) {
    const L = [...this.box.querySelectorAll('.open, [data-hit]')], at = document.activeElement, i = L.indexOf(at.closest('.folders > li')?.querySelector('.open') || at); if (!L.length) return; if (i < 0) return L[0].focus();
    const y = (n) => n.closest('li').offsetTop, c = L.filter((n) => y(n) === y(L[0])).length, to = i + { arrowleft: -1, arrowright: 1, arrowup: -c, arrowdown: c }[k];
    if (to < 0 && this.q) return this.find.focus(); if (L[to]) { L[to].focus({ preventScroll: true }); L[to].closest('li').scrollIntoView({ block: 'nearest' }); } else if (to >= L.length && y(L.at(-1)) > y(L[i])) L.at(-1).focus();
  }
  onKey(e, k) {
    const { app } = this, el = document.activeElement, li = el.closest?.('.folders > li');
    if (e.altKey && li && k.startsWith('arrow') && !e.metaKey && !e.ctrlKey) { const L = app.carry.all(), c = L.filter((n) => n.offsetTop === L[0].offsetTop).length; app.carry.step(li, { arrowleft: -1, arrowright: 1, arrowup: -c, arrowdown: c }[k]); return true; }
    if ((e.metaKey || e.ctrlKey) && k === ',') { this.go('settings'); return true; }
    if (k === 'escape' && ['settings', 'deleted', 'time', 'bring'].includes(this.was) && !e.target.matches?.('input[type=text]')) { if (this.was === 'bring') empty(this); this.go('all'); return true; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input')) return false;
    if (k === '/' || k === 'f') { this.find.focus(); this.find.select(); return true; }
    if (k === '?') { this.page = 'keys'; this.go('settings'); return true; }
    if (k === 'l' || k === 'd') { app.lights(); return true; } if (k === 'n') { app.newBook(); return true; }
    if (['choose', 'make'].includes(this.was)) { if (k === 'escape') { this.box.querySelector('form').back(); return true; } return false; }
    if (k === 'enter' && el === document.body && this.was === 'all' && store.books.length && !app.act) { this.open(lastOf(order())); return true; }
    if (k.startsWith('arrow') && ['all', 'recent', 'find'].includes(this.was)) { this.walk(k); return true; }
    return false;
  }
  /* A new Whitepen is here. It waits at the side, and goes in when you quit if you take no notice. */
  update(u) {
    this.coming = u; this.side.querySelector('.upd').innerHTML = u ? `<b>Whitepen ${esc(short(u.version))} is ready</b><span>It goes in when you quit.</span><div><button type="button" class="new" data-act="restart">Restart now</button><button type="button" class="link" data-act="news">What’s new</button></div>` : '';
  }
  async restart(b) { if (b.ariaDisabled === 'true') return; b.ariaDisabled = 'true'; b.textContent = 'Restarting…'; const r = await disk.restart(); if (!r?.error) return; b.ariaDisabled = null; b.textContent = 'Restart now'; if (r.error.code !== 'STAY') this.app.say('That didn’t work. It will go in when you quit.'); }
  light() { const dark = 'dark' in this.app.root.dataset, sys = matchMedia('(prefers-color-scheme: dark)').matches; if (this.ready && !(prefs.theme === 'system' && dark === sys) && prefs.theme !== (dark ? 'dark' : 'light')) { prefs.theme = dark ? 'dark' : 'light'; keep(); } this.lamp.innerHTML = `${dark ? PIC.sun : PIC.moon}<span>Lights ${dark ? 'on' : 'off'}</span><kbd aria-hidden="true">L</kbd>`; }
}
