/* What is printed on a sheet, drawn from a plain set of numbers. The same numbers and seed always give the same sheet. */
import { CM, EDGE } from './content.js';

export const BAND = 30, SIDE = 232, IN = EDGE + BAND;
export const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; /* no I or O, so nobody reads them as 1 and 0 */
/* Always an even number of zones, so the centre marks fall between two of them. */
export const zones = (len) => Math.max(2, 2 * Math.round(len / (8 * CM) / 2));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"DIN Alternate", "Barlow", "Bahnschrift", system-ui, sans-serif';

/* g is in screen pixels; the sheet sits at x, y and is `z` pixels to a unit. `on` runs 0 to 1 as the sheet prints itself. */
export function printSheet(g, { x, y, z, W, H, pw, ph, on = 1, skip }, s) {
  const pen = s.white ? '36 72 200' : '255 255 255', open = s.marks === 'open', k = open ? EDGE + 14 : IN, side = s.marks === 'strip' ? SIDE : 0;
  const X = (u) => x + u * z, Y = (u) => y + u * z, r1 = pw - k, b1 = ph - k, r0 = r1 - side;
  /* Nothing is printed under the title block or the scale bar. */
  const keep = (u, v) => !(skip && u > skip[0] - 10 && v > skip[1] - 10) && !(u < k + 11.6 * CM && v > b1 - 80);
  const seg = (a, b, c, d) => { g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); };
  /* ---- Grid ---- */
  if (s.grid !== 'none') {
    /* Lines are as far apart as lines of writing are. Squares and dots are a centimetre, so you can count them. */
    let step = { crosses: s.gap * CM, iso: s.gap * CM, lines: 27 * 1.42 }[s.grid] || CM; while (step * z < 7) step *= 2;
    const nx = Math.floor((pw - EDGE * 2) / step), ny = Math.floor((ph - EDGE * 2) / step), a = s.strength, arm = clamp(z * 5, 2, 8), dot = clamp(z * 2, 1, 3);
    const ux = (i) => EDGE + i * step, inX = (i) => ux(i) > k + 8 && ux(i) < r0 - 8, inY = (j) => ux(j) > k + 8 && ux(j) < b1 - 8, ruled = ['grid', 'lines', 'iso'].includes(s.grid);
    g.lineWidth = 1;
    if (s.grid === 'grid') for (const heavy of [false, true]) {
      g.beginPath(); g.strokeStyle = `rgb(${pen} / ${a * (heavy ? 0.92 : 0.42)})`;
      for (let i = 1; i <= nx; i++) if (inX(i) && (i % 5 === 0) === heavy) seg(ux(i), k, ux(i), k + (b1 - k) * on);
      for (let j = 1; j <= ny; j++) if (inY(j) && (j % 5 === 0) === heavy) seg(k, ux(j), k + (r0 - k) * on, ux(j));
      g.stroke();
    } else if (s.grid === 'lines') {
      g.beginPath(); g.strokeStyle = `rgb(${pen} / ${a * 0.8})`; for (let j = 2; j <= ny; j++) if (inY(j)) seg(k, ux(j), k + (r0 - k) * on, ux(j)); g.stroke();
    } else if (s.grid === 'iso') {
      /* Uprights, and two slopes at 30 degrees that cross on them. */
      const c = step * Math.cos(Math.PI / 6), t = Math.tan(Math.PI / 6), w = r0 - k, rise = w * t; g.save(); g.beginPath(); g.rect(X(k), Y(k), w * on * z, (b1 - k) * z); g.clip();
      g.beginPath(); g.strokeStyle = `rgb(${pen} / ${a * 0.6})`; for (let u = k + c; u < r0; u += c) seg(u, k, u, b1);
      for (let v = k - Math.ceil(rise / step) * step; v < b1 + rise; v += step) { seg(k, v, r0, v + rise); seg(k, v, r0, v - rise); } g.stroke(); g.restore();
    } else {
      g.fillStyle = g.strokeStyle = `rgb(${pen} / ${s.grid === 'dots' ? Math.min(1, a * 1.7) : a})`; g.beginPath();
      for (let j = Math.max(1, Math.floor((-y / z - EDGE) / step)); j <= ny && Y(ux(j)) < H + 9; j++) for (let i = Math.max(1, Math.floor((-x / z - EDGE) / step)); i <= nx && X(ux(i)) < W + 9; i++) {
        if (!inX(i) || !inY(j) || !keep(ux(i), ux(j)) || (i / nx + j / ny) / 2 > on * 1.02) continue;
        const px = X(ux(i)), py = Y(ux(j));
        if (s.grid === 'dots') g.fillRect(px - dot / 2, py - dot / 2, dot, dot); else { g.moveTo(px - arm, py); g.lineTo(px + arm, py); g.moveTo(px, py - arm); g.lineTo(px, py + arm); }
      }
      g.stroke();
    }
    if (ruled) { if (skip) g.clearRect(X(skip[0]), Y(skip[1]), (pw - k - skip[0]) * z, (ph - k - skip[1]) * z); g.clearRect(X(k), Y(b1 - 84), 12.2 * CM * z, 84 * z); }
  }
  /* Too small to read: keep the frame, leave out the lettering. */
  const tiny = BAND * z < 8, ink = `rgb(${pen} / ${tiny ? 0.8 : 0.94})`, thick = clamp(z * 3.4, tiny ? 1 : 1.6, 5), thin = clamp(z * 1.7, 1, 2.4), mx = pw / 2, my = ph / 2;
  g.strokeStyle = g.fillStyle = ink;
  if (open) {
    /* Cut marks at the corners, and nothing else in the way. */
    const l = 58 * on; g.lineWidth = thin; g.beginPath();
    for (const [cx, dx] of [[k, 1], [r1, -1]]) for (const [cy, dy] of [[k, 1], [b1, -1]]) { seg(cx, cy, cx + dx * l, cy); seg(cx, cy, cx, cy + dy * l); }
    g.stroke();
  } else {
    /* The frame draws itself once round. */
    const per = 2 * (r1 - k + b1 - k) * z;
    if (on < 1) g.setLineDash([per * on, per]);
    g.lineWidth = thick; g.strokeRect(X(k), Y(k), (r1 - k) * z, (b1 - k) * z);
    if (!tiny) { g.lineWidth = 1; g.strokeRect(X(EDGE), Y(EDGE), (pw - EDGE * 2) * z, (ph - EDGE * 2) * z); } g.setLineDash([]);
    /* Map references: letters down, numbers across. */
    const nx = zones(pw - k * 2), ny = zones(ph - k * 2), sx = (r1 - k) / nx, sy = (b1 - k) / ny, size = clamp(BAND * z * 0.62, 8, 26);
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.beginPath();
    const mid = EDGE + BAND / 2, nudge = size * 0.06;
    for (let i = 0; i < nx && !tiny; i++) { if ((i + 0.5) / nx > on) break; for (const c of [mid, ph - mid]) g.fillText(i + 1, X(k + sx * (i + 0.5)), Y(c) + nudge); if (i) { seg(k + sx * i, EDGE, k + sx * i, k); seg(k + sx * i, ph - EDGE, k + sx * i, b1); } }
    for (let j = 0; j < ny && !tiny; j++) { if ((j + 0.5) / ny > on) break; for (const c of [mid, pw - mid]) g.fillText(LETTERS[j] || '', X(c), Y(k + sy * (j + 0.5)) + nudge); if (j) { seg(EDGE, k + sy * j, k, k + sy * j); seg(pw - EDGE, k + sy * j, r1, k + sy * j); } }
    g.stroke();
  }
  /* Centre marks, heavier than anything else. */
  if (on > 0.5 && !tiny) { const e = open ? 0 : EDGE, t = k + 16; g.lineWidth = thick; g.beginPath(); seg(mx, e, mx, t); seg(mx, ph - e, mx, ph - t); seg(e, my, t, my); if (!side) seg(pw - e, my, pw - t, my); g.stroke(); }
  /* One scale bar. It is printed, so it is right at any zoom. */
  if (on > 0.7 && !tiny) {
    const bx = k + (open ? 30 : 34), by = b1 - (open ? 30 : 34), hh = 9, size = clamp(z * 19, 8, 22); g.lineWidth = 1; g.font = `700 ${size}px ${FONT}`; g.textBaseline = 'bottom'; g.textAlign = 'center';
    g.strokeRect(X(bx), Y(by - hh), 10 * CM * z, hh * z);
    for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) g.fillRect(X(bx + a * CM), Y(by - hh), (b - a) * CM * z, hh * z);
    g.fillRect(X(bx + 5 * CM), Y(by - hh / 2), 5 * CM * z, (hh / 2) * z);
    for (const n of [0, 5, 10]) g.fillText(n === 10 ? '10 cm' : n, X(bx + n * CM) + (n === 10 ? size * 0.72 : 0), Y(by - hh) - 3);
  }
}

