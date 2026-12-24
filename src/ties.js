/* What holds on to what: arrows that stay on the shapes they point at, and words that live inside a shape. All in sheet units. */
export const HOLDS = ['rect', 'diamond', 'ellipse'];
const GAP = 8, REACH = 16;

/* Every shape as a ring of corners, so touching, being inside and being crossed are each worked out one way. */
export function ring(el, b = el) {
  const { x, y, w, h } = b;
  if (el.type === 'diamond') return [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]];
  if (el.type === 'ellipse') return Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * Math.PI * 2; return [x + w / 2 + (Math.cos(a) * w) / 2, y + h / 2 + (Math.sin(a) * h) / 2]; });
  const m = el.type === 'text' ? 6 : 0;
  return [[x - m, y - m], [x + w + m, y - m], [x + w + m, y + h + m], [x - m, y + h + m]];
}
export const near = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const sides = (R) => R.map((a, k) => [a, R[(k + 1) % R.length]]);
export const rim = (p, R) => Math.min(...sides(R).map(([a, b]) => near(p, a, b)));
export const within = (p, R) => sides(R).reduce((on, [a, b]) => ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0] ? !on : on), false);

/* The shape under the end of an arrow. The smallest wins, so a box inside a box can still be pointed at. */
export function under(els, box, p) {
  let best = null;
  for (const el of els) {
    if (el.in || !(HOLDS.includes(el.type) || el.type === 'image' || el.type === 'text')) continue;
    const b = box(el), R = ring(el, b); if (!within(p, R) && rim(p, R) > REACH) continue;
    if (!best || b.w * b.h < best.b.w * best.b.h) best = { el, b, R };
  }
  return best;
}
/* Where on the shape it points, as a share of its width and height. Close to a middle line counts as on it, which keeps arrows straight. */
export function tieTo({ el, b }, p) {
  const s = (v) => { v = Math.max(0.04, Math.min(0.96, v)); return Math.abs(v - 0.5) < 0.16 ? 0.5 : v; };
  return { id: el.id, u: s((p[0] - b.x) / Math.max(1, b.w)), v: s((p[1] - b.y) / Math.max(1, b.h)) };
}
/* From `q` towards the point it aims at, stopping just short of the outline. */
function meet(R, q, aim) {
  const d = [aim[0] - q[0], aim[1] - q[1]], l = Math.hypot(...d); let t = Infinity;
  if (within(q, R)) return aim;
  for (const [a, b] of sides(R)) {
    const e = [b[0] - a[0], b[1] - a[1]], k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-9) continue;
    const s = ((a[0] - q[0]) * e[1] - (a[1] - q[1]) * e[0]) / k, m = ((a[0] - q[0]) * d[1] - (a[1] - q[1]) * d[0]) / k;
    if (s >= 0 && s <= 1 && m >= 0 && m <= 1) t = Math.min(t, s);
  }
  if (t === Infinity) return aim;
  const f = Math.max(0, t - GAP / l); return [q[0] + d[0] * f, q[1] + d[1] * f];
}
export const real = (el) => el.pts.map(([a, b]) => [el.x + a, el.y + b]);
export const setPts = (el, P) => { el.x = P[0][0]; el.y = P[0][1]; el.pts = P.map(([a, b]) => [a - P[0][0], b - P[0][1]]); };
/* Put the ends of an arrow back on what they are tied to. */
export function route(el, find, box) {
  if (!el.from && !el.to) return;
  const P = real(el), n = P.length, at = (k) => { const s = el[k] && find(el[k].id); if (!s) { delete el[k]; return null; } const b = box(s); return { R: ring(s, b), aim: [b.x + b.w * el[k].u, b.y + b.h * el[k].v] }; };
  const a = at('from'), z = at('to'), next = n > 2 ? P[1] : z?.aim || P[n - 1], prev = n > 2 ? P[n - 2] : a?.aim || P[0];
  if (a) P[0] = meet(a.R, next, a.aim); if (z) P[n - 1] = meet(z.R, prev, z.aim);
  setPts(el, P);
}

/* ---- Words in a shape. How much of it they can use, across and down. ---- */
const ROOM = { rect: [1, 1], ellipse: [0.72, 0.72], diamond: [0.56, 0.56] };
export const column = (s) => Math.max(24, s.w * ROOM[s.type][0] - 20);
export const tallFor = (s, h) => (h + 16) / ROOM[s.type][1];
