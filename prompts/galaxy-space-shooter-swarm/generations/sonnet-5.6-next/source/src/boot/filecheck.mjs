// Verifies the single-file build runs from file:// (no server): node src/boot/filecheck.mjs [dist/ascendant.html] [--q "scenario=low&hud=0"] [--frames 30] [--out shots/int_file.png]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
let file = 'dist/ascendant.html', q = 'scenario=orbit&hud=0', frames = 20, out = 'shots/int_file.png';
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--q') q = argv[++i]; else if (argv[i] === '--frames') frames = +argv[++i]; else if (argv[i] === '--out') out = argv[++i]; else file = argv[i];
}
const exe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpuArgsFile = path.join(ROOT, '_orchestration', 'gpu_args.txt');
const gpuArgs = fs.existsSync(gpuArgsFile) ? fs.readFileSync(gpuArgsFile, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--mute-audio', '--force-device-scale-factor=1'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message).slice(0, 400)));
const url = pathToFileURL(path.resolve(ROOT, file)).href + `?${q}&frames=${frames}&fresh=1`;
console.log('opening ' + url);
let code = 0;
try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000, polling: 100 });
  const info = await page.evaluate(() => ({ health: window.__game && window.__game.health, errors: window.__errors || [], snap: window.__game && window.__game.snapshot() }));
  console.log('health: ' + JSON.stringify(info.health));
  console.log('state: ' + JSON.stringify(info.snap && { frame: info.snap.frame, mode: info.snap.ship && info.snap.ship.mode, alt: info.snap.ship && Math.round(info.snap.ship.altitude), finite: info.snap.finite }));
  await page.screenshot({ path: path.resolve(ROOT, out) });
  if (info.errors.length) { code = 2; for (const e of info.errors) console.log('PAGE ERROR: ' + e.split('\n').slice(0, 3).join(' | ')); }
} catch (e) { console.log('FAILED: ' + e.message); code = 3; }
for (const l of logs.slice(0, 20)) console.log(l);
await browser.close();
console.log(code === 0 ? 'file:// check OK -> ' + out : 'file:// check FAILED (code ' + code + ')');
process.exit(code);
