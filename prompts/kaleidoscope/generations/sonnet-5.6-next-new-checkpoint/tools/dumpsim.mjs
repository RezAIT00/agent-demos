// The tumbling as the browser computes it (Chromium's maths library rounds differently from Node's,
// and a tumbling pile is chaotic). The camera search tools read this dump.  -> .tmp/sim_edge.json
import { launch, ROOT } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
const read = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').replace(/^export\s+/gm, '').replace(/^import\s+.*$/gm, '');
const { page, close } = await launch();
try {
  await page.goto('about:blank');
  const out = await page.evaluate((code) => {
    const sim = new Function(code + 'return simulate(SIM.seed, makeTrack(ROLL_KEYS), makeTrack(CELL_KEYS));')();
    const f = new Float32Array(sim.data);
    let s = '';
    const bytes = new Uint8Array(f.buffer);
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { N: sim.N, nrec: sim.nrec, s0: sim.s0, rate: sim.rate, data: btoa(s) };
  }, read('util.js') + read('sim.js'));
  fs.writeFileSync(path.join(ROOT, '.tmp', 'sim_edge.json'), JSON.stringify(out));
  console.log('dumped', out.N, 'bodies', out.nrec, 'records');
} finally {
  await close();
}
