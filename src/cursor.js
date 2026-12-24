/* What you hold over the sheet. These are real system cursors, drawn once and handed to the browser, so they never trail your hand.
   White is ink: what the tool will leave (blue, on a white sheet). Yellow is the app: what it can pick up. Every mark has a rim of the sheet's own colour, so it still shows over a drawing. */
const BOX = 128, D = 2, INK = '#fff', PICK = '#ffd447', cache = new Map();
/* `paint` draws around 0,0, which is the exact point you click. */
function make(key, paint, fallback, reach = 32) {
  if (cache.has(key)) return cache.get(key);
  const s = Math.min(BOX, Math.ceil(reach) * 2), c = Object.assign(document.createElement('canvas'), { width: s * D, height: s * D }), g = c.getContext('2d');
  g.scale(D, D); g.translate(s / 2, s / 2); g.lineCap = 'round'; g.lineJoin = 'round'; paint(g);
  const out = `image-set(url("${c.toDataURL()}") ${D}x) ${s / 2} ${s / 2}, ${fallback}`;
  if (cache.size > 240) cache.clear(); cache.set(key, out); return out;
}
const P = (d) => new Path2D(d);
const line = (g, d, w, o, dash = []) => { const p = P(d); g.setLineDash([]); g.strokeStyle = o.rim; g.lineWidth = w + 3; g.stroke(p); g.setLineDash(dash); g.strokeStyle = o.ink || INK; g.lineWidth = w; g.stroke(p); g.setLineDash([]); };
const solid = (g, d, o, rim = 3.4) => { const p = P(d); g.strokeStyle = o.rim; g.lineWidth = rim; g.stroke(p); g.fillStyle = o.ink || INK; g.fill(p); };
const dot = (g, r, o) => { g.beginPath(); g.arc(0, 0, r + 1.5, 0, 7); g.fillStyle = o.rim; g.fill(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = o.ink || INK; g.fill(); };
const at = (g, x, y, k, a, f) => { g.save(); g.translate(x, y); g.rotate((a * Math.PI) / 180); g.scale(k, k); f(); g.restore(); };

/* A pointer cut with straight sides, like everything else here. It turns yellow over something it can pick up. */
const ARROW = 'M0 0 5.600 18.200 8.800 11 16.600 8.200Z';
/* A sample of each mark, hanging from the point you start it at. */
const SAMPLE = { pen: 'M0 0C7 0 4 13 11 13S15 3 22 6', line: 'M0 0 17 15', arrow: 'M0 0 18 16M10 16h8V8', rect: 'M0 0h20v14H0Z', diamond: 'M10 0 20 8 10 16 0 8Z', ellipse: 'M10 0C15.600 0 20 3.400 20 7.500S15.600 15 10 15 0 11.600 0 7.500 4.400 0 10 0Z' };
const DASH = { dash: [4.5, 4], chain: [7, 4, 0.5, 4] };

/* Words land with their middle on the point, at the height you see. `letter` shows when they will be new ones. */
function caret(g, o, letter) {
  const h = o.high, top = -h / 2, f = o.font;
  if (letter) { g.font = `${f}px "Architects Daughter"`; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = o.rim; g.strokeText('A', 6, 1); g.globalAlpha = 0.7; g.fillStyle = o.ink || INK; g.fillText('A', 6, 1); g.globalAlpha = 1; }
  line(g, `M0 ${top}V${-top}`, 2, o);
}
/* Rubs out whole pieces: a block. Rubs out only what it touches: a ring exactly as big as the bite. */
function rubber(g, o) {
  if (o.bite) { g.beginPath(); g.arc(0, 0, o.bite, 0, 7); g.strokeStyle = o.rim; g.lineWidth = 4.4; g.stroke(); g.strokeStyle = o.ink || INK; g.lineWidth = 1.6; g.stroke(); return; }
  const p = P('M-8-8H8V8H-8Z'); g.lineJoin = 'miter'; g.strokeStyle = o.rim; g.lineWidth = 5; g.stroke(p); g.fillStyle = o.rim; g.fill(p); g.strokeStyle = o.ink || INK; g.lineWidth = 2; g.stroke(p); g.lineJoin = 'round';
}
/* A sample of what the tool leaves, at its true weight and size. */
function sample(g, t, o) {
  if (t === 'text') return caret(g, o, !o.edit);
  if (t === 'eraser') return rubber(g, o);
  if (!o.busy) line(g, SAMPLE[t], o.w, o, t === 'pen' ? [] : DASH[o.kind]);
  dot(g, Math.max(o.busy ? 1.6 : 2.4, o.dot), o);
}
const PLAIN = { text: 'text' };

/* `o`: rim is a colour, w is the pen's width on screen, high and font are the lettering's, bite is the rubber's reach. */
export function cursor(t, o) {
  if (t === 'select') return make(`s${o.lit}${o.rim}${o.ink}`, (g) => solid(g, ARROW, { ...o, ink: o.lit ? o.pick || PICK : o.ink || INK }, 4), 'default', 22);
  const tall = Math.max(t === 'text' ? Math.max(o.high / 2 + 4, o.font + 8) : 0, 32);
  return make([t, ...Object.values(o)].join(), (g) => sample(g, t, o), PLAIN[t] || 'crosshair', tall);
}
/* A two-headed arrow, for things that stretch. */
export const stretch = (deg, ink, rim) => make(`x${deg}${ink}${rim}`, (g) => at(g, 0, 0, 1, deg, () => { g.lineJoin = 'miter'; solid(g, 'M-11 0-5-5V-1.200H5V-5L11 0 5 5V1.200H-5V5Z', { ink, rim }, 3.4); }), { 0: 'ew-resize', 90: 'ns-resize', 45: 'nwse-resize', '-45': 'nesw-resize' }[deg], 16);
export { PICK };
