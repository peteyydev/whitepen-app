/* Telling us something. It is a small sheet: type on it, or draw what you mean. Nothing goes until you press Send. */
import { h, ime, combo, mac, CROSS } from './ui.js';
import { esc, smooth } from './page.js';
import { picture, png, bytes, lines } from './picture.js';
import { prefs, keep } from './more.js';
import { disk } from './save.js';

/* One of its own units is a 512th of its width, whatever size it is shown at. */
const W = 512, H = 320, INK = 2.2, SIZES = [21, 17, 14, 11.5], LONG = 5000;
const KINDS = [['problem', 'Problem'], ['idea', 'Idea'], ['hello', 'Just saying']];
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;
const WHY = { CLOSED: 'Feedback isn’t open yet. Your note is still here.', OFFLINE: 'You’re offline. Your note is still here, so try again in a bit.', BUSY: 'That’s a lot at once. Try again in a minute.', BIG: 'That was too big to send. Try it without the picture of your sheet.' };
/* What you had started, if you close it before sending. */
const draft = { kind: 'problem', text: '', ink: [] };

let busy = false;

export function feedback(app) {
  if (app.root.querySelector('dialog[open]')) return; if (busy) return app.say('Your last one is still going');
  if (app.book) app.editor.stopTyping();
  const sheet = app.book && app.book.pages[0].length ? { S: app.set, k: app.set.at } : null;
  const d = h(`<dialog class="fb" aria-labelledby="fb-t"><form class="send" novalidate>
    <div class="shown"><div class="note c-${prefs.color}"><textarea aria-label="Your note" maxlength="${LONG}" spellcheck="false" placeholder="What happened, or what would you like?"></textarea><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect x="10" y="10" width="${W - 20}" height="${H - 20}"/><g></g></svg><button type="button" class="undo" hidden>Undo line</button></div><p>Type on it, or draw what you mean</p></div>
    <div class="picks"><header><div><h2 id="fb-t">Send feedback</h2><p>It goes straight to Petey.</p></div><button type="button" class="x" aria-label="Close">${CROSS}</button></header>
      <div class="which" role="radiogroup" aria-label="What it is">${KINDS.map(([v, n]) => `<label><input type="radio" name="kind" value="${v}"${v === draft.kind ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <label class="mail"><span>Your email, if you’d like a reply</span><input type="email" name="email" autocomplete="email" spellcheck="false" maxlength="200" value="${esc(prefs.mail || '')}"></label>
      ${sheet ? '<div class="also"><div><b id="fb-s">Add a picture of this sheet</b><span>Off unless you turn it on</span></div><button type="button" class="tog" role="switch" aria-checked="false" aria-labelledby="fb-s"></button></div>' : ''}
      <div class="ways"><p class="bad" role="alert"></p><button class="first"><span>Send</span><kbd aria-hidden="true">${combo('⌘↩')}</kbd></button><small>Sends what you see here, plus your Whitepen and ${mac ? 'macOS' : 'Windows'} versions. Nothing else.</small></div></div></form></dialog>`);
  const $ = (s) => d.querySelector(s), form = $('form'), note = $('.note'), ta = $('textarea'), svg = $('svg'), pen = $('svg g'), undo = $('.undo'), bad = $('.bad'), go = $('.first'), mail = form.elements.email, also = $('.tog');
  let lastly = draft.ink.length ? 'ink' : 'text'; const undone = [];

  /* ---- Words. They get smaller before they run out of room. ---- */
  const fit = () => { for (const n of SIZES) { note.style.setProperty('--fs', n); if (ta.scrollHeight <= ta.clientHeight + 1) break; } };
  ta.value = draft.text; ta.oninput = () => { draft.text = ta.value; lastly = 'text'; bad.textContent = ''; fit(); };

  /* ---- Lines ---- */
  const show = () => { pen.innerHTML = draft.ink.map((p) => `<path d="${smooth(p)}"/>`).join(''); undo.hidden = !draft.ink.length; };
  const at = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  let live = null;
  /* What you were typing keeps the keyboard while you draw. */
  svg.onmousedown = (e) => e.preventDefault();
  svg.onpointerdown = (e) => { if (e.button || live || busy) return; svg.setPointerCapture(e.pointerId); live = { id: e.pointerId, from: [e.clientX, e.clientY], p: [at(e)], el: null }; };
  svg.onpointermove = (e) => {
    if (live?.id !== e.pointerId) return; if (!live.el && Math.hypot(e.clientX - live.from[0], e.clientY - live.from[1]) < 4) return;
    if (!live.el) { live.el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pen.append(live.el); }
    const all = e.getCoalescedEvents?.() ?? []; for (const c of all.length ? all : [e]) { const q = at(c), z = live.p.at(-1); if (Math.hypot(q[0] - z[0], q[1] - z[1]) > 0.8) live.p.push(q); } live.el.setAttribute('d', smooth(live.p));
  };
  svg.onpointerup = (e) => {
    if (live?.id !== e.pointerId) return; const { el, p } = live; live = null;
    if (el) { draft.ink.push(p); undone.length = 0; lastly = 'ink'; bad.textContent = ''; return show(); }
    /* A press is for typing, where you pressed. */
    ta.focus({ preventScroll: true }); svg.style.pointerEvents = 'none'; const c = document.caretPositionFromPoint?.(e.clientX, e.clientY); svg.style.pointerEvents = ''; if (c?.offsetNode === ta) ta.setSelectionRange(c.offset, c.offset);
  };
  svg.onpointercancel = () => { live?.el?.remove(); live = null; }; svg.onwheel = (e) => { ta.scrollTop += e.deltaY; };
  const back = () => { const p = draft.ink.pop(); if (!p) return false; undone.push(p); if (!draft.ink.length) lastly = 'text'; show(); return true; };
  undo.onclick = () => { back(); if (undo.hidden) ta.focus({ preventScroll: true }); };

  /* The note as a picture, with the words where they were, because a line may be pointing at one. */
  async function drawn() {
    if (!draft.ink.length) return null; const c = document.createElement('canvas'), g = c.getContext('2d'), r = note.getBoundingClientRect(), k = (W * 2) / r.width, q = getComputedStyle(note), t = getComputedStyle(ta); c.width = W * 2; c.height = H * 2;
    g.fillStyle = q.backgroundColor; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = g.fillStyle = q.color; g.lineCap = g.lineJoin = 'round';
    const m = h('<div aria-hidden="true" class="mirror"></div>'); m.textContent = ta.value; note.append(m);
    try { if (m.firstChild) { g.font = `${parseFloat(t.fontSize) * k}px ${t.fontFamily}`; g.textBaseline = 'top'; for (const l of lines(m.firstChild)) g.fillText(l.text, (l.left - r.left) * k, (l.top - r.top) * k); } } finally { m.remove(); }
    g.scale(2, 2); g.globalAlpha = 0.55; g.lineWidth = 1; g.strokeRect(10, 10, W - 20, H - 20); g.globalAlpha = 1; g.lineWidth = INK; for (const p of draft.ink) g.stroke(new Path2D(smooth(p))); return bytes(await png(c));
  }
  const sheetNow = async () => { const { S, k } = sheet, c = await picture(app.root, S, k, { scale: Math.min(1, 2000 / Math.max(S.sheets[k].w, S.sheets[k].h)) }), b = await bytes(await png(c)); c.width = 0; return b; };

  async function send() {
    if (busy) return; const email = mail.value.trim(), no = (t, n) => { bad.textContent = t; n?.focus({ preventScroll: true }); };
    if (!ta.value.trim() && !draft.ink.length) return no('Write or draw something first.', ta); if (email && !MAIL.test(email)) return no('That doesn’t look like an email.', mail);
    busy = true; bad.textContent = ''; go.setAttribute('aria-disabled', 'true'); go.firstChild.textContent = 'Sending…'; let r;
    try { r = await disk.feedback({ kind: form.elements.kind.value, words: ta.value.trim(), email, note: await drawn(), sheet: also?.getAttribute('aria-checked') === 'true' ? await sheetNow() : null }); } catch (e) { console.error(e); r = { error: {} }; }
    busy = false; go.removeAttribute('aria-disabled'); go.firstChild.textContent = 'Send';
    /* You may have closed it while it was going. The answer is said either way. */
    if (r?.error) { const t = WHY[r.error.code] || 'That didn’t go through. Your note is still here, so try again.'; return d.open ? no(t) : app.say(t); }
    Object.assign(draft, { kind: 'problem', text: '', ink: [] }); if ((prefs.mail || '') !== email) { prefs.mail = email; keep(); } if (d.open) d.close(); app.say('Sent. Thank you.');
  }

  form.onsubmit = (e) => { e.preventDefault(); send(); }; form.onchange = (e) => { if (e.target.name === 'kind') draft.kind = e.target.value; }; mail.oninput = () => { lastly = 'text'; bad.textContent = ''; };
  if (also) also.onclick = () => also.setAttribute('aria-checked', String(also.getAttribute('aria-checked') !== 'true'));
  $('.x').onclick = () => d.close(); d.onclose = () => d.remove(); let out = false; d.onpointerdown = (e) => { out = e.target === d; }; d.onclick = (e) => { if (out && e.target === d) d.close(); };
  d.onkeydown = (e) => {
    e.stopPropagation(); if (ime(e)) return; const k = e.key.toLowerCase(), cmd = e.metaKey || e.ctrlKey;
    if (k === 'enter' && cmd) { e.preventDefault(); send(); }
    /* Undo is for whichever you did last, a line or some words. */
    if (k === 'z' && cmd && (lastly === 'ink' || (e.target !== ta && e.target !== mail))) { e.preventDefault(); if (!e.shiftKey) back(); else if (undone.length) { draft.ink.push(undone.pop()); lastly = 'ink'; show(); } }
  };
  app.root.append(d); d.showModal(); show(); fit(); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
}
