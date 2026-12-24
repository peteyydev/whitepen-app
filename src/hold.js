/* What you have hold of. Solid corners grip it, dimension lines measure it while you change its size, and guides line it up with its neighbours. White is the pen's, so none of this looks like something you drew. */
import { CM } from './content.js';
import { ring } from './ties.js';

export const cm = (u) => `${(Math.round((u / CM) * 10) / 10).toFixed(1)} cm`;
export const around = (L) => { const x = Math.min(...L.map((b) => b.x)), y = Math.min(...L.map((b) => b.y)); return { x, y, w: Math.max(...L.map((b) => b.x + b.w)) - x, h: Math.max(...L.map((b) => b.y + b.h)) - y }; };
const over = (a, b, p, s) => a[p] < b[p] + b[s] && b[p] < a[p] + a[s];
const apart = (a, b) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));

/* ---- Lining up. Edges and middles of what is nearby, or an even gap between two neighbours. `tol` is in sheet units. ---- */
function along(b, others, tol, p, s, q, t) {
  let best = null;
  const offer = (d, o) => { if (Math.abs(d) > tol) return; const cost = Math.abs(d) + o.far * 0.035 - (o.even ? tol * 0.4 : 0); if (!best || cost < best.cost) best = { d, cost, ...o }; };
  for (const o of others) {
    const far = apart(b, o), mine = [b[p], b[p] + b[s] / 2, b[p] + b[s]], its = [o[p], o[p] + o[s] / 2, o[p] + o[s]];
    for (const [i, j] of [[0, 0], [1, 1], [2, 2], [0, 2], [2, 0]]) offer(its[j] - mine[i], { at: its[j], o, far });
  }
  const row = others.filter((o) => over(b, o, q, t)), lo = row.filter((o) => o[p] + o[s] <= b[p] + tol).sort((m, n) => n[p] + n[s] - m[p] - m[s])[0], hi = row.filter((o) => o[p] >= b[p] + b[s] - tol).sort((m, n) => m[p] - n[p])[0];
  if (lo && hi) offer((lo[p] + lo[s] + hi[p] - b[s]) / 2 - b[p], { even: [lo, hi], far: 0 });
  return best;
}
export function lineUp(b, others, tol) {
  const x = along(b, others, tol, 'x', 'w', 'y', 'h'), y = along(b, others, tol, 'y', 'h', 'x', 'w'), to = { ...b, x: b.x + (x?.d || 0), y: b.y + (y?.d || 0) }, G = [], near = [x, y].flatMap((k) => (k ? k.even || [k.o] : [])).map((o) => o.id);
  const add = (k, p, s, q, t) => {
    if (!k) return;
    if (k.even) { const [lo, hi] = k.even, m = Math.max(lo[q], hi[q], to[q]), n = Math.min(lo[q] + lo[t], hi[q] + hi[t], to[q] + to[t]), c = n > m ? (m + n) / 2 : to[q] + to[t] / 2; G.push({ dim: p, at: c, a: lo[p] + lo[s], b: to[p] }, { dim: p, at: c, a: to[p] + to[s], b: hi[p] }); return; }
    const o = k.o, a = Math.min(o[q], to[q]), z = Math.max(o[q] + o[t], to[q] + to[t]), gap = to[q] >= o[q] + o[t] ? [o[q] + o[t], to[q]] : o[q] >= to[q] + to[t] ? [to[q] + to[t], o[q]] : null;
    G.push({ line: p, at: k.at, a, b: z }); if (gap && gap[1] - gap[0] > 1) G.push({ gap: q, at: k.at, a: gap[0], b: gap[1] });
  };
  add(x, 'x', 'w', 'y', 'h'); add(y, 'y', 'h', 'x', 'w');
  return { x: to.x, y: to.y, guides: G, near };
}

