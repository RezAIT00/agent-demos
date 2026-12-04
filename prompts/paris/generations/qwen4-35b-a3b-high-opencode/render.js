const { chromium } = require('playwright-core');
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FPS = 30, FRAMES = 420, DUR = 14;
const MODE = process.argv[2] === '--stills' ? 'stills' : 'video';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const f = path.join(DIR, req.url === '/' ? 'paris.html' : req.url.split('?')[0]);
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    res.end(d);
  });
});

function once(em, ev) { return new Promise(r => em.once(ev, r)); }

(async () => {
  const t0 = Date.now();
  const port = 40000 + Math.floor(Math.random() * 20000);
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  const browser = await chromium.launch({
    executablePath: EDGE,
    headless: true,
    args: [
      '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
      '--hide-scrollbars', '--force-device-scale-factor=1',
      '--disable-gpu-vsync', '--enable-unsafe-webgpu'
    ]
  });
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('PAGE ERROR:', e.stack || e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('PAGE CONSOLE:', m.text()); });
  page.on('requestfailed', r => console.log('REQ FAIL:', r.url()));
  page.on('response', r => { if (r.status() === 404) console.log('404:', r.url()); });
  await page.goto(`http://127.0.0.1:${port}/paris.html`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  const gpu = await page.evaluate('window.__gpu');
  console.log('GPU renderer:', gpu);
  if (/swiftshader/i.test(gpu)) { console.log('ABORT: SwiftShader in use'); process.exit(2); }
  await page.evaluate('window.__setLive(false)');

  const shot = async (t, file) => {
    await page.evaluate(tt => window.renderAt(tt), t);
    const buf = await page.screenshot({ type: 'png' });
    if (file) fs.writeFileSync(file, buf);
    return buf;
  };

  if (MODE === 'stills') {
    const picks = [0, 105, 210, 315, 419];
    if (process.argv.includes('--dbg')) {
      await shot(7, path.join(DIR, 'stills', 'dbg_a.png'));
      await page.evaluate(() => { window.__dbgHide('smoke'); });
      await shot(7, path.join(DIR, 'stills', 'dbg_b.png'));
      const pp = await page.evaluate(() => window.__puffPos());
      console.log('PUFFS@7:', JSON.stringify(pp));
      await page.evaluate(() => { window.__dbgHide('parasol'); });
      await shot(7, path.join(DIR, 'stills', 'dbg_c.png'));
      console.log('dbg done');
    } else {
      for (const f of picks) {
        await shot(f / FPS, path.join(DIR, 'stills', `f${String(f).padStart(3, '0')}.png`));
        console.log('still frame', f, ((Date.now() - t0) / 1000).toFixed(1) + 's');
      }
    }
  } else {
    const ff = spawn('ffmpeg', [
      '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'png', '-i', '-',
      '-vf', 'scale=1280:720:flags=lanczos',
      '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
      '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', '-an', path.join(DIR, 'paris.mp4')
    ], { stdio: ['pipe', 'ignore', 'pipe'] });
    ff.stderr.on('data', d => { const s = d.toString(); if (/error/i.test(s)) process.stderr.write(s); });
    for (let i = 0; i < FRAMES; i++) {
      const buf = await shot(i / FPS, null);
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
      if (i % 60 === 0) console.log('frame', i, ((Date.now() - t0) / 1000).toFixed(1) + 's');
    }
    ff.stdin.end();
    await once(ff, 'close');
    console.log('DONE in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  await browser.close();
  server.close();
  process.exit(0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });