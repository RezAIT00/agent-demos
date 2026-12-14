// Deterministic offline renderer: drives the machine's Edge (real GPU via ANGLE D3D11)
// through window.renderAt(t) frame by frame and pipes PNG frames into ffmpeg (libx264).
// Usage: node render.mjs [--frames=N] [--out=blockworld-hdr.mp4] [--no-encode]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const getArg = (name, def) => { const a = args.find(x => x.startsWith('--' + name + '=')); return a ? a.split('=')[1] : def; };
const HAS_FLAG = (name) => args.includes('--' + name);
const LIMIT = getArg('frames', null) ? parseInt(getArg('frames', '0'), 10) : null;
const OUT = path.resolve(root, getArg('out', 'blockworld-hdr.mp4'));
const NO_ENCODE = HAS_FLAG('no-encode');
const FPS = 30, TOTAL = 420, DUR = 14.0;

// ---------- tiny static server on a random high port (4xxxx) ----------
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/blockworld-hdr.html';
  const fp = path.join(root, p);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
let port = 0;
for (let attempt = 0; attempt < 20 && !port; attempt++) {
  const p = 41000 + Math.floor(Math.random() * 8000);
  try { await new Promise((resolve, reject) => { server.once('error', reject); server.listen(p, '127.0.0.1', resolve); }); port = p; } catch (e) { /* retry */ }
}
if (!port) throw new Error('could not bind local port');
console.log('[render] static server on', `http://127.0.0.1:${port}`);

