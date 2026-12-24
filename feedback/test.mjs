/* `node --test feedback/test.mjs` */
import test from 'node:test';
import assert from 'node:assert/strict';
import it from './index.js';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2]);
async function send(o, { ok = true, fails, headers = {} } = {}) {
  const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v instanceof Uint8Array ? new Blob([v]) : v, ...(v instanceof Uint8Array ? [k + '.png'] : []));
  const made = new Response(f), body = await made.arrayBuffer(), sent = [];
  const r = await it.fetch(new Request('https://x.test/', { method: 'POST', body, headers: { 'content-type': made.headers.get('content-type'), 'content-length': String(body.byteLength), ...headers } }), { TO: 'me@x.test', FROM: 'app@x.test', SITE: 'https://site.test', SLOWLY: { limit: async () => ({ success: ok }) }, EMAIL: { send: async (m) => { if (fails) throw Object.assign(new Error('x'), { code: fails }); sent.push(m); } } });
  return [r.status, sent[0], r.headers];
}
test('a note becomes an email you can reply to', async () => {
  const [s, m] = await send({ kind: 'problem', words: 'It skips\nwhen fast', email: 'sam@example.com', version: '1.0.0', system: 'macOS 27.2', note: PNG, sheet: PNG });
  assert.equal(s, 204); assert.deepEqual([m.to, m.replyTo, m.subject, m.attachments.map((a) => a.filename)], ['me@x.test', 'sam@example.com', 'Problem: It skips when fast', ['note.png', 'sheet.png']]); assert.match(m.text, /^It skips\nwhen fast\n\n--\nFrom: sam@example.com\nWhitepen 1.0.0, macOS 27.2$/);
});
test('it always goes to you, whatever it is told', async () => { const [, m] = await send({ kind: 'idea', words: 'Hi', to: 'them@x.test', email: 'a@b.co\r\nBcc: them@x.test' }); assert.equal(m.to, 'me@x.test'); assert.ok(!('replyTo' in m)); assert.ok(!/[\r\n]/.test(m.subject)); });
test('only a picture is a picture, and a drawing is enough', async () => { assert.equal((await send({ kind: 'idea', words: '', note: new Uint8Array([1, 2, 3, 4]) }))[0], 400); const [s, m] = await send({ kind: 'idea', words: '', note: PNG }); assert.equal(s, 204); assert.equal(m.subject, 'Idea: a drawing'); });
test('what it turns away', async () => {
  const o = { kind: 'idea', words: 'Hi' }; assert.equal((await send({ ...o, kind: 'toString' }))[0], 400); assert.equal((await send(o, { ok: false }))[0], 429); assert.equal((await send(o, { headers: { origin: 'https://a.test' } }))[0], 403); assert.equal((await send(o, { headers: { 'content-length': '20000000' } }))[0], 413); assert.equal((await send(o, { fails: 'E_DELIVERY_FAILED' }))[0], 502);
  assert.equal((await it.fetch(new Request('https://x.test/'), {})).status, 405);
});
test('our own website may send, and is told what happened', async () => {
  const o = { kind: 'problem', words: 'It broke' }, headers = { origin: 'https://site.test' }, [s, m, h] = await send(o, { headers }); assert.equal(s, 204); assert.equal(h.get('access-control-allow-origin'), 'https://site.test'); assert.match(m.text, /Sent from the website$/);
  const busy = await send(o, { headers, ok: false }); assert.deepEqual([busy[0], busy[2].get('access-control-allow-origin')], [429, 'https://site.test']);
  for (const origin of ['null', 'http://site.test', 'https://site.test.evil.test', 'https://www.site.test']) { const [r, sent, k] = await send(o, { headers: { origin } }); assert.deepEqual([r, sent, k.get('access-control-allow-origin')], [403, undefined, null]); }
});
