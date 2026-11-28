// Procedural tileable 3D noise volume for the cloud layer (RGBA8, 64^3). Owner: WP-C. Deterministic (seeded).
//   R = Perlin-Worley (base shape)   G,B,A = inverted Worley at 4 / 8 / 16 cells per tile (fbm stack for erosion)
import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';

const N = 64;
let _tex = null;

function worley(cells, rng) {
  const pts = new Float32Array(cells * cells * cells * 3);
  for (let i = 0; i < pts.length; i++) pts[i] = rng();
  const out = new Float32Array(N * N * N);
  const cs = cells / N;
  let o = 0;
  for (let z = 0; z < N; z++) {
    const pz = (z + 0.5) * cs, cz = Math.floor(pz);
    for (let y = 0; y < N; y++) {
      const py = (y + 0.5) * cs, cy = Math.floor(py);
      for (let x = 0; x < N; x++, o++) {
        const px = (x + 0.5) * cs, cx = Math.floor(px);
        let dmin = 1e9;
        for (let dz = -1; dz <= 1; dz++) {
          const wz = (cz + dz + cells) % cells;
          for (let dy = -1; dy <= 1; dy++) {
            const wy = (cy + dy + cells) % cells;
            for (let dx = -1; dx <= 1; dx++) {
              const wx = (cx + dx + cells) % cells;
              const k = ((wz * cells + wy) * cells + wx) * 3;
              const ox = cx + dx + pts[k] - px, oy = cy + dy + pts[k + 1] - py, oz = cz + dz + pts[k + 2] - pz;
              const d = ox * ox + oy * oy + oz * oz;
              if (d < dmin) dmin = d;
            }
          }
        }
        out[o] = 1 - Math.min(Math.sqrt(dmin), 1);
      }
    }
  }
  return out;
}

function valueNoise(period, rng) {
  const lat = new Float32Array(period * period * period);
  for (let i = 0; i < lat.length; i++) lat[i] = rng();
  const out = new Float32Array(N * N * N);
  const s = period / N;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  let o = 0;
  for (let z = 0; z < N; z++) {
    const pz = z * s, z0 = Math.floor(pz), fz = fade(pz - z0), z1 = (z0 + 1) % period;
    for (let y = 0; y < N; y++) {
      const py = y * s, y0 = Math.floor(py), fy = fade(py - y0), y1 = (y0 + 1) % period;
      for (let x = 0; x < N; x++, o++) {
        const px = x * s, x0 = Math.floor(px), fx = fade(px - x0), x1 = (x0 + 1) % period;
        const a = lat[(z0 * period + y0) * period + x0], b = lat[(z0 * period + y0) * period + x1];
        const c = lat[(z0 * period + y1) * period + x0], d = lat[(z0 * period + y1) * period + x1];
        const e = lat[(z1 * period + y0) * period + x0], f = lat[(z1 * period + y0) * period + x1];
        const g = lat[(z1 * period + y1) * period + x0], h = lat[(z1 * period + y1) * period + x1];
        const l0 = (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
        const l1 = (e + (f - e) * fx) + ((g + (h - g) * fx) - (e + (f - e) * fx)) * fy;
        out[o] = l0 + (l1 - l0) * fz;
      }
    }
  }
  return out;
}

export function getCloudNoise() {
  if (_tex) return _tex;
  const rng = mulberry32(0xc10d5);
  const w4 = worley(4, rng), w8 = worley(8, rng), w16 = worley(16, rng);
  const p1 = valueNoise(4, rng), p2 = valueNoise(8, rng), p3 = valueNoise(16, rng);
  const data = new Uint8Array(N * N * N * 4);
  for (let i = 0; i < N * N * N; i++) {
    const pf = Math.min(1, Math.max(0, (p1[i] * 0.55 + p2[i] * 0.3 + p3[i] * 0.15 - 0.5) * 1.5 + 0.5));
    const w = w4[i];
    const r = Math.min(1, Math.max(0, (pf - w + 1) / (2 - w)));
    data[i * 4] = Math.round(r * 255);
    data[i * 4 + 1] = Math.round(w4[i] * 255);
    data[i * 4 + 2] = Math.round(w8[i] * 255);
    data[i * 4 + 3] = Math.round(w16[i] * 255);
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.generateMipmaps = false; tex.unpackAlignment = 1; tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  _tex = tex;
  return tex;
}
