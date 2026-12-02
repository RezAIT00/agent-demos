// for a first strike on `a`, where and when can the same ball come down again on the plane of `b`?
import { SCORE } from '../src/score.js';
import { elementByKey, colliders } from '../src/layout.js';
import { World, linkElements, stepBall, resetFree, freeFlight, PendState, DT } from '../src/physics.js';
import { Solver } from '../src/solver.js';
const world = new World(); linkElements();
const S = new Solver(world, SCORE);
for (const [ak, bk] of JSON.parse(process.argv[2])) {
  const A = elementByKey.get(ak), B = elementByKey.get(bk), t1 = 5, ball = S.ball;
  const sB = B.strike(0, 0, ball.r);
  const rows = [];
  for (let T = 0.46; T <= 1.41; T += 0.06) for (let u = -0.7; u <= 0.7; u += 0.35) for (let v = -0.7; v <= 0.7; v += 0.35) {
    const s = A.strike(u, v, ball.r);
    const it = S.attempts(s.C, t1, T, ball, false).next(); if (it.done) continue;
    const at = it.value; const ps = new PendState(); resetFree(ball, at.a.M, at.a.v0);
    let k = at.kL, touched = false;
    for (; k < (t1 + 0.1) / DT; k++) { stepBall(ball, k, world, ps, () => {}); if (ball.touching.some((q) => q.c.id === A.coll)) touched = true; else if (touched) { k++; break; } }
    if (!touched) continue;
    const st = [ball.x, ball.y, ball.z, ball.vx, ball.vy, ball.vz]; const k1 = k; let prev = -1;
    for (let t = k1 * DT + 0.01; t < t1 + 1.1; t += 0.004) {
      const q = freeFlight(S.scratch, st.slice(0, 3), st.slice(3, 6), k1, t);
      const d = (q[0]-sB.P[0])*sB.n[0] + (q[1]-sB.P[1])*sB.n[1] + (q[2]-sB.P[2])*sB.n[2] - ball.r;
      if (prev > 0 && d <= 0) { const loc = B.local([q[0]-sB.n[0]*ball.r, q[1]-sB.n[1]*ball.r, q[2]-sB.n[2]*ball.r]); rows.push({ gap: t - t1, miss: Math.hypot(loc[0], loc[1]), T, u, v }); break; }
      prev = d;
    }
  }
  const ok = rows.filter((r) => r.miss < 1.3);
  console.log(ak, '->', bk, 'probes', rows.length, 'landing near target', ok.length, ok.length ? 'gap range ' + Math.min(...ok.map(r=>r.gap)).toFixed(3) + '..' + Math.max(...ok.map(r=>r.gap)).toFixed(3) : 'closest miss (target radii) ' + Math.min(...rows.map(r=>r.miss)).toFixed(2));
}
