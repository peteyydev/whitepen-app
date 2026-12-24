/* Tick boxes. They are letters, drawn with the same pen as the rest, so a list with boxes is still just writing: it wraps, grows, copies and prints like any other. */
export const OPEN = '☐', DONE = '☑';
export const boxed = (t) => /[☐☑]/.test(t);
export const flip = (t, at) => t.slice(0, at) + (t[at] === OPEN ? DONE : OPEN) + t.slice(at + 1);
/* The start of a line that has one, and what you type to get one. */
export const HEAD = /^([ \t]*)[☐☑][ \t]?/;
export const TYPED = /(?:^|\n)[ \t]*((?:[-*+] )?\[( |x|X)?\])$/;
/* Lists from somewhere else come with brackets. */
export const boxes = (t) => t.replace(/^([ \t]*)(?:[-*+] )?\[( |x|X)?\](?:[ \t]|$)/gm, (_, s, x) => `${s}${x?.trim() ? DONE : OPEN} `);
/* A line without its box, for a title. */
export const bare = (t) => t.replace(HEAD, '');
/* Lines you never got round to filling in. */
export const trim = (t) => (boxed(t) ? t.replace(/(?:\n[ \t]*[☐☑]?[ \t]*)+$/, '') : t);
/* No boxes yet: every line gets one. Otherwise tick them all, or clear them all when they are done. */
export const tickAll = (t) => (!boxed(t) ? t.replace(/^([ \t]*)(?=\S)/gm, `$1${OPEN} `) : t.includes(OPEN) ? t.replaceAll(OPEN, DONE) : t.replaceAll(DONE, OPEN));

/* ---- Inside something you are writing. Positions are counted in letters from its start. ---- */
export function spot(node) {
  const s = getSelection(); if (!s.rangeCount || !node.contains(s.anchorNode)) return null;
  const r = s.getRangeAt(0), b = document.createRange(); b.selectNodeContents(node); b.setEnd(r.startContainer, r.startOffset);
  const before = b.toString(), all = node.textContent, a = before.lastIndexOf('\n') + 1, z = all.indexOf('\n', before.length); return { at: before.length, before, a, line: all.slice(a, z < 0 ? undefined : z), flat: r.collapsed };
}
export function span(node, a, z) {
  const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), r = document.createRange(); let n, i = 0, last = null; r.selectNodeContents(node); r.collapse(true);
  while ((n = w.nextNode())) { const l = n.length; last = n; if (a >= i && a <= i + l) r.setStart(n, a - i); if (z >= i && z <= i + l) { r.setEnd(n, z - i); return r; } i += l; }
  if (last) r.setEnd(last, last.length); return r;
}
const choose = (r) => { const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
export const caret = (node, at) => choose(span(node, at, at));
/* Typed for you, so undo while you write takes it back like anything else. */
/* A line at a time, because a break inside inserted text becomes a block of its own, and then nothing can be counted. */
export function put(text) { text.split('\n').forEach((l, i) => { if (i) document.execCommand('insertLineBreak'); if (l) document.execCommand('insertText', false, l); }); }
export function swap(node, a, z, text) { choose(span(node, a, z)); document.execCommand(text ? 'insertText' : 'delete', false, text); }
