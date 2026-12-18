import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const args = process.argv.slice(2);
const MODE = args.includes('--render') ? 'render' : args.includes('--timeline') ? 'timeline' : 'diag';
const RENDER_W = parseInt(args.find(a => a.startsWith('--w='))?.split('=')[1] || (MODE === 'render' ? '2160' : '1080'));
const RENDER_H = RENDER_W;

let rawHandler = null;
function startServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (req.method === 'POST' && urlPath === '/f' && rawHandler) {
        rawHandler(req, res);
        return;
      }
      const fp = path.join(ROOT, urlPath === '/' ? 'ferrari.html' : urlPath);
      if (!fs.existsSync(fp)) { res.writeHead(404); res.end('Not found'); return; }
      const ext = path.extname(fp);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    const port = 42100 + Math.floor(Math.random() * 6000);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

async function launchPage(port, w, h) {
  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--enable-unsafe-swiftshader=false',
      '--disable-dev-shm-usage',
      '--no-sandbox',
    ],
  });
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('CONSOLE ERROR: ' + msg.text());
    else if (msg.type() === 'warning' && !msg.text().includes('THREE.')) {
      // keep noise minimal
    }
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));
  await page.goto(`http://127.0.0.1:${port}/ferrari.html?render=1&w=${w}&h=${h}`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__READY__ === true, { timeout: 60000 });
  const gpu = await page.evaluate(() => window.__GPU_INFO__);
  console.log('GPU:', gpu);
  if (errors.length) {
    console.log('ERRORS DURING LOAD:\n' + errors.join('\n'));
  }
  if (/swiftshader|llvmpipe|software/i.test(gpu)) {
    throw new Error('Refusing to render on software WebGL: ' + gpu);
  }
  return { browser, page, errors };
}

