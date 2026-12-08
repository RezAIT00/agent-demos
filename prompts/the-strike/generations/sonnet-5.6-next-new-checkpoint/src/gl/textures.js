// Procedural textures generated on the CPU at load: tiling noise with its
// gradient, a volume noise for the clouds, and a 4 x 4 m tile of cobble setts.
import * as THREE from 'three';
import { Rand } from '../util.js';

function lattice(seed, period) {
  const R = new Rand(seed);
  const a = new Float32Array(period * period);
  for (let i = 0; i < a.length; i++) a[i] = R.f();
  return a;
}

// tiling value-noise fbm into a size x size float array, values roughly 0..1
function fbm2(size, basePeriod, octaves, seed, gain = 0.55) {
  const out = new Float32Array(size * size);
  let amp = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const p = basePeriod << o;
    const lat = lattice(seed + o * 101, p);
    const step = p / size;
    for (let y = 0; y < size; y++) {
      const fy = y * step, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      const r0 = (iy % p) * p, r1 = ((iy + 1) % p) * p;
      for (let x = 0; x < size; x++) {
        const fx = x * step, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const x0 = ix % p, x1 = (ix + 1) % p;
        const a = lat[r0 + x0] + (lat[r0 + x1] - lat[r0 + x0]) * sx;
        const b = lat[r1 + x0] + (lat[r1 + x1] - lat[r1 + x0]) * sx;
        out[y * size + x] += (a + (b - a) * sy) * amp;
      }
    }
    norm += amp;
    amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

function dataTex(data, w, h, { repeat = true, mip = true, aniso = 8, format = THREE.RGBAFormat } = {}) {
  const t = new THREE.DataTexture(data, w, h, format, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mip;
  t.anisotropy = aniso;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// R: fbm height, G/B: its gradient, A: an independent finer fbm
export function makeNoise2D() {
  const S = 512;
  const h = fbm2(S, 8, 6, 11);
  const a = fbm2(S, 16, 5, 977, 0.62);
  const data = new Uint8Array(S * S * 4);
  // normalise contrast
  const stretch = (arr) => {
    let lo = 1, hi = 0;
    for (const v of arr) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < arr.length; i++) arr[i] = (arr[i] - lo) / (hi - lo);
  };
  stretch(h); stretch(a);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)];
      const dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
      data[i * 4] = h[i] * 255;
      data[i * 4 + 1] = Math.max(0, Math.min(255, 128 + dx * 1500));
      data[i * 4 + 2] = Math.max(0, Math.min(255, 128 + dy * 1500));
      data[i * 4 + 3] = a[i] * 255;
    }
  }
  return dataTex(data, S, S);
}

export function makeNoise3D() {
  const S = 64;
  const data = new Uint8Array(S * S * S);
  const acc = new Float32Array(S * S * S);
  let amp = 1, norm = 0;
  for (let o = 0; o < 4; o++) {
    const p = 4 << o;
    const R = new Rand(500 + o);
    const lat = new Float32Array(p * p * p);
    for (let i = 0; i < lat.length; i++) lat[i] = R.f();
    const step = p / S;
    const idx = new Int32Array(S), nxt = new Int32Array(S), w = new Float32Array(S);
    for (let i = 0; i < S; i++) {
      const f = i * step, k = Math.floor(f), t = f - k;
      idx[i] = k % p; nxt[i] = (k + 1) % p; w[i] = t * t * (3 - 2 * t);
    }
    for (let z = 0; z < S; z++) {
      const z0 = idx[z] * p * p, z1 = nxt[z] * p * p, wz = w[z];
      for (let y = 0; y < S; y++) {
        const y0 = idx[y] * p, y1 = nxt[y] * p, wy = w[y];
        for (let x = 0; x < S; x++) {
          const x0 = idx[x], x1 = nxt[x], wx = w[x];
          const a = lat[z0 + y0 + x0] + (lat[z0 + y0 + x1] - lat[z0 + y0 + x0]) * wx;
          const b = lat[z0 + y1 + x0] + (lat[z0 + y1 + x1] - lat[z0 + y1 + x0]) * wx;
          const c = lat[z1 + y0 + x0] + (lat[z1 + y0 + x1] - lat[z1 + y0 + x0]) * wx;
          const d = lat[z1 + y1 + x0] + (lat[z1 + y1 + x1] - lat[z1 + y1 + x0]) * wx;
          const e = a + (b - a) * wy, g = c + (d - c) * wy;
          acc[(z * S + y) * S + x] += (e + (g - e) * wz) * amp;
        }
      }
    }
    norm += amp;
    amp *= 0.55;
  }
  let lo = 1e9, hi = -1e9;
  for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < data.length; i++) data[i] = ((acc[i] - lo) / (hi - lo)) * 255;
  void norm;
  const t = new THREE.Data3DTexture(data, S, S, S);
  t.format = THREE.RedFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/**
 * Cobble setts, 4 m square. R: height 0..1 (0 = bottom of the joint),
 * G/B: surface normal x/z, A: per-stone random.
 */
