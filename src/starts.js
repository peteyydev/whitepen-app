/* How a new sheet can start: blank, or with something already drawn on it. A card over the desk shows each one on the folder's own paper. */
import { h, ime, sendOff, aside, CROSS } from './ui.js';
import { esc } from './page.js';
import { COLORS } from './store.js';
import { setOf } from './project.js';
import { PAPERS, corner, paperOf, ruled } from './paper.js';
import { SHEET } from './content.js';
import { column } from './ties.js';
import { mk } from './more.js';

const W0 = SHEET.w, H0 = SHEET.h;
const R = (x, y, w, hh) => mk('rect', x, y, { w, h: hh }), O = (x, y, w, hh) => mk('ellipse', x, y, { w, h: hh }), Ln = (x, y, x2, y2) => mk('line', x, y, { pts: [[0, 0], [x2 - x, y2 - y]] }), Tx = (x, y, text, w, size = 'head') => mk('text', x, y, { text, w, size });
/* A shape with a word in the middle of it, the way you would write one there. */
const In = (s, text, size = 'note') => { const w = column(s), tall = size === 'head' ? 54 : 40; return [s, mk('text', s.x + (s.w - w) / 2, s.y + s.h / 2 - tall / 2, { text, w, size, in: s.id })]; };
const arc = (cx, cy, r, a0, a1) => { const p = []; for (let i = 0; i <= 12; i++) { const a = a0 + ((a1 - a0) * i) / 12; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return mk('pen', p[0][0], p[0][1], { pts: p.map(([a, c]) => [a - p[0][0], c - p[0][1]]) }); };
const X0 = 130, X1 = W0 - 130, Y0 = 130, Y1 = H0 - 250, cols = (n) => Array.from({ length: n }, (_, i) => X0 + ((X1 - X0) * i) / n);
/** @type {[string, string, () => any[]][]} */
const STARTS = [
  ['Blank', 'Just the paper', () => []],
  ['Week plan', 'Seven days side by side', () => [R(X0, Y0, X1 - X0, Y1 - Y0), Ln(X0, Y0 + 110, X1, Y0 + 110), ...cols(7).slice(1).map((x) => Ln(x, Y0, x, Y1)), ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d, i) => Tx(cols(7)[i] + 26, Y0 + 22, d, 300, 'note'))]],
  ['Floor plan', 'Rooms, doors and windows', () => [R(260, Y0, 1500, Y1 - Y0), Ln(980, Y0, 980, 560), Ln(260, 560, 760, 560), Ln(1060, 560, 1760, 560), Ln(980, 760, 980, Y1), arc(760, 560, 200, -Math.PI / 2, 0), arc(1060, 560, 200, Math.PI, Math.PI * 1.5), Ln(460, Y0 - 14, 720, Y0 - 14), Ln(1240, Y0 - 14, 1500, Y0 - 14), Tx(320, 200, 'Kitchen', 400), Tx(1060, 200, 'Living room', 500), Tx(320, 640, 'Bedroom', 400), Tx(1060, 640, 'Bath', 400)]],
  ['Mind map', 'One idea in the middle', () => { const cx = W0 / 2, cy = 560, out = In(O(cx - 280, cy - 120, 560, 240), 'the idea', 'head'), words = ['where', 'cost', 'when', 'who', 'why', 'how']; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6, x = cx + Math.cos(a) * 820, y = cy + Math.sin(a) * 380; out.push(...In(O(x - 190, y - 80, 380, 160), words[i]), Ln(cx + Math.cos(a) * 290, cy + Math.sin(a) * 125, x - Math.cos(a) * 195, y - Math.sin(a) * 85)); } return out; }],
  ['Storyboard', 'Six frames to fill', () => [0, 1, 2].flatMap((c) => [0, 1].flatMap((r) => { const x = X0 + c * 830, y = Y0 + r * 460; return [R(x, y, 760, 330), Ln(x, y + 390, x + 520, y + 390)]; }))],
  ['Bible study', 'The verse, then your notes', () => [Tx(X0, Y0 - 10, 'Verse', 400), ...[0, 1, 2].map((i) => Ln(X0, Y0 + 130 + i * 80, X1, Y0 + 130 + i * 80)), R(X0, 520, 1000, Y1 - 520), Tx(X0 + 30, 540, 'What it says', 600, 'note'), Tx(1240, 500, 'What it means to me', 800, 'note'), ...[0, 1, 2, 3, 4].map((i) => Ln(1240, 600 + i * 80, X1, 600 + i * 80))]],
  ['To do board', 'To do, doing, done', () => /** @type {[string, number][]} */ ([['To do', 3], ['Doing', 2], ['Done', 1]]).flatMap(([t, n], c) => { const x = X0 + c * 850; return [Tx(x, Y0 - 10, t, 400), ...Array.from({ length: n }, (_, i) => R(x, Y0 + 120 + i * 200, 760, 150))]; })],
  ['Cornell notes', 'Cues, notes, summary', () => [Tx(X0, Y0 - 20, 'Topic', 400), Ln(X0, Y0 + 80, X1, Y0 + 80), Ln(700, Y0 + 80, 700, 820), Ln(X0, 820, X1, 820), Tx(X0 + 20, Y0 + 110, 'Cues', 300, 'note'), Tx(730, Y0 + 110, 'Notes', 300, 'note'), ...[0, 1, 2].map((i) => Ln(X0 + 20, 370 + i * 110, [620, 510, 590][i], 370 + i * 110)), ...[0, 1, 2, 3].map((i) => Ln(730, 370 + i * 110, X1 - [40, 260, 90, 620][i], 370 + i * 110)), Tx(X0 + 20, 850, 'Summary', 400, 'note')]],
];
/* Each one drawn small, by hand rather than shrunk, so you can read it. In the same order. */
const t = (x, y, s, w, mid) => `<text x="${x}" y="${y}" font-size="${s}"${mid ? ' text-anchor="middle"' : ''}>${w}</text>`, p = (d, w = 1.5) => `<path d="${d}" stroke-width="${w}"/>`, el = (x, y, rx, ry, w) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" stroke-width="${w}"/>`, box = (x, y, w, hh) => `M${x} ${y}h${w}v${hh}h${-w}z`;
const SMALL = [
  '',
  p(box(20, 20, 210, 126)) + p('M20 38h210M50 20v126M80 20v126M110 20v126M140 20v126M170 20v126M200 20v126', 1.2) + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => t(35 + i * 30, 33, 9, d, 1)).join(''),
  p('M28 24h54M106 24h60M190 24h32v118H28V24M128 24v44M128 100v42M28 82h52M176 82h46M104 82h24v18') + p('M82 21.5h24v5H82zM166 21.5h24v5h-24zM82 24h24M166 24h24', 1) + p('M80 82v24a24 24 0 0 0 24-24M176 82V58a24 24 0 0 0-24 24M152 82h-24', 1.1) + t(74, 56, 10, 'Kitchen', 1) + t(192, 50, 10, 'Living', 1) + t(60, 124, 10, 'Bed', 1) + t(188, 118, 10, 'Bath', 1),
  el(125, 83, 36, 18, 1.5) + p('M97 71L70 50M125 65V39M153 71l27-21M97 95l-27 21M125 101v26M153 95l27 21', 1.2) + /** @type {[string, number, number][]} */ ([['who', 52, 40], ['why', 125, 28], ['how', 198, 40], ['when', 52, 126], ['cost', 125, 138], ['where', 198, 126]]).map(([w, x, y]) => el(x, y, 24, 11, 1.2) + t(x, y + 3, 9, w, 1)).join('') + t(125, 87, 11, 'the idea', 1),
  p([20, 94, 168].map((x) => box(x, 20, 62, 42) + box(x, 86, 62, 42)).join('')) + p([20, 94, 168].map((x) => `M${x} 71h44M${x} 137h44`).join(''), 1.1),
  p('M20 40h210M20 52h210M20 64h210', 1.1) + p(box(20, 78, 92, 66)) + p([96, 108, 120, 132, 144].map((y) => `M126 ${y}h104`).join(''), 1.1) + t(20, 31, 12, 'Verse') + t(27, 92, 10, 'What it says') + t(126, 88, 10, 'What it means to me'),
  p([40, 76, 112].map((y) => box(20, y, 62, 28)).join('') + box(94, 40, 62, 28) + box(94, 76, 62, 28) + box(168, 40, 62, 28)) + t(20, 32, 12, 'To do') + t(94, 32, 12, 'Doing') + t(168, 32, 12, 'Done'),
  p('M20 38h210M86 38v80M20 118h210') + `<g opacity=".75">${p('M96 68h126M96 80h112M96 92h122M96 104h84M28 68h42M28 80h34M28 92h40', 1.1)}</g>` + t(20, 31, 12, 'Topic') + t(27, 54, 10, 'Cues') + t(95, 54, 10, 'Notes') + t(27, 134, 10, 'Summary'),
];
const small = (i, paper) => `<svg class="small" viewBox="0 0 250 166" fill="none" aria-hidden="true">${ruled(paper)}<path class="f" d="M7 7h236v152H7z"/>${SMALL[i]}</svg>`;

