// quick check of how long a half takes to topple: node tools/fall.mjs H R th0 om0 [comU comW k2]
import fs from 'node:fs';
const util = fs.readFileSync(new URL('../src/js/25_fruit.js', import.meta.url), 'utf8');
const src = util.slice(util.indexOf('function halfProfile'), util.indexOf('// One fruit that starts whole'));
const { halfProfile, rollSim } = new Function('G_PHYS', 'clamp', src + '; return { halfProfile, rollSim };')(9810, (x, a, b) => Math.min(b, Math.max(a, x)));
const [H, R, th0, om0, cu, cw, k2, damp = 4, settle = 34] = process.argv.slice(2).map(Number);
const sim = rollSim(halfProfile(H, R), [cu || H * 0.375, cw || 0], k2 || 0.14 * H * H + 0.2 * R * R, th0, om0, { damp, settle });
console.log(H, R, th0, om0, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6].map((t) => `${t}:${sim.theta(t / 32).toFixed(2)}`).join(' '));
