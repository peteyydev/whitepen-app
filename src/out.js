/* Taking everything with you: a PDF for each folder, or a picture of each sheet, in one new folder on your computer. */
import { h, popup } from './ui.js';
import { setOf } from './project.js';
import { store } from './store.js';
import { picture, pdf, png, sharp, bytes, told } from './picture.js';

let busy = false;
export function everything(app, x, y, back) {
  if (busy) return; popup(app, { of: 'export', label: 'Export all', x, y, back, byMore: !!back, items: [{ name: 'A PDF for each folder', run: () => run(app, true) }, { name: 'A picture of each sheet', run: () => run(app, false) }] });
}
async function run(app, asPdf) {
  const L = store.books.map((b) => ({ S: setOf(b), name: b.name || 'Untitled' })).map((x) => ({ ...x, on: x.S.sheets.map((s, k) => k).filter((k) => x.S.sheets[k].pages[0].length) })).filter((x) => x.on.length);
  if (!L.length) return app.say('There is nothing drawn yet.'); if (busy) return; busy = true;
  const all = asPdf ? L.length : L.reduce((a, x) => a + x.on.length, 0), used = new Map(), out = window.whitepen; let n = 0, note;
  /* Two folders can have one name. */
  const own = (t) => { const k = t.toLowerCase(), i = (used.get(k) || 0) + 1; used.set(k, i); return i > 1 ? `${t} ${i}` : t; };
  const step = () => { n++; if (!note?.isConnected) { app.root.querySelectorAll('.toast').forEach((t) => t.remove()); note = h('<div class="toast" role="status"><span class="num"></span></div>'); app.root.append(note); } note.firstChild.textContent = `Saving ${n} of ${all}…`; };
  try {
    const at = told(await out.pickDir(`Whitepen, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`)); if (at.canceled) return;
    for (const { S, name, on } of L) {
      const t = own(name), white = (k) => S.sheets[k].color === 'white'; if (asPdf) { step(); told(await out.writeOut(`${t}.pdf`, await bytes(await pdf(app.root, S, on, { white, title: name })))); continue; }
      for (const k of on) { step(); const c = await picture(app.root, S, k, { scale: sharp(S.sheets[k]), white: white(k) }), d = await png(c); c.width = 0; told(await out.writeOut(`Sheet ${k + 1}.png`, await bytes(d), t)); }
    }
    app.say(`${all} ${asPdf ? (all === 1 ? 'PDF' : 'PDFs') : all === 1 ? 'picture' : 'pictures'} saved in “${at.name}”.`);
  } catch (e) { console.error(e); app.say(`That stopped part of the way. ${e.said ? e.message : ''}`.trim()); }
  finally { busy = false; note?.remove(); }
}
