#!/usr/bin/env node
// Proves the hook: colour bins and brightness of every 6th frame, and the mean-luminance plot.
//
//   node tools/hook-check.mjs                    render preview frames from grand.html (270x338)
//   node tools/hook-check.mjs --video grand.mp4  measure the finished video (every frame for luma)
//   options: --html FILE  --samples 4  --size 270x338  --from 0 --to 3000  (chunks are merged)
//
// Writes hook/colour.json, hook/colour.png, hook/luma.png.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { acquireBrowserLock, launchChrome, serveFiles, serveThreeLocally, assertRealGPU } from './shot.mjs';
import { ROOT } from './build.mjs';

const argv = process.argv.slice(2);
const val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const video = val('--video');
const [w, h] = val('--size', '270x338').split('x').map(Number);
const samples = Number(val('--samples', 4));
const from = Number(val('--from', 0));
const to = Number(val('--to', 3000));
const hookDir = path.join(ROOT, 'hook');
const work = path.join(ROOT, 'scratch', 'director');
fs.mkdirSync(hookDir, { recursive: true });
fs.mkdirSync(work, { recursive: true });
const store = path.join(work, video ? 'hook_video.json' : 'hook_preview.json');

// Runs in Node and, via toString, in the page. rgba or rgb bytes of one frame.
function measure(data, channels, full) {
  const n = data.length / channels;
  const bins = new Array(12).fill(0);
  let sumV = 0, sumY = 0;
  for (let i = 0; i < data.length; i += channels) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const v = mx / 255;
    sumV += v;
    sumY += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (!full || v < 0.25 || mx === 0) continue;
    const s = (mx - mn) / mx;
    if (s < 0.35) continue;
    const d = mx - mn;
    let hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    bins[Math.min(11, Math.floor(hue / 30))]++;
  }
  const share = bins.map((c) => c / n);
  return { v: sumV / n, y: sumY / n, bins: share.filter((s) => s >= 0.03).length, share: share.map((s) => +s.toFixed(4)) };
}

async function renderPreview() {
  const html = path.resolve(val('--html', path.join(ROOT, 'grand.html')));
  const release = await acquireBrowserLock({ timeoutMs: 900_000, label: 'hook-check' });
  let browser, server;
  const out = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : { frames: {} };
  const stamp = fs.statSync(html).mtimeMs;
  if (out.stamp !== stamp) Object.assign(out, { stamp, frames: {} });
  const started = Date.now();
  try {
    server = await serveFiles(path.dirname(html));
    browser = await launchChrome({ args: [`--window-size=${w},${h}`] });
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('[page error]', String(e.stack || e).slice(0, 800)));
    await serveThreeLocally(page);
    await page.goto(`${server.url}/${path.basename(html)}?render=1&q=film&w=${w}&h=${h}&samples=${samples}`, { waitUntil: 'load' });
    await assertRealGPU(page);
    await page.waitForFunction(() => window.ready !== undefined, { timeout: 90_000 });
    await page.evaluate(() => window.ready);
    await page.evaluate(`window.__measure = ${measure.toString()}`);
    const budget = Number(val('--budget', 215)) * 1000;
    for (let f = from; f < to; f += 6) {
      if (out.frames[f]) continue;
      if (Date.now() - started > budget) {
        console.log(`time budget used at frame ${f}; run again to continue`);
        break;
      }
      out.frames[f] = await page.evaluate(async (f) => {
        await window.renderAt(f / 60);
        return window.__measure(await window.grabFrame(), 4, true);
      }, f);
      if (f % 300 === 0) console.log(`frame ${f}`);
    }
  } finally {
    fs.writeFileSync(store, JSON.stringify(out));
    await browser?.close().catch(() => {});
    server?.close();
    release();
  }
  return out;
}

function measureVideo() {
  return new Promise((resolve, reject) => {
    const file = path.resolve(video);
    const bytes = w * h * 3;
    const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${w}:${h}:flags=area:in_color_matrix=bt709,format=rgb24`, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const out = { frames: {}, luma: [] };
    let buf = Buffer.alloc(0), f = 0;
    p.stdout.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= bytes) {
        const frame = buf.subarray(0, bytes);
        const m = measure(frame, 3, f % 6 === 0);
        out.luma.push(+m.y.toFixed(5));
        if (f % 6 === 0) out.frames[f] = m;
        buf = buf.subarray(bytes);
        f++;
      }
    });
    p.on('error', reject);
    p.on('close', (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve(out)));
  });
}

const data = video ? await measureVideo() : await renderPreview();
const frames = Object.keys(data.frames).map(Number).sort((a, b) => a - b).map((f) => {
  const m = data.frames[f];
  const early = f < 300;
  return { frame: f, t: +(f / 60).toFixed(3), hueBins: m.bins, meanValue: +m.v.toFixed(4), meanLuma: +m.y.toFixed(4), shares: m.share, pass: m.bins >= (early ? 4 : 3) && m.v >= (early ? 0.3 : 0.13) };
});

// flashing: opposing swings of mean luminance of 0.1 or more, counted in any one second
const luma = data.luma ?? frames.map((f) => f.meanLuma);
const step = data.luma ? 1 : 6;
let last = luma[0], direction = 0;
const swings = [];
for (let i = 1; i < luma.length; i++) {
  const d = luma[i] - last;
  if (Math.abs(d) >= 0.1) {
    if (Math.sign(d) !== direction) swings.push((i * step) / 60);
    direction = Math.sign(d);
    last = luma[i];
  } else if (direction && Math.sign(d) === direction) last = luma[i];
}
let worstSwings = 0;
for (const t of swings) worstSwings = Math.max(worstSwings, swings.filter((u) => u >= t && u < t + 1).length);

const summarise = (list) => (list.length ? { frames: list.length, fewestHueBins: Math.min(...list.map((f) => f.hueBins)), lowestMeanValue: Math.min(...list.map((f) => f.meanValue)), failing: list.filter((f) => !f.pass).length } : null);
const report = {
  source: video ? path.basename(video) : `preview ${w}x${h}, ${samples} samples`,
  rule: 'HSV hue in 30 degree bins holding >= 3% of pixels with S >= 0.35 and V >= 0.25; first 5 s >= 4 bins and mean V >= 0.30, later >= 3 and 0.13',
  firstFiveSeconds: summarise(frames.filter((f) => f.t < 5)),
  overall: summarise(frames),
  largestSwingsInOneSecond: worstSwings,
  failingSeconds: [...new Set(frames.filter((f) => !f.pass).map((f) => Math.floor(f.t)))],
  frames,
};
const complete = frames.length >= 500;
const target = path.join(complete ? hookDir : work, 'colour.json');
fs.writeFileSync(target, JSON.stringify(report, null, 1));
console.log(JSON.stringify({ measured: frames.length, first5: report.firstFiveSeconds, overall: report.overall, swings: worstSwings, failingSeconds: report.failingSeconds }));
const py = spawnSync('python', [path.join(ROOT, 'tools', 'hook-check.py'), target, complete ? hookDir : work], { stdio: 'inherit' });
if (py.status) process.exitCode = py.status;
if (!complete) console.log(`incomplete (${frames.length}/500): written to scratch only`);
