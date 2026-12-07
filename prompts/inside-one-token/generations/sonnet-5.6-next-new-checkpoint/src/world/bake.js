// Bake every emitter of the model's activity into two irradiance volumes (runs in the
// worker). Beams, neurons, spires and intake threads splat their power into voxels; a
// small pyramid of blurs approximates the inverse-square falloff. The token shafts
// themselves are lit analytically as line lights in the shader.
import { FF, L } from '../model/engine.js';
import { forEachBeam, beamCurve, beamWidth, beamGlow, bezier, beamLength, HEAD_TINT } from './beams.js';
import { BASE_Y, ROOF_Y, MLP_FLOOR, layerY, spireHeight, forestLayout } from './constants.js';

export const VOLUMES = {
  global: { min: [-2200, -24, -960], size: [4600, 1944, 1920], dims: [230, 81, 96] },
  focus: { min: [1050, 90, -450], size: [900, 1440, 900], dims: [120, 192, 120] },
};

// ---- tiny float16 packer (round-to-nearest, no subnormals needed)
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function toHalf(v) {
  f32[0] = v;
  const x = u32[0];
  const sign = (x >>> 16) & 0x8000;
  let e = ((x >>> 23) & 0xff) - 112;
  if (e <= 0) return sign;
  if (e >= 31) return sign | 0x7bff;
  const m = (x & 0x7fffff) + 0x1000;
  if (m & 0x800000) { e++; return sign | (e << 10); }
  return sign | (e << 10) | (m >>> 13);
}

class Grid {
  constructor(spec) {
    this.min = spec.min; this.size = spec.size; this.dims = spec.dims;
    const [nx, ny, nz] = spec.dims;
    this.vox = [spec.size[0] / nx, spec.size[1] / ny, spec.size[2] / nz];
    this.data = new Float32Array(nx * ny * nz * 3);
  }

  // trilinear splat of power (watts-like units) at a world point
  splat(x, y, z, r, g, b) {
    const [nx, ny, nz] = this.dims;
    const fx = (x - this.min[0]) / this.vox[0] - 0.5, fy = (y - this.min[1]) / this.vox[1] - 0.5,
      fz = (z - this.min[2]) / this.vox[2] - 0.5;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx - 1 || iy >= ny - 1 || iz >= nz - 1) return;
    const tx = fx - ix, ty = fy - iy, tz = fz - iz;
    const d = this.data;
    for (let k = 0; k < 8; k++) {
      const dx = k & 1, dy = (k >> 1) & 1, dz = k >> 2;
      const w = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
      const o = (((iz + dz) * ny + iy + dy) * nx + ix + dx) * 3;
      d[o] += r * w; d[o + 1] += g * w; d[o + 2] += b * w;
    }
  }
}

function blurAxis(src, dst, dims, axis) {
  const [nx, ny, nz] = dims;
  const stride = [1, nx, nx * ny][axis] * 3, len = dims[axis];
  const total = nx * ny * nz;
  // walk every line along the axis
  const outer = total / len;
  for (let line = 0; line < outer; line++) {
    let base;
    if (axis === 0) base = line * nx;
    else if (axis === 1) base = Math.floor(line / nx) * nx * ny + (line % nx);
    else base = line;
    let o = base * 3;
    for (let c = 0; c < 3; c++) {
      let prev = 0, cur = src[o + c];
      for (let i = 0; i < len; i++) {
        const next = i + 1 < len ? src[o + c + (i + 1) * stride] : 0;
        dst[o + c + i * stride] = 0.25 * prev + 0.5 * cur + 0.25 * next;
        prev = cur; cur = next;
      }
    }
  }
}

function blur(data, dims, passes) {
  let a = data, b = new Float32Array(data.length);
  for (let p = 0; p < passes; p++) for (let axis = 0; axis < 3; axis++) { blurAxis(a, b, dims, axis); const t = a; a = b; b = t; }
  return a;
}

function down2(data, dims) {
  const nd = dims.map((d) => Math.ceil(d / 2));
  const out = new Float32Array(nd[0] * nd[1] * nd[2] * 3);
  const [nx, ny, nz] = dims;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const s = ((z * ny + y) * nx + x) * 3;
    const o = (((z >> 1) * nd[1] + (y >> 1)) * nd[0] + (x >> 1)) * 3;
    out[o] += data[s]; out[o + 1] += data[s + 1]; out[o + 2] += data[s + 2];
  }
  return { data: out, dims: nd };
}

