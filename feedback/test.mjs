/* `node --test feedback/test.mjs` */
import test from 'node:test';
import assert from 'node:assert/strict';
import it from './index.js';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2]);
async function send(o, { ok = true, fails, headers = {} } = {}) {
  const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v instanceof Uint8Array ? new Blob([v]) : v, ...(v instanceof Uint8Array ? [k + '.png'] : []));
  const made = new Response(f), body = await made.arrayBuffer(), sent = [];
  const r = await it.fetch(new Request('https://x.test/', { method: 'POST', body, headers: { 'content-type': made.headers.get('content-type'), 'content-length': String(body.byteLength), ...headers } }), { TO: 'me@x.test', FROM: 'app@x.test', SLOWLY: { limit: async () => ({ success: ok }) }, EMAIL: { send: async (m) => { if (fails) throw Object.assign(new Error('x'), { code: fails }); sent.push(m); } } });
  return [r.status, sent[0]];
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
