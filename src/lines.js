/* One pen, and what a draughtsman could still say with it: three kinds of line, hatching, and a rubber that takes only what it touches. */
import { ring, within, rim, real, near } from './ties.js';

const r1 = (v) => Math.round(v * 10) / 10;
const rand = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---- Kinds of line. `undefined` is solid. ---- */
export const KINDS = [undefined, 'dash', 'chain'];
export const KIND_NAME = { undefined: 'Solid', dash: 'Dashed', chain: 'Dash-dot' };
const PLAN = { dash: [13, 9], chain: [30, 8, 4, 8] };

/* ---- How thick. In sheet units, so a line keeps its weight against the drawing at any zoom. Medium is what a line is when nothing is written on it. ---- */
export const NIBS = { fine: 2.3, medium: 3.8, bold: 7, marker: 12 };
export const NIB_NAME = { fine: 'Fine', medium: 'Medium', bold: 'Bold', marker: 'Marker' };
export const inked = (x) => x.type !== 'text' && x.type !== 'image';
/* Which of the four a piece is, or nothing when it is some other width, like the welcome's lettering. */
export const nibOf = (x) => (x.nib ? Object.keys(NIBS).find((k) => NIBS[k] === x.nib) : 'medium');
export const setNib = (x, k) => { if (k === 'medium') delete x.nib; else x.nib = NIBS[k]; };

/* A path as runs of points, one for each stroke of the pen. */
function runs(d) {
  const out = []; let P = null, x = 0, y = 0;
  for (const [, c, body] of d.matchAll(/([MLCQl])([^MLCQl]*)/g)) {
    const n = (body.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number);
    if (c === 'M') { [x, y] = n; P = [[x, y]]; out.push(P); }
    else if (c === 'L') { [x, y] = n; P.push([x, y]); }
    else if (c === 'l') { x += n[0]; y += n[1]; P.push([x, y]); }
    else for (let k = 0, m = c === 'C' ? 6 : 4; k + m <= n.length; k += m) {
      const q = c === 'C' ? [[n[k], n[k + 1]], [n[k + 2], n[k + 3]], [n[k + 4], n[k + 5]]] : [[x + (n[k] - x) * 2 / 3, y + (n[k + 1] - y) * 2 / 3], [n[k + 2] + (n[k] - n[k + 2]) * 2 / 3, n[k + 3] + (n[k + 1] - n[k + 3]) * 2 / 3], [n[k + 2], n[k + 3]]];
      const l = Math.hypot(q[2][0] - x, q[2][1] - y), s = Math.max(2, Math.min(40, Math.ceil(l / 7)));
      for (let j = 1; j <= s; j++) { const t = j / s, u = 1 - t; P.push([0, 1].map((a) => u ** 3 * [x, y][a] + 3 * u * u * t * q[0][a] + 3 * u * t * t * q[1][a] + t ** 3 * q[2][a])); }
      [x, y] = q[2];
    }
  }
  return out;
}
/* An ellipse that closes exactly. A solid one can run past its own start, the way a hand does, but dashes would double up there. */
export const loop = (w, h, seed) => { const f = rand(seed)() * 6.3; return Array.from({ length: 73 }, (_, k) => { const a = (k / 72) * Math.PI * 2, m = 0.5 + 0.004 * Math.sin(2 * a + f); return `${k ? 'L' : 'M'}${r1(w / 2 + Math.cos(a) * w * m)} ${r1(h / 2 + Math.sin(a) * h * m)}`; }).join(''); };
/* Broken into dashes that begin and end on a dash, so corners always close. */
export function broken(d, kind, nib = 0) {
  if (!PLAN[kind]) return d;
  /* Round ends eat into the gaps, so a thicker line needs longer ones. */
  const e = Math.max(0, nib - NIBS.medium), plan = PLAN[kind].map((v, k) => v + (k % 2 ? e * 1.9 : v > 4 ? e * 1.5 : 0));
  const lap = plan.reduce((a, b) => a + b, 0); let out = '';
  for (const P of runs(d)) {
    const L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    const len = L.at(-1), n = Math.max(1, Math.round((len - plan[0]) / lap)), f = len / (n * lap + plan[0]); if (len < plan[0] * 1.6) { out += `M${P.map((p) => p.map(r1).join(' ')).join('L')}`; continue; }
    let k = 1; const to = (s) => { while (k < L.length - 1 && L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1); return P[k - 1].map((v, a) => r1(v + (P[k][a] - v) * t)); };
    for (let s = 0, j = 0; s < len - 0.5; j++) {
      const w = plan[j % plan.length] * f;
      if (!(j % 2)) { const a = to(s); let seg = `M${a.join(' ')}`; const from = k, b = to(Math.min(len, s + w)); for (let m = from; m < k; m++) seg += `L${P[m].map(r1).join(' ')}`; out += `${seg}L${b.join(' ')}`; }
      s += w;
    }
  }
  return out;
}

