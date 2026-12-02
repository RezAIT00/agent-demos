// preview frames from the trailer: node tools/film.js 0,3.5,7 [w] [h]   → work/film/f_<t>.png
const { open } = require('./harness');
const path = require('path'), fs = require('fs');
(async () => {
  const lensOv = (process.argv.find(a => a.startsWith('--lens=')) || '').slice(7); const ts = process.argv[2].split(',').map(Number), W = +(process.argv[3] || 960), H = +(process.argv[4] || 540);
  const out = path.resolve(__dirname, '..', 'work', 'film'); fs.mkdirSync(out, { recursive: true });
  const { browser, page, logs } = await open({ width: W, height: H });
  page.setDefaultTimeout(280000);
  await page.evaluate(async (lensOv) => { await PH_GAME.film.prepare(); if (lensOv) for (const sc of PH_GAME.film.scenes) sc.lens = [{ t: 0, lens: lensOv }]; }, lensOv);
  await page.evaluate(({ W, H }) => { PH_GAME.film.W = W; PH_GAME.film.H = H; PH_GAME.film.overlayCv.width = W; PH_GAME.film.overlayCv.height = H; }, { W, H });
  for (const t of ts) {
    const t0 = Date.now();
    try {
      const info = await page.evaluate(async (t) => { const r = await window.renderAt(t); const cv = PH_GAME.gfx.r.domElement; return { r, url: cv.toDataURL('image/png') }; }, t);
      fs.writeFileSync(path.join(out, 'f_' + String(t).replace('.', '_') + '.png'), Buffer.from(info.url.split(',')[1], 'base64'));
      console.log(t, JSON.stringify(info.r), Date.now() - t0, 'ms');
    } catch (e) { console.log(t, 'FAILED', e.message.slice(0, 600)); }
  }
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 5).join('\n').slice(0, 2500));
  await browser.close();
})();
