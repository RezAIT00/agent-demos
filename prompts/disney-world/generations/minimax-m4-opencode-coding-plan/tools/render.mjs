// Render the 12 s seamless loop to disney-world.mp4 (plus stills/) with Playwright + ffmpeg.
// usage: node tools/render.mjs [--ss=2] [--frames=360] [--fps=30] [--out=disney-world.mp4] [--stills=0,90,180,270]
// Each frame is rendered by window.renderAt(i / fps) at ss x supersampling, read back losslessly as PNG and
// piped to ffmpeg, which downsamples to 1080x1080 (lanczos) and encodes H.264 High yuv420p.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { root, startServer, launch, openPage } from './common.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)=(.*)$/s); return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1']; }));
const ss = parseFloat(args.ss || '2');
const fps = parseInt(args.fps || '30', 10);
const frames = parseInt(args.frames || '360', 10);
const out = path.resolve(root, args.out || 'disney-world.mp4');
const stillIdx = (args.stills || '0,90,180,270').split(',').map(Number).filter((i) => i >= 0 && i < frames);
const W = 1080, H = 1080;

const { server, port } = await startServer();
const browser = await launch();
let code = 0;
try {
  const { page, logs, ready, loadMs } = await openPage(browser, port, `render=1&ss=${ss}`, { width: W, height: H });
  if (!ready) { console.log('NOT READY\n' + logs.join('\n')); code = 1; }
  else {
    const gpu = await page.evaluate(() => window.__gpu);
    const size = await page.evaluate(() => { const c = document.getElementById('c'); return [c.width, c.height]; });
    console.log(`ready in ${loadMs} ms  gpu=${gpu}  canvas=${size.join('x')}`);
    const grab = async (t) => {
      const data = await page.evaluate((tt) => { window.renderAt(tt); return document.getElementById('c').toDataURL('image/png'); }, t);
      return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
    };
    await grab(0); await grab(0); // warm up: compile shaders, fill shadow map, prime post buffers

    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-vf', `scale=${W}:${H}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`,
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-crf', '16', '-preset', 'slow',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-movflags', '+faststart', '-an', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise((res) => ff.on('close', res));
    const t0 = Date.now();
    for (let i = 0; i < frames; i++) {
      const buf = await grab(i / fps);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % 30 === 0 || i === frames - 1) console.log(`frame ${i + 1}/${frames}  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }
    ff.stdin.end();
    const rc = await ffDone;
    console.log(`ffmpeg exit ${rc}  video ${((Date.now() - t0) / 1000).toFixed(1)} s  -> ${path.relative(root, out)}`);
    if (rc !== 0) code = 1;

    const stillDir = path.join(root, 'stills');
    fs.mkdirSync(stillDir, { recursive: true });
    for (const i of stillIdx) {
      const buf = await grab(i / fps);
      const name = `frame_${String(i).padStart(4, '0')}_t${(i / fps).toFixed(2)}s.png`;
      const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-i', '-', '-vf', `scale=${W}:${H}:flags=lanczos`, '-frames:v', '1', path.join(stillDir, name)], { input: buf });
      console.log(`still ${name}  ffmpeg exit ${r.status}`);
      if (r.status !== 0) code = 1;
    }
    const errs = logs.filter((l) => !/404|GPU stall|GL Driver Message/.test(l));
    if (errs.length) console.log('console:\n' + errs.slice(0, 40).join('\n'));
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(code);
