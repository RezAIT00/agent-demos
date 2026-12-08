// print the film camera in wedge coordinates at given times
import { filmPose } from '../src/flight.js';
for (const t of process.argv[2].split(',').map(Number)) {
  const p = filmPose(t);
  const f = (u) => { const k = Math.floor((u + 7.5) / 15); return `k${((k % 24) + 24) % 24} ${(u - k * 15).toFixed(2)}`; };
  console.log(t, 'cam', f(p.cu), p.cr.toFixed(1), p.cy.toFixed(1), ' tgt', f(p.tu), p.tr.toFixed(1), p.ty.toFixed(1));
}