/* ---- Drawing it, in screen pixels, so the lines stay one weight at any zoom ---- */
const n = (v) => Math.round(v * 2) / 2, line = (x1, y1, x2, y2, c = '') => `<path class="${c}" d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}"/>`;
const wide = (s) => s.length * 7 + 8;
const label = (x, y, s) => `<text x="${n(x)}" y="${n(y + 4.5)}">${s}</text>`;
/* A slash at each end, the way a draughtsman ticks off a length. When the number will not fit between them, it goes past the end. */
function dim(x1, y1, x2, y2, s) {
  const l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l, tick = (x, y) => { const c = (ux - uy) * 4.5, d = (uy + ux) * 4.5; return line(x - c, y - d, x + c, y + d, 'tick'); };
  const need = Math.abs(ux) * wide(s) + Math.abs(uy) * 18 + 16, out = l < need, k = out ? l + need / 2 : l / 2;
  /* The line stops either side of its number. */
  const g = (need - 10) / 2, run = out ? line(x1, y1, x1 + ux * (l + 8), y1 + uy * (l + 8)) : line(x1, y1, x1 + ux * (k - g), y1 + uy * (k - g)) + line(x1 + ux * (k + g), y1 + uy * (k + g), x2, y2);
  return run + tick(x1, y1) + tick(x2, y2) + label(x1 + ux * k, y1 + uy * k, s);
}
const PAD = 8, OFF = 26;
/* `room` is what can be seen of the sheet, as [left, top, right, bottom]. A dimension that would fall off it moves to the other side. */
export function drawHold({ box, els, band, busy, sizing, guides, cam, room, fresh, stick, trail, inside }) {
  const X = (v) => v * cam.z + cam.x, Y = (v) => v * cam.z + cam.y; let out = '';
  /* What an arrow is about to hold on to. */
  if (stick) { const m = (stick.type === 'diamond' ? 12 : 7) / cam.z, R = ring(stick, { x: stick.x - m, y: stick.y - m, w: stick.w + m * 2, h: stick.h + m * 2 }); out += `<polygon class="stick" points="${R.map(([a, b]) => `${n(X(a))},${n(Y(b))}`).join(' ')}"/>`; }
  /* The rest of the group you have gone into. */
  if (inside) out += `<rect class="frame deep" x="${n(X(inside.x) - PAD - 7)}" y="${n(Y(inside.y) - PAD - 7)}" width="${n(inside.w * cam.z + PAD * 2 + 14)}" height="${n(inside.h * cam.z + PAD * 2 + 14)}"/>`;
  if (box && !trail) {
    const x = X(box.x) - PAD, y = Y(box.y) - PAD, w = box.w * cam.z + PAD * 2, h = box.h * cam.z + PAD * 2, r = x + w, b = y + h, one = els.length === 1 && els[0], text = one?.type === 'text';
    if (one && (one.type === 'line' || one.type === 'arrow')) {
      const P = one.pts.map(([a, c]) => [X(one.x + a), Y(one.y + c)]), [p, q] = P, len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      out += P.slice(1).map((b, i) => { const a = P[i]; return busy || Math.hypot(b[0] - a[0], b[1] - a[1]) < 70 ? '' : `<g class="grip" data-h="m${i}"><circle class="hit" cx="${(a[0] + b[0]) / 2}" cy="${(a[1] + b[1]) / 2}" r="12"/><circle class="end bend" cx="${n((a[0] + b[0]) / 2)}" cy="${n((a[1] + b[1]) / 2)}" r="3"/></g>`; }).join('');
      out += P.map(([a, c], i) => `<g class="grip" data-h="${i}"><circle class="hit" cx="${a}" cy="${c}" r="14"/><circle class="end" cx="${n(a)}" cy="${n(c)}" r="5"/></g>`).join('');
      if (sizing && P.length === 2) {
        /* Measured alongside, on whichever side is higher up the sheet, and always read from left to right. */
        const [s, e] = p[0] <= q[0] ? [p, q] : [q, p], ux = (e[0] - s[0]) / len, uy = (e[1] - s[1]) / len; let nx = uy * OFF, ny = -ux * OFF; if (Math.min(s[1], e[1]) + ny < room[1] + 10) { nx = -nx; ny = -ny; }
        const deg = Math.round(Math.abs((Math.atan2(uy, ux) * 180) / Math.PI)), f = 6 / OFF, g = 1.25;
        out += `<g class="dims"${fresh ? ' data-fresh' : ''}>${[s, e].map((v) => line(v[0] + nx * f, v[1] + ny * f, v[0] + nx * g, v[1] + ny * g, 'ext')).join('')}${dim(s[0] + nx, s[1] + ny, e[0] + nx, e[1] + ny, cm(Math.hypot(one.pts[1][0] - one.pts[0][0], one.pts[1][1] - one.pts[0][1])) + (deg % 90 ? `  ${deg}°` : ''))}</g>`;
      }
    } else {
      const H = 22, K = 9;
      out += `<rect class="frame" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/>`;
      const corner = (id, cx, cy, sx, sy) => `<g class="grip g-${id}" data-h="${id}"><rect class="hit" x="${cx - (sx > 0 ? H - 8 : 8)}" y="${cy - (sy > 0 ? H - 8 : 8)}" width="${H}" height="${H}"/><rect class="knob" x="${n(cx) - K / 2}" y="${n(cy) - K / 2}" width="${K}" height="${K}"/></g>`;
      out += corner('nw', x, y, 1, 1) + corner('ne', r, y, -1, 1) + corner('sw', x, b, 1, -1) + corner('se', r, b, -1, -1);
      if (text) out += `<g class="grip g-e" data-h="e"><rect class="hit" x="${r - 7}" y="${y + h / 2 - 10}" width="20" height="20"/><rect class="knob" x="${n(r) - 2.5}" y="${n(y + h / 2) - 8}" width="5" height="16"/></g>`;
      /* Lettering is not something you measure. */
      if (sizing && els.some((v) => v.type !== 'text')) {
        const x1 = x + PAD, x2 = r - PAD, y1 = y + PAD, y2 = b - PAD; let d = '';
        if (x2 - x1 > 3) { const low = b + OFF + 10 < room[3], v = low ? b + OFF - PAD : y - OFF + PAD > room[1] + 10 ? y - OFF + PAD : b - OFF - 8, a = low ? b + 4 : v < y ? y - 4 : v - 6, z = v < a ? v - 6 : v + 6; d += line(x1, a, x1, z, 'ext') + line(x2, a, x2, z, 'ext') + dim(x1, v, x2, v, cm(box.w)); }
        if (y2 - y1 > 3) { const far = r + OFF + 34 < room[2], v = far ? r + OFF - PAD : x - OFF - 34 > room[0] ? x - OFF + PAD : r - OFF - 24, a = far ? r + 4 : v < x ? x - 4 : v - 6, z = v < a ? v - 6 : v + 6; d += line(a, y1, z, y1, 'ext') + line(a, y2, z, y2, 'ext') + dim(v, y1, v, y2, cm(box.h)); }
        out += `<g class="dims"${fresh ? ' data-fresh' : ''}>${d}</g>`;
      }
    }
  }
  /* A gap too small to hold its number does without one. */
  const say = (guides || []).filter((g) => !g.gap || (g.b - g.a) * cam.z > (g.gap === 'x' ? wide(cm(g.b - g.a)) + 26 : 40));
  for (const g of say) {
    const v = g.line || g.gap || g.dim;
    if (g.line) {
      const [a, z] = v === 'x' ? [Y(g.a) - 10, Y(g.b) + 10] : [X(g.a) - 10, X(g.b) + 10], t = say.find((o) => o.gap && o.gap !== v && o.at === g.at), at = v === 'x' ? X(g.at) : Y(g.at), seg = (m, o) => (o > m ? (v === 'x' ? line(at, m, at, o, 'guide') : line(m, at, o, at, 'guide')) : '');
      if (!t) out += seg(a, z); else { const mid = v === 'x' ? Y((t.a + t.b) / 2) : X((t.a + t.b) / 2), h = v === 'x' ? 12 : wide(cm(t.b - t.a)) / 2 + 2; out += seg(a, mid - h) + seg(mid + h, z); }
    }
    else if (g.gap) out += v === 'x' ? label(X((g.a + g.b) / 2), Y(g.at), cm(g.b - g.a)) : label(X(g.at), Y((g.a + g.b) / 2), cm(g.b - g.a));
    else out += v === 'x' ? dim(X(g.a), Y(g.at), X(g.b), Y(g.at), cm(g.b - g.a)) : dim(X(g.at), Y(g.a), X(g.at), Y(g.b), cm(g.b - g.a));
  }
  if (band) out += `<rect class="net" x="${n(X(band.x))}" y="${n(Y(band.y))}" width="${n(band.w * cam.z)}" height="${n(band.h * cam.z)}"/>`;
  return out;
}
