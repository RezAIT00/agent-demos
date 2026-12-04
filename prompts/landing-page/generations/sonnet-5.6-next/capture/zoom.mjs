// Detail crops at 2x for checking engraving, edges and type.
import { open, run, settle, here } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(here, '_review');
fs.mkdirSync(out, { recursive: true });
const theme = process.argv[2] || 'light';
const [x, y, w, h] = (process.argv[3] || '760,130,600,420').split(',').map(Number);
const name = process.argv[4] || `zoom-${theme}`;
const seconds = Number(process.argv[5] || 4);

const { browser, page } = await open({ width: 1440, height: 900, dsf: 2, query: `?capture&theme=${theme}` });
await run(page, seconds, 30);
await settle(page);
await page.screenshot({ path: path.join(out, `${name}.png`), clip: { x, y, width: w, height: h } });
await browser.close();
