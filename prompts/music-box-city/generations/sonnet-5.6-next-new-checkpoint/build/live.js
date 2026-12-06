// Live-page test: ready time, click to wind, frame rate through the film,
// explore mode controls.  node live.js [outDir]
const fs = require('fs');
const path = require('path');
const { open } = require('./lib');

(async () => {
  const out = process.argv[2] || path.join(__dirname, 'shots');
  fs.mkdirSync(out, { recursive: true });
  const s = await open({ render: false });
  const p = s.page;
  console.log('ready ms', s.readyMs);
  console.log(JSON.stringify(await p.evaluate(() => ({ stages: window.__mbc.WORLDS.log, size: [document.querySelector('canvas').width, document.querySelector('canvas').height] }))));
  await p.screenshot({ path: path.join(out, 'live_idle.png') });
  await p.evaluate(() => {
    window.__frames = [];
    const tick = now => { window.__frames.push([now, window.__mbc.live.mode, window.__mbc.live.filmT || 0]); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await p.mouse.click(960, 540);
  const grab = async name => p.screenshot({ path: path.join(out, name) });
  const wait = ms => p.waitForTimeout(ms);
  await wait(15000); await grab('live_15.png');
  await wait(15000); await grab('live_30.png');
  await wait(16500); await grab('live_end.png');
  const stats = await p.evaluate(() => {
    const f = window.__frames.filter(x => x[1] === 'film');
    const bins = {};
    for (let i = 1; i < f.length; i++) { const k = Math.floor(f[i][2] / 5) * 5; (bins[k] = bins[k] || []).push(f[i][0] - f[i - 1][0]); }
    return Object.entries(bins).map(([k, a]) => { a.sort((x, y) => x - y); return [+k, Math.round(1000 / (a.reduce((p, q) => p + q, 0) / a.length)), Math.round(a[Math.floor(a.length * 0.95)])]; });
  });
  console.log('film [t, avg fps, p95 ms]', JSON.stringify(stats));
  console.log('mode after film', await p.evaluate(() => window.__mbc.live.mode));
  // explore: zoom to the street, drag, wind
  for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, -240); await wait(30); }
  await wait(3500); await grab('live_explore_street.png');
  await p.evaluate(() => { window.__frames.length = 0; });
  await p.mouse.move(900, 500); await p.mouse.down();
  for (let i = 0; i < 20; i++) { await p.mouse.move(900 + i * 14, 500 - i * 4); await wait(50); }
  await p.mouse.up();
  await wait(1500); await grab('live_explore_drag.png');
  await p.keyboard.press('KeyW'); await wait(5000); await grab('live_explore_wound.png');
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 240); await wait(40); }
  await wait(2500); await grab('live_explore_mid.png');
  for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, 240); await wait(30); }
  await wait(3500); await grab('live_explore_room.png');
  const ex = await p.evaluate(() => {
    const a = window.__frames.map((x, i, f) => i ? x[0] - f[i - 1][0] : 0).slice(1).sort((x, y) => x - y);
    return { fps: Math.round(1000 / (a.reduce((p, q) => p + q, 0) / a.length)), p95: Math.round(a[Math.floor(a.length * 0.95)]), mode: window.__mbc.live.mode };
  });
  console.log('explore', JSON.stringify(ex));
  await p.keyboard.press('Space'); await wait(300); await p.keyboard.press('Space');
  await p.keyboard.press('KeyT'); await wait(2000);
  console.log('after T', await p.evaluate(() => window.__mbc.live.mode));
  await p.keyboard.press('KeyE'); await wait(2000);
  console.log('after E', await p.evaluate(() => window.__mbc.live.mode));
  console.log('errors', s.errors.filter(e => !/X3595|X4000|404/.test(e)).length);
  await s.close();
})().catch(e => { console.error(e); process.exit(1); });
