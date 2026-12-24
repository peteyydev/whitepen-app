/* Putting sheets in order. The one you pick up is exactly where the pointer is, the others make room as you go, and the numbers are always the ones they would have. */
import { h } from './ui.js';
import { store, tune, reduced } from './store.js';
import { caption } from './project.js';
import { numbers } from './bar.js';

const FAR = 6, EDGE = 70, OUT = 'cubic-bezier(.22, 1, .36, 1)';

export class Sort {
  constructor(app, over) {
    this.app = app; this.over = over; this.ac = new AbortController(); this.live = h('<p class="sr" role="status"></p>'); over.append(this.live);
    const on = (t, f) => addEventListener(t, f, { signal: this.ac.signal });
    over.addEventListener('pointerdown', (e) => { const li = !e.button && !e.ctrlKey && e.pointerType !== 'touch' && this.can(e); if (li) this.may = { li, x: e.clientX, y: e.clientY, id: e.pointerId }; });
    on('pointermove', (e) => {
      const m = this.may; if (m && !this.li && e.pointerId === m.id && Math.hypot(e.clientX - m.x, e.clientY - m.y) > FAR) this.lift(m);
      if (this.li && e.pointerId === this.id) { this.x = e.clientX; this.y = e.clientY; this.move(); }
    });
    on('pointerup', (e) => { this.may = null; if (this.li && e.pointerId === this.id) { this.quiet(); this.drop(); } });
    on('pointercancel', () => { this.may = null; this.cancel(); }); on('blur', () => { this.may = null; this.cancel(); });
  }
  end() { this.cancel(); this.ac.abort(); }
  get ul() { return this.over.querySelector('ul'); }
  can(e) { const li = e.target.closest('li[data-k]'); return li && !e.target.closest('.bin, .ellip') && !this.app.out && this.app.set.sheets.length > 1 ? li : null; }
  /* The part of it you press. */
  grip(li) { return li.querySelector('.pick'); }
  cards() { return [...this.ul.querySelectorAll('li[data-k]')]; }
  /* The press that moved it is not also a click that opens it. */
  quiet() { const f = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(() => removeEventListener('click', f, true), 0); }

  lift({ li, x, y, id }) {
    this.may = null; const { app } = this; app.settle(); if (!li.isConnected || app.out) return;
    li.getAnimations().forEach((a) => a.cancel()); const r = li.getBoundingClientRect();
    this.was = this.cards(); this.high = this.grip(li).offsetHeight; this.li = li; this.id = id; this.x = x; this.y = y; this.gx = x - r.left; this.gy = y - r.top; li.dataset.lifted = ''; app.root.dataset.sorting = ''; this.scroll();
  }
  move() { this.follow(); this.aim(); }
  follow() {
    const { li, over } = this, O = over.getBoundingClientRect(); this.X = this.x - O.left + over.scrollLeft - this.gx; this.Y = this.y - O.top + over.scrollTop - this.gy;
    li.style.transform = `translate(${this.X - li.offsetLeft}px,${this.Y - li.offsetTop}px)`;
  }
  /* It belongs in whichever place its middle is nearest to. */
  aim() {
    const { li } = this, L = this.cards(), i = L.indexOf(li), far = (n) => Math.hypot(n.offsetLeft - this.X, n.offsetTop - this.Y), own = far(li); let j = i, best = own - 12;
    L.forEach((n, k) => { const d = far(n); if (d < best) { best = d; j = k; } }); if (j === i) return;
    this.make(() => (j > i ? L[j].after(li) : L[j].before(li))); this.follow(); this.label();
  }
  /* The others go from wherever they are now, so changing your mind halfway never makes one jump. */
  make(change) {
    const all = [...this.ul.children].filter((n) => n !== this.li), was = all.map((n) => n.getBoundingClientRect()); change(); all.forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
    if (reduced() || 'keyed' in this.app.root.dataset) return;
    all.forEach((n, k) => { const b = n.getBoundingClientRect(), x = was[k].left - b.left, y = was[k].top - b.top; if (Math.hypot(x, y) > 1) n.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 240 / tune.speed, easing: OUT }); });
  }
  /* Near the top or the bottom, the rest of them come to you. */
  scroll() {
    const step = () => { if (!this.li) return; const r = this.over.getBoundingClientRect(), up = this.y - r.top, dn = r.bottom - this.y, v = up < EDGE ? -(EDGE - Math.max(0, up)) / 5 : dn < EDGE ? (EDGE - Math.max(0, dn)) / 5 : 0; if (v) { const was = this.over.scrollTop; this.over.scrollTop += v; if (this.over.scrollTop !== was) this.move(); } this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  }

  /* Numbers go with the places, everything else goes with the sheet. */
  label() {
    const S = this.app.set, by = new Map(S.sheets.map((s) => [s.id, s]));
    this.cards().forEach((li, k) => { const s = by.get(li.dataset.sheet); li.dataset.k = k; li.querySelector('p b').textContent = k + 1; li.querySelector('.pick').setAttribute('aria-label', `Sheet ${k + 1}, ${caption(s)}`); li.querySelector('.ellip')?.setAttribute('aria-label', `More for sheet ${k + 1}`); const n = li.querySelector('.stamp .no output'); if (n) n.value = k + 1; });
  }
  keep(li) {
    const { app } = this, S = app.set, cur = S.sheets[S.at], by = new Map(S.sheets.map((s) => [s.id, s])), L = this.cards().map((n) => by.get(n.dataset.sheet)); this.label(); if (L.every((s, i) => s === S.sheets[i])) return;
    S.sheets = L; S.at = L.indexOf(cur); numbers(app.nums, S, app.box().W - app.used(app.box().W)); store.touch?.(); const k = this.cards().indexOf(li); this.live.textContent = `${caption(L[k])} is now sheet ${k + 1} of ${L.length}`;
  }
  land() {
    const { li, app } = this, from = li.style.transform; cancelAnimationFrame(this.raf); this.li = null; li.style.transform = ''; delete li.dataset.lifted; delete app.root.dataset.sorting; this.grip(li).focus({ preventScroll: true });
    if (reduced() || 'keyed' in app.root.dataset || !from) return; li.dataset.landing = ''; const a = li.animate([{ transform: from }, { transform: 'none' }], { duration: 260 / tune.speed, easing: OUT }); a.onfinish = a.oncancel = () => delete li.dataset.landing;
  }
  drop() { const { li } = this; this.keep(li); this.land(); }
  cancel() { if (!this.li) return false; const add = this.ul.lastElementChild; this.make(() => this.was.forEach((n) => add.before(n))); this.follow(); this.label(); this.land(); return true; }
  /* The same with the keyboard, one place or one row at a time. */
  step(li, d) { const L = this.cards(), i = L.indexOf(li), j = i + d; if (i < 0 || !L[j]) return; this.app.settle(); this.make(() => (d > 0 ? L[j].after(li) : L[j].before(li))); this.keep(li); this.grip(li).focus(); li.scrollIntoView({ block: 'nearest' }); }
}
