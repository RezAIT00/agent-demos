// Shared helpers: Playwright's bundled headless shell on the real GPU, plus a tiny local server.
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, normalize } from 'node:path';

export function findChromium() {
  if (process.env.TTY_BROWSER) return process.env.TTY_BROWSER;
  const base = join(process.env.LOCALAPPDATA, 'ms-playwright');
  const found = [];
  for (const d of readdirSync(base)) {
    if (!/^chromium(_headless_shell)?-\d+$/.test(d)) continue;
    for (const rel of ['chrome-headless-shell-win64/chrome-headless-shell.exe', 'chrome-win/chrome.exe', 'chrome-win64/chrome.exe']) {
      const p = join(base, d, rel);
      if (existsSync(p)) found.push([Number(d.split('-').pop()), p]);
    }
  }
  if (found.length) return found.sort((a, b) => b[0] - a[0])[0][1];
  return 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
}

export async function launch() {
  return chromium.launch({
    executablePath: findChromium(), headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'],
  });
}

// static files from root, plus optional POST handler; listens on a random 4xxxx port
export async function serve(root, onPost) {
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && onPost) { onPost(req, res); return; }
    const p = normalize(join(root, decodeURIComponent(req.url.split('?')[0])));
    if (!p.startsWith(normalize(root)) || !existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(p));
  });
  server.requestTimeout = 0;
  for (let i = 0; i < 40; i++) {
    const port = 41000 + Math.floor(Math.random() * 8900);
    const ok = await new Promise((r) => {
      const fail = () => r(false);
      server.once('error', fail);
      server.listen(port, '127.0.0.1', () => { server.off('error', fail); r(true); });
    });
    if (ok) return { server, port, url: `http://127.0.0.1:${port}` };
  }
  throw new Error('no free port');
}