function upAdd(fine, fdims, coarse, cdims, weight) {
  const [nx, ny, nz] = fdims, [cx, cy, cz] = cdims;
  for (let z = 0; z < nz; z++) {
    const fz = Math.max(0, Math.min(cz - 1, (z + 0.5) / 2 - 0.5)), iz = Math.floor(fz), tz = fz - iz, iz1 = Math.min(cz - 1, iz + 1);
    for (let y = 0; y < ny; y++) {
      const fy = Math.max(0, Math.min(cy - 1, (y + 0.5) / 2 - 0.5)), iy = Math.floor(fy), ty = fy - iy, iy1 = Math.min(cy - 1, iy + 1);
      const r00 = (iz * cy + iy) * cx, r10 = (iz * cy + iy1) * cx, r01 = (iz1 * cy + iy) * cx, r11 = (iz1 * cy + iy1) * cx;
      for (let x = 0; x < nx; x++) {
        const fx = Math.max(0, Math.min(cx - 1, (x + 0.5) / 2 - 0.5)), ix = Math.floor(fx), tx = fx - ix, ix1 = Math.min(cx - 1, ix + 1);
        const o = ((z * ny + y) * nx + x) * 3;
        const w000 = (1 - tx) * (1 - ty) * (1 - tz), w100 = tx * (1 - ty) * (1 - tz), w010 = (1 - tx) * ty * (1 - tz),
          w110 = tx * ty * (1 - tz), w001 = (1 - tx) * (1 - ty) * tz, w101 = tx * (1 - ty) * tz,
          w011 = (1 - tx) * ty * tz, w111 = tx * ty * tz;
        for (let c = 0; c < 3; c++) {
          fine[o + c] += weight * (coarse[(r00 + ix) * 3 + c] * w000 + coarse[(r00 + ix1) * 3 + c] * w100
            + coarse[(r10 + ix) * 3 + c] * w010 + coarse[(r10 + ix1) * 3 + c] * w110
            + coarse[(r01 + ix) * 3 + c] * w001 + coarse[(r01 + ix1) * 3 + c] * w101
            + coarse[(r11 + ix) * 3 + c] * w011 + coarse[(r11 + ix1) * 3 + c] * w111);
        }
      }
    }
  }
}

