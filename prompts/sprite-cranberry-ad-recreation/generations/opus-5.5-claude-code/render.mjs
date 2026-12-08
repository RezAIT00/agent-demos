// ============================================================================
//  render.mjs — renders index.html frame-by-frame with Playwright (GPU via ANGLE/D3D11)
//  and muxes the ORIGINAL audio track from the reference video.
//
//    node render.mjs                      -> sprite_cranberry_recreation.mp4 (720 frames, 24 fps)
//    node render.mjs --compare            -> also builds compare_side_by_side.mp4
//    node render.mjs --snap 0,0.5,12.4    -> stills into ./snaps (for verification)
//    node render.mjs --pairs              -> stills at every reference 2 fps frame + side-by-side tiles
//    options: --from F --to F (frame range), --mb N (override motion-blur subframes)
// ============================================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const REF = path.join(DIR, '..', 'reference', 'original_ad_1080p.mp4');
const REF_FRAMES = path.join(DIR, '..', 'reference', 'frames_2fps');
const OUT = path.join(DIR, 'sprite_cranberry_recreation.mp4');
const CMP = path.join(DIR, 'compare_side_by_side.mp4');
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };

// ---- tiny static server (so the page loads exactly as in a browser) ----
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.m4a': 'audio/mp4', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(DIR, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(DIR) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

// ---- browser with GPU WebGL ----
const exe = (() => {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const e = path.join(base, d, 'chrome-win', 'chrome.exe'); if (fs.existsSync(e)) return e;
  }
  return undefined;
})();
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
// serve three.js from the local npm copy (same pinned version as the CDN import map)
await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)$/, (route) => {
  const rel = route.request().url().match(/three@0\.170\.0\/(.*)$/)[1];
  const f = path.join(DIR, 'node_modules', 'three', rel);
  if (fs.existsSync(f)) route.fulfill({ path: f, contentType: 'text/javascript' }); else route.continue();
});
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/index.html?final=1&scale=1${opt('only') ? '&only=' + opt('only') : ''}${opt('post') ? '&post=' + opt('post') : ''}`);
let bootErr = null;
page.on('pageerror', (e) => { if (!bootErr) bootErr = e; });
await Promise.race([
  page.waitForFunction(() => window.__ready === true, null, { timeout: 600000 }),
  new Promise((_, rej) => { const iv = setInterval(() => { if (bootErr) { clearInterval(iv); rej(new Error('page error during boot: ' + bootErr.message)); } }, 250); }),
]).catch(async (e) => { console.error(String(e)); await browser.close(); process.exit(1); });
console.log('page ready');

async function grab(t, mb) {
  const b64 = await page.evaluate(([t, mb]) => {
    window.renderAt(t, mb != null ? { subframes: mb } : {});
    return document.getElementById('c').toDataURL('image/png').split(',')[1];
  }, [t, mb]);
  return Buffer.from(b64, 'base64');
}
const mbOverride = opt('mb') != null ? parseInt(opt('mb')) : null;

if (opt('snap') || opt('pairs')) {
  const outDir = path.join(DIR, opt('out', 'snaps'));
  fs.mkdirSync(outDir, { recursive: true });
  let times = [];
  if (opt('pairs')) { const n = parseInt(opt('n', '60')); for (let i = 0; i < n; i++) times.push(i * 0.5); }
  else times = String(opt('snap')).split(',').map(Number);
  for (const t of times) {
    const buf = await grab(t, mbOverride);
    const name = `r_${t.toFixed(2)}.png`;
    fs.writeFileSync(path.join(outDir, name), buf);
    if (opt('pairs') || opt('side')) {
      const ref = path.join(REF_FRAMES, `f_${String(Math.round(t * 2) + 1).padStart(3, '0')}.jpg`);
      const pair = path.join(outDir, `pair_${t.toFixed(2)}.jpg`);
      const refSrc = fs.existsSync(ref) && Math.abs(t * 2 - Math.round(t * 2)) < 1e-6 ? ['-i', ref] : ['-ss', String(t), '-i', REF];
      execFileSync('ffmpeg', ['-v', 'error', '-y', ...refSrc, '-i', path.join(outDir, name), '-filter_complex',
        `[0:v]scale=800:450[a];[1:v]scale=800:450[b];[a][b]hstack=inputs=2,drawtext=text='${t.toFixed(2)}s':x=10:y=10:fontsize=28:fontcolor=yellow:box=1:boxcolor=black@0.5`, '-frames:v', '1', '-q:v', '3', pair], { stdio: 'ignore' });
    }
    process.stdout.write(`snap ${t.toFixed(2)} (autoEx ${(await page.evaluate(() => window.__lastAutoEx || 1)).toFixed(2)})  `);
  }
  console.log('\nsnaps in', outDir);
} else {
  const f0 = parseInt(opt('from', '0')), f1 = parseInt(opt('to', '720'));
  const tmpVid = path.join(DIR, '_video_only.mp4');
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '24', '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', '24', '-movflags', '+faststart', tmpVid], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const buf = await grab(f / 24, mbOverride);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 24 === 0) process.stdout.write(`frame ${f}/${f1}  ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  // mux the original soundtrack, straight from the reference video, trimmed to exactly 30.0 s
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmpVid, '-i', REF, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-c:a', 'copy', '-t', '30', // reference AAC packets copied untouched, cut at 30.0 s
    '-movflags', '+faststart', OUT], { stdio: 'inherit' });
  fs.unlinkSync(tmpVid);
  console.log('wrote', OUT, 'in', ((Date.now() - t0) / 1000).toFixed(0), 's');
  if (opt('compare')) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', REF, '-i', OUT, '-filter_complex',
      "[0:v]scale=960:540,setsar=1,drawtext=text='REFERENCE (cut timing)':x=14:y=12:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.45[a];" +
      "[1:v]scale=960:540,setsar=1,drawtext=text='THIS BUILD (original cast and brand)':x=14:y=12:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.45[b];" +
      "[a][b]hstack=inputs=2,pad=1920:620:0:0:black,drawtext=text='%{pts\\:hms}  frame %{n}':x=(w-tw)/2:y=560:fontsize=32:fontcolor=yellow",
      '-map', '1:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', '30', CMP], { stdio: 'inherit' });
    console.log('wrote', CMP);
  }
}
await browser.close();
server.closeAllConnections?.(); server.close();
process.exit(0); // keep-alive sockets would otherwise hold the process open after the work is done
