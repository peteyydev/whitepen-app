/* What comes after the paper: the box that straightens itself, the folder that sheet goes in, and a thank you. */
import { h } from './ui.js';
import { reduced, uid, tune } from './store.js';
import { smooth } from './page.js';
import { SHEET } from './content.js';
import { tidy, onto } from './tidy.js';
import { COVERS as ALL } from './covers.js';
import { disk } from './save.js';
import { W, unit, mix, f1, bez, OUT, INOUT, MOVE, CSS_OUT, make, scribe, letterIn, wide, flow, pace, PETEY, XOXO } from './hand.js';
import { snd } from './sound.js';

/* Where the code is. Put its address here the day it is public, and the last page asks for a star. Until then it asks for nothing. */
export const CODE = 'https://github.com/peteyydev/whitepen-app';
const GUIDE = { x: 480, y: 326, w: 440, h: 244 };
const COVERS = [['denim', 'Denim', 'Goes with everything except more denim.'], ['cow', 'Cow', 'The cow is fine. It’s a picture.'], ['fur', 'Pink fur', 'You went for the fur one. I knew it.'], ['grass', 'Grass', 'Now you can say you touched some.'], ['knit', 'Knit', 'Your nan would be so proud.'], ['glass', 'Broken glass', 'It was like that when I found it.'], ['disc', 'CD', 'Ask your parents.'], ['puffer', 'Puffer jacket', 'Warm, waterproof, and never going outside.']], MORE = Object.keys(ALL).length - COVERS.length;
/* Where the sheet hangs over the folder, where it rests while you choose, and where it ends up. */
const LEAF = { over: 166, in: 208, down: 302 };
const LETTER = ['I love you.', 'Your support means so much to me.', 'I hope you fill these pages with things you love.'];
const STAR = 'M10 2.3C10.9 4.3 11.6 5.9 12.4 7.4C14.2 7.7 16 7.9 17.8 8.2C16.5 9.5 15.2 10.8 13.9 12.1C14.2 13.9 14.5 15.7 14.8 17.5C13.2 16.7 11.6 15.8 10 14.9C8.4 15.8 6.8 16.7 5.2 17.6C5.5 15.8 5.8 14 6.1 12.2C4.8 10.9 3.5 9.7 2.2 8.4C4 8.1 5.8 7.9 7.6 7.6C8.4 5.9 9.2 4.2 10.1 2.4';

export const stepsHtml = `
  <form class="hi-ask" data-ask="box" inert><h1 tabindex="-1">Draw a box, then hold still</h1><p class="hi-hint" role="status">Make it wonky. I’ll sort it out.</p><div class="hi-acts"><button type="button" class="hi-also" data-ui data-do="show">Show me</button><button type="button" class="hi-also" data-ui data-do="on">Skip</button><button class="hi-go" data-ui>Next</button></div></form>
  <form class="hi-ask" data-ask="folder" inert><h1 id="hi-live">Give it somewhere to live</h1><p class="hi-hint" role="status"></p><p class="hi-whose"></p><fieldset class="hi-covers" aria-labelledby="hi-live">${COVERS.map(([id, n]) => `<label data-ui><input type="radio" name="hi-cover" value="${id}" aria-label="${n}"><span class="hi-mini m-${id}"><i class="bk"></i><i class="fr"></i></span></label>`).join('')}</fieldset><div class="hi-acts"><button class="hi-go" data-ui>Next</button></div></form>
  <form class="hi-ask" data-ask="thanks" inert><h1 class="sr" tabindex="-1">Thank you</h1><p class="sr">${LETTER.slice(1).join(' ')} Petey, xoxo</p><div class="hi-acts">${CODE && `<button type="button" class="hi-also hi-star" data-ui><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="${STAR}" pathLength="1"/></svg><span class="hi-swap"><span>Star on GitHub</span><span aria-hidden="true">You legend!</span></span></button>`}<button class="hi-go" data-ui>Start drawing</button></div></form>`;
export const folderHtml = '<div class="hi-home" aria-hidden="true" hidden><div class="hi-body"><div class="hi-backs"></div></div><div class="hi-leaf"></div><div class="hi-body"><div class="hi-lid"><div class="hi-fronts"></div></div></div></div>';

