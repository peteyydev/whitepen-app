/* Picking words out of a page, a scan or a photo, to copy them. The page is only a picture, so where each word is comes from what was read there. */
import { h } from './ui.js';
import { boxes, framed, saidTurned, wide } from './find.js';

const FAR_EAST = /[\u3040-\u30ff\u3400-\u9fff]/, BULLET = /^\s*(?:[•‣◦▪·*–—-]|\(?\d{1,2}[.)]|\(?[a-z]\))\s/i, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* The lines of a page. Each has the pieces it is made of, and how much room it takes. */
function linesOf(said) {
  const L = []; let now = null;
  for (const r of said) {
    const [x, y, w, hh, t] = r; if (!now) L.push(now = { rows: [], x, y, r: x + w, b: y + hh });
    now.rows.push(r); now.x = Math.min(now.x, x); now.y = Math.min(now.y, y); now.r = Math.max(now.r, x + w); now.b = Math.max(now.b, y + hh); if (t.endsWith('\n')) now = null;
  }
  for (const l of L) l.t = l.rows.map((r) => r[4]).join('').trim(); return L;
}
const level = (a, b) => Math.min(a.b, b.b) - Math.max(a.y, b.y) > Math.min(a.b - a.y, b.b - b.y) * 0.5;
/* A bill is often read one column after another: all of the things, then all of the prices. So a price goes back beside what it is the price of. It has to be one of a few in a column, or it is only a short line. */
const put = new WeakMap();
export function ordered(said) {
  let out = put.get(said); if (out) return out; const L = linesOf(said), sum = (l) => l.t.length <= 18 && /\d/.test(l.t) && l.t.split(/\s+/).length <= 3, S = L.filter(sum);
  const col = S.filter((a) => S.filter((b) => b !== a && !level(a, b) && (Math.abs(a.x - b.x) < 120 || Math.abs(a.r - b.r) < 120)).length > 0), after = new Map(), gone = new Set();
  for (const a of col) { const to = L.filter((b) => !col.includes(b) && level(a, b) && b.r <= a.x + 60).sort((p, q) => q.r - p.r)[0]; if (to) { after.set(to, [...(after.get(to) || []), a]); gone.add(a); } }
  out = !gone.size ? said : L.filter((l) => !gone.has(l)).flatMap((l) => { const all = [l, ...(after.get(l) || []).sort((a, b) => a.x - b.x)]; return all.flatMap((m, i) => m.rows.map((r, k) => (k < m.rows.length - 1 ? r : [...r.slice(0, 4), r[4].trimEnd() + (i < all.length - 1 ? ' ' : '\n')]))); });
  put.set(said, out); return out;
}

