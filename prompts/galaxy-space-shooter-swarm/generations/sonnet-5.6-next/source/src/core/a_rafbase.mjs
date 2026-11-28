// WP-A perf control: real-time rAF frame pacing of a TRIVIAL scene (dist/dev/a_core.html + engine.start()) in the same headless Chrome / GPU config as the game profile.
// If a near-empty scene also shows p50 ~18 ms, the pacing limit is the harness / GPU contention, not the game.
//   node build.mjs a_core && node src/core/a_rafbase.mjs [--w 1920 --h 1080] [--secs 6]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2); let W = 1920, H = 1080, secs = 6;
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--w') W = +argv[++i]; else if (argv[i] === '--h') H = +argv[++i]; else if (argv[i] === '--secs') secs = +argv[++i]; }
const DIST = path.resolve('dist');
const server = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname))); if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); } fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(d); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const exe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpuArgs = fs.existsSync('_orchestration/gpu_args.txt') ? fs.readFileSync('_orchestration/gpu_args.txt', 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--force-device-scale-factor=1'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/dev/a_core.html?w=${W}&h=${H}`);
await page.waitForFunction(() => window.__ready === true);
const res = await page.evaluate(async (secs) => {
  const e = window.engine; e.start();
  await new Promise((r) => setTimeout(r, 1500));
  const ft = []; let last = performance.now();
  await new Promise((resolve) => { const t0 = last; (function loop(t) { ft.push(t - last); last = t; if (t - t0 < secs * 1000) requestAnimationFrame(loop); else resolve(); })(last); });
  e.perf.toggle(true); await new Promise((r) => setTimeout(r, 2500));
  const q = (p) => { const s = ft.slice(3).sort((a, b) => a - b); return +s[Math.floor(s.length * p)].toFixed(2); };
  const segs = {}; for (const k in e.perf.gpuSegs) segs[k] = +e.perf.gpuSegs[k].toFixed(2);
  return { frames: ft.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), fps: +(1000 / (ft.slice(3).reduce((a, b) => a + b, 0) / (ft.length - 3))).toFixed(1), gpuMs: +e.perf.gpu.toFixed(2), gpuSegs: segs, cpuMs: +e.perf.cpu.toFixed(2), draws: e.stats().drawCalls, w: e.width, h: e.height };
}, secs);
console.log('TRIVIAL SCENE real-time rAF @' + W + 'x' + H + ': ' + JSON.stringify(res));
await browser.close(); server.close();
