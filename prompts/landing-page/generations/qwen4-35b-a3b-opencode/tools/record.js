// Records a 12s choreographed showcase video through headless Edge, then encodes with ffmpeg.
const { chromium } = require('playwright-core');
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const { serve } = require('./serve');

const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FFMPEG = 'C:\\Users\\rdp\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.1-full_build\\bin\\ffmpeg.exe';

(async () => {
  const srv = await serve();
  const browser = await chromium.launch({
    channel: 'msedge', headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist',
           '--enable-gpu-rasterization', '--hide-scrollbars', '--force-color-profile=srgb'],
  });
  fs.mkdirSync(path.join(__dirname, 'video'), { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    recordVideo: { dir: path.join(__dirname, 'video'), size: { width: 1920, height: 1080 } },
  });
  fs.mkdirSync(path.join(__dirname, 'video'), { recursive: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE EXCEPTION:', e.message));
  await page.goto(srv.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__lunarium && window.__lunarium.ready && window.__lunarium.fontsReady, null, { timeout: 20000 });
  await sleep(1200); // entrance choreography

  const boxes = await page.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; };
    return { toggle: r(document.getElementById('toggle')), cta: r(document.getElementById('ctaMain')), dial: r(document.getElementById('dial')), stage: r(document.getElementById('stage')) };
  });
  const M = { x: boxes.dial.x, y: boxes.dial.y };
  const glide = async (to, ms) => {
    const steps = Math.max(8, Math.round(ms / 40));
    const from = { ...M };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const e = t * t * (3 - 2 * t); // smoothstep
      M.x = from.x + (to.x - from.x) * e;
      M.y = from.y + (to.y - from.y) * e;
      await page.mouse.move(M.x, M.y);
      await sleep(ms / steps);
    }
  };

  // 1) orbit the dial, parallax + beads responding
  const orbitR = Math.min(boxes.dial.w, boxes.dial.h) * 0.30;
  for (let i = 0; i <= 9; i++) {
    const a = -Math.PI / 2 + (i / 9) * Math.PI * 1.5;
    M.x = boxes.dial.x + Math.cos(a) * orbitR;
    M.y = boxes.dial.y + Math.sin(a) * orbitR;
    await page.mouse.move(M.x, M.y);
    await sleep(140);
  }
  // 2) hover the orb (it swells), then rest
  await glide({ x: boxes.dial.x, y: boxes.dial.y }, 500);
  await sleep(300);
  // 3) to the toggle — LIGHT -> DARK wave
  await glide(boxes.toggle, 450);
  await sleep(120);
  await page.mouse.click(boxes.toggle.x, boxes.toggle.y);
  await sleep(1250);
  // 4) dark showcase: drift across the dial, flick-spin the rings
  await glide({ x: boxes.dial.x - orbitR * 0.5, y: boxes.dial.y + orbitR * 0.4 }, 600);
  await sleep(250);
  await page.mouse.down(); await sleep(90); await page.mouse.up();
  await sleep(450);
  await glide({ x: boxes.dial.x + orbitR * 0.35, y: boxes.dial.y - orbitR * 0.3 }, 600);
  await sleep(300);
  // 5) DARK -> LIGHT wave back
  await glide(boxes.toggle, 450);
  await sleep(100);
  await page.mouse.click(boxes.toggle.x, boxes.toggle.y);
  await sleep(1250);
  // 6) magnetic CTA hover, then settle on the dial
  await glide(boxes.cta, 500);
  await sleep(400);
  await glide({ x: boxes.dial.x + orbitR * 0.2, y: boxes.dial.y + orbitR * 0.15 }, 600);
  await sleep(500);

  const video = page.video();
  await page.close();
  await ctx.close();
  await browser.close();
  srv.close();
  const src = await video.path();
  console.log('recorded:', src);

  const out = path.join(ROOT, 'showcase.mp4');
  execFileSync(FFMPEG, ['-y', '-i', src, '-c:v', 'libx264', '-profile:v', 'high', '-crf', '16',
    '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
  console.log('encoded:', out);
})().catch((e) => { console.error(e); process.exit(1); });
