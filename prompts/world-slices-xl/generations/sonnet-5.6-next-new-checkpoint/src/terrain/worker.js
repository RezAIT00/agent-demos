// Terrain heightfield worker: fills a band of rows of the disc-space grid.
import { GRID_N, GRID_ORIGIN, GRID_STEP, R_OUTER, rotY } from '../config.js';
import { TERRAINS } from '../layout/index.js';

const COS = [], SIN = [];
for (let i = 0; i < 8; i++) { COS.push(Math.cos(rotY(i))); SIN.push(Math.sin(rotY(i))); }

self.onmessage = (e) => {
  const { row0, rows } = e.data;
  const N = GRID_N;
  const heights = new Float32Array(N * rows);
  const matA = new Uint8Array(N * rows * 4);
  const matB = new Uint8Array(N * rows * 4);
  const grass = new Uint8Array(N * rows);
  const o = { h: 0, m: new Float32Array(8), g: 0 };
  const limit = (R_OUTER + 14) * (R_OUTER + 14);
  for (let j = 0; j < rows; j++) {
    const Z = GRID_ORIGIN + (row0 + j + 0.5) * GRID_STEP;
    for (let i = 0; i < N; i++) {
      const X = GRID_ORIGIN + (i + 0.5) * GRID_STEP;
      const k = j * N + i;
      if (X * X + Z * Z > limit) { heights[k] = 0; matA[k * 4] = 255; continue; }
      let a = Math.atan2(X, -Z);
      let w = Math.round(a / (Math.PI / 4));
      w = ((w % 8) + 8) % 8;
      const c = COS[w], s = SIN[w];
      // inverse of the wedge rotation: disc -> wedge-local
      const x = c * X - s * Z;
      const z = s * X + c * Z;
      o.g = 0;
      TERRAINS[w](x, z, o);
      heights[k] = o.h;
      const m = o.m;
      let sum = m[0] + m[1] + m[2] + m[3] + m[4] + m[5] + m[6] + m[7];
      const inv = sum > 0 ? 255 / sum : 0;
      const b = k * 4;
      matA[b] = m[0] * inv + 0.5; matA[b + 1] = m[1] * inv + 0.5; matA[b + 2] = m[2] * inv + 0.5; matA[b + 3] = m[3] * inv + 0.5;
      matB[b] = m[4] * inv + 0.5; matB[b + 1] = m[5] * inv + 0.5; matB[b + 2] = m[6] * inv + 0.5; matB[b + 3] = m[7] * inv + 0.5;
      grass[k] = (o.g < 0 ? 0 : o.g > 1 ? 1 : o.g) * 255;
    }
  }
  self.postMessage({ row0, rows, heights, matA, matB, grass }, [heights.buffer, matA.buffer, matB.buffer, grass.buffer]);
};