export function makeCobbles() {
  const S = 2048, TILE = 4.0;
  const R = new Rand(77);
  const rows = 29;
  const rowH = TILE / rows;
  const stones = [];
  for (let j = 0; j < rows; j++) {
    const list = [];
    let x = R.range(0, 0.1);
    const start = x;
    while (x < start + TILE - 0.001) {
      let w = R.range(0.11, 0.2);
      if (start + TILE - (x + w) < 0.1) w = start + TILE - x;
      list.push({
        x0: x, w, id: R.f(), top: R.range(0.78, 1.0), tx: R.range(-0.1, 0.1), tz: R.range(-0.12, 0.12),
        round: R.range(0.028, 0.045), dz: R.range(-0.008, 0.008), gap: R.range(0.006, 0.012),
      });
      x += w;
    }
    stones.push({ start, list });
  }
  const hgt = new Float32Array(S * S);
  const ids = new Uint8Array(S * S);
  const warp = fbm2(S, 32, 3, 4141);
  const fine = fbm2(S, 128, 3, 555);
  for (let py = 0; py < S; py++) {
    const zz = ((py + 0.5) / S) * TILE;
    for (let px = 0; px < S; px++) {
      const i = py * S + px;
      const wob = (warp[i] - 0.5) * 0.026;
      let x = ((px + 0.5) / S) * TILE + wob;
      const z = zz + (warp[((py + 700) % S) * S + ((px + 300) % S)] - 0.5) * 0.022;
      let j = Math.floor(z / rowH);
      const zin = z - j * rowH;
      j = ((j % rows) + rows) % rows;
      const row = stones[j];
      while (x < row.start) x += TILE;
      while (x >= row.start + TILE) x -= TILE;
      let s = row.list[0];
      for (const c of row.list) { if (x >= c.x0) s = c; else break; }
      const hw = s.w / 2 - s.gap / 2, hh = rowH / 2 - s.gap / 2;
      const lx = x - (s.x0 + s.w / 2), lz = zin - rowH / 2 - s.dz;
      // rounded rectangle distance, positive inside
      const qx = Math.abs(lx) - (hw - s.round), qz = Math.abs(lz) - (hh - s.round);
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - s.round;
      const d = -outside;
      let h;
      if (d <= 0) h = 0.1 + fine[i] * 0.2;
      else {
        const t = Math.min(1, d / 0.034);
        const dome = Math.sqrt(1 - (1 - t) * (1 - t));
        h = 0.18 + (s.top - 0.18) * dome + (lx / s.w) * s.tx + (lz / rowH) * s.tz - (lx * lx / (hw * hw) + lz * lz / (hh * hh)) * 0.05;
        h += (fine[i] - 0.5) * 0.1 + (warp[i] - 0.5) * 0.08;
      }
      hgt[i] = Math.max(0, Math.min(1, h));
      ids[i] = s.id * 255;
    }
  }
  const data = new Uint8Array(S * S * 4);
  const scale = 0.032 / (2 * (TILE / S)); // height range 3.2 cm
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const dx = (hgt[y * S + ((x + 1) % S)] - hgt[y * S + ((x + S - 1) % S)]) * scale;
      const dz = (hgt[((y + 1) % S) * S + x] - hgt[((y + S - 1) % S) * S + x]) * scale;
      const il = 1 / Math.hypot(dx, 1, dz);
      data[i * 4] = hgt[i] * 255;
      data[i * 4 + 1] = 128 - dx * il * 127;
      data[i * 4 + 2] = 128 - dz * il * 127;
      data[i * 4 + 3] = ids[i];
    }
  }
  return dataTex(data, S, S, { aniso: 16 });
}
