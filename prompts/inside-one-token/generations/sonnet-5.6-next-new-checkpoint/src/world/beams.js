// Geometry and photometry of attention beams, shared by the renderer (instances) and the
// light bake, so the light in the halls comes from exactly the beams you see.
import { L, H } from '../model/engine.js';
import { SHAFT_R, beamY } from './constants.js';

export function hash3(a, b, c) {
  let x = (Math.imul(a + 17, 73856093) ^ Math.imul(b + 31, 19349663) ^ Math.imul(c + 47, 83492791)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export const SOLID = 0.01;                                   // above 1%: a solid beam
export const beamWidth = (w) => (w >= SOLID ? 0.055 + 0.78 * Math.pow(w, 0.8) : 0.014);
export const beamGlow = (w) => (w >= SOLID ? 0.20 + 1.5 * Math.sqrt(w) + 1.3 * w : 0.035 + 5 * w);

// Eight head tints, all warm gold, amber and white.
export const HEAD_TINT = [
  [1.00, 0.90, 0.74], [1.00, 0.74, 0.40], [1.00, 0.62, 0.27], [0.99, 0.84, 0.55],
  [1.00, 0.52, 0.22], [0.90, 0.93, 1.00], [1.00, 0.69, 0.50], [0.93, 0.71, 0.36],
];

// control points of the cubic from key shaft to query shaft for head h of layer l
export function beamCurve(towers, l, h, k, q, out) {
  const a = towers[k], b = towers[q];
  const side = h % 2 === 0 ? 1 : -1;
  const d = Math.abs(b.x - a.x);
  const slope = (b.z - a.z) / Math.max(1, b.x - a.x);
  const nl = Math.hypot(1, slope);
  const px = -slope / nl, pz = 1 / nl;                        // unit normal of the chord, toward +z
  const jitter = 0.72 + 0.56 * hash3(l * H + h, k, q);
  const bulge = side * (SHAFT_R + 5.5 + Math.min(165, 0.12 * d) * jitter);
  const y = beamY(l, h) + (hash3(q, k, l * H + h) - 0.5) * 2.2;
  const arch = Math.min(3.4, 0.014 * d) * (0.4 + hash3(k, q, h + 91));
  const r = SHAFT_R * 0.96 * (a.scale ?? 1), r2 = SHAFT_R * 0.96 * (b.scale ?? 1);
  const o = out ?? new Float32Array(12);
  o[0] = a.x + px * side * r; o[1] = y; o[2] = a.z + pz * side * r;
  o[3] = a.x + (b.x - a.x) * 0.16 + px * bulge; o[4] = y + arch; o[5] = a.z + (b.z - a.z) * 0.16 + pz * bulge;
  o[6] = a.x + (b.x - a.x) * 0.84 + px * bulge; o[7] = y + arch; o[8] = a.z + (b.z - a.z) * 0.84 + pz * bulge;
  o[9] = b.x + px * side * r2; o[10] = y; o[11] = b.z + pz * side * r2;
  return o;
}

export function bezier(c, t, out) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t;
  out[0] = a * c[0] + b * c[3] + d * c[6] + e * c[9];
  out[1] = a * c[1] + b * c[4] + d * c[7] + e * c[10];
  out[2] = a * c[2] + b * c[5] + d * c[8] + e * c[11];
  return out;
}

export function beamLength(c) {
  const p = [0, 0, 0];
  let px = c[0], py = c[1], pz = c[2], len = 0;
  for (let i = 1; i <= 12; i++) {
    bezier(c, i / 12, p);
    len += Math.hypot(p[0] - px, p[1] - py, p[2] - pz);
    px = p[0]; py = p[1]; pz = p[2];
  }
  return len;
}

// every causal pair (key strictly earlier than query) of every head of every layer
export function forEachBeam(data, fn) {
  const n = data.n;
  for (let l = 0; l < L; l++) for (let h = 0; h < H; h++) {
    for (let q = 1; q < n; q++) {
      const row = ((l * H + h) * n + q) * n;
      for (let k = 0; k < q; k++) fn(l, h, k, q, data.attn[row + k]);
    }
  }
}
