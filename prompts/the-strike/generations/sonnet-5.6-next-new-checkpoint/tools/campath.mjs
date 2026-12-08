// Checks the camera path against every triangle of the town: reports the closest
// approach through the film and any time the lens comes within 25 cm of something.
import { buildTown } from '../src/geo/town.js';
import { filmCamera } from '../src/camera.js';

const town = buildTown(() => {});
const CELL = 2, NEAR = 0.3;
// path samples in a hash grid; triangles are tested only against nearby samples
const samples = [];
const grid = new Map();
for (let i = 0; i <= 600; i++) {
  const p = filmCamera(i / 10).pos;
  samples.push({ t: i / 10, p, best: 1e9, what: '' });
  const key = p.map((v) => Math.floor(v / CELL)).join(',');
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(samples[i]);
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// squared distance from p to triangle (Ericson)
function dist2(p, [a, b, c]) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  const at = (q) => dot(sub(p, q), sub(p, q));
  if (d1 <= 0 && d2 <= 0) return at(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return at(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return at([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]); }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return at(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return at([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return at([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return at([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
}
const meshes = [...Object.entries(town.chunks), ...Object.entries(town.distant).filter(([, m]) => m && m.idx)];
for (const [name, m] of meshes) {
  for (let i = 0; i < m.ni; i += 3) {
    const ia = m.idx[i] * 3, ib = m.idx[i + 1] * 3, ic = m.idx[i + 2] * 3;
    const lo = [0, 1, 2].map((a) => Math.min(m.pos[ia + a], m.pos[ib + a], m.pos[ic + a]) - NEAR);
    const hi = [0, 1, 2].map((a) => Math.max(m.pos[ia + a], m.pos[ib + a], m.pos[ic + a]) + NEAR);
    if (hi[0] - lo[0] > 60 || hi[2] - lo[2] > 60) continue;
    let tri = null;
    for (let x = Math.floor(lo[0] / CELL); x <= Math.floor(hi[0] / CELL); x++)
      for (let y = Math.floor(lo[1] / CELL); y <= Math.floor(hi[1] / CELL); y++)
        for (let z = Math.floor(lo[2] / CELL); z <= Math.floor(hi[2] / CELL); z++) {
          const c = grid.get(x + ',' + y + ',' + z);
          if (!c) continue;
          for (const s of c) {
            const p = s.p;
            if (p[0] < lo[0] || p[0] > hi[0] || p[1] < lo[1] || p[1] > hi[1] || p[2] < lo[2] || p[2] > hi[2]) continue;
            tri ||= [ia, ib, ic].map((j) => [m.pos[j], m.pos[j + 1], m.pos[j + 2]]);
            const d = dist2(p, tri);
            if (d < s.best) { s.best = d; s.what = name; }
          }
        }
  }
}
const bad = samples.filter((s) => Math.sqrt(s.best) < NEAR).map((s) => `t=${s.t.toFixed(1)} d=${Math.sqrt(s.best).toFixed(2)} ${s.what} at ${s.p.map((v) => v.toFixed(2))}`);
console.log(bad.length ? bad.join('\n') : 'camera path clear (nothing within 30 cm)');
