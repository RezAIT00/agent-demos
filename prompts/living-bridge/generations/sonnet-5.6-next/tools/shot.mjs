// Dev tool: render a few test frames to work/. Usage: node shot.mjs 0.5,3,7 [tag] [extraQuery]
import fs from 'node:fs';
import path from 'node:path';
import { openPage, frameAt, ROOT } from './common.mjs';

const times = (process.argv[2] || '0').split(',').map(Number);
const tag = process.argv[3] || 'shot';
const extra = process.argv[4] || '';
const { page, errors, close } = await openPage({ query: '?render=1' + extra });
for (const t of times) {
  const s = Date.now();
  const png = await frameAt(page, t);
  const file = path.join(ROOT, 'work', `${tag}_${t.toFixed(2).replace('.', '_')}.png`);
  fs.writeFileSync(file, png);
  const stats = await page.evaluate(() => window.__stats ? JSON.stringify(window.__stats) : '');
  console.log(`t=${t} -> ${file} (${Date.now() - s} ms) ${stats}`);
}
if (errors.length) console.log(`${errors.length} console errors/warnings; first: ${errors[0].slice(0, 3000)}`);
await close();
