#!/usr/bin/env node
// Headless Chrome with real GPU WebGL. Renders film times to PNG, one browser at a time
// on this machine (lock file in the OS temp folder). See tools/README.md.
//
// Also a library: acquireBrowserLock, launchChrome, serveFiles, serveThreeLocally,
// assertRealGPU are exported for other tools (capture).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { build, ROOT, THREE_VERSION } from './build.mjs';

// ------------------------------------------------------------------ lock
const LOCK = path.join(os.tmpdir(), 'grand-headless-browser.lock');
const TAKEOVER = `${LOCK}.takeover`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

function readLock() {
  try {
    const st = fs.statSync(LOCK);
    let owner = null;
    try {
      owner = JSON.parse(fs.readFileSync(LOCK, 'utf8'));
    } catch { /* being written */ }
    return { owner, age: Date.now() - st.mtimeMs };
  } catch {
    return null;
  }
}

const isStale = (l) => l && (l.owner ? !alive(l.owner.pid) || l.age > 90_000 : l.age > 15_000);

function removeStale() {
  try {
    if (Date.now() - fs.statSync(TAKEOVER).mtimeMs > 30_000) fs.rmdirSync(TAKEOVER);
  } catch { /* none */ }
  try {
    fs.mkdirSync(TAKEOVER);
  } catch {
    return;
  }
  try {
    if (isStale(readLock())) fs.unlinkSync(LOCK);
  } catch { /* gone already */ } finally {
    fs.rmdirSync(TAKEOVER);
  }
}

/** Queue for the one-browser lock. Resolves to a release() function. */
export async function acquireBrowserLock({ timeoutMs = 230_000, label = '', log = console.log } = {}) {
  const start = Date.now();
  let announced = false;
  for (;;) {
    try {
      const fd = fs.openSync(LOCK, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, label, since: new Date().toISOString() }));
      fs.closeSync(fd);
      break;
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      const l = readLock();
      if (isStale(l)) {
        removeStale();
        continue;
      }
      if (!announced && l) {
        log(`[lock] waiting for ${l.owner?.label || 'another browser'} (pid ${l.owner?.pid})`);
        announced = true;
      }
      if (Date.now() - start > timeoutMs) {
        throw new Error(`browser lock not free after ${Math.round(timeoutMs / 1000)} s (held by pid ${l?.owner?.pid} "${l?.owner?.label}"). Try again later.`);
      }
      await sleep(1000 + Math.random() * 1000);
    }
  }
  const beat = setInterval(() => {
    try {
      const now = new Date();
      fs.utimesSync(LOCK, now, now);
    } catch { /* ignore */ }
  }, 5000);
  beat.unref();
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    clearInterval(beat);
    try {
      if (readLock()?.owner?.pid === process.pid) fs.unlinkSync(LOCK);
    } catch { /* ignore */ }
  };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { release(); process.exit(130); });
  return release;
}

/** Short form used by tools/render.mjs; waits longer because captures run in the background. */
export const acquireLock = (opts = {}) => acquireBrowserLock({ timeoutMs: 1_200_000, label: 'capture', ...opts });

// ------------------------------------------------------------------ browser
export function findChrome() {
  const c = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = c.find((p) => fs.existsSync(p));
  if (!found) throw new Error('no Chrome or Edge found (set CHROME_PATH)');
  return found;
}

export const GPU_ARGS = process.platform === 'win32'
  ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu']
  : ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=Vulkan'];

export async function launchChrome({ args = [], gpuArgs = GPU_ARGS, headless = true, executablePath } = {}) {
  return puppeteer.launch({
    executablePath: executablePath || findChrome(),
    headless,
    pipe: true, // Chrome exits if this process dies
    defaultViewport: null,
    protocolTimeout: 3_600_000,
    args: [
      ...gpuArgs,
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-gpu-watchdog',
      '--hide-scrollbars',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      '--no-first-run',
      ...args,
    ],
  });
}

