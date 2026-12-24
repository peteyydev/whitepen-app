/* The roller a sheet runs out from. */
import { rings } from './project.js';

/* The rollers stand `lip` proud of the paper. */
export const ROLLER = { lip: 9 };
export const rod = (cls, n = 1) => `<i class="rod ${cls}"><i class="line"></i><svg viewBox="0 0 60 22" preserveAspectRatio="none">${rings(Math.min(n, 4), [30, 11])}</svg></i>`;
/* The mark along a roller goes round as it turns, so you can see that it is the roller moving the paper. */
export const turn = (n, x) => { const a = ((x * 2 + 0.31) % 1 + 1) % 1, p = (1 - Math.cos(a * 2 * Math.PI)) / 2; n.firstChild.style.left = `${(1 - p) * 100}%`; n.firstChild.style.opacity = a < 0.5 ? Math.sin(a * 2 * Math.PI) : 0; };
