// shared: launch Edge ourselves (own profile inside this folder, random debug port 40000-60000),
// connect with puppeteer-core, open the film page, verify the GPU is the NVIDIA card.
// Edge's msedge.exe launcher hands off to a detached browser process, so we track that process
// by its unique --user-data-dir and terminate only it (never other Edge/Chrome instances).
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'child_process';
import path from 'path'; import fs from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function myBrowserPids(profile) {
  const ps = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${profile.replace(/'/g, "''")}*' -and $_.CommandLine -notlike '*--type=*' } | ForEach-Object { $_.ProcessId }`;
  try { return execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).split(/\s+/).filter(Boolean).map(Number); } catch { return []; }
}
export function killMine(profile) { for (const pid of myBrowserPids(profile)) { try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); console.log('[browser] killed own pid', pid); } catch { } } }
export async function openFilm(opts = {}) {
  const profile = path.join(ROOT, 'tmp', 'edge-profile-' + (opts.tag || 'cap'));
  fs.mkdirSync(profile, { recursive: true });
  killMine(profile); // a stale instance of OUR profile from an earlier crashed run
  const port = 40000 + Math.floor((process.pid * 7919 + Date.now()) % 20000);
  const args = [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-features=msEdgeSidebarV2,EdgeCollections,msUndersideButton', '--mute-audio', '--window-size=1920,1080', '--force-device-scale-factor=1', 'about:blank'];
  const portFile = path.join(profile, 'DevToolsActivePort'); try { fs.unlinkSync(portFile); } catch { }
  const launcher = spawn(EDGE, args, { stdio: 'ignore', detached: false });
  launcher.on('error', e => console.log('[browser] spawn error', e.message));
  let browser = null;
  let lastErr = '';
  for (let i = 0; i < 150 && !browser; i++) { await sleep(400);
    try { browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, protocolTimeout: 0, defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 } }); } catch (e) { lastErr = e.message; } }
  if (!browser) console.log('[browser] last connect error:', lastErr);
  if (!browser) killMine(profile);
  if (!browser) throw new Error('could not connect to Edge on port ' + port);
  const pids = myBrowserPids(profile); console.log('[browser] edge pid(s)', pids.join(','), 'port', port, 'profile', profile);
  const close = async () => { try { await browser.close(); } catch { } await sleep(500); killMine(profile); };
  const page = await browser.newPage();
  page.on('console', m => { const t = m.text(); if (!/DevTools|GPU stall|GroupMarkerNotSet/.test(t)) console.log('[page]', t); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  const url = pathToFileURL(path.join(ROOT, 'titan-mech.html')).href + (opts.interactive ? '' : '?render=1' + (opts.sub ? '&sub=' + opts.sub : ''));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 });
  if (opts.interactive) { await page.waitForFunction('window.APP_READY || window.FILM_ERROR', { timeout: 0, polling: 200 }); return { browser, page, pids, close }; }
  await page.waitForFunction('window.FILM_READY || window.FILM_ERROR', { timeout: 0, polling: 200 });
  const err = await page.evaluate('window.FILM_ERROR || null'); if (err) { console.log(err); await close(); throw new Error('page failed'); }
  const info = await page.evaluate('window.getInfo()');
  console.log('[gpu]', info.gpu, '| init', info.initMs.toFixed(0), 'ms | internal', info.W + 'x' + info.H, 'sub', info.sub);
  if (!/NVIDIA/i.test(info.gpu) || /SwiftShader/i.test(info.gpu)) { await close(); throw new Error('Not on the NVIDIA GPU: ' + info.gpu); }
  return { browser, page, info, pids, close };
}
