// Shared helpers for the eight wedge layouts. Everything here is wedge-local:
// +x runs radially outward to the rim, +z is clockwise (to the right when facing the rim).
import { sat, smooth, lerp, noise2, fbm } from '../lib/math.js';
import { R_OUTER, R_TIP, TAN_HALF } from '../config.js';

export const halfWidth = (x) => Math.min(x * TAN_HALF, Math.sqrt(Math.max(0, R_OUTER * R_OUTER - x * x)));
export const inWedge = (x, z, margin = 0) =>
  x >= 0 && Math.abs(z) <= x * TAN_HALF - margin * 1.08 && x * x + z * z <= (R_OUTER - margin) ** 2 && x * x + z * z >= (R_TIP + margin) ** 2;

// blend material channel c over the current weights by amount a
export function paint(o, c, a) {
  if (a <= 0) return;
  if (a >= 1) { o.m.fill(0); o.m[c] = 1; return; }
  const m = o.m, k = 1 - a;
  m[0] *= k; m[1] *= k; m[2] *= k; m[3] *= k; m[4] *= k; m[5] *= k; m[6] *= k; m[7] *= k;
  m[c] += a;
}

export const flatten = (o, h, w) => { if (w > 0) o.h = lerp(o.h, h, sat(w)); };

// carve a river channel: line points are [x, z, waterLevel, width]
export function carveRiver(o, line, x, z, { depth = 2.5, bank = 7, bankMat = 4, bedMat = 6, shore = 1.0, ragged = 0 } = {}) {
  const n = line.near(x, z);
  if (n.d > 200) return null;
  // ragged > 0 lets the banks wander, so the water's edge is never a ruled line
  const half = n.w * 0.5 * (ragged ? 1 + ragged * (noise2(x * 0.047, z * 0.047) * 0.22 + noise2(x * 0.17 + 7, z * 0.17) * 0.1) : 1);
  const level = n.y;
  if (n.d < half) {
    const u = n.d / half;
    const bed = level - 0.35 - depth * (1 - u * u * u);
    o.h = Math.min(o.h, bed);
    paint(o, bedMat, 1);
    o.g = 0;
  } else if (n.d < half + bank) {
    const t = smooth(half, half + bank, n.d);
    const edge = level - 0.35;
    o.h = lerp(edge, Math.max(o.h, level + shore), t);
    paint(o, bankMat, 1 - smooth(half + bank * 0.45, half + bank, n.d));
    o.g *= smooth(half + 1.5, half + bank, n.d);
  } else if (n.d < half + bank * 3) {
    // never let the surroundings dip below the water surface (avoid floating rivers)
    if (o.h < level + shore) o.h = lerp(level + shore, o.h, smooth(half + bank, half + bank * 3, n.d));
  }
  return n;
}

export const wob = (x, z, f, a, seed = 0) => noise2(x * f + seed, z * f - seed) * a;
export const hills = (x, z, f, a, oct = 4) => fbm(x * f, z * f, oct) * a;
