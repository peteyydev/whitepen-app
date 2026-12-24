/* Where a note from “Send feedback” in the app, or “Report a problem” on whitepen.app, lands. It becomes an email, and nothing is kept here.
   To open your own: put a domain on Cloudflare and turn on Email Sending for it, set FROM, SITE and the route in wrangler.jsonc, then `npx wrangler deploy`, `npx wrangler secret put TO` with your own address, and put its address in electron/where.mjs. */
const KINDS = { problem: 'Problem', idea: 'Idea', hello: 'Just saying' }, MOST = 14e6, MAIL = /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@.<>,;:"]{2,}$/;
const no = (status) => new Response(null, { status });
const line = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n) : '');
async function png(f, filename) {
  if (!f || typeof f === 'string') return null; const b = new Uint8Array(await f.arrayBuffer());
  return [0x89, 0x50, 0x4e, 0x47].every((x, i) => b[i] === x) ? { filename, type: 'image/png', disposition: 'attachment', content: b.buffer } : null;
}

/* The app is not a web page, so it names no site. The only site that may send here is ours, and it has to be told so to read the answer. */
export default {
  async fetch(q, env) {
    const site = q.headers.get('origin'); if (site !== null && site !== env.SITE) return no(403);
    const r = await take(q, env, site); if (site) { r.headers.set('access-control-allow-origin', site); r.headers.set('vary', 'origin'); } return r;
  },
};
async function take(q, env, site) {
  if (q.method !== 'POST') return no(405);
  const size = Number(q.headers.get('content-length')); if (!size) return no(411); if (size > MOST) return no(413);
  if (!(await env.SLOWLY.limit({ key: q.headers.get('cf-connecting-ip') || 'someone' })).success) return no(429);
  let f; try { f = await q.formData(); } catch { return no(400); }
  const kind = Object.hasOwn(KINDS, f.get('kind')) && KINDS[f.get('kind')], said = typeof f.get('words') === 'string' ? f.get('words').replace(/\r\n?/g, '\n').trim().slice(0, 5000) : '', pics = (await Promise.all([png(f.get('note'), 'note.png'), png(f.get('sheet'), 'sheet.png')])).filter(Boolean);
  if (!kind || (!said && !pics.length)) return no(400); const from = line(f.get('email'), 200), back = MAIL.test(from) ? from : '';
  const text = [said || '(Drawn. See the picture.)', '', '--', `From: ${back || 'they left no email'}`, site ? 'Sent from the website' : `Whitepen ${line(f.get('version'), 20) || '?'}, ${line(f.get('system'), 40) || '?'}`].join('\n');
  try { await env.EMAIL.send({ to: env.TO, from: { email: env.FROM, name: 'Whitepen' }, subject: `${kind}: ${line(said, 70) || 'a drawing'}`, text, ...(back && { replyTo: back }), ...(pics.length && { attachments: pics }) }); }
  /* The app keeps the note and says so, so it can be tried again. What was in it is not logged. */
  catch (e) { console.error('Not sent:', e.code || e.name); return no(e.code === 'E_CONTENT_TOO_LARGE' ? 413 : 502); }
  return no(204);
}