/* What they drew and what they are called, as an ordinary sheet: the same things in the same places, with the name signed over the title block. */
export function kept({ me, VW, VH, L, T }) {
  const k = Math.min(SHEET.w / VW, SHEET.h / VH), ox = (SHEET.w - VW * k) / 2, oy = (SHEET.h - VH * k) / 2, X = (x) => Math.round(ox + (x - L) * k), Y = (y) => Math.round(oy + (y - T) * k), some = () => Math.floor(Math.random() * 1e6) + 1;
  const els = me.shapes.map(({ type, x, y, w, h: hh, P }) => ({ id: uid(), type, seed: some(), nib: 7, ...(P ? { x: X(P[0][0]), y: Y(P[0][1]), pts: [[0, 0], [X(P[1][0]) - X(P[0][0]), Y(P[1][1]) - Y(P[0][1])]] } : { x: X(x), y: Y(y), w: Math.round(w * k), h: Math.round(hh * k) }) }));
  const right = SHEET.w - 56, foot = SHEET.h - 246;
  if (me.typed) { const size = Math.min(3, (880 / (wide(me.typed, 100) || 1)) * (100 / 27)); els.push({ id: uid(), type: 'text', size: 'huge', k: Math.round(size * 100) / 100, text: me.typed, x: Math.round(right - wide(me.typed, 27 * size) - 6), y: Math.round(foot - 27 * size * 1.18) }); }
  if (me.marks.length) {
    const all = me.marks.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, hh = Math.max(...ys) - y, z = Math.min(620 / Math.max(w, 1), 130 / Math.max(hh, 1), k), g = 'me' + uid();
    for (const P of me.marks) { const a = [right - (x + w - P[0][0]) * z, foot - (y + hh - P[0][1]) * z].map(Math.round), pts = P.map((p) => [f1((p[0] - P[0][0]) * z), f1((p[1] - P[0][1]) * z)]); els.push({ id: uid(), type: 'pen', seed: some(), x: a[0], y: a[1], pts, ...(me.marks.length > 1 && { g: [g] }) }); }
  }
  return els;
}