/* Opened with N or + while drawing, or from a folder at home. N again is a blank sheet. */
/** @param {any} app @param {any} b @param {(els: any) => void} pick @param {() => void} [change] */
export function starters(app, b, pick, change) {
  app.starting?.();
  const S = setOf(b), base = S.sheets[S.at] || S.sheets[0], paper = paperOf(base), name = b.name || 'Untitled', back = document.activeElement;
  const ov = h(`<div class="press starters"><div class="slab" role="dialog" aria-modal="true" aria-labelledby="st-t" tabindex="-1">
    <header><div><h2 id="st-t" title="${esc(name)}">New sheet in ${esc(name)}</h2><p>Start blank, or with something already drawn on it.</p></div><button type="button" class="x" data-act="close" aria-label="Close">${CROSS}</button></header>
    <ul class="st c-${base.color}">${STARTS.map(([n, sub], i) => `<li><button type="button" data-st="${i}">${small(i, paper)}<b>${n}</b><span>${sub}</span></button></li>`).join('')}</ul>
    <footer><span class="chit c-${base.color}">${corner(paper)}</span><p>Every sheet starts on ${name.length > 24 ? 'this folder’s' : `${esc(name)}${/s$/i.test(name) ? '’' : '’s'}`} paper, ${COLORS[base.color].toLowerCase()} ${paper === 'none' ? 'and plain' : paper === 'iso' ? 'with an isometric grid' : `with ${paper === 'grid' ? 'a grid' : PAPERS[paper].toLowerCase()}`}.</p><button type="button" class="link" data-act="change">Change</button><p class="again">Press N again to start blank</p></footer></div></div>`);
  const add = app.strap.querySelector('[data-do="add"]'); if (app.book) add?.setAttribute('aria-expanded', 'true');
  const close = app.starting = () => { app.starting = null; add?.removeAttribute('aria-expanded'); sendOff(ov); if (ov.contains(document.activeElement) || document.activeElement === document.body) { document.activeElement?.blur?.(); if (back?.isConnected) back.focus?.({ preventScroll: true }); } };
  aside(ov, close);
  ov.onclick = (e) => { const c = e.target.closest('button'); if (!c) return; close(); if (c.dataset.st) pick(STARTS[+c.dataset.st][2]()); else if (c.dataset.act === 'change') change?.(); };
  ov.onkeydown = (e) => {
    e.stopPropagation(); if (ime(e)) return; app.root.dataset.keyed = '';
    const k = e.key.toLowerCase(), L = [...ov.querySelectorAll('[data-st]')], i = L.indexOf(document.activeElement);
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === 'escape') { e.preventDefault(); close(); } else if (k === 'n') { e.preventDefault(); if (e.repeat) return; close(); pick([]); }
    else if (/^arrow/.test(k)) { e.preventDefault(); const row = L.filter((n) => n.offsetTop === L[0].offsetTop).length, to = i < 0 ? 0 : i + { arrowleft: -1, arrowright: 1, arrowup: -row, arrowdown: row }[k]; L[to]?.focus(); }
    else if (k === 'tab') { const f = [...ov.querySelectorAll('button')], j = f.indexOf(document.activeElement); e.preventDefault(); f[(j + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
  };
  app.root.append(ov); ov.querySelector('[data-st]').focus({ preventScroll: true });
}
