/* Shortcuts: every key, on a card over the desk. */
import { h, sendOff, caps, aside, ICON, CROSS } from './ui.js';

const TOOLS = [['Select', ['V'], 'select'], ['Text', ['T'], 'text'], ['Pen', ['P'], 'pen'], ['Eraser', ['E'], 'eraser'], ['Line', ['L'], 'line'], ['Arrow', ['A'], 'arrow'], ['Rectangle', ['R'], 'rect'], ['Diamond', ['D'], 'diamond'], ['Ellipse', ['O'], 'ellipse'], ['Picture', ['I'], 'image']];
const EDIT = [['Undo, redo', ['⌘Z', '⇧⌘Z']], ['Copy, paste', ['⌘C', '⌘V']], ['Pick everything', ['⌘A']], ['Duplicate', ['⌘D']], ['Keep together', ['⌘G']], ['To the front, to the back', ['⌘]', '⌘[']], ['Thicker, thinner', ['W', '⇧W']], ['Solid, dashed, centre line', ['K']], ['Shading', ['H']], ['Write in it', ['↩']], ['Add one, joined on', ['⌘→']]];
const SHEETS = [['New sheet', ['N']], ['One back, one on', ['[', ']']], ['All the sheets', ['G']], ['Paper and colour', ['B']], ['Send a copy', ['⇧⌘E']]];
const VIEW = [['Zoom in, zoom out', ['+', '−']], ['See the whole sheet', ['F']], ['Lights off', ['⇧D']], ['Settings', ['⌘,']], ['Shortcuts', ['?']]];
const TIPS = [['Pen', 'Hold still at the end to tidy a shape.'], ['Text', 'Start a line with [ ] for a tick box.'], ['Eraser', 'Press E twice to rub out only what you touch.']];
const list = (name, L) => `<section><h3>${name}</h3><ul>${L.map(([n, k, pic]) => `<li>${pic ? ICON[pic] : ''}<span>${n}</span>${caps(k)}</li>`).join('')}</ul></section>`;

export class Key {
  constructor(app) {
    this.app = app; this.by = document.activeElement?.closest?.('.strap button'); app.root.dataset.flash = ''; clearTimeout(app.flash);
    this.root = h(`<div class="press notes"><div class="slab" role="dialog" aria-modal="true" aria-labelledby="key-t" tabindex="-1">
      <header><div><h2 id="key-t">Shortcuts</h2><p>Hold ? for a quick look. Press it to keep this open.</p></div><button type="button" class="x" aria-label="Close">${CROSS}</button></header>
      <div class="lists"><div>${list('Tools', TOOLS)}</div><div>${list('Editing', EDIT)}</div><div>${list('Sheets', SHEETS)}${list('View', VIEW)}</div></div>
      <dl>${TIPS.map(([n, s]) => `<div><dt>${n}</dt><dd>${s}</dd></div>`).join('')}</dl></div></div>`);
    this.x = this.root.querySelector('.x'); this.x.onclick = () => app.keyTo(false); aside(this.root, () => app.keyTo(false));
    app.root.append(this.root); this.root.firstChild.focus({ preventScroll: true });
  }
  /* There is one button on the card, so Tab goes to it and no further. */
  stay() { this.x.focus({ preventScroll: true }); }
  end() { if (this.root.contains(document.activeElement)) { document.activeElement.blur(); this.by?.focus({ preventScroll: true }); } sendOff(this.root); }
}
