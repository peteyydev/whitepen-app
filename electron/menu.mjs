/* The menus. Everything in them is something the page already does, so there is one of each thing. A key goes to the page first, and only comes here if the page has no use for it. */
import { Menu } from 'electron';
/** @type {import('electron').MenuItemConstructorOptions} */
const SEP = { type: 'separator' };
export function menu(app, { act, open, pickFolder, MAC, DEV, updates }) {
  /* Windows has no Command key, and none of what a Mac puts in every app’s own menu. */
  const it = (label, what, accelerator, more) => ({ label, accelerator: MAC ? accelerator : accelerator?.replace('Command', 'Ctrl'), click: () => act(what), ...more }), sheet = { enabled: open };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Whitepen', submenu: [it('About Whitepen', 'about'), ...(updates ? [it('Check for Updates…', 'updates')] : []), SEP, it('Settings…', 'settings', 'Command+,'), SEP, ...(MAC ? /** @type {import('electron').MenuItemConstructorOptions[]} */ ([{ role: 'services' }, SEP, { role: 'hide', label: 'Hide Whitepen' }, { role: 'hideOthers' }, { role: 'unhide' }, SEP]) : []), { role: 'quit', label: 'Quit Whitepen' }] },
    { label: 'File', submenu: [it('New Sheet', 'sheet', 'Command+N'), it('New Folder', 'newfolder', 'Shift+Command+N'), it('Quick Note', 'quick'), SEP, it('Bring Things In…', 'bring', 'Command+O'), ...(MAC ? [] : [{ label: 'Open a Whitepen Folder…', click: pickFolder }]), it('Send a Copy…', 'send', 'Shift+Command+E', sheet), it('Export All…', 'export'), SEP, it(MAC ? 'Show in Finder' : 'Show in File Explorer', 'finder'), SEP, { role: 'close', label: 'Close Window' }] },
    { label: 'Edit', submenu: [it('Undo', 'undo', 'Command+Z'), it('Redo', 'redo', 'Shift+Command+Z'), SEP, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, it('Select All', 'pickall', 'Command+A'), SEP, it('Find', 'find', 'Command+F')] },
    { label: 'View', submenu: [it('Folders', 'home'), it('All Sheets', 'spread', undefined, sheet), SEP, it('Zoom In', 'in', 'Command+Plus', sheet), it('Zoom Out', 'out', 'Command+-', sheet), it('See the Whole Sheet', 'fit', 'Command+0', sheet), SEP, it('Paper and Colour', 'paper', undefined, sheet), it('Lights On or Off', 'lights'), SEP, { role: 'togglefullscreen' }, ...(DEV ? [SEP, { role: 'reload' }, { role: 'toggleDevTools' }] : [])] },
    { label: 'Window', role: 'window', submenu: MAC ? [{ role: 'minimize' }, { role: 'zoom' }, SEP, { label: 'Whitepen', click: () => act('show') }, SEP, { role: 'front' }] : [{ role: 'minimize' }] },
    { label: 'Help', role: 'help', submenu: [it('Shortcuts', 'keys'), it('Send Feedback…', 'feedback')] },
  ]));
}
