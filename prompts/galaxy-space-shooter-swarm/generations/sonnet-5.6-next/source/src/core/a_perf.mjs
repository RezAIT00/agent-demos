// WP-A perf lead: profiles the REAL game (dist/ascendant.html, build with `node build.mjs game --dev`) in REAL-TIME rAF mode, per scenario:
//   frame-time stats (p50/p95/p99/max, fps) | heap allocation rate + GC drops | CDP CPU profile (top self-time functions) | CDP heap-allocation sampling (top allocators)
//   | forced-sync per-system table (__game.profile(120)).  Samples are mapped back to src/<file>:<line> through the '// src/...' markers esbuild leaves in the dev bundle.
//   node src/core/a_perf.mjs [--scenarios orbit,low,combat] [--secs 8] [--out _orchestration/perf_raw.json] [--w 1920 --h 1080]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd(), DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2), opt = { scenarios: ['orbit', 'approach', 'low', 'land', 'combat'], secs: 8, out: '_orchestration/perf_raw.json', w: 1920, h: 1080 };
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--scenarios') opt.scenarios = argv[++i].split(',');
  else if (argv[i] === '--secs') opt.secs = +argv[++i];
  else if (argv[i] === '--out') opt.out = argv[++i];
  else if (argv[i] === '--w') opt.w = +argv[++i];
  else if (argv[i] === '--h') opt.h = +argv[++i];
}
// ---- source mapping from the dev bundle -------------------------------------------------------------------------------------------------------------
const html = fs.readFileSync(path.join(DIST, 'ascendant.html'), 'utf8').split('\n');
const markers = [];
for (let i = 0; i < html.length; i++) { const m = /^\s*\/\/ (src\/[^\s]+|node_modules\/[^\s]+)$/.exec(html[i]); if (m) markers.push([i, m[1]]); }
const srcCache = new Map();
const srcLines = (f) => { if (!srcCache.has(f)) { try { srcCache.set(f, fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n')); } catch (_) { srcCache.set(f, null); } } return srcCache.get(f); };
function locate(cf) {
  // cf.lineNumber is 0-based in the html document (the inline <script> shares line 2 with the prefix)
  const L = cf.lineNumber;
  let lo = 0, hi = markers.length - 1, best = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (markers[mid][0] <= L) { best = mid; lo = mid + 1; } else hi = mid - 1; }
  if (best < 0) return { file: '(runtime)', line: 0 };
  const [mline, file] = markers[best];
  let approx = L - mline;                                           // 1-based-ish source line (marker line itself replaces the import block)
  const lines = file.startsWith('src/') ? srcLines(file) : null;
  const name = (cf.functionName || '').replace(/^.*\./, '');
  if (lines && name && name !== '(anonymous)') {                    // refine: nearest source line (+-40) that declares this function / method
    const re = new RegExp('(\\bfunction\\s+' + name + '\\b|^\\s*(async\\s+|static\\s+|get\\s+|set\\s+)?' + name + '\\s*\\(|\\b' + name + '\\s*[:=]\\s*(async\\s*)?(function\\b|\\())');
    let found = -1, bd = 1e9;
    for (let k = Math.max(0, approx - 40); k < Math.min(lines.length, approx + 40); k++) if (re.test(lines[k]) && Math.abs(k + 1 - approx) < bd) { bd = Math.abs(k + 1 - approx); found = k + 1; }
    if (found > 0) approx = found;
  }
  return { file, line: Math.max(1, approx) };
}
const keyOf = (cf) => { const l = locate(cf); return { name: cf.functionName || '(anonymous)', file: l.file, line: l.line, key: (cf.functionName || '(anon)') + '@' + l.file + ':' + l.line }; };

// ---- static server + browser (same launch config as tools/shot.mjs) --------------------------------------------------------------------------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); if (u.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname))); if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('nf'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = process.env.ASC_BROWSER || ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpuArgs = fs.existsSync('_orchestration/gpu_args.txt') ? fs.readFileSync('_orchestration/gpu_args.txt', 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'] });

const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2) : 0; };
const results = {};
for (const sc of opt.scenarios) {
  console.log(`\n=== ${sc} ===`);
  const ctx = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e.message).split('\n')[0])); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().split('\n')[0]); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/ascendant.html?scenario=${sc}&prof=1&fresh=1`, { waitUntil: 'load' });
  try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 200 }); } catch (e) { console.log('  not ready: ' + e.message); await ctx.close(); continue; }
  const loadS = ((Date.now() - t0) / 1000).toFixed(1);
  await page.waitForTimeout(3500);                                       // real-time warm-up (streaming, first-use shader compiles)
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable'); await cdp.send('Profiler.enable'); await cdp.send('HeapProfiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await page.evaluate(() => { window.__ft = []; let last = performance.now(); (function loop(t) { window.__ft.push(t - last); last = t; if (window.__ft.length < 4000) requestAnimationFrame(loop); })(last); });
  await cdp.send('Profiler.start'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });   // include the short-lived garbage that drives GC
  const heap = []; const hs = setInterval(async () => { try { const m = (await cdp.send('Performance.getMetrics')).metrics; heap.push(m.find((x) => x.name === 'JSHeapUsedSize').value); } catch (_) { /* page closing */ } }, 50);
  await page.waitForTimeout(opt.secs * 1000);
  clearInterval(hs);
  const prof = (await cdp.send('Profiler.stop')).profile; const hprof = (await cdp.send('HeapProfiler.stopSampling')).profile;
  const ft = (await page.evaluate(() => window.__ft)).slice(5);
  // heap: sum of increases = allocation estimate; drops = GCs
  let alloc = 0, gcs = 0, gcBytes = 0; for (let i = 1; i < heap.length; i++) { const d = heap[i] - heap[i - 1]; if (d > 0) alloc += d; else if (d < -2e5) { gcs++; gcBytes += -d; } }
  const secs = opt.secs;
  // CPU: self hit counts by function
  const byFn = new Map(), byFile = new Map(); let totalHits = 0;
  for (const n of prof.nodes) {
    if (!n.hitCount) continue; totalHits += n.hitCount;
    const k = keyOf(n.callFrame); const e = byFn.get(k.key) || { ...k, hits: 0 }; e.hits += n.hitCount; byFn.set(k.key, e);
    byFile.set(k.file, (byFile.get(k.file) || 0) + n.hitCount);
  }
  const usPerHit = ((prof.endTime - prof.startTime) / Math.max(1, prof.samples.length));
  const cpuTop = [...byFn.values()].sort((a, b) => b.hits - a.hits).slice(0, 18).map((e) => ({ fn: e.name, at: e.file + ':' + e.line, selfMsPerSec: +((e.hits * usPerHit) / 1000 / secs).toFixed(2), pct: +(100 * e.hits / totalHits).toFixed(1) }));
  const fileTop = [...byFile.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([f, h]) => ({ file: f, selfMsPerSec: +((h * usPerHit) / 1000 / secs).toFixed(2), pct: +(100 * h / totalHits).toFixed(1) }));
  // allocations: self size by function
  const aByFn = new Map(); let aTotal = 0;
  (function walk(n) { const sz = n.selfSize || 0; if (sz) { aTotal += sz; const k = keyOf(n.callFrame); const e = aByFn.get(k.key) || { ...k, bytes: 0 }; e.bytes += sz; aByFn.set(k.key, e); } for (const c of n.children || []) walk(c); })(hprof.head);
  const allocTop = [...aByFn.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 14).map((e) => ({ fn: e.name, at: e.file + ':' + e.line, kbPerSec: +(e.bytes / 1024 / secs).toFixed(0), pct: +(100 * e.bytes / aTotal).toFixed(1) }));
  // GPU time per depth pass + post stack (EXT_disjoint_timer_query_webgl2 via engine.perf), and plain-array / typed-array uniforms (each upload of those allocates)
  let gpu = null, uniScan = null;
  try {
    gpu = await page.evaluate(async () => { const e = window.__game.engine; e.perf.toggle(true); await new Promise((r) => setTimeout(r, 4000)); const o = { gpuMs: +e.perf.gpu.toFixed(2), segs: {}, cpuMs: +e.perf.cpu.toFixed(2), frameMs: +e.perf.frameMs.toFixed(2) }; for (const k in e.perf.gpuSegs) o.segs[k] = +e.perf.gpuSegs[k].toFixed(2); e.perf.toggle(false); return o; });
    uniScan = await page.evaluate(() => { const e = window.__game.engine, out = {}; e.scene.traverse((o) => { const m = o.material; if (!m || !m.isShaderMaterial) return; for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (Array.isArray(v) || (ArrayBuffer.isView(v) && !(v instanceof DataView))) { const key = (m.name || 'ShaderMaterial') + ' ::' + k + (Array.isArray(v) ? ' [plain Array]' : ' [typed array]') + ' (' + (o.name || o.type) + ')'; out[key] = (out[key] || 0) + 1; } } }); return out; });
  } catch (e) { gpu = { error: String(e.message).split('\n')[0] }; }
  let sysTable = null;
  try { sysTable = await page.evaluate(async () => { window.__game.stopLoop(); const r = await window.__game.profile(120); window.__game.startLoop(); return r; }); } catch (e) { sysTable = { error: String(e.message).split('\n')[0] }; }
  const r = {
    loadSeconds: +loadS, frames: ft.length, fps: +(1000 / (ft.reduce((a, b) => a + b, 0) / ft.length)).toFixed(1), p50: pct(ft, 0.5), p95: pct(ft, 0.95), p99: pct(ft, 0.99), max: +Math.max(...ft).toFixed(1),
    over20ms: ft.filter((x) => x > 20).length, over33ms: ft.filter((x) => x > 33).length,
    allocMBperSec: +(alloc / 1e6 / secs).toFixed(2), samplingAllocMBperSec: +(aTotal / 1e6 / secs).toFixed(2), gcDropsPerSec: +(gcs / secs).toFixed(2), avgGcMB: gcs ? +(gcBytes / gcs / 1e6).toFixed(1) : 0,
    cpuSelfTotalMsPerSec: +((totalHits * usPerHit) / 1000 / secs).toFixed(0), cpuTop, fileTop, allocTop, gpu, uniformArrays: uniScan, systems: sysTable && sysTable.systems ? sysTable.systems.slice(0, 12) : sysTable, wallPerFrameMs: sysTable && sysTable.wallPerFrameMs, renderCallMs: sysTable && sysTable.renderCallMs, calls: sysTable && sysTable.calls, errors: [...new Set(errors)].slice(0, 5),
  };
  results[sc] = r;
  console.log(`  load ${r.loadSeconds}s | ${r.fps} fps  p50 ${r.p50}  p95 ${r.p95}  p99 ${r.p99}  max ${r.max} ms | >20ms: ${r.over20ms}  >33ms: ${r.over33ms} | alloc ${r.allocMBperSec} MB/s  GC ${r.gcDropsPerSec}/s (avg ${r.avgGcMB} MB)`);
  console.log(`  forced-sync wall/frame ${r.wallPerFrameMs} ms, render() call ${r.renderCallMs} ms, draws ${r.calls && r.calls.drawCalls}, tris ${r.calls && r.calls.triangles}`);
  console.log('  GPU (timer queries): ' + JSON.stringify(gpu) + '   array-uniforms: ' + JSON.stringify(uniScan).slice(0, 600));
  console.log('  CPU self top: ' + cpuTop.slice(0, 8).map((e) => `${e.fn}@${e.at} ${e.selfMsPerSec}ms/s`).join(' | '));
  console.log('  ALLOC top: ' + allocTop.slice(0, 8).map((e) => `${e.fn}@${e.at} ${e.kbPerSec}KB/s`).join(' | '));
  fs.mkdirSync(path.dirname(opt.out), { recursive: true });
  fs.writeFileSync(opt.out, JSON.stringify(results, null, 1));
  await ctx.close();
}
await browser.close(); server.close();
console.log('\nsaved ' + opt.out);
