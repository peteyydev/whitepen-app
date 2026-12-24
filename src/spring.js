import { tune, reduced } from './store.js';

/* Critically damped by default: slow lift, fast middle, long settle, no overshoot.
   Retargeting keeps velocity, so a turn can be caught and reversed. */
const live = new Set();
let last = 0, raf = 0;
function tick(now) {
  const dt = Math.min(0.04, (now - last) / 1000) * tune.speed;
  last = now;
  for (const s of [...live]) s.step(dt);
  raf = live.size ? requestAnimationFrame(tick) : 0;
}
export class Spring {
  /** @param {number} v @param {{ response?: () => number, damping?: number, onUpdate?: (v: number, vel?: number) => void, onRest?: () => void, eps?: number }} how */
  constructor(v, { response = () => 440, damping = 1, onUpdate, onRest, eps = 0.0008 }) {
    this.v = v; this.target = v; this.vel = 0; this.response = response; this.damping = damping; this.onUpdate = onUpdate; this.onRest = onRest; this.eps = eps;
  }
  to(t, vel) {
    this.target = t;
    if (vel !== undefined) this.vel = vel;
    if (reduced()) return this.set(t, true);
    live.add(this);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  set(v, rest) { this.v = v; if (rest) this.target = v; this.vel = 0; live.delete(this); this.onUpdate?.(v); if (rest) this.onRest?.(); }
  step(dt) {
    const w = (2 * Math.PI) / (this.response() / 1000);
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vel += (w * w * (this.target - this.v) - 2 * this.damping * w * this.vel) * h;
      this.v += this.vel * h;
    }
    if (Math.abs(this.v - this.target) < this.eps && Math.abs(this.vel) < this.eps * 20) return this.set(this.target, true);
    this.onUpdate?.(this.v, this.vel);
  }
  stop() { live.delete(this); }
}
