// A thick wavy sheet spanned between two screen-space edge curves (bacon rashers, cheese flaps).
import { CatmullRomCurve3, Vector3 } from 'three';
import { grid, merge } from '../core/geo.js';
import { screenify } from './shaped.js';
import { noise3 } from '../core/util.js';
import { mesh } from './burger.js';

const curve = (pts) => new CatmullRomCurve3(pts.map((p) => new Vector3(p[0], p[1], p[2] || 0)), false, 'centripetal');

/**
 * a, b: edge curves [[x, y, z?], ...] (screen px). u runs along the edges, v from a to b.
 * waves: {amp, n, phase} ripples along u; belly: bulge toward camera across v; lipA/lipB: rolled edges.
 */
export function sheetBetween(D, a, b, { z = 0, thick = 26, waves = { amp: 22, n: 3.2, phase: 0 }, belly = 40, lipA = 0, lipB = 0, nu = 150, nv = 46, noise = 12, seed = 1, texScale = 1.5, mat: material, jag = 6 } = {}) {
  const ca = curve(a), cb = curve(b);
  const A = [], B = [];
  for (let i = 0; i <= nu; i++) { A.push(ca.getPoint(i / nu)); B.push(cb.getPoint(i / nu)); }
  const pt = (u, v, side) => {
    const i = Math.round(u * nu);
    const p = A[i], q = B[i];
    const edge = Math.min(v, 1 - v);
    const jx = jag * noise3(u * 31 + seed, v < 0.5 ? 0 : 3, seed) * Math.max(0, 1 - edge * 12);
    const x = p.x + (q.x - p.x) * v + jx * 0.4;
    const y = p.y + (q.y - p.y) * v + jx;
    let zz = z + p.z + (q.z - p.z) * v
      + waves.amp * Math.sin(u * Math.PI * 2 * waves.n + (waves.phase || 0) + v * 1.7 + noise3(u * 3, v * 2, seed) * 1.6)
      + belly * Math.sin(v * Math.PI)
      + noise3(u * 9 + seed, v * 5, 0.7) * noise + noise3(u * 22, v * 13 + seed, 2.1) * noise * 0.35
      + lipA * Math.exp(-Math.pow(v / 0.09, 2)) + lipB * Math.exp(-Math.pow((1 - v) / 0.09, 2));
    const taper = Math.min(1, Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, v))) * 4);
    zz += side * (thick / 2) * Math.sqrt(Math.max(0, taper));
    return { p: [x, -y, zz], uv: [u, v], d: [0, 0, 0, 0] };
  };
  const front = grid(nu, nv, (u, v) => pt(u, v, 1), { flip: false });
  const back = grid(nu, nv, (u, v) => pt(u, v, -1), { flip: true });
  // make sure the front faces the camera whatever order the two edges were given in
  const area = (B[0].x - A[0].x) * (A[nu].y - A[0].y) - (B[0].y - A[0].y) * (A[nu].x - A[0].x);
  const f2 = area > 0 ? front : grid(nu, nv, (u, v) => pt(u, v, 1), { flip: true });
  const b2 = area > 0 ? back : grid(nu, nv, (u, v) => pt(u, v, -1), { flip: false });
  const g = merge([f2, b2]);
  screenify(g, D, texScale);
  const m = mesh(g, material);
  m.scale.setScalar(texScale);
  return m;
}
