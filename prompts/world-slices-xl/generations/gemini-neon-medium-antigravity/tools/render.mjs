import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { buildBundle } from './build.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT_DIR, 'world-slices-xl.html');
const STILLS_DIR = path.join(ROOT_DIR, 'stills');

const RENDER_W = 2880;
const RENDER_H = 1620;
const EXPECTED_FRAME_BYTES = RENDER_W * RENDER_H * 4;
const FPS = 30;
const TOTAL_FRAMES = 3000;

// 12 curated timestamps covering overview, all 8 countries at ground level, 2 cut-face secrets, and molten core
const STILL_TIMESTAMPS = [
  { name: '01_overview.png', t: 0.4 },
  { name: '02_japan_paddies_shinkansen.png', t: 8.6 },
  { name: '03_egypt_nile_pyramids.png', t: 20.5 },
  { name: '04_cutface_egypt_tomb.png', t: 27.5 },
  { name: '05_iceland_waterfall_geyser.png', t: 33.2 },
  { name: '06_brazil_copacabana_christ.png', t: 43.3 },
  { name: '07_cutface_brazil_aquarium.png', t: 47.6 },
  { name: '08_usa_grand_canyon.png', t: 51.3 },
  { name: '09_india_taj_mahal.png', t: 60.8 },
  { name: '10_australia_harbour_opera.png', t: 70.1 },
  { name: '11_kenya_mara_crossing.png', t: 77.9 },
  { name: '12_molten_core_dive.png', t: 89.8 },
];

function parseArgs(argv) {
  const args = {
    start: 0,
    end: TOTAL_FRAMES - 1,
    out: path.join(ROOT_DIR, 'world-slices-xl.mp4'),
    chunkSize: 0,
    stillsOnly: false,
    extractStills: false,
    previewStills: false,
    headed: false,
    rebuild: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--start' && argv[i + 1] !== undefined) args.start = Number(argv[++i]);
    else if (a === '--end' && argv[i + 1] !== undefined) args.end = Number(argv[++i]);
    else if (a === '--out' && argv[i + 1] !== undefined) args.out = path.resolve(ROOT_DIR, argv[++i]);
    else if (a === '--chunk-size' && argv[i + 1] !== undefined) args.chunkSize = Number(argv[++i]);
    else if (a === '--stills-only') args.stillsOnly = true;
    else if (a === '--extract-stills') args.extractStills = true;
    else if (a === '--preview-stills') args.previewStills = true;
    else if (a === '--headed') args.headed = true;
    else if (a === '--rebuild') args.rebuild = true;
    else if (a === '--times' && argv[i + 1] !== undefined) {
      // Anteprime a tempi arbitrari (debug): --preview-stills --times 55.2,63.1
      const list = argv[++i].split(',').map(Number);
      STILL_TIMESTAMPS.length = 0;
      for (const t of list) STILL_TIMESTAMPS.push({ name: `dbg_t${t.toFixed(2)}.png`, t });
    }
  }
  return args;
}

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function runProcess(bin, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${path.basename(bin)} exited ${code}:\n${stderr}`));
    });
  });
}

async function extractStillsFromVideo(videoPath) {
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video not found for still extraction: ${videoPath}`);
  }
  fs.mkdirSync(STILLS_DIR, { recursive: true });
  for (const item of STILL_TIMESTAMPS) {
    const outPng = path.join(STILLS_DIR, item.name);
    await runProcess(ffmpegPath, [
      '-ss', item.t.toFixed(3),
      '-i', videoPath,
      '-frames:v', '1',
      '-y',
      outPng,
    ]);
    console.log(`[stills] Extracted ${outPng} (t=${item.t}s)`);
  }
}

async function probeVideo(videoPath) {
  const probeBin = ffprobeStatic?.path || ffprobeStatic;
  const { stdout } = await runProcess(probeBin, [
    '-v', 'error',
    '-show_format',
    '-show_streams',
    videoPath,
  ]);
  console.log(`[ffprobe] ${videoPath}:\n${stdout.trim()}`);
  return stdout;
}

