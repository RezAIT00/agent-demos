// The story clock: world state, launch motion and engine throttle as pure functions of t.
import { smooth, clamp, track, noise } from './util.js';

export const DURATION = 40;
export const IGNITION = 30.0;
export const RELEASE = 30.75; // the ship starts to move
export const PASS_BY = 34.2;

export const assemblyAt = track([[0, 0], [9.5, 0], [13, 0.07], [15.6, 0.34], [18, 0.58], [20.4, 0.77], [22.4, 0.96], [23.1, 1]]);
export const powerAt = track([[0, 0], [23.15, 0], [23.4, 0.03], [24.55, 0.4], [25.75, 0.77], [26.3, 0.8], [28.4, 0.88], [30.0, 1]]);
export const clampsAt = track([[0, 0], [28.5, 0], [29.0, 0.27], [29.85, 0.8], [30.6, 1]]);

// Distance the ship has travelled along +X (heavy at first, then relentless).
export function shipOffset(t) {
  const tau = Math.max(0, t - RELEASE);
  const strain = 0.7 * smooth(IGNITION, RELEASE, t);
  return strain + (42 * tau * tau * tau) / (tau + 2);
}

// Per-engine throttle: spool glow, then a staggered ignition.
export function throttleAt(t, i) {
  const spool = smooth(26.1 + (i % 5) * 0.12, 29.4, t) * 0.055 * (1 + 0.35 * noise(t * 13 + i * 7, i));
  const t0 = IGNITION + ((i * 7) % 5) * 0.045;
  const fire = smooth(t0, t0 + 0.38, t);
  const surge = 1 + 0.28 * Math.exp(-Math.max(0, t - t0 - 0.38) * 2.2) * fire;
  const cruise = 1 + 0.12 * smooth(33.0, 35.5, t);
  return clamp(spool * (1 - fire) + fire * surge * cruise * (1 + 0.035 * noise(t * 17, i + 40)), 0, 1.4);
}

// First time at which assemblyAt reaches p.
export function timeOfAssembly(p) {
  let a = 9.5, b = 23.1;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (assemblyAt(m) < p) a = m; else b = m;
  }
  return (a + b) / 2;
}
