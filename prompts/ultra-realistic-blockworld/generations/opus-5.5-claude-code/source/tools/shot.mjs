// usage: node tools/shot.mjs out.png "query" [waitMs] [w] [h]
import { launch } from './browser.mjs';
const [out, q = '', wait = '4000', w = '1600', h = '900'] = process.argv.slice(2);
const { b, page } = await launch(+w, +h);
const t0 = Date.now();
await page.goto(`http://localhost:43817/blockworld.html?${q}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
console.log('ready in', Date.now() - t0, 'ms');
await page.waitForTimeout(+wait);
const info = await page.evaluate(() => { const gl = R.r.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return { gpu: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), calls: R.r.info.render.calls, tris: R.r.info.render.triangles, fps: window.__fps }; });
console.log(JSON.stringify(info));
await page.screenshot({ path: out });
await b.close();
