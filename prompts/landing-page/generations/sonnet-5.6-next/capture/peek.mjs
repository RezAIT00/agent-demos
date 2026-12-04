// Quick design review shots into capture/_review/.
import { open, run, settle, here, gpuName } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(here, '_review');
fs.mkdirSync(out, { recursive: true });

const [width, height] = (process.argv[2] || '1440x900').split('x').map(Number);
const tag = process.argv[3] || '';

const { browser, page } = await open({ width, height });
console.log(await gpuName(page));
const shot = async (name) => { await settle(page); await page.screenshot({ path: path.join(out, `${tag}${name}.png`) }); console.log('shot', name); };

await run(page, 0.5, 30);
await shot('01-intro');
await run(page, 0.8, 30);
await shot('02-unfold');
await run(page, 3.2, 30);
await shot('03-light');
await page.keyboard.press('t');
await run(page, 0.8, 60);
await shot('04-wave');
await run(page, 2.6, 60);
await shot('05-dark');
await browser.close();
