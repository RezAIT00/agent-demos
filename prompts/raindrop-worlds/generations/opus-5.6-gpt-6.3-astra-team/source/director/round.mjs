// One review round from the worlds' published .blend files (or final/<w>.blend with --final-blends). Two jobs at a time, one per lane.
//   node director/round.mjs --n 1 --what tiles   [--worlds eye,window] [--res 50] [--spp 48]   60 tile frames -> renders/r1/f_####.png
//   node director/round.mjs --n 1 --what joins                                                  X-6..X+6 (own side only)  -> renders/r1
//   node director/round.mjs --n 1 --what motion  [--step 2] [--res 25] [--spp 12]               whole range -> renders/r1m
//   node director/round.mjs --n 1 --what plates  [--res 50] [--spp 32]                          plates/<world>
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const R = '{{FOLDER}}', arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const n = arg('--n', '1'), what = arg('--what', 'tiles'), RANGE = { window: [1, 135], insideout: [136, 420], seawall: [421, 690], dewstring: [691, 960], frozenrain: [961, 1260], kaleido: [1261, 1470], eye: [1471, 1800] };
const worlds = arg('--worlds', Object.keys(RANGE).join(',')).split(','), fin = process.argv.includes('--final-blends');
const sec = Array.from({ length: 60 }, (_, s) => s * 30 + 16), jobs = [];
for (const w of worlds) {
  const [a, b] = RANGE[w], blend = fin ? ['--blend', `${R}/final/${w}.blend`] : []; let ex;
  if (what === 'tiles') ex = ['--frames', sec.filter((f) => f >= a && f <= b).join(','), '--outdir', `${R}/renders/r${n}`, '--res-pct', arg('--res', '50'), '--spp', arg('--spp', '48')];
  if (what === 'joins') ex = ['--frames', [0, 1, 2, 3, 4, 5, 6].map((i) => a + i).concat([5, 4, 3, 2, 1, 0].map((i) => b - i)).join(','), '--outdir', `${R}/renders/r${n}j`, '--res-pct', arg('--res', '50'), '--spp', arg('--spp', '32')];
  if (what === 'motion') ex = ['--range', `${a}-${b}`, '--step', arg('--step', '2'), '--outdir', `${R}/renders/r${n}m`, '--res-pct', arg('--res', '25'), '--spp', arg('--spp', '12'), '--resume'];
  if (what === 'plates') ex = ['--plates', '--res-pct', arg('--res', '50'), '--spp', arg('--spp', '32')];
  jobs.push([w, [w, ...blend, ...ex]]);
}
const lane = async (q) => { for (let j; (j = jobs.shift());) { const t = Date.now(); let last = ''; await new Promise((r) => { const c = spawn('node', [`${R}/shared/r.mjs`, j[0], '--queue', q, ...j[1].slice(1)], { windowsHide: true }); const e = (d) => { const m = String(d).match(/(SUMMARY[^\n]*|FAILED[^\n]*|Error[^\n]*|TIME CAP[^\n]*|NO [A-Z][^\n]*)/g); if (m) last += m.join(' | ') + ' '; }; c.stdout.on('data', e); c.stderr.on('data', e); c.on('close', (x) => { console.log(new Date().toTimeString().slice(0, 8), what, j[0], 'exit', x, `${Math.round((Date.now() - t) / 1000)}s`, last.slice(0, 400)); r(); }); }); } };
await Promise.all([lane('rain-a'), lane('rain-b')]); console.log('ROUND', n, what, 'DONE');
