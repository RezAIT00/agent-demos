// ASCENDANT WP-B - cube-sphere chunk generation. Pure JS (worker + Node safe). One chunk = 33x33 vertex grid + 4 skirts.
import { createTerrainFn } from './terrain-fn.js';

export const GRID = 64;            // quads per edge (65x65 vertices: ~4x fewer draw calls than 33x33 for the same triangle density)
export const NV = GRID + 1;        // 33 vertices per edge
const NSK = 4 * NV;                // skirt vertices
export const VCOUNT = NV * NV + NSK;

// cube faces: n = face normal, s/t = in-face axes with s x t = n (so (u,v) triangles wind counter-clockwise seen from outside)
const FACES = [
  { n: [1, 0, 0], s: [0, 0, -1], t: [0, 1, 0] },
  { n: [-1, 0, 0], s: [0, 0, 1], t: [0, 1, 0] },
  { n: [0, 1, 0], s: [1, 0, 0], t: [0, 0, -1] },
  { n: [0, -1, 0], s: [1, 0, 0], t: [0, 0, 1] },
  { n: [0, 0, 1], s: [1, 0, 0], t: [0, 1, 0] },
  { n: [0, 0, -1], s: [-1, 0, 0], t: [0, 1, 0] },
];

/** (face,u,v) with u,v in [-1,1] -> unit direction in out[0..2] ("spherified cube" mapping: near-uniform cell area). */
export function cubeToSphere(face, u, v, out) {
  const f = FACES[face];
  const cx = f.n[0] + u * f.s[0] + v * f.t[0], cy = f.n[1] + u * f.s[1] + v * f.t[1], cz = f.n[2] + u * f.s[2] + v * f.t[2];
  const x2 = cx * cx, y2 = cy * cy, z2 = cz * cz;
  out[0] = cx * Math.sqrt(1 - y2 * 0.5 - z2 * 0.5 + (y2 * z2) / 3);
  out[1] = cy * Math.sqrt(1 - z2 * 0.5 - x2 * 0.5 + (z2 * x2) / 3);
  out[2] = cz * Math.sqrt(1 - x2 * 0.5 - y2 * 0.5 + (x2 * y2) / 3);
  return out;
}

/** Shared index buffer for every chunk (same topology). Skirt walls are emitted with both windings so they never cull. */
export function buildIndices() {
  const idx = [];
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const base = NV * NV;
  // skirt rings: [0..NV) bottom edge (j=0), [NV..2NV) top edge (j=GRID), [2NV..3NV) left (i=0), [3NV..4NV) right (i=GRID)
  const border = (e, k) => (e === 0 ? k : e === 1 ? GRID * NV + k : e === 2 ? k * NV : k * NV + GRID);
  for (let e = 0; e < 4; e++) for (let k = 0; k < GRID; k++) {
    const b0 = border(e, k), b1 = border(e, k + 1), s0 = base + e * NV + k, s1 = s0 + 1;
    idx.push(b0, b1, s0, b1, s1, s0, b0, s0, b1, b1, s0, s1);
  }
  return new Uint16Array(idx);
}

const tmpDir = [0, 0, 0];
const sOut = { h: 0, temp: 0, hum: 0, aux: 0 };

