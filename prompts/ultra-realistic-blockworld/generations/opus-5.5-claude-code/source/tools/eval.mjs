// usage: node tools/eval.mjs out.png "query" "js to run after ready" [waitMs] [w] [h]
import { launch } from './browser.mjs';
const [out, q = '', js = '', wait = '4000', w = '1600', h = '900'] = process.argv.slice(2);
const { b, page } = await launch(+w, +h);
await page.goto(`http://localhost:43817/blockworld.html?${q}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
if (js) { const r = await page.evaluate(js); if (r !== undefined) console.log('eval:', JSON.stringify(r)); }
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
await b.close();
