// Checks the two behavioural promises of snowglobe.html:
//   1. determinism – renderAt(t) gives a byte-identical frame, forwards, after rewinding, and in a fresh tab
//   2. interactive mode – it runs live; drag / F / S / R work; no errors
const { chromium } = require('playwright-core');
const http = require('http'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); fs.createReadStream(path.join(ROOT, 'snowglobe.html')).pipe(r); });
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 20);

server.listen(40000 + (Date.now() % 9000), '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'].concat(process.argv.includes('--igpu') ? [] : ['--force_high_performance_gpu']) });
  const errors = [];
  const open = async (url, vp) => {
    const page = await browser.newPage({ viewport: vp });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text().slice(0, 300)); });
    await page.goto(url);
    await page.waitForFunction('window.snowglobeReady === true', null, { timeout: 150000 });
    return page;
  };
  const grab = (page, t) => page.evaluate((t) => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png'); }, t);

  // ── determinism ──
  const vp = { width: 540, height: 960 };
  const A = await open(base + '?capture=1&w=540&h=960&ss=1.5', vp);
  console.log('GPU:', await A.evaluate('window.gpuInfo()'));
  // report how far apart two frames are, not just whether their hashes differ
  const pixelDiff = (page, a, b) => page.evaluate(async ([a, b]) => {
    const load = async (u) => { const bmp = await createImageBitmap(await (await fetch(u)).blob()); const c = new OffscreenCanvas(bmp.width, bmp.height); const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return g.getImageData(0, 0, bmp.width, bmp.height).data; };
    const x = await load(a), y = await load(b); let n = 0, max = 0;
    for (let i = 0; i < x.length; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d) { n++; max = Math.max(max, d); } }
    return `${n} of ${x.length / 4} px, max channel delta ${max}/255`;
  }, [a, b]);
  const times = [3, 7.5, 9.35, 14];
  const first = {};
  for (const t of times) first[t] = await grab(A, t);
  const verdict = async (label, a, b) => console.log(label.padEnd(24), sha(a) === sha(b) ? 'IDENTICAL' : 'DIFFERENT: ' + (await pixelDiff(A, a, b)));
  await verdict('same t twice', first[14], await grab(A, 14));
  for (const t of [7.5, 3, 9.35]) await verdict(`after rewinding, t=${t}`, first[t], await grab(A, t));
  await verdict('t=9.35 once more', first[9.35], await grab(A, 9.35));
  const B = await open(base + '?capture=1&w=540&h=960&ss=1.5', vp);
  await verdict('fresh tab, jump to 9.35', first[9.35], await grab(B, 9.35));
  await B.close(); await A.close();

  // ── interactive toy ──
  const C = await open(base, { width: 1280, height: 800 });
  // opened normally, then renderAt: must still give the cinematic frame
  const shot = async (name) => { await C.screenshot({ path: path.join(ROOT, 'work', `live_${name}.png`) }); };
  const state = () => C.evaluate(() => { const s = window.App_.sim; let free = 0; for (let i = 0; i < s.state.length; i++) if (!s.state[i]) free++; return { simTime: +s.time.toFixed(1), airborne: free, upY: +(-s.gLocal.y).toFixed(2) }; });
  const fps = () => C.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(+(n / ((performance.now() - t0) / 1000)).toFixed(1)); }; requestAnimationFrame(f); }));
  await C.waitForTimeout(2500); await shot('0_idle'); console.log('idle  ', await state(), 'fps', await fps());
  await C.keyboard.press('f'); await C.waitForTimeout(2600); await shot('1_flipped'); console.log('F     ', await state());
  await C.waitForTimeout(4500); await shot('2_piled'); console.log('held  ', await state());
  await C.keyboard.press('f'); await C.waitForTimeout(1900); await C.keyboard.press('s'); await C.waitForTimeout(1300); await shot('3_shake'); console.log('F+S   ', await state(), 'fps', await fps());
  await C.keyboard.press('r'); await C.waitForTimeout(1500); console.log('R     ', await state());
  // drag: grab the globe and sweep it round until it is upside down, then fling
  await C.mouse.move(640, 400); await C.mouse.down();
  for (let i = 1; i <= 40; i++) { await C.mouse.move(640 + i * 12, 400 - Math.sin(i / 40 * Math.PI) * 60); await C.waitForTimeout(25); }
  await shot('4_dragging'); console.log('drag  ', await state());
  for (let i = 0; i < 36; i++) { await C.mouse.move(1100 + (i % 6 < 3 ? -170 : 170), 400); await C.waitForTimeout(45); }
  await shot('5_flung'); console.log('fling ', await state());
  await C.mouse.up(); await C.waitForTimeout(2200); await shot('6_released'); console.log('release', await state());
  console.log('errors/warnings:', errors.length ? errors : 'none');
  await browser.close(); server.close();
});
