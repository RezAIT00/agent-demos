import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { openShowcasePage, parseArgs, ROOT } from './common.mjs';

const { positional, flags } = parseArgs(process.argv.slice(2));
const outArg = positional[0] || 'out/contact_sheet.jpg';
const outPath = path.resolve(ROOT, outArg);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const cols = Number(flags.cols || 8);
const rows = Number(flags.rows || 5);
const total = cols * rows;
const tStart = flags.start !== undefined ? Number(flags.start) : 0;
const tEnd = flags.end !== undefined ? Number(flags.end) : 39.8;
const tileW = Number(flags.tileW || 270);
const tileH = Number(flags.tileH || 338);

const times = [];
if (flags.times) {
  for (const s of String(flags.times).split(',')) {
    const v = Number(s.trim());
    if (Number.isFinite(v)) times.push(v);
  }
} else {
  for (let i = 0; i < total; i++) {
    const frac = total === 1 ? 0 : i / (total - 1);
    times.push(Number((tStart + frac * (tEnd - tStart)).toFixed(3)));
  }
}

const qp = new URLSearchParams();
if (flags.real) qp.set('realOnly', '1');
if (flags.stub) qp.set('stub', String(flags.stub));

let session = null;
try {
  session = await openShowcasePage({
    width: 1080,
    height: 1350,
    query: qp.toString()
  });

  // Add subtle timestamp label badge only for contact sheet inspection
  await session.page.evaluate(() => {
    const el = document.createElement('div');
    el.id = '__qa_ts';
    el.style.cssText = [
      'position:fixed',
      'top:14px',
      'left:14px',
      'z-index:99999',
      'background:rgba(0,0,0,0.72)',
      'color:#ffffff',
      'font:bold 34px Consolas, monospace',
      'padding:6px 14px',
      'border-radius:6px',
      'border:2px solid rgba(255,255,255,0.4)'
    ].join(';');
    document.body.appendChild(el);
  });

  const vf = `scale=${tileW}:${tileH}:flags=lanczos,tile=${cols}x${rows}:padding=4:margin=4:color=0x10141c`;
  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-c:v', 'png',
    '-framerate', '1',
    '-i', 'pipe:0',
    '-vf', vf,
    '-frames:v', '1',
    '-q:v', '2',
    outPath
  ];
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffStderr = '';
  ff.stderr.on('data', (d) => { ffStderr += d.toString(); });
  const ffDone = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${ffStderr.slice(-1000)}`));
    });
  });

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    await session.page.evaluate(async (time) => {
      await window.renderFrame(time);
      const gl = window.__renderer?.getContext?.();
      if (gl) gl.finish();
      const badge = document.getElementById('__qa_ts');
      if (badge) badge.textContent = `${time.toFixed(2)}s`;
    }, t);

    const pngBuf = await session.page.screenshot({ type: 'png' });
    if (!ff.stdin.write(pngBuf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
  }
  ff.stdin.end();
  await ffDone;

  console.log(
    JSON.stringify({
      ok: true,
      out: outPath,
      frames: times.length,
      grid: `${cols}x${rows}`,
      sources: session.meta.sources,
      gpu: session.meta.gpu.renderer
    }, null, 2)
  );
} catch (err) {
  console.error('[contact_sheet] ERROR:', err.message || err);
  process.exitCode = 1;
} finally {
  if (session) await session.close();
}
