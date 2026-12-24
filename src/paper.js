import { COLORS } from './store.js';

/* What a sheet is printed with. Each sheet keeps its own, and a new one takes after the sheet you were on. */
export const PAPERS = { crosses: 'Crosses', grid: 'Grid', dots: 'Dots', lines: 'Lines', iso: 'Isometric', none: 'Plain' };
export const paperOf = (s) => (s?.paper in PAPERS ? s.paper : 'crosses');

const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
/* A corner of each one, big enough to tell apart, and the colours as spots of ink. */
const tw = 96, th = 54, TILE = {
  crosses: rep(5, (i) => rep(3, (j) => `M${14 + i * 16} ${13 + j * 14}h4m-2-2v4`)),
  grid: rep(7, (i) => `M${12 + i * 12} 0V${th}`) + rep(4, (j) => `M0 ${9 + j * 12}H${tw}`),
  dots: rep(7, (i) => rep(4, (j) => `M${12 + i * 12} ${9 + j * 12}h.01`)),
  lines: rep(4, (j) => `M0 ${9 + j * 12}H${tw}`),
  iso: rep(4, (i) => `M${12 + i * 24} 0V${th}`) + rep(10, (i) => `M0 ${-56 + i * 12}l${tw} 55.4M0 ${i * 12}l${tw}-55.4`),
  none: '',
};
/* A whole small sheet of it, 250 by 166, cut off at the frame. */
const FULL = {
  crosses: rep(16, (i) => rep(10, (j) => `M${11.5 + i * 14} ${13 + j * 14}h3m-1.5-1.5v3`)), grid: rep(16, (i) => `M${13 + i * 14} 0V152`) + rep(10, (j) => `M0 ${13 + j * 14}H236`), dots: rep(16, (i) => rep(10, (j) => `M${13 + i * 14} ${13 + j * 14}h.01`)),
  lines: rep(10, (j) => `M0 ${13 + j * 14}H236`), iso: rep(16, (i) => `M${13 + i * 14} 0V152`) + rep(19, (i) => `M0 ${-139.5 + i * 16.17}l236 136.3M0 ${-3.2 + i * 16.17}l236-136.3`), none: '',
};
export const ruled = (k) => `<svg class="k-${k}" x="7" y="7" width="236" height="152" viewBox="0 0 236 152"><path d="${FULL[k]}"/></svg>`;
export const corner = (k) => `<svg class="k-${k}" viewBox="0 0 ${tw} ${th}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${TILE[k]}"/></svg>`;
export const tiles = (now, name) => Object.entries(PAPERS).map(([k, v]) => `<label class="tile"><input type="radio" name="${name}" value="${k}"${k === now ? ' checked' : ''}>${corner(k)}<span>${v}</span></label>`).join('');
export const inks = (now, name) => Object.entries(COLORS).map(([k, v]) => `<label class="ink c-${k}" title="${v}"><input type="radio" name="${name}" value="${k}" aria-label="${v}"${k === now ? ' checked' : ''}><i></i></label>`).join('');
