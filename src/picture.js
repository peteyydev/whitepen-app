/* A sheet as a file: a picture or a PDF. It is drawn again from the same strokes and the same print, not photographed off the screen. */
import { h } from './ui.js';
import { makePage, pathOf, hatchOf, INK, soundDeep } from './page.js';
import { printSheet, wash } from './sheet.js';
import { stampFor, placeStamp } from './project.js';
import { paperOf } from './paper.js';
import { CM } from './content.js';
import { tune, PW, PH, setPaper } from './store.js';

const pics = new Map();
const load = (src) => { if (!pics.has(src)) pics.set(src, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; })); return pics.get(src); };

/* A picture printed in the sheet's own ink: the darker it is, the more ink. The same sum as the filters in main.js. */
function inked(im, ink, deep) {
  const [k, w] = soundDeep(deep) ? deep : [0, 1], A = INK[0] + (INK[1] * k) / (w - k), B = INK[1] / (w - k);
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const p = g.getImageData(0, 0, c.width, c.height), d = p.data; for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.max(0, Math.min(1, A - B * (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255)) * d[i + 3];
  g.putImageData(p, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = ink; g.fillRect(0, 0, c.width, c.height); return c;
}

/* Lines of writing exactly where the browser broke them. */
export function lines(node) {
  const out = [], s = node.data, r = document.createRange(); let cur = null;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\n') { cur = null; continue; }
    r.setStart(node, i); r.setEnd(node, i + 1); const b = r.getClientRects()[0]; if (!b) continue;
    if (!cur || Math.abs(b.top - cur.top) > b.height * 0.4) out.push(cur = { top: b.top, left: b.left, right: b.right, text: '' });
    cur.text += s[i]; cur.right = Math.max(cur.right, b.right);
  }
  return out;
}

/* `scale` is pixels to a unit, and there are 32 units to a centimetre. `white` gives white paper with the blue turned into the ink. */
/** @param {any} host @param {any} S @param {number} k @param {{ scale?: number, white?: boolean, words?: any[] }} how */
export async function picture(host, S, k, { scale = 2, white = S.sheets[k].color === 'white', words } = {}) {
  const s = S.sheets[k], was = [PW, PH], c = document.createElement('canvas'); c.width = Math.round(s.w * scale); c.height = Math.round(s.h * scale);
  const g = c.getContext('2d', { alpha: false }), layer = () => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; return n; };
  /* Set out once, unseen, so every word is where it is on your sheet. */
  setPaper(s.w, s.h, 640); const box = h(`<div class="c-${s.color}" aria-hidden="true" style="position:absolute;left:0;top:0;width:${s.w}px;height:${s.h}px;visibility:hidden;pointer-events:none;--u:1px;--pw:${s.w};--ph:${s.h}"></div>`), page = makePage(s, 0), stamp = stampFor(S, k), skip = placeStamp(stamp, s.w, s.h); box.append(page, stamp); setPaper(...was, 640);
  host.append(box);
  try {
    const at = box.getBoundingClientRect(), dye = getComputedStyle(page.appendChild(h('<i style="color:var(--paper)"></i>'))).color, ink = white ? dye : '#fff', nib = parseFloat(getComputedStyle(page.querySelector('.ink')).strokeWidth) || 3.8, least = 0.85 / scale;
    const imgs = new Map(await Promise.all(s.pages[0].filter((e) => e.type === 'image').map(async (e) => [e.id, await load(e.src)])));
    g.fillStyle = white ? '#fff' : dye; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    if (!white) { const u = wash(tune.sheet.seed, tune.sheet.wash).match(/^url\((.*)\)$/)?.[1], im = u && await load(u); if (im) g.drawImage(im, 0, 0, c.width, c.height); }
    /* The print. It clears what is under its own lettering, so it needs a layer to itself. */
    const p = layer(), pg = p.getContext('2d'), z = Math.min(1, scale); pg.scale(scale / z, scale / z);
    printSheet(pg, { x: 0, y: 0, z, W: s.w * z, H: s.h * z, pw: s.w, ph: s.h, on: 1, skip }, { ...tune.sheet, grid: paperOf(s) });
    if (white) { pg.setTransform(1, 0, 0, 1, 0, 0); pg.globalCompositeOperation = 'source-in'; pg.fillStyle = ink; pg.fillRect(0, 0, p.width, p.height); }
    g.drawImage(p, 0, 0); p.width = 0;
    /* What you drew, in the order you drew it. */
    g.scale(scale, scale); g.strokeStyle = g.fillStyle = ink; g.lineCap = g.lineJoin = 'round';
    for (const e of s.pages[0]) {
      if (e.type === 'text' || e.x >= s.w - 8) continue; g.save(); g.translate(e.x, e.y); const w = Math.max(least, e.nib || nib), im = imgs.get(e.id);
      if (im) { const f = Math.max(e.w / im.naturalWidth, e.h / im.naturalHeight), a = e.w / f, b = e.h / f; g.drawImage(e.ink ? inked(im, ink, e.deep) : im, (im.naturalWidth - a) / 2, (im.naturalHeight - b) / 2, a, b, 0, 0, e.w, e.h); }
      g.lineWidth = w; g.stroke(new Path2D(pathOf(e)));
      if (e.hatch) { const n = page.querySelector(`[data-id="${e.id}"] .hatch`), q = getComputedStyle(n); g.lineWidth = Math.max(least, parseFloat(q.strokeWidth) || w * 0.6); g.globalAlpha = +q.opacity * (+q.strokeOpacity || 1); g.stroke(new Path2D(hatchOf(e))); }
      g.restore();
    }
    /* Rules of the title block, then every word on the sheet. */
    for (const n of [stamp, ...stamp.querySelectorAll('*')]) {
      const q = getComputedStyle(n), r = n.getBoundingClientRect(), x = r.left - at.left, y = r.top - at.top, [t, rt, b, l] = ['Top', 'Right', 'Bottom', 'Left'].map((d) => parseFloat(q[`border${d}Width`]) || 0);
      if (t) g.fillRect(x, y, r.width, t); if (b) g.fillRect(x, y + r.height - b, r.width, b); if (l) g.fillRect(x, y, l, r.height); if (rt) g.fillRect(x + r.width - rt, y, rt, r.height);
    }
    g.textBaseline = 'alphabetic';
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (!n.data.trim()) continue; const el = n.parentElement, q = getComputedStyle(el), size = parseFloat(q.fontSize);
      g.font = `${q.fontWeight} ${size}px ${q.fontFamily}`; g.letterSpacing = q.letterSpacing === 'normal' ? '0px' : q.letterSpacing; g.globalAlpha = +q.opacity;
      const m = g.measureText('x'), up = m.fontBoundingBoxAscent, r = el.getBoundingClientRect(), short = (t, room) => { if (g.measureText(t).width <= room + 1) return t; while (t && g.measureText(t + '…').width > room) t = t.slice(0, -1); return t.trimEnd() + '…'; };
      if (q.writingMode !== 'horizontal-tb') { g.save(); g.translate(r.left - at.left + r.width / 2, r.top - at.top + r.height); g.rotate(-Math.PI / 2); g.fillText(short(n.data, r.height), 0, (up - m.fontBoundingBoxDescent) / 2); g.restore(); continue; }
      for (const l of lines(n)) { const x = l.left - at.left, y = l.top - at.top + up, t = el.matches('.t') ? l.text : short(l.text, r.width); g.fillText(t, x, y); words?.push({ text: t.trimEnd(), x, y, size, w: g.measureText(t.trimEnd()).width }); }
    }
    g.globalAlpha = 1;
  } finally { box.remove(); }
  return c;
}
/* Sharp enough to print at full size, without asking for more than a browser can hold. */
export const sharp = (s) => Math.min(2, 12000 / Math.max(s.w, s.h), Math.sqrt(48e6 / (s.w * s.h)));
export const png = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture is too big'))), 'image/png'));

