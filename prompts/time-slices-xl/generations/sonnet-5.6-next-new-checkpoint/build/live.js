// Dev tool: drive the live (interactive) page like a visitor would — real mouse
// and keyboard events — take screenshots and measure frame times.
//   node live.js steps.json [--out=name] [--nobuild] [--headed]
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { build } = require('./build.js');
const { serve, launchArgs, CHROME } = require('./common.js');

const root = path.resolve(__dirname, '..');
const work = path.join(root, '_work');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const steps = JSON.parse(fs.readFileSync(process.argv.slice(2).find((a) => !a.startsWith('--')), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  if (!args.nobuild) await build({ quiet: true });
  const { server, port } = await serve(root);
  const W = +(args.w || 1920), H = +(args.h || 1080);
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: !args.headed,
    userDataDir: path.join(work, 'chrome-profile-live'),
    protocolTimeout: 600000,
    args: [...launchArgs, `--window-size=${W},${H + 90}`],
  });
  const logs = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${port}/${args.html || 'time-slices-xl.html'}${args.q ? '?' + args.q : ''}`, { waitUntil: 'load' });
    const status = await page.evaluate(async () => {
      try { await window.ready; return 'ok'; } catch (e) { return 'FAILED: ' + e.message + '\n' + e.stack; }
    });
    console.log(`ready: ${status} after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    const gpu = await page.evaluate(() => {
      const gl = window.__world.renderer.getContext();
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    console.log(`gpu: ${gpu}`);
    const outDir = path.join(work, args.out || 'live');
    fs.mkdirSync(outDir, { recursive: true });
    const state = () => page.evaluate(() => {
      const c = window.__controls;
      const alt = c.collider.altitude(c.pos);
      return `mode=${c.mode} pos=[${c.pos.toArray().map((v) => v.toFixed(0))}] alt=${Number.isFinite(alt) ? alt.toFixed(1) : '-'} focus=${window.__world.focus} grids=${[...c.collider.grids].map(([i, g]) => i + (g.ready ? '' : '*'))}`;
    });
    for (const s of steps) {
      if (s.wait) await sleep(s.wait);
      else if (s.key) await page.keyboard.press(s.key);
      else if (s.hold) {
        await page.keyboard.down(s.hold);
        await sleep(s.ms || 1000);
        await page.keyboard.up(s.hold);
      } else if (s.wheel) {
        const [x, y, delta, n] = s.wheel;
        await page.mouse.move(x, y);
        for (let k = 0; k < (n || 1); k++) {
          await page.mouse.wheel({ deltaY: delta });
          await sleep(s.every || 70);
        }
      } else if (s.drag) {
        const [x0, y0, x1, y1] = s.drag;
        await page.mouse.move(x0, y0);
        await page.mouse.down({ button: s.button || 'left' });
        for (let k = 1; k <= 20; k++) {
          await page.mouse.move(x0 + ((x1 - x0) * k) / 20, y0 + ((y1 - y0) * k) / 20);
          await sleep(30);
        }
        await page.mouse.up({ button: s.button || 'left' });
      } else if (s.click) {
        await page.mouse.click(s.click[0], s.click[1]);
      } else if (s.shot) {
        await page.screenshot({ path: path.join(outDir, `${s.shot}.png`) });
        console.log(`${s.shot}: ${await state()}`);
      } else if (s.fps) {
        const r = await page.evaluate((ms) => new Promise((res) => {
          const times = [];
          let last = performance.now();
          const end = last + ms;
          const f = (now) => {
            times.push(now - last);
            last = now;
            if (now < end) requestAnimationFrame(f);
            else {
              times.shift();
              times.sort((a, b) => a - b);
              const mean = times.reduce((a, b) => a + b, 0) / times.length;
              res(`${(1000 / mean).toFixed(1)} fps mean, ${times[(times.length * 0.5) | 0].toFixed(1)} ms median, ${times[(times.length * 0.95) | 0].toFixed(1)} ms p95`);
            }
          };
          requestAnimationFrame(f);
        }), s.fps);
        console.log(`fps ${s.name || ''}: ${r}, scale ${await page.evaluate(() => (window.__resolution ? window.__resolution().toFixed(2) : "-"))}`);
      } else if (s.eval) {
        console.log(`eval ${s.name || ''}: ${await page.evaluate((src) => JSON.stringify((0, eval)(src)), s.eval)}`);
      } else if (s.state) console.log(`state ${s.state}: ${await state()}`);
    }
  } finally {
    const seen = new Map();
    for (const l of logs) seen.set(l, (seen.get(l) || 0) + 1);
    let n = 0;
    for (const [l, c] of seen) {
      if (n++ > 20) break;
      console.log((c > 1 ? `(${c}x) ` : '') + l.slice(0, 600));
    }
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
