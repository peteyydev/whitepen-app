/* Reading a PDF, a page at a time. The reader is only fetched the first time you bring one in, and it is in the app, so nothing goes anywhere. */
import { uid } from './store.js';

const AT = new URL('pdf/', location.href).href; let kit = null;
/* One worker for all of them, and it is ours. Left to the library, putting one PDF away takes the worker with it, and the next one, or any still open, looks damaged. */
const reader = () => (kit ||= import('./pdf/pdf.min.mjs').then((lib) => { return { lib, worker: new lib.PDFWorker({ port: new Worker(AT + 'pdf.worker.min.mjs', { type: 'module' }) }) }; }).catch((e) => { kit = null; throw e; }));

/* What went wrong, in one word: it is locked, the password was wrong, or it cannot be read. */
const why = (e) => (e?.name === 'PasswordException' ? (e.code === 2 ? 'wrong' : 'locked') : 'bad');
export async function openPdf(file, password) {
  try {
    const { lib, worker } = await reader(), data = new Uint8Array(await file.arrayBuffer()), job = lib.getDocument({ data, password, worker, cMapUrl: AT + 'cmaps/', cMapPacked: true, standardFontDataUrl: AT + 'standard_fonts/', wasmUrl: AT + 'wasm/', iccUrl: AT + 'iccs/', useWorkerFetch: true, enableXfa: false, verbosity: 0 });
    try { const doc = await job.promise; if (!doc.numPages) throw new Error('No pages'); return { doc, n: doc.numPages, end: () => job.destroy().catch(() => {}) }; } catch (e) { job.destroy().catch(() => {}); throw e; }
  } catch (e) { return { error: why(e) }; }
}

/* One page as a picture, `long` pixels on its longer side. One at a time, so a long PDF never takes over the computer. */
let line = Promise.resolve();
/** @param {() => any} f @returns {Promise<any>} */
const next = (f) => { const p = line.then(f); line = p.catch(() => {}); return p; };
export const leafOf = (pdf, i, long, wanted = () => true) => next(async () => {
  if (!wanted()) return null;
  const p = await pdf.doc.getPage(i), v = p.getViewport({ scale: 1 }), view = p.getViewport({ scale: long / Math.max(v.width, v.height) }), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(view.width)); c.height = Math.max(1, Math.round(view.height));
  /* As it would be printed. That way it also carries on while Whitepen is behind something else. */
  try { await p.render({ canvas: c, viewport: view, intent: 'print', background: '#fff' }).promise; } finally { p.cleanup(); }
  return c;
});
export const asUrl = async (c, q = 0.92) => { const b = await new Promise((ok) => c.toBlob(ok, 'image/webp', q)); c.width = 0; if (!b) throw new Error('No picture'); return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); }); };

/* The words on a page, and where they are: across, down, wide, tall, in ten-thousandths of the page, and what it says. A page that is only a picture has none. */
export const wordsOf = (pdf, i) => next(async () => {
  try {
    const p = await pdf.doc.getPage(i), v = p.getViewport({ scale: 1 }), { items } = await p.getTextContent(), L = [], k = (n, of) => Math.round((n / of) * 1e4); let long = 0;
    for (const { str, transform: [a, b, c, d, e, f], width, height, hasEOL } of items) {
      if (str === undefined) continue; const last = L.at(-1), t = str.replace(/\0/g, '');
      if (!t.trim()) { if (last && (t || hasEOL)) last[4] = last[4].trimEnd() + (hasEOL || last[4].endsWith('\n') ? '\n' : ' '); continue; }
      /* Its corners, whichever way round it is written. */
      const r = Math.hypot(a, b) || 1, u = Math.hypot(c, d) || 1, tall = height || u, W = [(a / r) * width, (b / r) * width], U = [c / u, d / u], P = [[0, -0.22], [1, -0.22], [0, 0.82], [1, 0.82]].map(([s, h]) => v.convertToViewportPoint(e + W[0] * s + U[0] * tall * h, f + W[1] * s + U[1] * tall * h)), X = P.map((q) => q[0]), Y = P.map((q) => q[1]), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y;
      if (x > v.width || y > v.height || x + w < 0 || y + h < 0) continue; if ((long += t.length) > 6e4) break;
      L.push([k(x, v.width), k(y, v.height), k(w, v.width), k(h, v.height), t + (hasEOL ? '\n' : '')]);
    }
    return L.length ? L : null;
  } catch (e) { console.warn(e); return null; }
});

/* Mostly paper with writing on it, so it can be printed on your sheet the way a blueprint is. A photo or a dark slide is left as it looks. */
export function papery(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, all = 0;
  for (let i = 0; i < d.length; i += 4 * 7) { all++; if (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722 > 205) n++; } return n / all > 0.6;
}

/* A quarter turn, clockwise. */
export function turned(im) {
  const w = im.naturalWidth, h = im.naturalHeight, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = h; c.height = w; g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, 0); return c;
}

/* On the left of the sheet, with the rest of it left for you, and clear of the title block and the scale. */
export const LONG = 2400, ROOM = { x: 150, y: 70, w: 1800, h: 1040 };
export function placed(src, w, h, o) {
  const k = Math.min(ROOM.h / h, ROOM.w / w); return { id: uid(), type: 'image', src, w: Math.round(w * k), h: Math.round(h * k), x: ROOM.x, y: Math.round(ROOM.y + (ROOM.h - h * k) / 2), seed: 7, ...o };
}
/* “lease_2026.pdf” is called “lease 2026”. */
export const titled = (name) => name.replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim() || 'PDF';
const short = (s) => (s.length > 32 ? s.slice(0, 31).trimEnd() + '…' : s);
export const pageName = (name, i, n) => (n > 1 ? `${short(titled(name))}, page ${i}` : short(titled(name)));
