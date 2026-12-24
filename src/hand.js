/* What the welcome is written with: the strokes of a word, the time each one takes, and how things speed up and slow down. */
import strokes from './welcome.json';

export const W = 1400, H = 804; /* The welcome is drawn in units of its own, and this much of it is always in view. */
export const NIB = 10.4;
export const unit = (t) => Math.max(0, Math.min(1, t)), mix = (a, b, t) => a + (b - a) * t, f1 = (n) => Math.round(n * 10) / 10;
export const bez = (a, b, c, d) => { const f = (p, q, t) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3; return (x) => { if (x <= 0 || x >= 1) return unit(x); let lo = 0, hi = 1, t = x; for (let i = 0; i < 18; i++) { if (f(a, c, t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } return f(b, d, t); }; };
export const OUT = bez(0.22, 1, 0.36, 1), INOUT = bez(0.6, 0, 0.2, 1), EASE = bez(0.25, 0.1, 0.25, 1), MOVE = bez(0.32, 0.72, 0, 1), CSS_OUT = 'cubic-bezier(.22, 1, .36, 1)', CSS_MOVE = 'cubic-bezier(.32, .72, 0, 1)';
export const make = (tag, at = {}) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) n.setAttribute(k, at[k]); return n; };

/* "Whitepen": every letter is finished before the next one, so the dot follows its i and the bar follows its t. The last stroke is the line under it. */
const K = 0.515, OX = 700 - 915 * K, OY = 366 - 520 * K, FIRST = strokes[0].at, LAST = strokes.at(-2), SPAN = LAST.at + LAST.ms - FIRST;
export const WORD = strokes.slice(0, -1).map((s) => ({ at: (s.at - FIRST) / SPAN, ms: s.ms / SPAN, pts: s.pts.map(([x, y, m]) => [OX + x * K, OY + y * K, m / SPAN]) }));
export const UNDER = strokes.at(-1).pts.map(([x, y]) => [OX + x * K, OY + y * K]);

/* Points close together along a curve through a few of them. */
export const flow = (P, per = 9) => { const out = []; for (let i = 0; i < P.length - 1; i++) { const [a, b, c, d] = [P[i - 1] ?? P[i], P[i], P[i + 1], P[i + 2] ?? P[i + 1]]; for (let j = 0; j < per; j++) { const t = j / per, f = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3); out.push([f(0), f(1)]); } } out.push(P.at(-1)); return out; };
/* Gives strokes their times: long ones take longer, and the pen needs a moment to lift. */
export const pace = (S, lift, put) => {
  const k = 0.43, to = put ?? (([x, y]) => [(x - y * 0.1 + 52) * k, (y - 517) * k]), long = S.map((s) => s.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0)), all = long.reduce((a, b) => a + b * 0.8 + 40, 0) + lift * (S.length - 1); let at = 0;
  return S.map((s, i) => { const ms = (long[i] * 0.8 + 40) / all; let run = 0; const pts = s.map((p, j) => { if (j) run += Math.hypot(p[0] - s[j - 1][0], p[1] - s[j - 1][1]); const q = run / long[i]; return [...to(p), ms * (0.72 * q + 0.28 * q * q * (3 - 2 * q))]; }); pts.at(-1)[2] = ms; const o = { at, ms, pts }; at += ms + lift / all; return o; });
};
/* "Petey". The e and the t are the ones from "Whitepen", so both are in the same hand. The y runs back under the whole name. */
export const PETEY = (() => {
  const from = (id, dx) => strokes.find((s) => s.id === id).pts.map(([x, y]) => [x + dx, y]);
  return pace([flow([[6, 296], [3, 370], [1, 445], [0, 518]]), flow([[-14, 322], [30, 296], [84, 300], [108, 338], [92, 386], [46, 412], [4, 416]]), from('e1', 128 - 911), from('t', 340 - 820), from('bar', 340 - 820), from('e2', 400 - 1297),
    flow([[588, 384], [586, 428], [598, 470], [632, 482], [668, 456], [688, 412], [698, 380], [694, 440], [682, 520], [656, 588], [596, 626], [470, 634], [300, 622], [140, 616], [22, 632]])], 70);
})();
/* "xoxo", dashed off after it: no two the same size, none of them on the line. */
export const XOXO = (() => {
  const x = (cx, cy, r, t) => [[[-1, -0.95], [-0.15, 0.06], [1.05, 1]], [[1, -1.08], [0.1, -0.02], [-1.08, 0.98]]].map((s) => flow(s.map(([a, b]) => [cx + r * (a * Math.cos(t) - b * Math.sin(t)), cy + r * (a * Math.sin(t) + b * Math.cos(t))])));
  const o = (cx, cy, rx, ry, t) => flow(Array.from({ length: 12 }, (_, i) => { const a = -1.9 - (i / 11) * 6.75, g = 1 - i * 0.008, u = rx * g * Math.cos(a), v = ry * g * Math.sin(a); return [cx + u * Math.cos(t) - v * Math.sin(t), cy + u * Math.sin(t) + v * Math.cos(t)]; }), 5);
  return pace([...x(868, 466, 44, -0.12), o(982, 452, 45, 50, 0.2), ...x(1092, 440, 37, 0.2), o(1206, 412, 53, 47, -0.25)], 34);
})();

/* Handwriting that arrives one letter at a time, each of them whole. */
let ctx; const pen = () => { ctx ??= document.createElement('canvas').getContext('2d'); ctx.font = `100px ${getComputedStyle(document.documentElement).getPropertyValue('--hand')}`; return ctx; };
export const wide = (s, z) => (pen().measureText(s).width * z) / 100;
export function scribe(g, s, x, y, z, middle) { const w = wide(s, z), x0 = middle ? x - w / 2 : x, n = [], L = [...s]; L.forEach((c, i) => { if (c === ' ') return; const t = make('text', { x: x0 + wide(L.slice(0, i + 1).join(''), z) - wide(c, z), y, 'font-size': z, opacity: 0 }); t.textContent = c; g.append(t); n.push([t, i / L.length]); }); return { n, s, w, x: x0, y, z }; }
/* Both say how fast the pen is moving, for the sound of it. */
export function letterIn(l, k) { for (const [t, at] of l.n) t.setAttribute('opacity', k >= 1 ? 1 : unit((k - at) * l.s.length * 0.8)); return k > 0 && k < 1 ? 1.1 + 0.9 * Math.sin(k * l.s.length * 2.1) : 0; }