// ---------- launch Edge with real GPU ----------
const edgePath = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p));
if (!edgePath) throw new Error('No Edge/Chrome installed');
const browser = await chromium.launch({
  executablePath: edgePath, headless: true,
  // ANGLE's Vulkan backend on the RTX 5090 renders bit-exact frames (D3D11 showed occasional 1-LSB readback jitter)
  args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-software-rasterizer', '--no-sandbox', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const browserLogs = [];
page.on('console', m => { const t = m.text(); browserLogs.push(t); if (!/GPU stall|Automatic fallback/.test(t)) console.log('[page]', t.slice(0, 400)); });
page.on('pageerror', e => console.log('[pageerror]', e.message));

const tLoad0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/blockworld-hdr.html?capture=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__READY === true || window.__ERROR__, null, { timeout: 180000 });
const err = await page.evaluate(() => window.__ERROR__ || null);
if (err) throw new Error('page boot error: ' + err);
const gpu = await page.evaluate(() => window.__GPU);
console.log('[render] ready in', ((Date.now() - tLoad0) / 1000).toFixed(1) + 's | GPU:', gpu);
if (/SwiftShader|llvmpipe|Software/i.test(gpu)) throw new Error('WebGL is not running on the real GPU: ' + gpu);
if (process.env.DBG) { await page.evaluate((d) => { window.__DBG__ = JSON.parse(d); }, process.env.DBG); console.log('[render] DBG override', process.env.DBG); }

// determinism self-check: the same t must render byte-identical frames — both in the untouched
// opening (t=3.4) and in the streamed infinite world (t=11.7: before/after timeline jumps).
const shoot = (tt) => page.evaluate((v) => { window.renderAt(v); return document.getElementById('stage').toDataURL('image/png'); }, tt);
const detA = await shoot(3.4);
const detA2 = await shoot(3.4);
const detB = await shoot(9.1);
const detC = await shoot(3.4);
const detC2 = await shoot(3.4);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const deterministicOpening = detA === detC && detA === detA2 && detC === detC2;
const detD = await shoot(11.7); await shoot(13.2); const detE = await shoot(11.7); await shoot(2.0); const detF = await shoot(11.7);
const deterministicInfinite = detD === detE && detD === detF;
const deterministic = deterministicOpening && deterministicInfinite;
console.log('[render] determinism check opening t=3.4:', sha(detA), sha(detA2), sha(detC), sha(detC2), deterministicOpening ? 'IDENTICAL' : 'MISMATCH');
console.log('[render] determinism check streamed world t=11.7:', sha(detD), sha(detE), sha(detF), deterministicInfinite ? 'IDENTICAL' : 'MISMATCH');
if (!deterministic) {
  if (HAS_FLAG('allow-nondet')) {
    fs.writeFileSync(path.join(root, 'debug_detA.png'), Buffer.from(detA.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(root, 'debug_detC.png'), Buffer.from(detC.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(root, 'debug_detD.png'), Buffer.from(detD.split(',')[1], 'base64'));
    console.log('[render] WARNING: determinism mismatch (debug images saved)');
  } else throw new Error('renderAt is not deterministic!');
}

// ---------- ffmpeg pipeline ----------
const frameCount = LIMIT ?? TOTAL;
let ff = null;
if (!NO_ENCODE) {
  const ffArgs = [
    '-y', '-hide_banner', '-loglevel', 'warning', '-stats',
    '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-',
    '-vf', `scale=in_range=full:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709:flags=lanczos,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-tune', 'film', '-profile:v', 'high', '-level', '4.2',
    '-x264-params', 'keyint=60:min-keyint=30:scenecut=0',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-r', String(FPS), '-frames:v', String(frameCount), '-an', '-movflags', '+faststart', OUT
  ];
  ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  let ffErr = null;
  ff.on('error', e => { ffErr = e; });
  ff.stdin.on('error', e => { ffErr = e; });
  ff.finished = new Promise((resolve, reject) => { ff.on('close', code => ffErr ? reject(ffErr) : (code === 0 ? resolve() : reject(new Error('ffmpeg exit ' + code)))); });
}

// ---------- render frames ----------
const t0 = Date.now();
const frameStats = [];
for (let i = 0; i < frameCount; i++) {
  const t = i / FPS;
  const s = Date.now();
  const dataUrl = await page.evaluate((tt) => {
    window.renderAt(tt);
    return document.getElementById('stage').toDataURL('image/png');
  }, t);
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const buf = Buffer.from(b64, 'base64');
  if (i === 0) {
    const png = buf;
    if (png.readUInt32BE(16) !== 1920 || png.readUInt32BE(20) !== 1080) throw new Error('unexpected PNG dimensions');
  }
  if (ff) {
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  frameStats.push({ i, t, ms: Date.now() - s, bytes: buf.length });
  if (i % 30 === 29 || i === frameCount - 1) {
    const el = (Date.now() - t0) / 1000;
    const avg = el / (i + 1);
    console.log(`[render] frame ${String(i + 1).padStart(3)}/${frameCount}  t=${t.toFixed(3)}s  elapsed=${el.toFixed(1)}s  avg=${avg.toFixed(2)}s/frame  eta=${((frameCount - i - 1) * avg).toFixed(0)}s`);
  }
}
if (ff) { ff.stdin.end(); await ff.finished; }
const totalSec = (Date.now() - t0) / 1000;
const chunkStats = await page.evaluate(() => window.__CHUNK_STATS__());
await browser.close();
server.close();

const report = {
  gpu, deterministic, deterministicOpening, deterministicInfinite, chunkStats,
  frameCount, fps: FPS, duration: frameCount / FPS, width: 1920, height: 1080,
  internalSupersample: 2, internalResolution: [3840, 2160],
  renderSeconds: +totalSec.toFixed(1), avgSecondsPerFrame: +(totalSec / frameCount).toFixed(3),
  avgPngBytes: Math.round(frameStats.reduce((a, f) => a + f.bytes, 0) / frameCount),
  output: NO_ENCODE ? null : OUT, outputBytes: (!NO_ENCODE && fs.existsSync(OUT)) ? fs.statSync(OUT).size : null,
  finishedAt: new Date().toISOString()
};
fs.writeFileSync(path.join(root, 'render_report.json'), JSON.stringify(report, null, 2));
console.log('[render] done:', JSON.stringify(report));
