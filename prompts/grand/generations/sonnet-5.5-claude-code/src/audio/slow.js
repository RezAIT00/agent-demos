// What slow motion sounds like. Both layers are functions of tau alone, evaluated exactly at
// tau(t), so they obey the one clock: as time speeds up they rise, as it slows they fall.
//
// 1. The hall's air: noise with structure at every scale from 40 Hz to 160 kHz in piano time.
//    We keep only what lands between about 30 and 450 Hz at the current rate: a warm rumble
//    that glides, and at real time is only the faint breath of the room.
// 2. The strike and the held chord keep their ultrasonic partials: sinusoids far above hearing
//    at real time which, slowed 1000x (or 300x), come down as a soft consonant bed. They are
//    tuned to the key of the music, and fade out as soon as time carries them above 450 Hz.
import { smooth01, valueNoise } from './dsp.js';
import { hashString } from '../core/rng.js';

const LAYERS = 13;
const BASE = 40; // Hz, in tau
const lattice = (k) => 2 * BASE * 2 ** k;

/** Weight of a rumble layer whose content lands around f Hz. */
function airWindow(f) {
  if (f <= 36 || f >= 520) return 0;
  const lo = smooth01(Math.log2(f / 36) / Math.log2(85 / 36));
  const hi = 1 - smooth01(Math.log2(f / 140) / Math.log2(520 / 140));
  const tilt = f > 90 ? (90 / f) ** 0.35 : 1;
  return lo * hi * tilt;
}

/**
 * tauA / tauB: two readings of the same clock (from the first strike and from the encore),
 * mixed by `mix` so the end of the film meets its start exactly.
 */
export function airRumble({ tauA, tauB, mix, rate, level }) {
  const n = tauA.length;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const seeds = [];
  for (let k = 0; k < LAYERS; k++) {
    seeds.push([0, 1, 2].map((c) => hashString(`air-${k}-${c}`) | 0));
  }
  // layer weights are glided from block to block (steps would ring at the block rate)
  const rows = new Float64Array(LAYERS);
  const from = new Float64Array(LAYERS);
  const to = new Float64Array(LAYERS);
  let first = 0;
  let last = -1;
  const sample = (tau, g, i) => {
    for (let k = first; k <= last; k++) {
      const w = rows[k] * g;
      if (w === 0) continue;
      const x = tau * lattice(k);
      const y = tau * lattice(k) * 0.5 + 7919.3;
      const s = seeds[k];
      const c = valueNoise(s[0], x) - valueNoise(s[0] ^ 0x55aa55, y);
      const a = valueNoise(s[1], x) - valueNoise(s[1] ^ 0x55aa55, y);
      const b = valueNoise(s[2], x) - valueNoise(s[2] ^ 0x55aa55, y);
      L[i] += w * (0.85 * c + 0.52 * a);
      R[i] += w * (0.85 * c + 0.52 * b);
    }
  };
  for (let i = 0; i < n; i++) {
    if ((i & 63) === 0) {
      first = LAYERS;
      last = -1;
      const next = rate[Math.min(n - 1, i + 64)];
      for (let k = 0; k < LAYERS; k++) {
        from[k] = airWindow(0.75 * BASE * 2 ** k * rate[i]);
        to[k] = airWindow(0.75 * BASE * 2 ** k * next);
        if (from[k] > 0 || to[k] > 0) {
          first = Math.min(first, k);
          last = Math.max(last, k);
        }
      }
    }
    const u = (i & 63) / 64;
    for (let k = first; k <= last; k++) rows[k] = from[k] + (to[k] - from[k]) * u;
    const g = level[i];
    if (g <= 0) continue;
    const m = mix[i];
    if (m < 1) sample(tauA[i], g * Math.sqrt(1 - m), i);
    if (m > 0) sample(tauB[i], g * Math.sqrt(m), i);
  }
  return { L, R };
}

/** Weight of a slowed partial landing at f Hz: only the low, warm region is let through. */
function bedWindow(f) {
  if (f <= 24 || f >= 450) return 0;
  const lo = smooth01(Math.log2(f / 24) / Math.log2(55 / 24));
  const hi = 1 - smooth01(Math.log2(f / 190) / Math.log2(450 / 190));
  return lo * hi;
}

/**
 * events: [{ onset, until, factor, attack, decay, partials: [[hz, amp, pan]], breath }]
 * `factor` is the slow-motion factor at which each partial sounds at its written pitch hz;
 * onset/attack/decay are in tau; `until` limits the film samples [i0, i1).
 */
export function partialBed({ tau, rate, events }) {
  const n = tau.length;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (const e of events) {
    const [i0, i1] = e.until;
    for (const [hz, amp, pan] of e.partials) {
      const F = hz * e.factor;
      const w = 2 * Math.PI * F;
      const gl = amp * (1 - 0.35 * pan);
      const gr = amp * (1 + 0.35 * pan);
      let win = 0;
      let nextWin = 0;
      for (let i = i0; i < Math.min(i1, n); i++) {
        if ((i & 63) === 0 || i === i0) {
          win = bedWindow(F * rate[i]);
          nextWin = bedWindow(F * rate[Math.min(n - 1, (i | 63) + 1)]);
        }
        if (win === 0 && nextWin === 0) {
          i |= 63;
          continue;
        }
        const dt = tau[i] - e.onset;
        if (dt <= 0) continue;
        const u = (i & 63) / 64;
        const env = smooth01(dt / e.attack) * Math.exp(-dt * e.decay);
        const breath = e.breath ? 1 + e.breath.depth * Math.cos(2 * Math.PI * e.breath.hz * dt) : 1;
        const s = Math.sin((w * dt) % (2 * Math.PI)) * env * breath * (win + (nextWin - win) * u);
        L[i] += gl * s;
        R[i] += gr * s;
      }
    }
  }
  return { L, R };
}
