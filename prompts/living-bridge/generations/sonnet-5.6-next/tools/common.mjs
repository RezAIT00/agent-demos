// Shared helpers: tiny static server on a random 4xxxx port + a GPU-backed headless Edge page.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE_DIR = path.join(ROOT, 'tools', 'node_modules', 'three');
fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true }); // scratch output and render logs

export async function startServer() {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, u);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  for (let i = 0; i < 20; i++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    try {
      await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', () => { server.removeListener('error', fail); ok(); }); });
      return { server, port };
    } catch { /* port taken, try another */ }
  }
  throw new Error('no free port');
}

export async function openPage({ query = '?render=1', localThree = true, quiet = false, file = 'army-ants.html' } = {}) {
  const { server, port } = await startServer();
  // launched as a server so that a hung GPU process can be killed outright and the capture resumed
  const host = await chromium.launchServer({
    channel: 'msedge', headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling'],
  });
  const browser = await chromium.connect(host.wsEndpoint());
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') errors.push(t); if (!quiet) console.log('[page]', t.slice(0, 4000)); });
  page.on('pageerror', e => { errors.push(String(e)); console.log('[pageerror]', e.stack || e); });
  if (localThree) {
    // Serve the pinned three.js build from node_modules (byte-identical to the CDN copy) to keep dev runs fast.
    await page.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', route => {
      const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.180.0/', '');
      route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(THREE_DIR, rel)) });
    });
  }
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${file}${query}`);
  await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 600000, polling: 200 });
  const err = await page.evaluate(() => window.__error || null);
  if (err) { await browser.close(); await host.close(); server.close(); throw new Error('page failed: ' + err); }
  const gpu = await page.evaluate(() => window.__gpu);
  if (!quiet) console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s on port ${port}; GPU: ${gpu}`);
  if (/swiftshader|software|basic render/i.test(gpu)) { await browser.close(); await host.close(); server.close(); throw new Error('software WebGL: ' + gpu); }
  const close = async () => {
    const done = (async () => { await browser.close(); await host.close(); })().catch(() => {});
    await Promise.race([done, new Promise(r => setTimeout(r, 15000))]);
    try { host.process().kill(); } catch { /* already gone */ }
    server.close();
  };
  return { page, browser, errors, gpu, close };
}

export async function frameAt(page, t, timeoutMs = 90000) {
  let timer;
  const url = await Promise.race([
    page.evaluate(tt => { window.renderAt(tt); if (window.__lost) throw new Error('WebGL context lost'); return document.querySelector('canvas').toDataURL('image/png'); }, t),
    new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`frame at t=${t} timed out`)), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
  const png = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  if (png.length < 60000) throw new Error(`frame at t=${t} looks blank (${png.length} bytes)`);
  return png;
}
