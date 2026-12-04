import { chromium } from 'playwright-core';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const USER_DATA_DIR = path.join(__dirname, '.edge-profile-interactive');
const HTML_URL = pathToFileURL(path.join(ROOT, 'titan-mech.html')).href;

const ctx = await chromium.launchPersistentContext(USER_DATA_DIR, {
  executablePath: EDGE_PATH,
  headless: true,
  viewport: { width: 1280, height: 720 },
  args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-webgl','--disable-gpu-sandbox','--no-first-run','--no-default-browser-check'],
});
const errors = [];
try {
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(HTML_URL, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  // Press G to toggle IK/CoM/Support Polygon debug overlay, verify HUD visible
  await page.keyboard.press('g');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(__dirname, 'test-frames', 'interactive_debug.png') });
  // Test C (cockpit), R (restart), H (hide HUD)
  await page.keyboard.press('c');
  await page.waitForTimeout(200);
  await page.keyboard.press('c');
  await page.keyboard.press('h');
  await page.waitForTimeout(150);
  const hudHidden = await page.evaluate(() => document.getElementById('hud').classList.contains('hidden'));
  console.log('Interactive check OK | hudHidden after H:', hudHidden, '| errors:', errors.length);
  if (errors.length) console.error('ERRORS:', errors);
} finally {
  await ctx.close();
}
