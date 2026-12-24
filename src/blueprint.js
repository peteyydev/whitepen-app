import { Editor } from './editor.js';
import { Spring } from './spring.js';
import { h, sendOff, callBack, linger, ime, popup, combo, ICON } from './ui.js';
import { makePage, esc } from './page.js';
import { SHEET, CM, EDGE } from './content.js';
import { printSheet, wash, SIDE } from './sheet.js';
import { plate, corners } from './plate.js';
import { lastOf, blank, setOf, caption, plural, cms, stampFor, placeStamp, printed, proof, even, paintAll, wear } from './project.js';
import { Home, order } from './home.js';
import { dress, theme, quick, sig, prefs, bin } from './more.js';
import { looseSheet } from './save.js';
import { starters } from './starts.js';
import { BAR, strap, numbers } from './bar.js';
import { rod, turn, ROLLER } from './rolls.js';
import { Hello } from './hello.js';
import { Send, copyOf } from './send.js';
import { Key } from './key.js';
import { Carry } from './carry.js';
import { Sort } from './sort.js';
import { Seek } from './seek.js';
import { wordsIn } from './find.js';
import { many } from './words.js';
import { boxed } from './boxes.js';
import { paperOf, tiles, inks } from './paper.js';
import { drawHold, around } from './hold.js';
import { cursor, stretch, PICK } from './cursor.js';
import { TOOLS, ONCE, INKS, other } from './editor.js';
import { KIND_NAME, KINDS, NIBS, NIB_NAME, inked } from './lines.js';
import { store, tune, reduced, PW, PH, setPaper, SIZES, SIZE_NAME, heightOf, addBook, COLORS } from './store.js';

const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const MAC = /mac/i.test(navigator.userAgent), one = (v) => (Math.round(v * 10) / 10).toFixed(1);

const TOOL_NAME = Object.fromEntries(TOOLS.map(([id, n]) => [id, n]));
/* The kind of line, drawn rather than named. Press it for the next one. */
const SAMPLE = { undefined: 'M1 6h38', dash: 'M1 6h8m7 0h8m7 0h8', chain: 'M1 6h13m5 0h2m5 0h13' };
/* The letter at the four heights, the way a lettering guide has them side by side. */
const sizeCells = (now) => `<span class="sizes" role="group" aria-label="Lettering size">${Object.keys(SIZES).map((k) => `<button type="button" class="cell" data-do="size" data-size="${k}" aria-pressed="${k === now}" aria-label="${SIZE_NAME[k]}" title="${SIZE_NAME[k]}"><i aria-hidden="true">A</i></button>`).join('')}</span>`;
/* The four thicknesses, each one stroke of the pen. */
const nibCells = (now) => `<span class="sizes nibs" role="group" aria-label="Thickness">${Object.keys(NIBS).map((k, n) => `<button type="button" class="cell" data-do="nib" data-nib="${k}"${k === (now || 'medium') ? ' data-now' : ''} aria-pressed="${k === now}" aria-label="${NIB_NAME[k]}" title="${NIB_NAME[k]} (W for the next)"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path stroke-width="${[1.3, 2.6, 4.6, 7.4][n]}" d="M6.500 17.500 17.500 6.500"/></svg></button>`).join('')}</span>`;
const alignCell = (el) => { const k = el.align || (el.in ? 'center' : 'left'), x = { left: () => 1, center: (w) => (20 - w) / 2, right: (w) => 19 - w }[k]; return `<button type="button" class="cell align" data-do="align" aria-label="Lines start ${{ left: 'on the left', center: 'in the middle', right: 'on the right' }[k]}. Change" title="${{ left: 'Left', center: 'Centred', right: 'Right' }[k]}"><svg viewBox="0 0 20 16" width="20" height="16" aria-hidden="true"><path d="${[18, 10, 14].map((w, n) => `M${x(w)} ${3 + n * 5}h${w}`).join('')}"/></svg></button>`; };
const lineCell = (k) => { const n = KINDS[(KINDS.indexOf(k) + 1) % KINDS.length]; return `<button type="button" class="cell" data-do="line" aria-label="${KIND_NAME[k]} line. Change to ${KIND_NAME[n].toLowerCase()}" title="${KIND_NAME[k]}"><svg class="kind" viewBox="0 0 40 12" width="40" height="12" aria-hidden="true"><path d="${SAMPLE[k]}"/></svg><kbd aria-hidden="true">K</kbd></button>`; };

/* What the toolbar takes from the left when it stands there. */
const RAIL = 90;
/* And what undo and the zoom take from the foot. */
const FOOT = 64;
/* Opening is two moves: picked up as a roll and put down at the left, then rolled out. This is where one becomes the other. */
const DOWN = 0.36;

/* Blueprint: folders of sheets, and each sheet opens out on the desk. */
export class Blueprint {
  constructor(root) {
    root.classList.add('win', 'v-blue');
    this.root = root; this.book = null; this.ac = new AbortController();
    this.editor = new Editor(this);
    this.ro = new ResizeObserver(() => { this.size(); this.editor.drawSel(); });
    this.shelfEl = h('<section class="shelf"></section>'); this.scene = h('<div class="scene" hidden></div>'); root.append(this.shelfEl, this.scene);
    this.bench = h('<div class="bench" hidden><div class="under"></div><div class="under"></div><div class="mat"></div><canvas class="grid"></canvas><div class="world"></div><i class="tug r"></i><i class="tug b"></i><i class="tug c"></i><svg class="hold" aria-hidden="true"></svg><div class="gauge" hidden></div></div>');
    const $ = (s) => this.bench.querySelector(s);
    this.mat = $('.mat'); this.world = $('.world'); this.grid = $('.grid'); this.gauge = $('.gauge'); this.holds = $('.hold'); this.tugs = [...this.bench.querySelectorAll('.tug')]; this.unders = [...this.bench.querySelectorAll('.under')];
    this.dock = h('<div class="dock" hidden></div>'); [this.undos, this.zooms] = corners(this);
    root.append(this.bench, this.dock, this.undos, this.zooms); this.dress(); this.home = new Home(this); this.carry = new Carry(this, this.home.box);
    this.restyle();
    this.cam = { x: 0, y: 0, z: 1 }; this.drawn = 0; this.whole = true;
    const on = (t, f, o) => root.addEventListener(t, f, { signal: this.ac.signal, ...o });
    on('wheel', (e) => this.wheel(e), { passive: false });
    /* What you do with a key happens at once. Only the hand gets the movement. */
    for (const t of ['pointermove', 'pointerdown']) on(t, () => { delete root.dataset.keyed; }, { capture: true });
    on('pointerover', (e) => this.tips(e.target.closest?.('.strap .key, .nums [data-do="add"], .tools button'))); on('pointerleave', () => this.tips(null));
    on('pointerdown', (e) => { const b = e.target.closest?.('.strap .key, .nums [data-do="add"], .tools button'); if (b) b.dataset.hush = ''; }, { capture: true });
    on('pointerdown', (e) => this.grab(e), { capture: true });
    on('pointermove', (e) => this.track(e)); 
    on('contextmenu', (e) => this.context(e));
    addEventListener('keyup', (e) => { if (e.key === ' ' && root.dataset.pan === '') delete root.dataset.pan; }, { signal: this.ac.signal });
    addEventListener('keyup', (e) => { const p = this.peek; if (!p || e.code !== p.code) return; this.peek = null; if (e.timeStamp - p.at > 380) this.keyTo(false); }, { signal: this.ac.signal });
    addEventListener('blur', () => { delete root.dataset.pan; }, { signal: this.ac.signal });
    addEventListener('pointerup', () => { this.gauge.hidden = true; }, { signal: this.ac.signal });
    this.tugs.forEach((p) => p.addEventListener('pointerdown', (e) => this.tug(e, p)));
  }

  /* The first name waits until you mean it. Once one is showing, the next is there at once, until you have been away a moment. Press, and it is out of your way. */
  tips(b) {
    if (b === this.tipOn) return; if (this.tipOn) delete this.tipOn.dataset.hush; this.tipOn = b || null; clearTimeout(this.tipT);
    if (!b) this.tipT = setTimeout(() => { delete this.root.dataset.tips; }, 300); else if (!('tips' in this.root.dataset)) this.tipT = setTimeout(() => { if (!('hush' in b.dataset)) this.root.dataset.tips = ''; }, 640);
  }
  start() { this.ro.observe(this.root); this.size(); dress(this); this.editor.nib = Object.keys(NIBS)[prefs.thick] || 'medium'; theme(this); this.home.ready = true; this.shelf(); this.editor.setTool('text'); if (prefs.opens === 'last' && store.books.length) requestAnimationFrame(() => { if (!this.book && !this.hello) this.home.open(lastOf(order())); }); }

  dress() {
    document.documentElement.style.setProperty('--bar', BAR + 'px'); this.strap = strap(); this.root.append(this.strap);
    const Q = (c) => this.strap.querySelector(c);
    this.nums = Q('.nums'); this.whose = Q('.whose button'); this.near = Q('.near'); this.lamp = Q('[data-do="lights"]');
    /* What you can do with what you hold floats by it, off the bar. */
    this.grip = h('<div class="holdbar" role="toolbar" aria-label="What you have picked" hidden></div>'); this.root.append(this.grip);
    for (const n of [this.strap, this.grip]) { n.onpointerdown = (e) => { if (!e.target.matches('input')) e.preventDefault(); }; n.onclick = (e) => { const c = e.target.closest('button'); if (c) this.does(c); }; }
    this.whose.onclick = (e) => { e.stopPropagation(); if (this.free() || this.over) this.rename(this.whose); };
  }

