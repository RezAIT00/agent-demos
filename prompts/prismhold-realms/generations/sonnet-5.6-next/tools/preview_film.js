// quick low-resolution preview of the whole trailer: node tools/preview_film.js [fps] [w] [h] [t0] [t1]  -> work/preview/*.png and work/preview.mp4
const { open } = require('./harness'); const path = require('path'), fs = require('fs'), { spawnSync } = require('child_process');
(async () => {
  const fps = +(process.argv[2] || 15), W = +(process.argv[3] || 640), H = +(process.argv[4] || 360), t0 = +(process.argv[5] || 0), t1 = +(process.argv[6] || 90);
  const out = path.resolve(__dirname, '..', 'work', 'preview'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const { browser, page, logs } = await open({ width: W, height: H });
  page.setDefaultTimeout(600000);
  await page.evaluate(async () => { await PH_GAME.film.prepare(); });
  await page.evaluate(({ W, H }) => { const F = PH_GAME.film; F.W = W; F.H = H; F.overlayCv.width = W; F.overlayCv.height = H; }, { W, H });
  const n = Math.round((t1 - t0) * fps), s0 = Date.now();
  for (let i = 0; i < n; i++) {
    const t = t0 + i / fps;
    const url = await page.evaluate(async (t) => { await window.renderAt(t); return PH_GAME.gfx.r.domElement.toDataURL('image/jpeg', 0.9); }, t);
    fs.writeFileSync(path.join(out, 'p_' + String(i).padStart(5, '0') + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    if (i % 150 === 0) console.log('frame', i, 'of', n, 't', t.toFixed(1), ((Date.now() - s0) / 1000).toFixed(0) + 's');
  }
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 5).join('\n').slice(0, 2000));
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(out, 'p_%05d.jpg'), '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', path.resolve(__dirname, '..', 'work', 'preview.mp4')]);
  console.log('done', ((Date.now() - s0) / 1000).toFixed(0) + 's');
  await browser.close();
})();
