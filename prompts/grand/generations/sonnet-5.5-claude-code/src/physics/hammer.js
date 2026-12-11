// Nonlinear felt hammer against a stiff modal string, simulated at 500 kHz.
//
// Force: F = K * (delta^p + tauH * d(delta^p)/dt), delta = felt compression, clamped at 0.
// This is the dissipative power law used by Chabassier, Chaigne and Joly (2013) eq. 13, with
// their K and p; the power law itself follows Hall (1992), and the history-dependent term
// plays the role of Stulov's (1995) hysteresis. K is applied per struck string.
// String: q_n'' + 2 alpha_n q_n' + w_n^2 q_n = F sin(n pi x/L) W_n / (mu L / 2), where W_n
// averages over the felt contact width.
import { NOTES, partialFrequency } from '../piano-data/scale.js';
import { pchip } from '../core/interp.js';

export const HYSTERESIS_TAU = 2.0e-5; // s
export const SOFT_FELT = 0.55; // stiffness of the less worn felt used with the soft pedal
const DT = 2e-6;
const SAVE_EVERY = 5; // 10 us
export const CONTACT_DT = DT * SAVE_EVERY;

// String loss (the slow aftersound): amplitude decay alpha(f) = a0(note) + 0.06 f_kHz
// + 0.12 f_kHz^2 + 2.2 max(0, f_kHz - 1.5) in 1/s (T60 = 6.9 / alpha); the last term keeps high
// partials from ringing as steady tones. The single bass strings have no unison partner to
// couple with, so they carry a little of the bridge loss here.
const a0 = pchip([[1, 0.2], [8, 0.2], [9, 0.1], [16, 0.1], [28, 0.12], [40, 0.14], [52, 0.2], [64, 0.4], [76, 1.2], [88, 3.8]]);
export const decayRate = (note, f) => a0(note) + 0.06 * (f / 1000) + 0.12 * (f / 1000) ** 2 + 3.0 * Math.max(0, f / 1000 - 1.5);

export const modeCount = (note) => Math.max(4, Math.min(128, Math.floor(11000 / NOTES[note - 1].f1)));

/** Frequencies (Hz) and decay rates of the modes of a note (nominal tuning). */
export function modeTable(note) {
  const sc = NOTES[note - 1];
  const M = modeCount(note);
  const f = new Float64Array(M);
  const alpha = new Float64Array(M);
  for (let n = 1; n <= M; n++) {
    f[n - 1] = partialFrequency(n, sc.f0, sc.B);
    alpha[n - 1] = decayRate(note, f[n - 1]);
  }
  return { M, f, alpha };
}

/** Width of string the felt touches, m. */
const contactWidth = (note) => 0.016 - 0.012 * ((note - 1) / 87);

const cache = new Map();

/**
 * Simulate one blow. vel in m/s, soft = una corda felt.
 * Returns displacement tables in metres sampled every CONTACT_DT from first touch.
 */
export function simulateContact(note, vel, soft = false) {
  const key = note + '|' + vel.toFixed(3) + '|' + (soft ? 1 : 0);
  let res = cache.get(key);
  if (res) return res;
  const sc = NOTES[note - 1];
  const { M, f, alpha } = modeTable(note);
  const L = sc.L;
  const modalMass = (sc.mu * L) / 2;
  const x = sc.strikeRatio * L;
  const w = contactWidth(note);
  const shape = new Float64Array(M);
  for (let n = 1; n <= M; n++) {
    const a = (n * Math.PI * w) / (2 * L);
    const win = a < 1e-6 ? 1 : Math.sin(a) / a;
    shape[n - 1] = Math.sin((n * Math.PI * x) / L) * (n * w < 2 * L ? win : 0);
  }
  const nStr = sc.strings;
  const K = sc.hammer.K * (soft ? SOFT_FELT : 1) * nStr; // all struck strings together
  const p = sc.hammer.p;
  // identical unison strings move together: one string carries 1/nStr of the hammer
  const mHam = sc.hammer.mass / nStr;
  const Ks = K / nStr;

  const q = new Float64Array(M);
  const v = new Float64Array(M);
  const w2 = new Float64Array(M);
  for (let i = 0; i < M; i++) w2[i] = (2 * Math.PI * f[i]) ** 2;
  let xh = 0;
  let vh = vel;
  let prevPow = 0;
  const qOut = [];
  const xOut = [];
  const fOut = [];
  let lastContact = 0;
  let peakF = 0;
  let peakT = 0;
  const maxSteps = Math.round(0.03 / DT);
  let step = 0;
  for (; step <= maxSteps; step++) {
    let u = 0;
    for (let i = 0; i < M; i++) u += q[i] * shape[i];
    const delta = xh - u;
    const pow = delta > 0 ? delta ** p : 0;
    let F = 0;
    if (delta > 0) F = Math.max(0, Ks * (pow + (HYSTERESIS_TAU * (pow - prevPow)) / DT));
    prevPow = pow;
    if (F > 0) {
      lastContact = step;
      if (F > peakF) {
        peakF = F;
        peakT = step * DT;
      }
    }
    if (step % SAVE_EVERY === 0) {
      const snap = new Float32Array(M);
      for (let i = 0; i < M; i++) snap[i] = q[i];
      qOut.push(snap);
      xOut.push(xh);
      fOut.push(F * nStr);
      // done once the hammer has fallen clear of the string
      if (vh < 0 && delta < -0.0015 && step * DT > 0.0005) break;
    }
    vh -= (F / mHam) * DT;
    xh += vh * DT;
    const g = F / modalMass;
    for (let i = 0; i < M; i++) {
      v[i] += DT * (g * shape[i] - 2 * alpha[i] * v[i] - w2[i] * q[i]);
      q[i] += DT * v[i];
    }
  }
  const samples = qOut.length;
  const table = new Float32Array(samples * M);
  for (let k = 0; k < samples; k++) table.set(qOut[k], k * M);
  res = {
    note,
    vel,
    soft,
    M,
    f,
    alpha,
    samples,
    dt: CONTACT_DT,
    table, // [sample * M + (n-1)] modal amplitude, m
    hammer: Float32Array.from(xOut), // hammer crown relative to the resting string, m
    force: Float32Array.from(fOut), // total felt force, N
    tEnd: (samples - 1) * CONTACT_DT,
    contactTime: lastContact * DT,
    peakForce: peakF * nStr,
    peakTime: peakT,
    qEnd: Float64Array.from(q), // state at tEnd (the last saved sample)
    vEnd: Float64Array.from(v),
    hammerEndVelocity: vh,
  };
  cache.set(key, res);
  return res;
}
