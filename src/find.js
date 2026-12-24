/* Looking for words: in what you wrote, and in the pages of your PDFs. Capitals, accents, curly quotes and hyphens make no difference, and neither does where a line happens to end. */
const LETTER = /\p{L}/u, WORD = /[\p{L}\p{N}]/u, DASH = /[-\u2010-\u2015\u2212]/, FAR_EAST = /[\u3040-\u30ff\u3400-\u9fff]/;

/* The words, made plain, and where each letter of them came from. */
export function plain(s) {
  let low = '', at = [], gap = -1, line = false; const digit = (c) => c >= '0' && c <= '9';
  for (let i = 0; i < s.length;) {
    const n = s.charCodeAt(i), c = n < 128 ? s[i] : String.fromCodePoint(s.codePointAt(i)), from = i; i += c.length;
    if (n === 32 || (n > 8 && n < 14) || n === 160 || (n > 127 && /\s/.test(c))) { if (gap < 0) gap = from; if (n === 10) line = true; continue; }
    if (gap >= 0) {
      const was = low.at(-1) || '';
      /* Japanese and Chinese carry on over the end of a line with no space. */
      if (low && !(line && FAR_EAST.test(was) && FAR_EAST.test(c))) { low += ' '; at.push(gap); } gap = -1; line = false;
    }
    if (n === 173) continue;
    if (n > 127 || n === 45) {
      if (DASH.test(c)) { const next = s.slice(i, i + 3).replace(/^\r?\n/, ''); if (LETTER.test(low.at(-1) || '') && LETTER.test(next[0] || '')) { if (/^\r?\n/.test(s.slice(i, i + 2))) i += s[i] === '\r' ? 2 : 1; continue; } low += '-'; at.push(from); continue; }
      const t = /[\u2018\u2019\u201b\u2032]/.test(c) ? "'" : /[\u201c-\u201f\u2033]/.test(c) ? '"' : c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); for (let k = 0; k < t.length; k++) at.push(from); low += t; continue;
    }
    /* 1,670 and 1.670 are one number, and a scan can’t always tell them apart. */
    if (n === 44 && digit(low.at(-1) || '') && digit(s[i] || '')) { low += '.'; at.push(from); continue; }
    low += n > 64 && n < 91 ? String.fromCharCode(n + 32) : c; at.push(from);
  }
  return { low, at };
}
/* What you typed. A hyphen or a comma you have only just reached is not held against you. */
export const asked = (q) => plain(q.trim()).low.replace(/(\p{L})-$/u, '$1').replace(/(\d)[.,]$/, '$1');

/* What was read off a picture, by the picture. */
const seen = new Map(), mine = new WeakMap(), long = new WeakMap(), LEAST = 60;
export function learned(src, r) { if (!r || !soundWords(r.said) || !(r.w > 0 && r.h > 0)) return false; seen.set(src, r); return true; }
/* Turned, a picture is a different picture. */
const readOff = (el) => { let r = mine.get(el); if (r?.[0] !== el.src) { const now = seen.get(el.src); if (!now) return; mine.set(el, r = [el.src, now]); } return r[1]; };
/* A scan can come with a few words of its own, like the name of the scanner. That does not count as having been read. */
export const enough = (said) => { if (!said) return false; if (!long.has(said)) long.set(said, said.reduce((n, r) => n + r[4].trim().length, 0) >= LEAST); return long.get(said); };
export const unread = (el) => !enough(el.said) && !readOff(el);
/* Its words and where they are: its own, or what was read off it. */
export const saidOn = (el) => { const r = enough(el.said) ? null : readOff(el); return r?.said.length ? r : el.said ? { said: el.said } : null; };

/* And where on the sheet the whole of the picture is. It fills its place, so if they are different shapes some of it is past the edge. */
export function framed(el) {
  const r = el.type === 'image' ? saidOn(el) : null; if (!r) return null; const f = r.w ? Math.max(el.w / r.w, el.h / r.h) : 0, W = f ? r.w * f : el.w, H = f ? r.h * f : el.h; return { said: r.said, X: el.x + (el.w - W) / 2, Y: el.y + (el.h - H) / 2, W, H };
}

/* A page that is turned takes its words round with it. They are in ten-thousandths of a page that is `w` by `h`. */
export function saidTurned(said, w, h, turn) {
  if (!said) return said; const a = (turn * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), W = w * Math.abs(C) + h * Math.abs(S), H = w * Math.abs(S) + h * Math.abs(C), to = (v) => Math.round(v * 1e4);
  return said.map(([x, y, bw, bh, t]) => {
    const P = [[x, y], [x + bw, y], [x, y + bh], [x + bw, y + bh]].map(([p, q]) => { const X = (p / 1e4 - 0.5) * w, Y = (q / 1e4 - 0.5) * h; return [(X * C - Y * S) / W + 0.5, (X * S + Y * C) / H + 0.5]; }), X = P.map((p) => p[0]), Y = P.map((p) => p[1]), l = Math.min(...X), u = Math.min(...Y); return [to(l), to(u), to(Math.max(...X) - l), to(Math.max(...Y) - u), t];
  });
}

