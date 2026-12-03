// Procedural voices: footfalls, claws, leaves, wings, forest animals, water and hand-played instruments.
// Every function returns a fresh mono Float32Array that starts sounding at sample 0.
import { SR, TAU, clamp, lerp, rng, Biquad } from './dsp.mjs';

const buf = sec => new Float32Array(Math.max(8, Math.round(sec * SR)));
const attack = (t, a) => (t < a ? t / a : 1);
const tail = (x, ms = 2) => { const n = Math.min(x.length, Math.round(ms * SR / 1000)); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };
export const peakOf = x => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };
const norm = x => { const p = peakOf(x) || 1; for (let i = 0; i < x.length; i++) x[i] /= p; return x; };

// ---------------- tiny contacts
export function noiseTick(R, f, q, tau, a = 0.00025) {
  const x = buf(tau * 5 + 0.001), bp = new Biquad('bp', f, q);
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = bp.p(R.bi()) * attack(t, a) * Math.exp(-t / tau); }
  return tail(norm(x), 0.5);
}
export function toneTick(R, f, tau, noise = 0.45) {
  const x = buf(tau * 5 + 0.001), bp = new Biquad('bp', f * R.range(0.8, 1.3), 2.2), ph = R() * TAU;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    x[i] = (Math.sin(ph + TAU * f * t) * (1 - noise) + bp.p(R.bi()) * noise * 2.4) * attack(t, 0.0002) * Math.exp(-t / tau);
  }
  return tail(norm(x), 0.5);
}
const bank = (n, name, make) => { const R = rng('bank-' + name); return Array.from({ length: n }, () => make(R)); };
export const RUSTLE = bank(360, 'rustle', R => noiseTick(R, R.log(1800, 9200), R.range(1.2, 5), R.log(0.0005, 0.0016)));
export const SOFT = bank(240, 'soft', R => noiseTick(R, R.log(900, 4600), R.range(1.0, 3.5), R.log(0.0007, 0.0022), 0.0006));
export const PATTER = bank(220, 'patter', R => toneTick(R, R.log(1900, 6800), R.log(0.0006, 0.0019), R.range(0.45, 0.8)));
export const SPIDER = bank(64, 'spider', R => {
  const x = buf(0.018), lp = new Biquad('bp', R.log(700, 2300), 1.4), f = R.range(170, 260);
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = (lp.p(R.bi()) * 2.2 * Math.exp(-t / 0.0026) + 0.45 * Math.sin(TAU * f * t) * Math.exp(-t / 0.004)) * attack(t, 0.0003); }
  return tail(norm(x));
});
// two claws catching: a bright double click with a small knock under it
export const CLAW = bank(64, 'claw', R => {
  const x = buf(0.03), f1 = R.log(3200, 6200), f2 = R.log(2200, 4200), gap = Math.round(R.range(0.0045, 0.009) * SR), k = R.range(520, 820);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, t2 = (i - gap) / SR;
    x[i] = Math.sin(TAU * f1 * t) * Math.exp(-t / 0.0011) * attack(t, 0.00012)
      + (t2 > 0 ? 0.8 * Math.sin(TAU * f2 * t2) * Math.exp(-t2 / 0.0016) : 0)
      + 0.3 * Math.sin(TAU * k * t) * Math.exp(-t / 0.0035)
      + R.bi() * 0.35 * Math.exp(-t / 0.0006);
  }
  return tail(norm(x));
});
export const UNHOOK = bank(32, 'unhook', R => {
  const x = buf(0.045), bp = new Biquad('bp', 3000, 3);
  const f = R.log(2400, 4200);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; if (i % 24 === 0) bp.set('bp', f * (1 - 0.5 * t / 0.045), 3.5);
    x[i] = Math.sin(TAU * f * 0.8 * t) * Math.exp(-t / 0.0012) * attack(t, 0.0002) + bp.p(R.bi()) * 1.6 * Math.exp(-t / 0.012) * attack(t, 0.002);
  }
  return tail(norm(x));
});
// dry leaf: a handful of brittle micro-snaps
export function crackle(R, sec = 0.05, count = 8, lo = 1500, hi = 7000) {
  const x = buf(sec + 0.006);
  for (let k = 0; k < count; k++) {
    const at = k === 0 ? 0 : Math.floor(Math.pow(R(), 1.4) * sec * SR), g = noiseTick(R, R.log(lo, hi), R.range(1, 4), R.log(0.0004, 0.0018)), a = k === 0 ? 1 : R.range(0.15, 0.85);
    for (let i = 0; i < g.length && at + i < x.length; i++) x[at + i] += g[i] * a;
  }
  return norm(x);
}
export const CRACKLE = bank(60, 'crackle', R => crackle(R, R.range(0.025, 0.07), 4 + Math.floor(R() * 9)));
// a cricket's kick off a leaf, and its landing
export function kickOff(R) {
  const x = buf(0.11), snap = new Biquad('bp', 1500, 1.1), hi = new Biquad('bp', 3600, 3);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    x[i] = hi.p(R.bi()) * 3 * Math.exp(-t / 0.0022) * attack(t, 0.0002) + snap.p(R.bi()) * 1.7 * Math.exp(-t / 0.021) * attack(t, 0.0008) + 0.35 * Math.sin(TAU * (210 - 700 * t) * t) * Math.exp(-t / 0.016);
  }
  return tail(norm(x), 4);
}
export function leafThud(R, pitch = 1) {
  const x = buf(0.16), lp = new Biquad('lp', 1100, 0.8), c = crackle(R, 0.07, 9, 1200, 6000);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; ph += TAU * pitch * (95 + 110 * Math.exp(-t / 0.014)) / SR;
    x[i] = Math.sin(ph) * Math.exp(-t / 0.034) * attack(t, 0.0006) + lp.p(R.bi()) * 1.1 * Math.exp(-t / 0.017) * attack(t, 0.0004) + (i < c.length ? c[i] * 0.45 : 0);
  }
  return tail(norm(x), 6);
}
export function wingFlutter(R, sec, rate) {
  const x = buf(sec), bp = new Biquad('bp', R.range(3200, 4600), 1.3), bp2 = new Biquad('bp', 1700, 2), ph = R() * TAU;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, q = t / sec, am = Math.pow(0.5 + 0.5 * Math.sin(ph + TAU * rate * t), 4), w = R.bi();
    x[i] = (bp.p(w) * 2 + bp2.p(w) * 0.7) * am * Math.pow(Math.sin(Math.PI * clamp(q)), 0.6) * attack(t, 0.006);
  }
  return norm(x);
}
// filtered air moving: centre sweeps f0 -> f1 -> f2, loudest at `peak` (0..1) of its length
export function whoosh(R, sec, f0, f1, f2, peak = 0.5, q = 1.2) {
  const x = buf(sec), bp = new Biquad('bp', f0, q);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, k = t / sec;
    if (i % 32 === 0) bp.set('bp', k < peak ? f0 * Math.pow(f1 / f0, k / peak) : f1 * Math.pow(f2 / f1, (k - peak) / (1 - peak)), q);
    const e = k < peak ? Math.pow(Math.sin(Math.PI / 2 * k / peak), 2) : Math.pow(Math.cos(Math.PI / 2 * (k - peak) / (1 - peak)), 2);
    x[i] = bp.p(R.bi()) * e;
  }
  return norm(x);
}
export function creak(R, f, pulses, spacing) {
  const x = buf(pulses * spacing * 1.4 + 0.03);
  let at = 0;
  for (let k = 0; k < pulses; k++) {
    const ff = f * (1 + 0.5 * k / pulses) * R.range(0.92, 1.08), a = R.range(0.5, 1) * Math.sin(Math.PI * (k + 0.5) / pulses);
    for (let i = 0; i < SR * 0.012 && at + i < x.length; i++) { const t = i / SR; x[at + i] += a * Math.sin(TAU * ff * t) * Math.exp(-t / 0.0028) * attack(t, 0.0003); }
    at += Math.round(spacing * R.range(0.7, 1.35) * SR);
  }
  return norm(x);
}
// a major's jaws meeting: two hard clicks and the ring of the head capsule
export function jawClack(R) {
  const x = buf(0.075), gap = Math.round(0.0032 * SR), f1 = R.range(1750, 2100), f2 = R.range(4100, 4700);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, t2 = (i - gap) / SR;
    x[i] = (Math.sin(TAU * f2 * t) * Math.exp(-t / 0.0017) + R.bi() * Math.exp(-t / 0.0007)) * attack(t, 0.00008)
      + (t2 > 0 ? Math.sin(TAU * f1 * t2) * Math.exp(-t2 / 0.007) * 0.9 + R.bi() * 0.6 * Math.exp(-t2 / 0.0006) : 0)
      + 0.28 * Math.sin(TAU * 640 * t) * Math.exp(-t / 0.012);
  }
  return tail(norm(x), 4);
}
export function breath(R, sec = 0.7) {
  const x = buf(sec), lp = new Biquad('lp', 420, 0.8), bp = new Biquad('bp', 210, 2.5);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, e = attack(t, 0.022) * Math.exp(-t / 0.2), w = R.bi();
    x[i] = (Math.sin(TAU * 58 * t) * 0.8 + Math.sin(TAU * 116.3 * t) * 0.35 + lp.p(w) * 0.5 + bp.p(w) * 0.8) * e;
  }
  return tail(norm(x), 20);
}
export function pip(R) {
  const x = buf(0.022), f = R.log(1100, 2500);
  let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; ph += TAU * f * (1 + 0.5 * t / 0.012) / SR; x[i] = Math.sin(ph) * attack(t, 0.0008) * Math.exp(-t / 0.004); }
  return tail(x);
}

