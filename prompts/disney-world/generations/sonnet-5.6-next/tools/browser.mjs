// Shared: launch the installed Chrome on the real GPU and open the diorama in render mode.
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

export async function openDiorama({ size = 1080, ss = 2, samples = 12 } = {}) {
  const executablePath = CANDIDATES.find(existsSync);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-driver-bug-workarounds',
      '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { const t = `[${m.type()}] ${m.text()}`; logs.push(t); });
  page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
  const url = pathToFileURL(join(root, 'disney-world.html')).href + `?render=1&size=${size}&ss=${ss}&samples=${samples}`;
  await page.goto(url);
  try {
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000, polling: 200 });
  } catch (e) {
    console.log(logs.join('\n'));
    throw e;
  }
  const err = await page.evaluate(() => window.__error);
  if (err) { console.log(logs.join('\n')); throw new Error(err); }
  const info = await page.evaluate(() => window.__info);
  if (/swiftshader|llvmpipe|basic render/i.test(info.gpu)) throw new Error('Software renderer detected: ' + info.gpu);
  return { browser, page, info, logs };
}

export async function grab(page, t, cam = null) {
  const data = await page.evaluate(([t, cam]) => {
    window.__debugCam = cam;
    window.renderAt(t);
    return window.__canvas.toDataURL('image/png');
  }, [t, cam]);
  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
}
