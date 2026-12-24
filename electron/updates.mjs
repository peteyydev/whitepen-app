/* New versions. One is fetched quietly, and goes in when you quit. Nothing asks you anything. */
const SOON = 15e3, OFTEN = 4 * 36e5;
export class Updates {
  /* `tell` hears about one that is ready. */
  constructor(tell) { this.tell = tell; this.up = null; this.ready = null; this.coming = null; }
  /* A Mac has its own part in this. It checks that a new one is really ours before it takes it, so nothing is ready until the Mac says so. On Windows `taker` is the same one that fetched it.
     Each one comes whole. Fetching only what changed needs the old one to be there still, and only the newest is. */
  use(up, taker) {
    this.up = up; up.logger = null; up.disableDifferentialDownload = true; up.autoDownload = true; up.autoInstallOnAppQuit = true; up.allowPrerelease = false; up.allowDowngrade = false;
    up.on('update-available', (i) => { this.coming = { version: String(i.version).slice(0, 20), notes: typeof i.releaseNotes === 'string' ? i.releaseNotes.slice(0, 4000) : '' }; });
    taker.on('update-downloaded', () => { if (!this.coming || this.ready) return; this.ready = this.coming; this.tell(this.ready); });
    /* No connection, usually. It looks again later. */
    up.on('error', (e) => { console.warn('Update:', e?.message); this.coming = null; });
  }
  start() { const go = () => { this.look().catch(() => {}); }; setTimeout(go, SOON).unref?.(); setInterval(go, OFTEN).unref?.(); }
  async look() {
    if (!this.up) throw new Error('No updates here'); if (this.ready) return { ready: true, version: this.ready.version }; if (this.coming) return { coming: true, version: this.coming.version };
    const r = await this.up.checkForUpdates(); r?.downloadPromise?.catch(() => {}); return r?.isUpdateAvailable ? { coming: true, version: r.updateInfo.version } : { newest: true };
  }
  /* It should be gone long before this comes back. */
  async restart() { if (!this.ready) throw new Error('Nothing is ready'); this.up.quitAndInstall(true, true); await new Promise((r) => setTimeout(r, 10e3)); throw new Error('It did not restart'); }
}
