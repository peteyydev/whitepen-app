/* The real app, start to finish, on folders of its own in a temporary place. Never on yours. `node test/app.mjs [path to a built app]`. It is in five parts that run at the same time. The one about feedback and new versions is only for a copy being worked on, because a built one can't be pointed at a test. */
import { _electron } from 'playwright-core';
import electron from 'electron';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, statSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';

/* SLOW=1 gives it longer, for a computer that is busy or an app made for another kind of Mac. Windows always gets that, because the computers that check this are small. With all five at once the mouse stops half way through a line, and Whitepen takes that for holding still. */
const SLOW = process.platform === 'win32' || !!process.env.SLOW;
if (!process.env.PART) { const left = ['draw', 'keep', 'pdfs', 'scans', ...(process.argv[2] ? [] : ['tell'])], codes = []; const lane = async () => { for (let PART; (PART = left.shift());) codes.push(await part(PART)); }, part = (PART) => new Promise((r) => { let said = ''; const c = spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, PART } }); c.stdout.on('data', (d) => { said += d; }); c.stderr.on('data', (d) => { said += d; }); c.on('exit', (n) => { console.log(`-- ${PART}\n${said}`); r(n); }); }); await Promise.all(Array.from({ length: SLOW ? 2 : 5 }, lane)); process.exit(codes.some(Boolean) ? 1 : 0); }
/* Windows has nothing to read scans with, so what is about that is only for a Mac. */
const MAC = process.platform === 'darwin', exe = process.argv[2], shots = process.env.SHOTS, data = mkdtempSync(path.join(os.tmpdir(), 'whitepen-')), place = path.join(data, 'Whitepen'), out = path.join(data, 'out');
mkdirSync(path.join(data, 'u')); mkdirSync(out); writeFileSync(path.join(data, 'u/settings.json'), JSON.stringify({ place, out, prefs: {}, bounds: { x: 60, y: 60, width: 1280, height: 820 } }));
let app, page, proc, errs = [], failed = 0, more = {};
async function open() {
  app = await _electron.launch({ executablePath: exe || String(electron), args: [...(exe ? [] : ['.']), `--user-data-dir=${path.join(data, 'u')}`, /* Its windows lie on top of each other, and Windows stops drawing the ones underneath. */ ...(MAC ? [] : ['--disable-features=CalculateNativeWinOcclusion'])], env: { ...process.env, WHITEPEN_HIDDEN: '1', ...more } });
  proc = app.process(); proc.stderr.on('data', (d) => { if (/Error[:\s]|TypeError|^\s+at /m.test(d)) errs.push(String(d).slice(0, 500)); });
  page = await app.firstWindow(); page.on('pageerror', (e) => errs.push(e.stack)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); page.setDefaultTimeout(SLOW ? 60000 : 4000); await page.waitForFunction(() => window.__app, null, { timeout: SLOW ? 60000 : 15000 });
}
/* The way out is the real one, so what it saves as it goes is tested too. */
async function quit(shut = false) { const gone = new Promise((r) => app.process().once('exit', r)); await app.evaluate(({ app, BrowserWindow }, shut) => { setTimeout(() => (shut ? BrowserWindow.getAllWindows()[0].close() : app.quit()), 0); }, shut); await Promise.race([gone, new Promise((_, no) => setTimeout(() => no(new Error('It would not quit')), 9000))]); }
/* On GitHub only what went wrong is worth a picture. */
const wait = (n) => page.waitForTimeout(SLOW ? n * 1.5 : n), snap = (n) => shots && (!process.env.CI || n.startsWith('fail')) && page.screenshot({ path: path.join(shots, n + '.png') });
const menu = (a, b) => app.evaluate(({ Menu }, [a, b]) => { const m = Menu.getApplicationMenu().items.find((x) => x.label === a).submenu.items.find((x) => x.label === b); if (!m.enabled) throw new Error(b + ' is off'); m.click(); }, [a, b]);
const dirs = (p = place) => (existsSync(p) ? readdirSync(p).filter((n) => n.endsWith('.whitepen')) : []), sheets = (name, p = place) => readdirSync(path.join(p, name + '.whitepen', 'sheets')).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(path.join(p, name + '.whitepen', 'sheets', n), 'utf8')));
const drag = async (x, y, x2, y2) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move((x + x2) / 2, (y + y2) / 2 + 9, { steps: 5 }); await page.mouse.move(x2, y2, { steps: 5 }); await page.mouse.up(); };
const now = () => page.evaluate(() => ({ book: __app.book?.name || null, n: __app.book ? __app.set.sheets[__app.set.at].pages[0].length : 0, sheets: __app.set?.sheets?.length, typing: !!__app.editor.typing }));
/* One thing leads to the next, so the first that fails is the one to look at. */
async function step(name, f) {
  if (failed) return; try { await f(); assert.equal(errs.length, 0, errs.join('\n')); console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.stack || e).split('\n').slice(0, 7).join('\n     ') + (errs.length ? '\n     The app said: ' + errs.join('\n     ') : '')); await snap('fail-' + process.env.PART)?.catch?.(() => {}); }
}

/* The welcome, from its first line to your first page. */
const at = (step) => page.waitForFunction((s) => __app.hello?.step === s, step, { timeout: 20000 }), spot = (x, y) => page.evaluate(([x, y]) => { const h = __app.hello; return [h.x + x * h.u, h.y + y * h.u]; }, [x, y]), next = () => page.locator('.hi-ask[data-here] .hi-go').click(), ME = 'Sam’s folder';
/* Escape is always a way out, and it never takes long. */
const out1 = async () => { let n = 0; while (await page.evaluate(() => !!__app.hello?.playing)) { assert.ok(n++ < 9, 'Escape gets out'); await page.keyboard.press('Escape'); await wait(60); } await page.waitForFunction(() => !document.querySelector('.hi')); };

