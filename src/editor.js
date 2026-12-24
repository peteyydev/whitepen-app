import { PW, PH, uid, commit, undo, past, tune, SIZES, heightOf, setHeight } from './store.js';
import { tidy, onto } from './tidy.js';
import { KINDS, NIBS, inked, nibOf, setNib, shading, bite, straighten } from './lines.js';
import { CM } from './content.js';
import { repaint, smooth, pathOf, hatchOf } from './page.js';
import { toast, popup, combo } from './ui.js';
import { around, lineUp } from './hold.js';
import { OPEN, boxed, boxes, flip, trim, tickAll, spot, span, swap, put, caret, HEAD, TYPED } from './boxes.js';
import { isPdf, onto as fromPdf } from './more.js';
import { asUrl, turned } from './pdf.js';
import { wordsIn, learned, saidOn, saidTurned } from './find.js';
import { Words, allOf, many } from './words.js';
import { coming } from './read.js';
import { HOLDS, ring, near, rim, within, under, tieTo, route, real, setPts, column, tallFor } from './ties.js';

export const TOOLS = [
  ['select', 'Select', 'V'], ['pen', 'Pen', 'P'], ['text', 'Text', 'T'], ['line', 'Line', 'L'], ['arrow', 'Arrow', 'A'],
  ['rect', 'Rectangle', 'R'], ['diamond', 'Diamond', 'D'], ['ellipse', 'Ellipse', 'O'], ['image', 'Image', 'I'], ['eraser', 'Eraser', 'E'],
];
/* Tools that hand over to Select once you have used them, unless you keep them. */
export const ONCE = ['line', 'arrow', 'rect', 'diamond', 'ellipse'];
export const INKS = ['pen', ...ONCE];
const step = (x, y) => { const a = Math.round(Math.atan2(y, x) / (Math.PI / 12)) * (Math.PI / 12), l = Math.hypot(x, y); return [l * Math.cos(a), l * Math.sin(a)]; };
const KIND = 'application/x-whitepen';
/* On a Mac, Control and a press is the other button. */
export const other = (e) => e.ctrlKey && /mac/i.test(navigator.userAgent);
const MOST = 24, LEAST = 0.4; /* About 11 px: as small as lettering can be stretched and still be read. */
const LINE = { small: 1.42, note: 1.42, head: 1.25, huge: 1.18 };

