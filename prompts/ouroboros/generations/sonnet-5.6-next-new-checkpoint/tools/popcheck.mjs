// node popcheck.mjs [first last] : renders every frame (ss=1) and looks for sudden jumps.
// Metric per frame: mean absolute difference to the previous frame, and the worst 20x20 block.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, GPU_ARGS, ROOT } from './server.mjs';

const first = Number(process.argv[2] ?? 0), last = Number(process.argv[3] ?? 1800);
const { server, base } = await startServer(() => {});
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
const page = await browser.newPage();
page.setDefaultTimeout(240000);
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`${base}/ouroboros.html?render=1&ss=1`);
await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
await page.evaluate(() => window.ready);
await page.evaluate(() => {
  const W = 480, H = 270, c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true });
  let prev = null;
  window.__step = t => {
    window.renderAt(t);
    g.drawImage(document.querySelector('canvas'), 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    let mean = 0, worst = 0, wx = 0, wy = 0;
    if (prev) {
      const bw = 24, bh = 15, blocks = new Float64Array(bw * bh);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const e = (Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2])) / 3;
        mean += e; blocks[Math.floor(y / 18) * bw + Math.floor(x / 20)] += e;
      }
      mean /= W * H;
      for (let b = 0; b < blocks.length; b++) if (blocks[b] > worst) { worst = blocks[b]; wx = b % bw; wy = Math.floor(b / bw); }
      worst /= 360;
    }
    prev = d;
    return [mean, worst, wx, wy];
  };
});
const rows = [];
const t0 = Date.now();
for (let f = first - 1; f < last; f++) {
  const r = await page.evaluate(f => window.__step((((f % 1800) + 1800) % 1800) / 60), f);
  if (f >= first) rows.push([f, ...r]);
}
console.log('rendered', rows.length, 'frames in', ((Date.now() - t0) / 1000).toFixed(0), 's');
fs.writeFileSync(path.join(ROOT, 'build', `pops_${first}_${last}.json`), JSON.stringify(rows));
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const flag = [];
for (let i = 0; i < rows.length; i++) {
  const around = rows.slice(Math.max(0, i - 8), i + 9).filter((_, j) => j !== Math.min(i, 8));
  const rm = rows[i][1] / (med(around.map(r => r[1])) + 0.25), rw = rows[i][2] / (med(around.map(r => r[2])) + 3);
  if (rm > 1.45 || rw > 1.8) flag.push(`f${rows[i][0]} t=${(rows[i][0] / 60).toFixed(3)} mean=${rows[i][1].toFixed(2)} x${rm.toFixed(2)} block=${rows[i][2].toFixed(1)} x${rw.toFixed(2)} @(${rows[i][3]},${rows[i][4]})`);
}
console.log(flag.length, 'suspect frames'); console.log(flag.slice(0, 120).join('\n'));
await browser.close(); server.close();
