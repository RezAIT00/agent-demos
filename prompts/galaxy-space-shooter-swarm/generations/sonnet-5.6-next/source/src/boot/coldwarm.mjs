// Cold vs warm launch time of the real game (does Chrome's on-disk GPU shader cache make the 2nd launch fast?).
//   node src/boot/coldwarm.mjs [--q "seed=7"] [--w 1920 --h 1080] [--runs 3]
// Uses ONE persistent browser profile (fresh temp dir) and loads dist/ascendant.html from file:// several times, closing the browser between runs
// (the shader cache is flushed to disk on exit). Prints time-to-__ready per run + the in-page boot log lines.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
let q = 'seed=7&mute=1&hud=0', W = 1920, H = 1080, runs = 3, file = 'dist/ascendant.html';
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--q') q = argv[++i]; else if (argv[i] === '--w') W = +argv[++i]; else if (argv[i] === '--h') H = +argv[++i]; else if (argv[i] === '--runs') runs = +argv[++i]; else file = argv[i]; }
const exe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpuArgsFile = path.join(ROOT, '_orchestration', 'gpu_args.txt');
const gpuArgs = fs.existsSync(gpuArgsFile) ? fs.readFileSync(gpuArgsFile, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'asc-profile-'));
const url = pathToFileURL(path.resolve(ROOT, file)).href + `?${q}&w=${W}&h=${H}`;
console.log('profile ' + profile + '\n' + url);
for (let run = 1; run <= runs; run++) {
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: exe, headless: true, viewport: { width: W, height: H },
    args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--mute-audio', '--force-device-scale-factor=1'],
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  const lines = [];
  page.on('console', (m) => { const t = m.text(); if (/prewarm|warm-up|modules:/.test(t)) lines.push(t.slice(0, 260)); });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000, polling: 100 });
  const ms = Date.now() - t0;
  console.log(`run ${run}: ready after ${(ms / 1000).toFixed(1)} s`);
  for (const l of lines) console.log('   ' + l);
  await page.waitForTimeout(1500);
  await ctx.close();
}
try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) { /* temp dir */ }
