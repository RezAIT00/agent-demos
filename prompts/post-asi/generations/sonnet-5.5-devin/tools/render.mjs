// Deterministic frame-by-frame capture of post-asi.html through window.renderAt(t) -> ffmpeg (H.264 High, yuv420p)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve('.');
const FPS = 30, N = 480, SS = process.argv[2] || '2', out = process.argv[3] || 'post-asi.mp4', from = +(process.argv[4] || 0), to = +(process.argv[5] || N);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', (e.stack || e.message).slice(0, 600)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**', route => { const rel = route.request().url().split('three@0.187.0/')[1].split('?')[0]; const f = path.join(root, 'node_modules/three', rel); fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : route.abort(); });
await page.goto(pathToFileURL(path.join(root, 'post-asi.html')).href + '?render=1&ss=' + SS);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 });
const gpu = await page.evaluate(() => { const gl = document.querySelector('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); });
console.log('GPU renderer:', gpu);
if (/swiftshader/i.test(gpu)) throw new Error('software renderer detected');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-r', String(FPS),
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now();
for (let i = from; i < to; i++) {
  const data = await page.evaluate(i => { window.renderAt(i / 30); return document.querySelector('canvas').toDataURL('image/png'); }, i);
  const buf = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (i % 24 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
ff.stdin.end(); await new Promise(r => ff.on('close', r));
console.log('done in', ((Date.now() - t0) / 1000).toFixed(0), 's');
await browser.close();
