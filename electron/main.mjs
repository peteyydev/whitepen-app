/* Whitepen on your computer: one window, its menus, and the files behind it. */
import { app, autoUpdater, BrowserWindow, Menu, Tray, dialog, globalShortcut, ipcMain, nativeImage, nativeTheme, protocol, screen, session, shell } from 'electron';
import { promises as fs, existsSync, readFileSync, readdirSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Disk, EXT, safe } from './disk.mjs';
import { menu } from './menu.mjs';
import { Reader } from './reader.mjs';
import { post } from './post.mjs';
import { Updates } from './updates.mjs';
import { FEEDBACK } from './where.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), DEV = !app.isPackaged, URL0 = 'whitepen://app/', MAC = process.platform === 'darwin';
/* While it is being worked on it keeps to itself, away from your real folders. */
if (DEV && !app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'Whitepen Dev'));
/* Being tested. It stays out of sight and never takes the keyboard from what you are doing. */
const HIDDEN = !!process.env.WHITEPEN_HIDDEN; if (HIDDEN && MAC) app.setActivationPolicy('prohibited');
/* So Windows puts its window, its shortcut and its notices together. */
if (!MAC) app.setAppUserModelId('app.whitepen.windows');
protocol.registerSchemesAsPrivileged([{ scheme: 'whitepen', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/* ---- What you have chosen, and where the window was ---- */
const SET = path.join(app.getPath('userData'), 'settings.json');
let set = {}; try { set = JSON.parse(readFileSync(SET, 'utf8')) || {}; } catch { set.fresh = true; }
set.place ||= DEV ? path.join(app.getPath('userData'), 'Whitepen') : path.join(app.getPath('documents'), 'Whitepen'); set.prefs ||= {};
const keepSet = () => { try { mkdirSync(path.dirname(SET), { recursive: true }); writeFileSync(SET + '.new', JSON.stringify(set, null, 1)); renameSync(SET + '.new', SET); } catch (e) { console.error(e); } };

/* The version you had before this one, if it has just changed. */
let from = set.version && set.version !== app.getVersion() ? set.version : '';

const disk = new Disk(set.place, { trash: (p) => shell.trashItem(p) }), reader = new Reader(path.join(DEV ? path.join(ROOT, 'out') : process.resourcesPath, 'reader', 'whitepen-read'));
let win = null, ready = false, dirty = false, leaving = false, asking = false, open = false, quickOk = true, tray = null, outDir = '', waiting = [], away = '', crashes = [];

if (!app.requestSingleInstanceLock()) app.exit(0); else if (set.version !== app.getVersion()) { set.version = app.getVersion(); keepSet(); }
/* Windows hands a folder over in the line that starts the app. A Mac asks for it to be opened. */
const given = (argv) => argv.slice(1).filter((a) => a.replace(/[\\/]+$/, '').endsWith(EXT)).at(-1);
app.on('second-instance', (_e, argv, cwd) => { const f = !MAC && given(argv); if (f) openFolder(path.resolve(cwd, f)); else show(); });
app.on('open-file', (e, file) => { e.preventDefault(); if (file.endsWith(EXT) || file.endsWith(EXT + '/')) openFolder(file); });

/* ---- The window ---- */
/* Until the welcome is over the window is dark behind it, so nothing flashes before it starts. */
const colour = () => { if (set.fresh) return '#05070d'; const { side = 'cool' } = set.prefs; return nativeTheme.shouldUseDarkColors ? '#141416' : { cool: '#dce3ef', white: '#f9fafc', blue: '#13296a', green: '#0f3d2b', plum: '#4a1f45', ink: '#1b1c21' }[side] || '#dce3ef'; };
function bounds() {
  const b = set.bounds, area = b && screen.getDisplayMatching(b).workArea, seen = b && b.x < area.x + area.width - 80 && b.x + b.width > area.x + 80 && b.y >= area.y - 4 && b.y < area.y + area.height - 60;
  if (seen) return b; const { width, height } = screen.getPrimaryDisplay().workAreaSize; return { width: Math.min(1440, Math.round(width * 0.9)), height: Math.min(920, Math.round(height * 0.92)) };
}
function make() {
  ready = false;
  win = new BrowserWindow({ ...bounds(), minWidth: 860, minHeight: 560, show: false, title: 'Whitepen', ...(MAC ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 17, y: 17 } } : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: set.fresh || nativeTheme.shouldUseDarkColors ? '#ffffff' : '#121826', height: 36 } }), backgroundColor: colour(), acceptFirstMouse: false,
    webPreferences: { preload: path.join(HERE, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false, devTools: DEV } });
  const w = win.webContents; let /** @type {any} */ t = 0; if (HIDDEN) w.setAudioMuted(true);
  const seen = () => { clearTimeout(t); t = setTimeout(() => { if (win && !win.isDestroyed() && !win.isFullScreen() && !win.isMinimized()) { set.bounds = win.getNormalBounds(); keepSet(); } }, 400); };
  win.on('resize', seen); win.on('move', seen);
  win.on('enter-full-screen', () => send('full', true)); win.on('leave-full-screen', () => send('full', false));
  /* Closing puts it away on a Mac. Everything is as you left it when you come back. On Windows closing is quitting, unless you keep it by the clock. */
  win.on('close', (e) => { if (leaving) return; e.preventDefault(); /* Not in the same breath: a window that is told to stay open calls off the quitting too. */ if (!MAC && !tray) { setImmediate(() => app.quit()); return; } send('flush'); if (win.isFullScreen()) { win.once('leave-full-screen', () => win.hide()); win.setFullScreen(false); } else win.hide(); });
  win.on('query-session-end', () => send('flush')); win.on('closed', () => { win = null; });
  w.on('will-navigate', (e) => { if (e.url !== URL0) e.preventDefault(); }); w.on('will-redirect', (e) => e.preventDefault()); w.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) { ready = false; dirty = false; } });
  /* What was drawn is already in the files, so it can simply start again. Not for ever, though. */
  w.on('render-process-gone', (_e, d) => { if (leaving || d.reason === 'clean-exit') return; dirty = false; crashes = [...crashes.filter((x) => Date.now() - x < 6e4), Date.now()]; if (crashes.length < 4) w.reload(); else dialog.showErrorBox('Whitepen keeps stopping', `Your folders are safe on your ${MAC ? 'Mac' : 'computer'}. Quit Whitepen and open it again.`); });
  win.once('ready-to-show', () => { if (!HIDDEN) return win.show(); /* Windows draws nothing in a window that was never shown, so for a test it is there, but can't be seen or clicked. */ if (!MAC) { win.setOpacity(0); win.setIgnoreMouseEvents(true); win.setSkipTaskbar(true); win.showInactive(); } });
  w.loadURL(URL0);
}
function show() { if (!app.isReady()) return; if (!win) return make(); if (HIDDEN) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
/* Things to do wait until the page can do them. */
function send(what, arg) { if (!win || !ready) { if (!['flush', 'full'].includes(what)) waiting.push([what, arg]); return; } win.webContents.send('do', what, arg); }
export const act = (what, arg) => { show(); send(what, arg); };

/* ---- A folder opened from Finder, or picked from the menu on Windows, where one can’t be double-clicked ---- */
async function openFolder(file) {
  await app.whenReady(); show();
  try { const at = await disk.bring(file); send('folder', at); } catch { dialog.showMessageBox(win, { type: 'info', message: `“${path.basename(file, EXT)}” couldn’t be opened.`, detail: 'It may be damaged, or not a Whitepen folder. Nothing in it was changed.' }); }
}

async function pickFolder() { show(); const r = await dialog.showOpenDialog(win, { title: 'Open a Whitepen folder', buttonLabel: 'Open', properties: ['openDirectory'], defaultPath: last() }); if (!r.canceled) openFolder(r.filePaths[0]); }

/* ---- What the page can ask for ---- */
const mine = (e) => e.senderFrame?.url === URL0 && e.sender === win?.webContents;
const on = (name, f) => ipcMain.on(name, (e, ...a) => { if (mine(e)) f(...a); });
/* Trouble goes back as an answer, so the page always knows what kind it was. */
const answer = (name, f) => ipcMain.handle(name, async (e, ...a) => { if (!mine(e)) return { error: { code: 'NO' } }; try { return await f(...a); } catch (x) { console.error(name, x); return { error: { code: x.code || '', message: x.message } }; } });
ipcMain.on('start', (e) => { e.returnValue = { prefs: set.prefs, version: app.getVersion(), quickOk, reads: reader.ok, full: !!win?.isFullScreen(), fresh: !!set.fresh, updates: !!updates.up, update: updates.ready, from }; });
answer('open', () => disk.open()); answer('save', (x) => disk.save(x)); answer('copies', (a, b) => disk.copies(a, b)); answer('changed', () => disk.changed()); answer('idAt', (p) => disk.idAt(p));
/* Read on this computer, and kept beside the picture. */
answer('read', async (id, key) => { const r = await reader.read(await disk.picture(id, key)); if (r.error) { if (r.error !== 'Closing') console.warn('Not read:', key, r.error); return r; } await disk.learn(id, key, r); return r; });
on('dirty', (v) => { dirty = !!v; });
/* The buttons Windows draws in the corner: what colour, and how tall. */
on('frame', (ink, tall) => { if (!MAC && /^#[0-9a-f]{6}$/.test(ink) && tall >= 28 && tall <= 60) win.setTitleBarOverlay({ color: '#00000000', symbolColor: ink, height: Math.round(tall) }); });
/* The first time after it is installed, or after macOS changes, the reader takes up to a minute to get ready. That is done early and out of the way, so your first scan is not kept waiting. */
const NOW = `${app.getVersion()} ${process.getSystemVersion()}`; let /** @type {any} */ warm = 0;
const wake = () => { if (warm || !reader.ok || set.warm === NOW) return; warm = setTimeout(() => reader.read(Buffer.from([0])).then((r) => { if (r.error === 'Not a picture') { set.warm = NOW; keepSet(); } }, () => {}), 6000); };
on('ready', () => { wake(); ready = true; from = ''; const L = waiting; waiting = []; L.forEach(([a, b]) => send(a, b)); });
on('at', (o) => { if (set.fresh) { delete set.fresh; keepSet(); win?.setBackgroundColor(colour()); } if (open !== !!o) { open = !!o; menus(); } });
answer('setPrefs', (p) => { set.prefs = Object.fromEntries(Object.entries(p).filter(([k, v]) => /^\w+$/.test(k) && ['string', 'number', 'boolean'].includes(typeof v))); keepSet(); wear(); return { quickOk }; });

/* Said the way you would find it in Finder, or in File Explorer. */
answer('where', () => { const home = app.getPath('home'), cloud = path.join(home, 'Library/Mobile Documents/com~apple~CloudDocs'), p = disk.place, [base, name] = p.startsWith(cloud + path.sep) ? [cloud, 'iCloud Drive']  : p.startsWith(home + path.sep) ? [home, ''] : [path.parse(p).root, MAC ? '' : path.parse(p).root.replace(/[\\/]+$/, '')]; return [name, ...path.relative(base, p).split(path.sep)].filter(Boolean).join(' › '); });
/* A web page opens in your browser. Only ones that are what they look like. */
answer('visit', async (to) => { let u; try { u = new URL(to); } catch { /* Not one. */ } if (!u || u.protocol !== 'https:' || u.username || u.password || u.href.length > 2000) return { error: { code: 'NO' } }; await shell.openExternal(u.href); return true; });
answer('finder', async () => { const e = await shell.openPath(disk.place); if (e) throw new Error(e); return true; });
const isThere = (p) => fs.stat(p).then(() => true, () => false);
answer('move', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Move your folders', message: 'Choose where to keep your Whitepen folder.', buttonLabel: 'Keep It Here', properties: ['openDirectory', 'createDirectory'], defaultPath: path.dirname(disk.place) }); if (r.canceled) return { canceled: true };
  const dir = r.filePaths[0], to = path.basename(dir) === 'Whitepen' ? dir : path.join(dir, 'Whitepen'); if (path.resolve(to) === path.resolve(disk.place)) return { canceled: true };
  const use = () => { disk.place = to; set.place = to; keepSet(); return { used: true }; };
  /* The old place is on a drive that is not here. There is nothing to move, only somewhere new to start. */
  if (!await isThere(disk.place)) return use();
  try { await disk.move(to); } catch (e) {
    if (e.code !== 'TAKEN' || !(await fs.readdir(to)).some((n) => n.endsWith(EXT) || n === '.shelf.json')) throw e;
    const { response } = await dialog.showMessageBox(win, { type: 'question', message: 'There is already a Whitepen folder there.', detail: 'You can open that one instead. The folders you have now stay where they are.', buttons: ['Open That One', 'Cancel'], defaultId: 0, cancelId: 1 }); return response ? { canceled: true } : use();
  }
  set.place = to; keepSet(); return { moved: true };
});

/* ---- Telling us something, and new versions ---- */
/* Only a copy being worked on can be pointed somewhere else. */
answer('feedback', (o) => post((DEV && process.env.WHITEPEN_FEEDBACK) || FEEDBACK, o, { version: app.getVersion(), system: `${MAC ? 'macOS' : 'Windows'} ${process.getSystemVersion()}` }));
const updates = new Updates((u) => send('update', u)), menus = () => menu(app, { act, open, pickFolder, MAC, DEV, updates: !!updates.up }); if (DEV) globalThis.__updates = updates;
/* A copy knows where to look only if it was made with somewhere to look. One being tested never goes online. */
async function updating() { if (DEV || HIDDEN || !existsSync(path.join(process.resourcesPath, 'app-update.yml'))) return; try { const up = (await import('electron-updater')).default.autoUpdater; updates.use(up, MAC ? autoUpdater : up); updates.start(); } catch (e) { console.error(e); } }
answer('check', () => updates.look());
/* What you drew is saved first. The window has to really close this time, not just be put away. */
answer('restart', async () => { if (!await settle()) return { error: { code: 'STAY' } }; leaving = true; try { await updates.restart(); } finally { leaving = false; } });

/* ---- Files that go out ---- */
const bytes = (b) => { if (!(b instanceof Uint8Array)) throw new Error('Not a file'); return b; }, last = () => (set.out || app.getPath('downloads'));
answer('saveFile', async (name, b) => {
  const ext = path.extname(name).slice(1), r = await dialog.showSaveDialog(win, { defaultPath: path.join(last(), `${safe(name.slice(0, -ext.length - 1))}.${ext}`), filters: [{ name: ext === 'pdf' ? 'PDF' : 'Picture', extensions: [ext] }] }); if (r.canceled) return { canceled: true };
  await fs.writeFile(r.filePath, bytes(b)); set.out = path.dirname(r.filePath); keepSet(); return { name: path.basename(r.filePath) };
});
answer('pickDir', async (made) => {
  const r = await dialog.showOpenDialog(win, { message: 'Choose where to save them.', buttonLabel: 'Save Here', properties: ['openDirectory', 'createDirectory'], defaultPath: last() }); if (r.canceled) return { canceled: true };
  outDir = r.filePaths[0]; set.out = outDir; keepSet(); if (made) { outDir = await free(outDir, safe(made), ''); await fs.mkdir(outDir); } return { name: path.basename(outDir) };
});
async function free(dir, base, ext) { for (let i = 1; ; i++) { const p = path.join(dir, `${i > 1 ? `${base} ${i}` : base}${ext}`); if (!await isThere(p)) return p; } }
answer('writeOut', async (name, b, sub) => { if (!outDir) throw new Error('Nowhere to save'); const dir = sub ? path.join(outDir, safe(sub)) : outDir, ext = path.extname(name); await fs.mkdir(dir, { recursive: true }); await fs.writeFile(await free(dir, safe(name.slice(0, -ext.length || undefined)), ext), bytes(b), { flag: 'wx' }); return true; });

/* ---- What you chose, outside the page ---- */
const KEY = { Space: 'Space', Enter: 'Return', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Backquote: '`', Backslash: '\\', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' }, MOD = { Ctrl: 'Control', Alt: 'Alt', Shift: 'Shift', Meta: MAC ? 'Command' : 'Super' };
const keysOf = (s) => { const L = String(s).split('+'), k = L.pop(), n = KEY[k] || /^Key([A-Z])$/.exec(k)?.[1] || /^Digit(\d)$/.exec(k)?.[1] || /^F\d{1,2}$/.exec(k)?.[0]; return n && L.every((m) => MOD[m]) && (L.length || /^F\d/.test(n)) ? [...L.map((m) => MOD[m]), n].join('+') : null; };
let bound = '';
function bind() {
  const want = keysOf(set.prefs.quick || 'Ctrl+Alt+KeyN'); if (want === bound) return; if (bound) globalShortcut.unregister(bound); bound = ''; quickOk = false;
  if (HIDDEN) { quickOk = true; return; }
  try { quickOk = !!want && globalShortcut.register(want, note); } catch {} if (quickOk) bound = want;
}
/* From another app, a quick note comes to you, and gives you back what you were doing. */
function note() { away = !win || !win.isVisible() ? 'hidden' : win.isMinimized() ? 'small' : ''; act('quick'); }
on('quickDone', () => { if (!away) return; const was = away; away = ''; send('flush'); if (MAC) app.hide(); else if (was === 'small') win.minimize(); else win.hide(); });
/* While you are choosing new keys, the old ones are only keys. */
on('grabbing', (v) => { if (v) { if (bound) globalShortcut.unregister(bound); bound = ''; } else bind(); });
function wear() {
  const p = set.prefs; nativeTheme.themeSource = ['dark', 'system'].includes(p.theme) ? p.theme : 'light'; win?.setBackgroundColor(colour()); bind();
  if (app.dock && !HIDDEN) app.dock.setIcon(path.join(ROOT, 'icon', p.icon === 'dark' ? 'dark.png' : 'light.png'));
  if (p.bar && !tray) { tray = new Tray(nativeImage.createFromPath(path.join(ROOT, 'icon', MAC ? 'barTemplate.png' : 'Whitepen.ico'))); tray.setToolTip('Whitepen'); if (!MAC) tray.on('click', show); tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Quick Note', click: note }, { label: 'Open Whitepen', click: show }, { type: 'separator' }, { label: 'Quit Whitepen', click: () => app.quit() }])); }
  if (!p.bar && tray) { tray.destroy(); tray = null; }
}

/* ---- Going ---- */
let heard = null; on('flushed', (ok) => heard?.(!!ok));
const clean = () => !win || !ready || !dirty;
/* Whether it is all right to go: everything is saved, or you said to go anyway. */
async function settle() {
  if (clean()) return true; if (asking) return false; asking = true;
  const ok = await new Promise((done) => { heard = done; setTimeout(() => done(false), 5000); win.webContents.send('do', 'leaving'); }); heard = null;
  if (!ok) { show(); const { response } = await dialog.showMessageBox(win, { type: 'warning', message: 'Your last change isn’t saved.', detail: 'If you quit now it will be lost.', buttons: ['Keep Whitepen Open', 'Quit Anyway'], defaultId: 0, cancelId: 0 }); if (!response) { asking = false; return false; } }
  /* The files are finished with before it goes. */
  await disk.next(() => {}).catch(() => {}); asking = false; return true;
}
/* Nothing to wait for means it goes at once, so it never holds up shutting down. */
app.on('before-quit', async (e) => { if (leaving || clean()) { leaving = true; return; } e.preventDefault(); if (await settle()) { leaving = true; app.quit(); } });
app.on('will-quit', () => { globalShortcut.unregisterAll(); reader.quit(); });
app.on('window-all-closed', () => {}); app.on('activate', () => show());

/* ---- Starting ---- */
/* Only what was built is handed out. The part that reads PDFs has a lot of small files, so those are looked up once. */
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", FILES = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/app.css': ['app.css', 'text/css'] };
const TYPE = { '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
try { for (const d of readdirSync(path.join(ROOT, 'out', 'page', 'pdf'), { recursive: true, withFileTypes: true })) { if (!d.isFile()) continue; const f = path.relative(path.join(ROOT, 'out', 'page'), path.join(d.parentPath, d.name)).split(path.sep).join('/'); FILES['/' + f] = [f, TYPE[path.extname(f)] || 'application/octet-stream']; } } catch (e) { console.error(e); }
app.whenReady().then(async () => {
  protocol.handle('whitepen', async (r) => { const u = new URL(r.url), f = u.host === 'app' && Object.hasOwn(FILES, u.pathname) && FILES[u.pathname]; return f ? new Response(await fs.readFile(path.join(ROOT, 'out', 'page', f[0])), { headers: { 'content-type': f[1].startsWith('text/') ? `${f[1]}; charset=utf-8` : f[1], 'content-security-policy': CSP, 'x-content-type-options': 'nosniff' } }) : new Response('', { status: 404 }); });
  const fine = (p) => ['clipboard-read', 'clipboard-sanitized-write'].includes(p); session.defaultSession.setPermissionRequestHandler((_w, p, ok) => ok(fine(p))); session.defaultSession.setPermissionCheckHandler((_w, p) => fine(p));
  await updating(); menus(); wear(); if (!win) make(); const f = !MAC && given(process.argv); if (f) openFolder(path.resolve(f));
});
