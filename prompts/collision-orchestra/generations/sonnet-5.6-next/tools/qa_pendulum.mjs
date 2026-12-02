// sanity: no pendulum may ever swing further than physically sensible at any instant of the film
import { runAll } from './sim_test.mjs';
import { pendulums } from '../src/layout.js';
const { M } = runAll();
const worst = pendulums.map(() => 0); const out = [0,0,0,0];
for (let t = 0; t <= 45; t += 0.005) for (let i = 0; i < pendulums.length; i++) { M.ps.eval(i, t, out); worst[i] = Math.max(worst[i], Math.hypot(out[0], out[1])); }
console.log(pendulums.map((p, i) => p.key + ' ' + (worst[i] * 180 / Math.PI).toFixed(1) + 'deg').join(', '));
