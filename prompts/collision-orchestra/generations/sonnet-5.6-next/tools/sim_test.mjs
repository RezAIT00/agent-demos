import { SCORE } from '../src/score.js';
import { elements, colliders } from '../src/layout.js';
import { World, linkElements, DT } from '../src/physics.js';
import { Solver } from '../src/solver.js';
import { Machine, verifyScore } from '../src/machine.js';
export function runAll(balls, quiet) {
  const t0 = Date.now();
  const world = new World(); linkElements();
  const S = new Solver(world, SCORE);
  for (const p of S.run()) {}
  const t1 = Date.now();
  const M = new Machine(world, S.launches, balls ? { balls } : {});
  for (const p of M.run()) {}
  const t2 = Date.now();
  return { S, M, solveMs: t1 - t0, simMs: t2 - t1 };
}
if (process.argv[1].endsWith('sim_test.mjs')) {
  const { S, M, solveMs, simMs } = runAll(Number(process.argv[2]) || undefined);
  console.log('solve ms', solveMs, 'sim ms', simMs, 'launches', S.launches.length, 'balls', M.N);
  for (const f of S.failures) console.log('SOLVE FAIL', f.key, f.t.toFixed(3), JSON.stringify(f.reasons));
  const V = verifyScore(SCORE, M.events, elements);
  console.log('matched', V.matched, '/', SCORE.length, 'worst ms', V.worstMs.toFixed(4), 'mean ms', V.meanMs.toFixed(4), 'extra tuned', V.extra.length, 'minHopper', M.minHopper);
  console.log('missing', V.missing.slice(0, 12).map(r => r.key + '@' + r.t.toFixed(3)).join(' '));
  console.log('extra', V.extra.slice(0, 12).map(e => e.obj + '@' + e.t.toFixed(3) + ' v' + e.vn.toFixed(2) + ' b' + e.ball).join(' '));
  const cnt = {}; for (const e of M.events) { const k = e.type + (e.type === 'clack' ? ':' + e.where : e.type === 'hit' ? ':' + (e.tuned ? 'tuned' : e.mat) : ''); cnt[k] = (cnt[k] || 0) + 1; }
  console.log(JSON.stringify(cnt));
  const bb = M.events.filter(e => e.type === 'ballball');
  console.log('ballball air', bb.filter(e => !e.inNet).length, bb.filter(e=>!e.inNet).slice(0,8).map(e=>e.t.toFixed(2)+':'+e.ball+'/'+e.other).join(' '));
  const modes = {}; for (let i = 0; i < M.N; i++) { const m = M.balls[i].mode; modes[m] = (modes[m] || 0) + 1; }
  console.log('final modes', JSON.stringify(modes), 'lost', M.events.filter(e=>e.type==='lost').length);
  // hopper population over time
  const row = []; for (let t = 0; t <= 45; t += 3) { const f = Math.round(t / (10 * DT)); const c = Array(11).fill(0); for (let i = 0; i < M.N; i++) c[M.mode[f * M.N + i]]++; row.push(t + 's H' + c[0] + ' free' + c[3] + ' rail' + c[4] + ' sump' + c[5] + ' elev' + c[6]); }
  console.log(row.join('\n'));
}
