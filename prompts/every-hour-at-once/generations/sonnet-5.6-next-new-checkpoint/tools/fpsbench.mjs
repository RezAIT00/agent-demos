// Frame rate of the live page at native 1920×1080 (no resolution scaling), sampled across the film and from
// free viewpoints that look across as much of the disc as possible.
// The PC is shared: a sample counts only if the GPU was idle just before it, and samples with the long stalls
// that another process causes are taken again.
//   node tools/fpsbench.mjs [minutes to keep trying]
import { execSync } from 'node:child_process';
import { open } from './browser.mjs';

const LIMIT = +(process.argv[2] || 8) * 60000;
const TIMES = [2, 12, 19, 24, 30, 38, 46, 56, 64, 72, 80, 90, 96];
// world position of a point: slice k (0 = 5 a.m.), radius r, height y
const at = (k, r, y) => [r * Math.sin((k * Math.PI) / 12), y, -r * Math.cos((k * Math.PI) / 12)];
const POSES = [];
for (const k of [0, 4, 8, 12, 16, 20]) {
  POSES.push({ name: `rim of slice ${k}, 60 m up, looking across the disc`, t: 25, cam: { pos: at(k, 2420, 60), tgt: at(k, 600, 40), fov: 55 } });
  POSES.push({ name: `slice ${k}, 15 m up in Kowloon, looking along the streets`, t: 25, cam: { pos: at(k, 1520, 15), tgt: at(k, 1900, 5), fov: 55 } });
}
POSES.push({ name: 'above the Peak, 500 m, looking out', t: 25, cam: { pos: at(5, 150, 520), tgt: at(5, 1700, 0), fov: 55 } });
POSES.push({ name: 'whole disc from high above', t: 25, cam: { pos: [0, 4300, -3600], tgt: [0, 0, 0], fov: 50 } });
const SHOTS = [...TIMES.map((t) => ({ name: `film ${t} s`, t, cam: null })), ...POSES];
const SCALE = +(process.env.SCALE || 1);
const { page, errors, close } = await open({ width: 1920, height: 1080, profile: 'profile-live', quiet: true });
await page.waitForFunction(() => window.__ready, null, { timeout: 90000, polling: 100 });
const util = () => +execSync('nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits').toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todo = SHOTS.map((_, i) => i), got = new Map(), start = Date.now();
let rejected = 0;
while (todo.length && Date.now() - start < LIMIT) {
  await sleep(600);
  if (util() > 8) continue;
  const i = todo[0], shot = SHOTS[i];
  const ms = (await page.evaluate(([t, s, c]) => window.__app.live.bench(t, 75, s, c), [shot.t, SCALE, shot.cam])).slice(8).sort((a, b) => a - b);
  const median = ms[ms.length >> 1], p95 = ms[Math.floor(ms.length * 0.95)], worst = ms[ms.length - 1];
  const row = { name: shot.name, fps: +(1000 / median).toFixed(1), p95ms: +p95.toFixed(1), worstms: +worst.toFixed(1) };
  if (worst > 60) { rejected++; todo.push(todo.shift()); if (!got.has(i) || row.fps > got.get(i).fps) got.set(i, { ...row, shared: true }); continue; }
  got.set(i, row);
  todo.shift();
}
await close();
console.log(`scale ${SCALE}: median fps, 95th percentile ms, worst ms, view`);
SHOTS.forEach((shot, i) => { const r = got.get(i); console.log(r ? `  ${r.fps}  ${r.p95ms}  ${r.worstms}  ${r.name}${r.shared ? '  (GPU was shared)' : ''}` : `  not measured  ${shot.name}`); });
console.log('retaken because of stalls:', rejected, ' errors:', errors.length ? errors : 'none');
