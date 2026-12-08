// Render the soundtrack in node (the same module the page uses) for analysis.
// usage: node tools/audio.mjs [out.wav]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, isAbsolute } from 'node:path';
import { simulateStrike } from '../strike/lightning.js';
import { buildTimeMap } from '../strike/timemap.js';
import { GROUNDED, STORM } from '../strike/site.js';
import { renderAudio, toWav } from '../src/audio.js';
import { listenerFor } from '../src/listener.js';
import { ROOT } from './lib.mjs';

const arg = process.argv[2] || '.tmp/soundtrack.wav';
const out = isAbsolute(arg) ? arg : join(ROOT, arg);
mkdirSync(dirname(out), { recursive: true });
const sim = simulateStrike({ seed: STORM.seed, objects: GROUNDED, start: STORM.start, charge: STORM.charge, groundTarget: STORM.groundTarget });
const map = buildTimeMap(sim);
const t0 = Date.now();
const a = renderAudio({ sim, map, ...listenerFor() });
console.log(`rendered in ${Date.now() - t0} ms`, JSON.stringify(a.info));
writeFileSync(out, toWav(a.left, a.right));
console.log(out);
