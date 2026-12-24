/* The only things the page can ask the computer for. It never sees a file path it could write to. */
const { contextBridge, ipcRenderer } = require('electron');
const start = ipcRenderer.sendSync('start'), ask = (name) => (...a) => ipcRenderer.invoke(name, ...a), tell = (name) => (...a) => ipcRenderer.send(name, ...a);
contextBridge.exposeInMainWorld('whitepen', {
  version: start.version, prefs: start.prefs, quickOk: start.quickOk, reads: start.reads, full: start.full, fresh: start.fresh, updates: start.updates, update: start.update, from: start.from,
  open: ask('open'), save: ask('save'), copies: ask('copies'), changed: ask('changed'), idAt: ask('idAt'), read: ask('read'),
  visit: ask('visit'), where: ask('where'), finder: ask('finder'), move: ask('move'),
  saveFile: ask('saveFile'), pickDir: ask('pickDir'), writeOut: ask('writeOut'),
  feedback: ask('feedback'), check: ask('check'), restart: ask('restart'),
  setPrefs: ask('setPrefs'), dirty: tell('dirty'), frame: tell('frame'), ready: tell('ready'), at: tell('at'), flushed: tell('flushed'), quickDone: tell('quickDone'), grabbing: tell('grabbing'),
  on: (f) => { ipcRenderer.on('do', (_e, what, arg) => f(what, arg)); },
});
