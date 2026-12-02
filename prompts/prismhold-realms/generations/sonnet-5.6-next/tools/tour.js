// usage: node tour.js seed lens [names...] — close-up of each biome, combined into a contact sheet
const { open, grab, ROOT } = require('./harness');
const PH = require('./shared');
const path = require('path'), fs = require('fs'), { spawnSync } = require('child_process');
(async () => {
  const seed = +process.argv[2] || 1234, lens = process.argv[3] || 'classic';
  let names = process.argv.slice(4);
  if (!names.length) names = PH.BIOMES.slice(0, 18).map(b => b.name);
  const gen = PH.makeGen(seed, 0);
  const out = path.join(ROOT, 'work', 'tour'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const { browser, page } = await open({});
  let i = 0;
  for (const name of names) {
    const f = gen.findBiome(PH.BI[name], 0, 0, 9000, 32);
    if (!f) { console.log('missing', name); continue; }
    // pick the viewing direction with the most open ground
    let best = null;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, cx = f.x + Math.sin(a) * 34, cz = f.z + Math.cos(a) * 34;
      let hi = 0; for (let t = 0; t <= 1; t += 0.2) hi = Math.max(hi, gen.heightAt(Math.round(f.x + Math.sin(a) * 34 * t), Math.round(f.z + Math.cos(a) * 34 * t)));
      if (!best || hi < best.hi) best = { a, cx, cz, hi };
    }
    const ground = Math.max(63, gen.heightAt(f.x, f.z));
    const camY = Math.max(best.hi + 12, ground + 19);
    const v = { name: String(i).padStart(2, '0') + '_' + name, seed, lens, x: best.cx, y: camY, z: best.cz, yaw: best.a, pitch: -Math.atan((camY - ground - 3) / 36), rd: 8, w: 640, h: 360, dayTime: 0.16, fov: 75 };
    try { const info = await page.evaluate(async (v) => PH_GAME.view(v), v); await grab(page, path.join(out, v.name + '.png')); console.log(v.name, f.x, ground, f.z, 'load', info.loadMs, 'calls', info.calls, 'err', info.err); }
    catch (e) { console.log('fail', name, e.message.slice(0, 1500)); break; }
    i++;
  }
  await browser.close();
  const files = fs.readdirSync(out).filter(f => f.endsWith('.png')).sort();
  const cols = 3, rows = Math.ceil(files.length / cols);
  const inputs = files.flatMap(f => ['-i', path.join(out, f)]);
  const layout = files.map((f, k) => `${(k % cols) * 640}_${Math.floor(k / cols) * 360}`).join('|');
  if (files.length > 1) {
    const filt = files.map((f, k) => `[${k}]drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='${f.replace('.png', '')}':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.5[v${k}]`).join(';') + ';' + files.map((f, k) => `[v${k}]`).join('') + `xstack=inputs=${files.length}:layout=${layout}:fill=black`;
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filt, '-frames:v', '1', path.join(ROOT, 'work', `sheet_${lens}.png`)]);
    if (r.status) console.log(r.stderr.toString().slice(0, 2000));
  }
})();
