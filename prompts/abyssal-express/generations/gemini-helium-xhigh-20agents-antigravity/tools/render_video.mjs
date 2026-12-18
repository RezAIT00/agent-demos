import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml'
};

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function getFreeBytesWindows(driveRoot = 'C:\\') {
  try {
    if (typeof fs.statfsSync === 'function') {
      const s = fs.statfsSync(driveRoot);
      return Number(s.bavail) * Number(s.bsize);
    }
  } catch {}
  return null;
}

function parseArgs(argv) {
  const opts = {
    out: 'out/abyssal_express.mp4',
    audio: 'out/soundtrack.wav',
    noAudio: false,
    w: 1080,
    h: 1350,
    fps: 60,
    duration: 45.0,
    start: 0.0,
    crf: 17,
    preset: 'medium',
    only: '',
    stubFilm: false,
    seed: '',
    logEvery: 60
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') opts.out = argv[++i];
    else if (a === '--audio') opts.audio = argv[++i];
    else if (a === '--no-audio') opts.noAudio = true;
    else if (a === '--w') opts.w = Number(argv[++i]);
    else if (a === '--h') opts.h = Number(argv[++i]);
    else if (a === '--fps') opts.fps = Number(argv[++i]);
    else if (a === '--duration') opts.duration = Number(argv[++i]);
    else if (a === '--start') opts.start = Number(argv[++i]);
    else if (a === '--crf') opts.crf = Number(argv[++i]);
    else if (a === '--preset') opts.preset = argv[++i];
    else if (a === '--only') opts.only = argv[++i];
    else if (a === '--stub-film') opts.stubFilm = true;
    else if (a === '--seed') opts.seed = argv[++i];
    else if (a === '--log-every') opts.logEvery = Math.max(1, Number(argv[++i]));
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/render_video.mjs [--out out/abyssal_express.mp4] [--audio out/soundtrack.wav | --no-audio] [--w 1080] [--h 1350] [--fps 60] [--duration 45] [--start 0] [--crf 17] [--preset medium|slow] [--only csv] [--stub-film] [--seed n]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

function readExactRequestBody(req, expectedBytes, dstBuf) {
  return new Promise((resolve, reject) => {
    let total = 0;
    req.on('data', (chunk) => {
      if (total + chunk.length > expectedBytes) {
        reject(new Error(`Frame payload too large: ${total + chunk.length} > ${expectedBytes}`));
        req.destroy();
        return;
      }
      chunk.copy(dstBuf, total);
      total += chunk.length;
    });
    req.on('end', () => {
      if (total !== expectedBytes) {
        reject(new Error(`Frame size mismatch: got ${total}, expected ${expectedBytes}`));
        return;
      }
      resolve(dstBuf);
    });
    req.on('error', reject);
  });
}

function writeWithBackpressure(stream, buf) {
  return new Promise((resolve, reject) => {
    if (stream.destroyed || !stream.writable) {
      reject(new Error('ffmpeg stdin is not writable'));
      return;
    }
    const onError = (err) => {
      reject(err);
    };
    stream.once('error', onError);
    stream.write(buf, (err) => {
      stream.off('error', onError);
      if (err) reject(err);
      else resolve();
    });
  });
}

function formatTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m${String(rem).padStart(2, '0')}s` : `${rem}s`;
}

function startRenderServer(rootDir, { expectedBytes, onFrame }) {
  const sharedFrameBuf = Buffer.allocUnsafe(expectedBytes);
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

      if (req.method === 'POST' && urlPath === '/__frame') {
        try {
          const buf = await readExactRequestBody(req, expectedBytes, sharedFrameBuf);
          const idxHeader = Number(req.headers['x-frame-index'] ?? -1);
          await onFrame(buf, idxHeader);
          res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
          res.end('ok');
        } catch (err) {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
          }
          res.end(err?.message || String(err));
        }
        return;
      }

      if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      if (urlPath === '/__manifest.json') {
        const mods = [];
        const modRoot = path.join(rootDir, 'src', 'modules');
        if (fs.existsSync(modRoot)) {
          for (const d of fs.readdirSync(modRoot)) {
            if (fs.existsSync(path.join(modRoot, d, 'index.js'))) mods.push(d);
          }
        }
        const hasFilm = fs.existsSync(path.join(rootDir, 'src', 'film', 'index.js'));
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ modules: mods, hasFilm }));
        return;
      }

      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(full).pipe(res);
    });

    const port = 41000 + Math.floor(Math.random() * 8000);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    server.on('error', reject);
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const totalFrames = Math.round(opts.duration * opts.fps);
  if (totalFrames <= 0) throw new Error(`Invalid frame count: ${totalFrames}`);
  if (opts.w % 2 !== 0 || opts.h % 2 !== 0) {
    throw new Error(`Width and height must be even for yuv420p (got ${opts.w}x${opts.h})`);
  }

  const freeBytesStart = getFreeBytesWindows('C:\\');
  if (freeBytesStart !== null) {
    const freeGB = (freeBytesStart / (1024 ** 3)).toFixed(2);
    console.log(`[render] Disk free on C:\\: ${freeGB} GB`);
    if (freeBytesStart < 500 * 1024 * 1024) {
      throw new Error(`Insufficient free space on C:\\ (${freeGB} GB < 0.50 GB)`);
    }
  }

  const outPath = path.resolve(ROOT, opts.out);
  const outDir = path.dirname(outPath);
  fs.mkdirSync(outDir, { recursive: true });
  const tmpOutPath = path.join(outDir, `.render_${process.pid}_${path.basename(outPath)}`);

  const audioPath = opts.noAudio ? null : path.resolve(ROOT, opts.audio);
  const useAudio = Boolean(audioPath && fs.existsSync(audioPath));
  if (!opts.noAudio && !useAudio) {
    throw new Error(`Audio file not found: ${audioPath} (pass --no-audio to render video only)`);
  }

  const expectedBytes = opts.w * opts.h * 4;
  const gop = Math.max(opts.fps, opts.fps * 2);

  const ffmpegArgs = [
    '-y',
    '-hide_banner',
    '-loglevel', 'warning',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${opts.w}x${opts.h}`,
    '-r', String(opts.fps),
    '-i', 'pipe:0'
  ];

  if (useAudio) {
    ffmpegArgs.push('-i', audioPath);
    ffmpegArgs.push('-map', '0:v:0', '-map', '1:a:0');
  } else {
    ffmpegArgs.push('-map', '0:v:0', '-an');
  }

  ffmpegArgs.push(
    '-vf', 'vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv,format=yuv420p',
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-preset', opts.preset,
    '-crf', String(opts.crf),
    '-pix_fmt', 'yuv420p',
    '-g', String(gop),
    '-bf', '2',
    '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv'
  );

  if (useAudio) {
    const exactDur = (totalFrames / opts.fps).toFixed(6);
    ffmpegArgs.push(
      '-af', `apad=whole_dur=${exactDur}`,
      '-c:a', 'aac',
      '-profile:a', 'aac_low',
      '-ar', '48000',
      '-ac', '2',
      '-b:a', '256k',
      '-t', exactDur
    );
  }

  ffmpegArgs.push(
    '-movflags', '+faststart',
    '-video_track_timescale', '15360',
    '-f', 'mp4',
    tmpOutPath
  );

  console.log(`[render] Target: ${opts.w}x${opts.h} @ ${opts.fps} fps, ${totalFrames} frames (${(totalFrames / opts.fps).toFixed(3)} s), crf=${opts.crf} preset=${opts.preset}, audio=${useAudio ? path.relative(ROOT, audioPath) : 'none'}`);

  const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffStderr = '';
  let ffExited = false;
  let ffExitCode = null;
  let ffSignal = null;
  ff.stderr.on('data', (chunk) => { ffStderr += chunk.toString(); });
  const ffDone = new Promise((resolve) => {
    ff.on('close', (code, signal) => {
      ffExited = true;
      ffExitCode = code;
      ffSignal = signal;
      resolve({ code, signal });
    });
  });

  let framesReceived = 0;
  let browser = null;
  let server = null;
  let cleaningUp = false;

  const cleanupOnAbort = async () => {
    if (cleaningUp) return;
    cleaningUp = true;
    try { if (browser) await browser.close(); } catch {}
    try { if (server) server.close(); } catch {}
    try { if (!ffExited && ff.pid) ff.kill('SIGKILL'); } catch {}
    try { if (fs.existsSync(tmpOutPath)) fs.unlinkSync(tmpOutPath); } catch {}
  };

  const onSig = () => {
    cleanupOnAbort().finally(() => process.exit(130));
  };
  process.once('SIGINT', onSig);
  process.once('SIGTERM', onSig);

  const startedAt = Date.now();
  let lastLogAt = startedAt;
  let lastLogFrame = 0;

  const srv = await startRenderServer(ROOT, {
    expectedBytes,
    onFrame: async (buf, idxHeader) => {
      if (ffExited) {
        throw new Error(`ffmpeg exited early (code=${ffExitCode}, signal=${ffSignal}): ${ffStderr}`);
      }
      if (idxHeader >= 0 && idxHeader !== framesReceived) {
        throw new Error(`Out-of-order frame received: got ${idxHeader}, expected ${framesReceived}`);
      }
      await writeWithBackpressure(ff.stdin, buf);
      framesReceived++;

      if (framesReceived % opts.logEvery === 0 || framesReceived === totalFrames || framesReceived === 1) {
        const now = Date.now();
        const elapsed = (now - startedAt) / 1000;
        const winDt = Math.max(0.001, (now - lastLogAt) / 1000);
        const winFps = (framesReceived - lastLogFrame) / winDt;
        const avgFps = framesReceived / Math.max(0.001, elapsed);
        const rem = (totalFrames - framesReceived) / Math.max(0.01, avgFps);
        const pct = ((framesReceived / totalFrames) * 100).toFixed(1);
        const rssMB = Math.round(process.memoryUsage().rss / (1024 * 1024));
        console.log(`[render] frame ${framesReceived}/${totalFrames} (${pct}%) | t=${(opts.start + (framesReceived - 1) / opts.fps).toFixed(3)}s | ${winFps.toFixed(1)} fps (avg ${avgFps.toFixed(1)}) | rss ${rssMB}MB | elapsed ${formatTime(elapsed)} | ETA ${formatTime(rem)}`);
        lastLogAt = now;
        lastLogFrame = framesReceived;
      }
      if (framesReceived % 15 === 0 && typeof global.gc === 'function') {
        global.gc();
      }
    }
  });
  server = srv.server;
  const port = srv.port;

  try {
    const exe = findBrowserExecutable();
    browser = await chromium.launch({
      headless: true,
      executablePath: exe,
      args: [
        '--use-angle=d3d11',
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--enable-unsafe-swiftshader=false',
        '--disable-dev-shm-usage',
        '--no-sandbox'
      ]
    });

    const page = await browser.newPage({
      viewport: { width: opts.w, height: opts.h },
      deviceScaleFactor: 1
    });

    const errors = [];
    const warnings = [];
    page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`CONSOLE_ERROR: ${m.text()}`);
      else if (m.type() === 'warning') warnings.push(m.text());
    });

    const qs = new URLSearchParams({ w: String(opts.w), h: String(opts.h), t: String(opts.start) });
    if (opts.only) qs.set('only', opts.only);
    if (opts.stubFilm) qs.set('stubFilm', '1');
    if (opts.seed) qs.set('seed', String(opts.seed));

    await page.goto(`http://127.0.0.1:${port}/index.html?${qs}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120000
    });

    const initInfo = await page.evaluate(async () => {
      const meta = await window.ready;
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const canvas = document.querySelector('canvas');
      if (!canvas) throw new Error('No <canvas> found on page');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) throw new Error('No WebGL context on <canvas>');

      // Detect any visible DOM overlays sitting on top of the canvas
      const overlays = [];
      for (const el of document.body.children) {
        if (el === canvas || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
        const st = getComputedStyle(el);
        if (st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity) > 0.01) {
          overlays.push(`${el.tagName}${el.id ? '#' + el.id : ''}${el.className ? '.' + String(el.className).replace(/\s+/g, '.') : ''}`);
        }
      }

      return {
        rendererInfo: meta?.rendererInfo || '',
        sources: meta?.sources || {},
        canvasW: canvas.width,
        canvasH: canvas.height,
        isWebGL2: typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
        overlays
      };
    });

    console.log(`[render] GPU: ${initInfo.rendererInfo}`);
    console.log(`[render] Sources: ${JSON.stringify(initInfo.sources)}`);
    if (/swiftshader|llvmpipe|software/i.test(initInfo.rendererInfo)) {
      throw new Error(`Refusing software renderer: ${initInfo.rendererInfo}`);
    }
    if (initInfo.canvasW !== opts.w || initInfo.canvasH !== opts.h) {
      throw new Error(`Canvas size mismatch: got ${initInfo.canvasW}x${initInfo.canvasH}, expected ${opts.w}x${opts.h}`);
    }
    if (initInfo.overlays.length > 0) {
      console.warn(`[render] WARNING: visible DOM overlay(s) detected over <canvas> (gl.readPixels will NOT capture them): ${initInfo.overlays.join(', ')}`);
    }

    const chunkFrames = 30;
    for (let base = 0; base < totalFrames; base += chunkFrames) {
      const count = Math.min(chunkFrames, totalFrames - base);
      await page.evaluate(async ({ base, count, start, fps, w, h, isWebGL2 }) => {
        const canvas = document.querySelector('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!window.__renderReadBuf || window.__renderReadBuf.length !== w * h * 4) {
          window.__renderReadBuf = new Uint8Array(w * h * 4);
        }
        const buf = window.__renderReadBuf;

        for (let k = 0; k < count; k++) {
          const i = base + k;
          const t = start + i / fps;
          window.renderFrame(t);

          const prevFbo = gl.getParameter(isWebGL2 ? gl.READ_FRAMEBUFFER_BINDING : gl.FRAMEBUFFER_BINDING);
          if (isWebGL2) {
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
          } else {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          }
          const prevPackAlign = gl.getParameter(gl.PACK_ALIGNMENT);
          if (prevPackAlign !== 4) gl.pixelStorei(gl.PACK_ALIGNMENT, 4);

          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);

          if (prevPackAlign !== 4) gl.pixelStorei(gl.PACK_ALIGNMENT, prevPackAlign);
          if (prevFbo !== null) {
            if (isWebGL2) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prevFbo);
            else gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
          }

          const resp = await fetch('/__frame', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/octet-stream',
              'X-Frame-Index': String(i)
            },
            body: buf
          });
          if (!resp.ok) {
            const msg = await resp.text().catch(() => '');
            throw new Error(`Frame ${i} upload failed (${resp.status}): ${msg}`);
          }
        }
      }, { base, count, start: opts.start, fps: opts.fps, w: opts.w, h: opts.h, isWebGL2: initInfo.isWebGL2 });
    }

    // Close ffmpeg stdin cleanly and wait for muxing/faststart to finish
    await new Promise((resolve) => ff.stdin.end(resolve));
    const { code, signal } = await ffDone;
    if (code !== 0) {
      throw new Error(`ffmpeg exited with code ${code} (signal=${signal}): ${ffStderr}`);
    }
    if (framesReceived !== totalFrames) {
      throw new Error(`Frame count mismatch: streamed ${framesReceived}, expected ${totalFrames}`);
    }

    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    fs.renameSync(tmpOutPath, outPath);

    const stat = fs.statSync(outPath);
    const totalSec = (Date.now() - startedAt) / 1000;
    const freeBytesEnd = getFreeBytesWindows('C:\\');

    console.log(JSON.stringify({
      ok: true,
      out: outPath,
      bytes: stat.size,
      mb: Number((stat.size / (1024 * 1024)).toFixed(2)),
      frames: framesReceived,
      fps: opts.fps,
      durationSec: Number((totalFrames / opts.fps).toFixed(6)),
      elapsedSec: Number(totalSec.toFixed(2)),
      avgRenderFps: Number((framesReceived / Math.max(0.001, totalSec)).toFixed(2)),
      freeDiskGB: freeBytesEnd !== null ? Number((freeBytesEnd / (1024 ** 3)).toFixed(2)) : null,
      audio: useAudio ? audioPath : null,
      renderer: initInfo.rendererInfo,
      consoleErrors: errors.length,
      consoleWarnings: warnings.length,
      errors
    }, null, 2));

    if (errors.length > 0) {
      console.error(`[render] WARNING: ${errors.length} browser error(s) occurred during render.`);
      process.exitCode = 1;
    }
  } catch (err) {
    await cleanupOnAbort();
    throw err;
  } finally {
    process.off('SIGINT', onSig);
    process.off('SIGTERM', onSig);
    try { if (browser) await browser.close(); } catch {}
    try { if (server) server.close(); } catch {}
  }
}

main().catch((err) => {
  console.error('[render] FAILED:', err?.stack || err);
  process.exit(1);
});
