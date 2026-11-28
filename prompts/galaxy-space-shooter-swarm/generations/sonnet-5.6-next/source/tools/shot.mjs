// Headless GPU screenshot tool (Edge/Chrome via playwright-core, ANGLE/D3D11 -> uses the real GPU).
// usage: node tools/shot.mjs <page> [--q "a=1&b=2"]... [--w 1280] [--h 720] [--frames 30] [--out shots/name.png]
//                            [--timeout 120000] [--eval "window.engine.time"] [--quiet] [--bench 120]
//   <page>: "dev/planet" -> dist/dev/planet.html     "ascendant" -> dist/ascendant.html
//   Repeat --q to take several screenshots in one browser session; use {i} in --out (e.g. shots/planet_{i}.png).
//   The page must set window.__ready = true when done (src/dev/boot.js does this). Query params are passed to the page.
// Output: prints GPU name, console errors/warnings, window.__stats / window.__bench, and the screenshot path.
// Exit code: 0 ok, 2 page reported errors (screenshot is still saved), 3 timeout/launch failure.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
const opt = { q: [], w: 1280, h: 720, frames: null, bench: null, out: null, timeout: 120000, eval: null, quiet: false, page: null };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--q') opt.q.push(argv[++i]);
  else if (a === '--w') opt.w = +argv[++i];
  else if (a === '--h') opt.h = +argv[++i];
  else if (a === '--frames') opt.frames = +argv[++i];
  else if (a === '--bench') opt.bench = +argv[++i];
  else if (a === '--out') opt.out = argv[++i];
  else if (a === '--timeout') opt.timeout = +argv[++i];
  else if (a === '--eval') opt.eval = argv[++i];
  else if (a === '--quiet') opt.quiet = true;
  else if (!a.startsWith('--')) opt.page = a;
}
if (!opt.page) { console.error('usage: node tools/shot.mjs <dev/name|ascendant> [--q "k=v&k2=v2"]... [--out shots/x.png] [--w 1280 --h 720 --frames 30]'); process.exit(1); }
if (!opt.q.length) opt.q.push('');
const pagePath = opt.page.endsWith('.html') ? opt.page : opt.page + '.html';
if (!fs.existsSync(path.join(DIST, pagePath))) { console.error(`missing ${path.join(DIST, pagePath)} - run: node build.mjs ${path.basename(opt.page)}`); process.exit(1); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.css': 'text/css', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
  if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(d);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const exe = process.env.ASC_BROWSER || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => fs.existsSync(p));

// Force the RTX 3090 (the machine also has an AMD iGPU that Chromium would otherwise pick). The LUID is per-boot; see _orchestration/gpu_args.txt.
const gpuArgsFile = path.join(ROOT, '_orchestration', 'gpu_args.txt');
const gpuArgs = fs.existsSync(gpuArgsFile) ? fs.readFileSync(gpuArgsFile, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
let browser;
try {
  browser = await chromium.launch({
    executablePath: exe, headless: true,
    args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion',
      '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'],
  });
} catch (e) { console.error('browser launch failed:', e.message); server.close(); process.exit(3); }

let code = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning' || (!opt.quiet && (t === 'log' || t === 'info'))) logs.push(`[${t}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
  for (let i = 0; i < opt.q.length; i++) {
    const qs = new URLSearchParams(opt.q[i]);
    qs.set('w', String(opt.w)); qs.set('h', String(opt.h));
    if (opt.frames != null) qs.set('frames', String(opt.frames));
    if (opt.bench != null) qs.set('bench', String(opt.bench));
    const url = `http://127.0.0.1:${port}/${pagePath}?${qs}`;
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: opt.timeout, polling: 100 });
    const info = await page.evaluate(() => ({ gpu: window.__gpu, gl: window.__gl, stats: window.__stats, bench: window.__bench, errors: window.__errors || [] }));
    const base = opt.out || `shots/${path.basename(pagePath, '.html')}_{i}.png`;
    const out = path.resolve(ROOT, base.replace('{i}', String(i)));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out });
    console.log(`#${i} ${opt.q[i] || '(no query)'}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    console.log(`   gpu: ${info.gpu} | gl: ${JSON.stringify(info.gl)}`);
    if (info.stats) console.log('   stats: ' + JSON.stringify(info.stats));
    if (info.bench) console.log('   bench: ' + JSON.stringify(info.bench));
    if (opt.eval) console.log('   eval: ' + JSON.stringify(await page.evaluate(opt.eval)));
    for (const e of info.errors) { console.log('   PAGE ERROR: ' + e); code = 2; }
    console.log('   saved: ' + out);
  }
  const shown = logs.slice(0, 60);
  if (shown.length) console.log('--- browser console (' + logs.length + ' lines, first ' + shown.length + ') ---\n' + shown.join('\n'));
  if (logs.some((l) => l.startsWith('[pageerror]'))) code = 2;
} catch (e) {
  console.error('shot failed:', e.message);
  code = 3;
} finally {
  await browser.close().catch(() => {});
  server.close();
}
process.exit(code);
