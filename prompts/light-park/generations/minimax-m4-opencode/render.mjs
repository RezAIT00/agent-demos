// Deterministic frame-by-frame capture of light-park.html -> light-park.mp4
// usage: node render.mjs [outFile] [supersample]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outFile = path.resolve(root, args[0] || 'light-park.mp4');
const ss = parseInt(args[1] || '2', 10);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
const pageFile = process.env.PAGE || 'light-park.html';
await page.goto(`http://127.0.0.1:${port}/${pageFile}?capture=1&ss=${ss}`, { waitUntil: 'load', timeout: 180000 });
try {
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });
} catch (e) {
  console.log('NOT READY');
  console.log(logs.join('\n'));
  await browser.close(); server.close(); process.exit(1);
}
const info = await page.evaluate(() => window.__info);
const gpu = await page.evaluate(() => window.__gpu);
console.log('gpu:', gpu);
console.log('info:', JSON.stringify(info));
const { w, h, fps, duration } = info;
const total = Math.round(fps * duration);

const ff = spawn('ffmpeg', [
  '-y', '-hide_banner', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0',
  '-vf', `scale=${w}:${h}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`,
  '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-preset', 'slow', '-crf', '16',
  '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', '-an', outFile,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((res, rej) => { ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))); ff.on('error', rej); });

const t0 = Date.now();
for (let i = 0; i < total; i++) {
  const t = i / fps;
  const data = await page.evaluate((tt) => { window.renderAt(tt); return document.getElementById('c').toDataURL('image/png'); }, t);
  const buf = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % 30 === 29 || i === total - 1) {
    const el = (Date.now() - t0) / 1000;
    console.log(`frame ${i + 1}/${total}  t=${t.toFixed(2)}s  elapsed ${el.toFixed(1)}s  (${(el / (i + 1) * 1000).toFixed(0)} ms/frame)`);
  }
}
ff.stdin.end();
await ffDone;
const renderSec = (Date.now() - t0) / 1000;
console.log(`rendered ${total} frames at ss=${ss} in ${renderSec.toFixed(1)}s -> ${outFile}`);
const errs = logs.filter((l) => !l.includes('404'));
if (errs.length) console.log('console:\n' + errs.slice(0, 30).join('\n'));
fs.writeFileSync(path.join(root, 'render-log.json'), JSON.stringify({ outFile, ss, gpu, info, frames: total, renderSeconds: Math.round(renderSec), ffmpeg: 'libx264 high crf16 preset slow yuv420p bt709 +faststart' }, null, 1));
await browser.close();
server.close();
