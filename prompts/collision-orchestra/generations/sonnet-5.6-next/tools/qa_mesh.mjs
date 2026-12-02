// Visual honesty check: does any ball in free flight pass through *rendered* static geometry (including
// decoration that has no collider)? Tests recorded ball centres against the real triangles in the page.
import { launch } from './browser.mjs';

const app = await launch({ query: 'capture=1&w=320&h=180&ss=1', quiet: true });
const result = await app.page.evaluate(() => {
  const { machine, stage } = window.orchestra;
  const CELL = 0.12;
  const grid = new Map();
  let tris = 0;
  const key = (i, j, k) => (i + 100) * 40000 + (j + 100) * 200 + (k + 100);
  stage.scene.updateMatrixWorld(true);
  stage.scene.traverse((m) => {
    if (!m.isMesh || m.matrixAutoUpdate !== false) return; // the merged static buckets
    const p = m.geometry.attributes.position, c = m.material.color.getHexString();
    for (let t = 0; t + 2 < p.count; t += 3) {
      const v = [];
      for (let q = 0; q < 3; q++) v.push(p.getX(t + q), p.getY(t + q), p.getZ(t + q));
      const tri = { v, c };
      const lo = [0, 1, 2].map((a) => Math.min(v[a], v[a + 3], v[a + 6]) - 0.065);
      const hi = [0, 1, 2].map((a) => Math.max(v[a], v[a + 3], v[a + 6]) + 0.065);
      for (let i = Math.floor(lo[0] / CELL); i <= Math.floor(hi[0] / CELL); i++)
        for (let j = Math.floor(lo[1] / CELL); j <= Math.floor(hi[1] / CELL); j++)
          for (let k = Math.floor(lo[2] / CELL); k <= Math.floor(hi[2] / CELL); k++) {
            const id = key(i, j, k);
            let l = grid.get(id);
            if (!l) grid.set(id, (l = []));
            l.push(tri);
          }
      tris++;
    }
  });
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function dist(p, v) { // point-triangle distance (Ericson)
    const a = v.slice(0, 3), b = v.slice(3, 6), c = v.slice(6, 9);
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
    const d1 = dot(ab, ap), d2 = dot(ac, ap);
    const at = (q) => Math.hypot(...sub(p, q));
    if (d1 <= 0 && d2 <= 0) return at(a);
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) return at(b);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const s = d1 / (d1 - d3); return at([a[0] + ab[0] * s, a[1] + ab[1] * s, a[2] + ab[2] * s]); }
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) return at(c);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { const s = d2 / (d2 - d6); return at([a[0] + ac[0] * s, a[1] + ac[1] * s, a[2] + ac[2] * s]); }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const s = (d4 - d3) / (d4 - d3 + (d5 - d6)); return at([b[0] + (c[0] - b[0]) * s, b[1] + (c[1] - b[1]) * s, b[2] + (c[2] - b[2]) * s]); }
    const den = 1 / (va + vb + vc), s = vb * den, w = vc * den;
    return at([a[0] + ab[0] * s + ac[0] * w, a[1] + ab[1] * s + ac[1] * w, a[2] + ab[2] * s + ac[2] * w]);
  }
  const found = new Map();
  let samples = 0;
  const N = machine.N;
  for (let f = 0; f <= 45 * 480; f += 4) for (let i = 0; i < N; i++) {
    if (machine.mode[f * N + i] !== 3) continue;
    const o = (f * N + i) * 3, p = [machine.pos[o], machine.pos[o + 1], machine.pos[o + 2]];
    // ignore the muzzle region (the ball leaves through its own barrel) and balls already down in a net
    const rr = Math.hypot(p[0], p[2]);
    if ((rr < 0.64 && p[1] < 2.1) || p[1] < 0.68) continue;
    samples++;
    const list = grid.get(key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL), Math.floor(p[2] / CELL)));
    if (!list) continue;
    const r = i === 0 ? 0.062 : 0.028;
    for (const t of list) {
      const d = dist(p, t.v);
      if (d < r - 0.013) {
        const k = t.c + ' near r=' + (Math.round(rr * 5) / 5).toFixed(1) + ' az=' + Math.round(Math.atan2(p[0], p[2]) * 180 / Math.PI / 10) * 10 + ' y=' + (Math.round(p[1] * 5) / 5).toFixed(1);
        const w = found.get(k) || { n: 0, deep: 0, t: 0, ball: 0 };
        w.n++; if (r - d > w.deep) { w.deep = r - d; w.t = f / 480; w.ball = i; }
        found.set(k, w);
        break;
      }
    }
  }
  return { tris, samples, hits: [...found].sort((a, b) => b[1].n - a[1].n).slice(0, 30).map(([k, w]) => `${k}  samples ${w.n}  depth ${(w.deep * 1000).toFixed(0)}mm  t=${w.t.toFixed(3)} ball ${w.ball}`), total: [...found.values()].reduce((s, w) => s + w.n, 0) };
});
console.log('static triangles', result.tris, 'free-flight samples tested (120 Hz)', result.samples, 'samples inside rendered geometry', result.total);
for (const h of result.hits) console.log('  ', h);
await app.close();
