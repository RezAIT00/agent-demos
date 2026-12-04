// ---- timeline.js : the watch's own clock and the film's time-based events ----
import { DEG, clamp, sat, smooth, smoother, prog, easeInOut } from './math.js';

export const FPS = 30;
export const DURATION = 60;
export const T_FIRST = 40.0;          // first tick, frame 1200
export const T_SLOW0 = 46.0, T_SLOW1 = 52.0;
export const SLOW_RATE = 1 / 300;
export const TAU_AFTER_SLOW = 6 + 1 / 3;      // tau at t = 52 (beat 38)
export const SLOW_BEAT = 37;                  // the beat shown in slow motion
export const T_LAST_TICK = 59.5;

// rate ramp: r(u) = SLOW_RATE ^ smoother(u)
const LN = Math.log(SLOW_RATE);
const N = 4000;
const RAMP = new Float64Array(N + 1);   // integral of r over u in [0,u]
for (let i = 1; i <= N; i++) {
  const u = (i - 0.5) / N;
  RAMP[i] = RAMP[i - 1] + Math.exp(LN * smoother(u)) / N;
}
const J = RAMP[N];
const rampInt = (u) => {
  const x = sat(u) * N, i = Math.min(N - 1, Math.floor(x));
  return RAMP[i] + (RAMP[i + 1] - RAMP[i]) * (x - i);
};
// ramp-in ends 7.5 ms of watch time before the slow-motion beat
const TAU_HOLD0 = SLOW_BEAT / 6 - 0.0075;
export const RAMP_IN = (TAU_HOLD0 - 6) / J;
const rest = TAU_AFTER_SLOW - TAU_HOLD0;      // tau left for hold + ramp out
export const RAMP_OUT = (rest - SLOW_RATE * (6 - RAMP_IN)) / (J - SLOW_RATE);
export const HOLD0 = T_SLOW0 + RAMP_IN;
export const HOLD1 = T_SLOW1 - RAMP_OUT;
const TAU_HOLD1 = TAU_HOLD0 + SLOW_RATE * (HOLD1 - HOLD0);

export function tau(t) {
  if (t < T_FIRST) return 0;
  if (t < T_SLOW0) return t - T_FIRST;
  if (t < HOLD0) return 6 + RAMP_IN * rampInt((t - T_SLOW0) / RAMP_IN);
  if (t < HOLD1) return TAU_HOLD0 + (t - HOLD0) * SLOW_RATE;
  if (t < T_SLOW1) {
    // mirrored ramp back to real time
    const u = (T_SLOW1 - t) / RAMP_OUT;
    return TAU_AFTER_SLOW - RAMP_OUT * rampInt(u);
  }
  return TAU_AFTER_SLOW + (t - T_SLOW1);
}
export function tauRate(t) {
  const h = 1e-4;
  return (tau(t + h) - tau(t - h)) / (2 * h);
}
// film time at which the watch clock reads v (v > 0)
export function filmTimeOf(v) {
  let lo = T_FIRST, hi = DURATION + 5;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (tau(m) < v) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// ---- the nudge (38.0 - 40.0) -------------------------------------------------
export const NUDGE_T0 = 39.40;
export const NUDGE_RELEASE = T_FIRST - 1 / 12;
export function nudgeTheta(t) {
  if (t <= NUDGE_T0) return 0;
  if (t < NUDGE_RELEASE) return -90 * DEG * smoother(prog(t, NUDGE_T0, NUDGE_RELEASE));
  // free swing: crosses zero, going positive, exactly at T_FIRST
  return 90 * DEG * Math.sin(2 * Math.PI * 3 * (t - T_FIRST));
}

// ---- winding (hand strokes on the crown) ------------------------------------
export const TOOTH_RAT = 8 * DEG;            // one ratchet tooth (45 teeth)
export const WIND_STROKES = [
  { t0: 16.05, t1: 16.72, teeth: 6 },
  { t0: 16.93, t1: 17.86, teeth: 10 },
];
export const WIND_OFFSET = 0.55 * TOOTH_RAT; // click nose starts mid-flank
export function windingAngle(t) {
  let a = 0;
  for (const s of WIND_STROKES) a += s.teeth * TOOTH_RAT * easeInOutSine(prog(t, s.t0, s.t1));
  return a;
}
function easeInOutSine(u) { return 0.5 - 0.5 * Math.cos(Math.PI * u); }
// every instant at which the click drops off a tooth
export function clickDropTimes() {
  const out = [];
  const total = WIND_STROKES.reduce((s, x) => s + x.teeth, 0);
  for (let j = 1; j <= total; j++) {
    const target = (j - 1) * TOOTH_RAT + (TOOTH_RAT - WIND_OFFSET);
    let lo = WIND_STROKES[0].t0, hi = WIND_STROKES[WIND_STROKES.length - 1].t1;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (windingAngle(m) < target) lo = m; else hi = m; }
    out.push(hi);
  }
  return out;
}
// click nose lift (0..1) from the ratchet angle: rides up each tooth, drops
export function clickPhase(angle) {
  const u = (angle + WIND_OFFSET) / TOOTH_RAT;
  return u - Math.floor(u);
}
