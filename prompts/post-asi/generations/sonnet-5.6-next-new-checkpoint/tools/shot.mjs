// Development stills. Usage: node shot.mjs [t ...] [--cam name:az,el,dist,x,y,z ...] [--frame]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, grab, ROOT } from './browser.mjs';

const args = process.argv.slice(2);
const times = [], cams = [];
let frame = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--cam') { const [name, rest] = args[++i].split(':'); const [az, el, dist, x, y, z] = rest.split(',').map(Number); cams.push({ name, az, el, dist, target: [x, y, z] }); }
  else if (args[i] === '--frame') frame = true;
  else times.push(Number(args[i]));
}
const { browser, page, logs } = await open();
const errs = logs.filter((l) => /error|warn/i.test(l));
if (errs.length) console.log(errs.slice(0, 12).join('\n'));
if (frame) console.log(JSON.stringify(await page.evaluate(() => window.__frameReport())));
for (const t of times) {
  const t0 = Date.now();
  writeFileSync(join(ROOT, 'work', `t${t}.png`), await grab(page, t));
  console.log(`t=${t} -> work/t${t}.png (${Date.now() - t0} ms)`);
}
for (const c of cams) {
  await page.evaluate((c) => { window.__debugCam = c; }, c);
  writeFileSync(join(ROOT, 'work', `cam_${c.name}.png`), await grab(page, times[0] ?? 0));
  console.log(`cam ${c.name} -> work/cam_${c.name}.png`);
}
await browser.close();
