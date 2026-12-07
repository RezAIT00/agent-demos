// node framehash.mjs <html> <out.txt> [ss] [every]
// Hashes the pixels of renderAt(f / 60) for every [every]th frame of a build, so two builds can be
// compared frame by frame before deciding which capture chunks have to be rendered again.
// <html> is a path inside the project folder, e.g. ouroboros.html
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, GPU_ARGS } from './server.mjs';

const [html, out, ss = '1', every = '1'] = process.argv.slice(2);
const { server, base } = await startServer(() => {});
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(240000);
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`${base}/${html}?render=1&ss=${ss}`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  const rows = [];
  const t0 = Date.now();
  for (let f = 0; f < 1800; f += Number(every)) {
    rows.push(`${f} ` + await page.evaluate(t => {
      window.renderAt(t);
      const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const w = new Uint32Array(px.buffer);
      let a = 0x811c9dc5, b = 0x01000193;
      for (let i = 0; i < w.length; i++) { a = Math.imul(a ^ w[i], 0x01000193); b = Math.imul(b ^ w[i], 0x5bd1e995) ^ (b >>> 13); }
      return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
    }, f / 60));
  }
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, rows.join('\n') + '\n');
  console.log(`${html}: ${rows.length} frames hashed in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${out}`);
} finally {
  await browser.close();
  server.close();
}