export class Editor {
  constructor(app) {
    this.app = app;
    this.root = app.root;
    this.tool = 'text';
    this.lettering = 'note';
    this.nib = 'medium';
    this.sel = null;     // { i, ids }
    this.typing = null;  // { i, id, node, before }
    this.root.addEventListener('pointerdown', (e) => this.down(e));
    this.root.addEventListener('dblclick', (e) => this.dbl(e));
    /* Ticking a box in what you are writing leaves the caret where it was. */
    this.root.addEventListener('mousedown', (e) => { if (e.target.closest?.('.t[contenteditable]') && this.boxAt(this.typing?.i, e.clientX, e.clientY)) e.preventDefault(); });
    this.root.addEventListener('dragover', (e) => e.preventDefault());
    this.root.addEventListener('drop', (e) => { e.preventDefault(); this.dropFiles(e.dataTransfer.files, e); });
    for (const k of ['copy', 'cut', 'paste']) document.addEventListener(k, (e) => this.clip(e, k), { signal: app.ac.signal });
    /* Away from the window, something else may have been copied. */
    addEventListener('blur', () => { this.mine = false; }, { signal: app.ac.signal });
    this.root.addEventListener('pointermove', (e) => {
      this.last = e;
      if (this.trail) this.trailTo(e);
      if (this.stroke || !('writing' in this.root.dataset)) return;
      this.still = this.still || [e.clientX, e.clientY];
      if (Math.hypot(e.clientX - this.still[0], e.clientY - this.still[1]) > 8) this.busy(false);
    });
  }
  get book() { return this.app.book; }
  busy(on) { this.still = null; this.root.toggleAttribute('data-writing', on); }
  els(i) { return this.book.pages[i]; }
  find(s) { return s && this.els(s.i)?.find((e) => e.id === s.id); }
  /* The pieces you have hold of, in the order they were drawn. */
  held() { const s = this.sel; return (s && this.els(s.i)?.filter((e) => s.ids.includes(e.id))) || []; }
  livePage(i) { return this.root.querySelector(`.page[data-live][data-b="${this.book.id}"][data-i="${i}"]`); }
  pt(e, page) {
    const r = page.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * PW, ((e.clientY - r.top) / r.height) * PH];
  }
  /* `keep` leaves a shape in your hand after you draw it, for drawing several. */
  setTool(t, keep = false) {
    this.stopTyping();
    if (t === 'image') return this.pick();
    this.tool = t; this.keep = keep && (ONCE.includes(t) || t === 'eraser');
    if (t !== 'select') this.select(null);
    this.root.dataset.tool = t;
    this.app.onTool(t);
    this.root.querySelectorAll('[data-t]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.t === t)); b.toggleAttribute('data-keep', b.dataset.t === t && this.keep); });
    this.marks();
  }
  /* Choosing the tool you already have keeps it. Choosing it again lets it go. */
  /* A quick second press keeps the tool. A slow one is just someone making sure. */
  choose(t) {
    const now = performance.now(), again = t === this.tool, twice = again && now - (this.chose || 0) < 500; this.chose = now;
    if (!again || this.keep || twice) this.setTool(t, twice && !this.keep);
  }
  marks() { const [u, r] = this.book ? past(this.book) : [0, 0]; this.root.querySelectorAll('.undo').forEach((b) => { b.disabled = !u; }); this.root.querySelectorAll('.redo').forEach((b) => { b.disabled = !r; }); }
  paint(i, tie = true) {
    if (tie) this.tie(i);
    repaint(this.root, this.book, i);
    if (tie) this.els(i).forEach((el) => { if (el.in) this.fitWords(el, i); });
    this.reading?.draw(); this.drawSel(); this.app.seek?.draw();
  }
  /* Painted first, so what is remembered is what you see, with every arrow and word already in place. */
  save(i, before) { this.prune(i); this.paint(i); commit(this.book, i, before); this.marks(); this.app.onSave(); }
  change(i, fn) { const before = JSON.stringify(this.els(i)); fn(this.els(i)); this.save(i, before); }

  /* ---- Arrows on shapes, words in shapes ---- */
  tie(i) {
    const L = this.els(i), by = new Map(L.map((x) => [x.id, x])), box = (x) => this.box(x, i);
    for (const s of L) if (s.gap && !L.some((w) => w.in === s.id)) delete s.gap;
    for (const w of L) if (w.in) { const s = by.get(w.in); if (!s) { delete w.in; continue; } w.w = column(s); w.x = s.x + (s.w - w.w) / 2; w.y = s.y + s.h / 2 - this.tall(w, i) / 2; }
    for (const a of L) if (a.type === 'arrow') route(a, (id) => by.get(id), box);
  }
  tall(w, i) { const p = this.livePage(i), n = p?.querySelector(`.t[data-id="${w.id}"]`); return n ? (n.offsetHeight * PW) / p.offsetWidth : 40; }
  /* The shape grows when the words need more of it. */
  fitWords(w, i) {
    const page = this.livePage(i), s = this.els(i).find((x) => x.id === w.in); if (!page || !s) return;
    const h = this.tall(w, i), need = Math.min(PH - 8, tallFor(s, h));
    if (need > s.h + 0.5) { s.h = need; s.y = Math.min(s.y, PH - 4 - need); page.querySelector(`[data-id="${s.id}"] path`)?.setAttribute('d', pathOf(s)); this.shift(page, s); this.pull(page, i, new Set([s.id])); }
    w.y = s.y + s.h / 2 - h / 2; this.shift(page, w);
    /* Shading stops short of the words. */
    if (s.hatch) { const b = this.box(w, i), m = 9, l = b.x - s.x - m; s.gap = w.text ? [l, b.y - s.y - 2, w.align ? b.w + m * 2 : s.w - l * 2, b.h + 4].map(Math.round) : undefined; page.querySelector(`[data-id="${s.id}"] .hatch`)?.setAttribute('d', hatchOf(s)); }
  }
  /* Only the arrows that are tied to what moved. */
  pull(page, i, ids) {
    const L = this.els(i);
    for (const a of L) if (a.type === 'arrow' && (ids.has(a.from?.id) || ids.has(a.to?.id))) { route(a, (id) => L.find((x) => x.id === id), (x) => this.box(x, i)); this.shift(page, a); page.querySelector(`[data-id="${a.id}"] path`)?.setAttribute('d', pathOf(a)); }
  }
  words(s, i = this.sel?.i) { return HOLDS.includes(s.type) ? this.els(i).find((x) => x.in === s.id) : null; }
  /* A shape brings its words along. */
  full(L, i) { const ids = new Set(L.map((x) => x.id)); return [...L, ...this.els(i).filter((x) => x.in && ids.has(x.in) && !ids.has(x.id))]; }
  /* An arrow you move by hand lets go of anything that is not moving with it. */
  loose(L) { const ids = new Set(L.map((x) => x.id)); L.forEach((x) => { if (x.from && !ids.has(x.from.id)) delete x.from; if (x.to && !ids.has(x.to.id)) delete x.to; }); }
  /* Copies hold on to each other, not to the originals. */
  clone(L) {
    const to = new Map(L.map((x) => [x.id, uid()])), C = L.map((x) => ({ ...JSON.parse(JSON.stringify(x)), id: to.get(x.id) }));
    /* A copy of a group is a group of its own. A copy made inside one stays in it. */
    const as = new Map(), name = (g) => as.get(g) || as.set(g, uid()).get(g), d = this.deep;
    C.forEach((x) => { if (x.g) x.g = x.g.map((g, k) => (x.g.includes(d) && k >= x.g.indexOf(d) ? g : name(g))); if (x.in) { if (to.has(x.in)) x.in = to.get(x.in); else delete x.in; } for (const k of ['from', 'to']) if (x[k]) { if (to.has(x[k].id)) x[k].id = to.get(x[k].id); else delete x[k]; } });
    return C;
  }
  /* The end of an arrow, dropped at `p`: is there something there to hold on to? */
  grabAt(el, k, p, i) {
    delete el[k]; this.stick = null; if (el.type !== 'arrow') return;
    const box = (x) => this.box(x, i), t = under(this.els(i).filter((x) => x !== el), box, p), P = real(el), next = k === 'from' ? P[1] : P[P.length - 2], other = el[k === 'from' ? 'to' : 'from'];
    if (!t || other?.id === t.el.id || within(next, t.R)) return;
    el[k] = tieTo(t, p); this.stick = { ...t.b, type: t.el.type, id: t.el.id };
  }

  /* ---- Kept together. A piece lists the groups it is in, from the inside out, so a group can be part of a bigger one. `deep` is the group you have gone into. ---- */
  level(x) { const g = x.g || []; return g.includes(this.deep) ? g.indexOf(this.deep) : g.length; }
  /* Everything that comes along when you pick up this piece. */
  unit(x, L) { const k = this.level(x); return k ? L.filter((y) => y.g?.includes(x.g[k - 1])) : [x]; }
  units(H = this.held(), L = this.sel ? this.els(this.sel.i) : []) { const seen = new Set(), out = []; for (const x of H) if (!seen.has(x)) { const U = this.unit(x, L); U.forEach((y) => seen.add(y)); out.push(U); } return out; }
  group() {
    const U = this.units(), i = this.sel?.i; if (U.length < 2) { this.app.say(U[0]?.length > 1 ? 'This is a group already' : 'Pick two things or more to group them'); return; }
    const id = uid(), L = U.flat(); this.change(i, () => L.forEach((x) => { const k = this.level(x); x.g = [...(x.g || [])]; x.g.splice(k, 0, id); })); this.select({ i, ids: L.map((x) => x.id) });
  }
  ungroup() {
    const U = this.units().filter((u) => u.length > 1), i = this.sel?.i, ids = this.sel?.ids; if (!U.length) return;
    this.change(i, () => U.flat().forEach((x) => { x.g.splice(this.level(x) - 1, 1); })); this.select({ i, ids });
  }
  /* A group of one is not a group, and neither is one with the same things in it as the one inside it. */
  prune(i) {
    const L = this.els(i), N = new Map(); for (const x of L) for (const g of x.g || []) N.set(g, (N.get(g) || 0) + 1);
    for (const x of L) if (x.g) { let was = 1; x.g = x.g.filter((g) => N.get(g) > was && (was = N.get(g))); if (!x.g.length) delete x.g; }
  }

  /* ---- Tick boxes ---- */
  /* The box under this point of the window, if there is one. A little more than the box itself counts. */
  boxAt(i, x, y) {
    let best = null; if (i === undefined || !this.book) return best;
    for (const n of this.livePage(i)?.querySelectorAll('.t') || []) {
      if (!boxed(n.textContent)) continue; const R = n.getBoundingClientRect(); if (x < R.left - 12 || x > R.right + 12 || y < R.top - 8 || y > R.bottom + 8) continue;
      for (const m of n.textContent.matchAll(/[☐☑]/g)) { const r = span(n, m.index, m.index + 1).getBoundingClientRect(), dx = Math.abs(x - r.left - r.width / 2), dy = Math.abs(y - r.top - r.height / 2); if (dx <= Math.max(14, r.width / 2 + 5) && dy <= Math.max(12, r.height / 2) && (!best || dx + dy < best.d)) best = { id: n.dataset.id, at: m.index, d: dx + dy }; }
    }
    return best;
  }
  tick(i, { id, at }) {
    const t = this.typing, el = this.find({ i, id }); if (!el) return; if (t?.id !== id) return this.change(i, () => { el.text = flip(el.text, at); });
    const s = spot(t.node); swap(t.node, at, at + 1, flip(t.node.textContent, at)[at]); if (s) caret(t.node, s.at);
  }
  /* A press ticks when you let go. Pull instead, and it is the note you have hold of. */
  press(e, page, i, p, b) {
    const off = () => { for (const [t, f] of on) removeEventListener(t, f); }, mine = (f) => (ev) => { if (ev.pointerId === e.pointerId) f(ev); };
    /** @type {[string, (ev: any) => void][]} */
    const on = [['pointermove', mine((ev) => { if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return; off(); if (this.tool !== 'select') return; if (!this.sel?.ids.includes(b.id)) this.select({ i, ids: [b.id] }); this.drag(e, page, i, p, () => {}); })], ['pointerup', mine(() => { off(); this.tick(i, b); })], ['pointercancel', mine(off)]];
    for (const [t, f] of on) addEventListener(t, f);
  }
  /* Return carries the list on, and on an empty one ends it. Backspace takes the whole box, or gives back the brackets you just typed. */
  listKey(k) {
    const n = this.typing.node, s = spot(n), m = s?.line.match(HEAD), in0 = m && s.at - s.a >= m[0].length; if (!s) return false;
    if (k === 'tick') { if (m) this.tick(this.typing.i, { id: this.typing.id, at: s.a + m[1].length }); else { swap(n, s.a, s.a, `${OPEN} `); caret(n, s.at + 2); } return true; }
    if (!in0) return false;
    if (k === 'enter') { if (s.flat && !s.line.slice(m[0].length).trim()) swap(n, s.a, s.a + s.line.length, ''); else put(`\n${m[1]}${OPEN} `); return true; }
    if (!s.flat || s.at - s.a !== m[0].length) return false; swap(n, s.a + m[1].length, s.at, this.made?.at === s.at ? this.made.was : ''); return true;
  }

  writeIn(i, s) {
    const w = this.words(s, i); if (w) return this.type(i, w.id);
    const before = JSON.stringify(this.els(i)), el = { id: uid(), type: 'text', size: 'note', text: '', in: s.id, x: s.x, y: s.y };
    this.els(i).push(el); this.paint(i); this.type(i, el.id, null, before);
  }

  box(el, i) {
    if (el.type === 'text') {
      const p = this.livePage(i), n = p?.querySelector(`.t[data-id="${el.id}"]`);
      if (!n) return { x: el.x, y: el.y, w: el.w || 200, h: 40 };
      const k = PW / p.offsetWidth;
      /* As wide as the words, not as wide as the column they were given. */
      const all = document.createRange(); all.selectNodeContents(n);
      const r = n.getBoundingClientRect(), t = el.text ? all.getBoundingClientRect() : r, f = r.width ? Math.min(1, (t.right - r.left) / r.width) : 1;
      const off = el.in || el.align, z = k * (p.offsetWidth / p.getBoundingClientRect().width);
      return { x: el.x + (off ? (t.left - r.left) * z : 0), y: el.y, w: off ? t.width * z : n.offsetWidth * k * f, h: n.offsetHeight * k };
    }
    if (el.pts) {
      const xs = el.pts.map((p) => p[0]), ys = el.pts.map((p) => p[1]);
      const x = Math.min(...xs), y = Math.min(...ys);
      return { x: el.x + x, y: el.y + y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
    return { x: el.x, y: el.y, w: el.w, h: el.h };
  }
  /* `edge` asks for the ink itself: the middle of an empty shape does not count. Words in a shape count as the shape, unless `raw`. */
  hit(i, p, pad = 10, edge = false, raw = false) {
    const all = this.els(i), list = [...all].reverse(), g = pad * Math.max(1, this.app.iz || 1);
    const inside = (b) => p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h;
    const first = list.find((el) => {
      if (el.type === 'text' || el.type === 'image') return inside(this.box(el, i));
      if (el.pts) { const q = [p[0] - el.x, p[1] - el.y]; return el.pts.some((a, k) => k && near(q, el.pts[k - 1], a) < g + (el.nib || 0) / 2); }
      const R = ring(el); return rim(p, R) < g + (el.nib || 0) / 2 || (el.hatch && !raw && within(p, R));
    }) || (pad > 8 && !edge ? list.find((el) => HOLDS.includes(el.type) && within(p, ring(el))) : null);
    return first?.in && !raw ? all.find((x) => x.id === first.in) || first : first;
  }

  down(e) {
    if (e.button || other(e) || !this.book || e.target.closest('button, input') || this.app.canWrite() === false) return;
    const node = e.target.closest?.('.t[contenteditable]');
    if (node) { const b = this.boxAt(this.typing?.i, e.clientX, e.clientY); if (b) { e.preventDefault(); this.tick(this.typing.i, b); } return; }
    if (this.trail) { e.preventDefault(); return this.trailAdd(e); }
    if (this.reading) { const page = e.target.closest('.page[data-live]'), p = page && this.pt(e, page); if (p && this.reading.inside(p)) { e.preventDefault(); return this.reading.down(e, page, p); } }
    const wasTyping = !!this.typing;
    this.stopTyping();
    const h = e.target.closest('[data-h]');
    if (h && this.held().length) { e.preventDefault(); return this.resize(e, this.livePage(this.sel.i), h.dataset.h); }
    const page = e.target.closest('.page[data-live]');
    if (!page) { this.select(null); return; }
    const i = +page.dataset.i, p = this.pt(e, page);
    e.preventDefault();
    const t = this.tool, tick = (t === 'text' || t === 'select') && !e.shiftKey && this.boxAt(i, e.clientX, e.clientY);
    if (tick) return this.press(e, page, i, p, tick);
    if (t === 'text') {
      const el = this.hit(i, p, 10, false, true);
      if (el?.type === 'text') return this.type(i, el.id, e);
      if (wasTyping) return;
      return this.newText(i, p);
    }
    if (t === 'select') return this.move(e, page, i, p);
    if (t === 'eraser') return this.erase(e, page, i, p);
    this.draw(e, page, i, p, t);
  }
  track(e, onMove, onUp) {
    const id = e.pointerId;
    this.stroke = true; this.root.toggleAttribute('data-stroke', true);
    /* How far your hand has gone, in screen pixels. */
    const mv = (ev) => { if (ev.pointerId === id) { this.pulled = Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY); onMove(ev); } };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      this.stroke = false; this.still = null; this.pulled = 0;
      onUp(ev); this.root.toggleAttribute('data-stroke', !!this.stroke); this.app.tip();
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  draw(e, page, i, p, t) {
    const before = JSON.stringify(this.els(i));
    const el = { id: uid(), type: t, x: p[0], y: p[1], seed: Math.floor(Math.random() * 1e6) + 1 };
    if (t === 'pen') el.pts = [[0, 0]]; else if (t === 'line' || t === 'arrow') el.pts = [[0, 0], [0, 0]]; else Object.assign(el, { w: 0, h: 0 });
    if (t !== 'pen' && this.kind) el.line = this.kind;
    setNib(el, this.nib);
    this.els(i).push(el);
    if (t === 'arrow' && !e.metaKey && !e.ctrlKey) { const u = under(this.els(i).filter((x) => x !== el), (x) => this.box(x, i), p); if (u) el.from = tieTo(u, p); }
    const tail = el.from; delete el.from; let far = false;
    this.busy(true);
    const svg = page.querySelector('svg.ink');
    const live = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    live.setAttribute('transform', `translate(${p[0]} ${p[1]})`);
    if (el.nib) live.style.strokeWidth = el.nib;
    if (t === 'pen') svg.append(live);
    /* Hold the pen still at the end of a stroke and it comes out clean, if it is a shape we know. */
    let clean = null, spot = null, wait = 0, now = e;
    const still = (ev) => { now = ev; if (spot && Math.hypot(ev.clientX - spot[0], ev.clientY - spot[1]) < 5) return; spot = [ev.clientX, ev.clientY]; clearTimeout(wait); wait = setTimeout(() => { clean = this.clean(i, page, el, now); }, tune.hold); };
    this.track(e, (ev) => {
      if (clean) return clean.pull(ev);
      if (t === 'pen') {
        still(ev);
        for (const c of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) {
          const q = this.pt(c, page), a = [q[0] - p[0], q[1] - p[1]], z = el.pts[el.pts.length - 1];
          if (Math.hypot(a[0] - z[0], a[1] - z[1]) > 1.6) el.pts.push(a);
        }
        live.setAttribute('d', smooth(el.pts));
        return;
      }
      let [x, y] = this.pt(ev, page);
      if (el.pts) {
        let dx = x - p[0], dy = y - p[1];
        if (ev.shiftKey) [dx, dy] = step(dx, dy);
        far = Math.hypot(dx, dy) >= 6;
        setPts(el, [p, [p[0] + dx, p[1] + dy]]); this.tail(el, tail, i, ev);
      } else {
        let w = x - p[0], h = y - p[1];
        if (ev.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
        Object.assign(el, { x: Math.min(p[0], p[0] + w), y: Math.min(p[1], p[1] + h), w: Math.abs(w), h: Math.abs(h) });
      }
      this.paint(i);
    }, () => {
      this.stick = null; clearTimeout(wait);
      if (clean) return clean.done(before);
      /* A click instead of a drag starts a line with corners in it. */
      if (el.pts && t !== 'pen' && !far) { setPts(el, [p, p]); this.trail = { el, i, page, before, tail, P: [p] }; this.stroke = true; return; }
      const tiny = !el.pts && el.w < 6 && el.h < 6;
      if (tiny) this.els(i).pop();
      this.save(i, before);
      if (t !== 'pen' && !tiny) this.drawn(i, el);
    });
  }
  drawn(i, el) { if (this.keep) return; this.setTool('select'); this.select({ i, ids: [el.id] }); }
  /* Both ends look for something to hold. An arrow that never leaves the shape it started in stays free. */
  tail(el, tail, i, ev) {
    if (el.type !== 'arrow') return;
    if (ev.metaKey || ev.ctrlKey) { delete el.from; delete el.to; this.stick = null; return; }
    const P = real(el); this.grabAt(el, 'to', P[P.length - 1], i); const on = this.stick;
    if (tail) { const s = this.els(i).find((x) => x.id === tail.id); if (s && !within(P[1], ring(s, this.box(s, i)))) el.from = { ...tail }; else delete el.from; }
    this.stick = on;
  }

  /* Scribbled over a shape: the scribble goes and the shape is shaded, at the nearest angle to the one your hand was using. */
  shaded(i, page, ink, { el, a }) {
    const L = this.els(i), was = el.hatch; L.pop(); el.hatch = [...(was || []).slice(-2), a]; this.paint(i);
    page.querySelector(`[data-id="${el.id}"] .hatch`)?.classList.add('lay');
    return { pull() {}, done: (before) => {
      const now = el.hatch, gap = el.gap; if (was) el.hatch = was; else { delete el.hatch; delete el.gap; } L.push(ink); commit(this.book, i, before);
      const rough = JSON.stringify(L); L.pop(); el.hatch = now; if (gap) el.gap = gap; this.save(i, rough);
    } };
  }
  /* The rough stroke gives way to the clean shape. It is still in your hand: keep moving and it changes size, or a line turns. */
  clean(i, page, ink, ev) {
    const raw = real(ink), sh = shading(raw, this.els(i).filter((x) => HOLDS.includes(x.type))); if (sh) return this.shaded(i, page, ink, sh);
    const g = /** @type {any} */ (tidy(raw)); if (!g) return null;
    /** @type {any} */
    const el = { id: uid(), type: g.type, seed: ink.seed, ...(ink.nib && { nib: ink.nib }) }, L = this.els(i), at = this.pt(ev, page), first = g.P || { ...g };
    if (g.P) setPts(el, g.P); else Object.assign(el, { x: g.x, y: g.y, w: g.w, h: g.h });
    L.pop(); const t = g.type === 'arrow' && under(L, (x) => this.box(x, i), g.P[0]), tail = t ? tieTo(t, g.P[0]) : null; L.push(el);
    this.tail(el, tail, i, ev); this.tidied = el; this.paint(i); this.app.onTidy();
    let run = 0; const stop = () => { cancelAnimationFrame(run); run = 0; };
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const [A, B] = onto(raw, g.P ? { P: real(el) } : el), path = page.querySelector(`[data-id="${el.id}"] path`), t0 = performance.now();
      const go = (now) => { const k = Math.min(1, Math.max(0, now - t0) / 190), f = 1 - (1 - k) ** 3; path.setAttribute('d', k < 1 ? smooth(A.map((a, n) => [a[0] + (B[n][0] - a[0]) * f - el.x, a[1] + (B[n][1] - a[1]) * f - el.y])) : pathOf(el)); run = k < 1 ? requestAnimationFrame(go) : 0; };
      if (path) go(t0);
    }
    let moved = false;
    return {
      pull: (ev) => {
        const q = this.pt(ev, page); let dx = q[0] - at[0], dy = q[1] - at[1]; if (!moved && Math.hypot(dx, dy) < 8 * Math.max(1, this.app.iz || 1)) return;
        moved = true; stop();
        if (g.P) { const [a, z] = first; let d = [z[0] + dx - a[0], z[1] + dy - a[1]]; if (ev.shiftKey) d = step(...d); setPts(el, [a, [a[0] + d[0], a[1] + d[1]]]); this.tail(el, tail, i, ev); }
        else {
          /* The corner nearest the pen follows it. The one across from it stays put. */
          const R = at[0] > first.x + first.w / 2, D = at[1] > first.y + first.h / 2, ax = R ? first.x : first.x + first.w, ay = D ? first.y : first.y + first.h;
          let w = (R ? first.w : -first.w) + dx, h = (D ? first.h : -first.h) + dy; if (ev.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
          w = Math.sign(w || 1) * Math.max(12, Math.abs(w)); h = Math.sign(h || 1) * Math.max(12, Math.abs(h));
          Object.assign(el, { x: Math.min(ax, ax + w), y: Math.min(ay, ay + h), w: Math.abs(w), h: Math.abs(h) });
        }
        this.paint(i);
      },
      /* Two steps, so undoing once gives you back what you actually drew. */
      done: (before) => {
        stop(); this.tidied = null; const all = this.els(i); all[all.length - 1] = ink; commit(this.book, i, before);
        const rough = JSON.stringify(all); all[all.length - 1] = el; this.save(i, rough);
      },
    };
  }

  /* ---- A line with corners: click for each one, double-click, Return or Escape to finish ---- */
  trailTo(e) {
    const T = this.trail; let q = this.pt(e, T.page); const z = T.P[T.P.length - 1];
    if (e.shiftKey) { const d = step(q[0] - z[0], q[1] - z[1]); q = [z[0] + d[0], z[1] + d[1]]; }
    T.to = [Math.max(4, Math.min(PW - 4, q[0])), Math.max(4, Math.min(PH - 4, q[1]))];
    setPts(T.el, [...T.P, T.to]); this.tail(T.el, T.tail, T.i, e); this.paint(T.i);
  }
  trailAdd(e) {
    const T = this.trail; this.trailTo(e); const z = T.P[T.P.length - 1];
    if (Math.hypot(T.to[0] - z[0], T.to[1] - z[1]) < 8 * Math.max(1, this.app.iz || 1)) return this.endTrail();
    T.P.push(T.to); T.on = T.el.to;
    /* Landing on a shape is the end of an arrow. */
    if (T.on) this.endTrail();
  }
  endTrail() {
    const T = this.trail; if (!T) return; this.trail = null; this.ended = performance.now(); this.stroke = false; this.stick = null; this.still = null; this.busy(false); this.root.toggleAttribute('data-stroke', false);
    if (T.P.length < 2) { this.book.pages[T.i] = this.els(T.i).filter((x) => x !== T.el); this.paint(T.i); return; }
    delete T.el.to; if (T.on) T.el.to = T.on; setPts(T.el, T.P); this.save(T.i, T.before); this.drawn(T.i, T.el);
  }
  /* What the rubber would take from here, and whether that is only the shading. */
  goes(i, q) { const el = this.hit(i, q, 8); return [el, !!el?.hatch && rim(q, ring(el)) > 8 * Math.max(1, this.app.iz || 1)]; }
  erase(e, page, i, p) {
    const before = JSON.stringify(this.els(i));
    /* E twice: only what the rubber touches goes, so you can take a bite out of a line, or cut a door in a wall. */
    if (this.keep) {
      let was = p; const r = 9 * Math.max(0.6, Math.min(3, this.app.iz || 1));
      const nip = (q) => { let hit = false; const L = this.els(i).flatMap((el) => { const S = el.type === 'text' || el.type === 'image' ? null : bite(el, was, q, r + (el.nib || 0) / 2, uid); if (!S) return [el]; hit = true; return S; }); was = q; if (hit) { this.book.pages[i] = L; this.paint(i); } };
      this.busy(true); nip(p); return this.track(e, (ev) => { for (const c of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) nip(this.pt(c, page)); }, () => this.save(i, before));
    }
    const rub = (q) => { const [el, inner] = this.goes(i, q);
      /* Inside a shaded shape the shading goes first, and the outline stays. */
      if (inner) { delete el.hatch; delete el.gap; this.off = el.id; return this.paint(i); }
      if (el && el.id !== this.off) { this.book.pages[i] = this.els(i).filter((x) => x !== el && x.in !== el.id); this.paint(i); } };
    this.busy(true); rub(p);
    this.track(e, (ev) => rub(this.pt(ev, page)), () => { this.off = null; this.save(i, before); });
  }
  /* Ink picks a piece up. Empty paper starts a box, and a plain click there picks the shape around it, if there is one. */
  move(e, page, i, p) {
    const el = this.hit(i, p, 10, true), any = el || this.hit(i, p), mine = this.sel?.i === i ? this.held() : [], b = mine.length ? around(mine.map((x) => this.box(x, i))) : null;
    const inside = b && p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h, only = () => this.select(any ? { i, ids: [any.id] } : null);
    if (e.shiftKey) { const ids = mine.map((x) => x.id); return this.lasso(e, page, i, p, ids, () => this.select(any ? { i, ids: ids.includes(any.id) ? ids.filter((x) => !this.unit(any, this.els(i)).some((y) => y.id === x)) : [...ids, any.id] } : { i, ids })); }
    if (el && !mine.includes(el)) this.select({ i, ids: [el.id] });
    else if (!el && !inside) return this.lasso(e, page, i, p, [], only);
    this.drag(e, page, i, p, only);
  }
  lasso(e, page, i, p, keep, click) {
    if (!keep.length) this.select(null);
    /* A group is caught when all of it is. */
    const all = this.units(this.els(i).filter((x) => !x.in), this.els(i)).map((U) => [U.map((x) => x.id), around(U.map((x) => this.box(x, i)))]), near = 4 * Math.max(1, this.app.iz || 1);
    this.track(e, (ev) => {
      const q = this.pt(ev, page); if (!this.band && Math.hypot(q[0] - p[0], q[1] - p[1]) < near) return;
      const r = this.band = { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(q[0] - p[0]), h: Math.abs(q[1] - p[1]) };
      this.select({ i, ids: all.filter(([ids, b]) => keep.includes(ids[0]) || (b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h)).flatMap(([ids]) => ids) });
    }, (ev) => { const was = this.band; this.band = null; if (!was && ev.type !== 'pointercancel') click(); else { this.fresh = true; this.drawSel(); } });
  }
  /* While they move, only the pieces you hold are touched. The page is painted again when you let go. */
  drag(e, page, i, p, click) {
    let mine = this.full(this.held(), i), ids = new Set(mine.map((x) => x.id)); const before = JSON.stringify(this.els(i)), b = around(this.held().map((x) => this.box(x, i))), from = mine.map((x) => [x.x, x.y]), near = 4 * Math.max(1, this.app.iz || 1);
    const tol = this.app.snap(), others = tol ? this.els(i).filter((x) => !mine.includes(x) && !x.in && !ids.has(x.from?.id) && !ids.has(x.to?.id)).map((x) => ({ ...this.box(x, i), id: x.id })).filter((o) => o.w > 20 || o.h > 20) : [];
    let moved = false;
    this.track(e, (ev) => {
      const q = this.pt(ev, page); let dx = q[0] - p[0], dy = q[1] - p[1];
      if (!moved && Math.hypot(dx, dy) < near) return;
      if (!moved) {
        moved = true; this.root.dataset.carry = '';
        /* With Option held, a copy comes away and the original stays. */
        if (e.altKey) { const top = this.held().length; mine = this.clone(mine); ids = new Set(mine.map((x) => x.id)); this.els(i).push(...mine); this.paint(i); this.select({ i, ids: mine.slice(0, top).map((x) => x.id) }); }
        this.loose(mine);
      }
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const lim = (v, len, max) => Math.max(4, Math.min(max - 4 - len, v)), to = { ...b, x: lim(b.x + dx, b.w, PW), y: lim(b.y + dy, b.h, PH) };
      const /** @type {any} */ fit = tol && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey ? lineUp(to, others, tol) : { ...to, guides: [] };
      if (fit.x === lim(fit.x, b.w, PW) && fit.y === lim(fit.y, b.h, PH)) Object.assign(to, { x: fit.x, y: fit.y }), this.guides = fit.guides, this.near = fit.near || []; else this.guides = this.near = [];
      mine.forEach((x, k) => { x.x = from[k][0] + to.x - b.x; x.y = from[k][1] + to.y - b.y; this.shift(page, x); });
      this.pull(page, i, ids); this.moving = to; this.drawSel();
    }, () => { this.moving = this.guides = this.near = null; delete this.root.dataset.carry; if (!moved) return click(); this.fresh = true; this.save(i, before); });
  }
  shift(page, el) {
    const n = page.querySelector(`[data-id="${el.id}"]`); if (!n) return;
    if (el.type === 'text') { n.style.left = `calc(var(--u)*${el.x})`; n.style.top = `calc(var(--u)*${el.y})`; } else n.setAttribute('transform', `translate(${el.x} ${el.y})`);
  }
  /* Nothing leaves the page: clamp against the element's own box. */
  place(el, i, x, y) {
    const b = this.box(el, i), ox = b.x - el.x, oy = b.y - el.y;
    el.x = Math.max(4 - ox, Math.min(PW - 4 - b.w - ox, x));
    el.y = Math.max(4 - oy, Math.min(PH - 4 - b.h - oy, y));
  }
  resize(e, page, h) {
    const { i } = this.sel, mine = this.held(), el = mine[0], P0 = el.pts && real(el), before = JSON.stringify(this.els(i)), old = mine.map((x) => JSON.parse(JSON.stringify(x))), boxes = mine.map((x) => this.box(x, i)), b = around(boxes), many = mine.length > 1;
    /* The corner you hold is a little outside what it belongs to, and stays that far away. */
    const g0 = this.pt(e, page), off = /^[nsew]+$/.test(h) ? [h.includes('w') ? g0[0] - b.x : h.includes('e') ? g0[0] - b.x - b.w : 0, h.includes('n') ? g0[1] - b.y : h.includes('s') ? g0[1] - b.y - b.h : 0] : [0, 0];
    const wraps = mine.map((x, k) => x.type === 'text' && !x.w && boxes[k].h > LINE[x.size] * heightOf(x) * 27 * (x.text.split('\n').length + 0.6)), inner = many ? mine.map((x) => this.words(x, i)).filter(Boolean).map((w) => [w, heightOf(w)]) : [];
    this.sizing = true;
    this.track(e, (ev) => {
      const [x, y] = this.pt(ev, page).map((v, k) => Math.max(4, Math.min((k ? PH : PW) - 4, v - off[k])));
      /* A point on a line goes where you take it, and one of the small ones between them makes a new corner. Shift keeps to steps of 15°. */
      if (/^m?\d+$/.test(h)) {
        const add = h[0] === 'm', k = add ? +h.slice(1) + 1 : +h, P = P0.map((q) => [...q]); if (add) P.splice(k, 0, [x, y]);
        const by = P[k ? k - 1 : 1]; let dx = x - by[0], dy = y - by[1]; if (ev.shiftKey) [dx, dy] = step(dx, dy);
        P[k] = [by[0] + dx, by[1] + dy]; if (P.length === 2 && Math.hypot(dx, dy) < 6) return;
        setPts(el, P); const end = k === 0 ? 'from' : k === P.length - 1 ? 'to' : null;
        if (end) { if (ev.metaKey || ev.ctrlKey) { delete el[end]; this.stick = null; } else this.grabAt(el, end, P[k], i); }
        return this.paint(i);
      }
      if (!many && el.type === 'text') { if (h === 'e') el.w = Math.max(60, x - el.x); else this.stretch(el, i, old[0], b, h, x, y, wraps[0]); return this.paint(i); }
      const L = h.includes('w'), U = h.includes('n');
      const fx = L ? b.x + b.w : b.x, fy = U ? b.y + b.h : b.y;
      let w = Math.max(8, L ? fx - x : x - fx), hh = Math.max(8, U ? fy - y : y - fy);
      if (many || el.type === 'image' || ev.shiftKey) { const k = Math.min(Math.max(w / Math.max(1, b.w), hh / Math.max(1, b.h)), (L ? fx - 4 : PW - 4 - fx) / Math.max(1, b.w), (U ? fy - 4 : PH - 4 - fy) / Math.max(1, b.h)); w = b.w * k; hh = b.h * k; }
      const nx = L ? fx - w : fx, ny = U ? fy - hh : fy, sx = b.w > 1 ? w / b.w : 1, sy = b.h > 1 ? hh / b.h : 1;
      mine.forEach((m, k) => {
        const o = old[k], c = boxes[k];
        /* In a group, lettering grows by as much as everything else does. */
        if (m.type === 'text') { const g = setHeight(m, Math.max(LEAST, heightOf(o) * sx)) / heightOf(o); if (o.w || wraps[k]) m.w = (o.w || c.w + 1) * g; m.x = nx + (o.x - b.x) * sx; m.y = ny + (o.y - b.y) * sy; return; }
        if (m.pts) m.pts = o.pts.map(([a, d]) => [a * sx, d * sy]);
        else Object.assign(m, { w: o.w * sx, h: o.h * sy });
        m.x = nx + (o.x - b.x) * sx; m.y = ny + (o.y - b.y) * sy;
      });
      inner.forEach(([w, k]) => setHeight(w, Math.max(LEAST, k * sx)));
      this.paint(i);
    }, () => { this.sizing = false; this.stick = null; if (el.pts && !many) this.tidy(el); this.save(i, before); });
  }

  /* Pull a corner of some lettering and it grows under your hand, to any height, catching lightly on the four set ones. The opposite corner stays put, and lines break where they did. */
  stretch(el, i, o, b, h, x, y, wraps) {
    const L = h.includes('w'), U = h.includes('n'), was = heightOf(o), fx = L ? b.x + b.w : b.x, fy = U ? b.y + b.h : b.y;
    const most = Math.max(1, Math.min((L ? fx - 4 : PW - 26 - fx) / b.w, (U ? fy - 4 : PH - 4 - fy) / b.h)), f = Math.min(most, Math.max(LEAST / was, (L ? fx - x : x - fx) / b.w, (U ? fy - y : y - fy) / b.h));
    Object.assign(el, { x: o.x, y: o.y }); const g = setHeight(el, was * f) / was; if (o.w || wraps) el.w = (o.w || b.w + 1) * g; if (L) el.x = Math.max(4, fx - b.w * g); this.paint(i);
    const n = this.box(el, i); this.place(el, i, fx - (L ? n.w : 0) - (n.x - el.x), fy - (U ? n.h : 0) - (n.y - el.y));
  }
  /* The height of what you are writing, of what you hold, or of what you write next. */
  letter(to) {
    const t = this.typing, L = this.text();
    if (t) { const el = this.find(t); t.node.classList.replace(el.size, to); t.node.style.fontSize = t.node.style.lineHeight = ''; delete el.k; el.size = to; if (el.in) this.fitWords(el, t.i); else this.lettering = to; this.drawSel(); }
    else if (L.length) this.change(this.sel.i, () => L.forEach((x) => { const was = heightOf(x), now = setHeight(x, SIZES[to] || to); if (x.w && !x.in) x.w = (x.w * now) / was; }));
    else if (this.tool === 'text') { this.lettering = to; this.drawSel(); } else return false;
    return true;
  }
  height() { return this.typing ? this.find(this.typing)?.size : this.text()[0]?.size || this.lettering; }
  /* The set height that is lit in the bar: none, when it was stretched to one of its own. */
  lit() { const x = this.typing ? this.find(this.typing) : this.text()[0]; return x?.k ? '' : this.height(); }
  /* Where lines start only shows once there are two of them, or a box around them. */
  lined() { const L = this.typing ? [] : this.text(); return L.filter((x) => x.in || x.text.includes('\n') || this.tall(x, this.sel.i) > heightOf(x) * 27 * 2.2); }
  align() {
    const L = this.lined(); if (!L.length) return false;
    const A = ['left', 'center', 'right'], now = L[0].align || (L[0].in ? 'center' : 'left'), to = A[(A.indexOf(now) + 1) % 3];
    this.change(this.sel.i, () => L.forEach((x) => { if (to === (x.in ? 'center' : 'left')) delete x.align; else x.align = to; })); return true;
  }

  /* A corner pulled back into line is not a corner any more. */
  tidy(el) { for (let k = el.pts.length - 2; k > 0; k--) if (near(el.pts[k], el.pts[k - 1], el.pts[k + 1]) < 5) el.pts.splice(k, 1); }

  /* Words bring their shape, and a piece brings its group, unless you have gone into that group. */
  select(s) {
    if (!s) this.deep = null; else { const L = this.els(s.i), by = new Map(L.map((x) => [x.id, x])), E = s.ids.map((id) => by.get(id)).filter(Boolean).map((x) => by.get(x.in) || x); if (!E.length || !E.every((x) => x.g?.includes(this.deep))) this.deep = null; s.ids = [...new Set(E.flatMap((x) => this.unit(x, L).map((y) => y.id)))]; }
    const was = this.sel?.ids.join(); this.sel = s?.ids.length ? s : null; if (this.sel && this.sel.ids.join() !== was) this.fresh = true; this.drawSel();
  }
  drawSel() {
    const L = this.book ? this.held() : [], i = this.sel?.i, page = L.length && this.livePage(i);
    if (!L.length) this.sel = null;
    const b = page ? this.moving || around(L.map((x) => this.box(x, i))) : null, fresh = this.fresh && !this.band; if (fresh) this.fresh = false;
    this.app.hold({ box: b, els: L, band: this.band, busy: !!(this.moving || this.band), sizing: !!this.sizing, guides: this.guides, fresh, stick: this.stick, trail: !!this.trail, inside: this.reading ? this.reading.el() || null : page && this.deep ? around(this.els(i).filter((x) => x.g?.includes(this.deep)).map((x) => this.box(x, i))) : null });
  }
  act(s) {
    if (s === 'copy') { this.take(this.reading?.copy); return; } if (s === 'every') { this.reading?.all(); return; }
    if (s === 'line') this.lineKind();
    if (NIBS[s]) this.weigh(s);
    if (s === 'align') this.align();
    if (s === 'shade') this.shade();
    if (s === 'straight') this.straight();
    if (s === 'group') this.group();
    if (s === 'ungroup') this.ungroup();
    if (s === 'dup') this.duplicate();
    if (s === 'words') this.write();
    if (s === 'del') this.remove();
  }
  /* What you hold changes kind. With only a tool in hand, the next thing you draw does. */
  lineKind() {
    const L = this.held().filter((x) => x.type !== 'text' && x.type !== 'image'), next = (k) => KINDS[(KINDS.indexOf(k || undefined) + 1) % KINDS.length];
    if (!L.length) { if (this.held().length || !ONCE.includes(this.tool)) return false; this.kind = next(this.kind); this.drawSel(); return true; }
    const to = next(L[0].line); this.change(this.sel.i, () => L.forEach((x) => { if (to) x.line = to; else delete x.line; })); return true;
  }
  /* How thick, for what you hold and for what you draw next. A shape is in your hand the moment you finish it, so changing it is choosing for the next one too. */
  weigh(to) {
    const L = this.held().filter(inked); if (!L.length && (this.held().length || !INKS.includes(this.tool))) return false;
    this.nib = to; if (L.some((x) => nibOf(x) !== to)) this.change(this.sel.i, () => L.forEach((x) => setNib(x, to))); this.drawSel(); return true;
  }
  /* The one thickness in hand, or nothing when they differ. */
  weight() { const L = this.held().filter(inked), k = L.length ? nibOf(L[0]) : this.nib; return L.every((x) => nibOf(x) === k) ? k : undefined; }
  heavier(d) { const A = Object.keys(NIBS), n = A.indexOf(this.weight()); return this.weigh(A[n < 0 ? 1 : (n + d + 4) % 4]); }
  /* The same shading a scribble gives, for when you would rather press a key: one way, then crossed, then none. */
  shade() {
    const L = this.held().filter((x) => HOLDS.includes(x.type)); if (!L.length) return false;
    const n = L[0].hatch?.length || 0, to = n === 0 ? [45] : n === 1 ? [45, 135] : null;
    this.change(this.sel.i, () => L.forEach((x) => { if (to) x.hatch = to; else { delete x.hatch; delete x.gap; } })); return true;
  }
  /* A group stays as it is and moves as one thing. */
  rows() { return this.units().filter((U) => U.length > 1 || (!U[0].from && !U[0].to)); }
  straight() {
    const U = this.rows(), i = this.sel?.i; if (U.length < 2) return false;
    const B = U.map((u) => around(u.map((x) => this.box(x, i)))), T = straighten(B);
    this.change(i, () => { this.loose(U.flat()); U.forEach((u, k) => u.forEach((x) => { x.x += T[k].x - B[k].x; x.y += T[k].y - B[k].y; })); }); return true;
  }
  /* The next box, already joined up. Past whatever is in the way, and with more paper if it needs it. */
  grow(s, i, [dx, dy]) {
    const g = CM * 2.5, L = this.els(i), others = L.filter((x) => !x.in && (HOLDS.includes(x.type) || x.type === 'text' || x.type === 'image')).map((x) => this.box(x, i)), to = { x: s.x + dx * (s.w + g), y: s.y + dy * (s.h + g), w: s.w, h: s.h };
    const free = (b) => !others.some((o) => b.x < o.x + o.w + 10 && o.x < b.x + b.w + 10 && b.y < o.y + o.h + 10 && o.y < b.y + b.h + 10), step = dx ? s.h + CM : s.w + CM;
    let at = null; for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, 6, 7, 8]) { const b = { ...to, x: to.x + (dx ? 0 : k * step), y: to.y + (dx ? k * step : 0) }; if (b.x < 4 || b.y < 4 || !free(b)) continue; if (b.x + b.w > PW - 4 || b.y + b.h > PH - 4) { this.app.room(b.x + b.w, b.y + b.h); } at = b; break; }
    if (!at) return null;
    const before = JSON.stringify(L), n = { id: uid(), type: s.type, seed: Math.floor(Math.random() * 1e6) + 1, ...at }, a = { id: uid(), type: 'arrow', seed: n.seed + 1, x: s.x + s.w / 2, y: s.y + s.h / 2, pts: [[0, 0], [at.x - s.x, at.y - s.y]], from: { id: s.id, u: 0.5, v: 0.5 }, to: { id: n.id, u: 0.5, v: 0.5 } };
    if (s.line) n.line = s.line; if (s.nib) n.nib = a.nib = s.nib;
    L.push(n, a); this.save(i, before); this.setTool('select'); this.select({ i, ids: [n.id] }); this.app.see(at); return n;
  }
  write() { const s = this.sel, L = this.held(), el = L[0]; if (L.length !== 1) return false; if (el.type === 'text') this.type(s.i, el.id); else if (HOLDS.includes(el.type)) this.writeIn(s.i, el); else if (wordsIn(el)) this.read(s.i, el); else return false; return true; }
  /* The lettering in what you hold, if it is all lettering or shapes with words in. */
  text() { const L = this.held().map((x) => (x.type === 'text' ? x : this.words(x))); return L.length && L.every(Boolean) ? L : []; }
  remove() { const s = this.sel; if (!s) return; this.sel = null; this.change(s.i, () => { this.book.pages[s.i] = this.els(s.i).filter((x) => !s.ids.includes(x.id) && !s.ids.includes(x.in)); }); }
  duplicate() {
    const L = this.held(), i = this.sel?.i;
    if (!L.length) return;
    const b = around(L.map((x) => this.box(x, i))), d = (v, len, max) => (v + len + 28 < max ? 24 : v > 28 ? -24 : 0), dx = d(b.x, b.w, PW), dy = d(b.y, b.h, PH);
    this.put(this.clone(this.full(L, i)), i, dx, dy);
  }
  put(C, i, dx, dy) { C.forEach((x) => { x.x += dx; x.y += dy; }); this.change(i, (els) => { els.push(...C); }); this.select({ i, ids: C.map((x) => x.id) }); }

  /* ---- Copy, cut and paste: your own drawing, a picture, or plain words from anywhere ---- */
  clip(e, k) {
    const words = this.taken || this.reading?.copy; if (k !== 'paste' && (words || this.reading) && !e.target.matches?.('input, textarea')) { e.preventDefault(); if (words && k === 'copy') { this.mine = false; e.clipboardData.setData('text/plain', words); this.app.say(this.told || `${many(words)} copied`); } return; }
    if (!this.book || this.typing || this.app.canWrite() === false || e.target.matches?.('input, textarea')) { if (k !== 'paste') this.mine = false; return; }
    const d = e.clipboardData;
    if (k !== 'paste') {
      const L = this.held(); if (!L.length) return;
      e.preventDefault(); const i = this.sel.i, all = this.full(L, i);
      this.kept = JSON.stringify(all); this.said = all.filter((x) => x.type === 'text').map((x) => x.text).join('\n') || 'Drawing'; this.mine = true; d.setData(KIND, this.kept); d.setData('text/plain', this.said);
      if (k === 'cut') this.remove(); return;
    }
    e.preventDefault(); this.stopTyping();
    if (d.files.length) { this.setTool('select'); return this.dropFiles(d.files, this.last?.target?.closest?.('.page[data-live]') ? this.last : undefined); }
    const page = this.last?.target?.closest?.('.page[data-live]') || this.root.querySelector('.page[data-live]'); if (!page) return;
    const i = +page.dataset.i, at = page === this.last?.target?.closest?.('.page[data-live]') ? this.pt(this.last, page) : [PW / 2, PH / 2], raw = d.getData(KIND), txt = d.getData('text/plain').trim();
    this.lay(i, at, raw, txt);
  }
  lay(i, at, raw, txt) {
    if (raw) {
      this.select(null); const C = this.clone(JSON.parse(raw)), main = C.filter((x) => !x.in), b = around(main.map((x) => (x.pts ? this.box(x, i) : { x: x.x, y: x.y, w: x.w || 120, h: x.h || 40 })));
      this.setTool('select'); const lim = (v, len, max) => Math.max(4, Math.min(max - 4 - len, v)); return this.put(C, i, lim(at[0] - b.w / 2, b.w, PW) - b.x, lim(at[1] - b.h / 2, b.h, PH) - b.y);
    }
    if (!txt) return;
    const el = { id: uid(), type: 'text', size: 'note', text: boxes(txt), x: at[0], y: at[1] }; this.setTool('select');
    this.change(i, (els) => { els.push(el); }); this.change(i, () => this.place(el, i, el.x, el.y)); this.select({ i, ids: [el.id] });
  }
  /* From the menu, where you pointed. What you copied here is still to hand; anything else has to be asked for. */
  async pasteAt(e) {
    const page = this.root.querySelector('.page[data-live]'), book = this.book; if (!page) return; const i = +page.dataset.i, at = this.pt(e, page);
    if (this.kept && this.mine) return this.lay(i, at, this.kept);
    try {
      for (const it of await navigator.clipboard.read()) {
        if (this.book !== book) return; const pic = it.types.find((t) => t.startsWith('image/')); if (pic) { const f = new File([await it.getType(pic)], 'picture', { type: pic }); this.setTool('select'); return this.dropFiles([f], { clientX: e.clientX, clientY: e.clientY, target: page }); }
        const txt = it.types.includes('text/plain') ? await (await it.getType('text/plain')).text() : ''; if (this.book !== book) return; if (txt.trim()) return this.lay(i, at, this.kept && txt === this.said ? this.kept : '', txt.trim());
      }
      this.app.say('There is nothing to paste');
    } catch { this.app.say(`Press ${combo('⌘V')} to paste`); }
  }
  /* On top of everything else, or under it. Words stay with their shape. */
  order(front) {
    const s = this.sel, L = this.held(); if (!L.length) return false; const ids = new Set(this.full(L, s.i).map((x) => x.id)), E = this.els(s.i), a = E.filter((x) => ids.has(x.id)), b = E.filter((x) => !ids.has(x.id)), to = front ? [...b, ...a] : [...a, ...b];
    if (to.some((x, k) => x !== E[k])) this.change(s.i, () => { this.book.pages[s.i] = to; }); this.drawSel(); return true;
  }
  /* The other button. On something, it is about that; on bare paper, about the sheet. */
  menu(e) {
    if (this.reading) {
      const page = this.root.querySelector('.page[data-live]'), R = this.reading, p = page && this.pt(e, page);
      if (p && R.inside(p)) { if (!R.copy && R.on(p)) R.put(p, 'word'); return popup(this.app, { of: 'words', label: 'Words', cls: 'wide', x: e.clientX, y: e.clientY, items: [{ name: 'Copy', key: '⌘C', off: !R.copy, run: () => this.act('copy') }, { name: 'Pick all the words', key: '⌘A', run: () => R.all() }, '-', { name: 'Done', key: 'Esc', run: () => this.unread(true) }] }); }
    }
    this.stopTyping(); if (this.trail) this.endTrail(); const page = this.root.querySelector('.page[data-live]'); if (!page) return;
    const i = +page.dataset.i, p = this.pt(e, page), at = { clientX: e.clientX, clientY: e.clientY }, H = this.held(), b = H.length > 1 && around(H.map((x) => this.box(x, i))), inside = b && p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h, el = this.hit(i, p), A = this.app;
    if (el || inside) { if (this.tool !== 'select') this.setTool('select'); if (!inside && !this.sel?.ids.includes(el.id)) this.select({ i, ids: [el.id] }); } else this.select(null);
    const L = this.held(), U = this.units(), one = L.length === 1 && (L[0].type === 'text' || HOLDS.includes(L[0].type)), has = one && (L[0].type === 'text' || this.words(L[0], i));
    popup(A, { of: 'sheet', label: L.length ? 'What you picked' : 'This sheet', cls: 'wide', x: e.clientX, y: e.clientY, items: L.length ? [
      { name: 'Copy', key: '⌘C', run: () => document.execCommand('copy') }, { name: 'Duplicate', key: '⌘D', run: () => this.duplicate() }, '-',
      { name: 'Bring to front', key: '⌘]', run: () => this.order(true) }, { name: 'Send to back', key: '⌘[', run: () => this.order(false) },
      ...(one ? [{ name: has ? 'Change the words' : 'Add words', key: '↩', run: () => this.write() }] : U.length > 1 ? [{ name: 'Keep together', key: '⌘G', run: () => this.group() }] : L.length > 1 ? [{ name: 'Take apart', key: '⇧⌘G', run: () => this.ungroup() }] : []), '-',
      ...(L.length === 1 && L[0].type === 'image' && (wordsIn(L[0]) || coming(L[0])) ? /** @type {any[]} */ (wordsIn(L[0]) ? [{ name: 'Pick out words', key: '↩', run: () => this.read(i, L[0], at) }, { name: 'Copy all its words', run: () => this.take(allOf(L[0])) }] : [{ name: 'Its words are still being read', off: true }]).concat('-') : []),
      ...(L.every((x) => x.type === 'image') ? [{ name: L[0].ink ? 'Show it as it looks' : 'Print it like a blueprint', run: () => this.printed(L, !L[0].ink) }, { name: 'Turn it a quarter', run: () => this.turn(L) }, '-'] : []),
      { name: 'Delete', key: '⌫', cls: 'bad', run: () => this.remove() },
    ] : [
      { name: 'Paste here', key: '⌘V', run: () => this.pasteAt(at) }, { name: 'Select all', key: '⌘A', off: !this.els(i).length, run: () => this.all() }, '-',
      { name: 'Paper and colour…', key: 'B', run: () => A.papers(true) }, { name: 'Send a copy…', key: '⇧⌘E', run: () => A.send(true) }, '-',
      { name: 'See the whole sheet', key: 'F', run: () => A.fit() },
    ] });
  }
  /* What is done to a picture itself. It has to be looked at first, so by then you may be somewhere else, or it may be gone. */
  async pictures(L, look, then) {
    const { book, sel: { i } } = this, got = await Promise.all(L.map(async (x) => { try { const im = new Image(); im.src = x.src; await im.decode(); return await look(im, x); } catch (e) { console.warn(e); return null; } })); if (this.book !== book || this.typing) return null;
    const E = this.els(i), now = L.map((x, n) => [E.find((y) => y.id === x.id && y.src === x.src), got[n]]).filter((p) => p[0] && p[1]); if (now.length) { this.change(i, () => now.forEach(([x, r]) => then(x, r, i))); this.drawSel(); } return now.length;
  }
  printed(L, ink) { this.change(this.sel.i, () => L.forEach((x) => { if (ink) x.ink = true; else delete x.ink; })); }
  /* Clockwise, about its middle. */
  turn(L) {
    return this.pictures(L, async (im, x) => ({ src: await asUrl(turned(im)), said: saidTurned(x.said, im.naturalWidth, im.naturalHeight, 90), was: saidOn(x) }), (x, r, i) => {
      /* What was read off it goes round with it, so it need not be read again. */
      if (r.was?.w) learned(r.src, { said: saidTurned(r.was.said, r.was.w, r.was.h, 90), w: r.was.h, h: r.was.w });
      const { w, h: tall } = x, k = Math.min(1, (PW - 8) / tall, (PH - 8) / w), cx = x.x + w / 2, cy = x.y + tall / 2; Object.assign(x, { src: r.src, w: tall * k, h: w * k }); if (r.said) x.said = r.said; this.place(x, i, cx - x.w / 2, cy - x.h / 2);
    });
  }
  nudge(dx, dy) {
    const { i } = this.sel, L = this.held(), b = around(L.map((x) => this.box(x, i))), lim = (v, len, max) => Math.max(4, Math.min(max - 4 - len, v)), x = lim(b.x + dx, b.w, PW) - b.x, y = lim(b.y + dy, b.h, PH) - b.y;
    this.change(i, () => { this.loose(L); this.full(L, i).forEach((m) => { m.x += x; m.y += y; }); });
  }
  /* Everything on the page. */
  all() { const n = this.root.querySelector('.page[data-live]'); if (!n) return; const i = this.sel?.i ?? +n.dataset.i; this.setTool('select'); this.select({ i, ids: this.els(i).filter((x) => !x.in).map((x) => x.id) }); }

  newText(i, p) {
    const before = JSON.stringify(this.els(i));
    /* The middle of the line goes where you clicked, whatever its size, so the words start where the cursor said they would. */
    const tall = LINE[this.lettering] * SIZES[this.lettering] * 27, el = { id: uid(), type: 'text', size: this.lettering, text: '', x: Math.max(8, Math.min(PW - 150, p[0])), y: Math.max(4, Math.min(PH - tall - 4, p[1] - tall / 2)) };
    this.els(i).push(el);
    this.paint(i);
    this.type(i, el.id, null, before);
  }
  type(i, id, e, before = JSON.stringify(this.els(i))) {
    const deep = this.deep; this.select(null); this.made = null;
    const node = this.livePage(i).querySelector(`.t[data-id="${id}"]`), el = this.find({ i, id });
    node.contentEditable = 'plaintext-only';
    node.setAttribute('role', 'textbox');
    node.setAttribute('aria-label', 'Note');
    node.spellcheck = false;
    this.typing = { i, id, node, before, deep, list: boxed(el.text) };
    this.drawSel();
    node.focus({ preventScroll: true });
    const r = e && document.caretRangeFromPoint?.(e.clientX, e.clientY);
    const s = getSelection();
    if (r && node.contains(r.startContainer)) { s.removeAllRanges(); s.addRange(r); } else { s.selectAllChildren(node); s.collapseToEnd(); }
    /* The space you type after a box is there already. */
    node.onbeforeinput = (ev) => { if (ev.data === ' ' && this.made && spot(node)?.at === this.made.at) { ev.preventDefault(); this.made = null; } };
    node.onpaste = (ev) => { const raw = ev.clipboardData.getData('text/plain'), s = spot(node), t = s && /^[ \t]*$/.test(s.before.slice(s.a)) ? boxes(raw) : raw.replace(/\n[^]*/, boxes); if (t !== raw) { ev.preventDefault(); put(t); } };
    node.oninput = (ev) => {
      this.made = null; const m = ev.data === ']' && !ev.isComposing && spot(node)?.before.match(TYPED);
      if (m) { const at = spot(node).at; swap(node, at - m[1].length, at, `${m[2]?.trim() ? '☑' : OPEN} `); this.made = { at: at - m[1].length + 2, was: m[1] }; return; }
      el.text = node.innerText.replace(/\n$/, '');
      this.busy(true); if (boxed(el.text) !== this.typing?.list && this.typing) { this.typing.list = !this.typing.list; this.drawSel(); }
      if (el.in) return this.fitWords(el, i);
      const b = this.box(el, i);
      if (b.y + b.h > PH - 4) { el.y = Math.max(4, PH - 4 - b.h); node.style.top = `calc(var(--u)*${el.y})`; }
    };
    node.onblur = () => this.stopTyping();
    this.root.toggleAttribute('data-typing', true);
  }
  stopTyping(selectIt) {
    this.endTrail(); this.unread();
    const t = this.typing;
    if (!t) return;
    this.typing = null;
    this.root.removeAttribute('data-typing');
    t.node.onblur = null;
    const el = this.find(t); if (el) el.text = trim(el.text);
    if (el && !el.text.trim()) this.book.pages[t.i] = this.els(t.i).filter((x) => x !== el);
    this.save(t.i, t.before);
    if (selectIt && this.find(t)) { this.setTool('select'); this.deep = t.deep; this.select({ i: t.i, ids: [t.id] }); }
  }
  /* ---- Picking words out of a page ---- */
  /* Where you double-clicked, if there is a word there. From the keyboard, all of them. */
  read(i, el, e) {
    this.setTool('select'); this.select(null); const page = this.livePage(i), R = this.reading = new Words(this, i, el, !e), p = e && this.pt(e, page);
    if (p) { if (R.on(p)) { R.put(p, 'word'); R.press = { t: e.timeStamp || performance.now(), x: e.clientX, y: e.clientY, n: 2 }; } else R.draw(); }
  }
  unread(hold) { const R = this.reading; if (!R) return; this.reading = null; R.end(); if (hold && R.el()) this.select({ i: R.i, ids: [R.id] }); else this.drawSel(); }
  /* Only the page can put things on the clipboard, and only while it is asked to. */
  take(text, told) { if (!text) return; this.taken = text; this.told = told; try { document.execCommand('copy'); } finally { this.taken = this.told = null; } }
  dbl(e) {
    if (this.reading) return; if (performance.now() - (this.ended || 0) < 400 || this.tool !== 'select' || !this.book || this.app.canWrite() === false) return;
    const page = e.target.closest('.page[data-live]');
    if (!page) return;
    const i = +page.dataset.i, p = this.pt(e, page), el = this.hit(i, p), w = el && this.words(el, i); if (this.boxAt(i, e.clientX, e.clientY)) return;
    if (el?.type === 'text') this.type(i, el.id, e); else if (w) this.type(i, w.id, e); else if (el && this.unit(el, this.els(i)).length > 1) { this.deep = el.g[this.level(el) - 1]; this.select({ i, ids: [el.id] }); } else if (el && HOLDS.includes(el.type)) this.writeIn(i, el); else if (el?.type === 'image') { if (wordsIn(el)) this.read(i, el, e); else if (coming(el)) this.app.say('Your Mac is still reading this one'); } else if (!el) this.newText(i, p);
  }

  pick() {
    const f = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*,.pdf,application/pdf' });
    f.onchange = () => this.dropFiles(f.files);
    f.click();
  }
  dropFiles(files, e) {
    const file = files?.[0];
    if (!file || !this.book) return;
    if (isPdf(file)) return fromPdf(this.app, files, e);
    if (!/^image\/(png|jpe?g|gif|webp|svg\+xml|avif)$/.test(file.type)) return toast(this.root, `Whitepen can’t open “${file.name}”. Try a PDF, or a PNG, JPEG, GIF, WebP or SVG.`);
    const over = e?.target.closest?.('.page[data-live]') || this.root.querySelector('.page[data-live]');
    if (!over) return;
    const i = +over.dataset.i, at = e ? this.pt(e, over) : [PW / 2, PH / 2], rd = new FileReader();
    rd.onload = () => {
      const im = new Image();
      im.onload = () => {
        const w = Math.min(380, im.width), h = (w * im.height) / im.width, k = Math.min(1, 520 / h);
        const el = { id: uid(), type: 'image', src: rd.result, w: w * k, h: h * k, seed: 7, x: 0, y: 0 };
        this.change(i, (els) => { els.push(el); this.place(el, i, at[0] - el.w / 2, at[1] - el.h / 2); });
        this.setTool('select'); this.select({ i, ids: [el.id] });
      };
      im.onerror = () => toast(this.root, `“${file.name}” looks damaged, so it wasn’t added.`);
      im.src = String(rd.result);
    };
    rd.readAsDataURL(file);
  }

  /* A page of a PDF. Where you let go of it, or to the left with room beside it. */
  addPage(el, e) {
    const over = e?.target?.closest?.('.page[data-live]') || this.root.querySelector('.page[data-live]'); if (!over) return; const i = +over.dataset.i, at = e && this.pt(e, over);
    this.change(i, (els) => { els.push(el); if (at) this.place(el, i, at[0] - el.w / 2, at[1] - el.h / 2); }); this.setTool('select'); this.select({ i, ids: [el.id] }); this.app.title();
  }

  undo(dir) { this.stopTyping(); const i = undo(this.book, dir); if (i !== null) this.paint(i, false); this.marks(); }

  /* Returns true when the key was used. */
  key(e) {
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    /* Up or down a height, the same keys as Excalidraw, whether you are writing or holding. */
    if (mod && e.shiftKey && /^[.,<>]$/.test(e.key)) {
      const d = /[.>]/.test(e.key) ? 1 : -1, next = (A, now) => A[Math.max(0, Math.min(3, now ? A.indexOf(now) + d : 1))];
      /* What you hold goes on to the next set height, and past the last of them by as much again. */
      const L = this.typing ? [] : this.text(), from = (x) => { const k = heightOf(x), A = Object.values(SIZES).filter((v) => (v - k) * d > 0.001); return A.length ? (d > 0 ? Math.min(...A) : Math.max(...A)) : d > 0 ? Math.min(MOST, k * 1.41) : Math.max(LEAST, k * 0.71); };
      if (L.length) { this.letter(from(L[0])); return true; }
      if (this.height() && this.letter(next(Object.keys(SIZES), this.height()))) return true;
      if (!this.typing && this.weigh(next(Object.keys(NIBS), this.weight()))) return true;
    }
    if (this.typing) {
      if (e.key === 'Escape') { this.stopTyping(true); return true; }
      if (mod && k === 'g') return true;
      if (!e.altKey && !e.shiftKey && ((e.key === 'Enter' && this.listKey(mod ? 'tick' : 'enter')) || (!mod && e.key === 'Backspace' && this.listKey('back')))) return true;
      /* Tab in a box: this one is done, on to the next. */
      if (e.key === 'Tab' && !mod && !e.altKey) { const { i } = this.typing, s = this.els(i).find((x) => x.id === this.find(this.typing)?.in); if (!s || !this.find(this.typing).text.trim()) return !!s; this.stopTyping(); const n = this.grow(s, i, e.shiftKey ? [0, 1] : [1, 0]); if (n) this.writeIn(i, n); return true; }
      return false;
    }
    if (e.target.matches?.('input, textarea')) return false;
    if (this.reading) {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && e.shiftKey && !mod) { this.reading.step(d, e.altKey); return true; }
      if (mod && k === 'a') { this.reading.all(); return true; } if (e.key === 'Escape') { this.unread(true); return true; } if (e.key === 'Enter') return true;
    }
    if (this.trail && (e.key === 'Escape' || e.key === 'Enter')) { this.endTrail(); return true; }
    if (mod && (k === 'z' || k === 'y')) { this.undo(k === 'y' || e.shiftKey ? 1 : -1); return true; }
    if (mod && k === 'd') { this.duplicate(); return true; }
    if (mod && !e.shiftKey && !e.altKey && /^[[\]]$/.test(k) && this.app.canWrite() !== false && this.order(k === ']')) return true;
    if (mod && k === 'g' && this.app.canWrite() !== false) { if (e.shiftKey) this.ungroup(); else this.group(); return true; }
    if (mod && e.key === 'Enter' && this.text().length) { const L = this.text(); this.change(this.sel.i, () => L.forEach((x) => { x.text = tickAll(x.text); })); return true; }
    if (mod && k === 'a' && this.app.canWrite() !== false) { this.all(); return true; }
    if (mod && !e.altKey && !e.shiftKey && this.held().length === 1 && HOLDS.includes(this.held()[0].type)) { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { this.grow(this.held()[0], this.sel.i, d); return true; } }
    if (mod || e.altKey) return false;
    if (k === 'k' && !e.shiftKey && this.lineKind()) return true;
    if (k === 'w' && this.heavier(e.shiftKey ? -1 : 1)) return true;
    if (this.sel) {
      if (!e.shiftKey && k === 'h' && this.shade()) return true;
      if (!e.shiftKey && k === 's' && this.straight()) return true;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { const s = e.shiftKey ? 20 : 4; this.nudge(d[0] * s, d[1] * s); return true; }
      if (e.key === 'Delete' || e.key === 'Backspace') { this.remove(); return true; }
      /* Out of the group first, then let go of it. */
      if (e.key === 'Escape') { const d = this.deep, { i } = this.sel; this.select(null); if (d) this.select({ i, ids: this.els(i).filter((x) => x.g?.includes(d)).map((x) => x.id) }); return true; }
      if (e.key === 'Enter' && e.target === document.body && this.write()) return true;
    }
    if (e.shiftKey) return false;
    const t = TOOLS.find((x) => x[2].toLowerCase() === k);
    if (t) { this.choose(t[0]); return true; }
    if (k === 'q' && (ONCE.includes(this.tool) || this.tool === 'eraser')) { this.setTool(this.tool, !this.keep); return true; }
    return false;
  }
}
