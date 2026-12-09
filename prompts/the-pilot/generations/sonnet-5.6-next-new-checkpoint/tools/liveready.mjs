// cold start of the live page in a brand-new browser profile
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, launch } from './common.mjs';
fs.rmSync(path.join(ROOT, 'tmp', 'cold-profile'), { recursive: true, force: true });
const { server, base } = await startServer(async () => {});
const { ctx, page, errors } = await launch('cold-profile');
const t0 = Date.now();
await page.goto(base + '/the-pilot.html', { waitUntil: 'load' });
await page.waitForFunction(() => document.getElementById('play').classList.contains('on'), null, { timeout: 120000 });
console.log('play button after', (Date.now() - t0) / 1000, 's', JSON.stringify(await page.evaluate(() => window.__live.marks)), errors.slice(0, 3));
await ctx.close();
server.close();
