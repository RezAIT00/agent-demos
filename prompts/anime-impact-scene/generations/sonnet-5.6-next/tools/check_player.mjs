// Opens index.html as a viewer would (not in render mode), reports errors,
// and times a spread of frames.  node tools/check_player.mjs
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
});
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction('window.ready === true', null, { timeout: 30000 });
await page.click('#play');
await page.waitForTimeout(2500);
const label = await page.textContent('#lbl');
await page.click('#play');
const timing = await page.evaluate(() => {
  const gl = document.getElementById('view').getContext('webgl2');
  const px = new Uint8Array(4);
  const times = [];
  for (let f = 0; f < window.TOTAL_FRAMES; f += 17) {
    const t0 = performance.now();
    window.renderFrame(f);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { median: times[times.length >> 1], p90: times[Math.floor(times.length * .9)] };
});
// the same frame rendered twice should match (the film is a pure function of the frame number)
const same = await page.evaluate(() => {
  const view = document.getElementById('view');
  const probe = new OffscreenCanvas(1920, 1080).getContext('2d', { willReadFrequently: true });
  const pixels = f => { window.renderFrame(f); probe.drawImage(view, 0, 0); return probe.getImageData(0, 0, 1920, 1080).data; };
  return [60, 250, 475, 505, 640, 700, 800, 930].map(f => {
    const a = pixels(f); pixels((f + 311) % window.TOTAL_FRAMES); const b = pixels(f);
    let sum = 0, off = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > 12) off++; }
    return [f, sum / a.length, 100 * off / a.length];
  });
});
console.log('player label after 2.5 s of playback:', label);
console.log('ms per frame  median', timing.median.toFixed(0), ' p90', timing.p90.toFixed(0));
console.log('repeat render   frame  mean diff (0-255)  % of values off by more than 12');
for (const [f, mean, off] of same) console.log('               ', String(f).padStart(5), mean.toFixed(4).padStart(12), off.toFixed(4).padStart(16));
console.log('errors:', errors.length ? errors.join('\n') : 'none');
await browser.close();