// ---------------- forest voices
export function drip(R, f, rise = 0.9, tau = 0.024) {
  const x = buf(tau * 6 + 0.004);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; ph += TAU * f * (1 + rise * (1 - Math.exp(-t / 0.018))) / SR;
    x[i] = Math.sin(ph) * attack(t, 0.0012) * Math.exp(-t / tau) + (t < 0.0012 ? R.bi() * 0.5 * (1 - t / 0.0012) : 0);
  }
  return tail(norm(x));
}
// one whistled or hooted note with a pitch contour [f0, f1, f2]
export function whistle(R, sec, [f0, f1, f2], harm = 0.12, breathy = 0.02, vib = 0) {
  const x = buf(sec);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const k = i / x.length, f = (k < 0.5 ? lerp(f0, f1, k * 2) : lerp(f1, f2, (k - 0.5) * 2)) * (1 + vib * Math.sin(TAU * 28 * i / SR));
    ph += TAU * f / SR;
    const e = Math.pow(Math.sin(Math.PI * clamp(k)), 0.8) * attack(i / SR, 0.006);
    x[i] = (Math.sin(ph) + harm * Math.sin(2 * ph) + harm * 0.4 * Math.sin(3 * ph) + breathy * R.bi()) * e;
  }
  return norm(x);
}
export function chirp(R, f, pulses, len = 0.013, gap = 0.012) {
  const x = buf(pulses * (len + gap) + 0.005);
  for (let k = 0; k < pulses; k++) {
    const at = Math.round(k * (len + gap) * SR), n = Math.round(len * SR), ff = f * R.range(0.995, 1.005);
    for (let i = 0; i < n; i++) { const e = Math.pow(Math.sin(Math.PI * i / n), 2); x[at + i] += (Math.sin(TAU * ff * i / SR) + 0.12 * Math.sin(TAU * 2 * ff * i / SR)) * e * (0.7 + 0.3 * (k / pulses)); }
  }
  return norm(x);
}
export function rasp(R, f, syllables, len = 0.032, gap = 0.05) {
  const x = buf(syllables * (len + gap)), bp = new Biquad('bp', f, 4);
  for (let k = 0; k < syllables; k++) {
    const at = Math.round(k * (len + gap) * SR), n = Math.round(len * SR);
    for (let i = 0; i < n; i++) x[at + i] = bp.p(R.bi()) * Math.sin(Math.PI * i / n) * (0.55 + 0.45 * Math.sin(TAU * 240 * i / SR));
  }
  return norm(x);
}
export function tinkFrog(R, f) {
  const x = buf(0.2);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; ph += TAU * f * (0.965 + 0.035 * (1 - Math.exp(-t / 0.008))) / SR;
    x[i] = (Math.sin(ph) * Math.exp(-t / 0.038) + 0.18 * Math.sin(2.02 * ph) * Math.exp(-t / 0.015)) * attack(t, 0.0012);
  }
  return tail(norm(x), 8);
}
export function whoopFrog(R, pitch) {
  const sec = R.range(0.2, 0.26), x = buf(sec);
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, k = t / sec; ph += TAU * pitch * (230 + 360 * Math.pow(k, 1.5)) / SR;
    const e = Math.pow(Math.sin(Math.PI * clamp(k)), 0.7) * (1 + 0.35 * Math.sin(TAU * 41 * t));
    x[i] = (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.24 * Math.sin(3 * ph) + 0.1 * Math.sin(5 * ph)) * e;
  }
  return norm(x);
}
export function croakFrog(R, f, sec = 0.26) {
  const x = buf(sec + 0.02), rate = R.range(64, 82);
  for (let k = 0; k / rate < sec; k++) {
    const at = Math.round(k / rate * SR), a = Math.sin(Math.PI * clamp((k / rate) / sec * 0.9 + 0.05));
    for (let i = 0; i < SR * 0.011 && at + i < x.length; i++) { const t = i / SR; x[at + i] += a * (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 2.13 * t)) * Math.exp(-t / 0.0033) * attack(t, 0.0004); }
  }
  return norm(x);
}

