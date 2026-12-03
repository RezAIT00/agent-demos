const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const video = process.argv[2] === 'render';
const width = video ? 3840 : 1600;
const height = video ? 2160 : 900;
const partial = path.join(__dirname, 'capture-in-progress.mp4');
const started = Date.now();
const seconds = () => ((Date.now() - started) / 1000).toFixed(2);
let browser, server, encoder;

async function serve() {
  const html = fs.readFileSync(path.join(root, 'post-asi.html'));
  server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  for (let attempt = 0; attempt < 20; attempt++) {
    const port = 40000 + Math.floor(Math.random() * 10000);
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
      });
      server.removeAllListeners('error');
      return 'http://127.0.0.1:' + port + '/?render=1';
    } catch (err) {
      if (err.code !== 'EADDRINUSE' || attempt === 19) throw err;
    }
  }
}

async function capturePng(page, time) {
  const encoded = await page.evaluate(t => {
    window.renderAt(t);
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  }, time);
  return Buffer.from(encoded, 'base64');
}

async function main() {
  const url = await serve();
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows']
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on('pageerror', e => { pageErrors.push(String(e)); console.error(e); });
  // Capture can run without network access, using the identical locked npm distribution.
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', route => {
    const name = route.request().url().split('three@0.170.0/')[1];
    return route.fulfill({ path: path.join(__dirname, 'node_modules/three', name),
      contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.renderReady, null, { timeout: 120000 });
  const info = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, revision: window.sceneInfo.version };
  });
  console.log('Renderer', JSON.stringify(info));
  if (!info.gpu || /swiftshader|llvmpipe|software/i.test(info.gpu)) throw Error('Hardware WebGL required');
  if (info.width !== width || info.height !== height || info.revision !== '170') throw Error('Unexpected capture configuration');
  if (!video) {
    for (const t of [0, 5, 11, 16]) {
      fs.writeFileSync(path.join(__dirname, 'preview-' + t + '.png'), await capturePng(page, t));
    }
    return;
  }

  const options = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '30',
    '-c:v', 'png', '-threads', '4', '-i', 'pipe:0',
    '-vf', 'scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'medium', '-crf', '17',
    '-threads', '8', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-an', '-movflags', '+faststart', partial];
  encoder = spawn('ffmpeg', options, { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
  const closed = once(encoder, 'close');
  let pipeError;
  encoder.stdin.on('error', e => { pipeError = e; });
  const sha = buffer => createHash('sha256').update(buffer).digest('hex');
  let first;
  for (let n = 0; n < 480; n++) {
    const png = await capturePng(page, n / 30);
    if (n === 0) first = sha(png);
    if (pipeError || encoder.exitCode !== null) throw pipeError || Error('Encoder closed prematurely');
    await new Promise((resolve, reject) => encoder.stdin.write(png, e => e ? reject(e) : resolve()));
    if ((n + 1) % 30 === 0) console.log('Frames', n + 1, '/ 480, elapsed', seconds() + 's');
  }
  encoder.stdin.end();
  const [exitCode] = await closed;
  if (exitCode !== 0) throw Error('ffmpeg exited with code ' + exitCode);
  if (pageErrors.length) throw Error(pageErrors.join('\n'));
  const seam = sha(await capturePng(page, 16));
  if (first !== seam) throw Error('4K loop endpoint does not match the first frame');
  fs.renameSync(partial, path.join(root, 'post-asi.mp4'));
  console.log('4K PNG SHA-256 (0 and 16 s)', seam);
  console.log('Finished render', seconds(), 'seconds');
}

main().catch(e => {
  console.error(e); process.exitCode = 1;
  if (encoder && encoder.exitCode === null) encoder.kill();
}).finally(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});
