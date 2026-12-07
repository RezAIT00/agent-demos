// Launch the machine's Edge with our own profile, on the real GPU.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT } from './lib.mjs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

export async function openPage(base, query, log = true) {
  const profile = path.join(ROOT, '.tmp', 'edge-profile');
  fs.mkdirSync(profile, { recursive: true });
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: EDGE,
    headless: true,
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist',
      '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const page = context.pages()[0] || (await context.newPage());
  const errors = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') errors.push(t); if (log && (m.type() === 'error' || m.type() === 'warning' || t.startsWith('[g]'))) console.log('  console.' + m.type() + ':', t.slice(0, 3000)); });
  page.on('pageerror', (e) => { errors.push(String(e)); console.log('  pageerror:', String(e).slice(0, 2000)); });
  // three.js from a local cache of the exact pinned CDN files (the page itself is unchanged)
  const cache = path.join(ROOT, '.tmp');
  await context.route('https://cdn.jsdelivr.net/npm/three@0.180.0/build/*', async (route) => {
    const name = route.request().url().split('/').pop();
    const f = path.join(cache, name);
    if (!fs.existsSync(f)) { const r = await route.fetch(); fs.writeFileSync(f, await r.body()); }
    await route.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto(`${base}/inside-the-groove.html${query}`, { timeout: 60000 });
  const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); const d = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(d.UNMASKED_RENDERER_WEBGL); });
  if (!/NVIDIA/.test(gpu)) { await context.close(); throw new Error('not on the discrete GPU: ' + gpu); }
  return { context, page, errors };
}
