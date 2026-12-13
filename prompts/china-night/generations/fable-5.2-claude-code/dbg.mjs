// Dev helper: node dbg.mjs <out.png> <size> <query> <js-file-or-inline>  – evaluates JS in the page before grabbing the canvas
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = fileURLToPath(new URL('./', import.meta.url));
const out = process.argv[2], size = +(process.argv[3] || 1080), query = process.argv[4] || '', js = process.argv[5] || 'null';
const server = http.createServer(async (req, res) => { if (req.url.startsWith('/china-night.html')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(root + 'china-night.html')); return; } res.writeHead(404).end(); });
server.listen(40000 + Math.floor(Math.random() * 9000), '127.0.0.1'); await once(server, 'listening');
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--no-proxy-server'] });
try {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGE ERROR', e.stack || e.message));
  page.on('console', m => { if (m.type() !== 'debug' && !/useProgram|404/.test(m.text())) console.log('BROWSER', m.text().slice(0, 2000)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/china-night.html?render=1&size=${size}&${query}`, { timeout: 120000, waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.renderAt === 'function', {}, { timeout: 120000 });
  const r = await page.evaluate(js); if (r !== undefined && r !== null) console.log('RESULT', JSON.stringify(r));
  if (out && out !== '-') { const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); await writeFile(root + out, Buffer.from(data.split(',')[1], 'base64')); console.log('wrote', out); }
} finally { await browser.close(); server.close(); }
