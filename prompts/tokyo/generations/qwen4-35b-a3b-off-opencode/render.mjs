import { chromium } from 'playwright-core';
import { spawn } from 'child_process';
import { createWriteStream } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30, DUR = 12, N = FPS * DUR;         // 360 frames
const SIZE = Number(process.env.SIZE || 1080);   // output size
const SS = Number(process.env.SS || 2);          // supersample
const PORT = Number(process.env.PORT || 47831);
const OUT = process.argv[2] || 'tokyo.mp4';
const START = Number(process.env.START || 0);
const END = Number(process.env.END || N);

const http = await import('http');
const fs = await import('fs');
const server = http.createServer((req,res)=>{
  const p = path.join(__dirname, req.url === '/' ? 'tokyo.html' : req.url.split('?')[0]);
  fs.readFile(p, (err,data)=>{
    if (err){ res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, {'Content-Type': p.endsWith('.html')?'text/html':'application/octet-stream'});
    res.end(data);
  });
});
await new Promise(r=>server.listen(PORT, r));

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: [
    '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader', '--disable-gpu-driver-bug-workarounds',
    `--window-size=${SIZE*SS},${SIZE*SS}`,
    '--force-color-profile=srgb', '--hide-scrollbars', '--disable-lcd-text',
  ],
});
const page = await browser.newPage({ viewport: { width: SIZE*SS, height: SIZE*SS }, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type()==='error') console.log('PAGE ERR:', m.text()); });
page.on('pageerror', e => console.log('PAGE EXC:', e.message));

await page.goto(`http://127.0.0.1:${PORT}/tokyo.html?render=1`, { waitUntil: 'networkidle' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });

/* verify GPU */
const gpu = await page.evaluate(()=>{
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
});
console.log('WebGL renderer:', gpu);

/* ffmpeg pipe */
const ffmpeg = spawn('ffmpeg', [
  '-y',
  '-f', 'image2pipe', '-framerate', String(FPS), '-i', 'pipe:0',
  '-vf', `scale=${SIZE}:${SIZE}:flags=lanczos`,
  '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
  '-crf', '17', '-preset', 'slow',
  '-r', String(FPS), '-movflags', '+faststart', '-an',
  OUT
], { stdio: ['pipe','ignore','pipe'] });
let ferr = '';
ffmpeg.stderr.on('data', d=>{ ferr += d; });
const done = new Promise((res,rej)=>{ ffmpeg.on('close', c=> c===0?res():rej(new Error('ffmpeg exit '+c+'\n'+ferr.slice(-2000)))); ffmpeg.on('error', rej); });

const t0 = Date.now();
for (let i = START; i < END; i++){
  const t = i / FPS;
  const dataUrl = await page.evaluate((t)=>{
    window.renderAt(t);
    return document.querySelector('canvas').toDataURL('image/png');
  }, t);
  const nodeBuf = Buffer.from(dataUrl.split(',')[1], 'base64');
  if (!ffmpeg.stdin.write(nodeBuf)) await new Promise(r=>ffmpeg.stdin.once('drain', r));
  if (i % 30 === 0) console.log(`frame ${i}/${END}  ${((Date.now()-t0)/1000).toFixed(1)}s`);
}
ffmpeg.stdin.end();
await done;
await browser.close();
server.close();
console.log(`Done in ${((Date.now()-t0)/1000).toFixed(1)}s`);