/** Serve a folder on a random 4xxxx loopback port. */
export async function serveFiles(dir) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(dir, rel);
    if (!file.startsWith(path.resolve(dir)) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  for (let tries = 0; ; tries++) {
    const port = 40000 + crypto.randomInt(9999);
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => { server.off('error', reject); resolve(); });
      });
      return { url: `http://127.0.0.1:${port}`, close: () => { server.closeAllConnections(); server.close(); } };
    } catch (e) {
      if (tries > 20) throw e;
    }
  }
}

/** Answer jsDelivr three.js requests from node_modules (same pinned version, no network). */
export async function serveThreeLocally(page) {
  const dir = path.join(ROOT, 'node_modules', 'three');
  const prefix = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/`;
  if (!fs.existsSync(dir)) return;
  const cdp = await page.createCDPSession();
  cdp.on('Fetch.requestPaused', async ({ requestId, request }) => {
    try {
      const file = path.join(dir, request.url.slice(prefix.length).split('?')[0]);
      if (fs.existsSync(file)) {
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 200,
          responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
          body: fs.readFileSync(file).toString('base64'),
        });
      } else await cdp.send('Fetch.continueRequest', { requestId });
    } catch { /* page closed */ }
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: `${prefix}*` }] });
}

export const SOFTWARE_GPU = /swiftshader|software|llvmpipe|softpipe|basic render|microsoft basic/i;

/** Returns the unmasked renderer string; throws on SwiftShader or any software rasteriser. */
export async function assertRealGPU(page) {
  const info = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return r;
  });
  if (!info) throw new Error('no WebGL2 context in this browser');
  if (SOFTWARE_GPU.test(info)) throw new Error(`software WebGL, refusing to render: ${info}`);
  return info;
}

// ------------------------------------------------------------------ CLI
const HELP = `node tools/shot.mjs [options]
  --t 0,1,2.5          film times in seconds (default 0)
  --frames 0,60,2999   frame numbers instead of times
  --html FILE          page to render (default grand.html)
  --build              rebuild before rendering (into the --out folder unless --html is given)
  --modules a,b        build only these areas (implies --build)
  --test               build the render test scene (implies --build)
  --out DIR            output folder (default scratch/shots)
  --name PREFIX        file name prefix (default shot)
  --size WxH           internal canvas size (default 1620x2025)
  --samples N          sub-samples per frame (default 64; 8 is a quick draft)
  --quality film|live  render path (default film)
  --cam x,y,z,tx,ty,tz,focalMM[,fNumber[,focusDist[,lensScale]]]   debug camera override
  --scale 0.5          also pass an output downscale to the PNG
  --query k=v&k2=v2    extra URL query
  --eval "js"          run JS in the page after ready (result is printed)
  --after "js"         run JS in the page after the last frame (result is printed)
  --budget SEC         give up and close the browser after this long (default 225)
  --lock-timeout SEC   how long to queue for the browser lock (default 200)
  --quiet-console      do not forward console.log from the page`;

async function main() {
  const argv = process.argv.slice(2);
  const val = (f, d) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : d;
  };
  const has = (f) => argv.includes(f);
  if (has('--help') || has('-h')) {
    console.log(HELP);
    return 0;
  }
  const outDir = path.resolve(val('--out', path.join(ROOT, 'scratch', 'shots')));
  fs.mkdirSync(outDir, { recursive: true });
  const name = val('--name', 'shot');
  const [w, h] = val('--size', '1620x2025').split('x').map(Number);
  const samples = Number(val('--samples', 64));
  const quality = val('--quality', 'film');
  const times = val('--frames')
    ? val('--frames').split(',').map((f) => Number(f) / 60)
    : val('--t', '0').split(',').map(Number);
  const modules = val('--modules') ? val('--modules').split(',') : null;

  let html = val('--html') ? path.resolve(val('--html')) : path.join(ROOT, 'grand.html');
  if (has('--build') || has('--test') || modules) {
    const target = val('--html') ? html : path.join(outDir, `${name}.html`);
    await build({ modules, out: target, test: has('--test') });
    html = target;
  }
  if (!fs.existsSync(html)) throw new Error(`no such page: ${html} (use --build)`);

  const freeGB = os.freemem() / 2 ** 30;
  if (freeGB < 3) throw new Error(`only ${freeGB.toFixed(1)} GB free memory, need 3`);

  const release = await acquireBrowserLock({ timeoutMs: Number(val('--lock-timeout', 200)) * 1000, label: `shot ${name}` });
  let browser; let server; let failed = false;
  const budget = Number(val('--budget', 225));
  const killer = setTimeout(async () => {
    console.error(`[shot] time budget of ${budget} s used up, closing`);
    try { browser?.process()?.kill(); } catch { /* ignore */ }
    release();
    process.exit(3);
  }, budget * 1000);
  try {
    const t0 = Date.now();
    server = await serveFiles(path.dirname(html));
    browser = await launchChrome({ args: [`--window-size=${Math.min(w, 1920)},${Math.min(h, 1200)}`] });
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => { pageErrors.push(String(e.stack || e)); console.error('[page error]', String(e.stack || e).slice(0, 1500)); });
    page.on('console', (m) => {
      const type = m.type();
      if (has('--quiet-console') && type !== 'error' && type !== 'warn') return;
      const text = m.text().slice(0, 2000);
      if (type === 'error') pageErrors.push(text);
      console.log(`[page ${type}] ${text}`);
    });
    page.on('requestfailed', (r) => console.error('[request failed]', r.url().slice(0, 200), r.failure()?.errorText));
    await serveThreeLocally(page);
    const q = new URLSearchParams({ render: '1', q: quality, w: String(w), h: String(h), samples: String(samples) });
    const extra = val('--query');
    if (extra) for (const [k, v] of new URLSearchParams(extra)) q.set(k, v);
    await page.goto(`${server.url}/${encodeURIComponent(path.basename(html))}?${q}`, { waitUntil: 'load' });
    const gpu = await assertRealGPU(page);
    console.log(`[shot] GPU: ${gpu}`);
    await page.waitForFunction(() => window.ready !== undefined, { timeout: 60_000 });
    await page.evaluate(() => window.ready);
    console.log(`[shot] ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (val('--eval')) console.log('[eval]', JSON.stringify(await page.evaluate(val('--eval'))));
    const cam = val('--cam');
    if (cam) {
      const c = cam.split(',').map(Number);
      await page.evaluate((c) => window.setDebugCamera({
        position: c.slice(0, 3), target: c.slice(3, 6), focalLength: c[6] || 35,
        ...(c[7] ? { fNumber: c[7] } : {}), ...(c[8] ? { focusDistance: c[8] } : {}), ...(c[9] ? { lensScale: c[9] } : {}),
      }), c);
    }
    const scale = Number(val('--scale', 1));
    for (const t of times) {
      const r = await page.evaluate(async (t, scale) => {
        const s = performance.now();
        await window.renderAt(t);
        const ms = performance.now() - s;
        return { ms, url: await window.grabFramePNG(scale), stats: window.__grand?.stats?.() };
      }, t, scale);
      const png = Buffer.from(r.url.slice(r.url.indexOf(',') + 1), 'base64');
      const file = path.join(outDir, `${name}_${t.toFixed(3).padStart(6, '0')}.png`);
      fs.writeFileSync(file, png);
      const sha = crypto.createHash('sha256').update(png).digest('hex').slice(0, 16);
      console.log(`[shot] t=${t} -> ${file} | ${(r.ms / 1000).toFixed(2)} s | sha ${sha}${r.stats ? ` | ${r.stats}` : ''}`);
    }
    if (val('--after')) console.log('[after]', JSON.stringify(await page.evaluate(val('--after'))));
    if (pageErrors.length) {
      console.error(`[shot] ${pageErrors.length} page error(s)`);
      failed = true;
    }
  } finally {
    clearTimeout(killer);
    await browser?.close().catch(() => {});
    server?.close();
    release();
  }
  return failed ? 2 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((c) => { process.exitCode = c; }).catch((e) => {
    console.error('[shot] failed:', e.message || e);
    process.exitCode = 1;
  });
}
