// node framediff.mjs <f1,f2,...> [ss]
// With HISTORY=1 in the environment every frame from 0 up is rendered first, as framehash.mjs does.
// For frames whose hashes differ: how different are they really? Renders each frame with the build
// in build/before_pose and with the current one, in the same order, twice over (two browsers), and
// prints how many pixels differ and by how much: old against new, and old against old.
import { chromium } from 'playwright-core';
import { startServer, GPU_ARGS } from './server.mjs';

const frames = process.argv[2].split(',').map(Number);
const ss = process.argv[3] || '1';
let got = null;
const { server, base } = await startServer((u, body) => { got = body; });

async function render(html) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(240000);
  await page.goto(`${base}/${html}?render=1&ss=${ss}`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  const out = [];
  let next = 0;
  for (const f of frames) {
    if (process.env.HISTORY) for (; next < f; next++) await page.evaluate(t => window.renderAt(t), next / 60);
    next = f + 1;
    await page.evaluate(async t => {
      window.renderAt(t);
      const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      await fetch('/frame', { method: 'POST', body: px });
    }, f / 60);
    out.push(got);
  }
  await browser.close();
  return out;
}

function diff(a, b) {
  let n = 0, max = 0, sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    if (d) { n++; sum += d; if (d > max) max = d; }
  }
  return `${String(n).padStart(7)} px  max ${String(max).padStart(3)}  mean-of-changed ${(n ? sum / n : 0).toFixed(1)}`;
}

try {
  const a = await render('build/before_pose/ouroboros.html');
  const b = await render('ouroboros.html');
  const a2 = await render('build/before_pose/ouroboros.html');
  frames.forEach((f, i) => console.log(`f${String(f).padStart(4)}  old/new ${diff(a[i], b[i])}   |  old/old ${diff(a[i], a2[i])}`));
} finally {
  server.close();
}