/* The words of a page of a PDF, once, however often you look. */
const read = new WeakMap();
const paged = (said) => { let p = read.get(said); if (!p) { let text = ''; const starts = said.map((r) => { const n = text.length; text += r[4]; return n; }); read.set(said, p = { text, starts, ...plain(text) }); } return p; };
const typed = (text) => ({ text, ...plain(text) });
export const wordsIn = (el) => (el.type === 'text' ? typed(el.text) : el.type === 'image' && saidOn(el) ? paged(saidOn(el).said) : null);

const endOf = (w, k) => { let e = w.at[k] + (w.text.codePointAt(w.at[k]) > 0xffff ? 2 : 1); while (/[\u0300-\u036f]/.test(w.text[e] || '')) e++; return e; };
/* Every place it is, as [from, to] in the words as they were written. */
export function spots(w, q) { const L = []; if (q) for (let i = w.low.indexOf(q); i >= 0; i = w.low.indexOf(q, i + q.length)) L.push([w.at[i], endOf(w, i + q.length - 1)]); return L; }
/* The one to show: at the start of a word if there is one, so “rent” is the rent before it is “current”. */
export function best(w, q) { let first = -1, n = 0; for (let i = w.low.indexOf(q); i >= 0; i = w.low.indexOf(q, i + q.length), n++) { if (!WORD.test(w.low[i - 1] || '')) return { n, spot: [w.at[i], endOf(w, i + q.length - 1)] }; if (first < 0) first = i; } return first < 0 ? null : { n: 0, spot: [w.at[first], endOf(w, first + q.length - 1)] }; }

/* The words around it: before, it, and after. What you typed keeps to its own line. */
const flat = (s) => s.replace(/(\p{L})[-\u2010]\r?\n(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ');
/** @param {any} w @param {number[]} spot @param {boolean} [own] */
export function around(w, [a, b], own) {
  const top = own ? w.text.lastIndexOf('\n', a - 1) + 1 : 0, nl = own ? w.text.indexOf('\n', b) : -1, foot = Math.min(nl < 0 ? w.text.length : nl, b + 160); let from = top;
  if (a - top > 36) { from = a - 30; const s = w.text.slice(from, a).search(/\s/); from += s < 0 ? 0 : s + 1; }
  return [(from > top ? '…' : '') + flat(w.text.slice(from, a)).replace(/^ /, ''), flat(w.text.slice(a, b)), flat(w.text.slice(b, foot)).trimEnd() + (foot < (nl < 0 ? w.text.length : nl) ? '…' : '')];
}

/* Where that is on the page, as parts of its width and height. Letters are not all as wide as each other, so they are measured. */
let pen; export const wide = (s) => { pen ||= Object.assign(document.createElement('canvas').getContext('2d'), {}); pen.font = '100px Georgia, serif'; return pen.measureText(s).width; };
/** @param {any[]} said @param {number[]} span */
export function boxes(said, [a, b]) {
  const { starts } = paged(said), L = [];
  said.forEach(([x, y, w, h, t], i) => {
    const s = starts[i], line = t.trimEnd(), from = Math.max(0, a - s), to = Math.min(line.length, b - s); if (to <= from) return;
    /* Written up the page, or from the right: the whole of it. */
    if (h > w * 1.5 || /[\u0590-\u08ff]/.test(line)) return L.push([x, y, w, h].map((v) => v / 1e4));
    const all = wide(line) || 1, x0 = wide(line.slice(0, from)) / all, x1 = wide(line.slice(0, to)) / all; L.push([(x + w * x0) / 1e4, y / 1e4, (w * (x1 - x0)) / 1e4, h / 1e4]);
  });
  /* Words side by side are marked as one. */
  return L.reduce((out, b) => {
    const a = out.at(-1), near = (i, j) => a && Math.min(a[i] + a[i + 2], b[i] + b[i + 2]) - Math.max(a[i], b[i]) > Math.min(a[i + 2], b[i + 2]) * 0.5 && Math.max(a[j], b[j]) - Math.min(a[j] + a[j + 2], b[j] + b[j + 2]) < Math.max(a[i + 2], b[i + 2]) * 0.9;
    if (near(1, 0) || near(0, 1) && a[3] > a[2] && b[3] > b[2]) { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]); out[out.length - 1] = [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y]; } else out.push(b); return out;
  }, []);
}
/* It may come from a file somebody sent you. */
export const soundWords = (L) => Array.isArray(L) && L.every((r) => Array.isArray(r) && r.length === 5 && r.slice(0, 4).every(Number.isFinite) && typeof r[4] === 'string');
