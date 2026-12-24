/* Scans and photos have no words in them, only pictures of words. A Mac reads them for Find (Windows has nothing to read them with), one after another, while you get on. What it reads is kept beside the picture, so your sheets are never touched by it. */
import { store } from './store.js';
import { setOf } from './project.js';
import { disk, save, keyFor } from './save.js';
import { learned, unread } from './find.js';

const tries = new Map(); let going = false, timer = 0, tell = () => {};
/* Each picture once, however many sheets it is on. */
function wanted() {
  const L = new Map(); for (const b of store.books) for (const s of setOf(b).sheets) for (const el of s.pages[0]) if (!L.has(el.src) && coming(el)) L.set(el.src, b);
  return L;
}
/* This one, still to come. */
export const coming = (el) => !!disk.reads && el.type === 'image' && !/^(@|data:image\/svg)/.test(el.src) && (tries.get(el.src) || 0) < 2 && unread(el);
export const waiting = () => (disk.reads ? wanted().size : 0);
export const onRead = (f) => { tell = f; };
export function look() { if (!disk.reads) return; clearTimeout(timer); timer = setTimeout(run, 900); }
async function run() {
  if (going) return; going = true;
  try {
    for (let L; (L = wanted()).size;) {
      const [src, b] = L.entries().next().value; if (!await save()) break;
      const key = keyFor(src), r = key ? await disk.read(b.id, key) : { error: {} };
      if (r.error || !learned(src, r)) tries.set(src, (tries.get(src) || 0) + 1); tell();
    }
  } catch (e) { console.warn(e); } finally { going = false; }
}
