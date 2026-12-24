/* The words in a scan or a photo, read on this Mac by the reader macOS has. There is none on Windows, so there it is never `ok`. It is a small program of its own that is started when there is something to read, and goes when there is not. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

/* The first page of all can take a while, because the Mac gets its reader ready. */
const LONG = 4 * 6e4, IDLE = 45e3;
/* Trying again would not change these. */
const SURE = new Set(['Closing', 'Not a picture', 'Not reading properly']);
/* What it gets wrong about numbers: a letter where only a digit can be, and £ or $ read as the letter it looks like. Nothing changes length. */
export const mend = (t) => t.replace(/[£$€ES]?\d[\dOoIl]*(?:[.,][\dOoIl]+)*(?![\p{L}\d])/gu, (s, i, all) => {
  if (/[\p{L}\d]/u.test(all[i - 1] || '')) return s; const sum = /^\D|[.,]/.test(s);
  /* “10l” is ten litres, and “20o” is a warm day. */
  const n = s.replace(/[Il](?=[\dOo.,])/g, '1').replace(/[Oo](?=[\dOo.,])/g, '0').replace(/[Oo]$/, (o) => (sum ? '0' : o)); return /^[ES]\d{1,3}(?:[.,]\d{3})+(?:[.,]\d\d)?$/.test(n) ? (n[0] === 'E' ? '£' : '$') + n.slice(1) : n;
});
export class Reader {
  constructor(file) { this.file = file; this.ok = existsSync(file); this.kid = null; this.line = Promise.resolve(); 
    /** @type {any} */
    this.t = 0;
  }
  /* One at a time. */
  read(b) { return this.next(b, (r) => (r.said ? { v: 1, w: r.w, h: r.h, said: r.said.map(([x, y, w, h, t]) => [x, y, w, h, mend(t)]) } : null)); }
  next(b, f) { const p = this.line.then(() => this.twice(b, f)); this.line = p.catch(() => {}); return p; }
  /* Something in macOS can fail under it, and then it fails at every page. A new one is all right, so it gets one more go with that. */
  async twice(b, f) { const r = await this.one(b, f); if (!r.error || SURE.has(r.error)) return r; this.end(); return this.one(b, f); }
  one(b, f) {
    clearTimeout(this.t); if (this.over) return Promise.resolve({ error: 'Closing' }); if (!this.ok) return Promise.reject(new Error('Nothing to read with'));
    return new Promise((ok, no) => {
      const kid = this.kid ||= this.begin(); let said = '';
      const over = (e, r) => { clearTimeout(late); kid.stdout.off('data', hear); kid.off('exit', gone); kid.off('error', gone); if (e) { this.end(kid); no(e); } else { this.t = setTimeout(() => this.end(kid), IDLE); this.t.unref?.(); ok(r); } };
      const hear = (d) => { said += d; if (!said.endsWith('\n')) return; let r; try { r = JSON.parse(said); } catch (e) { return over(e); } over(null, f(r) || { error: r.error || 'Not read' }); };
      const gone = () => (this.over ? over(null, { error: 'Closing' }) : over(new Error('It stopped'))), late = setTimeout(() => over(new Error('It took too long')), LONG);
      kid.stdout.on('data', hear); kid.once('exit', gone); kid.once('error', gone); const n = Buffer.alloc(4); n.writeUInt32BE(b.length); kid.stdin.write(n); kid.stdin.write(b);
    });
  }
  begin() {
    const kid = spawn(this.file, [], { stdio: ['pipe', 'pipe', 'ignore'] }); kid.stdout.setEncoding('utf8'); kid.stdin.on('error', () => {}); kid.on('error', () => {}); return kid;
  }
  /* You quit while it was reading. That is no fault, and it is read next time. */
  quit() { this.over = true; this.ok = false; this.end(); }
  end(kid = this.kid) { clearTimeout(this.t); if (this.kid === kid) this.kid = null; kid?.kill(); }
}
