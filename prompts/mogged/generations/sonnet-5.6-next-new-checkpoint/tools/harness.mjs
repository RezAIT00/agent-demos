// shared: local server + Edge via playwright-core, serving three.js from node_modules
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

export async function startServer(onPost) {
  const server = http.createServer((req, res) => {
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try { await onPost?.(req.url, Buffer.concat(chunks)); res.end('ok'); }
        catch (e) { res.statusCode = 500; res.end(String(e)); }
      });
      return;
    }
    const url = decodeURIComponent(req.url.split('?')[0]);
    const f = path.join(root, url === '/' ? 'mogged.html' : url);
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.statusCode = 404; res.end(); return; }
    res.setHeader('Content-Type', f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  });
  let port;
  for (let tries = 0; tries < 20; tries++) {
    port = 40000 + Math.floor(Math.random() * 9999);
    try { await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', ok); }); break; } catch { /* retry */ }
  }
  return { server, port };
}

export async function openPage(port, query, { width = 1080, height = 1350, log = true } = {}) {
  const profile = path.join(root, 'tmp', 'edge-profile-' + process.pid);
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: EDGE, headless: true, viewport: { width, height }, deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', 
      '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--autoplay-policy=no-user-gesture-required', '--disk-cache-dir=' + path.join(root, 'tmp', 'cache')],
  });
  // serve three.js from the local install (same pinned version as the import map)
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.180.0/', '');
    route.fulfill({ body: fs.readFileSync(path.join(root, 'node_modules', 'three', rel)), contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  if (log) {
    page.on('console', (m) => { const t = m.text(); if (!t.includes('Failed to load resource')) console.log('[page]', t.slice(0, 3000)); });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 6).join('\n')));
  }
  await page.goto(`http://127.0.0.1:${port}/mogged.html${query}`, { waitUntil: 'load' });
  const close = async () => { await ctx.close(); try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} };
  return { ctx, page, close };
}
