// Live tuning: when does a synthetic visitor cross each stage threshold? Run: node mind/live_tuning_test.mjs
import { readFileSync } from 'node:fs';
const util = readFileSync(new URL('../src/01_util.js', import.meta.url), 'utf8'), mindSrc = readFileSync(new URL('../src/04_mind.js', import.meta.url), 'utf8');
const Mind = new Function(util + '\n' + mindSrc + '\nreturn Mind;')();
for (const [name, speed, pauses] of [['lively', 1.0, 0.0], ['ordinary', 0.55, 0.25], ['idle reader', 0.35, 0.65]]) {
  const m = Mind.create(7);
  let level = 0, t = 0, x = 0, y = 0, px = 0, py = 0;
  const times = [];
  const self = new Array(10).fill(0);
  while (t < 600 && level < 5) {
    const resting = (t % 12) / 12 < pauses;
    if (!resting) { x = 0.7 * Math.sin(t * 1.3 * speed) + 0.2 * Math.sin(t * 3.1 * speed); y = 0.6 * Math.cos(t * 1.9 * speed); }
    const vx = (x - px) * 60, vy = (y - py) * 60; px = x; py = y;
    m.sense({ x, y, vx, vy, present: true, click: Math.floor(t * 60) % 900 === 300 }, self, level ? Mind.LIVE.awakeGain : Mind.LIVE.gain);
    t += 1 / 60;
    if (m.state.wake >= Mind.THRESHOLDS[level]) { level++; times.push(+t.toFixed(0)); }
  }
  console.log(name.padEnd(12), 'stages reached at (s):', times.join(', ') || 'none', '| wake', m.state.wake.toFixed(2));
}
