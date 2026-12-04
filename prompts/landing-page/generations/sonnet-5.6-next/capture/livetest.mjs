// Behaviour check of the page as a visitor gets it (no ?capture): own rAF loop, real input.
import { chromium } from 'playwright-core';
import { pageUrl, here, gpuName } from './lib.mjs';
import path from 'node:path';

const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb'];
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function session({ width = 1440, height = 900, dsf = 1, reducedMotion = 'no-preference', extra = [] } = {}) {
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: [...args, ...extra] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, colorScheme: 'light', reducedMotion });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(pageUrl(''), { waitUntil: 'load' });
  await page.evaluate(() => window.__sidera.ready);
  return { browser, page, problems };
}
const state = (page) => page.evaluate(() => ({
  theme: window.__sidera.theme,
  wave: !!window.__sidera.wave,
  layers: document.querySelectorAll('#layers .ui').length,
  word: [...document.querySelectorAll('#layers .ui h1 .w[data-swap] > span')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.textContent).join('|'),
  macro: document.body.classList.contains('macro'),
}));
const idle = (page) => page.waitForFunction(() => !window.__sidera.wave, null, { timeout: 15000 });
const fps = (page, ms = 3000) => page.evaluate((d) => new Promise((done) => {
  let n = 0, worst = 0, last = performance.now();
  const start = last;
  const tick = (t) => {
    n++; worst = Math.max(worst, t - last); last = t;
    if (t - start < d) requestAnimationFrame(tick);
    else done({ fps: +(n / ((t - start) / 1000)).toFixed(1), worstMs: +worst.toFixed(1) });
  };
  requestAnimationFrame(tick);
}), ms);

// headless Edge caps requestAnimationFrame by itself, so compare against an empty animated page
let baseline;
{
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args });
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await page.setContent('<div id="a" style="width:50px;height:50px;background:red"></div><script>let i = 0; (function t() { a.style.transform = `translateX(${i++ % 300}px)`; requestAnimationFrame(t); })()</script>');
  baseline = (await fps(page)).fps;
  console.log('empty-page baseline fps:', baseline);
  await browser.close();
}

{
  const { browser, page, problems } = await session({ width: 1920, height: 1080 });
  console.log('renderer:', await gpuName(page));
  await page.waitForTimeout(3500);
  const calm = await fps(page);
  check('frame rate at rest matches the empty page, 1920x1080', calm.fps >= baseline * 0.95, JSON.stringify(calm));

  await page.keyboard.press('t');
  const during = await fps(page, 2000);
  check('frame rate during the wave', during.fps >= baseline * 0.9, JSON.stringify(during));
  await idle(page);
  let s = await state(page);
  check('T switches to night', s.theme === 'dark' && s.layers === 1 && s.word === 'moon.', JSON.stringify(s));

  await page.click('#layers .ui .switch');
  await idle(page);
  s = await state(page);
  check('clicking the switch returns to day', s.theme === 'light' && s.layers === 1 && s.word === 'sun.', JSON.stringify(s));

  await page.keyboard.press('t');
  await page.waitForTimeout(250);
  await page.keyboard.press('t');
  await page.waitForTimeout(5200);
  await idle(page);
  s = await state(page);
  check('a second T during the wave is queued', s.theme === 'light' && s.layers === 1 && s.word === 'sun.', JSON.stringify(s));

  const ghost = page.locator('#layers .ui .ghost');
  await ghost.click();
  await page.waitForTimeout(2000);
  const box = await ghost.boundingBox();
  s = await state(page);
  check('inspect opens, exit sits bottom left', s.macro && box.x < 120 && box.y > 1080 * 0.8, `x=${box.x.toFixed(0)} y=${box.y.toFixed(0)}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2000);
  const home = await ghost.boundingBox();
  s = await state(page);
  check('Escape steps back', !s.macro && home.y < 1080 * 0.75, `y=${home.y.toFixed(0)}`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check('resize to phone width, no horizontal overflow', overflow <= 0, `overflow=${overflow}`);
  await page.screenshot({ path: path.join(here, '_review', 'live-phone.png') });

  await page.keyboard.press('t');
  await idle(page);
  await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => window.__sidera.ready);
  s = await state(page);
  check('theme choice survives a reload', s.theme === 'dark', JSON.stringify(s));
  check('no console errors or warnings', problems.length === 0, problems.join(' / '));
  await browser.close();
}

{
  const { browser, page, problems } = await session({ reducedMotion: 'reduce' });
  await page.waitForTimeout(600);
  await page.keyboard.press('t');
  await page.waitForTimeout(300);
  const s = await state(page);
  check('reduced motion: instant theme change, no wave', s.theme === 'dark' && !s.wave && s.layers === 1, JSON.stringify(s));
  check('reduced motion: no console errors', problems.length === 0, problems.join(' / '));
  await browser.close();
}

{
  const { browser, page } = await session({ extra: ['--disable-3d-apis'] });
  await page.waitForTimeout(600);
  const fallback = await page.evaluate(() => document.body.classList.contains('no-webgl'));
  const hidden = () => page.evaluate(() => [...document.querySelectorAll('#layers .ui .brand, #layers .ui .nav, #layers .ui .cta, #layers .ui .switch, #layers .ui .ro')]
    .filter((e) => { for (let n = e; n; n = n.parentElement) if (+getComputedStyle(n).opacity < 0.9) return true; return false; }).length);
  check('without WebGL: whole interface is visible', await hidden() === 0, `hidden=${await hidden()}`);
  await page.screenshot({ path: path.join(here, '_review', 'live-nowebgl.png') });
  await page.keyboard.press('t');
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(here, '_review', 'live-nowebgl-wave.png') });
  await idle(page);
  await page.screenshot({ path: path.join(here, '_review', 'live-nowebgl-dark.png') });
  const s = await state(page);
  check('without WebGL: fallback drawing shows and the theme still switches', fallback && s.theme === 'dark' && s.layers === 1, JSON.stringify({ fallback, ...s }));
  await browser.close();
}

console.log(`${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
