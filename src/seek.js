/* What you looked for, shown on the sheet it was on, and a small card to go from one to the next. */
import { h } from './ui.js';
import { esc } from './page.js';
import { BAR } from './bar.js';
import { asked, wordsIn, spots, boxes, framed } from './find.js';

const pic = (d) => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const mac = /mac/i.test(navigator.userAgent), mod = mac ? '⌘G' : 'Ctrl G', back = mac ? '⇧⌘G' : 'Ctrl Shift G';
const same = (a, b) => a && b && a.s === b.s && a.id === b.id && a.n === b.n;

export class Seek {
  /* `at` is the one you opened: which piece it is in, and which time it comes up there. */
  constructor(app, q, at) {
    this.app = app; this.said = q; this.q = asked(q); const all = this.all();
    this.cur = all.find((x) => x.s === app.book && x.id === at?.id && x.n === at.n) || all.find((x) => x.s === app.book); if (!this.cur) return;
    this.layer = h('<div class="finds" aria-hidden="true"></div>');
    this.bar = h(`<div class="tools seek" role="group" aria-label="Found on these sheets"><b title="${esc(q)}">${esc(q)}</b><output aria-live="polite"></output><button type="button" data-d="-1" data-tip-side="bottom" aria-label="One back">${pic('M5.500 12 10 7.500l4.500 4.500')}<kbd class="tip" aria-hidden="true">One back<b>${back}</b></kbd></button><button type="button" data-d="1" data-tip-side="bottom" aria-label="Next">${pic('M5.500 8 10 12.500 14.500 8')}<kbd class="tip" aria-hidden="true">Next<b>${mod}</b></kbd></button><button type="button" data-tip-side="bottom" aria-label="Done">${pic('M5.500 5.500l9 9M14.500 5.500l-9 9')}<kbd class="tip" aria-hidden="true">Done<b>Esc</b></kbd></button></div>`);
    this.bar.addEventListener('pointerdown', (e) => e.preventDefault());
    this.bar.onclick = (e) => { const b = e.target.closest('button'); if (b) b.dataset.d ? this.step(+b.dataset.d) : this.end(); };
    app.root.append(this.bar); this.draw();
  }
  /* Every place it is, sheet by sheet. */
  all() { return this.app.set.sheets.flatMap((s) => s.pages[0].flatMap((el) => { const w = wordsIn(el); return w ? spots(w, this.q).map((spot, n) => ({ s, id: el.id, n, el, spot })) : []; })); }
  /* In the sheet's own measure. */
  where({ el, spot }) {
    if (el.type === 'image') { const { said, X, Y, W, H } = framed(el), p = el.h * 0.002; return boxes(said, spot).map(([x, y, w, hh]) => [X + x * W - p, Y + y * H - p, w * W + p * 2, hh * H + p * 2]); }
    const t = this.app.world.querySelector(`.page .t[data-id="${el.id}"]`)?.firstChild; if (t?.nodeType !== 3 || t.length < spot[1]) return [];
    const r = document.createRange(), o = this.app.world.getBoundingClientRect(), z = this.app.cam.z; r.setStart(t, spot[0]); r.setEnd(t, spot[1]);
    return [...r.getClientRects()].map((b) => [(b.left - o.left) / z, (b.top - o.top) / z, b.width / z, b.height / z]);
  }
  /* Again whenever the sheet is a different one, or something on it moved. */
  draw() {
    const { app } = this; if (!app.book || !this.cur) return; const all = this.list = this.all(), here = all.filter((x) => x.s === app.book);
    this.cur = all.find((x) => same(x, this.cur) && x.s === app.book) || here[0] || this.cur;
    const i = all.findIndex((x) => same(x, this.cur)), on = here.includes(all[i]); this.layer.innerHTML = '';
    for (const x of here) for (const [l, t, w, hh] of this.where(x)) { const n = document.createElement('i'); n.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${hh}px`; if (x === all[i]) n.dataset.on = ''; this.layer.append(n); }
    if (this.layer.parentNode !== app.world) app.world.append(this.layer);
    this.bar.querySelector('output').value = !all.length ? 'Not here any more' : on ? `${i + 1} of ${all.length}` : `${all.length} found`; this.bar.querySelectorAll('[data-d]').forEach((b) => { b.disabled = all.length < 2 && on; });
  }
  step(d) {
    const { app } = this, L = this.list, S = app.set; if (!L.length) return; if (!app.free()) app.settle(); if (!app.free()) return;
    let i = L.findIndex((x) => same(x, this.cur)); const here = L[i]?.s === app.book;
    /* From a sheet with none on it, to the nearest one that has. */
    if (here) i = (i + d + L.length) % L.length; else { const k = S.sheets.indexOf(app.book), at = (x) => S.sheets.indexOf(x.s); i = d > 0 ? L.findIndex((x) => at(x) > k) : L.findLastIndex((x) => at(x) < k); if (i < 0) i = d > 0 ? 0 : L.length - 1; }
    this.cur = L[i]; const k = S.sheets.indexOf(this.cur.s) - S.at, far = k !== 0; if (far) app.go(k); else this.draw(); this.see(far || 'keyed' in app.root.dataset);
  }
  /* Near enough to read, and clear of what floats over the sheet. If it already is, nothing moves. */
  see(now) {
    const { app } = this, L = this.cur && this.where(this.cur); if (!L?.length || !app.free()) return;
    const [x, y, w, hh] = L[0], { W, H } = app.box(), left = 'rail' in app.root.dataset ? 90 : 24, c = app.cam, [, hi] = app.limits(), el = this.cur.el, tall = hh > w * 3 ? w : hh, z = Math.min(hi, tall * c.z >= 12 ? c.z : Math.max(c.z, 17 / tall));
    const X = c.x + x * c.z, Y = c.y + y * c.z; if (z === c.z && X > left && X + w * z < W - 24 && Y > BAR + 64 && Y + hh * z < H - 84) return;
    /* All of the page across if it fits, else the words in the middle. */
    const wide = el.type === 'image' && el.w * z < W - left - 24, mid = wide ? el.x + el.w / 2 : x + w / 2, to = app.bound({ z, x: (left + W - 24) / 2 - mid * z, y: BAR + (H - BAR) * 0.4 - (y + hh / 2) * z });
    if (now) app.move(to); else app.fly(to);
  }
  end() { this.app.seek = null; this.layer?.remove(); this.bar?.remove(); }
}
