// WP-D1 hand-over verification runner. Flies the camera down at the game's cruise law (speed = 0.35 x altitude) from 100 Mm with ALL real factories, in real-time style
// (one render per frame, async jobs land when they land), captures frames at fixed altitudes and writes shots/d1_handover_NN_<alt>.png.  Prints the pop-metric report.
//   node build.mjs d1_full && node src/world/d1_handover.mjs [extra query, e.g. "from=3e8&sseed=1"] [--w 960 --h 540]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
let extra = '', W = 960, H = 540, PREFIX = 'd1_handover';
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--w') W = +argv[++i]; else if (argv[i] === '--h') H = +argv[++i]; else if (argv[i] === '--prefix') PREFIX = argv[++i]; else extra = argv[i]; }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
  if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('nf'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const exe = process.env.ASC_BROWSER || ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gf = path.join(ROOT, '_orchestration', 'gpu_args.txt'), gpuArgs = fs.existsSync(gf) ? fs.readFileSync(gf, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1'] });
let code = 0;
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  const logs = []; page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /\[sweep\]|^\s+i=|^\s+i=\d/.test(t) || t.startsWith('[sweep]')) logs.push(`[${m.type()}] ${t}`); });
  page.on('pageerror', (e) => { logs.push('[pageerror] ' + (e.stack || e.message)); code = 2; });
  const q = new URLSearchParams('arrive=planet:2&alt=1500&sweep=1&cruise=1&rt=1' + (extra ? '&' + extra : '')); q.set('w', String(W)); q.set('h', String(H)); q.set('frames', '0');
  await page.goto(`http://127.0.0.1:${server.address().port}/dev/d1_full.html?${q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000, polling: 200 });
  const frames = await page.evaluate(() => (window.__frames || []).map((f) => ({ ...f })));
  fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
  frames.forEach((f, i) => {
    const name = `${PREFIX}_${String(i).padStart(2, '0')}_${f.label >= 1e6 ? (f.label / 1e6) + 'Mm' : f.label >= 1e3 ? (f.label / 1e3) + 'km' : f.label + 'm'}.png`;
    fs.writeFileSync(path.join(ROOT, 'shots', name), Buffer.from(f.data.split(',')[1], 'base64'));
    console.log(`#${String(i).padStart(2, '0')} ${name}  r=${f.r}R alt=${f.alt} m  ${f.st} [${f.parts}] farbody.alpha=${f.fba} planet.pending=${f.pend}`);
  });
  console.log(logs.join('\n'));
  if (!frames.length) { console.log('no frames captured'); code = 3; }
} catch (e) { console.error('handover run failed:', e.message); code = 3; } finally { await browser.close().catch(() => {}); server.close(); }
process.exit(code);