/* What goes on the clipboard. A line that only ended because the page did runs on into the next, and one that was meant to end, like in an address, still does. */
export function tidied(said, from, to) {
  const L = linesOf(said), out = []; let at = 0;
  for (const l of L) {
    let t = '', last = null;
    for (const r of l.rows) { const s = r[4].slice(clamp(from - at, 0, r[4].length), clamp(to - at, 0, r[4].length)); at += r[4].length; if (!s) continue; /* Two things with a gap between them, and no space written. */
      if (last && !/\s$/.test(t) && r[0] - (last[0] + last[2]) > r[3] * 0.25) t += ' '; t += s; last = r; }
    if (t.trim()) out.push({ ...l, said: t.replace(/\s+/g, ' ').trim() });
  }
  /* How far apart lines usually are. A short letter has about as many gaps between paragraphs as between lines, so it is one of the smaller ones. */
  const gaps = L.slice(1).filter((l, i) => l.y > L[i].y).map((l) => l.y - L[L.indexOf(l) - 1].b).sort((a, b) => a - b), usual = gaps[Math.floor(gaps.length * 0.3)] || 0;
  return out.reduce((all, l, i) => {
    const p = out[i - 1]; if (!p) return l.said; const tall = Math.min(p.b - p.y, l.b - l.y), gap = l.y - p.b, up = (o) => o.b - o.y > (o.r - o.x) * 1.5; if (up(p) || up(l)) return `${all}\n${l.said}`;
    /* The top of another column carries on from the foot of this one. */
    const over = l.y < p.y && l.x > p.x + tall, same = over || Math.abs(l.x - p.x) < tall * 2.5, edge = Math.max(...L.filter((o) => Math.abs(o.x - p.x) < tall * 2.5 && Math.abs(o.b - o.y - tall) < tall * 0.5).map((o) => o.r));
    if (!over && gap > Math.max(tall * 0.5, usual + tall * 0.4)) return `${all}\n\n${l.said}`;
    if (same && /\p{L}[-\u2010]$/u.test(p.said) && /^\p{Ll}/u.test(l.said)) return all.slice(0, -1) + l.said;
    const each = (p.r - p.x) / Math.max(1, p.t.length), first = (l.t.split(/\s/)[0].length + 1) * each, full = same && p.t.length >= 28 && edge - p.r < first && !BULLET.test(l.said);
    return all + (full ? (FAR_EAST.test(p.said.at(-1)) && FAR_EAST.test(l.said[0]) ? '' : ' ') : '\n') + l.said;
  }, '');
}
/* A page can be on its side or on its head. How many quarters it has been turned: from how its words follow each other, and its lines. */
const lies = new WeakMap();
export function stood({ said, W, H }) {
  let o = lies.get(said); if (o) return o; const L = linesOf(said), long = said.filter((r) => r[4].trim().length > 3), tall = long.filter(([, , w, hh]) => hh * H > w * W * 1.5).length > long.length / 2;
  let n = 0; L.forEach((l, i) => { const p = L[i - 1]; if (p) n += tall ? Math.sign(p.x - l.x) : Math.sign(l.y - p.y); if (tall) l.rows.slice(1).forEach((r, k) => { n += Math.sign(r[1] - l.rows[k][1]); }); });
  const q = tall ? (n < 0 ? 3 : 1) : n < 0 ? 2 : 0; o = { q, S: ordered(q ? saidTurned(said, W, H, -90 * q) : said) }; lies.set(said, o); return o;
}
/* A place on the page as it lies, to where it is on the page stood up, and back. */
const stand = ([x, y], q) => [[x, y], [y, 1e4 - x], [1e4 - x, 1e4 - y], [1e4 - y, x]][q], lay = (p, q) => stand(p, (4 - q) % 4);
/* From the page stood up, to the sheet it is on. */
/** @param {any} f @param {number} q @param {number[]} b */
export function laid({ X, Y, W, H }, q, [x, y, w, hh]) { const A = lay([x * 1e4, y * 1e4], q), B = lay([(x + w) * 1e4, (y + hh) * 1e4], q), at = (k) => Math.min(A[k], B[k]) / 1e4, by = (k) => Math.abs(A[k] - B[k]) / 1e4; return [X + at(0) * W, Y + at(1) * H, by(0) * W, by(1) * H]; }
export const allOf = (el) => { const f = framed(el); return f ? tidied(stood(f).S, 0, Infinity) : ''; };
export const many = (t) => { const n = t.split(/\s+/).filter(Boolean).length; return `${n} word${n === 1 ? '' : 's'}`; };

