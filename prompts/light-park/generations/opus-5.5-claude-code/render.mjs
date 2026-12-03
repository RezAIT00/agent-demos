// Deterministic frame capture: drives window.captureFrame(t) in Edge (GPU) and pipes PNGs to ffmpeg.
// usage: node render.mjs stills <outdir> t1 t2 ...      |  node render.mjs video <out.mp4>
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const [mode = 'stills', out = '_dev', ...rest] = process.argv.slice(2);
const SS = process.env.SS || '2';

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/light-park.html';
  const f = path.join(DIR, p);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const port = 40000 + Math.floor(Math.random() * 9000);
await new Promise(r => server.listen(port, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text().slice(0, 400)); });
let pageErr = null;
page.on('pageerror', e => { pageErr = e; console.log('[pageerror]', e.stack || e.message); });
const T0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/light-park.html?capture=1&ss=${SS}${process.env.QX || ''}`);
for (let i = 0; i < 3000; i++) { if (pageErr) { await browser.close(); server.close(); process.exit(3); } if (await page.evaluate(() => window.__ready === true)) break; await new Promise(r => setTimeout(r, 100)); }
const info = await page.evaluate(() => ({ gpu: window.__gpu, stats: window.__stats }));
console.log('GPU:', info.gpu, '| stats:', JSON.stringify(info.stats), '| load', ((Date.now() - T0) / 1000).toFixed(1) + 's');
if (/swiftshader/i.test(info.gpu)) { console.error('SwiftShader detected - aborting'); process.exit(2); }

const grab = async (t) => {
  const url = await page.evaluate((tt) => window.captureFrame(tt), t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};
if (mode === 'stills') {
  fs.mkdirSync(path.resolve(DIR, out), { recursive: true });
  for (const ts of rest) {
    const t0 = Date.now();
    const buf = await grab(parseFloat(ts));
    const f = path.resolve(DIR, out, `t${parseFloat(ts).toFixed(2).padStart(5, '0')}.png`);
    fs.writeFileSync(f, buf);
    console.log('wrote', f, (Date.now() - t0) + 'ms');
  }
} else {
  const N = 420;
  const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'png', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-r', '30', '-movflags', '+faststart', '-an', path.resolve(DIR, out)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const tStart = Date.now();
  for (let i = 0; i < N; i++) {
    const buf = await grab(i / 30);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log('video done in', ((Date.now() - tStart) / 1000).toFixed(1) + 's');
}
await browser.close();
server.close();
