// Deterministic frame-by-frame capture of blockworld.html?demo=1 via window.renderAt -> ffmpeg (H.264 High, yuv420p, CRF 16)
// usage: node tools/capture.mjs out.mp4 [fps=60] [dur=30] [ssW=3840] [ssH=2160] [K=6] [start=0] [end=frames]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { launch } from './browser.mjs';
const root = path.resolve(new URL('..', import.meta.url).pathname);
const [out = 'blockworld.mp4', fps = '60', dur = '30', ssW = '3840', ssH = '2160', K = '6', start = '0', endArg] = process.argv.slice(2);
const FPS = +fps, N = Math.round(+dur * FPS), OW = 1920, OH = 1080; const end = endArg ? +endArg : N;
const port = 40000 + Math.floor(Math.random() * 9000);
const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${OW}x${OH}`, '-r', String(FPS), '-i', '-', '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out], { stdio: ['pipe', 'inherit', 'inherit'] });
let pending = Promise.resolve();
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/frame')) { const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => { const buf = Buffer.concat(chunks); pending = pending.then(() => new Promise(r => { if (!ff.stdin.write(buf)) ff.stdin.once('drain', r); else r(); })); res.writeHead(200); res.end('ok'); }); return; }
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/blockworld.html'; const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(port);
const { b, page } = await launch(1920, 1080);
const t0 = Date.now();
await page.goto(`http://localhost:${port}/blockworld.html?demo=1`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 600000 });
const gpu = await page.evaluate(() => { const gl = RENDER_.r.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); });
console.log('GPU:', gpu); if (/SwiftShader/i.test(gpu)) { console.error('Refusing to render on SwiftShader'); process.exit(1); }
await page.evaluate(([w, h]) => { const c = document.querySelector('#gl'); c.style.width = '1920px'; c.style.height = '1080px'; RENDER_.resize(w, h); }, [+ssW, +ssH]);
for (let i = +start; i < end; i++) {
  const t = i / FPS; const s = Date.now();
  await page.evaluate(async ([t, K, port]) => { const pix = await window.DEMO.capture(t, { K }); await fetch(`/frame?i=${t}`, { method: 'POST', body: pix }); }, [t, +K, port]);
  if (i % 30 === 0) console.log(`frame ${i}/${N} t=${t.toFixed(2)} ${(Date.now() - s)}ms elapsed ${((Date.now() - t0) / 60000).toFixed(1)}min`);
}
await pending; ff.stdin.end();
await new Promise(r => ff.on('close', r));
console.log('done in', ((Date.now() - t0) / 60000).toFixed(1), 'min');
await b.close(); server.close();