/* ---- Hatching. `el.hatch` is a list of angles. The same angle twice is closer together, two angles cross. `el.gap` is where the words are. ---- */
const SPACE = 15;
export function hatch(el) {
  const R = ring({ ...el, x: 0, y: 0 }), g = rand(el.seed || 1), C = [el.w / 2, el.h / 2], count = {}; let d = '';
  el.hatch.forEach((a) => { count[a] = (count[a] || 0) + 1; });
  for (const [a, n] of Object.entries(count)) {
    const t = (-a * Math.PI) / 180, u = [Math.cos(t), Math.sin(t)], v = [-u[1], u[0]], gap = SPACE / n, far = Math.hypot(el.w, el.h) / 2;
    const L = R.map((p) => [(p[0] - C[0]) * u[0] + (p[1] - C[1]) * u[1], (p[0] - C[0]) * v[0] + (p[1] - C[1]) * v[1]]);
    const cross = (Q, s) => { const X = []; Q.forEach((p, k) => { const q = Q[(k + 1) % Q.length]; if ((p[1] > s) !== (q[1] > s)) X.push(p[0] + ((s - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }); return X.sort((m, o) => m - o); };
    const hole = el.gap && [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const p = [el.gap[0] + i * el.gap[2] - C[0], el.gap[1] + j * el.gap[3] - C[1]]; return [p[0] * u[0] + p[1] * u[1], p[0] * v[0] + p[1] * v[1]]; });
    for (let s = -Math.floor(far / gap) * gap + gap / 2; s < far; s += gap) {
      const j = s + (g() - 0.5) * 2.2, X = cross(L, j); if (X.length < 2) continue;
      let S = [[X[0] + 1 + g() * 2, X.at(-1) - 1 - g() * 2]];
      if (hole) { const [m, o] = cross(hole, j); if (o !== undefined) S = [[S[0][0], m], [o, S[0][1]]]; }
      for (const [m, o] of S) { if (o - m < 5) continue; const at = (p, q) => [r1(C[0] + p * u[0] + q * v[0]), r1(C[1] + p * u[1] + q * v[1])].join(' '), bow = (g() - 0.5) * Math.min(3, (o - m) / 40); d += `M${at(m, j)}Q${at((m + o) / 2, j + bow)} ${at(o, j + (g() - 0.5) * 1.6)}`; }
    }
  }
  return d;
}

/* Is this scribble shading? Back and forth along one direction, over most of a shape. Gives the shape and the nearest angle a draughtsman would use. */
export function shading(P, shapes) {
  if (P.length < 12) return null;
  let c = 0, s = 0, len = 0; for (let k = 1; k < P.length; k++) { const dx = P[k][0] - P[k - 1][0], dy = P[k][1] - P[k - 1][1], l = Math.hypot(dx, dy); if (!l) continue; c += (dx * dx - dy * dy) / l; s += (2 * dx * dy) / l; len += l; }
  if (Math.hypot(c, s) / len < 0.42) return null;
  const t = Math.atan2(s, c) / 2, along = P.map((p) => p[0] * Math.cos(t) + p[1] * Math.sin(t)), wide = Math.max(...along) - Math.min(...along);
  const across = P.map((p) => p[1] * Math.cos(t) - p[0] * Math.sin(t)), at = [0];
  let turns = 0, dir = 0, peak = along[0], top = 0; along.forEach((v, k) => { if (dir >= 0 && v > peak) { peak = v; dir = 1; top = k; } else if (dir <= 0 && v < peak) { peak = v; dir = -1; top = k; } else if (Math.abs(v - peak) > wide * 0.16) { turns++; at.push(top); dir = -dir; peak = v; top = k; } }); at.push(P.length - 1);
  if (turns < 4) return null;
  /* Shading works its way across. A star turns as often, but jumps back and forth. */
  let went = 0; for (let k = 1; k < at.length; k++) went += Math.abs(across[at[k]] - across[at[k - 1]]); if (Math.abs(across.at(-1) - across[0]) < went * 0.6) return null;
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const el = shapes.filter((x) => { const R = ring(x); return P.filter((p) => within(p, R) || rim(p, R) < 14).length > P.length * 0.8 && w > x.w * 0.55 && h > x.h * 0.55; }).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  if (!el) return null;
  const deg = ((-t * 180) / Math.PI + 360) % 180; return { el, a: (Math.round(deg / 45) * 45) % 180 };
}

/* ---- The rubber, taking only what it touches ---- */
/* Everything within `r` of the stretch from `a` to `b` goes. What is left comes back as its own pieces, or null when nothing was touched. */
export function bite(el, a, b, r, uid) {
  const shape = !el.pts, V = shape ? ring(el) : real(el), loop = shape ? [...V, V[0]] : V, D = [];
  loop.forEach((p, k) => { if (k) { const q = loop[k - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3)); for (let j = 1; j < n; j++) D.push([q[0] + ((p[0] - q[0]) * j) / n, q[1] + ((p[1] - q[1]) * j) / n, 0]); } D.push([p[0], p[1], 1]); });
  const gone = D.map((p) => near(p, a, b) < r); if (!gone.includes(true)) return null;
  let S = [], cur = null; D.forEach((p, k) => { if (gone[k]) { cur = null; return; } if (!cur) S.push(cur = { k, P: [] }); cur.P.push(p); cur.end = k; });
  /* A closed outline has no real start, so the pieces either side of it are one. */
  if (shape && S.length > 1 && !gone[0] && !gone.at(-1)) { const z = S.pop(); S[0] = { k: z.k, end: S[0].end, P: [...z.P, ...S[0].P.slice(1)] }; }
  const type = el.type === 'ellipse' || el.type === 'pen' ? 'pen' : 'line';
  return S.map(({ k, end, P }) => {
    const K = type === 'pen' ? P : P.filter((p, i) => p[2] || !i || i === P.length - 1), [x, y] = K[0], pts = K.map((p) => [p[0] - x, p[1] - y]);
    const o = { id: uid(), type, x, y, seed: el.seed, pts }; if (el.line) o.line = el.line; if (el.nib) o.nib = el.nib; if (el.g) o.g = [...el.g];
    if (el.type === 'arrow' && end === D.length - 1) { o.type = 'arrow'; if (el.to) o.to = { ...el.to }; }
    return o;
  }).filter((o) => o.pts.length > 1 && o.pts.reduce((l, p, i) => l + (i ? Math.hypot(p[0] - o.pts[i - 1][0], p[1] - o.pts[i - 1][1]) : 0), 0) > 5);
}

/* ---- Straighten: one press instead of eight buttons. What is nearly in a row becomes a row, what is nearly in a column becomes a column, and the gaps between come out even. ---- */
export function straighten(B) {
  const out = B.map((b) => ({ ...b }));
  for (const [p, s] of [['x', 'w'], ['y', 'h']]) {
    const G = []; [...out].sort((a, b) => a[p] + a[s] / 2 - b[p] - b[s] / 2).forEach((b) => { const c = b[p] + b[s] / 2, g = G.at(-1); if (g && c - g.c < Math.min(g.s, b[s]) * 0.5) { g.L.push(b); g.c = g.L.reduce((m, x) => m + x[p] + x[s] / 2, 0) / g.L.length; g.s = Math.max(g.s, b[s]); } else G.push({ L: [b], c, s: b[s] }); });
    if (G.length > 2) { const lo = G[0].c - G[0].s / 2, hi = G.at(-1).c + G.at(-1).s / 2, gap = (hi - lo - G.reduce((m, g) => m + g.s, 0)) / (G.length - 1); if (gap >= 0) { let at = lo; for (const g of G) { g.c = at + g.s / 2; at += g.s + gap; } } }
    for (const g of G) for (const b of g.L) b[p] = g.c - b[s] / 2;
  }
  return out;
}
