/* Sending a sheet out: a card with the copy on one side and what to do with it on the other. It leaves as a PDF, a picture, or something to paste. */
import { h, sendOff, combo, aside, CROSS } from './ui.js';
import { esc } from './page.js';
import { caption, cms } from './project.js';
import { picture, pdf, png, sharp, save, bytes, told } from './picture.js';
import { COLORS } from './store.js';
import { BAR } from './bar.js';

/* A paper to choose: what it looks like, what it is called, and why you would. */
const chip = (v, name, why, on) => `<label class="chip"><input type="radio" name="paper" value="${v}"${on ? ' checked' : ''}><i class="p-${v}"></i><span><b>${name}</b><small>${why}</small></span></label>`;
/* Sheets that are not all one colour, in two of them. */
const both = (a, b) => `<label class="chip"><input type="radio" name="paper" value="own"><i class="p-mix"><i class="c-${a}"></i><i class="c-${b}"></i></i><span><b>As they are</b><small>Each its own colour</small></span></label>`;
const last = { paper: 'own', which: 'one' };

export class Send {
  constructor(app) {
    const S = app.set, list = S.sheets.map((s, i) => i).filter((i) => S.sheets[i].pages[0].length), n = list.length;
    this.app = app; this.S = S; this.k = S.at; this.list = list; this.sheet = app.book; this.by = document.activeElement?.closest?.('.strap button');
    const all = S.sheets.length, f = this.form = h(`<form class="send" role="dialog" aria-modal="true" aria-label="Send a copy">
      <div class="shown"><div class="out"></div><p></p></div>
      <div class="picks"><header><div><h2>Send a copy</h2><p title="${esc(S.b.name)}">${esc(S.b.name || 'Untitled')} · ${esc(caption(app.book))}</p></div><button type="button" class="x" aria-label="Close" data-way="close">${CROSS}</button></header>
      ${n > 1 ? `<div role="radiogroup" aria-label="Sheets"><p>Sheets</p><div class="which"><label><input type="radio" name="which" value="one"${last.which === 'one' ? ' checked' : ''}><span>This sheet</span></label><label><input type="radio" name="which" value="all"${last.which === 'all' ? ' checked' : ''}><span>All ${n}${n < all ? ' with drawings' : ''}</span></label></div></div>` : ''}
      <div role="radiogroup" aria-label="Paper"><p>Paper</p><div class="on"></div></div>
      <div class="ways"><button type="button" class="first" data-way="pdf"><span>Save as PDF</span><kbd aria-hidden="true">${combo('↩')}</kbd></button><button type="button" data-way="png"><span>Save as picture</span></button><button type="button" data-way="copy"><span>Copy picture</span><kbd aria-hidden="true">${combo('⌘C')}</kbd></button></div></div></form>`);
    f.onsubmit = (e) => e.preventDefault();
    f.onchange = (e) => { if (e.target.name === 'paper') last.paper = e.target.value; if (f.elements.which && e.target.name === 'which') { last.which = f.elements.which.value; this.chips(); } this.look(); };
    f.onclick = (e) => { const b = e.target.closest('[data-way]'); if (b) { if (b.dataset.way === 'close') this.close(); else this.go(b.dataset.way); } };
    f.onkeydown = (e) => { if (e.metaKey || e.ctrlKey) return; if (e.key === 'Tab') this.stay(e); app.root.dataset.keyed = ''; e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.close(); } if (e.key === 'Enter' && !e.target.matches('button')) { e.preventDefault(); this.go('pdf'); } };
    this.chips(); this.print(); this.names(); f.querySelector('[data-way="pdf"]').focus({ preventScroll: true });
  }
  /* Tab goes round what is on the card, and not to what is behind it. */
  stay(e) { const L = [...this.form.querySelectorAll('button:not(:disabled), input:checked')], i = L.indexOf(document.activeElement), to = i + (e.shiftKey ? -1 : 1); e.preventDefault(); L[(to + L.length) % L.length].focus(); }
  /* Each sheet goes out in its own colour, or on white. A white one goes out white unless you ask for blue. */
  chips() {
    const { sheets } = this.S, c = this.sheet.color, two = this.mixed && [...new Set(this.list.map((k) => sheets[k].color))], w = last.paper === 'white';
    this.form.querySelector('.on').innerHTML = two ? both(...two) + chip('white', 'White', 'Kind to printers', w) : c === 'white' ? chip('white', 'White', 'As it looks', last.paper !== 'blue') + chip('blue', 'Blue', 'As a blueprint', last.paper === 'blue') : chip('own', COLORS[c], 'As it looks', !w) + chip('white', 'White', 'Kind to printers', w);
    if (two && !w) this.form.elements.paper[0].checked = true;
  }
  get mixed() { return this.all && new Set(this.list.map((k) => this.S.sheets[k].color)).size > 1; }
  white(k) { const own = this.S.sheets[k].color === 'white'; return last.paper === 'white' || (own && (this.mixed || last.paper !== 'blue')); }
  get all() { return last.which === 'all' && this.list.length > 1; }
  names() { const b = this.form.querySelector('[data-way="png"]'); if (!('busy' in b.dataset)) b.firstChild.textContent = this.all ? `Save ${this.list.length} pictures` : 'Save as picture'; this.form.querySelector('[data-way="copy"]').disabled = this.all;
    const s = this.sheet; this.form.querySelector('.shown > p').textContent = this.all ? `${this.list.length} sheets, this one on top` : `Sheet ${this.k + 1} of ${this.S.sheets.length} · ${cms(s.w)} × ${cms(s.h)} cm`; }
  /* What you see is the file itself, only smaller. */
  proof(w) { const t = this.turn = {}, s = this.sheet; return picture(this.app.root, this.S, this.k, { scale: (w * Math.min(2, devicePixelRatio || 1)) / s.w, white: this.white(this.k) }).then((c) => { c.className = 'copy-of'; return this.turn === t && !this.gone ? c : null; }); }
  look() { this.names(); this.feed(); this.root.toggleAttribute('data-all', this.all); }

  /* ---- The card, over the desk ---- */
  print() {
    const { app } = this, { W, H } = app.box(); app.leaveSheet(); app.root.dataset.sending = '';
    /* Side by side where there is room, one over the other where there is not. */
    const s = this.sheet, wide = W >= 860, card = Math.min(940, W - 48), most = wide ? [card - 380 - 60, Math.min(380, H - BAR - 170)] : [card - 76, Math.max(90, H - BAR - 480)], w = Math.floor(Math.min(most[0], (most[1] * s.w) / s.h)), hh = Math.round((w * s.h) / s.w);
    this.wide = w; this.root = h('<div class="press"></div>'); this.pane = this.form.querySelector('.out'); this.pane.style.cssText = `width:${w}px;height:${hh}px`; this.form.toggleAttribute('data-tall', !wide); this.root.append(this.form); this.root.toggleAttribute('data-all', this.all); app.root.append(this.root); this.feed();
    aside(this.root, () => this.close());
  }
  /* The new one comes in over the old, so changing the paper is one sheet changing colour. */
  feed() { this.proof(this.wide).then((c) => { if (!c) return; const old = [...this.pane.children], n = h('<div class="sheet-out"></div>'); n.append(c); this.pane.append(n); setTimeout(() => old.forEach((o) => o.remove()), 240); }); }

  /* ---- Making the files ---- */
  async go(way) {
    const b = this.form.querySelector(`[data-way="${way}"]`), t = b.firstChild; if (this.busy || this.gone || b.disabled) return; const { app, S } = this, name = S.b.name || 'Untitled', all = this.all && way !== 'copy', list = all ? this.list : [this.k], white = new Map(list.map((k) => [k, this.white(k)])), was = t.textContent;
    this.busy = true; b.dataset.busy = ''; b.style.minWidth = `${b.offsetWidth}px`; b.setAttribute('aria-busy', 'true'); const slow = setTimeout(() => { t.textContent = 'Making it…'; }, 250);
    try {
      let said;
      if (way === 'copy') { app.editor.mine = false; await copyOf(app.root, S, this.k, white.get(this.k)); said = 'Copied. Paste it anywhere'; }
      else if (way === 'pdf') { const f = all ? name : `${name}, sheet ${this.k + 1}`, d = await pdf(app.root, S, list, { white: (i) => white.get(i), title: f }); if (this.gone) return; const n = await save(d, `${f}.pdf`); said = n && `Saved ${n}`; }
      else { let f; if (all && told(await window.whitepen.pickDir()).canceled) return; for (const k of list) { const c = await picture(app.root, S, k, { scale: sharp(S.sheets[k]), white: white.get(k) }), d = await png(c); c.width = 0; if (this.gone) return; f = `${name}, sheet ${k + 1}.png`; if (all) told(await window.whitepen.writeOut(f, await bytes(d))); else f = await save(d, f); } said = all ? `Saved ${list.length} pictures` : f && `Saved ${f}`; }
      if (said && !this.gone) { this.sent(); app.say(said); }
    } catch (e) { app.say(way === 'copy' ? 'That could not be copied here. Save it as a picture instead' : `That could not be saved. ${e.said ? e.message : ''}`.trim()); }
    finally { clearTimeout(slow); this.busy = false; delete b.dataset.busy; b.removeAttribute('aria-busy'); t.textContent = was; this.names(); }
  }
  /* Down to your files. Your own sheet is still here. */
  sent() { this.close(); }
  close() { if (this.gone) return; this.end(); this.app.onTool(); }
  /* Gone at once, because something else is happening: the window changed, or the project closed. */
  drop() { if (this.gone) return; this.end(); this.root.remove(); }
  end() { this.gone = true; delete this.app.root.dataset.sending; this.app.strap.querySelector('[data-do="send"]').removeAttribute('aria-expanded'); if (this.form.contains(document.activeElement)) { document.activeElement.blur(); this.by?.focus({ preventScroll: true }); } sendOff(this.root); if (this.app.sender === this) this.app.sender = null; }
}
/* The browser wants the picture promised inside the press itself, so it is handed over before it is drawn. */
export const copyOf = (host, S, k, white) => navigator.clipboard.write([new ClipboardItem({ 'image/png': picture(host, S, k, { scale: Math.min(1, sharp(S.sheets[k])) * 1.25, white }).then(png) })]);
