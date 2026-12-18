import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { openShowcasePage, parseArgs, ROOT } from './common.mjs';

const { positional, flags } = parseArgs(process.argv.slice(2));
const outArg = positional[0] || 'out/first_light.mp4';
const outPath = path.resolve(ROOT, outArg);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const WIDTH = 1080;
const HEIGHT = 1350;
const FPS = 60;
const TOTAL_FRAMES = Number(flags.frames || 2400);
const DURATION = TOTAL_FRAMES / FPS;
const CRF = String(flags.crf || 17);
const PRESET = String(flags.preset || 'slow');
const AUDIO = flags.audio ? path.resolve(ROOT, String(flags.audio)) : null;
const REQ_MODE = String(flags.mode || 'auto'); // auto | rgba | png
const REAL_ONLY = flags.real !== false; // default true for final render unless --allow-stubs

const qp = new URLSearchParams();
if (REAL_ONLY && !flags['allow-stubs']) qp.set('realOnly', '1');
if (flags.stub) qp.set('stub', String(flags.stub));

let ff = null;
let ffStderr = '';
let ffDone = null;
let frameResolver = null;
let expectedFrames = 0;

function writeToFfmpeg(buf) {
  return new Promise((resolve, reject) => {
    if (!ff || ff.killed || ff.stdin.destroyed) {
      reject(new Error('ffmpeg stdin is closed'));
      return;
    }
    const ok = ff.stdin.write(buf, (err) => {
      if (err) reject(err);
    });
    if (ok) resolve();
    else ff.stdin.once('drain', resolve);
  });
}

