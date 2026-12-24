import { bare } from './boxes.js';

/* The sheet being drawn on. */
export let PW = 720, PH = 960, WRAP = 1e6;
export const setPaper = (w = 720, h = 960, wrap = 1e6) => { PW = w; PH = h; WRAP = wrap; };
/* Notes past the edge of a narrower page are kept, just not drawn. */
export const onPage = (el) => el.x < PW - 8;
/* What a sheet can be. White has to be easy to read on every one of them, so there is no yellow and nothing pale. */
const TINTS = { blue: 'Blue', purple: 'Purple', pink: 'Pink', red: 'Red', rust: 'Rust', green: 'Green', teal: 'Teal', black: 'Black' };
/* And white paper with blue ink, the way a print comes back. */
export const COLORS = { ...TINTS, white: 'White' };

/* Live numbers. The control panel writes here (and to CSS variables). */
export const tune = { speed: 1, unfold: 820, bar: 'template', stay: 'auto', hold: 450, pace: 1.2, back: 0.6, away: 0.3, sheet: { marks: 'frame', gap: 2, strength: 0.26, wash: 0.5, seed: 4 } };

/* Lettering comes in four heights, each about 1.4 times the one before, the way drawing standards step theirs. */
export const SIZES = { small: 0.71, note: 1, head: 1.41, huge: 2 };
/* Lettering has four set heights, and any other you stretch it to: that one is kept in `k`, and `size` is then the set height nearest to it. */
export const heightOf = (el) => el.k || SIZES[el.size];
export const setHeight = (el, k) => {
  const N = Object.keys(SIZES), at = N.find((n) => Math.abs(k / SIZES[n] - 1) < 0.025);
  if (at) { delete el.k; el.size = at; } else { el.k = Math.round(k * 1000) / 1000; el.size = N.sort((m, n) => Math.abs(Math.log(SIZES[m] / k)) - Math.abs(Math.log(SIZES[n] / k)))[0]; }
  return heightOf(el);
};
/* Lines sit closer together as the lettering grows, without a jump on the way. */
export const leading = (k) => (k <= 1 ? 1.42 : k <= 1.41 ? 1.42 - ((k - 1) / 0.41) * 0.17 : k <= 2 ? 1.25 - ((k - 1.41) / 0.59) * 0.07 : Math.max(1.1, 1.18 - (k - 2) * 0.02));
export const SIZE_NAME = { small: 'Small', note: 'Medium', head: 'Large', huge: 'Extra large' };
export const uid = () => Math.random().toString(36).slice(2, 9);
export const reduced = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* `sort` is how folders are put in order: by when you last opened them, by name, or the way you put them. */
export const store = { books: [], history: new Map(), sort: 'last' };

export function addBook(name, color) {
  const b = { id: uid(), name: name.trim() || 'Untitled', color, when: 'Just now', at: 0, seen: Date.now(), pages: [[], []] };
  store.books.unshift(b);
  return b;
}
export const removeBook = (id) => { store.books = store.books.filter((b) => b.id !== id); };
export const bookById = (id) => store.books.find((b) => b.id === id);
/* What a sheet is about: its first heading, else its first line. */
const HEAD = (e) => heightOf(e) > 1.2;
export function titleOf(b, s) {
  const all = [...(b.pages[s * 2] || []), ...(b.pages[s * 2 + 1] || [])], t = all.filter((e) => e.type === 'text'), own = all.find((e) => e.type === 'image' && typeof e.name === 'string' && e.name)?.name;
  /* A page out of a PDF keeps its own name, unless you give the sheet a heading. */
  if (own && !t.some(HEAD)) return own;
  const line = bare([...t].sort((a, b) => (HEAD(b) ? heightOf(b) : 0) - (HEAD(a) ? heightOf(a) : 0))[0]?.text.split('\n')[0] || '');
  const c = line === line.toUpperCase() ? line.charAt(0) + line.slice(1).toLowerCase() : line;
  return c.length > 46 ? c.slice(0, 44).trimEnd() + '…' : c;
}

/* A picture is far bigger than anything drawn on it, so undo keeps each one once, however many steps it is in. */
const held = [], heldAt = new Map();
const thin = (json) => json.replace(/"src":"(data:[^"]*)"/g, (_, d) => { if (!heldAt.has(d)) heldAt.set(d, held.push(d) - 1); return `"src":"#${heldAt.get(d)}"`; });
const whole = (json) => json.replace(/"src":"#(\d+)"/g, (_, n) => `"src":"${held[n]}"`);
/* Undo is per book: each entry is one page before and after. */
export function commit(book, i, before) {
  const after = JSON.stringify(book.pages[i]);
  if (after === before) return;
  const h = store.history.get(book.id) || { past: [], future: [] };
  h.past.push({ i, before: thin(before), after: thin(after) });
  h.future = [];
  book.t = Date.now(); store.history.set(book.id, h); store.touch?.();
}
export function undo(book, dir) {
  const h = store.history.get(book.id);
  const [from, to] = dir < 0 ? [h?.past, h?.future] : [h?.future, h?.past];
  const step = from?.pop();
  if (!step) return null;
  book.pages[step.i] = JSON.parse(whole(dir < 0 ? step.before : step.after));
  to.push(step); store.touch?.();
  return step.i;
}
export const past = (book) => { const h = store.history.get(book.id); return [h?.past.length || 0, h?.future.length || 0]; };