/* Somewhere for a note to go, that only this test can see. */
const got = []; let says = 200, post = null; if (process.env.PART === 'tell') { post = createServer(async (q, a) => { const L = []; for await (const c of q) L.push(c); if (says === 200) got.push(await new Response(Buffer.concat(L), { headers: { 'content-type': q.headers['content-type'] } }).formData()); a.writeHead(says).end(); }); await new Promise((r) => post.listen(0, '127.0.0.1', r)); more.WHITEPEN_FEEDBACK = `http://127.0.0.1:${post.address().port}/`; }
let K; await open();
if (process.env.PART === 'draw') {
await step('the first time, it writes its name, and nothing is saved yet', async () => {
  await wait(1500); await snap('hello1'); assert.equal(await page.evaluate(() => __app.root.inert), true); await menu('File', 'New Folder'); await menu('File', 'Quick Note'); await wait(200); assert.equal(await page.locator('dialog[open]').count(), 0); assert.match(await page.evaluate(() => __app.hello.step), /^(play|name)$/);
  await at('name'); await wait(400); assert.equal(await page.evaluate(() => document.activeElement.id), 'hi-who'); assert.deepEqual(dirs(), []);
});
await step('quit half way, and it starts again', async () => { /* Closing the window saves what there is, and there is nothing yet. An empty list would look like you had been here before. */ await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('do', 'flush')); await wait(700); assert.deepEqual(existsSync(place) ? readdirSync(place) : [], []); await quit(); assert.deepEqual(dirs(), []); await open(); await page.waitForFunction(() => __app.hello?.step); await wait(400); assert.match(await page.evaluate(() => __app.hello.step), /^(play|name)$/); await page.keyboard.press('Escape'); await at('name'); });
await step('your name, your paper, a box and a folder', async () => {
  await page.locator('.hi-ask[data-here] .hi-go').click({ force: true }); await wait(150); assert.equal(await page.evaluate(() => __app.hello.step), 'name', 'Next waits for a name'); await page.keyboard.type('Sam'); await snap('hello2'); await page.keyboard.press('Enter'); await at('paper'); await page.locator('.hi-colours label').nth(2).click(); await wait(600); await snap('hello3'); await next(); await at('box');
  /* Let go too soon and it says so. Hold still and it is a box. Undo takes it back. */
  const box = async (hold) => { const B = [[470, 330], [930, 318], [922, 580], [478, 566], [472, 338]], S = []; for (const p of B) S.push(await spot(...p)); await page.mouse.move(...S[0]); await page.mouse.down(); for (const p of S.slice(1)) await page.mouse.move(p[0], p[1], { steps: 14 }); if (hold) await wait(650); await page.mouse.up(); await wait(150); };
  /* On a slow computer the mouse can stop on the way round, which is holding still, so there it gets a few goes. */
  const boxed = async (hold, ok) => { for (let i = 0; i < (SLOW ? 5 : 1); i++) { await box(hold); if (await ok()) return; await wait(500); } }, one = () => page.evaluate(() => __app.hello.boxes.length === 1);
  await boxed(false, async () => !/not a box/.test(await page.locator('[data-ask=box] .hi-hint').textContent())); assert.match(await page.locator('[data-ask=box] .hi-hint').textContent(), /^So close/); assert.ok(!await page.locator('[data-ask=box] .hi-go').isVisible()); await boxed(true, one); assert.match(await page.locator('[data-ask=box] h1').textContent(), /^There/); await wait(200); await snap('hello4');
  await page.keyboard.press('ControlOrMeta+z'); assert.equal(await page.evaluate(() => __app.hello.boxes.length), 0); await boxed(true, one); await next(); await at('folder'); await wait(1600); await page.locator('.hi-covers label').nth(2).click(); await wait(500); await snap('hello5'); assert.equal(await page.locator('.hi-whose').textContent(), ME); assert.deepEqual(dirs(), []); await next();
});
await step('a thank you, and then the pen is yours', async () => {
  await at('thanks'); assert.equal(await page.locator('.hi-star').count(), 1); await wait(7800); await snap('hello6'); await next(); await wait(1200); await snap('hello7'); await page.waitForFunction(() => !document.querySelector('.hi'));
  assert.deepEqual(await page.evaluate(() => [__app.book.name, __app.set.at, __app.set.sheets.length, __app.editor.tool, __app.root.inert, __app.book.color]), [ME, 1, 2, 'pen', false, 'green']); assert.deepEqual(dirs(), [ME + '.whitepen']);
  const f = JSON.parse(readFileSync(path.join(place, ME + '.whitepen/folder.json'), 'utf8')), one = sheets(ME).find((x) => x.els.length); assert.deepEqual([f.name, f.color, f.cover], [ME, 'green', 'fur']); assert.deepEqual(one.els.map((e) => [e.type, e.text]), [['rect', undefined], ['text', 'Sam']]); assert.ok(one.els[0].w > 500 && one.els[0].x > 800);
  assert.ok(await page.locator('.hello-say p').first().isVisible()); await drag(500, 300, 700, 420); await wait(500); assert.equal(await page.locator('.hello-say').count(), 0); assert.equal((await now()).n, 1);
});
await step('a new folder is a folder on your Mac', async () => {
  await menu('File', 'New Folder'); await wait(700); await page.keyboard.type('Kitchen: plans'); await snap('make'); await page.keyboard.press('Enter'); await wait(1500);
  assert.equal((await now()).book, 'Kitchen: plans'); assert.equal(dirs().length, 2);
});
await step('what you draw is in the file a moment later', async () => {
  K = dirs().find((n) => n.startsWith('Kitchen')).replace('.whitepen', ''); await page.keyboard.press('p'); await drag(400, 300, 640, 340); await page.keyboard.press('r'); await drag(420, 400, 620, 520); await wait(900);
  assert.equal((await now()).n, 2); assert.deepEqual(sheets(K)[0].els.map((e) => e.type), ['pen', 'rect']);
});
await step('undo and redo from the menu', async () => { await menu('Edit', 'Undo'); await wait(200); assert.equal((await now()).n, 1); await menu('Edit', 'Redo'); await wait(200); assert.equal((await now()).n, 2); });
await step('words on a sheet are only words: no card, no shadow, no bigger than they are', async () => {
  await page.keyboard.press('t'); await page.mouse.click(620, 330); await wait(150); await page.keyboard.type('Bins go out on Monday'); await page.keyboard.press('Escape'); await wait(300); await snap('words');
  const T = await page.evaluate(() => [...document.querySelectorAll('.page .t')].filter((n) => n.textContent.trim()).map((n) => { const c = getComputedStyle(n), r = document.createRange(); r.selectNodeContents(n); return { is: n.className, text: n.textContent, card: [c.backgroundColor, c.boxShadow, c.aspectRatio, c.position], spare: n.getBoundingClientRect().height - r.getBoundingClientRect().height }; }));
  assert.ok(T.length); for (const t of T) { assert.deepEqual(t.card, ['rgba(0, 0, 0, 0)', 'none', 'auto', 'absolute'], t.is); assert.ok(t.spare < 12, `${t.text}: ${t.spare}`); }
  await menu('Edit', 'Undo'); await wait(200);
});
await step('words typed and left are kept when you quit', async () => {
  await page.keyboard.press('t'); await page.mouse.click(760, 360); await wait(150); assert.ok((await now()).typing); await page.keyboard.type('Move the sink under the window'); await quit();
  assert.ok(sheets(K)[0].els.some((e) => e.text === 'Move the sink under the window'), 'the words');
});
await step('it opens again as you left it', async () => { await open(); await wait(700); assert.equal((await now()).book, null); assert.equal(await page.locator('.folders [data-book]').count(), 2); await snap('home'); await page.locator('.folders [data-book]', { hasText: 'Kitchen' }).click(); await wait(1300); assert.equal((await now()).n, 3); await snap('sheet'); });
await step('a new sheet, and taking it away', async () => {
  await menu('File', 'New Sheet'); await wait(700); await snap('starts'); await page.keyboard.press('Enter'); await wait(1000); assert.equal((await now()).sheets, 2); await page.keyboard.press('p'); await drag(500, 300, 700, 420); await wait(800); assert.equal(sheets(K).length, 2);
});
await step('a picture is its own file', async () => {
  await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#e8b04a'; x.fillRect(0, 0, 300, 200); const b = await new Promise((r) => c.toBlob(r)), t = new DataTransfer(); t.items.add(new File([b], 'a.png', { type: 'image/png' })); window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); }); await wait(1300);
  const dir = path.join(place, K + '.whitepen'), inside = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((n) => /\.(png|webp|jpg)$/.test(n)); assert.equal(inside.length, 1, inside.join()); assert.ok(sheets(K).some((s) => s.els.some((e) => e.type === 'image' && e.src.startsWith('@'))));
});
await step('renaming renames it on your Mac', async () => {
  await menu('View', 'Folders'); await wait(700); await page.locator('.folders [data-book]', { hasText: 'Kitchen' }).click({ button: 'right' }); await page.locator('.menu').getByText('Rename', { exact: true }).click(); await page.keyboard.type('Garden'); await page.keyboard.press('Enter'); await wait(700); assert.ok(dirs().includes('Garden.whitepen'), dirs().join()); K = 'Garden';
});
await step('going back in time', async () => {
  const dir = path.join(place, K + '.whitepen'), f = readdirSync(path.join(dir, 'copies'), { recursive: true, encoding: 'utf8' }).filter((n) => n.endsWith('.json')); assert.ok(f.length, 'copies'); await page.locator('.folders [data-book]', { hasText: K }).click({ button: 'right' }); await page.locator('.menu').getByText('Go back in time…').click(); await wait(900); await snap('time');
});
await step('a folder changed somewhere else is seen when you come back', async () => {
  await menu('View', 'Folders'); await wait(400); const f = path.join(place, K + '.whitepen/folder.json'), a = JSON.parse(readFileSync(f, 'utf8')); a.color = 'green'; a.cover = 'green'; writeFileSync(f, JSON.stringify(a)); await page.evaluate(() => dispatchEvent(new Event('focus'))); await wait(900);
  assert.equal(await page.evaluate((K) => [...document.querySelectorAll('.folders [data-book]')].find((n) => n.textContent.includes(K)).outerHTML.includes('green'), K), true);
});
} else if (process.env.PART === 'pdfs') {
const HERE = path.join(import.meta.dirname, 'pdf'), P = (...L) => L.map((n) => path.join(HERE, n + '.pdf')), bring = async (L) => { await menu('File', 'Bring Things In…'); await wait(300); await page.locator('.bring input[type=file]').setInputFiles(L); await page.waitForFunction((n) => document.querySelectorAll('.incoming li').length === n && !/Opening/.test(document.querySelector('.incoming').textContent), L.length); };
const row = (t) => page.locator('.incoming li', { hasText: t }), said = (re) => page.waitForFunction((re) => new RegExp(re).test(document.querySelector('.toast')?.textContent || ''), re, { timeout: SLOW ? 60000 : 15000 }), go = () => page.locator('[data-act=bring]');
await step('with less movement, by keyboard, and with the window changing size half way', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); if (await page.evaluate(() => __app.hello.step === 'play')) await page.keyboard.press('Escape'); await at('name'); await page.keyboard.type('Sam'); await page.keyboard.press('Enter'); await at('paper'); await page.keyboard.press('ArrowRight'); assert.equal(await page.evaluate(() => __app.hello.me.colour), 1, 'arrows pick a paper'); const size = (width, height) => app.evaluate(({ BrowserWindow }, b) => BrowserWindow.getAllWindows()[0].setBounds(b), { x: 60, y: 60, width, height });
  await size(900, 600); await wait(300); await page.keyboard.press('Enter'); await at('box'); await wait(200); await snap('less1'); for (const n of await page.locator('.hi-ask[data-here] button:visible').all()) { const b = await n.boundingBox(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 900 && b.y + b.height <= 600, 'it all fits'); }
  await page.locator('[data-do="show"]').click(); await page.waitForFunction(() => __app.hello.boxes.length === 1); await size(1280, 820); await wait(300); await snap('less2'); await next(); await at('folder'); await wait(300); await snap('less3'); await next(); await at('thanks'); await wait(300); await snap('less4'); await next(); await page.waitForFunction(() => !document.querySelector('.hi')); await wait(1200);
  assert.deepEqual(dirs(), [ME + '.whitepen']); assert.deepEqual(sheets(ME).find((x) => x.els.length).els.map((e) => e.type), ['rect', 'text']); await page.emulateMedia({ reducedMotion: 'no-preference' });
});
await step('home', async () => { await wait(300); await menu('View', 'Folders'); await wait(900); });
await step('a long PDF, only some of its pages, in a folder of its own', async () => {
  await bring(P('Lease agreement')); assert.match(await row('Lease').textContent(), /24 pages/); await page.locator('[data-act=choose]').click(); await page.locator('[data-act=none]').click(); assert.ok(await go().isDisabled());
  await page.locator('[data-p="2"]').click(); await page.locator('[data-p="5"]').click({ modifiers: ['Shift'] }); await page.locator('[data-p="3"]').click(); assert.equal(await page.locator('.pages output').textContent(), '3 of 24 pages'); await page.waitForFunction(() => document.querySelectorAll('.leaves img').length > 10); await snap('pages'); assert.equal(await go().textContent(), 'Bring in 3 sheets');
  await go().click(); await said('^3 sheets brought in'); await wait(900); const L = sheets('Lease agreement'); assert.deepEqual(L.map((s) => s.els[0].name).sort(), ['Lease agreement, page 2', 'Lease agreement, page 4', 'Lease agreement, page 5']); assert.ok(L.every((s) => s.els[0].ink && s.els[0].src.startsWith('@')));
  assert.equal(readdirSync(path.join(place, 'Lease agreement.whitepen/pictures')).filter((n) => n.endsWith('.webp')).length, 3);
});
await step('undo takes them away again, and stopping leaves nothing behind', async () => {
  await menu('Edit', 'Undo'); await wait(900); assert.deepEqual(dirs(), [ME + '.whitepen']);
  await bring(P('Lease agreement')); await go().click(); await wait(250); await page.locator('[data-act=stop]').click(); await said('^Stopped'); await wait(700); assert.deepEqual(dirs(), [ME + '.whitepen']); await page.keyboard.press('Escape'); await wait(300); assert.equal(await page.evaluate(() => __app.home.incoming.length), 0);
});
await step('taking one PDF off the list leaves the others, and another can come straight after', async () => {
  await bring(P('Lease agreement', 'Tricky')); await row('Lease agreement').locator('[data-act=drop]').click(); await wait(400); await go().click(); await said('^[0-9]+ sheets? brought in'); await wait(700); await menu('Edit', 'Undo'); await wait(900); assert.deepEqual(dirs(), [ME + '.whitepen']);
  await menu('File', 'Bring Things In…'); await wait(300); const two = [P('Lease agreement')[0], P('Tricky')[0]].map((f) => readFileSync(f).toString('base64'));
  assert.equal(await page.evaluate(async (two) => { /* Read in no time, so the second one always comes while the first is still being put away. */ const D = two.map((b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0))), was = File.prototype.arrayBuffer; File.prototype.arrayBuffer = async function () { return D[+this.name[0]].slice().buffer; }; const F = D.map((d, i) => new File([d], i + '.pdf', { type: 'application/pdf' })), H = __app.home, put = (f) => { const t = new DataTransfer(), i = document.querySelector('.bring input[type=file]'); t.items.add(f); i.files = t.files; i.dispatchEvent(new Event('change')); }, B = () => document.querySelector('.incoming [data-act=drop]'), till = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 20)); };
    put(F[0]); await till(() => H.incoming?.[0]?.pdf); B().click(); put(F[1]); await till(() => H.incoming?.[0]?.pdf || /damaged/.test(H.incoming?.[0]?.sub)); File.prototype.arrayBuffer = was; return H.incoming[0].pdf ? 'fine' : H.incoming[0].sub; }, two), 'fine');
  await page.keyboard.press('Escape'); await wait(300);
});
await step('locked, damaged, and put in a folder you have', async () => {
  const bad = path.join(data, 'Broken.pdf'); writeFileSync(bad, readFileSync(P('One page')[0]).subarray(0, 900)); await bring([...P('Locked'), bad]); assert.match(await row('Broken').textContent(), /damaged/);
  await page.locator('.pw').fill('wrong'); await page.keyboard.press('Enter'); await page.waitForSelector('.no'); await snap('locked'); await page.locator('.pw').fill('garden'); await page.keyboard.press('Enter'); await page.waitForSelector('.incoming .seg'); assert.match(await row('Locked').locator('.pick').textContent(), /Sam’s folder/);
  await row('Locked').getByText('As it looks').click(); await go().click(); await said('^1 sheet brought in'); await wait(900); const s = sheets(ME); assert.equal(s.length, 2); assert.ok(s.some((x) => x.els[0].name === 'Locked' && !x.els[0].ink));
});
await step('an old PDF, with its fonts and pictures left to the reader', async () => {
  await bring(P('Old')); await go().click(); await said('^1 sheet brought in'); const old = () => sheets(ME).find((x) => x.els[0]?.name === 'Old'); /* The step before says the same words, and they can still be up, so it is the page itself that is waited for. */ for (let i = 0; i < 75 && !old(); i++) await wait(200); await wait(300);
  const s = old(), src = `data:image/webp;base64,${readFileSync(path.join(place, ME + '.whitepen/pictures', s.els[0].src.slice(1) + '.webp')).toString('base64')}`;
  const ink = await page.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = 595; c.height = 842; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 595, 842); const n = (x, y, w, h) => { const d = g.getImageData(x, y, w, h).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 600) k++; return k; }; return { words: n(60, 95, 400, 30), japan: n(60, 155, 300, 30), pic: n(60, 222, 200, 200) }; }, src);
  if (shots) writeFileSync(path.join(shots, 'old.webp'), Buffer.from(src.split(',')[1], 'base64')); assert.ok(ink.words > 800 && ink.japan > 300 && ink.pic > 8000, JSON.stringify(ink));
});
await step('dropped on a sheet: one page lands on it, more asks which', async () => {
  const drop = (n) => page.evaluate(([n, b]) => { const t = new DataTransfer(); t.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], n + '.pdf', { type: 'application/pdf' })); __app.editor.dropFiles(t.files); }, [n, readFileSync(P(n)[0]).toString('base64')]);
  await page.locator('.folders [data-book]', { hasText: ME }).locator('.open').click(); await wait(1300); const was = await now(); await drop('One page'); await page.waitForFunction((n) => __app.book.pages[0].length === n + 1, was.n); await page.keyboard.press('Escape'); await page.keyboard.press('p'); await drag(300, 300, 520, 330); await wait(200); await snap('onsheet');
  await drop('Lease agreement'); await page.waitForSelector('[data-act=choose]'); assert.match(await page.locator('.incoming .pick').textContent(), /Sam’s folder/); await page.keyboard.press('Escape'); await wait(300);
});
await step('words inside a PDF are found, marked and stepped through', async () => {
  await bring(P('Tricky', 'Scan')); assert.match(await row('Scan').textContent(), MAC ? /scans, so your Mac reads them for Find/ : /scans, so Find can’t read the words/); assert.doesNotMatch(await row('Tricky').textContent(), /Find/); await go().click(); await said('^4 sheets brought in'); await wait(900);
  const those = () => dirs().flatMap((d) => sheets(d.replace('.whitepen', ''))).map((s) => s.els[0]).filter((e) => /^(Tricky|Scan)/.test(e?.name)); for (let i = 0; i < 75 && those().length < 4; i++) await wait(200); const all = those(); assert.equal(all.length, 4); assert.ok(all.every((e) => !!e.said === e.name.startsWith('Tricky')));
  const look = async (q) => { await menu('Edit', 'Find'); await wait(200); await page.locator('.look input').fill(q); await wait(200); return page.locator('[data-hit]').count(); };
  for (const [q, n] of /** @type {[string, number][]} */ ([['agreement covers', 1], ['CAFE', 1], ["landlord's", 1], ['sideways', 1], ['4,200', 1], ['zzz', 0]])) assert.equal(await look(q), n, q);
  await look('agreement covers'); await page.keyboard.press('Enter'); await wait(1900); await snap('found'); assert.equal(await page.locator('.seek output').textContent(), '1 of 1'); assert.equal(await page.locator('.finds i').count(), 2);
  const seen = await page.evaluate(() => [...document.querySelectorAll('.finds i')].every((n) => { const r = n.getBoundingClientRect(); return r.left > 0 && r.top > 0 && r.right < innerWidth && r.bottom < innerHeight && r.height > 8; })); assert.ok(seen);
  await look('rent'); await page.keyboard.press('Enter'); await wait(1900); const at = () => page.locator('.seek output').textContent(), a = await at(); await page.keyboard.press('ControlOrMeta+g'); assert.notEqual(await at(), a); await page.keyboard.press('Shift+ControlOrMeta+g'); assert.equal(await at(), a);
  await page.keyboard.press('Escape'); assert.equal(await page.locator('.seek, .finds').count(), 0); assert.ok((await now()).book); await menu('View', 'Folders'); await wait(900);
});
await step('they are there when it opens again, and can be found', async () => {
  await quit(); /* Words that make no sense are left out, the page still opens, and your Mac reads it instead. */
  let spoilt = 0; for (const d of dirs()) for (const f of readdirSync(path.join(place, d, 'sheets'))) { const p = path.join(place, d, 'sheets', f); if (!f.endsWith('.json')) continue; const s = JSON.parse(readFileSync(p, 'utf8')); if (s.els[0]?.name === 'Tricky, page 2') { s.els[0].said = [['junk'], 7]; writeFileSync(p, JSON.stringify(s)); spoilt++; } } assert.equal(spoilt, 1);
  await open(); await wait(700); for (const [q, n] of /** @type {[string, number][]} */ ([['agreement covers', 1], ['Tricky, page 2', 1]])) { await menu('Edit', 'Find'); await page.locator('.look input').fill(q); await wait(250); assert.equal(await page.locator('[data-hit]').count(), n, q); } if (MAC) { await page.locator('.look input').fill('4,200'); await page.waitForFunction(() => document.querySelectorAll('[data-hit]').length === 1, null, { timeout: 200e3 }); } await page.keyboard.press('Escape'); await wait(900); await page.keyboard.press('f'); await page.keyboard.type('Locked'); await wait(400); assert.match(await page.locator('.found').textContent(), /Locked/); await page.keyboard.press('Escape'); await wait(200); await page.locator('.folders [data-book]', { hasText: ME }).locator('.open').click(); await wait(1300); await snap('again'); assert.ok((await now()).sheets >= 3);
});
} else if (process.env.PART === 'scans') {
/* The Mac gets its reader ready the first time, which can take a minute or two. */
const find = async (q) => { await menu('Edit', 'Find'); await page.locator('.look input').fill(q); await wait(250); return page.locator('[data-hit]').count(); }, shelf = () => path.join(place, 'Scanned letter.whitepen'), words = () => (existsSync(path.join(shelf(), 'pictures')) ? readdirSync(path.join(shelf(), 'pictures')) : []).filter((n) => n.endsWith('.words'));
const read = async (n) => { for (const t = Date.now(); words().length < n || (await page.locator('.still').textContent()); await wait(200)) if (Date.now() - t > 200e3) throw new Error(`Read ${words().length} of ${n}`); };
await step('a folder opened from Finder is what you came for, so the welcome gives way', async () => {
  const f = path.join(data, 'From a friend.whitepen'); mkdirSync(path.join(f, 'sheets'), { recursive: true }); mkdirSync(path.join(f, 'pictures')); writeFileSync(path.join(f, 'pictures/pale.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')); writeFileSync(path.join(f, 'folder.json'), JSON.stringify({ whitepen: 1, id: 'friend1', name: 'From a friend', color: 'blue', order: ['friend1-a'] })); writeFileSync(path.join(f, 'sheets/friend1-a.json'), JSON.stringify({ whitepen: 1, id: 'friend1-a', w: 2720, h: 1248, t: 1, color: 'blue', els: [{ id: 'q', type: 'rect', seed: 3, x: 300, y: 300, w: 500, h: 300 }, { id: 'p', type: 'image', seed: 4, src: '@pale', ink: true, deep: [0.6, 0.9], links: [[1, 2, 3, 4, 'tel:123']], x: 1000, y: 300, w: 200, h: 200 }] }));
  await wait(900); assert.ok(await page.evaluate(() => __app.hello.playing)); await app.evaluate(({ app }, f) => { if (process.platform === 'darwin') app.emit('open-file', { preventDefault() {} }, f); else app.emit('second-instance', {}, ['whitepen.exe', '--flag', f], '/'); }, f); await page.waitForFunction(() => __app.book?.name === 'From a friend'); await wait(1300); await snap('friend'); assert.equal(await page.locator('.hi').count(), 0); assert.equal(await page.evaluate(() => __app.root.inert), false); assert.equal(await page.evaluate(() => !!__app.hello), false);
  /* One that was made darker when Whitepen still did that looks the way it did. */
  assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('.page[data-live] image')).filter), /brightness.*contrast.*ink-white/);
});
await step('a scan comes in, and says it will be read', async () => {
  await menu('View', 'Folders'); await wait(900); await page.evaluate(() => __app.home.go('bring')); await page.locator('.bring input[type=file]').setInputFiles('test/pdf/Scanned letter.pdf'); await page.waitForFunction(() => /3 pages/.test(document.querySelector('.incoming li')?.textContent)); await page.locator('.go-row .new').click(); await page.waitForFunction(() => /3 sheets brought in/.test(document.querySelector('.toast')?.textContent));
});
await step('it comes in as it was scanned, and nothing on it can be pressed', async () => {
  const there = path.join(place, 'Scanned letter.whitepen/sheets'); for (let i = 0; i < 75 && !(existsSync(there) && readdirSync(there).filter((n) => n.endsWith('.json')).length === 3); i++) await wait(200); await wait(900); const E = sheets('Scanned letter').map((s) => s.els[0]); assert.equal(E.length, 3); assert.ok(E.every((e) => !('deep' in e) && !('links' in e))); assert.ok(E.some((e) => e.w > e.h), 'the one on its side still is'); assert.ok(await page.evaluate(() => !('lies' in whitepen) && !('date' in whitepen)));
  for (const u of ['tel:07700900123', 'mailto:a@example.com', 'http://example.com', 'https://a:b@example.com', 'file:///etc/hosts', null]) assert.equal((await page.evaluate((u) => whitepen.visit(u), u))?.error?.code, 'NO', String(u));
});
if (MAC) {
await step('your Mac reads it, and what it finds turns up by itself', async () => {
  await find('insurer may ask'); await snap('reading'); await read(3); await snap('read'); assert.equal(await page.locator('[data-hit]').count(), 2);
  for (const [q, n] of /** @type {[string, number][]} */ ([['deposit of £1,670', 2], ['1.670', 2], ['agreement made', 2], ['returned within ten working days of the end of the tenancy', 2], ['OKONKWO', 2], ['tinyscan', 3], ['zzz', 0]])) assert.equal(await find(q), n, q);
  assert.ok(sheets('Scanned letter').every((s) => !/insurer/.test(JSON.stringify(s)))); assert.equal(await page.evaluate(() => document.querySelector('.undo:not([disabled])')), null);
});
await step('the words are marked where they are, on a page that was scanned on its side too', async () => {
  const wide = []; for (const k of [0, 1]) { await find('kitchen worktop'); await page.locator('[data-hit]').nth(k).click(); await wait(1900); await snap(`scan-${k}`); const b = await page.evaluate(() => [...document.querySelectorAll('.finds i')].map((n) => { const r = n.getBoundingClientRect(); return [r.width / r.height, r.left > 0 && r.top > 0 && r.right < innerWidth && r.bottom < innerHeight]; })); assert.equal(b.length, 1); assert.ok(b[0][1]); wide.push(b[0][0] > 2 ? 'across' : b[0][0] < 0.5 ? 'up' : String(b)); await page.keyboard.press('Escape'); await menu('View', 'Folders'); await wait(900); }
  assert.deepEqual(wide.sort(), ['across', 'up']);
});
await step('words picked out of it are copied as they should be typed', async () => {
  /* What would go on the clipboard is caught here, so yours is left as it was. */
  await page.evaluate(() => { const was = document.execCommand.bind(document); document.execCommand = (c, ...a) => { if (c !== 'copy') return was(c, ...a); const d = new DataTransfer(); document.dispatchEvent(new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true })); window.copied = d.getData('text/plain'); return true; }; });
  await page.locator('.folders [data-book]', { hasText: 'Scanned letter' }).locator('.open').click(); await wait(1500); await page.evaluate(() => __app.go(-__app.set.at)); await wait(1200); const b = await page.locator('.page[data-live] image').first().boundingBox(), at = (x, y) => [b.x + b.width * x, b.y + b.height * y], picked = () => page.evaluate(() => __app.editor.reading?.copy), copied = async () => { await page.locator('[data-do=copy]').click(); return page.evaluate(() => window.copied); };
  await page.keyboard.press('v'); await page.mouse.dblclick(...at(0.3, 0.24)); assert.equal(await copied(), 'letter'); assert.match(await page.locator('.toast').textContent(), /^1 word copied/);
  await page.mouse.move(...at(0.1, 0.05)); await page.mouse.down(); await page.mouse.move(...at(0.9, 0.14), { steps: 6 }); await page.mouse.up(); await snap('picked'); assert.equal(await copied(), 'Harbour Lettings\n\n14 March 2026');
  await page.keyboard.down(' '); await page.mouse.move(...at(0.5, 0.5)); await page.mouse.down(); await page.mouse.move(...at(0.5, 0.6), { steps: 4 }); await page.mouse.up(); await page.keyboard.up(' '); assert.equal(await picked(), 'Harbour Lettings\n\n14 March 2026'); await page.keyboard.press('Escape'); assert.equal(await picked(), undefined); await page.keyboard.press('Enter'); const t = await picked(); assert.match(t, /Dear Mr Okonkwo,\n\nThank you for .* £1,670 is held by .* any agreement made about the kitchen worktop\.\n\nThe boiler/); await page.keyboard.press('Escape');
  assert.equal(await page.locator('.finds.chosen').count(), 0); assert.equal(await page.locator('.undo:not([disabled])').count(), 0);
  /* Turned, the words are where they are now, and still in order. */
  await page.mouse.click(...at(0.5, 0.5), { button: 'right' }); await wait(150); await page.locator('.menu').getByText('Turn it a quarter').click(); await wait(1000); const c = await page.locator('.page[data-live] image').first().boundingBox(); await page.mouse.dblclick(c.x + c.width * 0.76, c.y + c.height * 0.3); assert.equal(await picked(), 'letter'); const m = await page.locator('.finds.chosen i').first().boundingBox(); assert.ok(m.height > m.width && m.x < c.x + c.width * 0.76 && m.x + m.width > c.x + c.width * 0.76, JSON.stringify(m)); await page.keyboard.press('ControlOrMeta+a'); assert.equal(await picked(), t); await page.keyboard.press('Escape'); await menu('Edit', 'Undo'); await wait(300); await page.keyboard.press('Escape');
  await menu('View', 'Folders'); await wait(900);
});
await step('it is not read twice, except what was spoilt', async () => {
  await quit(); const at = () => words().map((n) => statSync(path.join(shelf(), 'pictures', n)).mtimeMs); writeFileSync(path.join(shelf(), 'pictures', words()[0]), '{"v":1,"sa'); const was = at(); await open(); await wait(900); await find('insurer may ask'); await read(3); await wait(400); const is = at(); assert.notEqual(is[0], was[0]); assert.deepEqual(is.slice(1), was.slice(1)); assert.equal(await find('insurer may ask'), 2); await page.keyboard.press('Escape');
});
} else await step('nothing here can read it, and it says so nowhere', async () => { assert.equal(await page.evaluate(() => whitepen.reads), false); assert.equal(await find('insurer may ask'), 0); assert.equal(await page.locator('.still').textContent(), ''); assert.equal(words().length, 0); });
} else if (process.env.PART === 'tell') {
const box = async (s) => { const b = await page.locator(s).boundingBox(); return (x, y) => [b.x + b.width * x, b.y + b.height * y]; }, sizeOf = async (f) => { const b = Buffer.from(await f.arrayBuffer()); if (shots) writeFileSync(path.join(shots, f.name), b); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }, shut = () => page.waitForFunction(() => !document.querySelector('dialog[open]'));
await step('send feedback: it needs something in it, and an email that is one', async () => {
  await wait(900); await out1(); await wait(700); await menu('View', 'Folders'); await wait(700); await page.locator('.foot').getByText('Send feedback').click(); await wait(350); await snap('fb-empty');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA'); assert.equal(await page.locator('.also').count(), 0, 'no sheet is open, so none is offered'); await page.keyboard.press('ControlOrMeta+Enter'); assert.match(await page.locator('.bad').textContent(), /something first/);
  await page.keyboard.type('The pen skips here\nwhen I draw fast'); await page.locator('.mail input').fill('sam@'); await page.locator('.fb .first').click(); assert.match(await page.locator('.bad').textContent(), /email/); assert.equal(got.length, 0);
});
await step('you can draw on it, and undo is for whichever you did last', async () => {
  const at = await box('.note svg'), n = () => page.locator('.note g path').count(); await drag(...at(.3, .5), ...at(.7, .62)); await drag(...at(.4, .7), ...at(.6, .8)); assert.equal(await n(), 2); await page.keyboard.press('ControlOrMeta+z'); assert.equal(await n(), 1); await page.keyboard.press('Shift+ControlOrMeta+z'); assert.equal(await n(), 2); await page.locator('.note .undo').click(); assert.equal(await n(), 1);
  await page.mouse.click(...at(.2, .12)); assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA'); await page.keyboard.press(MAC ? 'Meta+ArrowDown' : 'Control+End'); await page.keyboard.type('X'); await page.keyboard.press('ControlOrMeta+z'); assert.equal(await n(), 1); assert.ok(!(await page.locator('.note textarea').inputValue()).endsWith('X')); await snap('fb-full');
});
await step('if it does not go, nothing is lost, and closing keeps it', async () => {
  says = 500; await page.locator('.mail input').fill('sam@example.com'); await page.keyboard.press('ControlOrMeta+Enter'); await page.waitForFunction(() => /still here/.test(document.querySelector('.bad').textContent)); assert.equal(got.length, 0); assert.ok(errs.length && errs.every((e) => /Not sent/.test(e)), errs.join()); errs = []; await snap('fb-bad');
  await page.keyboard.press('Escape'); await shut(); await menu('Help', 'Send Feedback…'); await wait(300); assert.match(await page.locator('.note textarea').inputValue(), /^The pen skips/); assert.equal(await page.locator('.note g path').count(), 1);
});
await step('it goes, with only what it says it sends', async () => {
  says = 200; await page.locator('.mail input').fill('sam@example.com'); await page.locator('.which label', { hasText: 'Idea' }).click(); await page.keyboard.press('ControlOrMeta+Enter'); await shut(); await page.getByText('Sent. Thank you.').waitFor(); assert.equal(got.length, 1); const f = got[0];
  assert.deepEqual([...f.keys()].sort(), ['email', 'kind', 'note', 'system', 'version', 'words']); assert.match(f.get('system'), MAC ? /^macOS \d/ : /^Windows \d/); assert.deepEqual([f.get('kind'), f.get('words').replace(/\r/g, ''), f.get('email'), f.get('version')], ['idea', 'The pen skips here\nwhen I draw fast', 'sam@example.com', JSON.parse(readFileSync('package.json', 'utf8')).version]); assert.deepEqual(await sizeOf(f.get('note')), [1024, 640]);
});
await step('from a sheet, its picture goes only if you turn that on', async () => {
  await page.locator('.folders [data-book]').first().click(); await wait(1300); await page.keyboard.press('p'); await drag(400, 300, 640, 340); await wait(300); const n = (await now()).n; await menu('Help', 'Send Feedback…'); await wait(300); assert.equal(await page.locator('.note g path').count(), 0, 'the last one is gone'); assert.equal(await page.locator('.also .tog').getAttribute('aria-checked'), 'false'); await snap('fb-sheet');
  await page.keyboard.type('one'); await page.keyboard.press('ControlOrMeta+Enter'); await shut(); assert.ok(!got[1].has('sheet') && !got[1].has('note')); assert.equal(got[1].get('email'), 'sam@example.com', 'it remembers your email');
  await menu('Help', 'Send Feedback…'); await wait(300); await page.keyboard.type('two'); await page.locator('.also .tog').click(); await page.keyboard.press('ControlOrMeta+Enter'); await shut(); assert.ok(got[2].has('sheet')); assert.ok((await sizeOf(got[2].get('sheet')))[0] > 600); assert.equal((await now()).n, n, 'your own sheet is untouched'); assert.ok(await page.evaluate(() => !__app.root.inert));
});
await step('a new version waits at the side, once your Mac has taken it', async () => {
  await menu('View', 'Folders'); await wait(800); assert.ok(!await page.locator('.upd').isVisible());
  await app.evaluate(() => { const on = () => { const L = {}; return { on: (k, f) => { (L[k] ||= []).push(f); }, say: (k, v) => (L[k] || []).forEach((f) => f(v)) }; }, up = Object.assign(on(), { checkForUpdates: async () => ({ isUpdateAvailable: false }), quitAndInstall: () => { globalThis.__went = true; throw new Error('Not here'); } }), mac = on(); globalThis.__fake = { up, mac }; __updates.use(up, mac); up.say('update-available', { version: '1.1.0', releaseNotes: 'Grab a corner. <b>Pictures</b> can be any size.\n- It starts faster.' }); });
  await wait(200); assert.ok(!await page.locator('.upd').isVisible(), 'not until it is really ready'); await app.evaluate(() => __fake.mac.say('update-downloaded')); await page.locator('.upd').waitFor(); await wait(300); assert.match(await page.locator('.upd').textContent(), /Whitepen 1\.1 is ready/); await snap('up-ready');
  await page.locator('.upd').getByText('What’s new').click(); await wait(300); assert.deepEqual(await page.locator('.news li').allTextContents(), ['Grab a corner. <b>Pictures</b> can be any size.', 'It starts faster.']); await snap('up-news'); await page.keyboard.press('Enter'); await shut();
});
await step('restarting saves first, and says so if it can’t', async () => {
  await page.locator('.upd').getByText('Restart now').click(); await page.getByText('That didn’t work').waitFor(); assert.ok(await app.evaluate(() => globalThis.__went)); assert.equal(await page.locator('.upd .new').textContent(), 'Restart now'); assert.ok(errs.every((e) => /Not here/.test(e))); errs = [];
  await page.reload(); await page.waitForFunction(() => window.__app); await wait(500); assert.ok(await page.locator('.upd').isVisible(), 'it is still there'); await menu('Whitepen', 'About Whitepen'); await wait(500); await page.locator('.set').getByText('Check for updates').click(); await page.locator('.upd-said', { hasText: '1.1 is ready' }).waitFor(); assert.ok(!await page.locator('.upd').isVisible()); await snap('up-about');
});
await step('after a bigger one, it says what is new, once', async () => {
  await quit(); const at = path.join(data, 'u/settings.json'), v = JSON.parse(readFileSync('package.json', 'utf8')).version, was = (version) => writeFileSync(at, JSON.stringify({ ...JSON.parse(readFileSync(at, 'utf8')), version })), said = async () => { await open(); await wait(600); return page.locator('.news').count(); };
  was('0.9.4'); assert.equal(await said(), 1); await snap('up-after'); await page.keyboard.press('Escape'); await quit(); assert.equal(await said(), 0, 'once'); await quit(); was(v.replace(/\d+$/, '99')); assert.equal(await said(), 0, 'a small one says nothing');
});
} else {
await step('Escape gets you out of the welcome, into a folder you can use', async () => { await wait(900); await out1(); await wait(700); assert.deepEqual(await page.evaluate(() => [__app.book.name, __app.set.sheets.length, __app.editor.tool]), ['My folder', 1, 'pen']); assert.deepEqual(dirs(), ['My folder.whitepen']); await drag(500, 300, 700, 420); await wait(600); assert.equal((await now()).n, 1); });
await step('a new folder is a folder on your Mac', async () => {
  await menu('File', 'New Folder'); await wait(700); await page.keyboard.type('Kitchen: plans'); await snap('make'); await page.keyboard.press('Enter'); await wait(1500);
  assert.equal((await now()).book, 'Kitchen: plans'); assert.equal(dirs().length, 2);
});
K = dirs().find((n) => n.startsWith('Kitchen'))?.replace('.whitepen', '');
await step('settings, saving, and the menus for them', async () => { await menu('Whitepen', 'Settings…'); await wait(600); await snap('settings'); await menu('Help', 'Shortcuts'); await wait(400); await menu('Whitepen', 'About Whitepen'); await wait(400); await snap('about'); });
await step('a quick note', async () => {
  await menu('File', 'Quick Note'); await wait(500); assert.ok(await page.locator('dialog.quick[open]').count()); await page.keyboard.type('Ring the plumber'); await snap('quick'); await page.keyboard.press('ControlOrMeta+Enter'); await wait(1300); assert.equal(await page.locator('dialog.quick[open]').count(), 0);
  assert.ok(dirs().some((n) => sheets(n.replace('.whitepen', '')).some((s) => s.els.some((e) => e.text === 'Ring the plumber'))));
});
await step('everything out as PDFs, then as pictures', async () => {
  await app.evaluate(({ dialog }, out) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [out] }); }, out);
  for (const [i, ext] of ['.pdf', '.png'].entries()) { await menu('File', 'Export All…'); await wait(500); await page.locator('.menu button, .menu [role=menuitem]').nth(i).click(); for (const t = Date.now(); readdirSync(out, { recursive: true, encoding: 'utf8' }).filter((n) => n.endsWith(ext)).length < 2 && Date.now() - t < 20e3;) await wait(200); await page.waitForFunction(() => /saved in/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 15000 }); await wait(200); }
  const got = readdirSync(out, { recursive: true, encoding: 'utf8' }); assert.equal(got.filter((n) => n.endsWith('.pdf')).length, 2, got.join()); assert.equal(got.filter((n) => n.endsWith('.png')).length, 2, got.join()); for (const n of got.filter((x) => /\.(pdf|png)$/.test(x))) assert.ok(statSync(path.join(out, n)).size > 5000, n);
});
await step('a deleted folder can be put back', async () => {
  await menu('View', 'Folders'); await wait(500); const n = dirs().length; await page.locator('.folders [data-book]', { hasText: 'Kitchen' }).click({ button: 'right' }); await page.locator('.menu').getByText('Delete', { exact: false }).last().click(); await wait(500); if (await page.locator('dialog[open]').count()) { await snap('ask'); await page.locator('dialog[open]').getByText('Delete folder', { exact: true }).click(); } await wait(900);
  assert.equal(dirs().length, n - 1); assert.equal(dirs(path.join(place, '.deleted')).length, 1);
  await page.evaluate(() => __app.home.go('deleted')); await wait(400); await snap('deleted'); await page.locator('li:has([data-bin])').first().hover(); await page.locator('[data-put]').first().click(); await wait(900); assert.equal(dirs().length, n); assert.equal(dirs(path.join(place, '.deleted')).length, 0);
});
await step('undo brings a deleted folder back', async () => {
  await menu('View', 'Folders'); await wait(500); const n = dirs().length; await page.locator('.folders [data-book]', { hasText: 'Notes' }).click({ button: 'right' }); await page.locator('.menu').getByText('Delete', { exact: false }).last().click(); await page.locator('dialog[open]').getByText('Delete folder', { exact: true }).click(); await wait(900); assert.equal(dirs().length, n - 1);
  await menu('Edit', 'Undo'); await wait(900); assert.equal(dirs().length, n); assert.equal(await page.locator('.folders [data-book]').count(), n);
});
}
/* On Windows, closing the window is how you quit. */
await step('it quits at once when all is saved', async () => { const t = Date.now(); await quit(!MAC); assert.ok(Date.now() - t < (SLOW ? 7000 : 3000), `${Date.now() - t} ms`); });
if (failed && proc.exitCode === null) { const gone = new Promise((r) => proc.once('exit', r)); proc.kill('SIGKILL'); await gone; }
post?.close(); try { rmSync(data, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 }); } catch (e) { /* Windows can hold on to a file for a while after the app has gone. */ if (MAC) throw e; } console.log(failed ? `${failed} failed` : 'All fine'); process.exit(failed ? 1 : 0);