async function run() {
  const { server, port } = await startServer();
  const outDir = path.join(ROOT, 'diag');
  fs.mkdirSync(outDir, { recursive: true });

  const { browser, page, errors } = await launchPage(port, RENDER_W, RENDER_H);
  try {
    if (MODE === 'diag') {
      const shots = [
        { name: '01_hero_front34',  pos: [ 4.25, 0.96,  4.70], tgt: [0.00, 0.50,  0.08], fov: 34 },
        { name: '02_side_profile',  pos: [ 7.60, 0.68,  0.00], tgt: [0.00, 0.54,  0.00], fov: 26 },
        { name: '03_rear_34',       pos: [-3.95, 0.96, -4.45], tgt: [0.00, 0.52, -0.15], fov: 34 },
        { name: '04_top_34',        pos: [ 2.75, 2.55, -2.55], tgt: [0.00, 0.58, -0.45], fov: 36 },
        { name: '05_headlight_mac', pos: [ 1.38, 0.62,  2.55], tgt: [0.55, 0.48,  1.98], fov: 30 },
        { name: '06_wheel_caliper', pos: [ 1.72, 0.36,  1.30], tgt: [0.80, 0.34,  1.30], fov: 28 },
        { name: '07_side_intake',   pos: [ 2.05, 0.56, -0.25], tgt: [0.82, 0.54, -0.78], fov: 32 },
        { name: '08_engine_bay',    pos: [ 0.72, 1.56, -1.30], tgt: [0.00, 0.78, -1.08], fov: 30 },
        { name: '09_rear_diffuser', pos: [ 0.00, 0.58, -4.75], tgt: [0.00, 0.52, -2.14], fov: 32 },
        { name: '10_int_driver',    pos: [ 0.37, 0.93, -0.01], tgt: [0.37, 0.74,  0.57], fov: 50 },
        { name: '11_int_console',   pos: [ 0.14, 0.75, -0.02], tgt: [-0.04, 0.54, 0.30], fov: 50 },
        { name: '12_int_seats',     pos: [-0.24, 0.86,  0.58], tgt: [0.22, 0.52, -0.08], fov: 54 },
      ];
      for (const s of shots) {
        await page.evaluate(({ pos, tgt, fov }) => window.renderCamera(pos, tgt, fov, 19.2), s);
        const p = path.join(outDir, `${s.name}.png`);
        await page.screenshot({ path: p, type: 'png' });
        console.log('Saved', s.name);
      }
      // Also test front low close-up in pure front view
      await page.evaluate(() => window.renderCamera([0.0, 0.52, 4.35], [0.0, 0.46, 1.2], 28, 1.0));
      await page.screenshot({ path: path.join(outDir, '13_front_deadon.png'), type: 'png' });
      console.log('Saved 13_front_deadon');
    } else if (MODE === 'timeline') {
      const times = [0.0, 2.0, 4.8, 7.6, 10.6, 13.8, 16.4, 18.8, 22.0, 24.8, 28.2];
      for (const t of times) {
        await page.evaluate(ts => window.renderFrame(ts), t);
        const p = path.join(outDir, `t_${t.toFixed(1).replace('.', 'p')}.png`);
        await page.screenshot({ path: p, type: 'png' });
        console.log('Saved t =', t);
      }
    } else if (MODE === 'render') {
      const TOTAL_FRAMES = 1800; // 30.0s @ 60 fps
      const FPS = 60;
      const outMp4 = path.join(ROOT, 'ferrari.mp4');
      console.log(`Rendering ${TOTAL_FRAMES} frames at ${RENDER_W}x${RENDER_H} -> downscale 1080x1080 60fps H.264 High CRF 16`);

      const ffArgs = [
        '-y',
        '-f', 'rawvideo',
        '-pix_fmt', 'rgba',
        '-s', '1080x1080',
        '-r', String(FPS),
        '-i', 'pipe:0',
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-level:v', '4.2',
        '-preset', 'slow',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        '-an',
        outMp4,
      ];
      const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
      let ffErr = '';
      ff.stderr.on('data', d => { ffErr += d.toString(); });
      const ffDone = new Promise((res, rej) => {
        ff.on('close', code => code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}\n${ffErr.slice(-1200)}`)));
      });

      // GPU-supersampled 2160x2160 -> 1080x1080 high-quality blit + zero-copy stream directly into ffmpeg stdin!
      let frameResolve = null;
      rawHandler = (req, res) => {
        req.on('data', chunk => {
          if (!ff.stdin.write(chunk)) {
            req.pause();
            ff.stdin.once('drain', () => req.resume());
          }
        });
        req.on('end', () => {
          res.writeHead(200); res.end('ok');
          if (frameResolve) { frameResolve(); frameResolve = null; }
        });
      };

      const tStart = Date.now();
      await page.evaluate(() => {
        const c = document.querySelector('canvas');
        const ds = document.createElement('canvas');
        ds.width = 1080; ds.height = 1080;
        const ctx = ds.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        window.__SRC_C__ = c;
        window.__DS_CTX__ = ctx;
      });

      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const t = i / FPS;
        const gotFrame = new Promise(r => { frameResolve = r; });
        await page.evaluate(async (ts) => {
          window.renderFrame(ts);
          window.__DS_CTX__.drawImage(window.__SRC_C__, 0, 0, 1080, 1080);
          const id = window.__DS_CTX__.getImageData(0, 0, 1080, 1080);
          await fetch('/f', { method: 'POST', body: id.data, headers: { 'Connection': 'keep-alive' } });
        }, t);
        await gotFrame;
        if (i % 120 === 0 || i === TOTAL_FRAMES - 1) {
          const el = (Date.now() - tStart) / 1000;
          const rate = (i + 1) / Math.max(0.01, el);
          const eta = (TOTAL_FRAMES - i - 1) / Math.max(0.01, rate);
          console.log(`Frame ${i + 1}/${TOTAL_FRAMES} (${(t).toFixed(2)}s) — ${rate.toFixed(1)} fps, elapsed ${el.toFixed(1)}s, ETA ${eta.toFixed(1)}s`);
        }
      }
      ff.stdin.end();
      await ffDone;
      rawHandler = null;
      const totalEl = (Date.now() - tStart) / 1000;
      console.log(`DONE in ${totalEl.toFixed(1)}s -> ${outMp4}`);
    }
    if (errors.length) {
      console.log('RUNTIME ERRORS:\n' + errors.join('\n'));
    }
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(err => { console.error(err); process.exit(1); });
