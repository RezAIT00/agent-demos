import { chromium } from 'playwright-core';
import { execFileSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FRAMES_DIR = path.join(__dirname, 'frames');
const STILLS_DIR = path.join(ROOT, 'stills');
fs.mkdirSync(FRAMES_DIR, { recursive: true });
fs.mkdirSync(STILLS_DIR, { recursive: true });

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const USER_DATA_DIR = path.join(__dirname, '.edge-profile-render');
const HTML_URL = pathToFileURL(path.join(ROOT, 'titan-mech.html')).href + '?render=1';
const OUT_VIDEO = path.join(__dirname, 'titan-mech-video.mp4');

const FPS = 60;
const TOTAL_FRAMES = 900; // Exactly 15.000 s at 60 fps constant
const CHUNK_SIZE = 300;   // Clean fresh Edge launch per 300 frames -> zero GPU surface leaks!

const STILL_MAP = new Map([
  [27,  '01_foot_slam_dock.png'],
  [143, '02_torso_clamp_sparks.png'],
  [197, '03_arms_assembly.png'],
  [285, '04_visor_ignition.png'],
  [417, '05_ground_footfall_impact.png'],
  [621, '06_side_ik_stride.png'],
  [708, '07_cockpit_instruments.png'],
  [891, '08_ridge_hero_silhouette.png'],
]);

const tStart = Date.now();
let lastEventLog = null;

for (let chunkStart = 0; chunkStart < TOTAL_FRAMES; chunkStart += CHUNK_SIZE) {
  const chunkEnd = Math.min(TOTAL_FRAMES, chunkStart + CHUNK_SIZE);
  // Skip chunk if all frames already exist on disk
  let needsWork = false;
  for (let f = chunkStart; f < chunkEnd; f++) {
    const fp = path.join(FRAMES_DIR, `f_${String(f).padStart(4, '0')}.png`);
    if (!fs.existsSync(fp) || fs.statSync(fp).size < 10000) { needsWork = true; break; }
  }
  if (!needsWork && chunkEnd < TOTAL_FRAMES) {
    console.log(`Chunk ${chunkStart}-${chunkEnd - 1} already rendered, skipping.`);
    continue;
  }

  const ctx = await chromium.launchPersistentContext(`${USER_DATA_DIR}-${chunkStart}`, {
    executablePath: EDGE_PATH,
    headless: true,
    viewport: { width: 1920, height: 1080 },
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--disable-gpu-sandbox',
      '--no-first-run',
      '--no-default-browser-check',
    ],
  });

  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    page.on('pageerror', e => { console.error('[PAGEERROR]', e.message); process.exitCode = 1; });

    await page.goto(HTML_URL, { waitUntil: 'load' });
    const gpu = await page.evaluate(() => window.__TITAN_DEBUG__.getGpuInfo());
    if (chunkStart === 0) console.log('GPU VERIFIED:', JSON.stringify(gpu));
    if (!/NVIDIA/i.test(gpu.renderer)) {
      throw new Error(`Expected NVIDIA GPU, got: ${gpu.renderer}`);
    }

    for (let f = chunkStart; f < chunkEnd; f++) {
      const fp = path.join(FRAMES_DIR, `f_${String(f).padStart(4, '0')}.png`);
      if (fs.existsSync(fp) && fs.statSync(fp).size >= 10000 && f !== TOTAL_FRAMES - 1) continue;

      const timeSec = f / FPS;
      const dataUrl = await page.evaluate(ts => {
        window.renderFrame(ts);
        return document.getElementById('gl').toDataURL('image/png');
      }, timeSec);
      const pngBuf = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
      fs.writeFileSync(fp, pngBuf);

      if (STILL_MAP.has(f)) {
        fs.writeFileSync(path.join(STILLS_DIR, STILL_MAP.get(f)), pngBuf);
      }

      if (f % 60 === 0 || f === TOTAL_FRAMES - 1) {
        const elapsed = (Date.now() - tStart) / 1000;
        const rate = (f + 1) / Math.max(elapsed, 0.01);
        const eta = (TOTAL_FRAMES - f - 1) / Math.max(rate, 0.01);
        console.log(`Frame ${f + 1}/${TOTAL_FRAMES} (t=${timeSec.toFixed(2)}s) | ${rate.toFixed(2)} fps | elapsed ${elapsed.toFixed(1)}s | ETA ${eta.toFixed(0)}s`);
      }
    }

    if (chunkEnd === TOTAL_FRAMES) {
      lastEventLog = await page.evaluate(() => window.__TITAN_DEBUG__.getEventLog());
    }
  } finally {
    await ctx.close();
  }
}

if (lastEventLog) {
  fs.writeFileSync(path.join(__dirname, 'film-events.json'), JSON.stringify(lastEventLog, null, 2));
}

// Verify all 900 PNGs exist before encoding
for (let f = 0; f < TOTAL_FRAMES; f++) {
  const fp = path.join(FRAMES_DIR, `f_${String(f).padStart(4, '0')}.png`);
  if (!fs.existsSync(fp)) throw new Error(`Missing frame: ${fp}`);
}

console.log('Encoding 900 lossless PNG frames to H.264 High Profile 1080p60 MP4...');
const ffArgs = [
  '-y',
  '-framerate', String(FPS),
  '-i', path.join(FRAMES_DIR, 'f_%04d.png'),
  '-c:v', 'libx264',
  '-profile:v', 'high',
  '-level:v', '4.2',
  '-pix_fmt', 'yuv420p',
  '-crf', '16',
  '-preset', 'slow',
  '-r', String(FPS),
  '-fps_mode', 'cfr',
  '-frames:v', String(TOTAL_FRAMES),
  '-movflags', '+faststart',
  OUT_VIDEO,
];
execFileSync('ffmpeg', ffArgs, { stdio: 'inherit' });
console.log(`DONE! Wrote ${OUT_VIDEO} (${(fs.statSync(OUT_VIDEO).size / 1048576).toFixed(2)} MB) in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