function startRenderServer(onFrameBuffer) {
  return new Promise((resolve, reject) => {
    const htmlBuf = fs.readFileSync(HTML_PATH);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (req.method === 'GET' && (urlPath === '/' || urlPath === '/world-slices-xl.html')) {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(htmlBuf);
        return;
      }
      if (req.method === 'GET' && urlPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'POST' && urlPath === '/__frame') {
        const chunks = [];
        let total = 0;
        req.on('data', (chunk) => {
          chunks.push(chunk);
          total += chunk.length;
        });
        req.on('end', async () => {
          try {
            const buf = Buffer.concat(chunks, total);
            const frameIdx = Number(req.headers['x-frame'] || 0);
            await onFrameBuffer(buf, frameIdx);
            res.writeHead(200, { 'Content-Type': 'text/plain' });
            res.end('ok');
          } catch (err) {
            res.writeHead(500);
            res.end(String(err));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    const port = 41000 + Math.floor(Math.random() * 8000);
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

async function openRenderPage(executablePath, baseUrl, headed) {
  let browser = await chromium.launch({
    executablePath,
    headless: !headed,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });

  let context = await browser.newContext({
    viewport: { width: RENDER_W, height: RENDER_H },
    deviceScaleFactor: 1,
  });
  let page = await context.newPage();

  await page.goto(`${baseUrl}?render=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.ready), { timeout: 30000 });
  await page.evaluate(() => window.ready);

  let glInfo = await page.evaluate(() => window.__getWebGLDebugInfo());
  if (/swiftshader|llvmpipe|software/i.test(String(glInfo.renderer))) {
    if (!headed) {
      console.warn('[render] Headless fell back to SwiftShader; retrying headed...');
      await context.close();
      await browser.close();
      return openRenderPage(executablePath, baseUrl, true);
    }
    throw new Error(`Software WebGL renderer detected: ${glInfo.renderer}`);
  }
  if (glInfo.width !== RENDER_W || glInfo.height !== RENDER_H) {
    throw new Error(`Canvas size mismatch: ${glInfo.width}x${glInfo.height}`);
  }
  console.log(`[render] Hardware WebGL verified: ${glInfo.renderer} (${glInfo.width}x${glInfo.height})`);
  return { browser, context, page };
}

function spawnFfmpegEncoder(outPath) {
  const proc = spawn(
    ffmpegPath,
    [
      '-f', 'rawvideo',
      '-pix_fmt', 'rgba',
      '-s', `${RENDER_W}x${RENDER_H}`,
      '-r', String(FPS),
      '-i', 'pipe:0',
      '-vf', 'vflip,scale=1920:1080:flags=lanczos',
      '-c:v', 'libx264',
      '-profile:v', 'high',
      '-pix_fmt', 'yuv420p',
      '-crf', '16',
      '-preset', 'slow',
      '-movflags', '+faststart',
      '-an',
      '-y',
      outPath,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d.toString(); });

  const done = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}:\n${stderr}`));
    });
  });

  async function writeFrame(buf) {
    if (buf.length !== EXPECTED_FRAME_BYTES) {
      throw new Error(`Invalid frame byte size: ${buf.length} (expected ${EXPECTED_FRAME_BYTES})`);
    }
    if (!proc.stdin.write(buf)) {
      await new Promise((res) => proc.stdin.once('drain', res));
    }
  }

  async function close() {
    proc.stdin.end();
    await done;
  }

  return { writeFrame, close };
}

async function renderFrameRange(startFrame, endFrame, outPath, args) {
  const executablePath = findBrowserExecutable();
  if (!executablePath) throw new Error('Chrome/Edge not found');

  let frameHandler = async () => {};
  const { server, port } = await startRenderServer((buf, idx) => frameHandler(buf, idx));
  const baseUrl = `http://127.0.0.1:${port}/world-slices-xl.html`;
  const postUrl = `http://127.0.0.1:${port}/__frame`;

  let browser = null;
  let encoder = null;
  try {
    const opened = await openRenderPage(executablePath, baseUrl, args.headed);
    browser = opened.browser;
    const page = opened.page;

    if (args.previewStills) {
      fs.mkdirSync(STILLS_DIR, { recursive: true });
      let currentPngPath = null;
      frameHandler = async (buf) => {
        const tmpRaw = `${currentPngPath}.rgba`;
        fs.writeFileSync(tmpRaw, buf);
        await runProcess(ffmpegPath, [
          '-f', 'rawvideo',
          '-pix_fmt', 'rgba',
          '-s', `${RENDER_W}x${RENDER_H}`,
          '-i', tmpRaw,
          '-vf', 'vflip,scale=1920:1080:flags=lanczos',
          '-frames:v', '1',
          '-y',
          currentPngPath,
        ]);
        fs.unlinkSync(tmpRaw);
      };

      const t0 = Date.now();
      for (let i = 0; i < STILL_TIMESTAMPS.length; i++) {
        const item = STILL_TIMESTAMPS[i];
        currentPngPath = path.join(STILLS_DIR, `preview_${item.name}`);
        const fStart = Date.now();
        await page.evaluate(
          async ({ t, url, idx }) => {
            window.renderAt(t);
            await window.__postFrameRGBA(url, idx);
          },
          { t: item.t, url: postUrl, idx: i }
        );
        console.log(`[preview] ${item.name} (t=${item.t}s) rendered in ${Date.now() - fStart} ms`);
      }
      console.log(`[preview] Done ${STILLS_DIR} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      return;
    }

    encoder = spawnFfmpegEncoder(outPath);
    frameHandler = async (buf) => {
      await encoder.writeFrame(buf);
    };

    const count = endFrame - startFrame + 1;
    const t0 = Date.now();
    for (let f = startFrame; f <= endFrame; f++) {
      const t = f / FPS;
      await page.evaluate(
        async ({ tVal, url, frameIdx }) => {
          window.renderAt(tVal);
          await window.__postFrameRGBA(url, frameIdx);
        },
        { tVal: t, url: postUrl, frameIdx: f }
      );
      const doneCount = f - startFrame + 1;
      if (doneCount % 60 === 0 || f === endFrame) {
        const elapsed = (Date.now() - t0) / 1000;
        const fps = (doneCount / Math.max(0.01, elapsed)).toFixed(2);
        const eta = (((count - doneCount) / Math.max(0.01, doneCount)) * elapsed).toFixed(0);
        console.log(`[render] Frame ${f}/${endFrame} (${doneCount}/${count}, ${fps} fps, ETA ${eta}s)`);
      }
    }

    await encoder.close();
    encoder = null;
    console.log(`[render] Encoded ${outPath} (${count} frames) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } finally {
    if (encoder) {
      await encoder.close().catch(() => {});
    }
    if (browser) await browser.close();
    server.close();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.stillsOnly) {
    await extractStillsFromVideo(args.out);
    return;
  }

  if (!fs.existsSync(HTML_PATH) || args.rebuild) {
    await buildBundle();
  }

  if (args.previewStills) {
    await renderFrameRange(0, 0, args.out, args);
    return;
  }

  if (args.chunkSize > 0 && args.end - args.start + 1 > args.chunkSize) {
    const chunkFiles = [];
    const tmpDir = path.join(ROOT_DIR, '.render_chunks');
    fs.mkdirSync(tmpDir, { recursive: true });
    let idx = 0;
    for (let s = args.start; s <= args.end; s += args.chunkSize) {
      const e = Math.min(args.end, s + args.chunkSize - 1);
      const chunkOut = path.join(tmpDir, `chunk_${String(idx++).padStart(3, '0')}.mp4`);
      console.log(`[render] Rendering chunk ${s}..${e} -> ${chunkOut}`);
      await renderFrameRange(s, e, chunkOut, args);
      chunkFiles.push(chunkOut);
    }

    const listPath = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(
      listPath,
      chunkFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8'
    );
    await runProcess(ffmpegPath, [
      '-f', 'concat',
      '-safe', '0',
      '-i', listPath,
      '-c', 'copy',
      '-movflags', '+faststart',
      '-an',
      '-y',
      args.out,
    ]);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } else {
    await renderFrameRange(args.start, args.end, args.out, args);
  }

  await probeVideo(args.out);

  if (args.extractStills || (args.start === 0 && args.end === TOTAL_FRAMES - 1)) {
    await extractStillsFromVideo(args.out);
  }
}

main().catch((err) => {
  console.error('[render] FAILED:', err);
  process.exit(1);
});
