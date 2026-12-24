/* The first time you open Whitepen. It writes its name in the dark, and the line under it runs round the edge of the window and becomes a sheet of paper.
   Then your name, your paper, a box, a folder and a thank you, and you are on the first page of a real folder. Everything is worked out from one clock, so it can stop anywhere and be finished anywhere.
   Nothing is saved until the end. Quit half way, and it starts again next time. */
import './hello.css';
import { h, ime } from './ui.js';
import { reduced, COLORS } from './store.js';
import { smooth } from './page.js';
import { W, H, NIB, WORD, UNDER, unit, mix, f1, bez, OUT, INOUT, EASE, MOVE, CSS_MOVE, make, scribe, letterIn, wide } from './hand.js';
import { snd } from './sound.js';
import { steps, stepsHtml, folderHtml, kept } from './steps.js';

const PEN = 6, UY = UNDER.at(-1)[1], WAIT = 350, WRITE = 1850, RACE = 1050;
const PAPERS = [['blue', 'The first one. No judgement.'], ['black', 'Do you own a cape?'], ['green', 'Like a chalkboard, without the homework.'], ['pink', 'Finally, someone with taste.'], ['purple', 'Yes, your majesty.'], ['red', 'Is everything okay?'], ['rust', 'Orange, but with a mortgage.'], ['teal', 'Is it blue? Is it green? Nobody knows.']];
const says = (i) => `${COLORS[PAPERS[i][0]]}. ${PAPERS[i][1]}`, ink = (i) => `var(--c-${PAPERS[i][0]})`;
const STEPS = ['play', 'name', 'paper', 'box', 'folder', 'thanks'];
const DOT = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="4.4" fill="#fff" stroke="#000" stroke-opacity=".28"/></svg>')}") 8 8`;

export class Hello {
  constructor(app) {
    this.app = app; this.step = 'play'; this.t = 0; this.raf = 0; this.strokes = []; this.timers = []; this.shut = new AbortController();
    this.me = { typed: '', marks: [], colour: 0, shapes: [], cover: 'denim' };
    const root = this.root = h(`<section class="hi" data-step="play" aria-label="Welcome to Whitepen" style="--now:${ink(0)}">
      <div class="hi-paper"><div class="hi-coats" style="background:${ink(0)}"></div><div class="hi-shade"></div><div class="hi-cross"></div><div class="hi-pale"></div></div><div class="hi-drag"></div>
      <div class="hi-in"><form class="hi-ask" data-ask="name" inert><h1><label for="hi-who">Write your name</label></h1><p class="hi-hint">Draw it or type it. Nobody is marking this.</p><div class="hi-rule"></div><input class="hi-typed" id="hi-who" maxlength="60" autocomplete="off" spellcheck="false" enterkeyhint="next"><div class="hi-acts"><button type="button" class="hi-also" data-ui>Skip</button><button class="hi-go" data-ui aria-disabled="true">Next</button></div></form>
        <form class="hi-ask" data-ask="paper" inert><h1 id="hi-pick">Pick your paper</h1><p class="hi-hint">The biggest decision you’ll make today.</p><fieldset class="hi-colours" aria-labelledby="hi-pick">${PAPERS.map(([k], i) => `<label data-ui style="--c:${ink(i)}"><input type="radio" name="hi-paper" value="${i}" aria-label="${COLORS[k]}"${i ? '' : ' checked'}><i></i></label>`).join('')}</fieldset><p class="hi-colour" aria-hidden="true">${says(0)}</p><div class="hi-acts"><button class="hi-go" data-ui>Next</button></div></form>${stepsHtml}${folderHtml}
        <svg class="hi-ink" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg></div><button type="button" class="hi-skip">Skip<kbd aria-hidden="true">Esc</kbd></button></section>`);
    this.$ = (s) => root.querySelector(s); this.ink = this.$('.hi-ink'); this.in = this.$('.hi-in'); this.paper = this.$('.hi-paper'); this.input = this.$('.hi-typed'); this.home = this.$('.hi-home'); this.pale = this.$('.hi-pale');
    this.word = make('g', { 'stroke-width': NIB }); this.word.append(...WORD.map(() => make('path'))); this.aside = scribe(this.word, '(bit dramatic, I know)', 700, 486, 27, true); this.line = make('path'); this.dot = make('circle', { r: NIB / 2, fill: '#fff', stroke: 'none' }); this.halo = make('circle', { r: 22, fill: '#fff', stroke: 'none' });
    this.name = make('g', { class: 'hi-name', 'stroke-width': PEN }); this.mine = make('g', { 'stroke-width': 5 });
    for (const n of [this.word, this.line, this.dot, this.halo, this.paper]) n.style.opacity = 0; this.ink.append(this.halo, this.word, this.line, this.dot, this.mine, this.name);
    root.style.setProperty('--dot', DOT); document.body.append(root); app.root.inert = true; this.lay(); this.wire(); snd.warm(); this.open();
  }
  get playing() { return this.step !== 'done'; }
  /* The middle of the window is always 1400 by 804 units, however big a unit is. The paper is the whole window. */
  lay() {
    const vw = innerWidth, vh = innerHeight, u = this.u = Math.min(vw / W, vh / H, 1.3), x = this.x = Math.round((vw - W * u) / 2), y = this.y = Math.round((vh - H * u) / 2);
    this.L = -x / u; this.T = -y / u; this.VW = vw / u; this.VH = vh / u; this.root.style.setProperty('--u', u + 'px'); this.in.style.left = x + 'px'; this.in.style.top = y + 'px'; this.track = null; this.fit();
  }
  at(e) { return [(e.clientX - this.x) / this.u, (e.clientY - this.y) / this.u]; }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  go(step) { this.step = this.root.dataset.step = step; }