/* Blueprint paper is coated by hand and never takes the light evenly. Broad, soft, and always the same for the same seed. */
const rand = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cache = new Map();
export function wash(seed, amount) {
  if (!amount) return 'none';
  const key = `${seed}/${amount}`; if (cache.has(key)) return cache.get(key);
  /* Added up as plain numbers first, so there is one soft layer and no pixel pattern when you zoom in. */
  const c = document.createElement('canvas'), w = (c.width = 240), h = (c.height = 112), g = c.getContext('2d'), R = rand(seed), f = new Float32Array(w * h), img = g.createImageData(w, h);
  for (let i = 0; i < 16; i++) {
    const x = R() * w, y = R() * h, r = 30 + R() * 75, light = R() > 0.5, a = amount * (0.3 + R() * 0.7) * (light ? 0.13 : -0.2);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const d = Math.hypot(u - x, v - y) / r; if (d < 1) f[v * w + u] += a * (0.5 + 0.5 * Math.cos(Math.PI * d)); }
  }
  f.forEach((v, i) => { const o = i * 4, k = v > 0 ? 255 : 0; img.data[o] = img.data[o + 1] = k; img.data[o + 2] = v > 0 ? 255 : 30; img.data[o + 3] = Math.min(255, Math.abs(v) * 255); });
  g.putImageData(img, 0, 0);
  const url = `url(${c.toDataURL()})`; if (cache.size > 40) cache.clear(); cache.set(key, url); return url;
}