/* While you are picking, the page is under your hand like any other text. */
export class Words {
  constructor(ed, i, el, all) {
    this.ed = ed; this.i = i; this.id = el.id; this.book = ed.book; this.by = 'letter'; this.a = null; this.b = null; this.layer = h('<div class="finds chosen" aria-hidden="true"></div>');
    this.look(el); if (all) this.all();
  }
  el() { return this.ed.book === this.book && this.ed.els(this.i).find((x) => x.id === this.id); }
  /* Reading may finish, or the page may be turned, while you are here. */
  look(el) {
    const f = framed(el); if (!f) return false; this.f = f; const { S, q } = stood(f); if (S === this.S) return true; this.S = S; this.q = q; this.a = this.b = null;
    this.text = ''; this.starts = S.map((r) => { const n = this.text.length; this.text += r[4]; return n; }); return true;
  }
  get span() { return this.a ? [Math.min(this.a[0], this.b[0]), Math.max(this.a[1], this.b[1])] : null; }
  get copy() { const s = this.span; return s && s[1] > s[0] ? tidied(this.S, ...s) : ''; }
  /* Where on the page that is, and the piece nearest to it: on the same line if there is one, else the nearest line. */
  up([x, y]) { const { X, Y, W, H } = this.f; return stand([((x - X) / W) * 1e4, ((y - Y) / H) * 1e4], this.q); }
  near(p) {
    const { W, H } = this.f, [u, v] = this.up(p), k = this.q % 2 ? H / W : W / H; let best = null;
    this.S.forEach(([bx, by, w, hh, t], n) => { if (!t.trim()) return; const m = hh * 0.12, dy = Math.max(by - m - v, 0, v - by - hh - m), dx = Math.max(bx - u, 0, u - bx - w) * k, far = dy * 1e3 + dx; if (!best || far < best.far) best = { n, far, dx, dy, u, v, hh }; });
    return best;
  }
  index(p) {
    /* From above it all, or from below it all, you mean the start or the end. */
    const at = this.up(p)[1]; if (at < Math.min(...this.S.map((r) => r[1]))) return 0; if (at > Math.max(...this.S.map((r) => r[1] + r[3]))) return this.text.trimEnd().length;
    const q = this.near(p), [x, , w, hh, t] = this.S[q.n], s = this.starts[q.n], line = t.trimEnd(); if (hh > w * 1.5) return s + Math.round(clamp((q.v - this.S[q.n][1]) / hh, 0, 1) * line.length);
    /* Letters are not all as wide as each other. */
    const want = clamp((q.u - x) / w, 0, 1) * wide(line); let i = 0, was = 0; for (; i < line.length; i++) { const now = wide(line.slice(0, i + 1)); if ((was + now) / 2 > want) break; was = now; } return s + i;
  }
  /* All of the word or the line you are on. What is around a word is not part of it, but what is inside is: £1,670, or an email address. */
  grown(i, by) {
    const t = this.text; if (by === 'line') { const a = t.lastIndexOf('\n', i - 1) + 1, b = t.indexOf('\n', i); return [a, b < 0 ? t.length : b]; } if (by === 'letter') return [i, i];
    let a = i, b = i; if (/\s/.test(t[i] ?? ' ') && a && !/\s/.test(t[a - 1])) { a--; b--; } while (a && !/\s/.test(t[a - 1])) a--; while (b < t.length && !/\s/.test(t[b])) b++;
    while (a < b - 1 && !/[\p{L}\p{N}£$€¥#@+]/u.test(t[a])) a++; while (b > a + 1 && !/[\p{L}\p{N}%°]/u.test(t[b - 1])) b--; return [a, b];
  }
  /* Is that on the words, or on bare page? */
  on(p) { const q = this.near(p); return !!q && q.dy < q.hh && q.dx < q.hh * 3; }
  /** @param {number[]} p */
  inside([x, y]) { const e = this.el(); return !!e && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h; }
  /** @param {number[]} p */
  tall(p) { const q = this.near(p); return ((q?.hh || 200) / 1e4) * (this.q % 2 ? this.f.W : this.f.H); }
  put(p, by, more) { const g = this.grown(this.index(p), by); if (!more || !this.a) { this.by = by; this.a = g; } this.b = more ? this.grown(this.index(p), this.by) : g; this.draw(); }
  all() { this.by = 'letter'; this.a = [0, 0]; this.b = [this.text.trimEnd().length, this.text.trimEnd().length]; this.draw(); }
  /* The far end, a letter at a time, or a word with Option held. */
  step(d, word) {
    if (!this.a) return; const t = this.text; let i = this.b[0] < this.a[0] ? this.b[0] : this.b[1]; this.by = 'letter';
    i += d; if (word) while (i > 0 && i < t.length && !(/\s/.test(t[d > 0 ? i : i - 1]) && !/\s/.test(t[d > 0 ? i - 1 : i]))) i += d; i = clamp(i, 0, t.length); this.b = [i, i]; this.draw();
  }
  down(e, page, p) {
    const now = e.timeStamp, n = this.press = this.press && now - this.press.t < 500 && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) < 6 ? { t: now, x: e.clientX, y: e.clientY, n: (this.press.n % 3) + 1 } : { t: now, x: e.clientX, y: e.clientY, n: 1 }, by = ['letter', 'word', 'line'][n.n - 1];
    if (e.shiftKey && this.a) this.put(p, this.by, true); else if (this.on(p)) this.put(p, by); else { this.a = this.b = null; this.draw(); }
    this.ed.track(e, (ev) => { if (this.ed.pulled > 3) { const q = this.ed.pt(ev, page); if (!this.a) this.put(p, 'letter'); this.put(q, this.by, true); } }, () => this.draw());
  }
  draw() {
    const { ed } = this, el = this.el(); if (!el || !this.look(el)) return ed.unread(); const s = this.span;
    /* White words turn dark on the mark. Dark ones, on white paper or in a photo, stay dark. */
    this.layer.toggleAttribute('data-pale', !!el.ink && this.book.color !== 'white'); this.layer.replaceChildren(...(s && s[1] > s[0] ? boxes(this.S, s) : []).map((b) => { const [x, y, w, hh] = laid(this.f, this.q, b), n = document.createElement('i'); n.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px`; return n; }));
    if (this.layer.parentNode !== ed.app.world) ed.app.world.append(this.layer); ed.drawSel();
  }
  end() { this.layer.remove(); }
}