  /* ---- The clock ---- */
  play(plan, done) {
    cancelAnimationFrame(this.raf); this.plan = plan; this.done = done; this.t = 0; this.seen = {}; let was = performance.now();
    /* A window you are not looking at gets no frames, so it waits for you. */
    const tick = (now) => { this.t += Math.min(50, Math.max(0, now - was)); was = now; this.raf = 0; if (this.show()) this.raf = requestAnimationFrame(tick); }; this.show(); this.raf = requestAnimationFrame(tick);
  }
  show(t = this.t) {
    let more = false, v = 0;
    for (const p of this.plan) { const k = unit((t - p.at) / Math.max(1, p.ms)); if (k < 1) more = true; if (t < p.at || this.seen[p.id] === k) continue; this.seen[p.id] = k; v = Math.max(v, p.fn((p.ease ?? ((a) => a))(k), k) || 0); }
    snd.scratch(v); if (!more) { const d = this.done; this.done = null; snd.scratch(0); d?.(); } return more;
  }
  /* Straight to the end of what is moving. False when nothing was. */
  finish() { if (!this.done) return false; cancelAnimationFrame(this.raf); this.raf = 0; this.hush = true; this.show(1e9); this.hush = false; return true; }
  halt() { cancelAnimationFrame(this.raf); this.raf = 0; this.done = null; snd.scratch(0); }

