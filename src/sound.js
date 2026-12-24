/* The welcome has three sounds, all made here: the pen on paper, one low note when the paper arrives, and a small tap when a box snaps straight. */
export const snd = {
  ctx: null,
  /* The slow part, done before anything moves. */
  warm() { if (!this.ctx) this.build(new AudioContext()); if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  /* Kept until the last of it has died away. */
  end() { const c = this.ctx; this.ctx = null; if (c) setTimeout(() => c.close().catch(() => {}), 1500); },
  build(ctx) {
    this.ctx = ctx; const n = ctx.sampleRate * 2, buf = this.noise = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let a = 1; for (let i = 0; i < n; i++) { a = (a * 16807) % 2147483647; d[i] = a / 1073741824 - 1; }
    this.out = ctx.createGain(); this.out.gain.value = .8; this.out.connect(ctx.destination);
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; this.band = ctx.createBiquadFilter(); this.band.type = 'bandpass'; this.band.frequency.value = 2600; this.band.Q.value = .7;
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200; this.nib = ctx.createGain(); this.nib.gain.value = 0; src.connect(this.band).connect(soft).connect(this.nib).connect(this.out); src.start();
  },
  get live() { return this.ctx?.state === 'running'; },
  /* how fast the line is moving, in units a millisecond */
  scratch(v) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.live ? Math.min(.075, v * .026) : 0; this.nib.gain.setTargetAtTime(g, t, g ? .012 : .03); this.band.frequency.setTargetAtTime(1900 + Math.min(1700, v * 420), t, .03); },
  note() { if (!this.live) return; const c = this.ctx, t = c.currentTime + .01, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(240, t + 2.4); f.connect(this.out);
    for (const [hz, g] of [[98, .17], [146.8, .09], [196, .06], [293.7, .025]]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sine'; o.frequency.value = hz; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .09); a.gain.exponentialRampToValueAtTime(.0001, t + 2.6); o.connect(a).connect(f); o.start(t); o.stop(t + 2.7); } },
  /* a box clicking straight: short, soft and wooden */
  tap() { if (!this.live) return; const c = this.ctx, t = c.currentTime + .005; for (const [hz, g, d] of [[420, .1, .07], [840, .035, .04]]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(hz * 1.25, t); o.frequency.exponentialRampToValueAtTime(hz, t + .02); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a).connect(this.out); o.start(t); o.stop(t + d + .02); } },
};
