// node shot.mjs <outdir> <t1,t2,...> [samples] [ss]  -> PNG stills + timings
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { startServer, GPU_ARGS, grab, ROOT } from './server.mjs';

const outdir = path.resolve(process.argv[2] || path.join(ROOT, 'build', 'shots'));
const times = (process.argv[3] || '0').split(',').map(Number);
const samples = Number(process.argv[4] || 0);
const ss = process.argv[5] || '1';
fs.mkdirSync(outdir, { recursive: true });

const buffers = new Map();
const { server, base } = await startServer((u, body) => { buffers.set(u.searchParams.get('name'), body); });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.setDefaultTimeout(240000);
const logs = [];
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', e => logs.push('[pageerror] ' + e.message + '\n' + e.stack));
try {
  const t0 = Date.now();
  await page.goto(`${base}/ouroboros.html?render=1&ss=${ss}`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  console.log('ready in', (Date.now() - t0) / 1000, 's', JSON.stringify(await page.evaluate(() => window.__buildTimes)));
  for (const t of times) {
    const t1 = Date.now();
    const n = await page.evaluate(([t, s]) => { const gl = document.querySelector('canvas').getContext('webgl2'); const px = new Uint8Array(4); const r = s ? (window.__renderN || (() => window.renderAt(t)))(t, s) : window.renderAt(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return r; }, [t, samples]);
    const ms = Date.now() - t1;
    const name = 't' + t.toFixed(3).padStart(7, '0');
    await grab(page, name);
    const raw = buffers.get(name);
    const png = path.join(outdir, name + '.png');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-threads', '8', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-i', '-', '-vf', 'vflip,format=rgb24', '-frames:v', '1', png], { input: raw, maxBuffer: 1 << 28 });
    if (r.status) console.log(String(r.stderr));
    console.log(name, ms, 'ms');
  }
} catch (e) {
  console.log('ERROR', e.message);
} finally {
  const bad = logs.filter(l => !l.includes('GPU stall'));
  if (bad.length) console.log(bad.slice(0, 40).join('\n').slice(0, 6000));
  await browser.close();
  server.close();
}
