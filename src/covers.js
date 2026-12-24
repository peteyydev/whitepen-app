/* What a folder can be made of. Each one is two pictures: the back with its tab, and the front, which tips open. */
import { store } from './store.js';
import { setOf } from './project.js';

export const GROUPS = {
  Paper: { blue: 'Cobalt', green: 'Pine', rose: 'Rose', rust: 'Rust', sand: 'Sand', navy: 'Navy', ink: 'Ink', white: 'White', kraft: 'Kraft', airmail: 'Airmail' },
  Drawn: { boat: 'Sail plan', plan: 'Floor plan', map: 'River map', starry: 'Star chart', guitar: 'Guitar', bike: 'Road bike', garden: 'Garden', windrose: 'Compass', chalk: 'Chalkboard' },
  'Cloth and hide': { denim: 'Denim', corduroy: 'Corduroy', tweed: 'Tweed', tartan: 'Tartan', knit: 'Knit', puffer: 'Puffer', sashiko: 'Sashiko', gingham: 'Gingham', leather0: 'Leather', croc: 'Croc' },
  'Fur and nature': { fur: 'Pink fur', cow: 'Cow', zebra: 'Zebra', leopard: 'Leopard', shearling: 'Shearling', grass: 'Grass', leaves: 'Leaves', petals: 'Petals', cloud: 'Cloud', water: 'Water' },
  'Stone and metal': { concrete0: 'Concrete', marble: 'Marble', terrazzo: 'Terrazzo', walnut: 'Walnut', steel: 'Steel', brass: 'Brass', carbon: 'Carbon', studs: 'Studs', glass: 'Glass', disc: 'Disc' },
};
export const COVERS = Object.assign({}, ...Object.values(GROUPS));

/* A folder nobody has chosen one for takes after its sheets. */
const BY = { blue: 'blue', green: 'green', pink: 'rose', rust: 'rust', red: 'croc', purple: 'windrose', teal: 'garden', black: 'ink', white: 'white' };
export const coverOf = (b) => (COVERS[b.cover] ? b.cover : BY[setOf(b).b.color] || 'blue');
/* And the sheets in a new folder start out matching it. */
const INK = { green: 'green', rose: 'pink', rust: 'rust', kraft: 'rust', ink: 'black', white: 'white', plan: 'green', map: 'pink', guitar: 'black', bike: 'rust', garden: 'teal', windrose: 'purple', chalk: 'black', corduroy: 'rust', tweed: 'black', tartan: 'red', knit: 'red', puffer: 'red', gingham: 'rust', leather0: 'rust', croc: 'red', fur: 'pink', cow: 'black', zebra: 'black', leopard: 'rust', shearling: 'rust', grass: 'green', leaves: 'rust', petals: 'pink', water: 'teal', concrete0: 'black', terrazzo: 'teal', walnut: 'rust', steel: 'black', brass: 'rust', carbon: 'black', studs: 'black', glass: 'black', disc: 'purple' };
export const inkOf = (id) => INK[id] || 'blue';
/* A new one starts with a folder you are not using yet. */
export const fresh = () => { const used = new Set(store.books.map(coverOf)), L = Object.keys(COVERS); return L.find((id) => !used.has(id)) || L[store.books.length % L.length]; };

/* The front stands in its own little room, so it can lean towards you. What goes between it and the back is `inside`. */
export const folder = (id, inside = '') => `<span class="fo m-${id}"><i class="bk"></i><i class="pp"></i>${inside}<span class="lid"><i class="fr"></i></span></span>`;
export const mini = (id) => `<span class="fo mini m-${id}" aria-hidden="true"><i class="bk"></i><i class="fr"></i></span>`;
