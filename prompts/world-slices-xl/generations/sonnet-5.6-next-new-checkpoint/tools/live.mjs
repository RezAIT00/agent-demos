// node tools/live.mjs <outdir> [--cdn] — drives the explorable page like a visitor would:
// load time, console output, every control, collisions and uncapped frame rate at 1080p.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { startServer, launch } from './lib.mjs';

const out = process.argv[2] || 'live';
const cdn = process.argv.includes('--cdn');
await mkdir(out, { recursive: true });
const { server, url } = await startServer();
const { context, close } = await launch({ local: !cdn, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const page = context.pages()[0] || (await context.newPage());
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text().slice(0, 300)); else console.log('  [page]', m.text().slice(0, 300)); });
  page.on('pageerror', (e) => problems.push(e.message));
  const t0 = Date.now();
  await page.goto(`${url}/world-slices-xl.html`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s (${cdn ? 'jsDelivr' : 'local three'})`);
  console.log('GPU:', await page.evaluate(() => window.GPU));

  const fps = (seconds = 2) => page.evaluate((s) => new Promise((resolve) => {
    let n = 0, worst = 0, last = performance.now();
    const start = last;
    const tick = (now) => {
      n++;
      worst = Math.max(worst, now - last);
      last = now;
      if (now - start < s * 1000) requestAnimationFrame(tick);
      else resolve({ fps: +((n * 1000) / (now - start)).toFixed(1), worstMs: +worst.toFixed(0) });
    };
    requestAnimationFrame(tick);
  }), seconds);
  const state = () => page.evaluate(() => {
    const d = window.director, c = window.world.camera;
    return { mode: d.mode, x: Math.round(c.position.x), y: +c.position.y.toFixed(1), z: Math.round(c.position.z), clear: +window.world.groundDistance(c.position).toFixed(1), dist: Math.round(d.dist), az: +d.az.toFixed(2), el: +d.el.toFixed(2), t: +d.time.toFixed(1), hint: document.getElementById('hint').style.opacity, place: document.getElementById('place').style.opacity === '1' ? document.getElementById('place').textContent : '', ...window.stats() };
  });
  const shot = (name) => page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 88 });
  const report = async (label, seconds) => console.log(label.padEnd(22), JSON.stringify(await fps(seconds)), JSON.stringify(await state()), JSON.stringify(await sound()));

  // what is coming out of the speakers: an analyser tapped on the page's own output
  const sound = () => page.evaluate(async () => {
    const s = window.sound;
    if (!s || !s.ctx) return { audio: 'not started' };
    if (!s.tap) { s.tap = s.ctx.createAnalyser(); s.tap.fftSize = 32768; s.volume.connect(s.tap); await new Promise((r) => setTimeout(r, 900)); }
    const x = new Float32Array(s.tap.fftSize);
    s.tap.getFloatTimeDomainData(x);
    let sum = 0, peak = 0;
    for (const v of x) { sum += v * v; peak = Math.max(peak, Math.abs(v)); }
    return { audio: s.ctx.state, rmsDb: +(10 * Math.log10(sum / x.length + 1e-12)).toFixed(1), peakDb: +(20 * Math.log10(peak + 1e-9)).toFixed(1), voices: s.chains.filter(Boolean).length, muted: s.muted };
  });

  await shot('00_open');
  await report('open (auto orbit)', 3);
  // sound waits for the first key, and M mutes and unmutes
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(2500);
  console.log('after first key'.padEnd(22), JSON.stringify(await sound()));
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(1200);
  console.log('M (mute)'.padEnd(22), JSON.stringify(await sound()));
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(1500);
  console.log('M again'.padEnd(22), JSON.stringify(await sound()));
  await page.keyboard.press('KeyH');
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press(`Digit${i}`);
    await page.waitForTimeout(900);
    console.log(`key ${i} in flight`.padEnd(22), JSON.stringify(await fps(1.2)));
    await page.waitForTimeout(3200);
    await report(`key ${i} arrived`, 2);
    await shot(`0${i}_country`);
    // wheel in toward the middle of the view, down to street level
    await page.mouse.move(960, 620);
    for (let k = 0; k < 14; k++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(60); }
    await page.waitForTimeout(1200);
    await report(`key ${i} zoomed`, 2);
    await shot(`1${i}_zoomed`);
  }
  await page.keyboard.press('Digit0');
  await page.waitForTimeout(4200);
  await report('0 overview', 2);
  await shot('20_overview');

  // drag to orbit, right-drag to pan
  const before = await state();
  await page.mouse.move(900, 500); await page.mouse.down(); await page.mouse.move(1200, 420, { steps: 12 }); await page.mouse.up();
  await page.waitForTimeout(800);
  const orbited = await state();
  await page.mouse.move(900, 500); await page.mouse.down({ button: 'right' }); await page.mouse.move(700, 600, { steps: 12 }); await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(800);
  console.log('drag orbit az/el', before.az, before.el, '->', orbited.az, orbited.el, '| pan ->', JSON.stringify(await state()));

  await page.keyboard.press('KeyC');
  await page.waitForTimeout(4000);
  console.log('core dive mid'.padEnd(22), JSON.stringify(await fps(1.5)));
  await page.waitForTimeout(3200);
  await report('core arrived', 2);
  await shot('30_core');

  // free flight: out of the well, then dive at the ground and into a cliff
  await page.keyboard.press('Digit5');
  await page.waitForTimeout(5000);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(300);
  await report('free start', 1);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
  await report('free forward', 1);
  await page.keyboard.down('KeyQ'); await page.waitForTimeout(5000); await page.keyboard.up('KeyQ');
  await report('free sink to ground', 1);
  await shot('31_free_low');
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  await report('free fast', 1);
  await shot('32_free_after');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(500);
  await report('F again', 1);

  await page.keyboard.press('KeyT');
  for (const wait of [4, 10, 12, 12, 12, 12, 12, 12]) {
    await page.waitForTimeout(wait * 1000);
    await report('tour', 1.5);
  }
  await shot('40_tour');
  await page.mouse.move(960, 540); await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(300);
  await report('click ends tour', 1);
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(400);
  await shot('41_help');

  console.log(`problems: ${problems.length}`);
  for (const p of [...new Set(problems)].slice(0, 20)) console.log('  !', p);
} finally {
  await close();
  server.close();
}
