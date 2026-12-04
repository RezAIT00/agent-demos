// Contact sheet of the entrance or of a theme wave: node sheet.mjs intro|wave|dawn
import { open, settle, here } from './lib.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const mode = process.argv[2] || 'intro';
const out = path.join(here, '_review');
const dir = path.join(out, `sheet-${mode}`);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

const times = mode === 'intro'
  ? [0.0, 0.35, 0.65, 0.95, 1.25, 1.55, 1.95, 2.45, 3.2]
  : [0.04, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.45, 1.75];

const { browser, page } = await open({ width: 1280, height: 720, dsf: 1, query: mode === 'dawn' ? '?capture&theme=dark' : '?capture' });
let now = 0;
const advanceTo = async (t) => {
  const n = Math.round((t - now) * 60);
  await page.evaluate((k) => { for (let i = 0; i < k; i++) window.__sidera.step(1 / 60); }, n);
  now = t;
};
if (mode !== 'intro') {
  await page.evaluate(() => window.__sidera.run(4, 30));
  await page.keyboard.press('t');
}
for (const [i, t] of times.entries()) {
  await advanceTo(t);
  await settle(page);
  await page.screenshot({ path: path.join(dir, `f${i}.png`) });
}
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, 'f%d.png'), '-vf', 'scale=640:360,tile=3x3:padding=6:color=0x777777', '-frames:v', '1', path.join(out, `sheet-${mode}.png`)]);
console.log('wrote', path.join(out, `sheet-${mode}.png`));
