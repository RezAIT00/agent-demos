/**
 * Deterministic seeded PRNG, integer hashes, and 2D Simplex / fBM / Ridged noise.
 */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashInt(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = x ^ (x >>> 16);
  return x >>> 0;
}

/**
 * Fast deterministic 2D grid hash returning a float in [0, 1).
 */
export function hash2D(ix: number, iz: number, seed = 0): number {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

const GRAD2: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0, 1],
  [0, -1],
];

export class SimplexNoise2D {
  private readonly perm = new Uint8Array(512);
  private readonly permMod12 = new Uint8Array(512);

  constructor(seed: number) {
    const rng = mulberry32(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      p[i] = i;
    }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
      this.permMod12[i] = this.perm[i] % 12;
    }
  }

  /**
   * 2D Simplex noise in [-1, 1].
   */
  noise2D(xin: number, yin: number): number {
    let n0 = 0;
    let n1 = 0;
    let n2 = 0;

    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const X0 = i - t;
    const Y0 = j - t;
    const x0 = xin - X0;
    const y0 = yin - Y0;

    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;

    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1.0 + 2.0 * G2;
    const y2 = y0 - 1.0 + 2.0 * G2;

    const ii = i & 255;
    const jj = j & 255;
    const perm = this.perm;
    const permMod12 = this.permMod12;

    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 >= 0) {
      const gi0 = permMod12[ii + perm[jj]];
      const g0 = GRAD2[gi0];
      t0 *= t0;
      n0 = t0 * t0 * (g0[0] * x0 + g0[1] * y0);
    }

    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 >= 0) {
      const gi1 = permMod12[ii + i1 + perm[jj + j1]];
      const g1 = GRAD2[gi1];
      t1 *= t1;
      n1 = t1 * t1 * (g1[0] * x1 + g1[1] * y1);
    }

    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 >= 0) {
      const gi2 = permMod12[ii + 1 + perm[jj + 1]];
      const g2 = GRAD2[gi2];
      t2 *= t2;
      n2 = t2 * t2 * (g2[0] * x2 + g2[1] * y2);
    }

    return 70.0 * (n0 + n1 + n2);
  }

  /**
   * Multi-octave fractal Brownian motion normalized to [-1, 1].
   */
  fbm(x: number, y: number, octaves = 4, lacunarity = 2.0, gain = 0.5): number {
    let sum = 0;
    let amp = 1.0;
    let freq = 1.0;
    let maxAmp = 0;

    for (let o = 0; o < octaves; o++) {
      sum += this.noise2D(x * freq, y * freq) * amp;
      maxAmp += amp;
      amp *= gain;
      freq *= lacunarity;
    }

    return maxAmp > 0 ? sum / maxAmp : 0;
  }

  /**
   * Multi-octave fBM remapped cleanly to [0, 1].
   */
  fbm01(x: number, y: number, octaves = 4, lacunarity = 2.0, gain = 0.5): number {
    return Math.max(0, Math.min(1, this.fbm(x, y, octaves, lacunarity, gain) * 0.5 + 0.5));
  }

  /**
   * Ridged multifractal noise in [0, 1], ideal for sharp alpine mountain ridges.
   */
  ridged(x: number, y: number, octaves = 4, lacunarity = 2.1, gain = 0.5): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let weight = 1.0;
    let maxAmp = 0;

    for (let o = 0; o < octaves; o++) {
      let signal = 1.0 - Math.abs(this.noise2D(x * freq, y * freq));
      signal *= signal;
      signal *= weight;
      weight = Math.max(0, Math.min(1, signal * 1.8));
      sum += signal * amp;
      maxAmp += amp;
      freq *= lacunarity;
      amp *= gain;
    }

    return maxAmp > 0 ? Math.max(0, Math.min(1, sum / maxAmp)) : 0;
  }

  /**
   * Domain-warped fBM in [-1, 1] for organic coastlines, bays, and archipelagos.
   */
  warpedFbm(
    x: number,
    y: number,
    warpStrength = 0.45,
    warpFreq = 1.25,
    octaves = 4,
    lacunarity = 2.0,
    gain = 0.5,
  ): number {
    const wx = this.fbm(x * warpFreq + 5.2, y * warpFreq + 1.3, 2, 2.0, 0.5) * warpStrength;
    const wy = this.fbm(x * warpFreq - 2.8, y * warpFreq + 8.7, 2, 2.0, 0.5) * warpStrength;
    return this.fbm(x + wx, y + wy, octaves, lacunarity, gain);
  }
}

export function createNoise2D(seed: number): SimplexNoise2D {
  return new SimplexNoise2D(seed);
}
