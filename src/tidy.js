/* Draw it roughly, hold still, and it comes out clean. One pen stroke in, one shape out, or nothing when it is not sure. All in sheet units. */
import { ring, near } from './ties.js';

const N = 96, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mean = (L) => L.reduce((a, b) => a + b, 0) / L.length, median = (L) => [...L].sort((a, b) => a - b)[L.length >> 1];
export const lengthOf = (P) => P.reduce((s, p, k) => s + (k ? dist(p, P[k - 1]) : 0), 0);
/* The same path as `n` evenly spaced points. */
export function even(P, n = N) {
  const L = lengthOf(P); if (!L) return Array.from({ length: n }, () => P[0]);
  const out = [P[0]], gap = L / (n - 1); let k = 1, a = P[0], need = gap;
  while (out.length < n - 1 && k < P.length) { const d = dist(a, P[k]); if (d >= need) { const t = need / d; a = [a[0] + (P[k][0] - a[0]) * t, a[1] + (P[k][1] - a[1]) * t]; out.push(a); need = gap; } else { need -= d; a = P[k]; k++; } }
  while (out.length < n) out.push(P[P.length - 1]);
  return out;
}
const bounds = (P) => { const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
const area = (P) => Math.abs(P.reduce((s, p, k) => { const q = P[(k + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const off = (P, R) => mean(P.map((p) => Math.min(...R.map((a, k) => near(p, a, R[(k + 1) % R.length])))));
/* How far a run of points strays from the straight line between its ends, as a share of its length. */
const stray = (P) => { const a = P[0], b = P[P.length - 1]; return Math.max(...P.map((p) => near(p, a, b))) / Math.max(1, dist(a, b)); };
/* Nearly level or nearly upright becomes exactly that. */
function level(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.tan(Math.PI / 30); return Math.abs(dy) < Math.abs(dx) * t ? [b[0], a[1]] : Math.abs(dx) < Math.abs(dy) * t ? [a[0], b[1]] : b; }

const LINE = 70, SMALL = 34;
export function tidy(raw) {
  if (raw.length < 6) return null;
  const P = even(raw), L = lengthOf(raw), a = P[0], z = P[N - 1], b = bounds(P), D = Math.hypot(b.w, b.h);
  /* A straight run that turns back on itself at the end: an arrow with its head. Looked at closely, because a head is small. */
  const F = even(raw, Math.max(N, Math.min(400, Math.round(L / 2.5)))); const out = F.map((p) => dist(a, p)), top = Math.max(...out); let k = out.findIndex((d) => d > top - Math.max(6, Math.min(12, top * 0.03)));
  /* The first time it reaches the tip, not the last: a head often ends back there. */
  while (k + 1 < F.length && out[k + 1] > out[k]) k++;
  const shaft = F.slice(0, k + 1), head = F.slice(k), len = dist(a, F[k]), rest = head.length > 3 ? lengthOf(head) : 0;
  if (len >= LINE && rest > 16 && stray(shaft) < 0.08 && lengthOf(shaft) < len * 1.14) {
    const u = [(F[k][0] - a[0]) / len, (F[k][1] - a[1]) / len], back = head.map((p) => [(F[k][0] - p[0]) * u[0] + (F[k][1] - p[1]) * u[1], (p[0] - F[k][0]) * -u[1] + (p[1] - F[k][1]) * u[0]]);
    const deep = Math.max(...back.map((q) => q[0])), wide = Math.max(...back.map((q) => Math.abs(q[1])));
    if (deep > 7 && deep < len * 0.5 && wide > 4 && wide < len * 0.42 && wide > deep * 0.2 && wide < deep * 2.4) return { type: 'arrow', P: [a, level(a, F[k])] };
  }
  /* A straight run. */
  if (dist(a, z) >= LINE && L < dist(a, z) * 1.14 && stray(P) < 0.065) return { type: 'line', P: [a, level(a, z)] };
  /* A loop. It has to come back to where it began, or near enough. */
  if (Math.min(b.w, b.h) < SMALL || D < 60 || L > (b.w + b.h) * 2.5) return null;
  const gap = Math.min(...P.slice(-14).map((p) => Math.min(...P.slice(0, 14).map((q) => dist(p, q))))); if (gap > L * 0.13) return null;
  const share = area(P) / (b.w * b.h), side = (v, lo, hi) => median(v.filter((x) => x >= lo && x <= hi));
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), l = side(xs, b.x, b.x + b.w * 0.14), r = side(xs, b.x + b.w * 0.86, b.x + b.w), t = side(ys, b.y, b.y + b.h * 0.14), f = side(ys, b.y + b.h * 0.86, b.y + b.h);
  /* How far the ink stays from each corner of the box around it is what tells the three apart, and keeps a triangle out. */
  const corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]], reach = corners.map((c) => Math.min(...P.map((p, k) => (k ? near(c, P[k - 1], p) : Infinity))));
  const fits = /** @type {[string, any, number][]} */ ([['rect', { x: l, y: t, w: r - l, h: f - t }, 0.97], ['ellipse', b, 0.785], ['diamond', b, 0.5]])
    .map(([type, box, ideal]) => { const R = ring({ type }, box), to = (p) => Math.min(...R.map((q, k) => near(p, q, R[(k + 1) % R.length]))); return { type, box, score: off(P, R) / D + 0.1 * Math.abs(share - ideal) + 0.3 * mean(corners.map((c, k) => Math.abs(reach[k] - to(c)))) / D }; }).sort((p, q) => p.score - q.score);
  if (fits[0].score > 0.050) return null;
  const { type, box } = fits[0], cx = box.x + box.w / 2, cy = box.y + box.h / 2; let { w, h } = box;
  /* Nearly as wide as it is tall means a square or a circle was meant. */
  if (Math.abs(w - h) < Math.max(w, h) * 0.1) w = h = (w + h) / 2;
  return { type, x: cx - w / 2, y: cy - h / 2, w, h };
}

/* The outline to move the ink onto, starting where the stroke started and going round the same way, so nothing crosses over. */
export function onto(raw, s) {
  const P = even(raw, 72);
  if (s.P) return [P, even(s.P, 72)];
  const R = ring(s, s), Q = even([...R, R[0]], 73).slice(0, 72); let best = null, low = Infinity;
  for (const way of [Q, [...Q].reverse()]) for (let o = 0; o < 72; o += 2) { let d = 0; for (let k = 0; k < 72; k += 3) d += dist(P[k], way[(k + o) % 72]); if (d < low) { low = d; best = way.map((_, k) => way[(k + o) % 72]); } }
  return [[...P, P[71]], [...best, best[0]]];
}