/* ---- PDF. Each sheet is a page of its real size, so a centimetre on the sheet is a centimetre on paper. The words are in there too, unseen, so you can search and copy them. ---- */
const enc = new TextEncoder(), latin = (t) => [...t].map((c) => { const n = c.charCodeAt(0); return c === '’' || c === '‘' ? "'" : c === '“' || c === '”' ? '"' : c === '–' || c === '—' ? '-' : c === '☐' ? '[ ]' : c === '☑' ? '[x]' : n < 32 || n > 255 || (n > 126 && n < 160) ? ' ' : c; }).join('');
const lit = (t) => '(' + [...latin(t)].map((c) => (/[()\\]/.test(c) ? '\\' + c : c.charCodeAt(0) > 126 ? '\\' + c.charCodeAt(0).toString(8).padStart(3, '0') : c)).join('') + ')', hex = (t) => '<FEFF' + [...Array(t.length)].map((_, i) => t.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase() + '>';
/* A PNG is already packed the way a PDF wants it, so its data goes straight in and nothing is lost. */
async function pixels(c) {
  const b = new Uint8Array(await (await png(c)).arrayBuffer()), v = new DataView(b.buffer), parts = []; let kind = -1;
  for (let i = 8; i < b.length;) { const n = v.getUint32(i), t = String.fromCharCode(...b.subarray(i + 4, i + 8)); if (t === 'IHDR') kind = b[i + 17]; if (t === 'IDAT') parts.push(b.subarray(i + 8, i + 8 + n)); i += n + 12; }
  if (kind === 2) return { parts, how: `/DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${c.width} >>` };
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, rgb = new Uint8Array(c.width * c.height * 3); for (let i = 0, o = 0; i < d.length; i += 4) { rgb[o++] = d[i]; rgb[o++] = d[i + 1]; rgb[o++] = d[i + 2]; }
  return { parts: [new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())], how: '' };
}
export async function pdf(host, S, list, { white, title }) {
  const out = [], at = []; let len = 0; const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); len += b.length; };
  const obj = (n, body) => { at[n] = len; put(`${n} 0 obj\n`); for (const x of [body].flat()) put(x); put('\nendobj\n'); }, stream = (dict, parts) => [`<< ${dict} /Length ${parts.reduce((a, p) => a + p.length, 0)} >>\nstream\n`, ...parts, '\nendstream'];
  const g = document.createElement('canvas').getContext('2d'), pt = 72 / 2.54 / CM, f = (v) => +v.toFixed(3), page = (i) => 5 + i * 3;
  put('%PDF-1.7\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>');
  obj(2, `<< /Type /Pages /Count ${list.length} /Kids [${list.map((_, i) => `${page(i)} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, `<< /Title ${hex(title)} /Producer (Whitepen) >>`);
  for (const [i, k] of list.entries()) {
    const s = S.sheets[k], words = [], c = await picture(host, S, k, { scale: sharp(s), white: white(k), words }), px = await pixels(c), W = f(s.w * pt), H = f(s.h * pt), n = page(i);
    const text = words.map((w) => { const t = latin(w.text), size = w.size; g.font = `${size}px Helvetica, Arial, sans-serif`; const nat = g.measureText(t).width; return t.trim() && nat ? `/F ${f(size * pt)} Tf ${f((w.w / nat) * 100)} Tz 1 0 0 1 ${f(w.x * pt)} ${f(H - w.y * pt)} Tm ${lit(w.text)} Tj` : ''; }).filter(Boolean).join('\n');
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${n + 1} 0 R /Resources << /Font << /F 3 0 R >> /XObject << /P ${n + 2} 0 R >> >> >>`);
    obj(n + 1, stream('', [enc.encode(`q ${W} 0 0 ${H} 0 0 cm /P Do Q\nBT 3 Tr\n${text}\nET`)]));
    obj(n + 2, stream(`/Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode ${px.how}`, px.parts));
    c.width = 0; await new Promise((r) => setTimeout(r));
  }
  const x = len, N = at.length; put(`xref\n0 ${N}\n0000000000 65535 f \n${at.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${N} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(out, { type: 'application/pdf' });
}
/* What goes wrong when a file is written, the way you would say it. */
export const why = (e) => ({ ENOSPC: 'Your disk is full.', EACCES: 'You can’t save there. Pick another place.', EPERM: 'You can’t save there. Pick another place.', EROFS: 'You can’t save there. Pick another place.' })[e?.code] || '';
export const told = (r) => { if (r?.error) throw Object.assign(new Error(why(r.error)), { code: r.error.code, said: true }); return r; };
export const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());
/* Asks where. Nothing comes back if you change your mind. */
export async function save(blob, name) { const r = told(await window.whitepen.saveFile(name, await bytes(blob))); return r.canceled ? null : r.name; }
