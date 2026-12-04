import { chromium } from 'playwright-core';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const DURATION = 14;
const FRAMES = FPS * DURATION; // 420
const W = 1280, H = 720;

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ffmpegPath = 'C:\\Users\\rdp\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.1-full_build\\bin\\ffmpeg.exe';

const browser = await chromium.launch({
  executablePath: edgePath,
  headless: false,
  args: [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader=false',
    `--window-size=${W},${H}`,
    '--no-sandbox',
    '--disable-gpu-sandbox',
    `--app=file:///${path.join(__dirname, 'paris.html').replace(/\\/g, '/')}`,
  ],
});

const page = await browser.newPage();
await page.goto(`file:///${path.join(__dirname, 'paris.html').replace(/\\/g, '/')}`);
await page.waitForFunction(() => typeof window.renderAt === 'function', { timeout: 30000 });

// Check GPU
const gpuInfo = await page.evaluate(() => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl');
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  if (debugInfo) {
    return {
      vendor: gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL),
      renderer: gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL),
    };
  }
  return { vendor: 'unknown', renderer: 'unknown' };
});
console.log('GPU:', JSON.stringify(gpuInfo));
if (gpuInfo.renderer.includes('SwiftShader')) {
  console.error('ERROR: SwiftShader detected, aborting');
  await browser.close();
  process.exit(1);
}

// Spawn ffmpeg
const ffmpeg = spawn(ffmpegPath, [
  '-y',
  '-f', 'image2pipe',
  '-vcodec', 'png',
  '-r', String(FPS),
  '-i', 'pipe:0',
  '-vcodec', 'libx264',
  '-pix_fmt', 'yuv420p',
  '-preset', 'slow',
  '-crf', '18',
  '-profile:v', 'high',
  '-movflags', '+faststart',
  '-an',
  path.join(__dirname, 'paris.mp4'),
], { stdio: ['pipe', 'ignore', 'pipe'] });

ffmpeg.stderr.on('data', d => {
  const s = d.toString();
  if (s.includes('error') || s.includes('Error')) console.error(s);
});

const t0 = Date.now();
for (let i = 0; i < FRAMES; i++) {
  const t = i / FPS;
  await page.evaluate(t => window.renderAt(t), t);
  const png = await page.evaluate(() => {
    return document.querySelector('canvas').toDataURL('image/png');
  });
  const buf = Buffer.from(png.split(',')[1], 'base64');
  ffmpeg.stdin.write(buf);
  if (i % 30 === 0) console.log(`Frame ${i}/${FRAMES} (${Math.round((Date.now()-t0)/1000)}s)`);
}
ffmpeg.stdin.end();

await new Promise(resolve => ffmpeg.on('close', resolve));
const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`Done in ${elapsed}s`);
await browser.close();

// Extract stills
const stillsDir = path.join(__dirname, 'stills');
fs.mkdirSync(stillsDir, { recursive: true });

for (const [name, frame] of [['start', 0], ['mid1', 120], ['mid2', 240], ['end', 419]]) {
  const t = frame / FPS;
  await browser.close().catch(() => {});
}

// Re-open browser for stills
const browser2 = await chromium.launch({
  executablePath: edgePath,
  headless: false,
  args: [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    `--window-size=${W},${H}`,
    '--no-sandbox',
    '--disable-gpu-sandbox',
    `--app=file:///${path.join(__dirname, 'paris.html').replace(/\\/g, '/')}`,
  ],
});
const page2 = await browser2.newPage();
await page2.goto(`file:///${path.join(__dirname, 'paris.html').replace(/\\/g, '/')}`);
await page2.waitForFunction(() => typeof window.renderAt === 'function', { timeout: 30000 });

const stillFrames = [
  ['start', 0], ['early', 90], ['mid', 210], ['late', 330], ['end', 419],
];
for (const [name, frame] of stillFrames) {
  const t = frame / FPS;
  await page2.evaluate(t => window.renderAt(t), t);
  const png = await page2.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
  const buf = Buffer.from(png.split(',')[1], 'base64');
  fs.writeFileSync(path.join(stillsDir, `${name}.png`), buf);
  console.log(`Still: ${name} (frame ${frame})`);
}
await browser2.close();
console.log('All done.');