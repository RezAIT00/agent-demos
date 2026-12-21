import { synthesize } from './synth.js';
import { SLIDERS } from './timing.js';
import { MIX } from './mix.js';
/** Downbeats of the seven four-bar phrases: each one falls just after the camera has gone through. */
export const ANCHORS = [0, 5.66, 11.64, 17.05, 22.76, 28.26, 33.96, 40];
/** One click for every tooth as long as they can be told apart; above that the rate bends over softly and never passes 40 a second. */
export function clicks(cap = 40) {
  return SLIDERS.map(z => { const t = [], u = [], v = [], T = z.teeth, n = T[T.length - 1] || 1; let ph = .999, mx = 1; const rate = []; for (let i = 0; i + 1 < T.length; i++) rate.push(Math.max(0, Math.abs(T[i + 1] - T[i]) / z.dt)); for (const r of rate) mx = Math.max(mx, r); for (let i = 0; i < rate.length; i++) { const r = rate[i], q = cap * (1 - Math.exp(-r / cap)), d = q * z.dt; if (d > 0 && Math.floor(ph + d) > Math.floor(ph)) { const f = (Math.floor(ph) + 1 - ph) / d; t.push(z.t0 + (i + f) * z.dt); u.push(Math.min(1, (T[i] + (T[i + 1] - T[i]) * f) / n)); v.push(Math.min(1, Math.pow(r / mx, .5))); } ph += d; } return { mat: z.mat, sec: z.sec, t, u, v }; }).filter(z => z.t.length > 2);
}
export const params = (o = {}) => ({ zips: clicks(), anchors: ANCHORS, mix: MIX, lufs: -14, ...o });
let memo = null;
/** The finished soundtrack: 40.000 s, 48 kHz, stereo, loops without a seam. Runs in a Worker so the page stays alive; in node it simply runs. */
export function renderAudio() {
  return memo || (memo = new Promise((ok, no) => {
    const P = params(), direct = () => setTimeout(() => { try { const r = synthesize(P); ok({ sampleRate: 48000, left: r.left, right: r.right, info: r.info }); } catch (e) { no(e); } }, 0);
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof window === 'undefined') return direct();
    try { const src = `const F=${synthesize.toString()};onmessage=e=>{const r=F(e.data);postMessage(r,[r.left.buffer,r.right.buffer]);}`; const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url); const done = () => { w.terminate(); URL.revokeObjectURL(url); }; w.onmessage = e => { done(); ok({ sampleRate: 48000, left: e.data.left, right: e.data.right, info: e.data.info }); }; w.onerror = e => { e.preventDefault?.(); done(); direct(); }; w.postMessage(P); } catch (e) { direct(); }
  }));
}
