// Deterministic PRNG & seamless periodic noise utilities for whale skin textures and detail.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

// Tileable/periodic in Y (circumferential wrap v in [0,1]) and optionally in X.
export function valueNoisePeriodic(x, y, px, py, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = px > 0 ? ((x0 % px) + px) % px : x0;
  const ix1 = px > 0 ? ((x0 + 1) % px + px) % px : x0 + 1;
  const iy0 = py > 0 ? ((y0 % py) + py) % py : y0;
  const iy1 = py > 0 ? ((y0 + 1) % py + py) % py : y0 + 1;

  const n00 = hash2(ix0, iy0, seed);
  const n10 = hash2(ix1, iy0, seed);
  const n01 = hash2(ix0, iy1, seed);
  const n11 = hash2(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

export function fbmPeriodic(u, v, freqX, freqY, octaves, seed, tileX = false) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = freqX;
  let fy = freqY;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoisePeriodic(u * fx, v * fy, tileX ? Math.round(fx) : 0, Math.round(fy), seed + i * 97);
    norm += amp;
    fx *= 2.0;
    fy *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}
