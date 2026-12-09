import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { buildBundle } from './build.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT_DIR, 'world-slices-xl.html');

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const htmlBuf = fs.readFileSync(HTML_PATH);
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/' || urlPath === '/world-slices-xl.html') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(htmlBuf);
        return;
      }
      if (urlPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      res.writeHead(404);
      res.end('Not found');
    });
    const port = 41000 + Math.floor(Math.random() * 8000);
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, port });
    });
  });
}

async function launchHardwareBrowser(executablePath, headless) {
  return chromium.launch({
    executablePath,
    headless,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });
}

async function runChecks() {
  if (!fs.existsSync(HTML_PATH) || process.argv.includes('--rebuild')) {
    await buildBundle();
  }

  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error('Could not find Chrome or Edge executable on machine');
  }
  console.log(`[check] Using browser: ${executablePath}`);

  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/world-slices-xl.html`;
  console.log(`[check] Serving ${baseUrl}`);

  let browser = null;
  let headless = !process.argv.includes('--headed');

  try {
    browser = await launchHardwareBrowser(executablePath, headless);

    // -----------------------------------------------------------------------
    // 1. ?render=1 Hardware WebGL, Dimensions, Ready, Clearance, Determinism
    // -----------------------------------------------------------------------
    let context = await browser.newContext({
      viewport: { width: 2880, height: 1620 },
      deviceScaleFactor: 1,
    });
    let page = await context.newPage();

    const renderConsoleErrors = [];
    const renderPageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') renderConsoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      renderPageErrors.push(err.message || String(err));
    });

    const tStart = Date.now();
    await page.goto(`${baseUrl}?render=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.ready), { timeout: 30000 });
    await page.evaluate(() => window.ready);
    const loadSec = ((Date.now() - tStart) / 1000).toFixed(2);
    const renderTimings = await page.evaluate(() => window.__getStartupTimings());
    console.log(`[check] ?render=1 window.ready resolved in ${loadSec} s`, renderTimings);

    let glInfo = await page.evaluate(() => window.__getWebGLDebugInfo());
    console.log('[check] WebGL Debug Info:', glInfo);

    if (/swiftshader|llvmpipe|software/i.test(String(glInfo.renderer))) {
      if (headless) {
        console.warn('[check] Headless fell back to software renderer; retrying headed...');
        await context.close();
        await browser.close();
        headless = false;
        browser = await launchHardwareBrowser(executablePath, false);
        context = await browser.newContext({
          viewport: { width: 2880, height: 1620 },
          deviceScaleFactor: 1,
        });
        page = await context.newPage();
        page.on('console', (msg) => {
          if (msg.type() === 'error') renderConsoleErrors.push(msg.text());
        });
        page.on('pageerror', (err) => {
          renderPageErrors.push(err.message || String(err));
        });
        await page.goto(`${baseUrl}?render=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.evaluate(() => window.ready);
        glInfo = await page.evaluate(() => window.__getWebGLDebugInfo());
        console.log('[check] Headed WebGL Debug Info:', glInfo);
      }
      if (/swiftshader|llvmpipe|software/i.test(String(glInfo.renderer))) {
        throw new Error(`Software WebGL renderer detected: ${glInfo.renderer}`);
      }
    }

    if (glInfo.width !== 2880 || glInfo.height !== 1620) {
      throw new Error(`Canvas buffer size mismatch: got ${glInfo.width}x${glInfo.height}, expected 2880x1620`);
    }

    // Check 100 s flight clearance at dt = 0.05 s (2,001 samples)
    const clearance = await page.evaluate(() => window.__checkFlightClearance(0.05));
    console.log(
      `[check] Flight clearance (${clearance.totalPoints} pts): minClearance=${clearance.minClearance.toFixed(2)} m at t=${clearance.minSample?.t}s (${clearance.minSample?.nearestSource}, seg=${clearance.minSample?.segment}), maxBank=${clearance.maxAbsBankDeg.toFixed(2)} deg`
    );
    console.log('[check] Worst clearance per segment:', clearance.bySegment);
    if (clearance.tightest && clearance.tightest.length > 0) {
      console.log('[check] Tightest clearance samples (< 12 m):', clearance.tightest);
    }

    if (clearance.minClearance < 3.0) {
      throw new Error(
        `Flight clearance violation: minClearance=${clearance.minClearance.toFixed(2)} m (< 3.0 m) at t=${clearance.minSample?.t}s (${clearance.minSample?.nearestSource})`
      );
    }
    if (clearance.maxAbsBankDeg > 15.0) {
      throw new Error(`Flight bank exceeded 15 deg: ${clearance.maxAbsBankDeg.toFixed(2)} deg`);
    }

    // Determinism test: renderAt(12.5) -> renderAt(50.0) -> renderAt(12.5)
    const b1Str = await page.evaluate(() => {
      window.renderAt(12.5);
      return window.__readPixelsBase64();
    });
    await page.evaluate(() => {
      window.renderAt(50.0);
    });
    const b2Str = await page.evaluate(() => {
      window.renderAt(12.5);
      return window.__readPixelsBase64();
    });

    const buf1 = Buffer.from(b1Str, 'base64');
    const buf2 = Buffer.from(b2Str, 'base64');
    if (buf1.length !== 2880 * 1620 * 4) {
      throw new Error(`Readback byte length mismatch: ${buf1.length}`);
    }
    if (Buffer.compare(buf1, buf2) !== 0) {
      let diffBytes = 0;
      for (let i = 0; i < buf1.length; i++) {
        if (buf1[i] !== buf2[i]) diffBytes++;
      }
      throw new Error(`Determinism failure: renderAt(12.5) differed by ${diffBytes} bytes after renderAt(50.0)`);
    }
    console.log('[check] Determinism PASSED (0-byte diff on renderAt(12.5) before/after renderAt(50.0))');

    // Measure render speed across 10 representative timestamps
    const benchTimes = [0.5, 8.5, 16.5, 22.0, 27.5, 33.5, 43.3, 47.6, 61.5, 89.5];
    const renderBenchStart = Date.now();
    for (const bt of benchTimes) {
      await page.evaluate((t) => window.renderAt(t), bt);
    }
    const avgMs = ((Date.now() - renderBenchStart) / benchTimes.length).toFixed(1);
    console.log(`[check] Benchmark 2880x1620 renderAt(): ${avgMs} ms/frame avg across ${benchTimes.length} frames`);

    if (renderConsoleErrors.length > 0 || renderPageErrors.length > 0) {
      throw new Error(
        `Errors in ?render=1 mode: console=${JSON.stringify(renderConsoleErrors)} page=${JSON.stringify(renderPageErrors)}`
      );
    }
    await context.close();

    // -----------------------------------------------------------------------
    // 2. Normal Live Mode Verification (1920x1080, 0 errors, key controls)
    // -----------------------------------------------------------------------
    const liveContext = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const livePage = await liveContext.newPage();
    const liveConsoleErrors = [];
    const livePageErrors = [];
    livePage.on('console', (msg) => {
      if (msg.type() === 'error') liveConsoleErrors.push(msg.text());
    });
    livePage.on('pageerror', (err) => {
      livePageErrors.push(err.message || String(err));
    });

    const liveStart = Date.now();
    await livePage.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await livePage.evaluate(() => window.ready);
    const liveReadySec = ((Date.now() - liveStart) / 1000).toFixed(2);
    const liveTimings = await livePage.evaluate(() => window.__getStartupTimings());
    console.log(`[check] Live mode ready in ${liveReadySec} s`, liveTimings);

    // Exercise all required keyboard shortcuts cleanly
    const testKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '0', 'c', 'f', 'w', 'f', 't', '?'];
    for (const k of testKeys) {
      await livePage.keyboard.press(k);
      await livePage.waitForTimeout(120);
    }

    if (liveConsoleErrors.length > 0 || livePageErrors.length > 0) {
      throw new Error(
        `Errors in live mode: console=${JSON.stringify(liveConsoleErrors)} page=${JSON.stringify(livePageErrors)}`
      );
    }
    console.log('[check] Live mode PASSED (0 console/page errors, all key shortcuts verified)');
    await liveContext.close();
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

runChecks().catch((err) => {
  console.error('[check] FAILED:', err);
  process.exit(1);
});
