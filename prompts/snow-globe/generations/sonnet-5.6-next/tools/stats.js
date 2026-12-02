// Prints snow statistics over the cinematic (how much is airborne, where it is, speeds).
// Used while tuning the physics:  node tools/stats.js
const { chromium } = require('playwright-core');
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); fs.createReadStream(path.join(ROOT, 'snowglobe.html')).pipe(r); });
const PROBE = `(() => {
  const out = [];
  const times = [0, 2, 4, 5, 5.8, 6.5, 7.2, 8.2, 9.5, 10.4, 11.2, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const s = window.App_.sim;
  for (const t of times) {
    const t0 = performance.now();
    window.renderAt(t);
    let free = 0, nearWall = 0, spd = 0, up = 0, dome = 0, leak = 0, inner = 0, nan = 0;
    for (let i = 0; i < s.state.length; i++) {
      const o = i * 3, x = s.pos[o], y = s.pos[o + 1], z = s.pos[o + 2];
      const r = Math.hypot(x, y, z);
      if (!isFinite(r)) { nan++; continue; }
      if (r > 0.9551) leak++;
      if (y > 0.55) dome++;
      if (s.state[i] === 0) { free++; spd += Math.hypot(s.vel[o], s.vel[o + 1], s.vel[o + 2]); if (r > 0.86) nearWall++; if (r < 0.65) inner++; }
    }
    out.push({ t, airborne: free, nearWallPct: +(100 * nearWall / Math.max(1, free)).toFixed(0), innerPct: +(100 * inner / Math.max(1, free)).toFixed(0), meanSpeed: +(spd / Math.max(1, free)).toFixed(2), restingOnDome: dome, leaked: leak, nan, E: s.E.map((e) => +e.toFixed(2)).join('/'), ms: Math.round(performance.now() - t0) });
  }
  return out;
})()`;
server.listen(40000 + (Date.now() % 9000), '127.0.0.1', async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
  const page = await browser.newPage({ viewport: { width: 270, height: 480 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture=1&w=270&h=480&ss=1`);
  await page.waitForFunction('window.snowglobeReady === true', null, { timeout: 120000 });
  console.table(await page.evaluate(PROBE));
  await browser.close(); server.close();
});