export const steps = {
  /* ---- A box ---- */
  boxUp() {
    this.boxes = []; this.missed = 0; this.guide = make('g', { class: 'hi-guide' }); this.guide.innerHTML = `<rect x="${GUIDE.x}" y="${GUIDE.y}" width="${GUIDE.w}" height="${GUIDE.h}" stroke-width="2.4" stroke-dasharray="1 12"/><circle cx="${GUIDE.x}" cy="${GUIDE.y}" r="6" fill="#fff" stroke="none"/>`; this.ink.prepend(this.guide);
  },
  boxDown() { clearTimeout(this.tries); this.unshow(); for (const n of [this.guide, ...this.boxes.map((b) => b.n)]) if (n) this.fade(n); this.guide = null; this.boxes = []; },
  /* Five pixels is the app's own idea of still. */
  still(e, s) { if (s.spot && Math.hypot(e.clientX - s.spot[0], e.clientY - s.spot[1]) < 5) return; s.spot = [e.clientX, e.clientY]; clearTimeout(s.wait); s.wait = setTimeout(() => this.snap(s), tune.hold); },
  snap(s) { if (this.step !== 'box') return; const g = tidy(s.p); s.held = true; if (!g || s.clean) return; s.clean = g; this.straighten(s.n, s.p, g); this.won(g.type); },
  straighten(n, raw, g) {
    const exact = pathOf(g); snd.scratch(0); snd.tap(); if (reduced()) return n.setAttribute('d', exact); const [A, B] = onto(raw, g), t0 = performance.now();
    const go = (t) => { const k = unit((t - t0) / 190), f = 1 - (1 - k) ** 3; n.setAttribute('d', k < 1 ? smooth(A.map((a, i) => [mix(a[0], B[i][0], f), mix(a[1], B[i][1], f)])) : exact); if (k < 1 && n.isConnected) requestAnimationFrame(go); }; go(t0);
  },
  won(type, mine) { const F = this.form('box'), first = !F.hasAttribute('data-won'); F.dataset.won = ''; this.say('box', { rect: mine ? 'There. I drew that one.' : 'There. You drew that.', ellipse: 'Lovely. Not a box, though.', diamond: 'That’s a box with ambition.', line: 'That’s a line. A very good line.', arrow: 'An arrow. Pointing at nothing. Love it.' }[type], type === 'rect' ? `${mine ? 'You can have the credit.' : 'Freehand, if anyone asks.'} Circles, lines and arrows work too.` : 'Boxes, circles, diamonds, lines and arrows all work.'); if (first) F.querySelector('.hi-go').focus({ preventScroll: true, focusVisible: !!this.keyed }); },
  drew(s) { if (s.clean) return this.boxes.push({ n: s.n, g: s.clean }); this.fade(s.n, 380); if (this.form('box').hasAttribute('data-won')) return; delete this.guide?.dataset.off; this.say('box', null, s.held ? 'That’s… not a box. Go bigger, and finish where you started.' : ['So close. Hold still at the end, like you’ve seen a bee.', 'Don’t let go yet! Stop, hold, then let go.', 'Okay, watch me. Press “Show me”.'][Math.min(2, this.missed++)]); },
  showBox() {
    if (this.demo) return; const { x, y, w, h: hh } = GUIDE, c = [[x, y], [x + w + 9, y - 13], [x + w - 8, y + hh + 7], [x + 11, y + hh - 9], [x - 4, y + 13]], P = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 22; j++) { const t = j / 22, bow = Math.sin(t * Math.PI) * [7, -6, 8, 5][i]; P.push([mix(c[i][0], c[i + 1][0], t) + (i % 2 ? bow : 0), mix(c[i][1], c[i + 1][1], t) + (i % 2 ? 0 : bow)]); } P.push(c[4]);
    const n = this.demo = make('path'); this.mine.append(n); this.guide.dataset.off = ''; const end = () => { this.halo.style.opacity = 0; this.demo = null; const g = tidy(P); this.boxes.push({ n, g }); this.straighten(n, P, g); this.won('rect', true); };
    if (reduced()) return end(); const tip = (p, r, o) => { this.halo.setAttribute('cx', p[0]); this.halo.setAttribute('cy', p[1]); this.halo.setAttribute('r', r); this.halo.style.opacity = o; };
    this.play([{ id: 'demo', at: 0, ms: 1250, ease: INOUT, fn: (e) => { const i = Math.max(1, Math.round(e * (P.length - 1))); n.setAttribute('d', smooth(P.slice(0, i + 1))); tip(P[i], 14, 0.2); return 1.5; } }, { id: 'held', at: 1250, ms: tune.hold, fn: (k) => { if (k) tip(P.at(-1), mix(14, 24, k), 0.2); } }], end);
  },
  unshow() { if (!this.demo) return; this.halt(); this.fade(this.demo); this.demo = null; this.halo.style.opacity = 0; },

  /* ---- A folder ---- */
  /* The sheet they have been drawing on is the top one of a pad. It comes off, gets small, and goes in. */
  put(y, k = this.small) { this.leafAt = y; const s = this.small; this.home.querySelector('.hi-leaf').style.transform = `translate(calc(var(--u) * ${f1(k === 1 ? 0 : mix(700 - (this.VW * s) / 2 - this.L, 0, (k - s) / (1 - s)))}), calc(var(--u) * ${f1(k === 1 ? 0 : y - this.T * (1 - (k - s) / (1 - s)))})) scale(${k})`; },
  folderUp() {
    const F = this.form('folder'), home = this.home, c = this.me.cover, leaf = home.querySelector('.hi-leaf'), bodies = [...home.querySelectorAll('.hi-body')], move = (d, o) => { for (const b of bodies) { if (o !== undefined) b.style.opacity = o; b.style.transform = `translateY(calc(var(--u) * ${f1(d)}))`; } }, shrink = (e) => home.style.setProperty('--small', e);
    home.hidden = false; leaf.style.background = this.root.style.getPropertyValue('--now'); const s = make('svg', { class: 'hi-ink' }), g = make('g', { class: 'hi-drawn' }); g.append(...(this.me.shapes.length ? this.me.shapes : [{ type: 'rect', ...GUIDE }]).map((x) => make('path', { d: pathOf(x) }))); s.append(g, this.name.cloneNode(true)); leaf.replaceChildren(h('<div class="hi-cross"></div>'), s); this.leafed(); this.name.style.opacity = 0; s.querySelector('.hi-name').style.opacity = 1;
    this.wear(c, true); F.querySelector(`input[value="${c}"]`).checked = true; F.querySelector('.hi-whose').textContent = this.whose(); this.say('folder', null, 'Yes, one of them is fur. Nobody asked for it.');
    this.lean(-34); move(54, 0); this.put(0, 1); shrink(0);
    this.play([
      { id: 'lift', at: 0, ms: 720, ease: MOVE, fn: (e, t) => { this.put(LEAF.over * e, mix(1, this.small, e)); shrink(e); return t > 0 && t < 0.5 ? 1.1 * (1 - t * 2) : 0; } },
      { id: 'rise', at: 360, ms: 520, ease: OUT, fn: (e, t) => move(54 * (1 - e), unit(t * 3)) },
      { id: 'drop', at: 800, ms: 300, ease: bez(0.5, 0, 0.75, 0.6), fn: (e) => { this.put(mix(LEAF.over, LEAF.in, e)); if (e === 1 && !this.hush) snd.tap(); } },
      { id: 'dip', at: 1100, ms: 340, fn: (t) => { const d = 5 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (1 - t); move(d); this.put(LEAF.in + d); this.lean(mix(-34, -14, OUT(t))); } }], () => {});
    if (reduced()) this.finish();
  },
  /* The leaf is the whole window made small, so it is measured again when the window changes. */
  leafed() { const leaf = this.home.querySelector('.hi-leaf'); leaf.style.cssText += `;left:calc(var(--u) * ${f1(this.L)});top:calc(var(--u) * ${f1(this.T)});width:calc(var(--u) * ${f1(this.VW)});height:calc(var(--u) * ${f1(this.VH)})`; leaf.querySelector('svg').setAttribute('viewBox', `${this.L} ${this.T} ${this.VW} ${this.VH}`); this.small = Math.min(266 / this.VW, 175 / this.VH); this.home.style.setProperty('--k', this.small); },
  rest() { this.leafed(); this.put(LEAF.in); },
  lean(a) { this.home.querySelector('.hi-fronts').style.transform = `rotateX(${f1(a)}deg)`; },
  /* What the folder is called, once the pen knows your name. */
  whose() { return this.me.typed ? `${this.me.typed}’s folder` : 'My folder'; },
  /* A new cover goes on over the old one, and the front gives a little as it does. */
  wear(id, still) {
    this.me.cover = id; const home = this.home, quick = still || this.keyed || reduced(), lid = home.querySelector('.hi-lid');
    for (const [k, c] of [['.hi-backs', 'bk'], ['.hi-fronts', 'fr']]) { const box = home.querySelector(k), old = [...box.children], n = h(`<span class="m-${id}"><i class="${c}"></i></span>`); box.append(n); const clear = () => old.forEach((o) => o.remove()); if (quick) clear(); else n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130, easing: 'ease' }).onfinish = clear; }
    if (!quick) { const from = getComputedStyle(lid).transform; for (const a of lid.getAnimations()) a.cancel(); lid.animate([{ transform: from === 'none' ? 'rotateX(0deg)' : from }, { transform: 'rotateX(-13deg)', offset: 0.32, easing: CSS_OUT }, { transform: 'rotateX(0deg)' }], { duration: 420, easing: 'ease-out' }); }
  },
  choose(id) { this.wear(id); (this.worn ??= new Set()).add(id); const [, , joke] = COVERS.find((c) => c[0] === id); this.say('folder', null, this.worn.size === COVERS.length && !this.wornAll ? (this.wornAll = `That’s all of these. There are ${MORE} more inside. I had some time.`) : joke); },
  /* In it goes, the front shuts, and it is put away. The next step has already started. */
  folderDown() {
    const home = this.home, leaf = home.querySelector('.hi-leaf'), done = () => { home.hidden = true; }; this.halt(); if (reduced()) return done();
    const go = (n, to, ms, at, ease) => n.animate([Object.fromEntries(Object.keys(to).map((k) => [k, getComputedStyle(n)[k]])), to], { duration: ms, delay: at, easing: ease, fill: 'both' });
    const was = getComputedStyle(leaf).transform; this.put(LEAF.down); const end = getComputedStyle(leaf).transform; leaf.animate([{ transform: was }, { transform: end }], { duration: 200, easing: 'cubic-bezier(.4, 0, .6, 1)' }); go(home.querySelector('.hi-fronts'), { transform: 'rotateX(0deg)' }, 220, 60, CSS_OUT); this.later(() => snd.tap(), 170);
    go(home, { transform: `translateY(${70 * this.u}px)`, opacity: 0 }, 260, 200, 'cubic-bezier(.4, 0, .8, .6)').onfinish = done;
  },

  /* ---- Thank you ---- */
  thank() {
    const g = this.letter = make('g'), T = 62, B = 33, top = 226, who = !!this.nameBox?.width, long = 5600, a = 200, star = this.$('.hi-star'), x = (W - wide(LETTER[2], B)) / 2;
    const head = scribe(g, who ? 'Thank you,' : 'Thank you, mystery person', x, top, T), oops = scribe(g, LETTER[0], x, 312, B), one = scribe(g, LETTER[1], x + oops.w + 18, 312, B), two = scribe(g, LETTER[2], x, 362, B);
    /* Too much, too soon. The pen thinks again. */
    const sx = x - 7, ex = x + oops.w + 1, scrub = pace([flow([[sx, 305], [(sx + ex) / 2, 301], [ex, 298], [ex - 6, 303], [(sx + ex) / 2, 306], [sx + 9, 310], [sx + 16, 312], [(sx + ex) / 2, 310], [ex - 3, 305]], 6)], 0, (p) => p);
    const group = (S, at) => { const n = make('g', at); n.append(...S.map(() => make('path'))); g.append(n); return n; }, place = { 'stroke-width': 4.4, transform: `translate(${x} 524)` }, cross = group(scrub, { 'stroke-width': 3.6 }), sig = group(PETEY, place), kiss = group(XOXO, place); this.name.before(g);
    const say = (id, l, at, ms) => ({ id, at: a + long * at, ms: long * ms, fn: (k) => letterIn(l, k) }), draw = (id, n, S, at, ms) => ({ id, at: a + long * at, ms: long * ms, fn: (k) => (k ? this.trace(n, S, k, long * ms) * 0.6 : 0) });
    this.play([say('head', head, 0, who ? 0.12 : 0.2), { id: 'who', at: a + long * 0.11, ms: 1, fn: (k) => { if (k && who) { const away = this.away; this.away = false; this.beside(x + head.w + 20, top, T, this.hush || away ? 0 : 520); if (away) this.back(this.hush ? 0 : 300); } } }, say('oops', oops, 0.22, 0.09), draw('scrub', cross, scrub, 0.38, 0.07), say('one', one, 0.49, 0.14), say('two', two, 0.66, 0.17), draw('sign', sig, PETEY, 0.87, 0.19), draw('xoxo', kiss, XOXO, 1.13, 0.14), { id: 'star', at: 420, ms: 1, fn: (k) => { if (k && star) star.dataset.drawn = ''; } }], () => {});
    if (reduced()) this.finish();
  },
  /* Their own name, the way they wrote it, on the same line. */
  beside(x, y, z, ms) { const b = this.nameBox, t = this.name.querySelector('text'), room = W - 90 - x; if (t) { const k = Math.min(z / +t.getAttribute('font-size'), room / b.width); this.slide(x - b.x * k, y - +t.getAttribute('y') * k, k, ms); } else { const k = Math.min(70 / Math.max(1, b.height), room / b.width, 1); this.slide(x - b.x * k, y - 20 - (b.y + b.height / 2) * k, k, ms); } },
  /* Their name went into the folder with the sheet, so here it is written again. */
  back(ms) { this.name.style.opacity = 1; if (ms && !reduced()) this.name.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease' }); },
  letterDown() { this.finish(); this.fade(this.letter); this.letter = null; },
  star(s) { s.dataset.lit = ''; const [a, b] = s.querySelectorAll('.hi-swap span'); a.ariaHidden = true; b.ariaHidden = false; disk.visit(CODE); },
};

const head = (a, b) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), p = (s) => `${f1(b[0] - 26 * Math.cos(t + s))} ${f1(b[1] - 26 * Math.sin(t + s))}`; return `M${p(0.46)}L${b}L${p(-0.46)}`; };
function pathOf({ type, x, y, w, h: hh, P }) { return P ? `M${P[0]}L${P[1]}${type === 'arrow' ? head(...P) : ''}` : type === 'rect' ? `M${x} ${y}h${w}v${hh}h${-w}z` : type === 'diamond' ? `M${x + w / 2} ${y}l${w / 2} ${hh / 2}l${-w / 2} ${hh / 2}l${-w / 2} ${-hh / 2}z` : `M${x} ${y + hh / 2}a${w / 2} ${hh / 2} 0 1 1 ${w} 0a${w / 2} ${hh / 2} 0 1 1 ${-w} 0z`; }
