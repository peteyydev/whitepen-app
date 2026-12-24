/* A note to us. What the page hands over is looked at again here, and this is all that is ever sent. */
import { net } from 'electron';
const KINDS = ['problem', 'idea', 'hello'], MOST = 12e6, trouble = (code) => Object.assign(new Error('Not sent: ' + (code || 'unknown')), { code });
const words = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), png = (b) => (b instanceof Uint8Array && b.byteLength > 8 && b[0] === 0x89 && b[1] === 0x50 ? b : null);

export async function post(to, o, about) {
  if (!to) throw trouble('CLOSED'); const f = new FormData(), note = png(o?.note), sheet = png(o?.sheet), say = words(o?.words, 5000);
  if (!KINDS.includes(o?.kind) || (!say.trim() && !note)) throw trouble('NO'); if ((note?.byteLength || 0) + (sheet?.byteLength || 0) > MOST) throw trouble('BIG');
  for (const [k, v] of Object.entries({ kind: o.kind, words: say, email: words(o.email, 200).trim(), ...about })) f.set(k, v);
  if (note) f.set('note', new Blob([/** @type {any} */ (note)], { type: 'image/png' }), 'note.png'); if (sheet) f.set('sheet', new Blob([/** @type {any} */ (sheet)], { type: 'image/png' }), 'sheet.png');
  let r; try { r = await net.fetch(to, { method: 'POST', body: f, credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(45000) }); } catch (e) { throw Object.assign(trouble(net.isOnline() ? '' : 'OFFLINE'), { cause: e }); }
  if (!r.ok) throw trouble({ 413: 'BIG', 429: 'BUSY' }[r.status] || ''); return true;
}
