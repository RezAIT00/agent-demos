const { chromium } = require('playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const { once } = require('node:events');

const root = path.resolve(__dirname, '..');
const action = process.argv[2] || 'preview';
const preview = action === 'preview';
const audit = action === 'audit';
const size = Number(process.env.DISNEY_CAPTURE_SIZE || (preview ? 1080 : 2160));
const timeout = 120000;
const preferredChrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chrome = process.env.DISNEY_CHROME || (fs.existsSync(preferredChrome) ? preferredChrome : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const frameRate = 30;
const reviewDir = path.join(__dirname, 'review');
const dest = path.join(root, 'disney-world.mp4');
const encodeArgs = [
  '-hide_banner', '-loglevel', 'warning', '-stats_period', '10', '-nostats', '-y',
  '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', size + 'x' + size,
  '-framerate', String(frameRate), '-i', 'pipe:0',
  '-vf', 'vflip,scale=1080:1080:flags=lanczos,format=yuv420p',
  '-an', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'medium',
  '-crf', '17', '-movflags', '+faststart', '-colorspace', 'bt709', '-color_primaries', 'bt709',
  '-color_trc', 'bt709', dest
];
let encoder;
let frames = 0;
let servedBytes = 0;
const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/frame') {
      if (!encoder || !encoder.stdin.writable) throw Error('The ffmpeg input closed.');
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (!encoder.stdin.write(chunk)) await once(encoder.stdin, 'drain');
      }
      if (bytes !== size * size * 4) throw Error('Incomplete raw frame: ' + bytes);
      frames++;
      servedBytes += bytes;
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    } else if (req.method === 'GET' && req.url.startsWith('/disney-world.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(path.join(root, 'disney-world.html')).pipe(res);
    } else {
      res.writeHead(404).end();
    }
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' }).end(error.message);
  }
});
async function bind() {
  for (let i = 0; i < 20; i++) {
    const port = 40000 + crypto.randomInt(10000);
    const success = await new Promise(resolve => {
      server.once('error', () => resolve(false));
      server.listen(port, '127.0.0.1', () => resolve(true));
    });
    if(success) return port;
  }
  throw Error('No free high port.');
}
async function screenshot(page, seconds, tag) {
  const blob = await page.evaluate(t => {
    window.renderAt(t);
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  }, seconds);
  const png = Buffer.from(blob, 'base64');
  await fsp.writeFile(path.join(reviewDir, tag + '.png'), png);
  const digest = crypto.createHash('sha256').update(png).digest('hex');
  console.log(tag + '  ' + digest);
  return digest;
}
async function main() {
  await fsp.mkdir(reviewDir, { recursive: true });
  const port = await bind();
  const context = await chromium.launchPersistentContext(path.join(__dirname,'chrome-profile'), {
    executablePath: chrome,
    headless: process.env.DISNEY_HEADED !== '1',
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
    args: [
      '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      '--window-size=' + size + ',' + size
    ]
  });
  try {
    const page = context.pages()[0] || await context.newPage();
    page.on('console', m => {
      if (m.type() === 'error' && !m.text().includes('404')) console.error(m.type() + ': ' + m.text());
    });
    page.on('pageerror', error => console.error(error.stack));
    page.on('requestfailed', req => console.error('request failed', req.url(), req.failure()));
    await page.goto('http://127.0.0.1:' + port + '/disney-world.html?render=1', { timeout, waitUntil: 'load' });
    await page.waitForFunction(() => window.disneyReady, { timeout });
    const info = await page.evaluate(() => window.renderInfo);
    console.log('WebGL device ' + JSON.stringify(info));
    if (/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(info.renderer)) throw Error('Software WebGL renderer detected.');
    if (preview) {
      for (const v of process.argv.slice(3).length ? process.argv.slice(3) : ['0','3','6','9']){
        await screenshot(page, Number(v), 'preview-' + v);
      }
    } else if (audit) {
      const first = await screenshot(page, 0, 'source-start');
      const repeat = await screenshot(page, 3.733, 'source-check');
      const seam = await screenshot(page, 12, 'source-seam');
      if (first !== seam) throw Error('Frame 0 and frame 12 differ.');
      if (repeat !== await screenshot(page, 3.733, 'source-check-repeat')) throw Error('Time 3.733 changed when revisited.');
    } else if (action === 'render') {
      encoder = spawn('ffmpeg', encodeArgs, { stdio: ['pipe','inherit','inherit'], windowsHide: true });
      const ended = once(encoder, 'close');
      encoder.stdin.on('error', error => console.error(error.message));
      console.log('Encoding command: ffmpeg ' + encodeArgs.map(v => JSON.stringify(v)).join(' '));
      const start = performance.now();
      for (let i = 0; i < 360; i++) {
        await page.evaluate(t => window.captureFrame(t), i / frameRate);
        if ((i + 1) % 30 === 0) console.log('Captured ' + (i + 1) + '/360 (' + ((performance.now() - start) / 1000).toFixed(1) + ' s)');
      }
      if (frames !== 360 || servedBytes !== 360 * size * size * 4) throw Error('Frame count mismatch.');
      encoder.stdin.end();
      const [code] = await ended;
      if (code !== 0) throw Error('ffmpeg exit code ' + code);
      console.log('Encoded 360 frames in ' + ((performance.now() - start) / 1000).toFixed(1) + ' s.');
    } else {
      throw Error('Unknown command ' + action);
    }
  } finally {
    await context.close();
  }
}
main().catch(error => {process.exitCode = 1; console.error(error);}).finally(() => {
  if (encoder?.stdin.writable) encoder.stdin.end();
  server.close();
});

