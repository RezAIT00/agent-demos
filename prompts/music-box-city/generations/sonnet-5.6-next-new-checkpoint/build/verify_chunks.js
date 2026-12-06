// Which video chunks does an edit reach? Renders every 10th frame (and the first 30)
// with the old and the new page and compares pixels.   node verify_chunks.js old.html
const crypto = require('crypto');
const { chromium } = require('playwright-core');
const { serve, CHROME } = require('./lib');

const FRAMES = [];
for (let f = 0; f < 2700; f++) if (f < 30 || f % 10 === 0 || f === 2699) FRAMES.push(f);

(async () => {
  const { server, port } = await serve();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle'] });
  const run = async url => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(`http://127.0.0.1:${port}/${url}?render=1`, { timeout: 240000, waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
    await page.evaluate(() => window.ready);
    const out = [];
    for (const f of FRAMES) {
      const h = await page.evaluate(f => {
        window.renderAt(f / 60);
        const gl = window.__mbc.pipeline.r.getContext();
        window.__mbc.pipeline.r.setRenderTarget(null);
        const px = window.__px || (window.__px = new Uint8Array(1920 * 1080 * 4));
        gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const w = new Uint32Array(px.buffer);
        let a = 2166136261 >>> 0, b = 0;
        for (let i = 0; i < w.length; i++) { a = Math.imul(a ^ w[i], 16777619) >>> 0; b = (Math.imul(b, 31) + w[i]) >>> 0; }
        return a + ':' + b;
      }, f);
      out.push(h);
    }
    await page.close();
    return out;
  };
  const before = await run('build/' + process.argv[2]);
  const after = await run('music-box-city.html');
  await browser.close();
  server.close();
  const changed = FRAMES.filter((f, i) => before[i] !== after[i]);
  const byChunk = {};
  for (const f of changed) (byChunk[Math.floor(f / 300) * 300] ||= []).push(f);
  console.log('sampled', FRAMES.length, 'frames; changed', changed.length);
  for (let c = 0; c < 2700; c += 300) {
    const l = byChunk[c] || [];
    console.log('chunk', c, l.length ? `changed in ${l.length} samples, frames ${l[0]}..${l[l.length - 1]}` : 'identical');
  }
})().catch(e => { console.error(e); process.exit(1); });
