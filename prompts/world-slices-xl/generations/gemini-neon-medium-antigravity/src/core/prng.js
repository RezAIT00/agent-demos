/**
 * Deterministic PRNG & Pure Integer Bitwise-Hash Noise
 * Fully deterministic, zero non-seeded RNG, zero Math.sin() in octave loops.
 */

export function createPRNG(seed = 1337) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure 32-bit integer hash for 2D integer grid coordinates.
 * Returns deterministic float in [0, 1).
 */
export function hash2(ix, iy, seed = 0) {
  let h = (ix * 374761393 + iy * 668265263 + (seed | 0) * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Pure 32-bit integer hash for 3D integer grid coordinates.
 * Returns deterministic float in [0, 1).
 */
export function hash3(ix, iy, iz, seed = 0) {
  let h =
    (ix * 374761393 +
      iy * 668265263 +
      iz * 2147483647 +
      (seed | 0) * 1442695041) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Signed 2D hash in [-1, 1).
 */
export function hash2Signed(ix, iy, seed = 0) {
  return hash2(ix, iy, seed) * 2 - 1;
}

/**
 * Seamless tileable 2D value noise over integer period (periodX, periodY).
 * Useful for generating tileable 512x512 procedural PBR maps.
 */
export function tileableNoise2D(x, y, periodX, periodY, seed = 0) {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const tx = x - fx;
  const ty = y - fy;

  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);

  const x0 = ((fx % periodX) + periodX) % periodX;
  const y0 = ((fy % periodY) + periodY) % periodY;
  const x1 = (x0 + 1) % periodX;
  const y1 = (y0 + 1) % periodY;

  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x1, y0, seed);
  const v01 = hash2(x0, y1, seed);
  const v11 = hash2(x1, y1, seed);

  const a = v00 + (v10 - v00) * ux;
  const b = v01 + (v11 - v01) * ux;
  return a + (b - a) * uy;
}

export function tileableFbm2D(
  x,
  y,
  period,
  octaves = 4,
  lacunarity = 2,
  gain = 0.5,
  seed = 0
) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = 1;
  let per = period;

  for (let o = 0; o < octaves; o++) {
    sum += amp * tileableNoise2D(x * freq, y * freq, per, per, seed + o * 101);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
    per = Math.max(1, Math.round(per * lacunarity));
  }
  return sum / norm;
}

/**
 * Fast 2D smooth value noise in [0, 1).
 */
export function valueNoise2D(x, y, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const v00 = hash2(ix, iy, seed);
  const v10 = hash2(ix + 1, iy, seed);
  const v01 = hash2(ix, iy + 1, seed);
  const v11 = hash2(ix + 1, iy + 1, seed);

  const nx0 = v00 + (v10 - v00) * ux;
  const nx1 = v01 + (v11 - v01) * ux;
  return nx0 + (nx1 - nx0) * uy;
}

/**
 * Fast 3D smooth value noise in [0, 1).
 */
export function valueNoise3D(x, y, z, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;

  const y0 = x00 + (x10 - x00) * uy;
  const y1 = x01 + (x11 - x01) * uy;

  return y0 + (y1 - y0) * uz;
}

/**
 * 2D Fractional Brownian Motion in [-1, 1] (centered around 0).
 */
export function fbm2D(
  x,
  y,
  octaves = 4,
  lacunarity = 2.02,
  gain = 0.5,
  seed = 0
) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, y * freq, seed + i * 131) * 2 - 1;
    sum += n * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * 2D Ridged Multifractal Noise in [0, 1].
 */
export function ridgedFbm2D(
  x,
  y,
  octaves = 4,
  lacunarity = 2.05,
  gain = 0.5,
  seed = 0
) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let weight = 1.0;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, y * freq, seed + i * 197);
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
    signal = signal * signal * weight;
    weight = Math.min(1.0, Math.max(0.0, signal * 1.8));
    sum += signal * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * 3D Fractional Brownian Motion in [-1, 1].
 */
export function fbm3D(
  x,
  y,
  z,
  octaves = 4,
  lacunarity = 2.03,
  gain = 0.5,
  seed = 0
) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    const n = valueNoise3D(x * freq, y * freq, z * freq, seed + i * 163) * 2 - 1;
    sum += n * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * Yield to the next animation frame (browser) or micro-tick (Node).
 */
export function nextFrame() {
  if (typeof requestAnimationFrame === 'function') {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}
