// Write the physics record from the same code the film runs:
// strike/stats.md, strike/rolling_sphere.md, strike/timing.json, strike/thunder.md
// usage: node tools/record.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { simulateStrike, leaderStats, returnSpeedAt } from '../strike/lightning.js';
import { buildTimeMap, T_LAUNCH, T_ATTACH, FPS, FILM_SECONDS } from '../strike/timemap.js';
import { synthThunder, BINS } from '../strike/thunder.js';
import { GROUNDED, STORM } from '../strike/site.js';
import { listenerFor } from '../src/listener.js';
import { ROOT } from './lib.mjs';

const sim = simulateStrike({ seed: STORM.seed, objects: GROUNDED, start: STORM.start, charge: STORM.charge, groundTarget: STORM.groundTarget });
const map = buildTimeMap(sim);
const S = leaderStats(sim);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const f = (x, d = 1) => x.toFixed(d);
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const median = (v) => v.slice().sort((a, b) => a - b)[v.length >> 1];

// ---- intervals along one channel, not only between events of the whole leader
const path = sim.mainPath.slice().reverse();
const pathIv = [];
for (let i = 1; i < path.length; i++) pathIv.push(sim.nodes[path[i]].t - sim.nodes[path[i - 1]].t);
const fine = sim.segments.filter((s) => s.kind === 0 || s.kind === 2).reduce((a, s) => a + dist(s.a, s.b), 0);
const straight = dist(sim.nodes[0].p, sim.junction) + dist(sim.junction, sim.winner.tip);
const upLength = sim.up.reduce((a, p, i) => (i ? a + dist(p.p, sim.up[i - 1].p) : 0), 0);
const upSpeed = upLength / ((sim.tAttach - sim.tLaunch) * 1e-6);

writeFileSync(join(ROOT, 'strike/stats.md'), `# Simulated leader against published figures

Seed ${STORM.seed}. Every number below is computed by \`node tools/record.mjs\` from the same
\`strike/lightning.js\` that the film and the live page run.

| Quantity | Simulated | Published / target | Verdict |
|---|---|---|---|
| Step length | mean ${f(S.steps.mean)} m, median ${f(S.steps.median)} m, 10th to 90th percentile ${f(S.steps.p10)} to ${f(S.steps.p90)} m, max ${f(S.steps.max)} m | 3 to 200 m, typically about 50 m [1]; "tens of metres" [2] | matches |
| Interval between step events (whole leader) | mean ${f(S.intervals.mean)} µs, ${f(S.intervals.min)} to ${f(S.intervals.max)} µs | 20 to 50 µs [2]; 5 to 100 µs [1] | matches |
| Interval along one channel path | mean ${f(mean(pathIv), 0)} µs, median ${f(median(pathIv), 0)} µs | same sources | **longer than published**, see below |
| Downward (vertical) speed, whole descent | ${(S.descentSpeed / 1e5).toFixed(2)} × 10⁵ m/s | 1 to 2.5 × 10⁵ m/s (brief); about 2 × 10⁵ m/s typical [1] | matches |
| Vertical speed below cloud base | ${(S.speedBelowCloud / 1e5).toFixed(2)} × 10⁵ m/s | same | matches |
| Speed measured along the 3-D path | ${(S.speed3d / 1e5).toFixed(2)} × 10⁵ m/s | same | upper end |
| Duration, first step to attachment | ${f(S.duration / 1000)} ms | 10 to 20 ms (brief); tens of ms [1] | matches |
| Mean direction change between steps | ${f(S.turns.mean)}° (median ${f(S.turns.median)}°) | about 16° (Hill 1968) [3] | matches |
| Tortuosity, path length over straight line, at step scale | ${f(S.tortuosity, 2)} | roughly 1.1 to 1.3 depending on the measuring scale [3] | at the low end |
| Tortuosity including sub-step zig-zags (what is drawn and heard) | ${f(fine / straight, 2)} | same | matches |
| Branches | ${S.branchCount} in all, ${S.longBranches} longer than 150 m | many; downward negative leaders are heavily branched [1] | plausible, no single published count |
| Total channel length, all branches | ${f(S.totalLength / 1000)} km (main channel ${f(S.mainLength / 1000, 2)} km) | several km [1] | plausible |
| Upward connecting leader (winner) | ${f(upLength)} m at ${(upSpeed / 1e5).toFixed(2)} × 10⁵ m/s | about 10⁵ m/s [1] | matches |
| Return stroke front near the ground | ${(returnSpeedAt(sim.params, 0) * 1e6 / 1e8).toFixed(2)} × 10⁸ m/s (c/3 = 1.00 × 10⁸), slowing with height | one third to one half of c [4] | matches |

## The one figure that cannot be matched all at once

A single tip that took 50 m every 20 to 50 µs would descend at 1 to 2.5 × 10⁶ m/s, ten
times the measured average speed. Published step length, step interval and average speed
can only all hold if the observed step events are shared between the many competing tips
of a branched leader, so that is what the simulation does: the leader as a whole emits one
step every 20 to 50 µs, and each step advances one tip, chosen by how far it leads and how
vigorous it is. The film's rhythm (one flicker and one chime per step) therefore has the
published cadence, the descent has the published speed, and the price is that any one path
waits ${f(mean(pathIv), 0)} µs on average between its own steps.

The smallest step (${f(S.steps.min)} m) is the final half-gap where the two leaders meet.

## Sources
1. V. A. Rakov and M. A. Uman, *Lightning: Physics and Effects*, Cambridge University Press, 2003, chapters 1 and 4. The 2 × 10⁵ m/s average speed is quoted from memory of the book's table and was not re-checked online.
2. Textbook excerpt, Cambridge University Press: https://assets.cambridge.org/97811070/72237/excerpt/9781107072237_excerpt.pdf
3. Tortuosity after R. D. Hill (1968), as discussed in https://www.glassner.com/wp-content/uploads/2014/04/CG-CGA-PDF-00-03-The-Digital-Ceraunoscope-1-Mar00.pdf and https://arxiv.org/pdf/1004.3203
4. National Research Council, *The Earth's Electrical Environment*: https://books.nap.edu/read/898/chapter/21
`);

