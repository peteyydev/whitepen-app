import rough from 'roughjs';
import { PW, PH, WRAP, onPage, leading } from './store.js';
import { broken, hatch, loop } from './lines.js';

const gen = rough.generator();
const cache = new Map();
const rnd = (v) => Math.round(v * 10) / 10;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* Same generator Excalidraw uses, drawn as one pass so it reads as one pen. */
const opt = (seed, roughness = 1) => ({ seed, roughness, bowing: 1.1, disableMultiStroke: true, preserveVertices: true });
const toD = (drawable) => gen.toPaths(drawable).map((p) => p.d).join(' ');

export function smooth(pts) {
  if (pts.length < 2) return `M${rnd(pts[0][0])} ${rnd(pts[0][1])} l.1 .1`;
  let d = `M${rnd(pts[0][0])} ${rnd(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    d += ` Q${rnd(x)} ${rnd(y)} ${rnd((x + nx) / 2)} ${rnd((y + ny) / 2)}`;
  }
  const e = pts[pts.length - 1];
  return d + ` L${rnd(e[0])} ${rnd(e[1])}`;
}

function build(el) {
  const s = el.seed || 1;
  /* Only the shaft of an arrow is broken into dashes. Its head stays whole. */
  if (el.line) return broken(el.type === 'ellipse' ? loop(el.w, el.h, s) : build({ ...el, line: null, type: el.type === 'arrow' ? 'line' : el.type }), el.line, el.nib) + (el.type === 'arrow' ? headOf(el, s) : '');
  if (el.type === 'rect') return toD(gen.rectangle(0, 0, el.w, el.h, opt(s)));
  if (el.type === 'diamond') return toD(gen.polygon([[el.w / 2, 0], [el.w, el.h / 2], [el.w / 2, el.h], [0, el.h / 2]], opt(s)));
  if (el.type === 'ellipse') return toD(gen.ellipse(el.w / 2, el.h / 2, el.w, el.h, { ...opt(s, 0.8), preserveVertices: false }));
  if (el.type === 'pen') return smooth(el.pts);
  if (el.type === 'image') return toD(gen.rectangle(0, 0, el.w, el.h, opt(s, 0.7)));
  const n = el.pts.length, [x, y] = el.pts[n - 1];
  let d = n > 2 ? toD(gen.linearPath(el.pts, opt(s))) : toD(gen.line(0, 0, x, y, opt(s)));
  return el.type === 'arrow' ? d + headOf(el, s) : d;
}
function headOf(el, s) {
  const n = el.pts.length, [x, y] = el.pts[n - 1], [px, py] = el.pts[n - 2], a = Math.atan2(y - py, x - px), len = Math.min(Math.max(18, 10 + (el.nib || 0) * 2.4), Math.hypot(x - px, y - py) / 2.4);
  return [-1, 1].map((k) => ' ' + toD(gen.line(x, y, x - len * Math.cos(a + k * 0.48), y - len * Math.sin(a + k * 0.48), opt(s + k, 0.5)))).join('');
}
export function pathOf(el) {
  const key = [el.type, el.line, el.nib, el.seed, el.w, el.h, el.pts && el.pts.join(' ')].join('|');
  if (!cache.has(key)) cache.set(key, build(el));
  return cache.get(key);
}
export function hatchOf(el) {
  const key = ['hatch', el.type, el.hatch, el.seed, el.w, el.h, el.gap].join('|');
  if (!cache.has(key)) cache.set(key, hatch(el));
  return cache.get(key);
}
/* A picture can be printed in the sheet's own ink: what was white is bare paper, and what was dark is drawn. */
export const INK = [1.116, 1.163];
export const inkwells = () => `<svg width="0" height="0" aria-hidden="true" style="position:absolute">${[['white', 1, 1, 1], ['blue', 0.141, 0.282, 0.784], ['pale', 0.706, 0.769, 1]].map(([n, r, g, b]) => `<filter id="ink-${n}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${[0.2126, 0.7152, 0.0722].map((k) => -k * INK[1]).join(' ')} 0 ${INK[0]}" result="a"/><feComposite in="a" in2="SourceAlpha" operator="in"/></filter>`).join('')}</svg>`;
/* Pages used to be made darker as they came in, and the ones that were still look it. `deep` is how dark the ink is and how light the paper, and they become black and white. Two filters say that sum between them. */
export const soundDeep = (d) => Array.isArray(d) && d.length === 2 && d.every(Number.isFinite) && d[0] >= 0 && d[1] <= 1 && d[1] - d[0] >= 0.05;
export const deepOf = (d) => (soundDeep(d) ? `--deep:brightness(${rnd4(1 / (d[1] + d[0]))}) contrast(${rnd4((d[1] + d[0]) / (d[1] - d[0]))})` : '');
const rnd4 = (n) => +n.toFixed(4);
const artOf = (el) => `<image href="${esc(el.src)}" width="${el.w}" height="${el.h}" preserveAspectRatio="xMidYMid slice"${el.ink ? ` class="blued"${el.deep ? ` style="${deepOf(el.deep)}"` : ''}` : ''}/>`;

export function pageInner(els) {
  let svg = '', txt = '';
  for (const el of els) {
    if (!onPage(el)) continue;
    if (el.type === 'text') {
      const w = el.w ? `width:calc(var(--u)*${rnd(el.w)})` : `max-width:calc(var(--u)*${rnd(Math.min(WRAP * Math.max(1, (el.k || 0) / 0.71), PW - el.x - 24))})`, tall = el.k ? `;font-size:calc(var(--u)*var(--note)*${el.k});line-height:${rnd(leading(el.k))}` : '';
      txt += `<div class="t ${el.size}${el.in ? ' mid' : ''}${el.align ? ` al-${el.align}` : ''}" data-id="${el.id}" style="left:calc(var(--u)*${rnd(el.x)});top:calc(var(--u)*${rnd(el.y)});${w}${tall}">${esc(el.text)}</div>`;
    } else {
      svg += `<g data-id="${el.id}"${el.nib ? ` style="--ink-w:${el.nib};stroke-width:${el.nib}"` : ''} transform="translate(${rnd(el.x)} ${rnd(el.y)})">${el.type === 'image' ? artOf(el) : ''}<path d="${pathOf(el)}"/>${el.hatch ? `<path class="hatch" d="${hatchOf(el)}"/>` : ''}</g>`;
    }
  }
  return `<svg class="ink" viewBox="0 0 ${PW} ${PH}" aria-hidden="true">${svg}</svg>${txt}`;
}

/* `picture` pages stand in during a turn. They use the same renderer, so the swap is invisible. */
export function makePage(book, i, { live = false } = {}) {
  const p = document.createElement('div');
  p.className = `page paper c-${book.color}`;
  p.dataset.b = book.id;
  p.dataset.i = i;
  p.dataset.side = i % 2 ? 'r' : 'l';
  if (live) p.dataset.live = '';
  else p.setAttribute('aria-hidden', 'true');
  p.innerHTML = pageInner(book.pages[i] || []);
  return p;
}
export function repaint(root, book, i) {
  root.querySelectorAll(`.page[data-b="${book.id}"][data-i="${i}"]`).forEach((p) => { p.innerHTML = pageInner(book.pages[i] || []); });
}
