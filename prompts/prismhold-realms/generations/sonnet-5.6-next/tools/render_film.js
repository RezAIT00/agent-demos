// deterministic frame capture of the trailer: node tools/render_film.js <firstFrame> <lastFrameExclusive> [outDir]
// Real Edge on the GPU (ANGLE/D3D11), one PNG per frame at 1920x1080, 60 fps.
const { open } = require('./harness');
const path = require('path'), fs = require('fs');
(async () => {
  const f0 = +process.argv[2], f1 = +process.argv[3], out = path.resolve(process.argv[4] || path.join(__dirname, '..', 'work', 'frames'));
  fs.mkdirSync(out, { recursive: true });
  const { browser, page, logs } = await open({ width: 1920, height: 1080 });
  page.setDefaultTimeout(600000);
  await page.evaluate(async () => { await PH_GAME.film.prepare(); });
  const t0 = Date.now(); let done = 0, skipped = 0;
  for (let i = f0; i < f1; i++) {
    const file = path.join(out, 'f_' + String(i).padStart(5, '0') + '.png');
    if (fs.existsSync(file) && fs.statSync(file).size > 1000 && !process.env.FORCE) { skipped++; continue; }
    const t = i / 60;
    let url;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { url = await page.evaluate(async (t) => { await window.renderAt(t); return PH_GAME.gfx.r.domElement.toDataURL('image/png'); }, t); break; }
      catch (e) { console.log('frame', i, 'attempt', attempt, 'failed:', e.message.slice(0, 200)); }
    }
    if (!url) { console.log('GIVING UP on frame', i); continue; }
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    done++;
    if (done % 60 === 0) console.log('frames', i + 1, 'of', f1, 'elapsed', ((Date.now() - t0) / 1000).toFixed(0), 's  ', ((Date.now() - t0) / done).toFixed(0), 'ms/frame');
  }
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l));
  console.log('FINISHED', f0, f1, 'rendered', done, 'skipped', skipped, 'in', ((Date.now() - t0) / 1000).toFixed(0), 's; console errors', errs.length);
  if (errs.length) console.log(errs.slice(0, 5).join('\n').slice(0, 2000));
  await browser.close();
})();
