/* Nothing to save: every change is in a file a moment after you make it. The files themselves are looked after by electron/disk.mjs. This says what is new, and nothing else. */
import { store, uid, COLORS } from './store.js';
import { COMPUTER } from './ui.js';
import { setOf, restore } from './project.js';
import { SHEET } from './content.js';
import { soundWords, learned } from './find.js';
import { soundDeep } from './page.js';

export const disk = window.whitepen;
const WAIT = 300, MOST = 2000, AGAIN = 5000;
let on = false, busy = null, more = false, timer = 0, since = 0, shelfWas = '', tell = (/** @type {any} */ t) => {}, trouble = null, unsaid = false;
const known = new Map(), keyOf = new Map(), srcOf = new Map();
/* What you deleted, newest first. */
export const bin = [];
/* Sheets about to be written over by an older one. How they are now is kept as a copy first. */
export const hold = new Set();

/* ---- What a folder looks like in its file ---- */
const picture = (src) => { if (!keyOf.has(src)) { const k = uid() + uid(); keyOf.set(src, k); srcOf.set(k, src); } return keyOf.get(src); };
export const keyFor = (src) => keyOf.get(src);
const sheetOf = (s, pics) => JSON.stringify({ whitepen: 1, id: s.id, w: s.w, h: s.h, t: s.t, paper: s.paper, color: s.color, els: s.pages[0] }, (k, v) => { if (k !== 'src' || !String(v).startsWith('data:')) return v; const p = picture(v); pics.add(p); return '@' + p; });
function pack(id, where, name, about, L) { const pics = new Set(), sheets = new Map(L.map((s) => [s.id, sheetOf(s, pics)])); return { id, where, name, about: JSON.stringify({ whitepen: 1, id, name, ...about, order: L.map((s) => s.id) }), sheets, pics }; }
const packBook = (b, where, gone) => { const S = setOf(b); return pack(b.id, where, b.name, { color: b.color, cover: b.cover, pin: b.pin, seen: b.seen, on: S.at, gone }, S.sheets); };
const packGone = (x) => (x.kind === 'folder' ? packBook(x.b, 'bin', { kind: 'folder', at: x.at }) : pack(x.id ||= `bin-${x.s.id}-${uid()}`, 'bin', x.from.name, { gone: { kind: 'sheet', at: x.at, from: x.from } }, [x.s]));

export const looseSheet = (s, name) => ({ id: s.id, w: s.w || SHEET.w, h: s.h || SHEET.h, t: s.t, paper: s.paper, color: s.color in COLORS ? s.color : 'blue', pages: [s.els || s.pages[0]], name });
/* The words of a text you never typed into are not worth keeping. A picture that has gone missing leaves its place, so it is not lost for good. */
/* A sheet can come from somebody else, so what is in it is looked at before it is drawn. */
const num = (...L) => L.every(Number.isFinite), word = (...L) => L.every((v) => v === undefined || v === null || /^[\w-]*$/.test(v)), pts = (L, n) => Array.isArray(L) && L.length >= n && L.every((p) => Array.isArray(p) && num(p[0], p[1]));
function sound(e) {
  if (!e || !num(e.x, e.y) || !word(e.id, e.size, e.align, e.in, e.line, e.hatch) || !(e.nib === undefined || num(e.nib)) || !(e.k === undefined || num(e.k)) || !(e.w === undefined || num(e.w)) || !(e.h === undefined || num(e.h))) return false;
  return { text: () => typeof e.text === 'string', pen: () => pts(e.pts, 1), line: () => pts(e.pts, 2), arrow: () => pts(e.pts, 2), image: () => typeof e.src === 'string' && /^(data:image\/|@)/.test(e.src) && num(e.w, e.h), rect: () => num(e.w, e.h), diamond: () => num(e.w, e.h), ellipse: () => num(e.w, e.h) }[e.type]?.() ?? false;
}
function readSheet({ id, json }, pics) { const s = JSON.parse(json, (k, v) => (k === 'src' && typeof v === 'string' && v[0] === '@' && pics[v.slice(1)]) || v); if (!s.els.every(sound) || !(s.w === undefined || num(s.w, s.h))) throw new Error('Not a sheet Whitepen can draw'); s.els.forEach((e) => { if ('said' in e && !soundWords(e.said)) delete e.said; if ('deep' in e && !soundDeep(e.deep)) delete e.deep; }); return { ...s, id, w: s.w || SHEET.w, h: s.h || SHEET.h, els: s.els.filter((e) => e.type !== 'text' || e.text?.trim()) }; }
const learn = (pics) => { for (const [k, v] of Object.entries(pics)) if (!keyOf.has(v)) { keyOf.set(v, k); srcOf.set(k, v); } };
function unpack(r) {
  const a = r.about, L = r.sheets.map((s) => readSheet(s, r.pics)); learn(r.pics); for (const [k, v] of Object.entries(r.words || {})) if (r.pics[k]) learned(r.pics[k], v);
  if (a.gone?.kind === 'sheet') return bin.push({ kind: 'sheet', id: r.id, at: a.gone.at, from: a.gone.from || { id: '', name: a.name }, s: looseSheet(L[0], a.name) });
  /* A folder you duplicated in Finder gets sheets of its own. */
  if (r.copied) L.forEach((s) => { s.id = `${r.id}-${uid()}`; });
  const b = { id: r.id, name: a.name || 'Untitled', color: a.color in COLORS ? a.color : L[0].color in COLORS ? L[0].color : 'blue', when: '', at: 0, seen: a.seen || 0, pages: [[], []] };
  if (a.cover) b.cover = a.cover; if (a.pin) b.pin = true; restore(b, a.on, L);
  if (r.where === 'bin') bin.push({ kind: 'folder', at: a.gone?.at || Date.now(), b }); else store.books.push(b);
}