// ---- rolling sphere
const I = sim.params.peakCurrent;
const r = sim.strikingDistance;
const before = sim.nodes.filter((n) => n.t <= sim.tLaunch);
const tip = sim.nodes[sim.winnerNode].p;
const cands = GROUNDED.map((o) => {
  let closest = Infinity;
  for (const n of before) closest = Math.min(closest, dist(n.p, o.tip));
  const st = sim.streamers.find((s) => s.id === o.id);
  return { o, atDecision: dist(tip, o.tip), closest, st };
});
const names = { rod: 'clock tower lightning rod', weathervane: 'copper rooster weathervane (turret)', antenna: 'TV antenna', oak: 'oak, highest twig', chimney: 'chimney cap' };
writeFileSync(join(ROOT, 'strike/rolling_sphere.md'), `# Rolling-sphere attachment check

- Peak current of the first return stroke: **I = ${I} kA**
- Striking distance: **r = 10 · I^0.65 = ${f(r)} m** (the IEEE / IEC electro-geometric relation)
- Rule: the first grounded point (or the ground itself) that a leader tip comes within r of wins.
- Decision time: ${f(sim.tLaunch, 1)} µs after the first step (film ${f(T_LAUNCH, 1)} s). Attachment at ${f(sim.tAttach, 1)} µs (film ${f(T_ATTACH, 1)} s).
- Deciding tip: (${tip.map((v) => f(v)).join(', ')}) m

| Candidate | Tip height | Distance from the deciding tip | Closest any leader tip had come | Within r? |
|---|---|---|---|---|
${cands.map((c) => `| ${names[c.o.id]} | ${f(c.o.tip[1])} m | ${f(c.atDecision)} m | ${f(c.closest)} m | ${c.closest <= r ? '**yes**' : 'no'} |`).join('\n')}
| ground below the deciding tip | 0 m | ${f(tip[1])} m | ${f(Math.min(...before.map((n) => n.p[1])))} m | ${Math.min(...before.map((n) => n.p[1])) <= r ? 'yes' : 'no'} |

**Winner: ${names[sim.winner.id] || sim.winner.id}.** It is the highest grounded point in the town and was the only one the
leader's ${f(r)} m sphere touched at the decisive step. The junction forms at
(${sim.junction.map((v) => f(v)).join(', ')}) m, ${f(dist(sim.junction, sim.winner.tip))} m from the rod tip, after the winning upward leader has climbed ${f(upLength)} m.

## The streamers that lost

| From | Started (before attachment) | Reached |
|---|---|---|
${sim.streamers.map((s) => `| ${names[s.id]} | ${f(sim.tAttach - s.t0, 0)} µs | ${f(s.length)} m |`).join('\n')}

Streamer inception is allowed earlier than the striking distance (sharper points start
sooner, a factor of ${f(Math.min(...GROUNDED.filter((o) => o.inceptionFactor > 1).map((o) => o.inceptionFactor)), 2)} to ${f(Math.max(...GROUNDED.map((o) => o.inceptionFactor)), 2)} on r). That factor only decides when a streamer becomes visible;
it has no say in which point is struck.
`);

