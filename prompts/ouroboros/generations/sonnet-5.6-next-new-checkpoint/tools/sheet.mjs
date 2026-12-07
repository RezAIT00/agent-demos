// node sheet.mjs <t1,t2,...|start:end:step> <out.png> [cols] : renders the times and tiles them
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { startServer, GPU_ARGS, grab, ROOT } from './server.mjs';

let times;
const spec = process.argv[2];
if (spec.includes(':')) {
  const [a, b, s] = spec.split(':').map(Number);
  times = []; for (let t = a; t < b - 1e-6; t += s) times.push(Math.round(t * 1000) / 1000);
} else times = spec.split(',').map(Number);
const out = path.resolve(process.argv[3] || path.join(ROOT, 'build', 'sheet.png'));
const cols = Number(process.argv[4] || 5);
const dir = path.join(ROOT, 'build', 'tiles');
fs.mkdirSync(dir, { recursive: true });
const buffers = new Map();
const { server, base } = await startServer((u, body) => { buffers.set(u.searchParams.get('name'), body); });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.setDefaultTimeout(240000);
const logs = [];
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
try {
  await page.goto(`${base}/ouroboros.html?render=1&ss=1`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  const files = [];
  const ms = [];
  for (let i = 0; i < times.length; i++) {
    const t0 = Date.now();
    await page.evaluate(t => { window.renderAt(t); const gl = document.querySelector('canvas').getContext('webgl2'); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, times[i]);
    ms.push(Date.now() - t0);
    await grab(page, 'f' + i);
    const png = path.join(dir, 'f' + String(i).padStart(3, '0') + '.png');
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-threads', '8', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-i', '-', '-vf', 'vflip,scale=480:270:flags=lanczos,format=rgb24', '-frames:v', '1', png], { input: buffers.get('f' + i), maxBuffer: 1 << 28 });
    buffers.delete('f' + i);
    files.push(png);
  }
  const rows = Math.ceil(files.length / cols);
  const args = ['-v', 'error', '-y', '-threads', '8'];
  files.forEach(f => args.push('-i', f));
  const fc = files.map((_, i) => `[${i}]`).join('') + `xstack=inputs=${files.length}:fill=black:layout=` + files.map((_, i) => `${(i % cols) * 480}_${Math.floor(i / cols) * 270}`).join('|');
  const r = spawnSync('ffmpeg', [...args, '-filter_complex', fc, '-frames:v', '1', out]);
  if (r.status) console.log(String(r.stderr));
  console.log(out, rows, 'rows; ms per frame:', ms.join(' '));
} catch (e) { console.log('ERROR', e.message); }
finally {
  const bad = logs.filter(l => !l.includes('GPU stall') && !l.includes('404') && !l.includes('warning X'));
  if (bad.length) console.log(bad.slice(0, 20).join('\n').slice(0, 3000));
  await browser.close(); server.close();
}
