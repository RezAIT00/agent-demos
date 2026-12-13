// Dev helper: node shot.mjs <out-prefix> <size> <t1,t2,...> [extra query]   → PNG stills via headless Edge (real GPU)
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = fileURLToPath(new URL('./', import.meta.url));
const prefix = process.argv[2] || 'test/shot', size = +(process.argv[3] || 1080), times = (process.argv[4] || '0').split(',').map(Number), extra = process.argv[5] || '';
await mkdir(root + prefix.split('/').slice(0, -1).join('/'), { recursive: true }).catch(() => { });
const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/china-night.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(root + 'china-night.html')); return; }
  res.writeHead(404).end();
});
server.listen(40000 + Math.floor(Math.random() * 9000), '127.0.0.1'); await once(server, 'listening');
const port = server.address().port;
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--no-proxy-server'] });
try {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.stack || e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('BROWSER', m.text().slice(0, 1500)); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/china-night.html?render=1&size=${size}${extra ? '&' + extra : ''}`, { timeout: 120000, waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.renderAt === 'function', {}, { timeout: 120000 });
  const info = await page.evaluate(() => { const gl = document.querySelector('canvas').getContext('webgl2'); const d = gl.getExtension('WEBGL_debug_renderer_info'); return { gpu: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?', scene: window.sceneInfo() }; });
  console.log(JSON.stringify(info), 'load ms', Date.now() - t0);
  for (const t of times) {
    const t1 = Date.now();
    const data = await page.evaluate(tt => { window.renderAt(tt); return document.querySelector('canvas').toDataURL('image/png'); }, t);
    const file = `${prefix}-t${String(t).replace('.', '_')}.png`;
    await writeFile(root + file, Buffer.from(data.split(',')[1], 'base64'));
    console.log('wrote', file, Date.now() - t1, 'ms');
  }
} finally { await browser.close(); server.close(); }
