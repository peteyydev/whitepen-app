/* Your folders, as files on your computer.

   Whitepen/
     Kitchen.whitepen/          one folder. Finder shows it as a single file, Windows as a folder
       folder.json              its name, its cover, and the order of its sheets
       sheets/<id>.json         one sheet each, so drawing on one never rewrites the others
       pictures/<key>.png       pictures you put on them
       pictures/<key>.words     what a scan or a photo says, so Find can look in it
       copies/<id>/<time>.json  how a sheet was before, for going back in time
     .deleted/                  what you deleted, for 30 days
     .shelf.json                the order of the folders

   A file is written beside the old one and then takes its place, so a crash leaves the last good one and never half of one. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';

export const EXT = '.whitepen';
const BIN = '.deleted', SHELF = '.shelf.json', HOUR = 36e5, KEEP = 30 * 24 * HOUR;
const KIND = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp' };
/* Anything else a browser can show is kept under a name it can still be read by. */
const extOf = (mime) => Object.keys(KIND).find((k) => KIND[k] === mime) || { 'image/jpg': 'jpg', 'image/pjpeg': 'jpg' }[mime] || 'png';
const GOOD = /^[\w-]{1,80}$/, isJson = (n) => n.endsWith('.json') && !n.startsWith('.');
const newId = () => randomBytes(5).toString('hex');
const WIN = process.platform === 'win32';
const nfc = (s) => s.normalize('NFC'), same = (a, b) => nfc(a).toLowerCase() === nfc(b).toLowerCase();
const mark = (s) => `${s.mtimeMs}:${s.size}`;
const list = (d) => fs.readdir(d).catch((e) => { if (e.code === 'ENOENT') return []; throw e; });
const there = (p) => fs.stat(p).catch(() => null);
const refs = (json) => [...json.matchAll(/"src":"@([\w-]+)"/g)].map((m) => m[1]);
const check = (id) => { if (!GOOD.test(id)) throw new Error(`Not a name Whitepen would use: ${id}`); return id; };

/* A name for the file that Finder is happy with. Windows won’t have a few more characters, a full stop at the end, or the names it gave to printers and ports long ago. */
export function safe(name, win = WIN) {
  let s = nfc(String(name)).replace(win ? /[/:\\*?"<>|\u0000-\u001f\u007f]/g : /[/:\\\u0000-\u001f\u007f]/g, '-').replace(/\s+/g, ' ').replace(/^[.\s]+/, '').trim();
  while (Buffer.byteLength(s) > (win ? 120 : 200)) s = [...s].slice(0, -1).join(''); if (win) { s = s.replace(/[.\s]+$/, ''); if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)) s = `_${s}`; } return s.trim() || 'Untitled';
}
/* “Kitchen 2” is what a second folder called Kitchen gets, so it still counts as that name. */
/* A folder named on the other kind of computer counts too. */
const fits = (base, name) => [safe(name, false), safe(name, true)].some((s) => { const b = nfc(base); return b === s || (b.startsWith(s + ' ') && /^\d+$/.test(b.slice(s.length + 1))); });

