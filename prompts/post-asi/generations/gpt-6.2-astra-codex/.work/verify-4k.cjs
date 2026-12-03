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


  const sampleTimes=[0,1/30,2.37,4,4.375,7.9,8,9.75,12,15.1,479/30,16];
  const digest=async t=>createHash('sha256').update(await capturePng(page,t)).digest('hex');
  const first=new Map();
  for (const t of sampleTimes) first.set(t,await digest(t));
  for (const t of [12,2.37,16,4.375,479/30,0,7.9,1/30,15.1,4,8,9.75]) {
    if(first.get(t)!==await digest(t)) throw Error('Nonidentical 4K frame at '+t);
  }
  if(first.get(0)!==first.get(16))throw Error('Endpoint mismatch');
  console.log('Exact at 12 sampled times in two orders, including 0 and 16 seconds.');

}

main().catch(e => {
  console.error(e); process.exitCode = 1;
  if (encoder && encoder.exitCode === null) encoder.kill();
}).finally(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});
