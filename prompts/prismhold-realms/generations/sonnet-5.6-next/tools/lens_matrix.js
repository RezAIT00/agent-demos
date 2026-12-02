// lens_matrix.png: 12 lenses x 4 views (village noon, cave with lava, Cinder Citadel, coast at sunset), 640x360 tiles
const { open } = require('./harness');
const path = require('path'), fs = require('fs');
(async () => {
  const out = path.resolve(__dirname, '..', 'lens_matrix.png');
  const { browser, page, logs } = await open({ width: 1280, height: 720 });
  page.setDefaultTimeout(900000);
  const url = await page.evaluate(async () => {
    const F = PH_GAME.film; await F.prepare(); F.W = 1280; F.H = 720; F.overlayCv.width = 1280; F.overlayCv.height = 720; GFX_SET();
    function GFX_SET() { PH_GAME.gfx.r.setSize(1280, 720, false); }
    const lenses = ['photoreal', 'classic', 'neon', 'anime', 'clay', 'watercolor', 'woodblock', 'blueprint', 'paper', 'console', 'handheld', 'ascii'];
    const names = { photoreal: 'Photoreal', classic: 'Classic Pixel', neon: 'Neon Grid', anime: 'Anime Cel', clay: 'Claymation', watercolor: 'Watercolor', woodblock: 'Woodblock', blueprint: 'Blueprint', paper: 'Papercraft', console: 'Late-90s Console', handheld: 'Four-Shade Handheld', ascii: 'ASCII Terminal' };
    const find = (id) => F.scenes.find(s => s.id === id);
    const base = (id, o) => Object.assign({}, find(id), o);
    const cols = [
      { sc: base('dawn_village', { id: 'mx_village', env: () => ({ day: 0.27, wet: 0 }), lens: null, i: 91, setup: find('dawn_village').setup, extra: null, overlay: null, music: null, audio: null, warm: 40,
          cam: () => ({ p: [-52.5, 75.2, 224], l: [-52, 73, 202], fov: 62 }) }), tl: 1.0 },
      { sc: base('blueprint_cut', { id: 'mx_cave', lens: null, i: 92, cutaway: () => false, env: () => ({ day: 0.3 }), overlay: null,
          cam: () => ({ p: [-352, -8.5, 306], l: [-292, -6, 296], fov: 72 }) }), tl: 1.0 },
      { sc: { id: 'mx_cinder', i: 93, dim: 1, rd: 9, t0: 0, t1: 1, cam: () => ({ p: [94, 53.5, -42], l: [94, 56, -84], fov: 72 }), pre: [[94, -50]], lens: null, env: () => ({ day: 0.3 }) }, tl: 1.0 },
      { sc: { id: 'mx_coast', i: 94, dim: 0, rd: 10, t0: 0, t1: 1, cam: () => ({ p: [24, 69.5, 100], l: [90, 64, 86], fov: 64 }), pre: [[24, 100], [70, 90]], lens: null, env: () => ({ day: 0.47, wet: 0 }) }, tl: 1.0 },
    ];
    const cv = document.createElement('canvas'); cv.width = 2560; cv.height = 4320; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 2560, 4320);
    const gl = PH_GAME.gfx.r.domElement;
    for (let ci = 0; ci < cols.length; ci++) {
      for (let li = 0; li < lenses.length; li++) {
        const col = cols[ci]; col.sc.lens = [{ t: 0, lens: lenses[li] }];
        // each tile re-enters its scene so that every lens sees the same state
        F.cur = null;
        await F.renderScene(col.sc, col.tl, col.tl);
        c.drawImage(gl, ci * 640, li * 360, 640, 360);
        c.save(); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(ci * 640 + 8, li * 360 + 322, 12 + names[lenses[li]].length * 12.5, 30);
        PH_GAME.fonts.draw(c, names[lenses[li]].toUpperCase(), ci * 640 + 16, li * 360 + 345, 15, { color: '#ffffff', weight: 1.8 }); c.restore();
      }
    }
    return cv.toDataURL('image/png');
  });
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 5).join('\n').slice(0, 2000));
  console.log('wrote', out);
  await browser.close();
})();
