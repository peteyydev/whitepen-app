/* What goes on the clipboard when words are copied out of a page. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { saidTurned } from '../src/find.js';
import { many, ordered, stood, tidied } from '../src/words.js';

/* A line of words: how far down, how far across, and what it says. Each letter is 100 wide. */
const line = (y, x, t, tall = 170) => { const W = t.split(' '); let at = x; return W.map((w, i) => { const r = [at, y, w.length * 100, tall, w + (i < W.length - 1 ? ' ' : '\n')]; at += (w.length + 1) * 100; return r; }); };
const copy = (said) => tidied(ordered(said), 0, Infinity);

test('an address keeps its lines, and a paragraph does not', () => {
  assert.equal(copy([...line(800, 1000, 'Harbour Lettings', 290), ...line(1330, 1000, '12 Quay Street'), ...line(1550, 1000, 'Bristol'), ...line(1770, 1000, 'BS1 4DJ'), ...line(2350, 1000, 'Thank you for your letter about the flat above the cafe. The'), ...line(2570, 1000, 'deposit is held by the scheme and will be returned within ten'), ...line(2800, 1000, 'working days.')]),
    'Harbour Lettings\n\n12 Quay Street\nBristol\nBS1 4DJ\n\nThank you for your letter about the flat above the cafe. The deposit is held by the scheme and will be returned within ten working days.');
});
test('a word split over two lines is one word again, and a list stays a list', () => {
  assert.equal(copy([...line(1000, 1000, 'The money comes back in ten days, less any agree-'), ...line(1220, 1000, 'ment made about the kitchen.')]), 'The money comes back in ten days, less any agreement made about the kitchen.');
  assert.equal(copy([...line(1000, 1000, '1. Bring the keys back to the office'), ...line(1220, 1000, '2. Read the meters and write them down'), ...line(1440, 1000, '3. Leave')]), '1. Bring the keys back to the office\n2. Read the meters and write them down\n3. Leave');
});
test('a short letter still has gaps between its paragraphs', () => {
  assert.equal(copy([...line(1000, 1000, 'Dear Mr Okonkwo,'), ...line(1500, 1000, 'Thank you for the letter.'), ...line(2000, 1000, 'Yours,'), ...line(2220, 1000, 'A. Penrose')]), 'Dear Mr Okonkwo,\n\nThank you for the letter.\n\nYours,\nA. Penrose');
});
test('prices read as a column of their own go back beside what they are for', () => {
  const bill = [...line(1000, 1000, 'Boiler service'), ...line(1220, 1000, 'Call-out'), ...line(1440, 1000, 'Total'), ...line(1000, 6000, '£84.00'), ...line(1220, 6000, '£45.00'), ...line(1440, 6000, '£129.00')];
  assert.equal(copy(bill), 'Boiler service £84.00\nCall-out £45.00\nTotal £129.00'); assert.equal(ordered(bill), ordered(bill));
});
test('part of a page', () => { const S = line(1000, 1000, 'The deposit of £1,670 is held'), t = S.map((r) => r[4]).join(''), a = t.indexOf('£'); assert.equal(tidied(S, a, a + 6), '£1,670'); assert.equal(tidied(S, 4, 4), ''); assert.equal(many('£1,670'), '1 word'); assert.equal(many('a b\nc'), '3 words'); });
test('on its side, or on its head, it is read as if it were not', () => {
  const S = [...line(1000, 1000, 'The deposit is held by the scheme and'), ...line(1300, 1000, 'will be returned within ten working days'), ...line(1600, 1000, 'of the end.')];
  for (const [turn, q] of [[0, 0], [90, 1], [180, 2], [270, 3]]) { const said = saidTurned(S, 1000, 1400, turn), o = stood(turn % 180 ? { said, W: 1400, H: 1000 } : { said, W: 1000, H: 1400 }); assert.equal(o.q, q); assert.equal(tidied(o.S, 0, Infinity), 'The deposit is held by the scheme and will be returned within ten working days of the end.'); o.S.forEach((r, i) => r.slice(0, 4).forEach((v, k) => assert.ok(Math.abs(v - S[i][k]) < 3))); }
});
