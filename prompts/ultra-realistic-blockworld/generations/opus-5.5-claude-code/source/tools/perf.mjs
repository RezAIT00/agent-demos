import { launch } from './browser.mjs';
const [q = '', w = '1920', h = '1080'] = process.argv.slice(2);
const { b, page } = await launch(+w, +h);
await page.goto(`http://localhost:43817/blockworld.html?${q}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
for (let i = 0; i < 4; i++) { await page.waitForTimeout(2500); console.log(await page.evaluate(() => JSON.stringify({ fps: window.__fps?.toFixed(1), pending: W.pending(), chunks: W.chunks.size, calls: R.r.info.render.calls }))); }
// GPU time per pass via finish timing
const t = await page.evaluate(async () => { const gl = R.r.getContext(); const out = {}; const t0 = performance.now(); for (let i = 0; i < 10; i++) { R.render(0.016); } gl.finish(); out.frameMs = (performance.now() - t0) / 10; return out; });
console.log(JSON.stringify(t));
await b.close();