  /* ---- One line ---- */
  /** @param {number} at @param {number} ms @param {number[]} p */
  lands(at, ms, [x, y]) { return { id: 'dot', at, ms, ease: OUT, fn: (e) => { for (const n of [this.dot, this.halo]) { n.setAttribute('cx', x); n.setAttribute('cy', y); } this.dot.style.opacity = e; this.dot.setAttribute('r', mix(NIB * 1.3, NIB / 2, e)); this.halo.style.opacity = 0.2 * (1 - e) + 0.1; this.halo.setAttribute('r', mix(8, 26, e)); } }; }
  dotGone() { this.dot.style.opacity = this.halo.style.opacity = 0; }
  /* Any set of strokes, as far as the pen has got. Says how fast it is moving. */
  trace(g, S, k, ms) {
    let v = 0;
    S.forEach((s, i) => {
      const p = g.children[i], m = k - s.at; if (m < 0) return p.removeAttribute('d'); if (m >= s.ms) { if (p.full) return; p.full = true; return p.setAttribute('d', smooth(s.pts)); }
      p.full = false; const n = Math.max(1, s.pts.findIndex((q) => q[2] >= m)), a = s.pts[n - 1], b = s.pts[n], f = unit((m - a[2]) / Math.max(1e-6, b[2] - a[2])); p.setAttribute('d', smooth([...s.pts.slice(0, n), [mix(a[0], b[0], f), mix(a[1], b[1], f)]])); v = Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1e-6, (b[2] - a[2]) * ms);
    }); return v;
  }
  /* One stroke from under the word, up the right side and all the way round the window. Its tail lets go of the word as it closes. */
  rules(at, ms) {
    return { id: 'rule', at, ms, ease: bez(0.42, 0, 0.18, 1), fn: (e) => {
      if (!this.track) { const g = 3 / this.u, R = 16 / this.u, l = this.L + g, t = this.T + g, w = this.VW - g * 2, hh = this.VH - g * 2, r = l + w, b = t + hh; this.track = `${smooth(UNDER)}C${f1(r - 152)} ${f1(UY)} ${f1(r)} ${f1(UY + 6)} ${f1(r)} ${f1(UY - 132)}V${f1(t + R)}a${R} ${R} 0 0 0 -${R} -${R}H${f1(l + R)}a${R} ${R} 0 0 0 -${R} ${R}V${f1(b - R)}a${R} ${R} 0 0 0 ${R} ${R}H${f1(r - R)}a${R} ${R} 0 0 0 ${R} -${R}V${f1(UY - 132)}`; this.line.setAttribute('d', this.track); this.long = this.line.getTotalLength(); this.lead = this.long - 2 * (w + hh) + 8 * R - 2 * Math.PI * R; }
      const head = this.long * e, tail = this.lead * INOUT(unit((e - 0.3) / 0.7)), v = (head - (this.was || 0)) / 16; this.was = head; this.line.style.opacity = 1; this.line.style.strokeDasharray = `${Math.max(0.01, head - tail)} ${this.long * 2}`; this.line.style.strokeDashoffset = -tail; this.line.setAttribute('stroke-width', mix(NIB, 4, unit((e - 0.12) / 0.5))); return Math.min(4, v * 0.35);
    } };
  }
  /* Blueprint paper goes from pale to blue as it develops. */
  develops(at, ms) { return { id: 'paper', at, ms, fn: (k) => { if (k && !this.rung) { this.rung = true; if (!this.hush) snd.note(); } this.paper.style.opacity = OUT(unit(k / 0.7)); this.pale.style.opacity = 0.5 * (1 - EASE(k)); this.line.style.opacity = 1 - EASE(unit((k - 0.3) / 0.6)); } }; }
  open() {
    const then = () => this.ask('name'), rest = (at, ms) => ({ id: 'rest', at, ms, fn: () => {} }), bye = (at, up) => ({ id: 'bye', at, ms: 260, ease: OUT, fn: (e) => { this.word.style.opacity = 1 - e; this.word.style.transform = `translateY(${-up * e}px)`; } });
    if (reduced()) { this.trace(this.word, WORD, 2, 1); letterIn(this.aside, 1); return this.play([{ id: 'in', at: 200, ms: 260, fn: (e) => { this.paper.style.opacity = this.word.style.opacity = e; } }, rest(460, 1300), bye(1760, 0)], then); }
    const a = 760 + WAIT, b = a + WRITE + 40, c = b + RACE;
    this.play([this.lands(640, 420, WORD[0].pts[0]), { id: 'word', at: a, ms: WRITE, fn: (k) => { this.dotGone(); this.word.style.opacity = 1; return this.trace(this.word, WORD, k, WRITE); } }, this.rules(b, RACE), this.develops(c - 60, 760), { id: 'aside', at: c + 620, ms: 560, fn: (k) => letterIn(this.aside, k) }, rest(c + 1180, 700), bye(c + 1880, 12)], then);
  }

  /* ---- You ---- */
  ask(what) {
    const was = this.step; if (was === 'box') { this.me.shapes = this.boxes.map((b) => b.g); this.boxDown(); } if (was === 'folder') this.folderDown(); this.away = was === 'folder'; this.name.style.opacity = this.away ? 0 : 1;
    this.go(what); this.word.style.opacity = this.line.style.opacity = 0; this.dotGone(); this.paper.style.opacity = 1; this.pale.style.opacity = 0;
    for (const f of this.root.querySelectorAll('.hi-ask')) { const on = f.dataset.ask === what; f.inert = !on; f.toggleAttribute('data-here', on); }
    if (what === 'box') this.boxUp(); if (what === 'folder') this.folderUp(); if (what === 'thanks') this.thank();
    this.$(`[data-ask="${what}"] ${{ name: 'input', paper: 'input:checked', box: 'h1', folder: 'input:checked', thanks: '.hi-go' }[what]}`).focus({ preventScroll: true, focusVisible: !!this.keyed && what !== 'box' });
  }
  get named() { return this.strokes.length > 0 || !!this.input.value.trim(); }
  read() { const on = this.named; this.$('[data-ask="name"] .hi-go').setAttribute('aria-disabled', !on); this.$('[data-ask="name"] .hi-also').textContent = on ? 'Start again' : 'Skip'; }
  sizeOf(s) { return Math.max(24, Math.min(92, 70000 / (wide(s, 100) || 1))); }
  fit() { this.root.style.setProperty('--fs', Math.max(16, this.sizeOf(this.input.value) * this.u) + 'px'); }
  clear() { for (const n of this.strokes) this.fade(n, 160); this.strokes = []; }
  letters(v) { const z = this.sizeOf(v), t = make('text', { x: 700, y: H * 0.6 - z * 0.33, 'text-anchor': 'middle', 'font-size': z }); t.textContent = v; this.name.replaceChildren(t); }
  slide(x, y, k, ms) { const to = `translate(${x}px,${y}px) scale(${k})`, from = getComputedStyle(this.name).transform; for (const a of this.name.getAnimations()) a.cancel(); this.name.setAttribute('stroke-width', Math.max(PEN, 1.7 / k)); this.name.style.transform = to; if (ms && !reduced()) this.name.animate([{ transform: from === 'none' ? 'translate(0,0) scale(1)' : from }, { transform: to }], { duration: ms, easing: CSS_MOVE }); }
  /* The name goes down to the corner, where a drawing is signed. */
  sign(box, ms) { const b = this.nameBox; if (!b?.width) return; const k = Math.min(box.w / b.width, box.h / Math.max(1, b.height), 1), x = box.right ? box.x + box.w - b.width * k : box.x, y = box.y + (box.h - b.height * k) / 2; this.slide(x - b.x * k, y - b.y * k, k, ms); }
  corner(ms) { this.sign({ x: this.L + this.VW - 340, y: this.T + this.VH - 76, w: 304, h: 46, right: true }, ms); }
  next(skip) {
    if (this.step !== 'name' || (!skip && !this.named)) return; const v = skip ? '' : this.input.value.trim(); if (skip) { this.name.replaceChildren(); this.strokes = []; } else if (v) this.letters(v);
    this.me.typed = v; this.me.marks = skip || v ? [] : this.strokes.map((n) => n.pts); this.input.value = ''; this.nameBox = this.name.childNodes.length ? this.name.getBBox() : null; this.ask('paper'); this.corner(460); this.say('paper', null, skip ? 'No name. Suspicious, but okay.' : v ? 'You typed it. In a pen app. Okay.' : 'Nice handwriting. I have seen worse. Mine.');
  }
  pick(i, from) {
    this.me.colour = i; const c = ink(i), coats = this.$('.hi-coats'), older = [...coats.children]; (this.tried ??= new Set([0])).add(i); this.$('.hi-colour').textContent = this.tried.size === PAPERS.length && !this.all ? (this.all = `${COLORS[PAPERS[i][0]]}. That is all of them. There is no secret one.`) : says(i); this.root.style.setProperty('--now', c); const done = () => { coats.style.background = c; older.forEach((o) => o.remove()); };
    if (!from || reduced()) return done(); const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.1; /* past the last corner, so it slows down out of sight and never creeps */
    const n = h(`<i style="left:${x - far}px;top:${y - far}px;width:${far * 2}px;height:${far * 2}px;background:${c}"></i>`); coats.append(n); n.animate([{ transform: `scale(${(b.width * 0.3) / far})` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.35, .3, .6, .9)' }).onfinish = () => { if (n.isConnected) done(); n.remove(); };
  }
  on(from) { if (this.step !== from) return; if (from === 'thanks') this.land(); else this.ask(STEPS[STEPS.indexOf(from) + 1]); }

  /* ---- Your first page ---- */
  /* The folder is made and saved, and the page they were writing on shrinks to the sheet that is already lying under it. */
  land() {
    if (this.step === 'done') return; if (this.letter) this.letterDown(); this.go('done'); snd.scratch(0); this.shut.abort(); const { app, root } = this; root.inert = true; root.setAttribute('aria-hidden', 'true'); for (const f of root.querySelectorAll('.hi-ask')) f.removeAttribute('data-here');
    app.root.inert = false; app.moveIn({ name: this.whose(), color: PAPERS[this.me.colour][0], cover: this.me.cover, els: kept(this) }); document.activeElement?.blur?.();
    const note = this.note = h('<div class="hello-say" role="status"><p>The pen is yours. Draw anywhere on this sheet.</p><p>That was the whole tour. I have nothing else.</p></div>'); app.world.prepend(note);
    /* Press anywhere and it is simply there: you never wait for it. */
    const { x, y, z } = app.cam, s = app.book, r = [y, innerWidth - x - s.w * z, innerHeight - y - s.h * z, x], end = () => { if (this.gone) return; this.gone = true; removeEventListener('pointerdown', end, true); removeEventListener('resize', end); cancelAnimationFrame(this.raf); root.remove(); snd.end(); delete document.documentElement.dataset.fresh; };
    addEventListener('pointerdown', end, true); addEventListener('resize', end); this.away = end;
    const p = app.stamp.querySelector('.proj').getBoundingClientRect(); this.sign({ x: (p.left - this.x) / this.u, y: (p.top + p.height * 0.35 - this.y) / this.u, w: p.width / this.u, h: (p.height * 0.6) / this.u }, 620); this.name.style.transition = 'opacity 200ms ease 360ms'; this.name.style.opacity = 0;
    if (reduced()) return end(); const t0 = performance.now(), go = (t) => { const k = unit((t - t0) / 620), e = MOVE(k), o = unit((t - t0 - 540) / 260); this.paper.style.clipPath = `inset(${r.map((v) => `${f1(v * e)}px`).join(' ')} round ${f1(12 * (1 - e))}px)`; root.style.opacity = 1 - o; if (o < 1) this.raf = requestAnimationFrame(go); else end(); }; root.dataset.open = ''; this.raf = requestAnimationFrame(go); go(t0);
  }
  /* You have drawn something, so it doesn't need saying any more. */
  learnt() { if (this.playing || this.told) return; this.told = true; const n = this.note; n.dataset.out = ''; setTimeout(() => n.remove(), 200); if (this.app.hello === this) this.app.hello = null; }
  /* Gone at once, whatever it was doing. */
  end() { const was = this.playing; this.halt(); this.timers.forEach(clearTimeout); clearTimeout(this.quiet); clearTimeout(this.tries); this.shut.abort(); this.step = 'done'; if (typeof this.away === 'function') this.away(); else { this.root.remove(); snd.end(); delete document.documentElement.dataset.fresh; } this.app.root.inert = false; this.note?.remove(); if (this.app.hello === this) this.app.hello = null; if (was) this.app.shelf(); }

  /* ---- The hand and the keys ---- */
  /* Escape finishes what is moving, and goes on when nothing is. */
  skip() { if (this.step === 'play') return void this.finish(); if (this.step === 'name') return this.next(true); if (['folder', 'thanks'].includes(this.step) && this.finish()) return; this.on(this.step); }
  key(e) {
    if (e.key === 'Escape') { if (!e.repeat) this.skip(); return true; }
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { if (this.step === 'name' && this.strokes.length) { this.strokes.pop().remove(); this.read(); return true; } if (this.step === 'box' && this.boxes.length) { this.boxes.pop().n.remove(); return true; } return false; }
    if (['paper', 'folder'].includes(this.step) && e.key === 'Enter' && !e.repeat && !e.target.closest?.('button')) { this.on(this.step); return true; }
    return false;
  }
  wire() {
    const { signal } = this.shut, on = (t, n, f, o) => t.addEventListener(n, f, { signal, ...o }), root = this.root; let live = null;
    on(this.$('.hi-skip'), 'click', () => this.skip()); on(window, 'keydown', () => { this.keyed = true; }, { capture: true }); on(window, 'pointerdown', () => { this.keyed = false; }, { capture: true });
    for (const k of ['dragover', 'drop']) on(root, k, (e) => e.preventDefault());
    on(root, 'pointerdown', (e) => {
      if (e.button || !e.isPrimary || live || !['name', 'box'].includes(this.step) || e.target.closest('button, label, [data-ui]')) return; e.preventDefault(); const p = this.at(e), box = this.step === 'box';
      if (box) { this.unshow(); this.guide.dataset.off = ''; } const n = make('path'); (box ? this.mine : this.name).append(n); live = { id: e.pointerId, p: [p], n, step: this.step, t: e.timeStamp }; n.setAttribute('d', smooth(live.p)); root.setPointerCapture?.(e.pointerId); if (box) this.still(e, live);
      if (!box && this.input.value) { this.input.value = ''; this.fit(); }
    });
    on(root, 'pointermove', (e) => { if (live?.id !== e.pointerId || live.clean) return; const all = e.getCoalescedEvents?.() ?? []; let far = 0; for (const c of all.length ? all : [e]) { const q = this.at(c), z = live.p.at(-1), g = Math.hypot(q[0] - z[0], q[1] - z[1]); if (g > 1) { live.p.push(q); far += g; } } live.n.setAttribute('d', smooth(live.p)); if (live.step === 'box') this.still(e, live); snd.scratch(far / Math.max(4, e.timeStamp - live.t)); live.t = e.timeStamp; clearTimeout(this.quiet); this.quiet = setTimeout(() => snd.scratch(0), 40); });
    const up = (e) => {
      if (live?.id !== e.pointerId) return; const s = live; live = null; snd.scratch(0); clearTimeout(s.wait); if (s.step !== this.step) return s.n.remove(); if (e.type === 'pointercancel' && !s.clean) { delete this.guide?.dataset.off; return s.n.remove(); }
      if (s.step === 'name') { s.n.pts = s.p; this.strokes.push(s.n); this.read(); } else this.drew(s);
    };
    on(root, 'pointerup', up); on(root, 'pointercancel', up);
    on(this.input, 'input', () => { if (this.strokes.length) this.clear(); this.fit(); this.read(); }); on(this.input, 'keydown', (e) => { if (ime(e)) e.stopPropagation(); });
    for (const k of ['paper', 'box', 'folder', 'thanks']) on(this.form(k), 'submit', (e) => { e.preventDefault(); this.on(k); });
    on(this.form('name'), 'submit', (e) => { e.preventDefault(); if (!this.named) this.input.focus({ preventScroll: true }); this.next(); }); on(this.$('[data-do="on"]'), 'click', () => this.on('box')); on(this.$('[data-do="show"]'), 'click', () => this.showBox()); const star = this.$('.hi-star'); if (star) on(star, 'click', () => this.star(star));
    on(this.$('[data-ask="name"] .hi-also'), 'click', () => { if (!this.named) return this.next(true); this.clear(); this.input.value = ''; this.fit(); this.read(); this.input.focus({ preventScroll: true }); });
    for (const r of root.querySelectorAll('.hi-colours input')) on(r, 'change', () => this.pick(+r.value, this.keyed ? null : r.nextElementSibling));
    for (const r of root.querySelectorAll('.hi-covers input')) on(r, 'change', () => this.choose(r.value));
    on(window, 'resize', () => { if (this.step === 'play') this.finish(); this.lay(); if (['paper', 'box'].includes(this.step)) this.corner(0); if (this.step === 'folder') { this.finish(); this.rest(); } });
  }
  form(k) { return this.$(`[data-ask="${k}"]`); }
  say(k, t, p) { const F = this.form(k); if (t) F.querySelector('h1').textContent = t; F.querySelector('.hi-hint').textContent = p; }
  fade(n, ms = 180) { if (reduced()) return n.remove(); n.style.transition = `opacity ${ms}ms ease`; n.style.opacity = 0; setTimeout(() => n.remove(), ms + 20); }
}
Object.assign(Hello.prototype, steps);
