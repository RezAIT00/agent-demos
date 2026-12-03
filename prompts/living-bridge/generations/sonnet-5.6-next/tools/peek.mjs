// Dev tool: render frames with a camera override. Usage: node peek.mjs t tag '{"pos":[..],"target":[..],"fov":40,"aperture":0}'
import fs from 'node:fs';
import path from 'node:path';
import { openPage, frameAt, ROOT } from './common.mjs';
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const { page, errors, close } = await openPage({ query: '?render=1' + (process.argv[3] || ''), quiet: true });
for (const j of jobs) {
  await page.evaluate(o => { window.__camOverride = o; }, j.cam || null);
  const png = await frameAt(page, j.t);
  fs.writeFileSync(path.join(ROOT, 'work', j.name + '.png'), png);
  console.log(j.name);
}
if (errors.length) console.log(errors.length + ' errors; first: ' + errors[0].slice(0, 2000));
await close();
