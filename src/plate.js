/* The tools: a small white card that floats over the desk. Thin pictures, no letters; each says its key when you rest on it. */
import { TOOLS, ONCE } from './editor.js';
import { h, ICON } from './ui.js';

const MORE = { pen: 'Hold still at the end to tidy a shape', eraser: 'Press E twice to take only what it touches' };

export function plate(app) {
  const btn = (id) => {
    const [, name, k] = TOOLS.find((t) => t[0] === id), more = ONCE.includes(id) ? `Press ${k} twice to keep it` : MORE[id];
    return `<button type="button" data-t="${id}" aria-pressed="${app.editor.tool === id}" aria-label="${name}" aria-keyshortcuts="${k}">${ICON[id]}<kbd class="tip" aria-hidden="true">${name}<b>${k}</b>${more ? `<small>${more}</small>` : ''}</kbd></button>`;
  };
  const n = h(`<div class="tools toolcard" role="toolbar" aria-label="Tools"><div class="lot">${btn('select')}${btn('text')}</div><div class="lot">${btn('pen')}${btn('eraser')}</div><div class="lot">${['line', 'arrow', 'rect', 'diamond', 'ellipse', 'image'].map(btn).join('')}</div></div>`);
  n.addEventListener('pointerdown', (e) => e.preventDefault());
  n.onclick = (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; app.editor.choose(b.dataset.t); };
  return n;
}

/* Undo and redo, in their own corner, and the zoom in the other. */
const mac = /mac/i.test(navigator.userAgent), U = mac ? '⌘Z' : 'Ctrl Z', R = mac ? '⇧⌘Z' : 'Ctrl Y';
export function corners(app) {
  const steps = h(`<div class="tools undos" role="group" aria-label="Undo and redo"><button type="button" class="undo" aria-label="Undo" aria-keyshortcuts="${mac ? 'Meta+Z' : 'Control+Z'}">${ICON.undo}<kbd class="tip" aria-hidden="true">Undo<b>${U}</b></kbd></button><button type="button" class="redo" aria-label="Redo" aria-keyshortcuts="${mac ? 'Meta+Shift+Z' : 'Control+Y'}">${ICON.redo}<kbd class="tip" aria-hidden="true">Redo<b>${R}</b></kbd></button></div>`);
  const zoom = h(`<div class="tools zooms" role="group" aria-label="Zoom"><button type="button" data-z="out" aria-label="Zoom out" aria-keyshortcuts="-"><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 10h10"/></svg><kbd class="tip" aria-hidden="true">Zoom out<b>−</b></kbd></button><button type="button" class="fit" data-z="fit" aria-label="See the whole sheet" aria-keyshortcuts="F"><span class="zf">Fit</span><output class="zr"></output><kbd class="tip" aria-hidden="true">See the whole sheet<b>F</b></kbd></button><button type="button" data-z="in" aria-label="Zoom in" aria-keyshortcuts="+"><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5 10h10M10 5v10"/></svg><kbd class="tip" aria-hidden="true">Zoom in<b>+</b></kbd></button></div>`);
  for (const n of [steps, zoom]) n.addEventListener('pointerdown', (e) => e.preventDefault());
  steps.onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) app.editor.undo(b.matches('.redo') ? 1 : -1); };
  zoom.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const z = b.dataset.z; if (z === 'fit') app.fit(); else app.zoomBy(z === 'in'); };
  return [steps, zoom];
}
