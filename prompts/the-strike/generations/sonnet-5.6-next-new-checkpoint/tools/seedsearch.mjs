import { simulateStrike, leaderStats } from '../strike/lightning.js';
import { GROUNDED, STORM } from '../strike/site.js';

const from = +process.argv[2] || 1;
const to = +process.argv[3] || 200;
const out = [];
for (let seed = from; seed <= to; seed++) {
  const sim = simulateStrike({ seed, objects: GROUNDED, ...STORM });
  const s = leaderStats(sim);
  if (sim.winner.id !== 'rod') continue;
  const j = sim.junction;
  const dh = Math.hypot(j[0] - 2.5, j[2] + 22);
  out.push({
    seed, dur: +(s.duration / 1000).toFixed(2), v: +(s.speedBelowCloud / 1e5).toFixed(2),
    step: +s.steps.mean.toFixed(1), int: +s.intervals.mean.toFixed(1), turn: +s.turns.mean.toFixed(1),
    br: s.branchCount, long: s.longBranches, tort: +s.tortuosity.toFixed(2),
    jy: +j[1].toFixed(0), jh: +dh.toFixed(0), race: +((sim.tAttach - sim.tLaunch)).toFixed(0),
    st: sim.streamers.map((x) => x.id[0] + x.length.toFixed(0) + '@' + ((sim.tAttach - x.t0) / 1000).toFixed(2)).join(' '),
  });
}
const winners = {};
for (let seed = from; seed <= to; seed++) {
  const sim = simulateStrike({ seed, objects: GROUNDED, ...STORM });
  winners[sim.winner.id] = (winners[sim.winner.id] || 0) + 1;
}
console.log(winners);
for (const r of out.slice(0, 60)) console.log(JSON.stringify(r));
console.log(out.length, 'rod wins');
