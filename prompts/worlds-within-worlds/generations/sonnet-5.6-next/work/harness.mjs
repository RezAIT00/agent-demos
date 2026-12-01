// Shared headless-Edge harness: local server on a random 4xxxx port, GPU flags,
// error reporting.  Used by shots.mjs and capture.mjs.
import { chromium } from '../node_modules/playwright-core/index.mjs';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function serve(onFrame) {
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url.startsWith('/frame')) {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => { await onFrame(Buffer.concat(chunks), req.url); res.writeHead(200); res.end('ok'); });
      return;
    }
    if (req.url.startsWith('/worlds.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(readFileSync(join(ROOT, process.env.PAGE || 'worlds.html')));
      return;
    }
    res.writeHead(req.url.startsWith('/favicon') ? 204 : 404); res.end();
  });
  for (let i = 0; i < 20; i++) {
    const port = 41000 + ((process.pid * 7 + i * 131) % 8000);
    try {
      await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => { server.removeListener('error', no); ok(); }); });
      return { server, port };
    } catch { /* port busy, try another */ }
  }
  throw new Error('no free port');
}

export async function open(port, { w = 1920, h = 1080, ss = 2, quiet = false } = {}) {
  const browser = await chromium.launch({
    channel: 'msedge', headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--force-high-performance-gpu', '--disable-gpu-watchdog', '--disable-background-timer-throttling'],
  });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') { errors.push(t); if (!quiet) console.log('[page ' + m.type() + ']', t.slice(0, 3000)); } else if (!quiet) console.log('[page]', t.slice(0, 600)); });
  page.on('pageerror', (e) => { errors.push(String(e)); console.log('[pageerror]', String(e).slice(0, 2000)); });
  await page.goto(`http://127.0.0.1:${port}/worlds.html?capture=1&w=${w}&h=${h}&ss=${ss}`, { timeout: 400000, waitUntil: 'commit' });
  await page.waitForFunction(() => window.__ready !== undefined, null, { timeout: 400000 });
  await page.evaluate(() => window.__ready);
  const gpu = await page.evaluate(() => { const gl = document.getElementById('c').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); });
  if (/swiftshader|software/i.test(gpu)) throw new Error('software WebGL: ' + gpu);
  return { browser, page, errors, gpu };
}
