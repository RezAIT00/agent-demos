// debug harness: autostart, then run a JS snippet file in page context and print result
import { launch } from './browser.mjs';
import fs from 'fs';
const [file, q = 'autostart=survival', shot] = process.argv.slice(2);
const { b, page } = await launch(1600, 900);
await page.goto(`http://localhost:43817/blockworld.html?${q}`);
await page.waitForFunction(() => window.__ready && (G.started || !location.search.includes('autostart')), null, { timeout: 180000 });
await page.evaluate(() => { window.__nolock = true; });
await page.waitForTimeout(1000);
const code = fs.readFileSync(file, 'utf8');
const r = await page.evaluate(`(async () => { ${code} })()`);
console.log(JSON.stringify(r, null, 1));
if (shot) await page.screenshot({ path: shot });
await b.close();
