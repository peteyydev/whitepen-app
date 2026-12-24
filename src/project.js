/* A project is a set of sheets, and these are the ways one can be pictured: a true small copy, or the end of a roll. */
import { h } from './ui.js';
import { makePage, esc } from './page.js';
import { SHEET, CM, EDGE } from './content.js';
import { printSheet, IN, SIDE } from './sheet.js';
import { paperOf } from './paper.js';
import { store, COLORS, tune, uid, titleOf, PW, PH, setPaper } from './store.js';

/* The editor sees each sheet as a book with a single, very large page. */
const sets = new Map();
export const blank = (b, els = []) => ({ id: `${b.id}-${uid()}`, color: b.color, w: SHEET.w, h: SHEET.h, pages: [els], get name() { return b.name; } });
export function setOf(b) {
  if (!sets.has(b.id)) sets.set(b.id, { b, at: 0, sheets: [blank(b)] });
  return sets.get(b.id);
}
/* As it was when it was put away. */
export function restore(b, at, sheets) { sets.set(b.id, { b, at: Math.min(at || 0, sheets.length - 1), sheets: sheets.map(({ id, w, h: hh, els, paper, color, t }) => ({ id, t, paper, color: color in COLORS ? color : b.color, w, h: hh, pages: [els], get name() { return b.name; } })) }); }
/* A sheet can be a colour of its own. When all of them are one colour, that is the colour of the project too, and of its roll. */
export const even = (S) => { const c = S.sheets[0].color; if (S.sheets.every((s) => s.color === c)) S.b.color = c; };
export const paintAll = (S, c) => { S.b.color = c; S.sheets.forEach((s) => { s.color = c; }); };
export const wear = (n, c) => { n.classList.remove(...Object.keys(COLORS).map((k) => `c-${k}`)); n.classList.add(`c-${c}`); };
export const caption = (s) => titleOf(s, 0) || (s.pages[0].length ? 'Drawing' : 'Blank');
export const plural = (n) => `${n} ${n === 1 ? 'sheet' : 'sheets'}`;
export const lastOf = (L = store.books) => L.find((b) => b.id === store.last) || L[0];
export const cms = (u) => Math.round((u - EDGE * 2) / CM);

/* ---- Title block ---- */
export function stampFor(S, k, live) {
  const n = S.b.name || 'Untitled', s = S.sheets[k];
  const el = h(`<div class="stamp"><div class="no"><small>Sheet</small><output></output><b></b></div><div class="proj"><small>Project</small>${live ? '<button type="button"></button>' : `<span class="nm">${esc(n)}</span>`}</div><div class="f"><small>Drawn</small><output class="dt"></output></div><div class="f"><small>Scale</small><output class="sc">1 : 1</output></div><div class="f"><small>Size</small><output class="cm"></output></div></div>`);
  el.querySelector('.dt').value = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  el.querySelector('.no output').value = S.fresh ? 1 : k + 1; el.querySelector('.no b').textContent = `of ${S.fresh ? 1 : S.sheets.length}`;
  el.querySelector('.proj').toggleAttribute('data-long', n.length > 13);
  placeStamp(el, s.w, s.h);
  return el;
}
/* It shares the frame's own lines, so it always ends exactly where they do. Returns the corner nothing else is printed under. */
export function placeStamp(el, w, hh) {
  const m = tune.sheet.marks, k = m === 'open' ? EDGE + 40 : IN, [sw, sh] = m === 'strip' ? [SIDE, hh - IN * 2] : m === 'open' ? [900, 58] : [680, 176];
  el.style.cssText = `left:${w - k - sw}px;top:${hh - k - sh}px;width:${sw}px;height:${sh}px`;
  el.querySelector('.cm').value = `${cms(w)} × ${cms(hh)} cm`;
  return m === 'strip' ? null : [w - k - sw, hh - k - sh];
}

/* ---- What is printed on the paper, as a picture ---- */
export function printed(w, hh, z, pw, ph, skip, grid = 'crosses', white = false) {
  const c = document.createElement('canvas'), d = devicePixelRatio || 1, g = c.getContext('2d');
  c.className = 'print'; c.width = Math.round(w * d); c.height = Math.round(hh * d); c.style.cssText = `width:${w}px;height:${hh}px`; g.setTransform(d, 0, 0, d, 0, 0);
  printSheet(g, { x: 0, y: 0, z, W: w, H: hh, pw, ph, on: 1, skip }, { ...tune.sheet, grid, white });
  return c;
}
/* The sheet itself, smaller: same paper, same print, same ink, same title block. */
export function proof(S, k, w) {
  const s = S.sheets[k], z = w / s.w, hh = s.h * z, was = [PW, PH], el = h(`<span class="proof c-${s.color}" aria-hidden="true" style="width:${w}px;height:${hh}px"><span class="scaled" style="--u:1px;--pw:${s.w};--ph:${s.h};--thin:${(0.95 / z).toFixed(2)};transform:scale(${z})"></span></span>`), st = stampFor(S, k);
  setPaper(s.w, s.h, 640); el.firstChild.append(makePage(s, 0), st); setPaper(...was, 640);
  st.querySelector('.sc').value = `1 : ${(Math.round((37.8 / (CM * z)) * 10) / 10).toFixed(1)}`;
  el.prepend(printed(w, hh, z, s.w, s.h, placeStamp(st, s.w, s.h), w < 560 && (w < 240 || paperOf(s) === 'crosses') ? 'none' : paperOf(s), s.color === 'white'));
  return el;
}
/* The end of a roll: its face, and one ring for every sheet wound on it. */
export function rings(n, [cx, cy]) {
  const k = Math.min(n, 6);
  return `<ellipse class="face" cx="${cx}" cy="${cy}" rx="${cx - 0.5}" ry="${cy - 0.5}"/>` + Array.from({ length: k }, (_, i) => { const f = 1 - (i + 1) / (k + 1.6); return `<ellipse cx="${cx}" cy="${cy}" rx="${(cx - 1) * f}" ry="${(cy - 1) * f}"/>`; }).join('');
}
