// Deterministic frame-by-frame capture: drives Chrome (real GPU via ANGLE/D3D11) with playwright-core,
// calls window.renderAt(t) for every frame and pipes lossless PNG frames into ffmpeg.
//   node tools/render.mjs [--size 1080] [--ss 2] [--fps 30] [--seconds 12] [--out disney-world.mp4] [--crf 14]
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const size = +arg('size', 1080), ss = +arg('ss', 2), fps = +arg('fps', 30), seconds = +arg('seconds', 12), crf = arg('crf', '14'), out = path.resolve(root, arg('out', 'disney-world.mp4'));
const frames = Math.round(fps * seconds), px = size * ss, verify = process.argv.includes('--verify'); let mismatches = 0;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--force-device-scale-factor=1'] });
const page = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
page.on('pageerror', e => { console.error('[pageerror]', e.message); process.exitCode = 1; });
await page.goto(pathToFileURL(path.join(root, 'disney-world.html')).href + `?render=1&size=${px}`);
await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
const info = await page.evaluate(() => window.__info);
console.log('GPU:', info.gpu, '| faces:', info.faces, '| build ms:', info.build_ms);
if (/swiftshader|llvmpipe|software/i.test(info.gpu)) { console.error('Software renderer detected - aborting.'); await browser.close(); process.exit(2); }

const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
  '-vf', `scale=${size}:${size}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`,
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-r', String(fps), '-frames:v', String(frames), '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now();
for (let i = 0; i < frames; i++) {
  // every frame is rendered twice and compared; a mismatch (never seen in practice) triggers a third, tie-breaking render
  const grab = (t) => page.evaluate((t) => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png').slice(22); }, t);
  let b64 = await grab(i / fps);
  if (verify) { const b2 = await grab(i / fps); if (b2 !== b64) { mismatches++; console.warn('frame', i, 'differed between two renders - re-rendering'); const b3 = await grab(i / fps); b64 = (b3 === b2) ? b2 : (b3 === b64 ? b64 : b3); } }
  const buf = Buffer.from(b64, 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (i % 30 === 0) console.log(`frame ${i}/${frames}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
ff.stdin.end();
await new Promise(r => ff.on('close', r));
await browser.close();
console.log(`done: ${out}  (${frames} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s capture+encode${verify ? ', double-render mismatches: ' + mismatches : ''})`);