/* When it was last drawn on, the way you would say it. */
export function ago(t, now = new Date()) {
  const d = new Date(t), day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((+day(now) - +day(d)) / 864e5);
  if (+now - +d < 12e4) return 'Just now'; if (n <= 0) return 'Today'; if (n === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', n < 7 ? { weekday: 'long' } : d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'long' } : { month: 'long', year: 'numeric' });
}

/* ---- Opening ---- */
/* One folder that cannot be read is left alone on the disk and named. The rest open as usual. */
export let first = false;
const WHY = { NOPLACE: 'Whitepen can’t find your folders. If they’re on another drive, plug it in, then try again.', EPERM: 'Your Mac isn’t letting Whitepen into your folders. Turn it on in System Settings, Privacy & Security, Files & Folders, then try again.' }; WHY.EACCES = WHY.EPERM;
export async function load() {
  const r = await disk.open(); known.clear(); keyOf.clear(); srcOf.clear(); store.books = []; store.history.clear(); bin.length = 0; on = false;
  if (r.error) { say({ kind: 'closed', text: `${WHY[r.error.code] || 'Whitepen couldn’t open your folders.'} Nothing you do now is kept.`, act: 'Try again', run: () => location.reload() }); return; }
  const broken = r.broken.map((n) => `“${n}”`);
  for (const x of r.books) try {
    unpack(x); const now = pack1(x.id); if (!now) continue; const was = new Map(x.sheets.map((s) => [s.id, x.stale ? '' : now.sheets.get(s.id) ?? ''])); known.set(x.id, { ...now, about: x.stale ? '' : now.about, sheets: was, pics: new Set(Object.keys(x.pics)) });
  } catch { broken.push(`“${x.about?.name || 'A folder'}”`); }
  const sh = r.shelf || {}, order = sh.order || [], rank = (b) => { const i = order.indexOf(b.id); return i < 0 ? -1 : i; };
  store.books.sort((a, b) => rank(a) - rank(b)); bin.sort((a, b) => b.at - a.at); store.last = sh.last; store.sort = ['last', 'name', 'own'].includes(sh.sort) ? sh.sort : 'last'; shelfWas = r.shelf || r.first ? JSON.stringify(shelf()) : ''; /* With nothing kept yet there is nothing to write, or next time would not be the first. */
  first = r.first; on = true; if (r.books.some((x) => x.stale)) touch(); if (broken.length) say({ kind: 'broken', text: `${broken.join(', ')} couldn’t be opened. ${broken.length > 1 ? 'They’re' : 'It’s'} still on your ${COMPUTER}, and nothing in ${broken.length > 1 ? 'them' : 'it'} was changed.`, act: 'OK', run: () => say(null) });
}
const shelf = () => ({ order: store.books.map((b) => b.id), last: store.last, sort: store.sort });
const pack1 = (id) => { const b = store.books.find((x) => x.id === id); if (b) return packBook(b, 'home'); const x = bin.find((y) => (y.kind === 'folder' ? y.b.id : y.id) === id); return x && packGone(x); };
/* Something else changed a file: iCloud or OneDrive, or you. Only looked for while nothing of yours is waiting. */
export async function news(idle, still) {
  const quiet = () => on && !busy && !unsaid && trouble?.kind !== 'failed' && idle(); if (!quiet() || await disk.changed() !== true || !quiet()) return false;
  still(true); try { await load(); } finally { still(false); } return true;
}

/* ---- Keeping ---- */
export function touch() {
  if (!on) return; const now = performance.now(); since ||= now; if (!unsaid) disk.dirty(unsaid = true);
  clearTimeout(timer); timer = setTimeout(save, Math.max(0, Math.min(WAIT, since + MOST - now)));
}
/* Only what is different from what is in the files. */
function news0() {
  const now = [...store.books.map((b) => packBook(b, 'home')), ...bin.map(packGone)], ids = new Set(now.map((p) => p.id)), put = [];
  for (const p of now) {
    const k = known.get(p.id), sheets = [...p.sheets].filter(([s, j]) => k?.sheets.get(s) !== j), drop = k ? [...k.sheets.keys()].filter((s) => !p.sheets.has(s)) : [], about = k?.about !== p.about || k.where !== p.where;
    if (sheets.length || drop.length || about) put.push({ p, msg: { id: p.id, where: p.where, name: p.name, whole: !k, about: about ? p.about : undefined, sheets, drop, pics: [...p.pics].filter((x) => !k?.pics.has(x)).map((x) => [x, srcOf.get(x)]), hold: sheets.map(([s]) => s).filter((s) => hold.has(s)) } });
  }
  /* What goes into Recently deleted is written there before it leaves its folder. */
  put.sort((a, b) => (a.p.where === 'bin' ? 0 : 1) - (b.p.where === 'bin' ? 0 : 1));
  const gone = [...known.keys()].filter((id) => !ids.has(id)), sh = JSON.stringify(shelf()); return put.length || gone.length || sh !== shelfWas ? { put, gone, sh } : null;
}
export function save() {
  clearTimeout(timer); since = 0; if (!on) return Promise.resolve(false); if (busy) { more = true; return busy; }
  /* It is over when it is over, however it ends: with nothing to do, with something wrong, or with it all written. */
  const p = busy = (async () => {
    await null;
    for (;;) {
      more = false; const job = news0(); if (!job) break;
      const r = await disk.save({ put: job.put.map((x) => x.msg), gone: job.gone, shelf: job.sh === shelfWas ? undefined : job.sh });
      if (r.error) { failed(r.error, job); return false; }
      for (const { p } of job.put) known.set(p.id, { ...p, pics: new Set([...(known.get(p.id)?.pics || []), ...p.pics]) }); job.gone.forEach((id) => known.delete(id)); shelfWas = job.sh; job.put.forEach((x) => x.msg.hold.forEach((s) => hold.delete(s)));
      /* Taken away while Whitepen was open. All of it is written again. */
      if (r.lost.length) { r.lost.forEach((id) => known.delete(id)); more = true; } if (!more) break;
    }
    if (!since) disk.dirty(unsaid = false); if (trouble?.kind === 'failed') say(null); return true;
  })().catch((e) => { console.error(e); failed({}, { put: [] }); return false; }).finally(() => { if (busy === p) busy = null; });
  return p;
}
function failed(e, job) {
  const name = job.put[0]?.p.name, what = name ? `“${name}”` : 'Your last change';
  say({ kind: 'failed', text: e.code === 'ENOSPC' ? `${what} isn’t being saved, because your disk is full. Make some room, then try again.` : WHY[e.code] && e.code !== 'NOPLACE' ? WHY[e.code] : `${what} isn’t being saved. Keep Whitepen open and try again.`, act: 'Try again', run: save });
  clearTimeout(timer); timer = setTimeout(save, AGAIN);
}
function say(t) { if (t?.kind === trouble?.kind && t?.text === trouble?.text) return; trouble = t; tell(t); }
export function onTrouble(f) { tell = f; if (trouble) f(trouble); }
export const troubled = () => trouble;
/* Before the window goes. */
export async function settled() { for (let i = 0; i < 5; i++) { if (!await save()) return !on; if (!unsaid) return true; } return !unsaid; }

/* How a sheet was, each time it was put by, newest first. */
export async function copiesOf(b, s) { await save(); const r = await disk.copies(b.id, s.id); if (r.error) return []; learn(r.pics); return r.list.map((c) => ({ t: c.t, els: readSheet({ id: s.id, json: c.json }, r.pics).els })); }

/* Everything you can change, you change with your hand or a key. */
for (const k of ['pointerup', 'keyup', 'input', 'change', 'focusout']) addEventListener(k, touch, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
