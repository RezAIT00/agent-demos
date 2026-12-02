// Checks every ball at every recorded sample (480 Hz) for the three ways the picture could cheat:
// teleports / pops, balls passing through each other, and free balls sunk into solid geometry.
import { runAll } from './sim_test.mjs';
import { colliders, pendulums } from '../src/layout.js';
import { sdf, DT } from '../src/physics.js';
import { REC, M_HOPPER, M_SUMP, M_FREE, dumpPoint } from '../src/machine.js';

const { M } = runAll();
const N = M.N, step = REC * DT, F = Math.floor(45 / step);
const NAMES = ['hopper', 'feed', 'barrel', 'free', 'rail', 'sump', 'elev', 'dump', 'gate', 'home', 'cradle'];
const R = (i) => (i === 0 ? 0.062 : 0.028);
const pos = (f, i) => { const o = (f * N + i) * 3; return [M.pos[o], M.pos[o + 1], M.pos[o + 2]]; };

// 1. continuity
let maxSpeed = 0, jumps = [];
for (let f = 1; f < F; f++) for (let i = 0; i < N; i++) {
  const a = pos(f - 1, i), b = pos(f, i);
  const v = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step;
  if (v > maxSpeed) maxSpeed = v;
  if (v > 11) jumps.push([(f * step).toFixed(3), i, v.toFixed(1), NAMES[M.mode[(f - 1) * N + i]] + '>' + NAMES[M.mode[f * N + i]]]);
}
console.log('max ball speed anywhere', maxSpeed.toFixed(2), 'm/s; steps faster than 11 m/s:', jumps.length, JSON.stringify(jumps.slice(0, 8)));

// 2. ball-ball overlap, by pair of states (every 4th sample = 120 Hz). Overlaps that happen inside the
// opaque turret hub / collar (where several feed pipes share one drop) are counted separately.
const housed = (p) => { const r = Math.hypot(p[0], p[2]); return r < 0.215 && p[1] > 1.40 && p[1] < 2.085; };
const worst = new Map();
let hiddenN = 0;
for (let f = 0; f < F; f += 4) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  const o = (f * N + i) * 3, q = (f * N + j) * 3;
  const dx = M.pos[o] - M.pos[q]; if (dx > 0.095 || dx < -0.095) continue;
  const dy = M.pos[o + 1] - M.pos[q + 1], dz = M.pos[o + 2] - M.pos[q + 2];
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const over = R(i) + R(j) - d;
  if (over <= 0.006) continue;
  if (housed(pos(f, i)) || housed(pos(f, j))) { hiddenN++; continue; }
  const key = [NAMES[M.mode[f * N + i]], NAMES[M.mode[f * N + j]]].sort().join('+');
  const w = worst.get(key) || { n: 0, max: 0, t: 0, ids: '' };
  w.n++; if (over > w.max) { w.max = over; w.t = f * step; w.ids = i + '/' + j; }
  worst.set(key, w);
}
console.log('overlap samples hidden inside the turret housing:', hiddenN);
console.log('ball-ball overlaps deeper than 6 mm in the open (samples at 120 Hz):');
for (const [k, w] of [...worst].sort((a, b) => b[1].n - a[1].n)) console.log('  ', k.padEnd(14), 'samples', String(w.n).padStart(5), 'worst', (w.max * 1000).toFixed(1), 'mm at t=' + w.t.toFixed(3), w.ids);

// 3. free balls vs every solid (compliant surfaces are allowed to give by their simulated depth)
const o = {}, pa = [0, 0, 0, 0];
let deep = new Map();
for (let f = 0; f < F; f += 2) for (let i = 0; i < N; i++) {
  if (M.mode[f * N + i] !== M_FREE) continue;
  const p = pos(f, i), t = f * step;
  for (const c of colliders) {
    if (c.lo && (p[0] < c.lo[0] || p[0] > c.hi[0] || p[1] < c.lo[1] || p[1] > c.hi[1] || p[2] < c.lo[2] || p[2] > c.hi[2])) continue;
    let a = 0, b = 0;
    if (c.pend >= 0) { M.ps.eval(c.pend, t, pa); a = pa[0]; b = pa[1]; }
    const pen = R(i) - sdf(c, p[0], p[1], p[2], a, b, o);
    const soft = c.mat.tau > 0.005 ? 0.04 : c.mat.name === 'string' ? 0.012 : c.type === 3 ? 0.012 : 0.006;
    if (pen > soft && pen < 0.5) {
      const key = c.name.split(':')[0];
      const w = deep.get(key) || { n: 0, max: 0, t: 0, i: 0 };
      w.n++; if (pen > w.max) { w.max = pen; w.t = t; w.i = i; }
      deep.set(key, w);
    }
  }
}
console.log('free balls deeper in solids than the allowed give:', deep.size ? '' : 'none');
for (const [k, w] of deep) console.log('  ', k, 'samples', w.n, 'worst', (w.max * 1000).toFixed(1), 'mm at', w.t.toFixed(3), 'ball', w.i);

// 4. the dump chute must clear the hopper cage rim
let low = 9;
for (let u = 0; u <= 1; u += 0.002) { const p = dumpPoint(u); const r = Math.hypot(p[0], p[2]); if (Math.abs(r - 0.341) < 0.03) low = Math.min(low, p[1] - 0.028); }
console.log('dump path ball underside where it crosses the cage rim:', low.toFixed(3), '(top rim at', (2.035 + 0.88 * 0.335 + 0.175 + 0.0085).toFixed(3), ')');
