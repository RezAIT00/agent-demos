// Live-performance probe: loads index.html in preview mode (scale 0.6, no motion-blur subframes)
// and times renderAt() for a spread of frames in every shot. Usage: node perf.mjs [--scale 0.6]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const scale = process.argv.includes('--scale') ? process.argv[process.argv.indexOf('--scale') + 1] : '0.6';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.m4a': 'audio/mp4' };
const server = http.createServer((req, res) => {
  const f = path.join(DIR, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
let exe;
if (fs.existsSync(base)) for (const d of fs.readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) { const e = path.join(base, d, 'chrome-win', 'chrome.exe'); if (fs.existsSync(e)) { exe = e; break; } }
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)$/, (route) => {
  const rel = route.request().url().match(/three@0\.170\.0\/(.*)$/)[1];
  const f = path.join(DIR, 'node_modules', 'three', rel);
  if (fs.existsSync(f)) route.fulfill({ path: f, contentType: 'text/javascript' }); else route.continue();
});
await page.goto(`http://127.0.0.1:${port}/index.html?scale=${scale}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 900000 });
const res = await page.evaluate(async () => {
  const gl = document.getElementById('c').getContext('webgl2');
  const out = [];
  for (let s = 0; s < 18; s++) {
    // time 12 consecutive frames in each shot; gl.finish() so GPU time is included
    const ts = [];
    const shotStart = [0, 1.875, 4.083, 5.667, 7.167, 9.833, 12, 14.333, 15.5, 17, 18.25, 19.5, 20.417, 20.583, 22.583, 24.583, 26.083, 27.167][s];
    for (let k = 0; k < 12; k++) {
      const t = shotStart + 0.05 + k / 24;
      const t0 = performance.now(); window.renderAt(t); gl.finish(); ts.push(performance.now() - t0);
    }
    ts.sort((a, b) => a - b);
    out.push({ shot: s + 1, medianMs: +ts[6].toFixed(1), maxMs: +ts[11].toFixed(1) });
  }
  return out;
});
console.log(JSON.stringify(res));
const all = res.map((r) => r.medianMs);
console.log('overall median ms:', all.sort((a, b) => a - b)[9], ' => ~', (1000 / all[9]).toFixed(1), 'fps');
// Real playback: press Play and time rAF frame intervals for one full pass of the film.
const starts = [0, 1.875, 4.083, 5.667, 7.167, 9.833, 12, 14.333, 15.5, 17, 18.25, 19.5, 20.417, 20.583, 22.583, 24.583, 26.083, 27.167, 30];
const samples = await page.evaluate(() => new Promise((resolve) => {
  document.getElementById('play').click();
  const out = []; let last = performance.now(); const t0 = last;
  const tick = (now) => { out.push([parseFloat(document.getElementById('scrub').value), now - last]); last = now; if (now - t0 < 30500) requestAnimationFrame(tick); else resolve(out); };
  requestAnimationFrame(tick);
}));
const per = starts.slice(0, 18).map((a, i) => { const d = samples.filter(([t, dt]) => t >= a && t < starts[i + 1] && dt > 0).map(([, dt]) => dt); const m = d.reduce((x, y) => x + y, 0) / Math.max(1, d.length); return { shot: i + 1, frames: d.length, fps: +(1000 / m).toFixed(1), worstMs: +Math.max(...d).toFixed(1) }; });
console.log('playback:', JSON.stringify(per));
const allDt = samples.slice(5).map(([, dt]) => dt);
console.log('playback overall fps:', (1000 * allDt.length / allDt.reduce((a, b) => a + b, 0)).toFixed(1), ' min shot fps:', Math.min(...per.map((p) => p.fps)));
await browser.close(); server.close();
