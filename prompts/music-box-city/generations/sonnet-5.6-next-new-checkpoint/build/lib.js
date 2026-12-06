// Shared helpers: a tiny static server on a random 4xxxx port and a headless
// Chrome on the real GPU, driven by playwright-core.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

function serve(onPost) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method === 'POST' && onPost) return onPost(req, res);
      const url = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, url === '/' ? 'music-box-city.html' : url);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
      const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    let tries = 0;
    const listen = () => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      // drop the listener of a failed attempt, or it would resolve with the wrong port later
      const ok = () => { server.removeListener('error', fail); resolve({ server, port }); };
      const fail = e => { server.removeListener('listening', ok); ++tries < 20 ? listen() : reject(e); };
      server.once('error', fail);
      server.once('listening', ok);
      server.listen(port, '127.0.0.1');
    };
    listen();
  });
}

async function open({ render = true, width = 1920, height = 1080, onPost, quiet = false } = {}) {
  const { server, port } = await serve(onPost);
  const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--autoplay-policy=no-user-gesture-required',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--js-flags=--max-old-space-size=8192'],
  });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('console', m => {
    const t = m.text();
    if (m.type() === 'error' || m.type() === 'warning') errors.push(t.slice(0, 1500));
    if (!quiet && (m.type() === 'error' || m.type() === 'warning')) console.log('[console]', t.slice(0, 1500));
  });
  page.on('pageerror', e => { errors.push(String(e)); console.log('[pageerror]', String(e).slice(0, 2000)); });
  const t0 = Date.now();
  // generous limits: the PC is shared and renders run at below-normal priority
  await page.goto(`http://127.0.0.1:${port}/music-box-city.html${render ? '?render=1' : ''}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  const readyMs = Date.now() - t0;
  return { browser, page, server, port, errors, readyMs, close: async () => { await browser.close(); server.close(); } };
}

module.exports = { serve, open, ROOT, CHROME };
