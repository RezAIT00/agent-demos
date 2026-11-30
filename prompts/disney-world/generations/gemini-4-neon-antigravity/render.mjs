import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.join(__dirname, 'disney-world.html');
const OUT_MP4 = path.join(__dirname, 'disney-world.mp4');
const STILLS_DIR = path.join(__dirname, 'stills');
const DEBUG_DIR = path.join(__dirname, '_debug');

const args = process.argv.slice(2);
const mode = args.includes('--video') ? 'video' : 'stills';
const timesArg = args.find(a => a.startsWith('--times='));
const customQueryArg = args.find(a => a.startsWith('--query='));
const scaleArg = args.find(a => a.startsWith('--scale='));
const supersample = scaleArg ? Number(scaleArg.split('=')[1]) : 2;

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
const browserPath = CHROME_CANDIDATES.find(p => p && fs.existsSync(p));
if (!browserPath) {
  throw new Error('Could not find Chrome or Edge executable.');
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const port = 41000 + Math.floor(Math.random() * 8000);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(rootDir, urlPath === '/' ? 'disney-world.html' : urlPath);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = ext === '.html' ? 'text/html; charset=utf-8'
        : ext === '.js' || ext === '.mjs' ? 'application/javascript'
        : ext === '.png' ? 'image/png'
        : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

async function main() {
  const tStart = Date.now();
  const { server, port } = await startStaticServer(__dirname);
  const queryExtra = customQueryArg ? '&' + customQueryArg.slice('--query='.length) : '';
  const url = `http://127.0.0.1:${port}/disney-world.html?render=1${queryExtra}`;
  console.log(`[render] Mode=${mode}, scale=${supersample}x, browser=${browserPath}`);
  console.log(`[render] Serving ${url}`);

  const browser = await chromium.launch({
    executablePath: browserPath,
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--no-sandbox',
      '--disable-dev-shm-usage',
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1080 },
      deviceScaleFactor: supersample,
    });
    const page = await context.newPage();

    page.on('console', msg => {
      const type = msg.type();
      if (type === 'error' || type === 'warning') {
        console.log(`[browser:${type}] ${msg.text()}`);
      } else {
        console.log(`[browser] ${msg.text()}`);
      }
    });
    page.on('pageerror', err => {
      console.error(`[browser:pageerror]`, err);
    });

    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForFunction(() => window.__READY === true, { timeout: 60000 });

    const glInfo = await page.evaluate(() => window.__WEBGL_INFO);
    console.log('[render] WebGL info:', JSON.stringify(glInfo));
    if (!glInfo || /swiftshader/i.test(glInfo.renderer || '')) {
      throw new Error(`Refusing to render on software WebGL: ${JSON.stringify(glInfo)}`);
    }

    if (mode === 'stills') {
      fs.mkdirSync(DEBUG_DIR, { recursive: true });
      const times = timesArg
        ? timesArg.slice('--times='.length).split(',').map(Number)
        : [0, 3, 6, 9];
      for (const t of times) {
        await page.evaluate(time => window.renderAt(time), t);
        const outPath = path.join(DEBUG_DIR, `preview_t${String(t).replace('.', '_')}.png`);
        const buf = await page.screenshot({ type: 'png' });
        fs.writeFileSync(outPath, buf);
        console.log(`[render] Saved ${outPath} (${(buf.length / 1024).toFixed(0)} KB)`);
      }
      // Also verify determinism & seamless loop if t=0 was requested
      if (times.includes(0) && !customQueryArg) {
        const diffStats = await page.evaluate(() => {
          const canvas = document.querySelector('canvas');
          const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
          const w = canvas.width, h = canvas.height;
          const p0 = new Uint8Array(w * h * 4);
          const p12 = new Uint8Array(w * h * 4);
          window.renderAt(0);
          gl.finish();
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p0);
          window.renderAt(12);
          gl.finish();
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p12);
          let maxDiff = 0, diffPixels = 0;
          for (let i = 0; i < p0.length; i += 4) {
            const d = Math.max(
              Math.abs(p0[i] - p12[i]),
              Math.abs(p0[i+1] - p12[i+1]),
              Math.abs(p0[i+2] - p12[i+2])
            );
            if (d > 0) diffPixels++;
            if (d > maxDiff) maxDiff = d;
          }
          return { w, h, maxDiff, diffPixels };
        });
        console.log(`[render] Seam check t=0 vs t=12 (WebGL readPixels):`, JSON.stringify(diffStats));
      }
    } else {
      const totalFrames = 360;
      const fps = 30;
      const ffmpegArgs = [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(fps),
        '-i', 'pipe:0',
        '-vf', 'scale=1080:1080:flags=lanczos',
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-level:v', '4.2',
        '-pix_fmt', 'yuv420p',
        '-crf', '16',
        '-preset', 'slow',
        '-movflags', '+faststart',
        '-an',
        OUT_MP4,
      ];
      console.log(`[render] Starting ffmpeg: ffmpeg ${ffmpegArgs.join(' ')}`);
      const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
      let ffErr = null;
      ff.on('error', e => { ffErr = e; });

      const frameStart = Date.now();
      for (let f = 0; f < totalFrames; f++) {
        if (ffErr) throw ffErr;
        const t = f / fps;
        await page.evaluate(time => window.renderAt(time), t);
        const png = await page.screenshot({ type: 'png' });
        if (!ff.stdin.write(png)) {
          await new Promise(res => ff.stdin.once('drain', res));
        }
        if ((f + 1) % 30 === 0 || f === 0 || f === totalFrames - 1) {
          const elapsed = ((Date.now() - frameStart) / 1000).toFixed(1);
          const rate = ((f + 1) / Math.max(0.01, (Date.now() - frameStart) / 1000)).toFixed(2);
          console.log(`[render] Frame ${f + 1}/${totalFrames} (t=${t.toFixed(3)}s) - ${elapsed}s elapsed (${rate} fps)`);
        }
      }
      ff.stdin.end();
      const exitCode = await new Promise(resolve => ff.on('close', resolve));
      if (exitCode !== 0) {
        throw new Error(`ffmpeg exited with code ${exitCode}`);
      }
      const totalSec = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`[render] Finished ${OUT_MP4} in ${totalSec}s!`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
