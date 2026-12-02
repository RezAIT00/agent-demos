import { runAll } from './sim_test.mjs';
import { REC, M_FEED } from '../src/machine.js';
import { DT } from '../src/physics.js';
const { M } = runAll(); const N = M.N, step = REC * DT; const bins = {};
const zone = (x,y,z) => { const r = Math.hypot(x,z); if (r < 0.34 && y >= 2.035) return 'inside hopper bowl'; if (r < 0.215 && y > 1.4) return 'turret housing'; return 'open air r=' + r.toFixed(2) + ' y=' + y.toFixed(2); };
for (let f = 0; f < 45/step; f += 4) for (let i = 1; i < N; i++) { if (M.mode[f*N+i] !== M_FEED) continue; for (let j = 1; j < N; j++) { if (i === j || (M.mode[f*N+j] === M_FEED && j < i)) continue; const o=(f*N+i)*3,q=(f*N+j)*3; const d = Math.hypot(M.pos[o]-M.pos[q], M.pos[o+1]-M.pos[q+1], M.pos[o+2]-M.pos[q+2]); if (d < 0.05) { let k = zone(M.pos[o],M.pos[o+1],M.pos[o+2]); if (k.startsWith('open')) k = 'open: ' + k; bins[k] = (bins[k]||0)+1; } } }
console.log(Object.entries(bins).sort((a,b)=>b[1]-a[1]).slice(0,8));