// E(x) ~ sum power / (4 pi r^2): a pyramid of small blurs weighted so that each octave
// contributes in proportion to its radius.
function resolve(grid) {
  const levels = [{ data: grid.data, dims: grid.dims }];
  for (let i = 1; i < 5; i++) levels.push(down2(levels[i - 1].data, levels[i - 1].dims));
  for (const l of levels) l.data = blur(l.data, l.dims, 2);
  const vol0 = grid.vox[0] * grid.vox[1] * grid.vox[2];
  const sigma0 = Math.cbrt(vol0);
  // convert summed power per cell into power density, then weight by radius
  const k = levels.map((_, i) => 0.11 * sigma0 * (1 << i) / (vol0 * (1 << (3 * i))));
  for (let i = levels.length - 1; i > 0; i--) {
    const c = levels[i].data;
    for (let j = 0; j < c.length; j++) c[j] *= k[i] / k[i - 1];
    upAdd(levels[i - 1].data, levels[i - 1].dims, c, levels[i].dims, 1);
  }
  const out = levels[0].data;
  for (let j = 0; j < out.length; j++) out[j] *= k[0];
  const [nx, ny, nz] = grid.dims;
  const half = new Uint16Array(nx * ny * nz * 4);
  for (let i = 0; i < nx * ny * nz; i++) {
    const r = out[i * 3], g = out[i * 3 + 1], b = out[i * 3 + 2];
    half[i * 4] = toHalf(r); half[i * 4 + 1] = toHalf(g); half[i * 4 + 2] = toHalf(b);
    half[i * 4 + 3] = toHalf(0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  return { data: half, dims: grid.dims, min: grid.min, size: grid.size };
}

// --------------------------------------------------------------------------------
export function neuronGlow(a, scale) {
  const v = Math.max(0, a) / scale;
  return Math.min(1.25, v);                       // linear: brightness is the activation
}

export function neuronScale(data) {
  // one fixed scale for the whole pass: the 99.9th percentile of positive activations
  const vals = [];
  for (let i = 0; i < data.mlp.length; i += 7) if (data.mlp[i] > 0) vals.push(data.mlp[i]);
  vals.sort((a, b) => a - b);
  return vals[Math.floor(vals.length * 0.999)] || 1;
}

export const FOREST_MAP = { size: 540, res: 512, height: 8, radius: 46 };

// Light on each forest floor from its own lanterns (point sources 8 m up): this is what
// puts a pool of light round every neuron that fires.
function forestMaps(data, forest, scale) {
  const { size, res, height: h, radius } = FOREST_MAP;
  const out = new Float32Array(res * res * L);
  const px = size / res, R = Math.ceil(radius / px), W = 2 * R + 1;
  const kernel = new Float32Array(W * W);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const r2 = (x * x + y * y) * px * px;
    const q = Math.min(1, r2 / (radius * radius));
    kernel[(y + R) * W + x + R] = h / Math.pow(r2 + h * h, 1.5) * (1 - q * q) * (1 - q * q);
  }
  const n = data.n, f = data.focus;
  for (let l = 0; l < L; l++) {
    const acts = data.mlp.subarray((l * n + f) * FF, (l * n + f + 1) * FF);
    const base = l * res * res;
    for (let i = 0; i < FF; i++) {
      const g = neuronGlow(acts[i], scale);
      if (g < 0.0015) continue;
      const p = forest.neurons[i];
      const cx = Math.round((p.x - forest.focus.x + size / 2) / px - 0.5), cy = Math.round((p.z - forest.focus.z + size / 2) / px - 0.5);
      const I = g * 120;
      for (let y = Math.max(0, cy - R); y <= Math.min(res - 1, cy + R); y++) {
        const row = base + y * res, kr = (y - cy + R) * W + R - cx;
        for (let x = Math.max(0, cx - R); x <= Math.min(res - 1, cx + R); x++) out[row + x] += I * kernel[kr + x];
      }
    }
  }
  const half = new Uint16Array(out.length);
  for (let i = 0; i < out.length; i++) half[i] = toHalf(out[i]);
  return { data: half, res, size, centre: [forest.focus.x, forest.focus.z] };
}

export function bakeLight(data, towers, layout, monoH) {
  const grids = [new Grid(VOLUMES.global), new Grid(VOLUMES.focus)];
  const splat = (x, y, z, r, g, b) => { for (const gr of grids) gr.splat(x, y, z, r, g, b); };
  const c = new Float32Array(12), p = [0, 0, 0];

  // attention beams: power per metre ~ width x radiance
  forEachBeam(data, (l, h, k, q, w) => {
    beamCurve(towers, l, h, k, q, c);
    const len = beamLength(c);
    const power = beamWidth(w) * beamGlow(w) * len * (q === data.focus ? 0.8 : 0.32);
    const steps = w >= 0.02 ? Math.min(10, 2 + Math.floor(len / 60)) : 2;
    const t = HEAD_TINT[h], e = power / steps;
    for (let s = 0; s < steps; s++) {
      bezier(c, (s + 0.5) / steps, p);
      splat(p[0], p[1], p[2], t[0] * e, t[1] * e, t[2] * e);
    }
  });

  // the focus token's neuron forest, and the other tokens' floor-light grids
  const scale = neuronScale(data);
  const forest = forestLayout(towers);
  const n = data.n, f = data.focus;
  for (let l = 0; l < L; l++) {
    const y = layerY(l) + MLP_FLOOR + 8;
    const acts = data.mlp.subarray((l * n + f) * FF, (l * n + f + 1) * FF);
    for (let i = 0; i < FF; i++) {
      const g = neuronGlow(acts[i], scale);
      if (g < 0.004) continue;
      const e = g * 420, pos = forest.neurons[i];
      splat(pos.x, y, pos.z, 1.0 * e, 0.74 * e, 0.40 * e);
    }
    for (let t = 0; t < n - 1; t++) {
      const a = data.mlp.subarray((l * n + t) * FF, (l * n + t + 1) * FF);
      let s = 0;
      for (let i = 0; i < FF; i++) s += neuronGlow(a[i], scale);
      const e = s * 22;
      splat(towers[t].x, layerY(l) + MLP_FLOOR + 3, towers[t].z, e, 0.76 * e, 0.44 * e);
    }
  }

  // embedding threads from each token's monolith up into its tower
  for (let t = 0; t < n; t++) {
    const [mx, mz] = layout[data.ids[t]];
    const h = monoH[data.ids[t]];
    for (let s = 0; s < 24; s++) {
      const u = (s + 0.5) / 24, v = 1 - u;
      const x = v * v * v * mx + 3 * v * v * u * mx + 3 * v * u * u * towers[t].x + u * u * u * towers[t].x;
      const z = v * v * v * mz + 3 * v * v * u * mz + 3 * v * u * u * towers[t].z + u * u * u * towers[t].z;
      const y = v * v * v * h + 3 * v * v * u * (h + 70) + 3 * v * u * u * (BASE_Y - 55) + u * u * u * BASE_Y;
      const e = (t === f ? 420 : 130);
      splat(x, y, z, e, 0.80 * e, 0.52 * e);
    }
  }

  // the Crown: spires lit in proportion to their probability
  for (let v = 0; v < data.finalProbs.length; v++) {
    const pr = data.finalProbs[v];
    if (pr < 2e-5) continue;
    const [x, z] = layout[v];
    const hgt = spireHeight(pr);
    const e = 55 + 5200 * pr + 900 * Math.sqrt(pr);
    for (let s = 0; s < 5; s++) splat(x, ROOF_Y + hgt * (s + 0.5) / 5, z, e, 0.78 * e, 0.46 * e);
  }
  return { global: resolve(grids[0]), focus: resolve(grids[1]), forest: forestMaps(data, forest, scale), neuronScale: scale };
}
