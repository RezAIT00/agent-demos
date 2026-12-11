// The one clock. tau(t) = piano real time (s) at film time t (s). Picture and sound both use
// it, like varispeed tape. rate(t) = dtau/dt: 1 is real time, 0.001 is 1000x slow motion.
//
// ln(rate) is built from quintic smoothstep ramps, so rate and its first two derivatives are
// continuous everywhere, and the loop closes: rate(50) = rate(0) with zero slope.
import { smootherstep } from '../core/interp.js';
import { FPS, DURATION } from '../core/constants.js';

export const SLOW_OPEN = 1000; // slow-motion factor at frame 0 and frame 2999
export const SLOW_HELD = 300; // dip on the fortissimo fermata
export const RAMP_UP = [0, 4]; // 1000x -> 1x
export const DIP = { down: [28.7, 30.15], hold: [30.15, 34.65], up: [34.65, 36.0] };
export const RAMP_DOWN = [46, 50]; // 1x -> 1000x, mirror of the opening
export const NEXT_PHRASE_T = 36.0;

// Real time at frame 0: mid-contact of the first hammer (the moment the opening E5 is bowed
// highest; spine-check.mjs verifies it against the contact simulation).
export const TAU_AT_ZERO = 0.00055;

const LN_OPEN = -Math.log(SLOW_OPEN);
const LN_HELD = -Math.log(SLOW_HELD);
const ramp = (t, [a, b]) => smootherstep((t - a) / (b - a));

export function lnRate(t) {
  if (t <= RAMP_UP[0]) return LN_OPEN;
  if (t < RAMP_UP[1]) return LN_OPEN * (1 - ramp(t, RAMP_UP));
  if (t >= RAMP_DOWN[1]) return LN_OPEN;
  if (t > RAMP_DOWN[0]) return LN_OPEN * ramp(t, RAMP_DOWN);
  if (t <= DIP.down[0] || t >= DIP.up[1]) return 0;
  if (t < DIP.hold[0]) return LN_HELD * ramp(t, DIP.down);
  if (t <= DIP.up[0]) return LN_HELD;
  return LN_HELD * (1 - ramp(t, DIP.up));
}
export const rate = (t) => Math.exp(lnRate(t));
export const slowFactor = (t) => 1 / rate(t);

// integral table
const PER_SECOND = 1200;
const N = DURATION * PER_SECOND;
const H = 1 / PER_SECOND;
const TAB = new Float64Array(N + 1);
const RATES = new Float64Array(N + 1);
TAB[0] = TAU_AT_ZERO;
RATES[0] = rate(0);
for (let i = 1; i <= N; i++) {
  const a = (i - 1) * H;
  RATES[i] = rate(i * H);
  TAB[i] = TAB[i - 1] + (H / 6) * (RATES[i - 1] + 4 * rate(a + H / 2) + RATES[i]);
}

export function tau(t) {
  if (t <= 0) return TAU_AT_ZERO + t * RATES[0];
  if (t >= DURATION) return TAB[N] + (t - DURATION) * RATES[N];
  let i = Math.floor(t * PER_SECOND);
  if (i >= N) i = N - 1;
  const u = t * PER_SECOND - i;
  const u2 = u * u;
  const u3 = u2 * u;
  // cubic Hermite with exact end slopes
  return (
    TAB[i] * (2 * u3 - 3 * u2 + 1) +
    H * RATES[i] * (u3 - 2 * u2 + u) +
    TAB[i + 1] * (-2 * u3 + 3 * u2) +
    H * RATES[i + 1] * (u3 - u2)
  );
}

export function filmTime(tauValue) {
  if (tauValue <= TAB[0]) return (tauValue - TAB[0]) / RATES[0];
  if (tauValue >= TAB[N]) return DURATION + (tauValue - TAB[N]) / RATES[N];
  let lo = 0;
  let hi = N;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (TAB[m] <= tauValue) lo = m;
    else hi = m;
  }
  let t = (lo + (tauValue - TAB[lo]) / (TAB[hi] - TAB[lo])) * H;
  for (let k = 0; k < 4; k++) t -= (tau(t) - tauValue) / rate(t);
  return t;
}

export const frameOfTau = (tauValue) => Math.round(filmTime(tauValue) * FPS);

export const time = {
  tau,
  rate,
  lnRate,
  slowFactor,
  filmTime,
  frameOfTau,
  TAU_AT_ZERO,
  SLOW_OPEN,
  SLOW_HELD,
  RAMP_UP,
  RAMP_DOWN,
  DIP,
  NEXT_PHRASE_T,
};