let session = null;
const tStartAll = Date.now();
try {
  let received = 0;
  const onFrame = async (buf) => {
    if (buf.length !== WIDTH * HEIGHT * 4) {
      throw new Error(`Unexpected RGBA frame size: ${buf.length} (expected ${WIDTH * HEIGHT * 4})`);
    }
    await writeToFfmpeg(buf);
    received++;
    if (received % 120 === 0 || received === expectedFrames) {
      const elapsed = (Date.now() - tStartAll) / 1000;
      const fps = received / Math.max(elapsed, 0.001);
      const eta = (expectedFrames - received) / Math.max(fps, 0.001);
      console.log(
        `[render] frame ${received}/${expectedFrames} (${((received / expectedFrames) * 100).toFixed(1)}%) - ${fps.toFixed(2)} fps - elapsed ${elapsed.toFixed(1)}s - ETA ${eta.toFixed(1)}s`
      );
    }
    if (frameResolver) {
      const r = frameResolver;
      frameResolver = null;
      r();
    }
  };

  session = await openShowcasePage({
    width: WIDTH,
    height: HEIGHT,
    query: qp.toString(),
    onFrame,
    timeoutMs: 180000
  });

  console.log('[render] GPU:', session.meta.gpu.renderer);
  console.log('[render] Sources:', session.meta.sources);

  // Detect if there are any visible non-canvas DOM overlays (e.g. HTML title card)
  let mode = REQ_MODE;
  if (mode === 'auto') {
    const hasDomOverlay = await session.page.evaluate(async () => {
      const probeTimes = [0.5, 10.0, 25.0, 36.5, 38.0, 39.2];
      for (const t of probeTimes) {
        await window.renderFrame(t);
        const els = document.body.querySelectorAll('*');
        for (const el of els) {
          if (el.id === 'app' || el.id === 'scene' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) <= 0.001) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && (el.textContent?.trim() || st.backgroundImage !== 'none' || el.tagName === 'CANVAS' || el.tagName === 'SVG')) {
            return { found: true, t, tag: el.tagName, id: el.id, className: el.className };
          }
        }
      }
      return { found: false };
    });
    console.log('[render] DOM overlay check:', hasDomOverlay);
    mode = hasDomOverlay.found ? 'png' : 'rgba';
  }
  console.log(`[render] Capture mode: ${mode} (piped straight to ffmpeg stdin, zero PNGs on disk)`);

  expectedFrames = TOTAL_FRAMES;
  const inputArgs =
    mode === 'rgba'
      ? ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${WIDTH}x${HEIGHT}`, '-r', String(FPS), '-i', 'pipe:0']
      : ['-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', 'pipe:0'];

  const audioArgs = [];
  if (AUDIO) {
    if (!fs.existsSync(AUDIO)) {
      throw new Error(`Audio file not found: ${AUDIO}`);
    }
    audioArgs.push('-i', AUDIO);
  }

  const vf =
    mode === 'rgba'
      ? 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'
      : 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p';
  const encodeArgs = [
    '-y',
    ...inputArgs,
    ...audioArgs,
    '-map', '0:v:0',
    ...(AUDIO ? ['-map', '1:a:0'] : []),
    '-vf', vf,
    '-frames:v', String(TOTAL_FRAMES),
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level:v', '4.2',
    '-preset', PRESET,
    '-crf', CRF,
    '-pix_fmt', 'yuv420p',
    '-r', String(FPS),
    '-g', String(FPS * 2),
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    ...(AUDIO ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-af', `apad=whole_dur=${DURATION}`] : []),
    '-t', String(DURATION),
    '-movflags', '+faststart',
    outPath
  ];

  ff = spawn('ffmpeg', encodeArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  ff.stderr.on('data', (d) => { ffStderr += d.toString(); });
  ffDone = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg failed with exit code ${code}: ${ffStderr.slice(-2000)}`));
    });
  });

  if (mode === 'rgba') {
    await session.page.evaluate(async ({ totalFrames, fps, width, height }) => {
      const gl = window.__renderer.getContext();
      const buf = new Uint8Array(width * height * 4);
      for (let i = 0; i < totalFrames; i++) {
        const t = i / fps;
        await window.renderFrame(t);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.finish();
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const res = await fetch(`/__frame?i=${i}`, { method: 'POST', body: buf });
        if (!res.ok) {
          throw new Error(`Frame upload failed at ${i}: ${res.status} ${await res.text()}`);
        }
      }
    }, { totalFrames: TOTAL_FRAMES, fps: FPS, width: WIDTH, height: HEIGHT });
  } else {
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const t = i / FPS;
      await session.page.evaluate(async (time) => {
        await window.renderFrame(time);
        const gl = window.__renderer?.getContext?.();
        if (gl) gl.finish();
      }, t);
      const pngBuf = await session.page.screenshot({ type: 'png' });
      await writeToFfmpeg(pngBuf);
      if ((i + 1) % 60 === 0 || i + 1 === TOTAL_FRAMES) {
        const elapsed = (Date.now() - tStartAll) / 1000;
        const fps = (i + 1) / Math.max(elapsed, 0.001);
        const eta = (TOTAL_FRAMES - (i + 1)) / Math.max(fps, 0.001);
        console.log(
          `[render] frame ${i + 1}/${TOTAL_FRAMES} (${(((i + 1) / TOTAL_FRAMES) * 100).toFixed(1)}%) - ${fps.toFixed(2)} fps - elapsed ${elapsed.toFixed(1)}s - ETA ${eta.toFixed(1)}s`
        );
      }
    }
  }

  ff.stdin.end();
  await ffDone;

  const stat = fs.statSync(outPath);
  const totalSec = (Date.now() - tStartAll) / 1000;
  console.log(
    JSON.stringify({
      ok: true,
      out: outPath,
      frames: TOTAL_FRAMES,
      mode,
      sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
      renderSeconds: Number(totalSec.toFixed(2)),
      gpu: session.meta.gpu.renderer,
      sources: session.meta.sources,
      consoleErrors: session.consoleErrors,
      pageErrors: session.pageErrors
    }, null, 2)
  );
} catch (err) {
  console.error('[render] ERROR:', err.message || err);
  try { ff?.stdin?.destroy(); ff?.kill(); } catch {}
  process.exitCode = 1;
} finally {
  if (session) await session.close();
}