/** Build one chunk. Returns typed arrays (transfer them) + origin (planet-local doubles) + local bounding sphere. */
export function buildChunk(T, face, level, ix, iy) {
  const R = T.radius;
  const n = 2 ** level;
  const du = 2 / n / GRID;
  const u0 = -1 + (2 * ix) / n, v0 = -1 + (2 * iy) / n;
  const spacing = ((Math.PI / 2) * R) / n / GRID;
  const lamMin = Math.max(0.6, spacing * 2.0);
  const W = NV + 2; // padded grid for seam-free normals
  const P = new Float64Array(W * W * 3);
  const D = new Float64Array(W * W * 3); // unit directions
  const env = new Float32Array(VCOUNT * 4);
  // origin: surface point under the chunk centre
  cubeToSphere(face, u0 + du * GRID * 0.5, v0 + du * GRID * 0.5, tmpDir);
  const cdx = tmpDir[0], cdy = tmpDir[1], cdz = tmpDir[2];
  const hc = T.sample(cdx, cdy, cdz, lamMin, sOut).h;
  const ox = cdx * (R + hc), oy = cdy * (R + hc), oz = cdz * (R + hc);
  let hMin = 1e30, hMax = -1e30;
  for (let j = -1; j <= GRID + 1; j++) {
    for (let i = -1; i <= GRID + 1; i++) {
      cubeToSphere(face, u0 + i * du, v0 + j * du, tmpDir);
      const o = ((j + 1) * W + (i + 1)) * 3;
      const s = T.sample(tmpDir[0], tmpDir[1], tmpDir[2], lamMin, sOut);
      const r = R + s.h;
      P[o] = tmpDir[0] * r; P[o + 1] = tmpDir[1] * r; P[o + 2] = tmpDir[2] * r;
      D[o] = tmpDir[0]; D[o + 1] = tmpDir[1]; D[o + 2] = tmpDir[2];
      if (i >= 0 && i <= GRID && j >= 0 && j <= GRID) {
        const e = (j * NV + i) * 4;
        env[e] = s.temp; env[e + 1] = s.hum; env[e + 2] = s.aux; env[e + 3] = s.h;
        if (s.h < hMin) hMin = s.h; if (s.h > hMax) hMax = s.h;
      }
    }
  }
  const pos = new Float32Array(VCOUNT * 3), nrm = new Float32Array(VCOUNT * 3);
  const skirt = Math.min(Math.max(spacing * 0.9, 0.35), 6000);
  let minx = 1e30, miny = 1e30, minz = 1e30, maxx = -1e30, maxy = -1e30, maxz = -1e30;
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {
      const o = ((j + 1) * W + (i + 1)) * 3, k = (j * NV + i) * 3;
      const px = P[o] - ox, py = P[o + 1] - oy, pz = P[o + 2] - oz;
      pos[k] = px; pos[k + 1] = py; pos[k + 2] = pz;
      // tangents from padded neighbours; n = dP/du x dP/dv (outward)
      const ux = P[o + 3] - P[o - 3], uy = P[o + 4] - P[o - 2], uz = P[o + 5] - P[o - 1];
      const ow = W * 3;
      const vx = P[o + ow] - P[o - ow], vy = P[o + ow + 1] - P[o - ow + 1], vz = P[o + ow + 2] - P[o - ow + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm[k] = nx / l; nrm[k + 1] = ny / l; nrm[k + 2] = nz / l;
    }
  }
  // skirts
  const base = NV * NV;
  for (let e = 0; e < 4; e++) for (let kk = 0; kk < NV; kk++) {
    const i = e === 2 ? 0 : e === 3 ? GRID : kk, j = e === 0 ? 0 : e === 1 ? GRID : kk;
    const src = j * NV + i, dst = base + e * NV + kk;
    const o = ((j + 1) * W + (i + 1)) * 3;
    pos[dst * 3] = pos[src * 3] - D[o] * skirt; pos[dst * 3 + 1] = pos[src * 3 + 1] - D[o + 1] * skirt; pos[dst * 3 + 2] = pos[src * 3 + 2] - D[o + 2] * skirt;
    nrm[dst * 3] = nrm[src * 3]; nrm[dst * 3 + 1] = nrm[src * 3 + 1]; nrm[dst * 3 + 2] = nrm[src * 3 + 2];
    env[dst * 4] = env[src * 4]; env[dst * 4 + 1] = env[src * 4 + 1]; env[dst * 4 + 2] = env[src * 4 + 2]; env[dst * 4 + 3] = env[src * 4 + 3];
  }
  for (let k = 0; k < VCOUNT; k++) {
    const px = pos[k * 3], py = pos[k * 3 + 1], pz = pos[k * 3 + 2];
    if (px < minx) minx = px; if (px > maxx) maxx = px; if (py < miny) miny = py; if (py > maxy) maxy = py; if (pz < minz) minz = pz; if (pz > maxz) maxz = pz;
  }
  const bcx = (minx + maxx) * 0.5, bcy = (miny + maxy) * 0.5, bcz = (minz + maxz) * 0.5;
  let br = 0;
  for (let k = 0; k < VCOUNT; k++) { const dx = pos[k * 3] - bcx, dy = pos[k * 3 + 1] - bcy, dz = pos[k * 3 + 2] - bcz; const d = dx * dx + dy * dy + dz * dz; if (d > br) br = d; }
  return { pos, nrm, env, origin: [ox, oy, oz], bs: [bcx, bcy, bcz, Math.sqrt(br) * 1.001 + 0.01], hMin, hMax, level };
}

export { createTerrainFn };
