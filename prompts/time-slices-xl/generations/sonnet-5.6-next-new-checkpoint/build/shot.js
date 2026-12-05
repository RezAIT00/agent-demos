// Dev tool: build, open the page in headless Chrome on the real GPU, run a list
// of camera shots and save PNGs.   node shot.js shots.json [--w=1920 --h=1080]
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer-core');
const { build } = require('./build.js');

const root = path.resolve(__dirname, '..');
const work = path.join(root, '_work');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const shotsFile = process.argv.slice(2).find((a) => !a.startsWith('--'));

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(p).pipe(res);
    });
    const tryListen = () => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      server.once('error', tryListen);
      server.removeAllListeners('listening');
      server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port }));
    };
    tryListen();
  });
}

(async () => {
  if (!args.nobuild) await build({ quiet: true });
  const shots = JSON.parse(fs.readFileSync(shotsFile, 'utf8'));
  const { server, port } = await serve();
  const profile = path.join(work, `chrome-profile-${args.profile || 'shot'}`);
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    userDataDir: profile,
    protocolTimeout: 600000,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling'],
  });
  const logs = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: +(args.w || 1600), height: +(args.h || 900), deviceScaleFactor: +(args.dsf || 1) });
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${port}/${args.html || 'time-slices-xl.html'}?render=1${args.q ? '&' + args.q : ''}`, { waitUntil: 'load' });
    const status = await page.evaluate(async () => {
      try { await window.ready; return 'ok'; } catch (e) { return 'FAILED: ' + e.message + '\n' + e.stack; }
    });
    console.log(`ready: ${status} after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (status === 'ok') {
      const stats = await page.evaluate(() => window.__stats());
      console.log(Object.entries(stats).map(([k, v]) => `${k}=${Math.round(v)}`).join(' '));
      const outDir = path.join(work, args.out || 'shots');
      fs.mkdirSync(outDir, { recursive: true });
      for (const s of shots) {
        const r = await page.evaluate((s) => {
          if (s.eval) { return { value: JSON.stringify((0, eval)(s.eval)) }; }
          if (typeof s.pos === 'string') s.pos = (0, eval)(s.pos);
          if (typeof s.look === 'string') s.look = (0, eval)(s.look);
          const info = window.__shot(s);
          return { info, url: document.getElementById('view').toDataURL('image/png') };
        }, s);
        if (r.value !== undefined) { console.log(`eval ${s.name || ''}: ${r.value}`); continue; }
        fs.writeFileSync(path.join(outDir, `${s.name}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
        console.log(`${s.name}: ${r.info.ms.toFixed(1)} ms, ${r.info.calls} calls, ${(r.info.tris / 1e6).toFixed(2)} M tris, focus ${r.info.focus}`);
      }
    }
  } finally {
    const seen = new Map();
    for (const l of logs) seen.set(l, (seen.get(l) || 0) + 1);
    let n = 0;
    for (const [l, c] of seen) {
      if (n++ > 25) break;
      console.log((c > 1 ? `(${c}x) ` : '') + l.slice(0, +(args.loglen || 1500)));
    }
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
