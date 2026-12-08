// Procedural noise textures (2D tileable value noise, 3D cloud noise, water normals). All seeded.
import * as THREE from 'three';
import { hashf, lerp } from './math.js';

function periodicValue(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const x0 = ((xi % period) + period) % period, x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period, y1 = (y0 + 1) % period;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hashf(x0, y0, seed), b = hashf(x1, y0, seed), c = hashf(x0, y1, seed), d = hashf(x1, y1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

// R: fbm (base 8 cells), G: fbm (base 32), B: blotches (base 4), A: per-texel white noise
export function makeNoise2D(size = 512) {
  const data = new Uint8Array(size * size * 4);
  const oct = (x, y, base, n, seed) => {
    let s = 0, a = 1, tot = 0, p = base;
    for (let i = 0; i < n; i++) {
      s += a * periodicValue((x / size) * p, (y / size) * p, p, seed + i * 7);
      tot += a; a *= 0.55; p *= 2;
    }
    return s / tot;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const r = oct(x, y, 8, 6, 11), g = oct(x, y, 32, 4, 29), b = oct(x, y, 4, 5, 53);
      data[i] = Math.max(0, Math.min(255, ((r - 0.5) * 1.7 + 0.5) * 255));
      data[i + 1] = Math.max(0, Math.min(255, ((g - 0.5) * 1.8 + 0.5) * 255));
      data[i + 2] = Math.max(0, Math.min(255, ((b - 0.5) * 1.8 + 0.5) * 255));
      data[i + 3] = hashf(x, y, 97) * 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function periodicWorley3(x, y, z, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let best = 9;
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = xi + dx, cy = yi + dy, cz = zi + dz;
    const wx = ((cx % period) + period) % period, wy = ((cy % period) + period) % period, wz = ((cz % period) + period) % period;
    const px = cx + hashf(wx, wy, wz, seed), py = cy + hashf(wx, wy, wz, seed + 1), pz = cz + hashf(wx, wy, wz, seed + 2);
    const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
function periodicValue3(x, y, z, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const w = (a) => ((a % period) + period) % period;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), s = zf * zf * (3 - 2 * zf);
  const h = (a, b, c) => hashf(w(xi + a), w(yi + b), w(zi + c), seed);
  return lerp(
    lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), s);
}

// R: Perlin-Worley base shape, G: higher-frequency detail
export function makeNoise3D(size = 64) {
  const data = new Uint8Array(size * size * size * 2);
  let i = 0;
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, w = z / size;
    const p = periodicValue3(u * 4, v * 4, w * 4, 4, 3) * 0.55 + periodicValue3(u * 8, v * 8, w * 8, 8, 5) * 0.3 +
      periodicValue3(u * 16, v * 16, w * 16, 16, 7) * 0.15;
    const wor = 1 - periodicWorley3(u * 4, v * 4, w * 4, 4, 11);
    const base = Math.max(0, Math.min(1, p * 0.75 + wor * 0.55 - 0.18));
    const det = (1 - periodicWorley3(u * 8, v * 8, w * 8, 8, 23)) * 0.65 + (1 - periodicWorley3(u * 16, v * 16, w * 16, 16, 31)) * 0.35;
    data[i++] = base * 255;
    data[i++] = Math.max(0, Math.min(1, det)) * 255;
  }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.format = THREE.RGFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
