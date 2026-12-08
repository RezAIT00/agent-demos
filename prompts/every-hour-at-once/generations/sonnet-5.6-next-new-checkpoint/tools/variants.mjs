// Debugging aid: render one moment several times with parts of the renderer switched off.
//   node tools/variants.mjs <t>
import fs from 'node:fs';
import path from 'node:path';
import { open, ROOT } from './browser.mjs';

const t = +(process.argv[2] || 0);
const OUT = path.join(ROOT, '.tmp', 'variants');
fs.mkdirSync(OUT, { recursive: true });
const { page, close } = await open({ query: '?render=1&w=960&h=540&ss=1.5', width: 960, height: 540, profile: 'profile-var', quiet: true });
await page.evaluate(() => window.ready.then(() => 1));
const variants = {
  base: () => {},
  nolamps: () => { const p = window.__app.pipeline; p.lampScene.visible = false; p.glowScene.visible = false; },
  nossr: () => { window.__app.pipeline.q.ssrSteps = 0; },
  nonear: () => { const p = window.__app.pipeline; p._nearShadows = () => {}; },
};
const shots = [];
for (const [name, fn] of Object.entries(variants)) {
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => window.ready.then(() => 1));
  await page.evaluate(fn);
  const url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/jpeg', 0.92); }, t);
  const file = path.join(OUT, name + '.jpg');
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  shots.push(file);
  console.log(name);
}
await close();
