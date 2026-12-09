// Every moving part of the chain as a pure function of time.
import { BALANCE_HZ, BALANCE_AMPLITUDE_DEG, LIFT_ANGLE_DEG, ESCAPE_TEETH, PERIOD } from './train.js';

export const DEG = Math.PI / 180;
export const AMP = BALANCE_AMPLITUDE_DEG * DEG;
// chosen so that frame 2399 and frame 0 hold the balance at exactly the same angle
export const BAL_PHASE = 12 * DEG;
export const FORK_SWING = 5 * DEG;
export const HALF_PITCH = Math.PI / ESCAPE_TEETH; // 9 degrees per vibration

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Swiss lever escapement. tau: watch seconds, amp: balance amplitude (radians).
export function escapement(tau, amp = AMP) {
  const psi = 2 * Math.PI * BALANCE_HZ * tau + BAL_PHASE;
  const balance = amp * Math.cos(psi);
  const half = (LIFT_ANGLE_DEG / 2) * DEG;
  const fork = -FORK_SWING * Math.max(-1, Math.min(1, balance / half));
  // vibration k passes through the centre at psi = pi/2 + k pi
  const x = (psi - Math.PI / 2) / Math.PI;
  const k = Math.round(x);
  const delta = psi - (Math.PI / 2 + k * Math.PI);
  const dw = amp > half ? Math.asin(half / amp) : Math.PI / 2;
  let steps;
  if (Math.abs(delta) < dw) {
    const u = (delta / dw + 1) / 2;          // progress of the lever from one banking to the other
    const recoil = -0.06 * Math.sin(Math.PI * Math.min(1, u / 0.2));
    steps = k + (u < 0.2 ? recoil : sm(0.2, 0.86, u));
  } else steps = delta > 0 ? k + 1 : k;
  return { balance, fork, steps, escape: steps * HALF_PITCH };
}

// Average escape wheel angle, for wheels shown faster than their steps can be seen
export function escapeSmooth(tau) {
  return ((2 * Math.PI * BALANCE_HZ * tau + BAL_PHASE - Math.PI / 2) / Math.PI) * HALF_PITCH;
}

// Orbit angle (radians, counterclockwise seen from above) after tau world seconds
export const orbit = (name, tau) => -2 * Math.PI * (tau / PERIOD[name]);

// Double three-legged gravity escapement: 60 degrees every 2 s beat
export function towerEscapement(tau) {
  const beat = (tau - 0.0) / 2;               // releases at even seconds
  const k = Math.floor(beat), f = (beat - k) * 2; // seconds into the beat
  const jump = f < 0.34 ? sm(0, 0.34, f) + 0.045 * Math.sin(f * 55) * Math.max(0, 1 - f / 0.34) : 1;
  const steps = k + Math.min(1.02, jump);
  const pend = Math.cos((2 * Math.PI * tau) / 4); // 4 s period; the arm is unlocked at each extreme (even seconds)
  return { steps, angle: steps * (Math.PI / 3), pend, k, f };
}
