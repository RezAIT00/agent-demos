// contact sheet: node tools/sheet.mjs <name> <t0> <t1> <step> [w] [samples] [cols]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { root, startServer, openPage } from './harness.mjs';
const [name, t0, t1, step, w = '270', samples = '2', cols = '6'] = process.argv.slice(2);
const dir = path.join(root, 'tmp', 'sheet-' + name);
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const { server, port } = await startServer();
const { page, close } = await openPage(port, `?render=1&w=${w}&ss=2&samples=${samples}`, { width: +w, height: Math.round(+w * 1.25) });
let n = 0;
try {
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  const stats = [];
  for (let t = +t0; t <= +t1 + 1e-6; t += +step) {
    const url = await page.evaluate(async (t) => { await window.renderAt(t); return document.getElementById('c').toDataURL('image/png'); }, t);
    fs.writeFileSync(path.join(dir, `f${String(n).padStart(3, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
    n++;
  }
} finally { await close(); server.close(); }
const rows = Math.ceil(n / +cols);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '4', '-i', path.join(dir, 'f%03d.png'), '-vf', `tile=${cols}x${rows}:padding=3:color=white`, '-frames:v', '1', path.join(root, 'shots', name + '.png')]);
console.log('sheet', name, n, 'frames', cols + 'x' + rows);
