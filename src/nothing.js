/* What a page says when there is nothing on it: a small drawing, what belongs here, and the way to get it. */
import { h } from './ui.js';
import { esc } from './page.js';
import { BODY, TIP } from './pen.js';

const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
/* An empty sheet: the frame, the edge numbers' ticks, and the crosses. */
const SHEET = `<path class="x" d="${rep(16, (i) => rep(10, (j) => `M${21 + i * 13} ${20.5 + j * 13}h3m-1.5-1.5v3`))}"/><path class="f" d="M6 6h228v146H6zM${[40, 80, 120, 160, 200].map((x) => `${x} 6v8M${x} 144v8`).join('M')}M${[39.5, 79, 118.5].map((y) => `6 ${y}h8M226 ${y}h8`).join('M')}"/><path class="g" d="M14 14h212v130H14z"/>`;
const art = (inside, over = '') => `<div class="art c-blue" aria-hidden="true"><svg viewBox="0 0 240 158" width="240" height="158" fill="none">${SHEET}${inside}</svg>${over}</div>`;
const say = (x, y, size, t, mid) => `<text x="${x}" y="${y}" font-size="${size}"${mid ? ' text-anchor="middle"' : ''}>${t}</text>`;
const short = (q) => { const L = [...q]; return L.length > 9 ? L.slice(0, 7).join('').trim() + '…' : q; };

export const ART = {
  /* A clean sheet, and the pen lying on it. */
  recent: () => art(`<path class="b" d="M160 118h66v26h-66z"/><path class="g" d="M160 118h66v26h-66zM178 118v26M178 131h48"/>${say(169, 136, 13, '1', 1)}`, `<span class="lying">${BODY.replaceAll('wp-turn', 'wp-lying')}${TIP}</span>`),
  /* The place where it would have been. */
  find: (q) => art(`<path class="g" stroke-dasharray="12 3 2 3" d="M46 79h108M100 25v108"/><circle cx="100" cy="79" r="38" stroke-width="1.6" stroke-dasharray="5 5"/><path d="M127 52l17-13h10" stroke-width="1.1"/><circle class="d" cx="127" cy="52" r="1.8"/>${say(159, 43, 14, `${esc(short(q))}?`)}`),
  /* A folder that is not there, with its width written under it. */
  deleted: () => art(`<path d="M72 106V38a4 4 0 0 1 4-4h24a5 5 0 0 1 4 2l5 6h54a4 4 0 0 1 4 4v60a4 4 0 0 1-4 4H76a4 4 0 0 1-4-4zM72 54h95" stroke-width="1.6" stroke-dasharray="5 5"/><path class="g" d="M72 124h95M72 120v8M167 120v8"/>${say(119.5, 87, 14, 'empty', 1)}`),
};
export const nothing = (picture, title, text, act = '') => h(`<div class="none">${picture}<h2>${title}</h2><p>${text}</p>${act ? `<div class="act">${act}</div>` : ''}</div>`);