  /* ---- Home ---- */
  does(c) {
    if (c.dataset.do !== 'key') this.keyTo(false);
    /* Pressed again, + puts the card away. */
    if (this.starting) { this.starting(); if (c.dataset.do === 'add') return; }
    /* A copy on the desk goes away for whatever you press next. */
    if (this.sender && !['send', 'lights'].includes(c.dataset.do)) this.sender.close();
    if (!['shelf', 'all'].includes(c.dataset.do) && this.q && !(this.over && 'k' in c.dataset)) this.settle();
    if ('k' in c.dataset) return this.over && !this.out ? this.pick(+c.dataset.k) : this.go(+c.dataset.k - this.set.at);
    ({ shelf: () => this.close(), add: () => this.newSheet(), all: () => (this.over && !this.out ? this.pick(this.set.at) : this.spread()), whole: () => (this.over ? this.pick(this.set.at) : this.fit()), lights: () => this.lights(), paper: () => this.papers(), send: () => this.send(), key: () => this.keyTo(), dup: () => this.editor.act('dup'), del: () => this.editor.act('del'), size: () => this.editor.letter(c.dataset.size), align: () => this.editor.act('align'), words: () => this.editor.act('words'), copy: () => this.editor.act('copy'), every: () => this.editor.act('every'), line: () => this.editor.act('line'), nib: () => (/fold/.test(this.strap.dataset.tight) ? this.editor.heavier(1) : this.editor.act(c.dataset.nib)), shade: () => this.editor.act('shade'), straight: () => this.editor.act('straight'), group: () => this.editor.act('group'), ungroup: () => this.editor.act('ungroup') })[c.dataset.do]?.();
  }
  shelf() { this.shelfEl.hidden = false; this.shelfEl.inert = false; this.home.draw(); }
  /* Whatever changed places goes there from where it was. */
  regroup(f) {
    const all = () => [...this.shelfEl.querySelectorAll('[data-book]')], was = new Map(all().map((n) => [n.dataset.book, n.getBoundingClientRect()])); f(); if (reduced() || 'keyed' in this.root.dataset) return;
    all().forEach((n) => { const a = was.get(n.dataset.book), r = a && n.getBoundingClientRect(), x = a && a.left - r.left, y = a && a.top - r.top; if (a && Math.hypot(x, y) > 1) n.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 280 / tune.speed, easing: 'cubic-bezier(.22, 1, .36, 1)' }); });
  }
  loses(b) { const n = setOf(b).sheets.filter((s) => s.pages[0].length).length; return n ? `${plural(n)} will go with it.` : 'There is nothing drawn in it.'; }
  newBook() { this.settle(); this.shelfEl.hidden = false; this.home.go('make'); }

  /* The very first time. */
  welcome() { this.shelfEl.hidden = true; this.hello = new Hello(this); }
  /* What the welcome ends in: an ordinary folder with what you made in it, open at a clean sheet with the pen in your hand. */
  moveIn({ name, color, cover, els }) {
    const b = addBook(name, color), S = setOf(b); b.cover = cover; if (els.length) { S.sheets[0].pages[0] = els; S.sheets[0].t = Date.now(); S.sheets.push(blank(b)); S.at = 1; }
    store.touch?.(); this.shelf(); this.editor.setTool('pen'); this.openFrom(b, { left: 0, top: 0, width: 1, height: 1 }, false, DOWN); this.settle(); delete this.root.dataset.flash;
  }
  onSave() { this.unsay?.(); this.hello?.learnt(); }
  onTidy() { this.hello?.learnt(); }

  /* ---- Camera: screen = cam + sheet × zoom ---- */
  box() { const r = this.root.getBoundingClientRect(); return { W: r.width, H: r.height, L: r.left, T: r.top }; }
  /* Where the toolbar goes. The sheet is wide, so in most windows height is what runs out: down the left the toolbar uses space the sheet could not, and the sheet gets bigger.
     It is worked out from the window and a new sheet, never from the sheet you are on, so it does not jump about between sheets. */
  place({ W, H }) {
    const z = (l, f) => Math.min((W - 28 - l) / SHEET.w, (H - BAR - 12 - f) / SHEET.h), tall = H - BAR >= 575, left = z(RAIL, FOOT), foot = z(12, 88), most = z(12, FOOT), at = tune.stay;
    if (at === 'left' || (at === 'auto' && tall && left >= foot * 0.92 && left >= most * 0.9)) return { rail: true, up: tall };
    return { rail: false, up: at === 'up' || (at === 'auto' && foot >= most * 0.9) };
  }
  fitCam() {
    const b = this.box(), { W, H } = b, { rail, up } = this.place(b), l = rail && up ? RAIL : 12, f = up && !rail ? 88 : FOOT, z = Math.min((W - 28 - l) / PW, (H - BAR - 12 - f) / PH);
    return { z, x: Math.max(l + 8, (W - PW * z) / 2), y: BAR + 12 + (H - BAR - 12 - f - PH * z) / 2 };
  }
  bound(c) {
    const { W, H } = this.box(), w = PW * c.z, hh = PH * c.z;
    c.x = clamp(c.x, Math.min(W * 0.5, W - 60) - w, W * 0.5); c.y = clamp(c.y, H * 0.5 - hh, H * 0.5);
    return c;
  }
  limits() { const f = this.fitCam().z; return [f * 0.6, Math.max(4, f * 4)]; }
  zoomAt(px, py, z) { const c = this.cam; return this.bound({ z, x: px - ((px - c.x) / c.z) * z, y: py - ((py - c.y) / c.z) * z }); }
  halt() { this.glide?.stop(); this.glide = null; this.below?.remove(); this.below = null; }
  move(c) { this.halt(); this.whole = false; this.cam = c; this.soon(); }
  fly(to, whole = false, done) {
    const from = { ...this.cam }; this.glide?.stop(); this.whole = whole;
    const s = this.glide = new Spring(0, { response: () => 380, onUpdate: (v) => { this.cam = { x: mix(from.x, to.x, v), y: mix(from.y, to.y, v), z: mix(from.z, to.z, v) }; this.render(); }, onRest: () => { if (this.glide === s) this.halt(); done?.(); } });
    s.to(1);
  }
  fit() { if (this.free()) this.fly(this.fitCam(), true); }
  /* The zoom buttons work on the middle of the desk. Out past the whole sheet is every sheet. */
  zoomBy(up) { const { W, H } = this.box(), [lo, hi] = this.limits(), z = this.cam.z * (up ? 1.4 : 1 / 1.4); if (!up && z < lo) return this.spread(); if (this.free()) this.fly(this.zoomAt(W / 2, (H + BAR) / 2, Math.min(z, hi))); }
  free() { return this.book && !this.q && !this.over && !this.sender && !this.key && !this.starting; }
  used(W) { return (W < 1080 ? 558 : 668) + Math.min(260, this.whose.scrollWidth || 120); }
  soon() { if (this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); }); }
  size() {
    this.sender?.drop(); this.keyTo(false);
    const { W, H } = this.box(); this.root.toggleAttribute('data-slim', W < 1080);
    if (!this.book) return void this.carry.cancel();
    numbers(this.nums, this.set, W - this.used(W)); if (this.over) { this.sort?.cancel(); this.spreadOut(); } this.squeeze();
    if (this.whole && !this.glide) this.cam = this.fitCam(); this.render();
  }

  render() {
    if (!this.book) return;
    const { x, y, z } = this.cam, w = PW * z, hh = PH * z;
    this.mat.style.cssText = `width:${w}px;height:${hh}px;transform:translate(${x}px,${y}px);background-color:var(--sheet)`;
    /* The rest of the set stays under the sheet you are on. */
    this.unders.forEach((n, i) => { const d = (2 - i) * 6; n.style.cssText = this.set.sheets.length > 2 - i ? `width:${w}px;height:${hh}px;transform:translate(${x + d}px,${y + d}px)` : 'display:none'; });
    this.world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    if (this.iz !== 1 / z) { this.iz = 1 / z; this.world.style.setProperty('--iz', Math.min(3, this.iz)); this.scale(); }
    const [r, b, c] = this.tugs;
    r.style.cssText = `transform:translate(${x + w - 4}px,${y}px);height:${hh}px`; b.style.cssText = `transform:translate(${x}px,${y + hh - 4}px);width:${w}px`; c.style.cssText = `transform:translate(${x + w - 6}px,${y + hh - 6}px)`;
    this.root.toggleAttribute('data-near', z > this.fitCam().z * 1.02); const at = this.place(this.box()); this.root.toggleAttribute('data-rail', at.rail); this.root.toggleAttribute('data-stay', this.whole && at.up);
    this.paper(); if (this.editor.sel || this.editor.band || this.editor.reading) this.editor.drawSel();
  }
  scale() {
    const k = 37.8 / (CM * this.cam.z), t = k >= 1 ? `1 : ${one(k)}` : `${one(1 / k)} : 1`;
    this.stamp.querySelector('.sc').value = t; this.near.value = t; this.zooms.querySelector('.zr').value = t; this.tip();
  }
  /* What is printed on the sheet lives in sheet.js. It all moves with the paper. `drawn` runs 0 to 1 when a sheet is first laid down. */
  paper() {
    const { W, H } = this.box(), c = this.grid, d = devicePixelRatio || 1, g = c.getContext('2d');
    if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    printSheet(g, { ...this.cam, W, H, pw: PW, ph: PH, on: this.drawn, skip: this.skip }, { ...tune.sheet, grid: paperOf(this.book), white: this.book.color === 'white' });
  }
  /* What you have hold of. The marks sit on the sheet, and what you can do with it goes in the bar, so nothing covers the drawing. */
  snap() { return 7 / this.cam.z; }
  hold(o) {
    const { W, H } = this.box(), c = this.cam, room = [Math.max(6, c.x), Math.max(BAR + 6, c.y), Math.min(W - 6, c.x + PW * c.z), Math.min(H - 6, c.y + PH * c.z)];
    this.holds.innerHTML = this.book ? drawHold({ ...o, cam: c, room }) : ''; this.light(o.els); this.doomed = null; this.tip();
    const ed = this.editor, L = this.book && !ed.typing ? o.els : [], writes = this.book && !L.length && (ed.typing || ed.tool === 'text'), hint = this.book && !L.length ? this.hint() : '', big = L.length && !o.busy ? this.measure(L, o.box) : '', key = o.busy && this.gripped && L.length ? this.gripped : hint || writes ? hint + ed.kind + ed.nib + ed.tool + (writes ? ed.lit() : '') : L.length ? `${L.length}${L.map((x) => x.type + (x.type === 'image' && wordsIn(x) ? 'w' : '') + (x.size || '') + (x.k ? '+' : '') + (x.line || '') + (x.nib || '') + (x.hatch?.length || '')).join()}${this.editor.text().map((x) => x.size + (x.k ? '+' : '') + (x.align || ''))}${ed.lined().length}${big}${ed.units().length}${ed.deep || ''}` : '';
    if (ed.reading) {
      const t = ed.reading.copy, k = `words${many(t)}`; if (k === this.gripped) return this.perch(o); this.gripped = k; this.grip.hidden = false;
      this.grip.innerHTML = `<output>${t ? many(t) : 'Words'}</output>${t ? `<button type="button" class="cell" data-do="copy">Copy<kbd aria-hidden="true">${MAC ? '⌘' : 'Ctrl '}C</kbd></button>` : ''}<button type="button" class="cell" data-do="every">Pick all<kbd aria-hidden="true">${MAC ? '⌘' : 'Ctrl '}A</kbd></button>${t ? '' : '<span class="say">Drag across <b>what you want</b></span>'}`; return this.perch(o);
    }
    if (key === this.gripped) return this.perch(o);
    this.gripped = key; this.grip.hidden = !key; if (!key) return;
    if (hint || writes) { this.grip.innerHTML = `${ed.typing ? '' : `<output>${TOOL_NAME[ed.tool] || 'Text'}</output>`}${writes ? sizeCells(ed.lit()) : ''}${INKS.includes(ed.tool) && !ed.typing ? nibCells(ed.nib) : ''}${ONCE.includes(ed.tool) && !ed.typing ? lineCell(ed.kind) : ''}${hint ? `<span class="say">${hint}</span>` : ''}`; return this.perch(o); }
    const T = o.els.length ? this.editor.text() : [], solo = L.length === 1 && ['rect', 'diamond', 'ellipse'].includes(L[0].type), U = ed.units(), name = { rect: 'Rectangle', pen: 'Pen line' }[L[0].type] || L[0].type[0].toUpperCase() + L[0].type.slice(1);
    this.grip.innerHTML = `<output>${U.length > 1 ? `${U.length} pieces` : L.length > 1 ? 'Group' : name}${big ? `<span>${big}</span>` : ''}</output>${L.length > 1 ? (U.length > 1 ? `<button type="button" class="cell" data-do="group">Group<kbd aria-hidden="true">${MAC ? '⌘' : 'Ctrl '}G</kbd></button>` : `<button type="button" class="cell" data-do="ungroup">Ungroup<kbd aria-hidden="true">${MAC ? '⇧⌘' : 'Ctrl Shift '}G</kbd></button>`) : ''}${L.length > 1 && ed.rows().length > 1 ? `<button type="button" class="cell" data-do="straight">Straighten<kbd aria-hidden="true">S</kbd></button>` : ''}${L.some(inked) ? nibCells(ed.weight()) + lineCell(L.find(inked).line) : ''}${L.some((x) => ['rect', 'diamond', 'ellipse'].includes(x.type)) ? '<button type="button" class="cell" data-do="shade">Shade<kbd aria-hidden="true">H</kbd></button>' : ''}${solo ? `<button type="button" class="cell" data-do="words">${T.length ? 'Edit words' : 'Add words'}<kbd aria-hidden="true">${MAC ? '↩' : 'Enter'}</kbd></button>` : ''}${L.length === 1 && wordsIn(L[0]) && L[0].type === 'image' ? `<button type="button" class="cell" data-do="words">Pick words<kbd aria-hidden="true">${MAC ? '↩' : 'Enter'}</kbd></button>` : ''}${T.length ? sizeCells(T.every((x) => !x.k && x.size === T[0].size) ? T[0].size : '') : ''}${ed.lined().length ? alignCell(ed.lined()[0]) : ''}<button type="button" class="cell" data-do="dup">Duplicate<kbd aria-hidden="true">${MAC ? '⌘' : 'Ctrl '}D</kbd></button><button type="button" class="cell" data-do="del">Delete<kbd aria-hidden="true">${MAC ? '⌫' : 'Del'}</kbd></button>`;
    this.perch(o);
  }
  /* How big it is, in words, so the sheet stays clear until you change it. */
  measure(L, b) {
    if (L.length > 1 || !b || L[0].type === 'text') return '';
    const e = L[0], c = (v) => (Math.round((v / CM) * 10) / 10).toFixed(1); if (e.type !== 'line' && e.type !== 'arrow') return `${c(b.w)} × ${c(b.h)} cm`;
    if (e.pts.length !== 2) return ''; const [[x, y], [p, q]] = e.pts, deg = Math.round(Math.abs((Math.atan2(q - y, p - x) * 180) / Math.PI)); return `${c(Math.hypot(p - x, q - y))} cm${deg % 90 ? `, ${Math.min(deg, 180 - deg)}°` : ''}`;
  }
  /* The pieces themselves show that they are picked, not just the frame around them. The rest steps back, and goes further back the further you carry something.
     What you are lining up with, or pointing an arrow at, stays lit. */
  light(L) {
    const page = this.world.querySelector('.page[data-live]'), ed = this.editor; if (!page) return;
    const ids = new Set(L.map((x) => x.id)), all = L.length ? ed.els(ed.sel.i) : [], near = new Set([...(ed.near || []), ed.stick?.id].filter(Boolean)), carry = !!(ed.moving || ed.sizing);
    for (const x of all) { if (ids.has(x.in)) ids.add(x.id); if (near.has(x.in)) near.add(x.id); if (carry && (ids.has(x.from?.id) || ids.has(x.to?.id))) near.add(x.id); }
    page.querySelectorAll('[data-id]').forEach((n) => {
      const c = n.classList, on = ids.has(n.dataset.id), was = c.contains('on') || c.contains('lit'), lit = !on && (near.has(n.dataset.id) || (!L.length && was));
      c.toggle('on', on); c.toggle('lit', lit); if (lit || (was && !on)) c.add('soft');
    });
    this.fade(L.length > 0, carry ? clamp((ed.pulled - 4) / 70, 0, 1) : 0);
  }
  /* Under your hand the fade is the distance itself, there and back. Let go and it springs home from wherever it was, and can be caught on the way. */
  fade(held, pull) {
    const show = () => { const a = tune.back, b = tune.away / tune.back, v = (1 - this.dim.v * (1 - a)) * (1 - Math.max(this.pull, this.homing.v) * (1 - Math.min(1, b))); this.world.style.setProperty('--rest', v.toFixed(3)); };
    this.dim ||= new Spring(0, { response: () => 220, eps: 0.004, onUpdate: () => show() }); this.homing ||= new Spring(0, { response: () => 300, eps: 0.004, onUpdate: () => show() });
    if (!pull && this.pull) { this.homing.v = Math.max(this.pull, this.homing.v); this.homing.vel = 0; this.pull = 0; this.homing.to(0); }
    this.pull = pull; if (this.dim.target !== +held) this.dim.to(+held); show();
  }
  /* One line about the tool in your hand, only for the things you would not guess. */
  hint() {
    const ed = this.editor, t = ed.typing; if (this.hello) return '';
    if (t) return boxed(ed.find(t)?.text || '') ? `<b>${MAC ? '⌘↩' : 'Ctrl Enter'}</b> ticks the line you are on` : ed.find(t)?.in ? '<b>Tab</b> for the next box' : '';
    return { text: 'Type <b>[ ]</b> for a tick box', pen: 'Hold still to <b>tidy a shape</b>, scribble to <b>shade it</b>', eraser: ed.keep ? 'Takes only <b>what it touches</b>' : '<b>E</b> again takes only what it touches', line: 'Drag, or <b>click for each corner</b>', arrow: 'Drag, or <b>click for each corner</b>', rect: '<b>Shift</b> for a square', diamond: '<b>Shift</b> for an even one', ellipse: '<b>Shift</b> for a circle' }[ed.tool] || '';
  }
  /* The bar for what you hold sits just above it, or just below when there is no room. With nothing held it waits at the top of the desk. It follows at once: it is part of what you hold. */
  perch(o) {
    const g = this.grip; if (g.hidden || !this.book) return; const { W, H } = this.box(), c = this.cam, ed = this.editor, top = BAR + 10;
    g.toggleAttribute('data-busy', !!o.busy && !!o.els?.length);
    let b = o.els?.length ? o.box : null; if (!b && ed.reading) b = ed.reading.el(); if (!b && ed.typing) { const t = ed.find(ed.typing); if (t) b = ed.box(t, 0); }
    /* A hint is the first thing to go. It never costs you a button. */
    const say = g.querySelector('.say'); if (say) { say.hidden = false; if (g.offsetWidth > W - 24) say.hidden = true; }
    const w = g.offsetWidth, hh = g.offsetHeight; let x = W / 2, y = top;
    if (b) { const l = c.x + b.x * c.z, r = l + b.w * c.z, t = c.y + b.y * c.z, d = t + b.h * c.z; x = (l + r) / 2; y = t - hh - 16; if (y < top) y = d + 16; if (y + hh > H - 14) y = top; }
    g.style.transform = `translate(${Math.round(clamp(x - w / 2, 12, Math.max(12, W - 12 - w)))}px,${Math.round(y)}px)`;
  }
  /* On a narrow window the bar lets go of the sheet names first, then the rest, a little at a time. */
  squeeze() {
    const s = this.strap, over = () => s.scrollWidth > s.clientWidth + 1 || [...s.children].some((c) => c.offsetWidth && c.scrollWidth > c.clientWidth + 1 && !c.matches('.whose, .key, .drum, .nums')); delete s.dataset.tight; delete s.dataset.lean; delete s.dataset.short; if (!this.book) return;
    if (over()) this.nums.removeAttribute('data-named'); if (over()) s.dataset.short = ''; for (const t of ['few-paper', 'few', '', 'bare', 'more']) { if (!over()) break; s.dataset.tight = t; }
  }
  /* The pointer says when there is something under it to pick up. */
  feel(e) {
    const ed = this.editor, n = ed.tool === 'select' && !ed.stroke && this.world.contains(e.target) && e.target.closest('.page'); let on = false;
    if (n) { const p = ed.pt(e, n), o = ed.held(); on = !!ed.hit(0, p, 10, true) || (o.length && (() => { const b = around(o.map((x) => ed.box(x, 0))); return p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h; })()); }
    if (ed.stroke) { this.doomed = null; return; }
    this.root.toggleAttribute('data-feel', !!on); const page = this.world.contains(e.target) && e.target.closest('.page'), typing = e.target.closest?.('[contenteditable]');
    /* Over words, the cursor is as tall as they are, because that is where you would be typing. */
    const w = typing ? ed.find(ed.typing) : page && ed.tool === 'text' ? ed.hit(0, ed.pt(e, page), 10, false, true) : null; this.edits = w?.type === 'text' ? heightOf(w) : null; this.inWords = !!typing; const R = page ? ed.reading : null, q = R && ed.pt(e, page); if (R?.inside(q)) { this.inWords = true; this.edits = (R.tall(q) * 0.8) / 27; this.root.removeAttribute('data-feel'); } this.onBox = !!page && ['select', 'text'].includes(ed.tool) && !!ed.boxAt(0, e.clientX, e.clientY);
    this.doom(page && ed.tool === 'eraser' && !ed.keep ? ed.goes(0, ed.pt(e, page)) : []); this.tip();
  }
  /** @param {any[]} what */
  doom([el, inner]) {
    const ids = el ? [el.id, ...(inner ? [] : this.book.pages[0].filter((x) => x.in === el.id).map((x) => x.id))] : [], key = ids.join() + inner; if (key === this.doomed) return; this.doomed = key;
    this.world.querySelectorAll('.going').forEach((n) => n.classList.remove('going'));
    ids.forEach((id) => { const n = this.world.querySelector(`[data-id="${id}"]`); (inner ? n?.querySelector('.hatch') : n)?.classList.add('going'); });
  }
  /* The cursor, for this tool, at this zoom, on this colour of paper. Worked out again only when one of those changes. */
  tip() {
    const ed = this.editor; if (!this.book || !this.cam || !ed) return;
    const css = getComputedStyle(this.holds), rim = css.color, ink = css.getPropertyValue('--line').trim() || '#fff', pick = css.getPropertyValue('--pick').trim() || PICK, z = this.cam.z, t = this.inWords ? 'text' : ed.tool, size = this.edits || SIZES[ed.lettering], half = (v) => Math.round(v * 2) / 2;
    const o = { rim, ink, pick }; if (t === 'select') o.lit = !!(ed.moving || 'feel' in this.root.dataset);
    if (t === 'text') { o.font = Math.round(clamp(27 * size * z, 11, 100)); o.high = Math.round(Math.min(118, o.font * 1.25)); o.edit = !!this.edits; }
    else if (t === 'eraser') { if (ed.keep) o.bite = half(9 * clamp(this.iz || 1, 0.6, 3) * z); }
    else if (t !== 'select') { const w = NIBS[ed.nib] * z; o.w = half(clamp(w, 1.5, 9)); o.dot = half(clamp(w / 2, 0, 14)); o.kind = t === 'pen' ? '' : ed.kind || ''; o.busy = !!ed.stroke; }
    const now = this.onBox && !ed.stroke ? 'pointer' : cursor(t, o); if (now !== this.cur) { this.cur = now; this.world.style.cursor = now; this.root.style.setProperty('--c-now', now); }
    if (rim + pick === this.ends) return; this.ends = rim + pick;
    const put = (n, k, v) => n.style.setProperty(k, v());
    put(this.holds, '--c-nwse', () => stretch(45, pick, rim)); put(this.holds, '--c-nesw', () => stretch(-45, pick, rim)); put(this.holds, '--c-ew', () => stretch(0, pick, rim)); put(this.holds, '--c-end', () => cursor('select', { rim, pick, lit: true }));
    put(this.bench, '--d-ew', () => stretch(0, '#15161a', '#fff')); put(this.bench, '--d-ns', () => stretch(90, '#15161a', '#fff')); put(this.bench, '--d-nwse', () => stretch(45, '#15161a', '#fff'));
  }
  /* How the sheet and the toolbar look, changed live. */
  restyle() {
    const r = this.root; r.dataset.marks = tune.sheet.marks; r.style.setProperty('--wash', wash(tune.sheet.seed, tune.sheet.wash));
    if (!this.dock.firstChild) this.dock.replaceChildren(plate(this));
    if (this.book) { this.paperSize(); this.title(); this.render(); if (this.over) this.spreadOut(); } else if (this.cam && !this.act && !this.root.querySelector('.nb')) this.shelf();
  }

  /* ---- Shapes tell you their size while you draw them, and only then ---- */
  at(e) { const b = this.box(), px = e.clientX - b.L, py = e.clientY - b.T; return { px, py, wx: (px - this.cam.x) / this.cam.z, wy: (py - this.cam.y) / this.cam.z }; }
  track(e) {
    this.reach(e);
    if (!this.free()) return;
    this.pt = this.at(e); this.feel(e);
    const ed = this.editor;
    if (!ed.stroke || !['pen', 'line', 'arrow', 'rect', 'diamond', 'ellipse'].includes(ed.tool)) return;
    /* A line that runs off the edge brings more paper with it. */
    const { wx, wy } = this.pt, need = (v, now, pad = 0) => (v > now - CM * 2 - pad ? EDGE * 2 + Math.ceil((v + CM * 3 + pad - EDGE * 2) / CM) * CM : now);
    this.resize(need(wx, PW, tune.sheet.marks === 'strip' ? SIDE : 0), need(wy, PH));
    const el = this.book.pages[0].at(-1);
    if ((ed.tool === 'pen' && !ed.tidied) || !el) return;
const n = el.pts?.length, [sx, sy] = n ? [el.pts[n - 1][0] - el.pts[n - 2][0], el.pts[n - 1][1] - el.pts[n - 2][1]] : [];
    this.read(n ? `${one(Math.hypot(sx, sy) / CM)} cm  ${Math.round(Math.abs((Math.atan2(-sy, sx) * 180) / Math.PI))}°` : `${one(el.w / CM)} × ${one(el.h / CM)} cm`);
  }
  read(t) { const { W, H } = this.box(); this.gauge.hidden = false; this.gauge.textContent = t; this.gauge.style.transform = `translate(${Math.min(this.pt.px + 16, W - 120)}px,${Math.min(this.pt.py + 18, H - 34)}px)`; }

  /* ---- Paper size ---- */
  /* Enough paper to reach this point, and enough of a move to see it. */
  room(x, y) { const need = (v, now) => (v > now - EDGE - 4 ? EDGE * 2 + Math.ceil((v + CM - EDGE) / CM) * CM : now); this.resize(need(x, PW), need(y, PH)); }
  see(b) {
    if (!this.free()) return; if (this.whole) { const f = this.fitCam(); if (Math.abs(f.z - this.cam.z) > 0.001) this.fly(f, true); return; }
    const { W, H } = this.box(), c = this.cam, l = b.x * c.z + c.x, t = b.y * c.z + c.y, r = l + b.w * c.z, d = t + b.h * c.z, m = 60, dx = r > W - m ? W - m - r : l < m + 40 ? m + 40 - l : 0, dy = d > H - m ? H - m - d : t < BAR + m ? BAR + m - t : 0;
    if (dx || dy) this.fly(this.bound({ ...c, x: c.x + dx, y: c.y + dy }));
  }
  resize(w, hh) {
    if (w === PW && hh === PH) return;
    this.book.w = w; this.book.h = hh; this.paperSize();
    this.world.querySelector('.page[data-live] > svg.ink')?.setAttribute('viewBox', `0 0 ${PW} ${PH}`);
    this.render();
  }
  paperSize() {
    const b = this.book; setPaper(b.w, b.h, 640);
    this.root.style.setProperty('--pw', PW); this.root.style.setProperty('--ph', PH);
    this.skip = placeStamp(this.stamp, PW, PH);
  }
  least() { let w = 20 * CM, hh = 14 * CM; for (const el of this.book.pages[0]) { const b = this.editor.box(el, 0); w = Math.max(w, b.x + b.w + CM); hh = Math.max(hh, b.y + b.h + CM); } return [w, hh]; }
  tug(e, n) {
    if (e.button || !this.free()) return;
    e.preventDefault(); e.stopPropagation(); this.editor.stopTyping(); this.editor.select(null); this.halt();
    const s = this.at(e), w0 = PW, h0 = PH, [mw, mh] = this.least(), was = this.whole, k = n.classList, snap = (v, lo) => EDGE * 2 + clamp(Math.round((v - EDGE * 2) / CM), Math.ceil((lo - EDGE * 2) / CM), 400) * CM;
    n.dataset.on = '';
    const mv = (ev) => { this.pt = this.at(ev); this.resize(k.contains('b') ? w0 : snap(w0 + this.pt.wx - s.wx, mw), k.contains('r') ? h0 : snap(h0 + this.pt.wy - s.wy, mh)); this.read(`${cms(PW)} × ${cms(PH)} cm`); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); delete n.dataset.on; this.gauge.hidden = true; if (was && (PW !== w0 || PH !== h0)) this.fit(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  /* ---- Moving around ---- */
  wheel(e) {
    if ((this.over || this.key || this.starting || this.sender) && (e.ctrlKey || e.metaKey)) e.preventDefault();
    if (!this.free() || e.target.closest('.shelf')) return;
    e.preventDefault();
    const p = this.at(e), px = e.deltaMode ? 16 : 1;
    if (e.ctrlKey || e.metaKey) { const [lo, hi] = this.limits(), k = Math.abs(e.deltaY) > 40 ? 0.0024 : 0.011, z = this.cam.z * Math.exp(-e.deltaY * px * k); this.pt = p; if (z < lo) return this.spread(); return this.move(this.zoomAt(p.px, p.py, Math.min(z, hi))); }
    const [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY, 0] : [e.deltaX, e.deltaY];
    this.pt = p; this.move(this.bound({ ...this.cam, x: this.cam.x - dx * px, y: this.cam.y - dy * px }));
  }
  /* Space, the middle button, or the bare desk: drag to move the sheet. */
  grab(e) {
    /* You never wait for the sheet to land. Press where you want to write and it is down. */
    if (this.book && this.q?.target === 1 && e.isTrusted && !e.button && [this.scene, this.bench, this.over].some((n) => n?.contains(e.target))) {
      e.preventDefault(); e.stopPropagation(); this.settle();
      const { clientX, clientY, pointerId, pointerType, pressure, shiftKey, altKey, metaKey, ctrlKey } = e;
      return document.elementFromPoint(clientX, clientY)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, isPrimary: true, button: 0, buttons: 1, clientX, clientY, pointerId, pointerType, pressure, shiftKey, altKey, metaKey, ctrlKey }));
    }
    if (!this.free() || !this.bench.contains(e.target)) return;
    const held = 'pan' in this.root.dataset, desk = !e.target.closest('.page, .tug, .grip, .stamp button, .stamp input');
    if (other(e) || !(e.button === 1 || (e.button === 0 && (held || desk)))) return;
    e.preventDefault(); e.stopPropagation(); if ((desk && !held) || !this.editor.reading) this.editor.stopTyping(); if (desk) this.editor.select(null);
    const s = this.at(e), c = { ...this.cam }; this.root.dataset.pan = 'on';
    const mv = (ev) => { const p = this.at(ev); this.pt = p; if (Math.hypot(p.px - s.px, p.py - s.py) > 2 || this.dragged) { this.dragged = true; this.move(this.bound({ ...this.cam, x: c.x + p.px - s.px, y: c.y + p.py - s.py })); } };
    const up = () => { this.dragged = false; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (held) this.root.dataset.pan = ''; else delete this.root.dataset.pan; };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  reach(e) {
    if (!this.free() || this.editor.stroke) return;
    const { W, H } = this.box(), p = this.at(e), rail = 'rail' in this.root.dataset, up = rail ? p.px : H - p.py, mid = rail ? Math.abs(p.py - (H + BAR) / 2) < 290 : Math.abs(p.px - W / 2) < 300;
    if (up < 64 && mid) this.root.dataset.reach = ''; else if (up > 132 || !mid) delete this.root.dataset.reach;
  }
  onTool() { if (!this.book || !this.dock) return; this.keyTo(false); this.editor.drawSel(); this.root.dataset.flash = ''; clearTimeout(this.flash); this.flash = setTimeout(() => { delete this.root.dataset.flash; }, 1800); }
  /* What this sheet is made of and printed with. It changes under your drawing as you pick, and stays open so you can try them. */
  papers(on = !this.tray) {
    const b = this.strap.querySelector('[data-do="paper"]'), had = this.tray; this.tray = null; b.removeAttribute('aria-expanded'); removeEventListener('pointerdown', this.trayOut, true);
    if (had) { const inside = had.contains(document.activeElement); sendOff(this.trayWas = had); if (inside && this.trayBy) b.focus(); }
    if (!on || !this.free()) return; this.editor.stopTyping(); this.trayBy = document.activeElement === b;
    const S = this.set, n = S.sheets.length, back = this.trayWas?.isConnected && this.trayWas.of === this.book ? this.trayWas : null; if (!back) this.trayWas?.remove();
    const t = this.tray = back || h(`<form class="papers" aria-label="Paper and colour"><header><h2>Paper</h2><kbd aria-hidden="true">B</kbd></header>
      <div role="radiogroup" aria-label="Colour"><p><span>Colour</span><output>${COLORS[this.book.color]}</output></p><div class="inks">${inks(this.book.color, 'color')}</div></div>
      <div role="radiogroup" aria-label="Pattern"><p><span>Pattern</span></p><div class="patterns">${tiles(paperOf(this.book), 'paper')}</div></div>
      ${n > 1 ? `<footer><span>Only this sheet</span><button type="button">Use on all ${n} sheets</button></footer>` : ''}</form>`);
    b.setAttribute('aria-expanded', 'true'); t.of = this.book; if (back) callBack(t); else this.root.append(t);
    const { W, L } = this.box(), r = b.getBoundingClientRect(), right = b.offsetWidth ? Math.max(14, W - (r.right - L) - 18) : 14; t.style.right = `${right}px`; t.style.setProperty('--from', b.offsetWidth ? `${t.offsetWidth - (W - right - (r.left + r.width / 2 - L))}px` : '100%');
    t.onsubmit = (e) => e.preventDefault(); t.onchange = (e) => { if (e.target.name === 'color') { const c = t.elements.color.value; t.querySelector('output').value = COLORS[c]; return this.paint(c); } this.book.paper = t.elements.paper.value; this.render(); };
    t.onkeydown = (e) => { if (e.metaKey || e.ctrlKey) return; e.stopPropagation(); this.root.dataset.keyed = ''; if (['Escape', 'b', 'B'].includes(e.key) || (e.key === 'Enter' && !e.target.matches('button'))) { e.preventDefault(); this.papers(false); } };
    if (n > 1) t.querySelector('button').onclick = () => {
      const k = paperOf(this.book), was = S.sheets.map((s) => [s, s.paper, s.color]), own = S.b.color; paintAll(S, this.book.color); S.sheets.forEach((s) => { s.paper = k; }); this.papers(false); store.touch?.();
      this.say(`All ${n} sheets look like this one now`, 'Undo', () => { was.forEach(([s, p, c]) => { s.paper = p; s.color = c; }); S.b.color = own; store.touch?.(); if (this.over) this.spreadOut(); else if (this.book) this.paint(this.book.color); else this.shelf(); });
    };
    this.trayOut = (e) => { if (!t.contains(e.target) && !b.contains(e.target)) this.papers(false); }; addEventListener('pointerdown', this.trayOut, true);
    t.querySelector(':checked').focus({ preventScroll: true });
  }
  /* A copy, to save or to paste. */
  send(on = !this.sender) {
    if (!on) return this.sender?.close(); if (!this.free()) return; if (!this.set.sheets.some((s) => s.pages[0].length)) return this.say('There is nothing drawn here yet');
    if (this.tray) this.papers(false); this.keyTo(false); this.editor.stopTyping();
    this.strap.querySelector('[data-do="send"]').setAttribute('aria-expanded', 'true'); this.sender = new Send(this);
  }
  /* Straight to the clipboard, with nothing to choose. */
  async snapshot() { if (!this.free()) return; this.editor.mine = false; try { await copyOf(this.root, this.set, this.set.at); this.say(`Sheet ${this.set.at + 1} copied as a picture`); } catch { this.say('That could not be copied here'); } }
  /* What every key does. Held down it is only a look; pressed, it stays. */
  keyTo(on = !this.key) {
    const b = this.strap.querySelector('[data-do="key"]'), was = this.key; if (!on === !was) return; if (on && !this.free()) return;
    if (on) { if (this.tray) this.papers(false); this.editor.stopTyping(); this.key = new Key(this); b.setAttribute('aria-expanded', 'true'); }
    else { this.key = null; was.end(); b.removeAttribute('aria-expanded'); }
  }
  /* Everything goes dark together, as one picture fading into another, not part by part. */
  lights() {
    const r = this.root, go = () => { r.dataset.still = ''; this.lamp.setAttribute('aria-pressed', String(r.toggleAttribute('data-dark'))); this.home.light(); this.tip(); void r.offsetWidth; }, free = () => requestAnimationFrame(() => delete r.dataset.still);
    if (!document.startViewTransition || 'keyed' in r.dataset || this.q || this.inking) { go(); return free(); }
    document.startViewTransition(go).finished.finally(free);
  }

  /* ---- The sheets in a folder ---- */
  /* The bar, the tools and the desk take after the sheet you are on. */
  dye() { const c = this.set.sheets[this.set.at].color; [this.root, this.dock, this.over].forEach((n) => n && wear(n, c)); }
  /* A different paper under the same drawing. */
  paint(c) { this.book.color = c; even(this.set); this.dye(); wear(this.world.querySelector('.page'), c); this.render(); store.touch?.(); }
  lay(k = this.set.at) {
    const S = this.set, s = this.book = S.sheets[S.at = k]; this.dye();
    this.stamp = stampFor(S, S.at, true); this.stamp.querySelector('button').onclick = (e) => this.rename(e.currentTarget);
    this.paperSize(); this.title();
    this.world.replaceChildren(makePage(s, 0, { live: true }), this.stamp);
    this.iz = 0; this.pt = null; this.whole = true; this.cam = this.fitCam();
    this.render(); this.editor?.unread(); this.seek?.draw();
  }
  title() {
    const S = this.set, n = S.b.name, b = this.stamp.querySelector('button');
    b.parentNode.toggleAttribute('data-long', n.length > 13); b.textContent = n; b.title = n; b.setAttribute('aria-label', `Rename ${n}`);
    this.stamp.querySelector('.no output').value = S.at + 1; this.stamp.querySelector('.no b').textContent = `of ${S.sheets.length}`;
    this.whose.textContent = n; this.whose.title = n; this.whose.setAttribute('aria-label', `Rename ${n}`); numbers(this.nums, S, this.box().W - this.used(this.box().W));
  }
  leaveSheet() { this.editor.busy(false); this.hello?.end(); this.sender?.drop(); this.keyTo(false); this.starting?.(); if (this.tray) this.papers(false); this.trayWas?.remove(); this.editor.stopTyping(); this.editor.select(null); this.halt(); this.inking?.stop(); this.inking = null; }
  /* Keyboard paging is instant: it is something you do all day. */
  go(d) { const k = this.set.at + d; if (!d || !this.free() || !this.set.sheets[k]) return; this.leaveSheet(); this.drawn = 1; this.lay(k); }
  /* A clean sheet is rolled out over the one you were on, which stays where it was. */
  /* N shows how a new sheet can start. N again is a blank one. */
  newSheet() { if (!this.book) return this.addSheet(); if (this.tray) this.papers(false); this.keyTo(false); this.editor.stopTyping(); starters(this, this.set.b, (els) => this.addSheet(els), () => this.papers()); }
  addSheet(els) {
    if (this.q) { if (!this.book) return; this.settle(); }
    const S = this.set, empty = els?.length ? -1 : S.sheets.findIndex((s) => !s.pages[0].length);
    this.editor.stopTyping();
    if (empty >= 0) { if (this.over) return this.pick(empty); if (empty === S.at) return this.say('This sheet is still blank'); this.leaveSheet(); this.drawn = 1; return this.lay(empty); }
    S.sheets.push(Object.assign(blank(S.b, els?.length ? els : []), { paper: paperOf(S.sheets[S.at]), color: S.sheets[S.at].color, t: els?.length ? Date.now() : undefined }));
    if (this.over) { this.spreadOut(); return this.pick(S.sheets.length - 1); }
    this.leaveSheet();
    const c = { ...this.cam }, old = this.copy(c.z), w = PW * c.z, hh = PH * c.z;
    this.below = h('<div class="prior"></div>'); this.below.style.cssText = `width:${w}px;height:${hh}px;transform:translate(${c.x}px,${c.y}px)`; this.below.append(this.print(c.z, w, hh), old);
    this.mat.before(this.below);
    this.drawn = 0; this.lay(S.sheets.length - 1); this.bench.dataset.away = '';
    /* Already rolled up, so it starts from where a roll is put down. */
    this.run(this.from(this.mat), DOWN, 1, () => { this.below?.remove(); this.below = null; this.ink(); this.onTool(); });
  }
  say(msg, act, run) {
    this.root.querySelectorAll('.toast').forEach((x) => x.remove());
    const n = h(`<div class="toast" role="status"><span>${esc(msg)}</span>${act ? `<button type="button"><b>${act}</b><kbd aria-hidden="true">${combo('⌘Z')}</kbd></button>` : ''}</div>`);
    this.root.append(n); this.takeBack = this.unsay = null;
    const end = linger(n, act ? 7000 : 4000); if (!act) return;
    const go = n.querySelector('button').onclick = () => { this.takeBack = this.unsay = null; end(); run(); };
    /* While it is up, the undo key is for this. Draw something, and the key is for the drawing again. */
    this.takeBack = () => { if (!n.isConnected || 'out' in n.dataset) return false; go(); return true; };
    this.unsay = () => { this.takeBack = this.unsay = null; n.querySelector('kbd')?.remove(); };
  }

  /* All of them laid out on the desk. Zoom out past the whole sheet, or press G. */
  spread() {
    /* Called back while it was still going: the sheet turns round where it is. */
    if (this.over && this.out) { this.out = false; delete this.over.dataset.out; this.over.inert = false; this.spreadOn(); return this.toCard(this.lifted); }
    if (!this.over) this.settle(); if (!this.free()) return;
    this.leaveSheet();
    if (!this.whole) { this.whole = true; }
    this.over = h('<div class="spread"><header class="sheets-top"><div><h1></h1><p></p></div><button type="button" class="plain again"></button></header><ul></ul></div>'); this.root.append(this.over); this.spreadOn(); this.sort?.end(); this.sort = new Sort(this, this.over);
    this.over.onclick = (e) => {
      if (this.out) return; if (e.target.closest('.again')) return this.pick(this.set.at);
      const li = e.target.closest('li'); if (!li) return;
      if (e.target.closest('.ellip')) return this.sheetMenu(+li.dataset.k, e.target.closest('.ellip'));
      if (e.target.closest('.add')) return this.newSheet();
      if (e.target.closest('.pick')) this.pick(+li.dataset.k);
    };
    this.spreadOut();
    const card = this.card(this.set.at), m = card.querySelector('.proof'); card.scrollIntoView({ block: 'nearest' });
    m.style.visibility = 'hidden'; this.bench.dataset.away = ''; this.toCard(m);
  }
  spreadOn() { this.root.dataset.spread = ''; this.strap.querySelector('[data-do="all"]:not(.nums *)').setAttribute('aria-pressed', 'true'); this.squeeze(); }
  toCard(m) { this.lifted = m; this.run(this.from(m), 1, 0, () => { this.drop(); m.style.visibility = ''; this.lifted = null; this.bench.hidden = true; m.closest('.pick')?.focus({ preventScroll: true }); }, 600); }
  from(n) { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; }
  card(k) { return this.over.querySelector(`[data-k="${k}"]`); }
  spreadOut() {
    /* As few columns as will still show every sheet without scrolling, so they are always as big as they can be. */
    const S = this.set, n = S.sheets.length, { W, H } = this.box(), pad = W < 900 ? 24 : 44, gx = 28, room = H - BAR - 6 - 172, wide = (c) => Math.floor((W - 12 - pad * 2 - (c - 1) * gx) / c), fits = [2, 3, 4, 5].find((c) => wide(c) > 230 && Math.ceil((n + 1) / c) * ((wide(c) * SHEET.h) / SHEET.w + 74) <= room), most = [5, 4, 3, 2].find((c) => wide(c) > 270) || 2, w = wide(fits || most), ul = this.over.querySelector('ul');
    this.over.style.setProperty('--pad', pad + 'px'); this.dye();
    numbers(this.nums, S, W - this.used(W));
    const top = this.over.querySelector('.sheets-top'); top.querySelector('h1').textContent = S.b.name; top.querySelector('p').textContent = n > 1 ? `${plural(n)}. Drag one to change the order.` : '1 sheet.';
    top.querySelector('.again').innerHTML = `<span>Back to ${esc(caption(S.sheets[S.at]))}</span><kbd aria-hidden="true">Esc</kbd>`;
    const hh = Math.round((w * SHEET.h) / SHEET.w), what = (s) => { const k = s.pages[0].length; return k ? `${k} ${k === 1 ? 'piece' : 'pieces'}` : 'Blank'; };
    ul.replaceChildren(...S.sheets.map((s, k) => { const li = h(`<li data-k="${k}" data-sheet="${s.id}" style="width:${w}px"${k === S.at ? ' aria-current="true"' : ''}><button type="button" class="pick" aria-label="Sheet ${k + 1}, ${esc(caption(s))}"></button><button type="button" class="ellip" aria-label="More for sheet ${k + 1}" aria-haspopup="menu">${ICON.more}</button><p><b>${k + 1}</b><span title="${esc(caption(s))}">${esc(caption(s))}</span></p><small>${k === S.at ? 'Open now · ' : ''}${what(s)}</small></li>`); li.firstChild.append(proof(S, k, w)); return li; }),
      h(`<li data-sheet="add" style="width:${w}px"><button type="button" class="add" aria-label="New sheet" aria-keyshortcuts="N" style="height:${hh}px"><svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg></button><p><b>${n + 1}</b><span>New sheet</span></p><small>Blank, or start from a drawing</small></li>`));
  }
  /* The other button: what you can do with what is under it. */
  context(e) {
    if (e.target.closest?.('.menu')) return e.preventDefault();
    const li = this.over?.contains(e.target) && e.target.closest('li[data-k]'); if (li) { e.preventDefault(); if (!this.out) this.sheetMenu(+li.dataset.k, li.querySelector('.ellip'), e); return; }
    if (!this.book || !this.bench.contains(e.target) || e.target.closest('input, [contenteditable]')) return;
    e.preventDefault(); if (this.q?.target === 1) this.settle(); if (!this.free() || this.editor.stroke) return;
    this.keyTo(false); this.editor.menu(e);
  }
  /* Open it, or let it go. */
  sheetMenu(k, b, at) {
    const S = this.set, r = b.getBoundingClientRect(), many = S.sheets.length > 1;
    popup(this, { of: 'sheet' + S.sheets[k].id, label: `Sheet ${k + 1}`, x: at ? at.clientX : r.right - 168, y: at ? at.clientY : r.bottom + 6, back: b, byMore: !at, items: [{ name: 'Open', run: () => this.pick(k) }, ...(S.sheets[k].pages[0].length ? [{ name: 'Go back in time…', run: () => this.earlier(k) }] : []), ...(many ? ['-', { name: 'Delete sheet', cls: 'bad', run: () => { this.settle(); this.bin(k); } }] : [])] });
  }
  earlier(k) { const S = this.set, s = S.sheets[k]; this.settle(); this.close(); this.settle(); S.at = Math.max(0, S.sheets.indexOf(s)); this.home.of = S.b; this.home.pickAt = 1; this.home.go('time'); }
  /* When one goes, the rest close up from where they were, so you can see what moved. */
  shuffle(change) {
    const all = () => new Map([...this.over.querySelectorAll('[data-sheet]')].map((n) => [n.dataset.sheet, n])), was = new Map([...all()].map(([k, n]) => [k, n.getBoundingClientRect()])); change();
    if ('keyed' in this.root.dataset || reduced()) return;
    all().forEach((n, k) => {
      const a = was.get(k), b = n.getBoundingClientRect(); if (!a) return n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease' });
      if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width) > 1) n.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    });
  }
  bin(k) {
    const S = this.set, cur = S.sheets[S.at], [s] = S.sheets.splice(k, 1);
    if (k < S.at || S.at >= S.sheets.length) S.at = Math.max(0, S.at - 1);
    this.shuffle(() => this.spreadOut()); this.card(Math.min(k, S.sheets.length - 1)).querySelector('.pick').focus();
    /* Anything drawn on it waits in Recently deleted, whether or not you press Undo. */
    const gone = s.pages[0].length && { kind: 'sheet', at: Date.now(), from: { id: S.b.id, name: S.b.name }, s: looseSheet(s, S.b.name) }; if (gone) bin.unshift(gone); store.touch?.();
    const own = caption(s); this.say(['Drawing', 'Blank'].includes(own) ? `Sheet ${k + 1} deleted` : `“${own}” deleted`, 'Undo', () => { if (gone) { const i = bin.indexOf(gone); if (i < 0) return; bin.splice(i, 1); } store.touch?.(); const now = cur === s ? s : S.sheets[S.at]; S.sheets.splice(k, 0, s); S.at = S.sheets.indexOf(now); if (this.over) this.shuffle(() => this.spreadOut()); else if (this.set === S && this.book) { S.at = S.sheets.indexOf(this.book); this.title(); this.render(); } else if (!this.book) this.shelf(); });
  }
  pick(k) {
    if (!this.over || this.out) return; const o = this.over, m = this.card(k).querySelector('.proof');
    /* Still on its way out to its place: it turns round. A different one: that one comes instead. */
    if (this.q && this.lifted !== m) { this.q.stop(); this.q = null; this.drop(); if (this.lifted) this.lifted.style.visibility = ''; }
    if (!this.q) { this.bench.hidden = false; this.bench.dataset.away = ''; this.drawn = 1; this.lay(k); }
    m.style.visibility = 'hidden'; this.lifted = m; this.out = true; o.dataset.out = ''; o.inert = true; this.unspread();
    this.run(this.from(m), 0, 1, () => { o.remove(); this.out = false; this.lifted = null; if (this.over === o) this.over = null; this.onTool(); }, 600);
  }

  unspread() { delete this.root.dataset.spread; this.strap.querySelector('[aria-pressed][data-do="all"]')?.removeAttribute('aria-pressed'); this.squeeze(); }

  /* ---- Opening and closing. Each way of storing a sheet has its own way of coming out. ---- */
  openFrom(b, r, fresh = false, start = 0, then) {
    /* Caught on its way back to its folder, it turns round where it is. */
    this.seek?.end(); const back = !this.book && this.q && this.act?.of === b ? this.act : null;
    if (!back) this.scrap(); store.last = b.id;
    this.set = setOf(b);
    this.bench.hidden = false; this.bench.dataset.away = ''; this.shelfEl.inert = true; this.root.dataset.open = ''; this.root.dataset.opening = '';
    this.dock.hidden = this.strap.hidden = false;
    /* A sheet from a folder is printed already. One that is brand new prints itself. */
    this.drawn = back ? back.drawn : fresh ? 0 : 1; this.lay(); if (back) { this.cam = { ...back.cam }; this.whole = back.whole; this.render(); } this.home.hide(b, !fresh); b.seen = Date.now(); this.was = JSON.stringify(this.set.sheets.map((x) => [x.pages, x.paper, x.color]));
    this.editor.setTool(this.editor.tool || 'text'); delete this.root.dataset.flash; /* tools come up once the sheet is down */
    this.run(r, start, 1, () => { delete this.root.dataset.opening; if (this.drawn < 1) this.ink(); this.onTool(); then?.(); });
  }
  rename(b) {
    const s = this.set.b, f = h('<input aria-label="Folder name" maxlength="120">'); let done = false;
    f.value = s.name; b.replaceWith(f); f.focus({ preventScroll: true }); f.select();
    const end = (save) => { if (done) return; done = true; if (save) { s.name = f.value.trim() || 'Untitled'; store.touch?.(); } f.replaceWith(b); this.title(); if (this.over) this.spreadOut(); };
    f.onblur = () => end(true); f.onkeydown = (e) => { e.stopPropagation(); if (ime(e)) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); end(e.key === 'Enter'); } };
  }
  /* A picture of the sheet on the desk, to stand in for it while it moves. */
  copy(z, dx = 0) {
    const c = this.world.cloneNode(true); c.querySelectorAll('[data-live]').forEach((p) => p.removeAttribute('data-live')); c.querySelector('.finds')?.remove();
    c.setAttribute('aria-hidden', 'true'); c.inert = true; c.style.transform = `translate(${dx}px,0) scale(${z})`; return c;
  }
  print(z, w, hh) { return printed(w, hh, z, PW, PH, this.skip, paperOf(this.book), this.book.color === 'white'); }
  run(r, from, to, done, ms = tune.unfold) {
    if (!this.act) {
      const { x, y, z } = this.cam, G = { x, y, z, w: PW * z, hh: PH * z, ...(({ L, T }) => ({ L, T }))(this.box()) };
      this.act = this.reeling(G); Object.assign(this.act, { of: this.set.b, cam: { ...this.cam }, whole: this.whole, drawn: this.drawn > 0.5 ? 1 : 0 });
      this.scene.hidden = false; this.scene.append(this.act.el);
    }
    const a = this.act, old = this.q; old?.stop();
    const s = this.q = new Spring(old ? old.v : from, { response: () => ms * (to ? 1 : 0.8), eps: 0.002, onUpdate: (q) => { a.pose(q, r); if (to && q < 1 && q >= a.end) s.set(1, true); else if (!to && q > 0 && q < 0.012) s.set(0, true); }, onRest: () => { this.q = null; if (to) { this.drop(); delete this.bench.dataset.away; } done?.(); } });
    if (old) s.vel = old.vel;
    a.pose(s.v, r); s.to(to);
  }
  /* Whatever is moving is there now. */
  settle() { this.q?.set(this.q.target, true); }
  drop() { this.act?.el.remove(); this.act = null; this.scene.hidden = true; }

  /* The two rollers wind together as the roll is carried over and put down at the left. Then one of them runs to the right, laying the sheet out and getting thinner as it goes. */
  reeling({ x, y, z, w, hh, L, T }) {
    const n = this.set.sheets.length, el = h(`<div class="unroll">${rod('l')}<div class="laid"></div>${rod('r', n)}</div>`), [a, sheet, b] = el.children, fat = 26 + Math.min(n, 6) * 5, lip = ROLLER.lip;
    sheet.style.cssText = `width:${w}px;height:${hh}px`; if (this.drawn > 0.5) sheet.append(this.print(z, w, hh)); sheet.append(this.copy(z));
    const put = (m, X, Y, wide, high) => { m.style.cssText = `width:${wide}px;height:${high}px;transform:translate(${X}px,${Y}px);visibility:${wide < 1 ? 'hidden' : 'visible'}`; };
    return { el, end: 0.945, pose: (q, r) => {
      const t = ease(q / DOWN), c = ease((q - DOWN) / 0.58), k = mix(r.width / w, 1, t), X = mix(r.left - L, x, t), Y = mix(r.top - T, y, t), out = q < DOWN ? 1 - t : c;
      /* In a folder it leans. It straightens up on its way out. */
      if (r.lean) { el.style.transformOrigin = `${X + (w * k) / 2}px ${Y + (hh * k) / 2}px`; el.style.transform = `rotate(${r.lean * (1 - Math.min(1, t * 1.6))}deg)`; }
      sheet.style.transform = `translate(${X}px,${Y}px) scale(${k})`; sheet.style.clipPath = `inset(-20px ${(1 - out) * w}px -50px ${-20 * Math.min(1, out * 12)}px)`;
      put(a, X, Y - lip, 0, hh * k + lip * 2); put(b, X + out * w * k, Y - lip, q < DOWN ? mix(0, fat, t) : fat * Math.sqrt(1 - c), hh * k + lip * 2);
      turn(a, (out * w * k) / 260); turn(b, (out * w * k) / 260);
    } };
  }
  /* Laid flat, the sheet draws its own frame, rulers and grid. */
  ink() { this.inking?.stop(); this.inking = new Spring(0, { response: () => tune.unfold * 0.8, eps: 0.004, onUpdate: (v) => { this.drawn = v; this.render(); }, onRest: () => { this.inking = null; } }); this.inking.to(1); }
  close() {
    if (!this.book) return;
    this.seek?.end(); this.leaveSheet();
    const S = this.set, b = S.b, over = this.over, cur = S.sheets[S.at];
    if (over) { this.q?.stop(); this.q = null; this.drop(); over.remove(); this.over = null; this.out = false; this.lifted = null; this.unspread(); }
    /* Sheets nobody drew on are not kept. */
    const kept = S.sheets.filter((s) => s.pages[0].length); S.sheets = kept.length ? kept : [cur]; S.at = Math.max(0, S.sheets.indexOf(cur)); even(S);
    if (this.was !== JSON.stringify(S.sheets.map((x) => [x.pages, x.paper, x.color]))) b.when = 'Just now';
    /* Home answers straight away, while the sheet is still on its way back to it. */
    this.shelfEl.hidden = this.shelfEl.inert = false;
    const r = this.home.back(b), home = () => { this.scrap(); this.home.put(b); };
    this.bench.dataset.away = '';
    if (!over) this.run(r, 1, 0, home);
    this.book = null; for (const k of ['open', 'opening', 'reach', 'flash', 'near', 'pan', 'spread', 'stay', 'rail']) delete this.root.dataset[k];
    /* What can still be put back stays, because you can put it back from here too. */
    this.root.querySelectorAll('.toast:not(:has(button))').forEach((x) => x.remove());
    this.dock.hidden = true;
    if (over) home();
  }
  scrap() { this.q?.stop(); this.q = null; this.drop(); this.halt(); if (!this.book) { this.bench.hidden = true; this.world.replaceChildren(); } }

  /* ---- Keys ---- */
  onKey(e) {
    if (this.hello?.playing) return this.hello.key(e);
    this.root.dataset.keyed = ''; if (this.root.querySelector('dialog[open], .menu:not([data-out])')) return false;
    const k = e.key.toLowerCase();
    /* The quick note key works everywhere, except while you are writing. */
    if (sig(e) === prefs.quick && !this.editor.typing && !e.target.matches?.('input, textarea')) { quick(this); return true; }
    if (k === 'z' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !this.editor.typing && !e.target.matches?.('input, textarea') && this.takeBack?.()) return true;
    /* While something is in your hand, Escape puts it back and nothing else happens. */
    if (this.carry.li) { if (k === 'escape') this.carry.cancel(); return !e.metaKey && !e.ctrlKey; }
    if (this.sort?.li) { if (k === 'escape') this.sort.cancel(); return !e.metaKey && !e.ctrlKey; }
    if (!this.book) {
      return this.home.onKey(e, k);
    }
    /* Held down, a key that opens, closes or switches something does it once. */
    if (e.repeat && /^(escape|enter|b|d|f|g|n)$/.test(k) && !this.editor.typing && !e.metaKey && !e.ctrlKey && !e.target.matches?.('input, button')) return true;
    const alone = /^(shift|control|alt|meta|capslock|dead)$/.test(k);
    if (this.sender) { if (k === 'escape') this.sender.close(); if (k === 'c' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) { this.sender.go('copy'); return true; } return k !== 'tab' && !alone && !e.metaKey && !e.ctrlKey; }
    /* The key gets out of the way, and what you pressed still happens. */
    if (this.key && !alone) {
      /* On the card, Tab stays on it, and the keys that scroll it still do. */
      if (k === 'tab') { this.key.stay(); return true; } if (/^(arrow|page|home$|end$| $)/.test(k) || (k === 'enter' && e.target.matches?.('button'))) return false;
       if (k === '?') { if (!e.repeat) this.keyTo(false); return true; } this.keyTo(false); if (k === 'escape') return true; }
    if ((e.metaKey || e.ctrlKey) && k === ',' && !e.shiftKey) { this.close(); this.settle(); this.home.go('settings'); return true; }
    if ((e.metaKey || e.ctrlKey) && ((k === 'e' && e.shiftKey) || (k === 'p' && !e.shiftKey)) && !this.over) { if (this.q?.target === 1) this.settle(); this.send(); return true; }
    if (e.shiftKey && e.altKey && e.code === 'KeyC' && !this.over && !this.editor.typing) { this.snapshot(); return true; }
    /* A key pressed while a sheet is still coming in finishes it, and then does what it does. */
    if (this.over && this.out && k === 'g') { this.spread(); return true; }
    if (this.q?.target === 1 && k !== 'escape' && !/^(shift|control|alt|meta|capslock|dead)$/.test(k)) this.settle();
    if (this.over && !this.out) {
      /* Option and an arrow moves the sheet itself, the way it moves a folder at home. */
      if (e.altKey && !e.metaKey && !e.ctrlKey && k.startsWith('arrow') && e.target.closest?.('.pick')) { const li = e.target.closest('li'), top = this.sort.cards().filter((n) => n.offsetTop === this.sort.cards()[0].offsetTop).length; this.sort.step(li, { arrowleft: -1, arrowright: 1, arrowup: -top, arrowdown: top }[k]); return true; }
      if (e.metaKey || e.ctrlKey || e.altKey) return false;
      if (k === 'escape' || k === 'g') { this.pick(this.set.at); return true; }
      if (k === 'n') { this.newSheet(); return true; }
      if (k === 'd') { this.lights(); return true; }
      if (e.target.matches?.('input')) return false;
      const L = [...this.over.querySelectorAll('.pick, .add')], row = L.filter((n) => n.closest('li').offsetTop === L[0].closest('li').offsetTop).length, d = { arrowleft: -1, arrowright: 1, arrowup: -row, arrowdown: row }[k];
      if (d) { const i = L.indexOf(document.activeElement), to = i + d; if (i < 0) L[0].focus(); else if (L[to]) L[to].focus(); else if (d > 1 && L.at(-1).closest('li').offsetTop > L[i].closest('li').offsetTop) L.at(-1).focus(); return true; }
      return false;
    }
    /* On to the next one you were looking for, while nothing is in your hand. */
    if (this.seek && !this.editor.sel && !this.editor.typing && !this.editor.trail && !e.altKey && ((k === 'g' && (e.metaKey || e.ctrlKey)) || (k === 'enter' && !e.metaKey && !e.ctrlKey && !e.target.matches?.('button, input')))) { this.seek.step(e.shiftKey ? -1 : 1); return true; }
    if (this.editor.key(e)) return true;
    if (this.editor.typing || e.altKey || e.target.matches?.('input')) return false;
    const { W, H } = this.box(), mid = this.pt || { px: W / 2, py: H / 2 }, [lo, hi] = this.limits();
    if (k === '+' || k === '=' || k === '-') { const z = this.cam.z * (k === '-' ? 1 / 1.4 : 1.4); if (z < lo && k === '-') this.spread(); else if (this.free()) this.fly(this.zoomAt(mid.px, mid.py, Math.min(z, hi))); return true; }
    if (e.metaKey || e.ctrlKey) return false;
    /* Escape is done with what you looked for, then puts the tool down, then steps back, then closes. */
    if (k === 'escape') { if (this.seek) this.seek.end(); else if (!['select', 'text'].includes(this.editor.tool)) this.editor.setTool('select'); else this.leave(); return true; }
    if (k === ' ') { if (e.target.matches?.('button')) return false; if (!('pan' in this.root.dataset)) this.root.dataset.pan = ''; return true; }
    /* D is Diamond, as in Excalidraw, so the lights are on Shift D. */
    const act = { f: () => this.fit(), d: () => e.shiftKey && this.lights(), n: () => this.newSheet(), g: () => this.spread(), b: () => this.papers(), '?': () => { if (e.repeat) return; this.keyTo(); this.peek = { code: e.code, at: e.timeStamp }; }, '[': () => this.go(-1), ']': () => this.go(1), pageup: () => this.go(-1), pagedown: () => this.go(1) }[k];
    if (act) { act(); return true; }
    const d = { arrowleft: [1, 0], arrowright: [-1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k];
    if (d) { if (this.free()) this.move(this.bound({ ...this.cam, x: this.cam.x + d[0] * 80, y: this.cam.y + d[1] * 80 })); return true; }
    return false;
  }
  leave() { if (!this.q && this.cam.z > this.fitCam().z * 1.05) this.fit(); else this.close(); }
  canWrite() { return !this.q && !this.over; }
  destroy() { this.sender?.drop(); this.key?.end(); this.starting = null; removeEventListener('pointerdown', this.trayOut, true); clearTimeout(this.flash); cancelAnimationFrame(this.raf); this.halt(); this.hello?.end(); this.inking?.stop(); this.q?.stop(); this.book = null; this.ro.disconnect(); this.ac.abort(); setPaper(); }
}
