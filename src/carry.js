/* Putting folders in an order of your own. It is the same hand that sorts sheets: what you pick up stays under the pointer, and the others make room. */
import { Sort } from './sort.js';
import { store, bookById } from './store.js';

export class Carry extends Sort {
  can(e) { const li = e.target.closest('.folders > li[data-book]'); return li && e.target.closest('.open, .hit') && !this.app.book && !this.app.act && this.all().length > 1 ? li : null; }
  grip(li) { return li.querySelector('.open'); }
  all() { return [...this.over.querySelectorAll('.folders > li')]; }
  /* Pinned ones keep the front, so each kind only ever changes places with its own. */
  cards() { const p = this.li || this.turn; return this.all().filter((n) => !p || 'pin' in n.dataset === 'pin' in p.dataset); }
  lift(m) { this.whole = this.all(); this.app.home.unfan(true); super.lift(m); }
  label() {}
  keep(li) {
    const L = this.all().map((n) => bookById(n.dataset.book)), i = L.indexOf(bookById(li.dataset.book));
    store.books = L; store.sort = 'own'; this.app.home.sorted(); store.touch?.(); this.live.textContent = `${L[i].name} is now number ${i + 1} of ${L.length}`;
  }
  drop() { const { li } = this; if (this.all().every((n, k) => n === this.whole[k])) return this.land(); this.keep(li); this.land(); }
  cancel() { if (!this.li) return false; this.make(() => this.li.parentElement.append(...this.whole)); this.follow(); this.land(); return true; }
  step(li, d) { this.turn = li; this.whole = null; super.step(li, d); this.turn = null; }
}