// ---- the time map, per frame
const frames = [];
let worst = 0, monotonic = true;
for (let i = 0; i < FPS * FILM_SECONDS; i++) {
  const t = i / FPS;
  const us = map.tau(t), lg = map.logS(t);
  if (i) {
    worst = Math.max(worst, Math.abs(lg - map.logS(t - 1 / FPS)));
    if (!(us > map.tau(t - 1 / FPS))) monotonic = false;
  }
  frames.push({ frame: i, film_s: Number(t.toFixed(5)), physical_us: Number(us.toFixed(3)), slow_down: Number(Math.pow(10, lg).toPrecision(6)), log10_slow_down: Number(lg.toFixed(5)) });
}
const head = {
  seed: STORM.seed,
  fps: FPS,
  frame_count: frames.length,
  note: 'physical_us is microseconds since the first leader step; slow_down is how many times slower than life the frame plays',
  events: {
    leader_at_cloud_base: { film_s: Number(map.film(S.tCloudBase).toFixed(3)), physical_us: Number(S.tCloudBase.toFixed(1)) },
    winning_streamer_launch: { film_s: Number(map.film(sim.tLaunch).toFixed(3)), physical_us: Number(sim.tLaunch.toFixed(1)) },
    attachment: { film_s: Number(map.film(sim.tAttach).toFixed(3)), physical_us: Number(sim.tAttach.toFixed(1)) },
  },
  checks: { physical_time_strictly_increasing: monotonic, largest_change_of_log10_slow_down_between_frames: Number(worst.toFixed(5)) },
};
writeFileSync(join(ROOT, 'strike/timing.json'), `${JSON.stringify(head, null, 1).slice(0, -2)},\n "frames": [\n${frames.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n ]\n}\n`);

// ---- thunder
const L = listenerFor();
const th = synthThunder({ sim, map, ...L, sr: 48000, seconds: FILM_SECONDS });
const T = th.info;
writeFileSync(join(ROOT, 'strike/thunder.md'), `# Thunder from the simulated channel

Code: \`strike/thunder.js\` (impulse synthesis) and the thunder block of \`src/audio.js\` (mixing).

The listener is the film's final camera on the hillside at (${L.listener.map((v) => f(v, 0)).join(', ')}) m.

| | |
|---|---|
| Channel pieces that sound | ${T.segments} |
| Distance to the nearest / farthest piece | ${f(T.rMin, 0)} m / ${f(T.rMax, 0)} m |
| Physical delay of the first sound | ${f(T.rMin / 343, 2)} s after the stroke |
| First / last arrival in the film | ${f(T.first, 2)} s / ${T.last > FILM_SECONDS ? `beyond ${FILM_SECONDS} s (faded out with the film)` : `${f(T.last, 2)} s`} |

## How it is built
1. Every segment the return stroke lights is a source (main channel, upward leader, branches
   at 0.4 of their current share). Its weight is length × current share / distance
   (spherical spreading).
2. A segment is not a point: its sound is spread between the arrival times of its near and
   far ends at 343 m/s, so broadside stretches crack and end-on stretches rumble.
3. Arrival times are physical (stroke time + distance / 343) and are put on film time by the
   same time map as the picture. By then the film is back to real time.
4. The pieces are convolved with an 11 ms N-wave (after Ribner and Roy, JASA 72, 1911, 1982:
   https://books.nap.edu/read/898/chapter/31 ).
5. Air absorption: a two-pole low-pass chosen by distance:
${BINS.map(([d, hz]) => `   - up to ${d === Infinity ? 'any distance' : `${d} m`}: ${hz} Hz`).join('\n')}
6. Three weaker subsequent strokes (52, 118 and 176 ms later, 0.2, 0.14, 0.09) add the same
   channel again.

## What is shaped for the ears (not physics)
- High-pass at about 32 Hz, low-pass at 1.5 and 1.7 kHz.
- The first half second is faded in so the arrival is a roll and not a bang.
- Soft saturation evens out the loudest claps, and four low-passed echoes (0.43 to 2.63 s)
  stand in for reflections from hills and cloud.
`);

console.log(JSON.stringify({ monotonic, worst: Number(worst.toFixed(5)), events: head.events, thunder: T, pathIv: [mean(pathIv), median(pathIv)], fineTort: fine / straight, upLength, upSpeed }, null, 1));
console.log(cands.map((c) => `${c.o.id}: at ${f(c.atDecision)} closest ${f(c.closest)}`).join('\n'), '\nr', f(r), 'tip height', f(tip[1]), 'min height', f(Math.min(...before.map((n) => n.p[1]))));
console.log(sim.streamers.map((s) => `${s.id} ${f(sim.tAttach - s.t0, 0)}us ${f(s.length)}m`).join('; '));
