// WP-D1c: boot the INTEGRATED game once (tier 5, HUD off, deterministic) and screenshot a list of scenarios -> shots/<prefix>_<name>.png.
//   node src/world/d1_gameshot.mjs '<json list>' [--prefix film_game] [--w 1280 --h 720]
//   list item: { "name": "coast8", "scenario": "site", "opts": { "kind": "coast", "seed": 8, "sunel": 7, "alt": 120 }, "pre": "optional JS run in the page before the scenario" }
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
let list = [], W = 1280, H = 720, PREFIX = 'film_game', QS = '';
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--w') W = +argv[++i]; else if (argv[i] === '--h') H = +argv[++i]; else if (argv[i] === '--prefix') PREFIX = argv[++i]; else if (argv[i] === '--qs') QS = argv[++i]; else list = JSON.parse(argv[i].endsWith('.json') ? fs.readFileSync(argv[i], 'utf8') : argv[i]); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); if (u.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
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
  const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push('[error] ' + m.text()); }); page.on('pageerror', (e) => { logs.push('[pageerror] ' + (e.stack || e.message)); code = 2; });
  await page.goto(`http://127.0.0.1:${server.address().port}/ascendant.html?autostart=1&hud=0&tier=5&frames=0&mute=1&quality=high&warm=0&w=${W}&h=${H}${QS ? '&' + QS : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 250 });
  fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
  for (const it of list) {
    const t0 = Date.now();
    try {
      if (it.pre) await page.evaluate(new Function('return (async()=>{' + it.pre + '})()'));
      const r = it.scenario ? await page.evaluate(async ([n, o]) => { const out = await window.__game.scenario(n, o); return JSON.stringify(out && out.extra ? out.extra : out); }, [it.scenario, it.opts || {}]) : '(custom pose)';
      const out = path.join(ROOT, 'shots', `${PREFIX}_${it.name}.png`);
      await page.screenshot({ path: out });
      console.log(`${it.name}: ${((Date.now() - t0) / 1000).toFixed(1)}s  ${r}  -> shots/${PREFIX}_${it.name}.png`);
    } catch (e) { console.log(`${it.name}: FAILED ${String(e.message).split('\n')[0]}`); code = 2; }
  }
  if (logs.length) console.log(logs.slice(0, 10).join('\n'));
} catch (e) { console.error('gameshot failed:', e.message); code = 3; } finally { await browser.close().catch(() => {}); server.close(); }
process.exit(code);
