/* The bar along the top of a sheet: a flat strip of whatever paper you are working on. */
import { h } from './ui.js';
import { esc } from './page.js';
import { caption } from './project.js';

export const BAR = 48;

const draw = (d, w = 18, hh = 18) => `<svg class="ico" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" aria-hidden="true"><path d="${d}"/></svg>`;
const PIC = { back: draw('M7 1 2 6l5 5', 9, 12), all: draw('M1.500 3.500h6v4h-6zM10.500 3.500h6v4h-6zM1.500 10.500h6v4h-6zM10.500 10.500h6v4h-6z'), lamp: draw('M9 1v4M6 5h6l4 7H2ZM7 14.500h4'), whole: draw('M1.500 6V2.500H5M13 2.500h3.500V6M16.500 12v3.500H13M5 15.500H1.500V12'), paper: draw('M1.500 3.500h15v11h-15zM5 7h.01M9 7h.01M13 7h.01M5 11h.01M9 11h.01M13 11h.01'), send: draw('M9 11.500V2M5.500 5.200 9 1.700l3.500 3.500M5.500 8H3v8h12V8h-2.500'), key: '<span class="qm" aria-hidden="true">?</span>' };
/* A picture says what it is, and its key, when you rest on it. */
const icon = (act, name, k, pic) => `<button type="button" class="cell key" data-do="${act}" data-tip-side="bottom" aria-label="${name}" aria-keyshortcuts="${k}">${pic}<kbd class="tip" aria-hidden="true">${name} <b>${k}</b></kbd></button>`;

export function strap() {
  return h(`<div class="strap">
    <button type="button" class="cell back" data-do="shelf">${PIC.back}<span>Folders</span></button>
    <div class="whose"><button type="button" class="cell"></button></div>
    <div class="nums" role="group" aria-label="Sheets"></div>
    ${icon('all', 'All sheets', 'G', PIC.all)}
    <span class="gap"></span>
    <button type="button" class="cell key wide" data-do="whole" data-tip-side="bottom" aria-label="See the whole sheet" aria-keyshortcuts="F">${PIC.whole}<output class="near"></output><kbd class="tip" aria-hidden="true">See the whole sheet <b>F</b></kbd></button>
    ${icon('send', 'Send a copy', /mac/i.test(navigator.userAgent) ? '⇧⌘E' : 'Ctrl Shift E', PIC.send)}
    ${icon('paper', 'Paper and colour', 'B', PIC.paper)}
    ${icon('key', 'Shortcuts', '?', PIC.key)}
    ${icon('lights', 'Lights', '⇧D', PIC.lamp)}
  </div>`);
}
/* Sheet numbers. When there are too many to fit, the ones around you stay and the last cell opens the overview. */
export function numbers(el, S, room) {
  const n = S.sheets.length, max = Math.max(3, Math.floor(room / 38) - 2), few = n <= max, a = few ? 0 : Math.max(0, Math.min(S.at - (max >> 1), n - max)), L = Array.from({ length: few ? n : max }, (_, i) => a + i);
  /* With room to spare, each number carries its sheet's name too. */
  el.toggleAttribute('data-named', few && n <= 6 && room >= n * 104);
  el.innerHTML = '<span class="track">' + L.map((k) => `<button type="button" class="cell" data-k="${k}" title="${esc(caption(S.sheets[k]))}" aria-label="Sheet ${k + 1}, ${esc(caption(S.sheets[k]))}"${k === S.at ? ' aria-current="true"' : ''}><b>${k + 1}</b><span class="sn">${esc(caption(S.sheets[k]))}</span></button>`).join('') +
    (few ? '' : `<button type="button" class="cell" data-do="all" aria-label="All ${n} sheets">of ${n}</button>`) + '</span>' +
    '<button type="button" class="cell" data-do="add" aria-label="New sheet" data-tip-side="bottom" aria-keyshortcuts="N"><svg viewBox="0 0 12 12" width="12" height="12" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 0v12M0 6h12"/></svg><kbd class="tip" aria-hidden="true">New sheet <b>N</b></kbd></button>';
}