/* On Windows, something looking at a file for a moment (a virus checker, OneDrive) stops it being moved. It is over soon. */
async function shift(a, b) { for (let i = 0; ; i++) try { return await fs.rename(a, b); } catch (e) { if (!WIN || i > 7 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; await new Promise((r) => setTimeout(r, 25 * 2 ** i)); } }
/* A name that starts with a full stop is hidden on a Mac. Windows has to be told. */
const hide = (p) => { if (WIN) execFile('attrib', ['+h', p], { windowsHide: true }, () => {}); };
const OURS = new Set(['.DS_Store', 'desktop.ini', 'Thumbs.db']);

async function write(file, data) {
  const tmp = path.join(path.dirname(file), `.tmp-${randomBytes(6).toString('hex')}`);
  try { const f = await fs.open(tmp, 'wx'); try { await f.writeFile(data); await f.sync(); } finally { await f.close(); } await shift(tmp, file); }
  catch (e) { await fs.rm(tmp, { force: true }).catch(() => {}); throw e; }
  return mark(await fs.stat(file));
}

export class Disk {
  constructor(place, { trash = (p) => fs.rm(p, { recursive: true, force: true }), now = Date.now } = {}) { this.place = place; this.trash = trash; this.now = now; this.files = new Map(); this.skipped = new Set(); this.line = Promise.resolve(); }
  get bin() { return path.join(this.place, BIN); }
  /* One thing at a time, in the order it was asked for. */
  /** @param {() => any} f @returns {Promise<any>} */
  next(f) { const p = this.line.then(f); this.line = p.catch(() => {}); return p; }

  /* ---- Opening ---- */
  open() { return this.next(async () => {
    /* A drive that is not plugged in is not the same as having no folders. */
    if (!await there(this.place)) { if (!await there(path.dirname(this.place))) throw Object.assign(new Error('The place your folders are kept is not there'), { code: 'NOPLACE' }); await fs.mkdir(this.place); }
    this.files.clear(); this.skipped.clear(); const books = [], broken = [];
    const home = (await list(this.place)).filter((n) => n.endsWith(EXT) && !n.startsWith('.')), gone = (await list(this.bin)).filter((n) => n.endsWith(EXT));
    /** @type {any[]} */
    const all = await Promise.all([...home.map((n) => ['home', path.join(this.place, n)]), ...gone.map((n) => ['bin', path.join(this.bin, n)])].map(async ([where, dir]) => {
      try { return { where, dir, ...await this.read(dir) }; } catch (e) { return { where, dir, bad: e }; }
    }));
    /* A folder duplicated in Finder says it is the other one. The one with the right name keeps the claim. */
    const claim = (r) => (r.where === 'home' && fits(path.basename(r.dir, EXT), r.about?.name ?? '') && !/ \d+$/.test(path.basename(r.dir, EXT)) ? 0 : 1);
    for (const r of all.sort((a, b) => claim(a) - claim(b))) {
      const base = path.basename(r.dir, EXT); if (r.bad) { this.skipped.add(r.dir); if (r.where === 'home') broken.push(base); continue; }
      const about = r.about || {}; let { id } = about, stale = !r.about || r.mended;
      if (!GOOD.test(id || '') || this.files.has(id)) { r.copied = this.files.has(id); id = newId(); stale = true; }
      if (r.where === 'home' && !fits(base, about.name ?? '')) { about.name = nfc(base); stale = true; }
      this.files.set(id, { dir: r.dir, where: r.where, marks: r.marks });
      books.push({ id, where: r.where, about, sheets: r.sheets, pics: r.pics, words: r.words, stale, copied: !!r.copied });
    }
    let shelf = null; try { shelf = JSON.parse(await fs.readFile(path.join(this.place, SHELF), 'utf8')); } catch {}
    this.next(() => this.tidy()).catch(() => {});
    return { books, broken, shelf, first: !shelf && !all.length };
  }); }
  async read(dir) {
    const marks = new Map(), names = (await fs.readdir(path.join(dir, 'sheets')).catch(() => [])).filter(isJson); let about = null, mended = false;
    const af = path.join(dir, 'folder.json'), at = await there(af);
    if (at) { marks.set('', mark(at)); try { about = JSON.parse(await fs.readFile(af, 'utf8')); if (!about || typeof about !== 'object') about = null; } catch (e) { if (!(e instanceof SyntaxError)) throw e; } }
    if (about?.whitepen > 1) throw new Error('Made by a newer Whitepen');
    /* Two computers drew on one sheet, and iCloud kept both, the second as “x 2.json”. It becomes a sheet of its own. */
    for (const [i, n] of names.entries()) if (!GOOD.test(n.slice(0, -5))) { const to = `${newId()}.json`; await fs.rename(path.join(dir, 'sheets', n), path.join(dir, 'sheets', to)); names[i] = to; mended = true; }
    const sheets = new Map();
    await Promise.all(names.map(async (n) => {
      const id = n.slice(0, -5), f = path.join(dir, 'sheets', n), json = await fs.readFile(f, 'utf8'); marks.set(id, mark(await fs.stat(f)));
      if (whole(json)) return sheets.set(id, json);
      /* Damaged. The newest copy stands in for it, and the damaged one is kept to one side. */
      for (const c of await this.past(dir, id)) { const old = await fs.readFile(c.file, 'utf8').catch(() => ''); if (whole(old)) { await fs.copyFile(f, path.join(dir, `damaged ${n}`)).catch(() => {}); mended = true; return sheets.set(id, old); } }
      throw new Error(`Sheet ${id} is damaged`);
    }));
    if (!sheets.size) throw new Error('No sheets');
    const order = Array.isArray(about?.order) ? about.order.filter((id) => sheets.has(id)) : [], rest = [...sheets.keys()].filter((id) => !order.includes(id)).sort();
    const L = [...order, ...rest].map((id) => ({ id, json: sheets.get(id) }));
    const texts = L.map((s) => s.json); return { about, mended, marks, sheets: L, pics: await this.pictures(dir, texts), words: await this.words(dir, texts) };
  }
  async pictures(dir, texts) {
    const want = new Set(texts.flatMap(refs)), out = {}; if (!want.size) return out;
    for (const n of await list(path.join(dir, 'pictures'))) { const e = path.extname(n).slice(1), k = n.slice(0, -e.length - 1); if (want.has(k) && KIND[e]) out[k] = `data:${KIND[e]};base64,${(await fs.readFile(path.join(dir, 'pictures', n))).toString('base64')}`; }
    return out;
  }

  /* What the pictures say, for the ones that have been read. One that makes no sense is read again. */
  async words(dir, texts) {
    const want = new Set(texts.flatMap(refs)), out = {}; if (!want.size) return out;
    for (const n of await list(path.join(dir, 'pictures'))) { const k = n.replace(/\.words$/, ''); if (k === n || !want.has(k)) continue; try { out[k] = JSON.parse(await fs.readFile(path.join(dir, 'pictures', n), 'utf8')); } catch {} }
    return out;
  }
  picture(id, key) { return this.next(async () => { const d = path.join(this.files.get(id)?.dir || '', 'pictures'), n = this.files.has(id) && (await list(d)).find((x) => KIND[path.extname(x).slice(1)] && x.replace(/\.\w+$/, '') === check(key)); if (!n) throw new Error('No such picture'); return fs.readFile(path.join(d, n)); }); }
  learn(id, key, what) { return this.next(async () => { const f = this.files.get(id); if (f && (await list(path.join(f.dir, 'pictures'))).some((n) => n.startsWith(`${check(key)}.`))) await write(path.join(f.dir, 'pictures', `${key}.words`), JSON.stringify(what)); }); }

  /* ---- Saving ---- */
  /* `put` are folders with something new in them, and only what is new. `gone` are folders to be rid of. */
  /** @param {{ put?: any[], gone?: string[], shelf?: string }} what */
  save({ put = [], gone = [], shelf } = {}) { return this.next(async () => {
    const lost = [];
    for (const r of put) if (await this.put(r) === false) lost.push(r.id);
    /* Only after everything else is safe. */
    for (const id of gone) { const f = this.files.get(id); if (!f) continue; if (await there(f.dir)) { if (f.where === 'bin') await fs.rm(f.dir, { recursive: true, force: true }); else await this.trash(f.dir); } this.files.delete(id); }
    if (shelf) { const p = path.join(this.place, SHELF); await write(p, shelf); hide(p); }
    return { lost };
  }); }
  async put({ id, where, name, about, sheets = [], drop = [], pics = [], hold = [], whole: all }) {
    check(id); let f = this.files.get(id);
    /* Taken away while Whitepen was open. The page is asked for all of it again. */
    if (f && !await there(f.dir)) { this.files.delete(id); f = null; if (!all) return false; }
    if (!f && !all) return false;
    if (!f) { const dir = await this.free(where, name, id); await fs.mkdir(path.join(dir, 'sheets'), { recursive: true }); this.files.set(id, f = { dir, where, marks: new Map() }); }
    else if (f.where !== where || (where === 'home' && !fits(path.basename(f.dir, EXT), name))) { const dir = await this.free(where, name, id, f.dir); if (dir !== f.dir) await shift(f.dir, dir); f.dir = dir; f.where = where; }
    if (pics.length) await fs.mkdir(path.join(f.dir, 'pictures'), { recursive: true });
    for (const [k, url] of pics) { const m = /^data:([\w/+.-]+)[^,]*?(;base64)?,/.exec(url), e = m && extOf(m[1]); if (!m) throw new Error('Not a picture'); const p = path.join(f.dir, 'pictures', `${check(k)}.${e}`), body = url.slice(m[0].length); if (!await there(p)) await write(p, m[2] ? Buffer.from(body, 'base64') : Buffer.from(decodeURIComponent(body))); }
    await fs.mkdir(path.join(f.dir, 'sheets'), { recursive: true });
    for (const [s, json] of sheets) { const p = path.join(f.dir, 'sheets', `${check(s)}.json`); await this.keep(f, s, p, hold.includes(s)); f.marks.set(s, await write(p, json)); }
    if (about) f.marks.set('', await write(path.join(f.dir, 'folder.json'), about));
    for (const s of drop) { const p = path.join(f.dir, 'sheets', `${check(s)}.json`); await this.keep(f, s, p, true); await fs.rm(p, { force: true }); f.marks.delete(s); }
    return true;
  }
  /* The first name nobody else is using. */
  async free(where, name, id, own) {
    if (where === 'bin') { if (await fs.mkdir(this.bin, { recursive: true })) hide(this.bin); return path.join(this.bin, id + EXT); }
    const s = safe(name), used = (await list(this.place)).filter((n) => !own || path.join(this.place, n) !== own);
    for (let i = 1; ; i++) { const n = (i > 1 ? `${s} ${i}` : s) + EXT; if (!used.some((u) => same(u, n))) return path.join(this.place, n); }
  }

  /* ---- Going back in time ---- */
  async past(dir, id) {
    const d = path.join(dir, 'copies', check(id)), L = await Promise.all((await list(d)).filter((n) => /^\d+\.json$/.test(n)).map(async (n) => ({ t: parseInt(n, 10), file: path.join(d, n), made: (await fs.stat(path.join(d, n))).mtimeMs })));
    return L.sort((a, b) => b.t - a.t);
  }
  /* What is about to be written over is copied first: once an hour while you draw, and always if something other than Whitepen changed it. */
  async keep(f, id, file, must = false) {
    const st = await there(file); if (!st) return; const L = await this.past(f.dir, id), other = f.marks.has(id) && f.marks.get(id) !== mark(st);
    if (!must && !other && L.some((c) => this.now() - c.made < HOUR)) return;
    const json = await fs.readFile(file, 'utf8'); let t = 0; try { const s = JSON.parse(json); if (!s.els?.length && must) return; t = s.t; } catch {}
    t = Math.round(t || st.mtimeMs); if (L.some((c) => c.t === t) && !other) return; while (L.some((c) => c.t === t)) t++;
    const d = path.join(f.dir, 'copies', id); await fs.mkdir(d, { recursive: true }); const p = path.join(d, `${t}.json`); await write(p, json); const n = this.now() / 1000; await fs.utimes(p, n, n);
  }
  copies(id, sheet) { return this.next(async () => {
    const f = this.files.get(id); if (!f) return { list: [], pics: {} }; const out = [];
    for (const c of await this.past(f.dir, sheet)) { const json = await fs.readFile(c.file, 'utf8').catch(() => ''); if (whole(json)) out.push({ t: c.t, json }); }
    return { list: out, pics: await this.pictures(f.dir, out.map((c) => c.json)) };
  }); }
  /* Today keeps every copy. Days before keep their last one, for 30 days. Then pictures nothing shows any more can go. */
  async tidy() {
    const day = (t) => new Date(t).toDateString(), today = day(this.now());
    for (const [, f] of this.files) {
      try {
        for (const s of await list(path.join(f.dir, 'copies'))) {
          if (!GOOD.test(s)) continue; const seen = new Set();
          for (const c of await this.past(f.dir, s)) { const d = day(c.t); if (this.now() - c.made > KEEP || (d !== today && day(c.made) !== today && seen.has(d))) await fs.rm(c.file, { force: true }); seen.add(d); }
          await fs.rmdir(path.join(f.dir, 'copies', s)).catch(() => {});
        }
        for (const d of [f.dir, path.join(f.dir, 'sheets'), path.join(f.dir, 'pictures')]) for (const n of await list(d)) await this.sweep(path.join(d, n));
        const pics = await list(path.join(f.dir, 'pictures')); if (!pics.length || (await list(f.dir)).some((n) => n.startsWith('damaged '))) continue;
        const texts = []; for (const n of await list(path.join(f.dir, 'sheets'))) texts.push(await fs.readFile(path.join(f.dir, 'sheets', n), 'utf8'));
        for (const s of await list(path.join(f.dir, 'copies'))) for (const c of await this.past(f.dir, s)) texts.push(await fs.readFile(c.file, 'utf8'));
        const used = new Set(texts.flatMap(refs)); for (const n of pics) if (!used.has(n.replace(/\.\w+$/, ''))) await fs.rm(path.join(f.dir, 'pictures', n), { force: true });
      } catch {}
    }
    for (const n of await list(this.place)) await this.sweep(path.join(this.place, n));
  }
  /* Half a file from a crash. A new one could be another computer’s, still being written. */
  async sweep(p) { if (!path.basename(p).startsWith('.tmp-')) return; const s = await there(p); if (s && this.now() - s.mtimeMs > HOUR) await fs.rm(p, { force: true }); }

  /* ---- Things that happen outside Whitepen ---- */
  changed() { return this.next(async () => {
    const home = (await list(this.place)).filter((n) => n.endsWith(EXT) && !n.startsWith('.')).map((n) => path.join(this.place, n)).filter((d) => !this.skipped.has(d)), mine = [...this.files.values()].filter((f) => f.where === 'home');
    if (home.length !== mine.length || mine.some((f) => !home.some((d) => same(d, f.dir)))) return true;
    for (const f of mine) { const a = await there(path.join(f.dir, 'folder.json')), S = (await list(path.join(f.dir, 'sheets'))).filter(isJson); if ((a ? mark(a) : undefined) !== f.marks.get('') || S.length !== f.marks.size - (f.marks.has('') ? 1 : 0)) return true; for (const n of S) if (mark(await fs.stat(path.join(f.dir, 'sheets', n))) !== f.marks.get(n.slice(0, -5))) return true; }
    return false;
  }); }
  /* A folder somebody sent you, or one of your own you double-clicked. Says where it is among yours. */
  bring(file) { return this.next(async () => {
    const p = path.resolve(file); if (path.dirname(p) === path.resolve(this.place)) return p;
    await this.read(p); const to = await this.free('home', path.basename(p, EXT)); await fs.cp(p, to, { recursive: true, errorOnExist: true, force: false }); return to;
  }); }
  idAt(dir) { return [...this.files].find(([, f]) => same(f.dir, dir))?.[0] || null; }
  /* Everything goes to its new place before the old one is let go of. */
  move(to) { return this.next(async () => {
    const from = this.place; if (path.resolve(to) === path.resolve(from)) return; if (path.resolve(to).startsWith(path.resolve(from) + path.sep)) throw Object.assign(new Error('That is inside the folder being moved'), { code: 'INSIDE' });
    if ((await list(to)).some((n) => !OURS.has(n))) throw Object.assign(new Error('Something is there already'), { code: 'TAKEN' });
    for (const n of OURS) await fs.rm(path.join(to, n), { force: true }); await fs.rmdir(to).catch(() => {});
    try { await shift(from, to); } catch (e) { if (e.code !== 'EXDEV') throw e; await fs.cp(from, to, { recursive: true, preserveTimestamps: true }); await this.trash(from); }
    this.place = to; for (const f of this.files.values()) f.dir = path.join(to, path.relative(from, f.dir)); this.skipped = new Set([...this.skipped].map((d) => path.join(to, path.relative(from, d))));
  }); }
}
function whole(json) { try { const s = JSON.parse(json); return !!s && Array.isArray(s.els); } catch { return false; } }
