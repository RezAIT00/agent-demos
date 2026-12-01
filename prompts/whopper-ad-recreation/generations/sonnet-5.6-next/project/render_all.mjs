// Render every frame in a few chunks (one browser session per chunk keeps memory low).
//   node render_all.mjs [--out ../render/frames]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf('--out');
const out = i > 0 ? process.argv[i + 1] : '../render/frames';
const CHUNKS = ['0-134', '135-239', '240-345', '346-435', '436-510', '511-578', '579-658', '659-721'];
const t0 = Date.now();
for (const c of CHUNKS) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(here, 'render.mjs'), '--frames', c, '--out', out], { cwd: here, encoding: 'utf8', maxBuffer: 1 << 26 });
  const log = (r.stdout || '') + (r.stderr || '');
  const bad = log.split('\n').filter((l) => /error|Error|blocked external/.test(l));
  console.log(`chunk ${c}: exit ${r.status}  ${((Date.now() - t) / 1000).toFixed(0)} s`);
  for (const l of bad.slice(0, 8)) console.log('   ' + l.trim());
  if (r.status !== 0) { console.log(log.slice(-3000)); process.exit(1); }
}
console.log(`all frames done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
