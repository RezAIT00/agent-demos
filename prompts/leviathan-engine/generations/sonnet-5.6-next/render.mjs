// Renders the whole film deterministically: opens index.html?capture, steps window.__renderFrame(i/60) for every frame and pipes
// each frame (PNG, lossless) into ffmpeg -> leviathan-engine.mp4 (1920x1080, 60 fps, H.264 High, yuv420p, CRF 16, faststart, no audio).
// usage: node render.mjs [--from 0 --to 1800 --out leviathan-engine.mp4 --ss 2 --encoder libx264|h264_nvenc]
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FPS = 60, TOTAL = 1800, W = 1920, H = 1080;
const from = +arg('from', 0), to = +arg('to', TOTAL), ss = arg('ss', '2'), out = path.resolve(here, arg('out', 'leviathan-engine.mp4')), enc = arg('encoder', 'libx264');
const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium_headless_shell-1223', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
const stillsDir = path.join(here, 'stills'); fs.mkdirSync(stillsDir, { recursive: true });
const stills = { 180: 'still_03s.png', 720: 'still_12s.png', 1080: 'still_18s.png', 1440: 'still_24s.png', 1710: 'poster.png' };   // frame index -> file

const browser = await chromium.launch({ executablePath: exe, headless: true,
  args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--js-flags=--max-old-space-size=8192'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
const prefix = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';          // same pinned files as the import map, served from the local npm copy (offline-safe)
await page.route(prefix + '**', async (route) => {
  const f = path.join(here, 'node_modules', 'three', route.request().url().slice(prefix.length).split('?')[0]);
  if (fs.existsSync(f)) await route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); else await route.continue();
});
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 600)));
page.on('console', (m) => { if (m.type() === 'error') console.log('[page error]', m.text().slice(0, 600)); });
await page.goto(pathToFileURL(path.join(here, 'index.html')).href + `?capture&ss=${ss}`);
const T0 = Date.now();
await page.evaluate(() => window.__ready);
const info = await page.evaluate(() => window.__info);
console.log('WebGL renderer:', info.renderer, '| internal supersample:', info.ss + 'x');
if (/swiftshader|llvmpipe|software/i.test(info.renderer) || !/nvidia/i.test(info.renderer)) { console.error('NOT running on the NVIDIA GPU, aborting'); await browser.close(); process.exit(2); }
console.log('scene built in', ((Date.now() - T0) / 1000).toFixed(1), 's');

const vcodec = enc === 'h264_nvenc' ? ['-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', '16', '-b:v', '0', '-profile:v', 'high'] : ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high'];
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', ...vcodec, '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', '120', '-bf', '2',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', '-frames:v', String(to - from), out], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((res) => ff.on('close', res));
const grab = async (i) => page.evaluate(async (t) => { await window.__renderFrame(t); return document.querySelector('canvas').toDataURL('image/png').slice(22); }, i / FPS);
let pending = grab(from);
const tr = Date.now();
for (let i = from; i < to; i++) {
  const b64 = await pending;
  if (i + 1 < to) pending = grab(i + 1);                              // render the next frame while this one is being encoded
  const buf = Buffer.from(b64, 'base64');
  if (stills[i]) fs.writeFileSync(path.join(stillsDir, stills[i]), buf);
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if ((i - from) % 60 === 0) { const el = (Date.now() - tr) / 1000, done = i - from + 1; console.log(`frame ${i}/${to}  t=${(i / FPS).toFixed(2)}s  elapsed ${el.toFixed(0)}s  eta ${((el / done) * (to - from - done)).toFixed(0)}s`); }
}
ff.stdin.end(); await ffDone; await browser.close();
console.log('RENDER_SECONDS', ((Date.now() - T0) / 1000).toFixed(1), 'GPU:', info.renderer);