// ---------------- instruments (modal synthesis, played like hand percussion)
function modes(sec, list, noiseAmt, noiseHz, noiseTau, R, bend = 0, bendTau = 0.02) {
  const x = buf(sec), bp = new Biquad('bp', noiseHz, 1.1), ph = list.map(() => 0);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, b = 1 + bend * Math.exp(-t / bendTau);
    let v = 0;
    for (let m = 0; m < list.length; m++) { const [f, a, tau] = list[m]; ph[m] += TAU * f * b / SR; v += Math.sin(ph[m]) * a * Math.exp(-t / tau); }
    x[i] = v * attack(t, 0.0012) + bp.p(R.bi()) * noiseAmt * Math.exp(-t / noiseTau) * attack(t, 0.0003);
  }
  return tail(norm(x), 25);
}
export const frameDrum = (R, f = 78, long = 1) => modes(0.7 * long, [[f, 1, 0.17 * long], [f * 1.59, 0.32, 0.075 * long], [f * 2.29, 0.14, 0.05]], 0.9, 1300, 0.011, R, 0.75, 0.016);
export const logDrum = (R, f) => modes(0.55, [[f, 1, 0.17], [f * 2.01, 0.28, 0.08], [f * 2.76, 0.24, 0.055], [f * 5.4, 0.09, 0.02]], 1.1, 2100, 0.004, R, 0.06, 0.012);
export const marimba = (R, f) => modes(0.9, [[f, 1, 0.24], [f * 3.93, 0.2, 0.05], [f * 9.2, 0.07, 0.016]], 0.25, 2600, 0.003, R);
export const kalimba = (R, f, ring = 1) => modes(1.8 * ring, [[f, 1, 0.5 * ring], [f * 2.0, 0.1, 0.16 * ring], [f * 5.43, 0.22, 0.045], [f * 8.9, 0.1, 0.02], [f * 1.003, 0.35, 0.35 * ring]], 0.18, 3800, 0.004, R);
export const udu = (R, f) => modes(0.5, [[f, 1, 0.13], [f * 2.7, 0.12, 0.04]], 0.35, 700, 0.02, R, -0.32, 0.07);
export function shaker(R, len = 0.07) {
  const x = buf(len), hp = new Biquad('hp', 4800, 0.7), bp = new Biquad('bp', 7400, 1.4);
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = bp.p(hp.p(R.bi())) * attack(t, 0.007) * Math.exp(-t / 0.02); }
  return tail(norm(x), 5);
}
// bowed-bamboo drone: soft partials with breath around the second harmonic
export function droneVoice(R, f, sec, env) {
  const x = buf(sec), lp = new Biquad('lp', 640, 0.7), bp = new Biquad('bp', f * 2.01, 18), ph = [0, 0, 0, 0, 0, 0], off = R() * TAU;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    let v = 0;
    for (let h = 1; h <= 6; h++) { ph[h - 1] += TAU * f * h * (1 + 0.0025 * Math.sin(TAU * 0.23 * t + off + h)) / SR; v += Math.sin(ph[h - 1]) / Math.pow(h, 1.7); }
    x[i] = (lp.p(v) + bp.p(R.bi()) * 0.5) * env(t) * (0.86 + 0.14 * Math.sin(TAU * 0.37 * t + off));
  }
  return x;
}
