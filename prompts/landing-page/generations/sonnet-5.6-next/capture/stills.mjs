// Final stills: light, dark and a mid-wave frame, 1440x900 at 2x on the GPU.
import { open, run, settle, gpuName, root } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(root, 'stills');
fs.mkdirSync(out, { recursive: true });
const { browser, page, logs } = await open({ width: 1440, height: 900, dsf: 2 });
console.log('renderer:', await gpuName(page));
const shot = async (name) => {
  await settle(page);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log('wrote stills/' + name + '.png');
};
const step = (n) => page.evaluate((k) => { for (let i = 0; i < k; i++) window.__sidera.step(1 / 60); }, n);

await run(page, 4.6, 60);
await shot('light');

await page.keyboard.press('t');
await step(Math.round(0.85 * 60));
await shot('transition');

await step(Math.round(3.4 * 60));
await shot('dark');

const problems = logs.filter((l) => /^(error|pageerror|warning)/.test(l));
console.log('console problems:', problems.length ? problems : 'none');
await browser.close();
