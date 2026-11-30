// Development stills.  node tools/shot.mjs '<json list of {n, t, cam:[px,py,pz,tx,ty,tz,fov]}>' [ss] [samples]
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openDiorama, grab, root } from './browser.mjs';

let spec = process.argv[2] || '[{"n":"main","t":0}]';
if (spec.endsWith('.json')) spec = readFileSync(spec, 'utf8');
const shots = JSON.parse(spec);
const ss = +(process.argv[3] || 1.5);
const samples = +(process.argv[4] || 6);

mkdirSync(join(root, 'work'), { recursive: true });
const t0 = Date.now();
const { browser, page, info, logs } = await openDiorama({ ss, samples });
console.log('GPU:', info.gpu);
console.log('guests:', info.guests, ' voxel faces:', info.faces, ' load', ((Date.now() - t0) / 1000).toFixed(1), 's');
const slow = Object.entries(info.timings).filter(([, v]) => v > 250).map(([k, v]) => `${k}:${v}`).join(' ');
console.log('slow build steps (ms):', slow || 'none');
for (const s of shots) {
  const cam = s.cam ? { pos: s.cam.slice(0, 3), target: s.cam.slice(3, 6), fov: s.cam[6] || 25 } : null;
  const a = Date.now();
  const png = await grab(page, s.t || 0, cam);
  writeFileSync(join(root, 'work', `${s.n}.png`), png);
  console.log(`work/${s.n}.png  ${Date.now() - a} ms`);
}
const noisy = logs.filter((l) => /error|warn/i.test(l));
if (noisy.length) console.log(noisy.slice(0, 12).join('\n'));
await browser.close();
