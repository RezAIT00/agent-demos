// Frame-by-frame film capture: window.renderFrame(t) -> grabFrame() (raw RGB) -> ffmpeg stdin.
// usage: node capture/film.mjs [sub=8] [first=0] [last=899]
// Writes capture/titan-video.mp4 (video only; audio is muxed by capture/mux.sh) and capture/events.json.
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { openFilm, ROOT } from './browser.mjs';
const SUB = +(process.argv[2] || 8), FIRST = +(process.argv[3] || 0), LAST = +(process.argv[4] || 899);
const FPS = 60, W = 1920, H = 1080;
const outVid = path.join(ROOT, 'capture', 'titan-video.mp4');
const t0 = Date.now();
const { page, info, close } = await openFilm({ tag: 'cap', sub: SUB });
fs.writeFileSync(path.join(ROOT, 'capture', 'events.json'), JSON.stringify(await page.evaluate('window.getEventLog()'), null, 1));
fs.writeFileSync(path.join(ROOT, 'capture', 'render-info.json'), JSON.stringify(info, null, 1));
const ffArgs = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-vf', 'vflip', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '16', '-g', '60',
  '-r', String(FPS), '-fps_mode', 'cfr', '-movflags', '+faststart', outVid];
console.log('[ffmpeg]', ffArgs.join(' '));
const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
console.log('[ffmpeg] pid', ff.pid);
const write = (buf) => new Promise(res => { if (ff.stdin.write(buf)) res(); else ff.stdin.once('drain', res); });
try {
  for (let i = FIRST; i <= LAST; i++) {
    const t = i / FPS;
    await page.evaluate(`window.renderFrame(${t})`);
    const b64 = await page.evaluate('window.grabFrame()');
    const buf = Buffer.from(b64, 'base64'); if (buf.length !== W * H * 3) throw new Error('bad frame size ' + buf.length);
    await write(buf);
    if (i % 30 === 0 || i === LAST) { const el = (Date.now() - t0) / 1000; console.log(`frame ${i}/${LAST}  t=${t.toFixed(3)}  elapsed ${el.toFixed(0)}s  ${(el / (i - FIRST + 1)).toFixed(2)} s/frame`); }
  }
} finally {
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await close();
  console.log('[done] video', outVid, 'in', ((Date.now() - t0) / 1000).toFixed(0), 's');
}
