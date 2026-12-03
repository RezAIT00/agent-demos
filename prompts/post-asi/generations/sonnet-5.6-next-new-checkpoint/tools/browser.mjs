// Shared: launch the installed Chrome on the real GPU and open post-asi.html?render=1
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function open({ profile = 'profile', quiet = false, args = [] } = {}) {
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
  if (!exe) throw new Error('no Chrome or Edge found');
  const userDataDir = join(ROOT, 'work', profile);
  mkdirSync(userDataDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: exe,
    headless: true,
    userDataDir,
    protocolTimeout: 600000,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--allow-file-access-from-files', ...args],
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => { logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));
  const url = pathToFileURL(join(ROOT, 'post-asi.html')).href + '?render=1';
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  try {
    await page.waitForFunction('window.__ready === true || window.__error', { timeout: 180000, polling: 200 });
  } catch (e) {
    console.log(logs.slice(0, 40).join('\n'));
    throw e;
  }
  const err = await page.evaluate(() => window.__error || null);
  if (err) { console.log(logs.slice(0, 40).join('\n')); await browser.close(); throw new Error(err); }
  const info = await page.evaluate(() => window.__info);
  if (!quiet) {
    console.log('GPU:', info.gpu);
    console.log('info:', JSON.stringify({ ...info, gpu: undefined }));
  }
  if (/swiftshader|software|basic render/i.test(info.gpu)) { await browser.close(); throw new Error('WebGL is not on the real GPU: ' + info.gpu); }
  return { browser, page, logs, info };
}

export async function grab(page, t) {
  const data = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, t);
  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
}
