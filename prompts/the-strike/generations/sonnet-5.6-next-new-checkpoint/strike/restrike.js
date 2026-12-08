// A fresh strike somewhere over the town, for the explorable page. The leader's
// random path is almost unchanged by a sideways shift, so we run it once to see
// where it comes down, shift the whole storm to bring that over the target, and
// run it again. The rolling sphere alone then decides what it hits.
import { simulateStrike } from './lightning.js';
import { buildTimeMap } from './timemap.js';
import { STORM, TOWER } from './site.js';

export function restrike(seed, objects) {
  const planted = objects.filter((o) => o.id.startsWith('planted'));
  // a point near the tower or one of the planted rods
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const marks = [[TOWER.x, TOWER.z], [8, -6], ...planted.map((o) => [o.tip[0], o.tip[2]])];
  const m = planted.length && rand() < 0.6 ? marks[2 + Math.floor(rand() * planted.length)] : marks[Math.floor(rand() * 2)];
  const r = 38 * Math.sqrt(rand()), th = rand() * Math.PI * 2;
  const aim = [m[0] + r * Math.cos(th), m[1] + r * Math.sin(th)];
  const run = (dx, dz) => {
    const move = (p) => [p[0] + dx, p[1], p[2] + dz];
    return simulateStrike({ seed, objects, start: move(STORM.start), charge: move(STORM.charge), groundTarget: move(STORM.groundTarget) });
  };
  const first = run(0, 0);
  const down = first.junction || first.winner.tip;
  const sim = run(aim[0] - down[0], aim[1] - down[2]);
  return { sim, map: buildTimeMap(sim) };
}
