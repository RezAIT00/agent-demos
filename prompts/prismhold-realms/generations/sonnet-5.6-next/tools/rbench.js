// multi-realm frame cost at 1920x1080: samples camera spots, groups by number of Lenses drawn. node tools/rbench.js [n] [rd]
const { open } = require('./harness'); const fs = require('fs');
(async () => {
  const n = +(process.argv[2] || 16), rd = +(process.argv[3] || 12);
  const b = JSON.parse(fs.readFileSync(require('path').join(__dirname, '..', 'work', 'borders_1234.json'), 'utf8'));
  const { browser, page } = await open({ width: 1920, height: 1080 });
  page.setDefaultTimeout(1200000);
  await page.evaluate(async () => { await PH_GAME.prepareAllLenses(); });
  const spots = [];
  for (let i = 0; i < n; i++) { const e = b.pairs[(i * 5 + 1) % b.pairs.length].best; const a = (i * 2.399) % 6.283; spots.push({ x: e.x - e.nx * 30, z: e.z - e.nz * 30, above: 14 + (i % 3) * 8, yaw: a, pitch: -0.12 - (i % 4) * 0.05 }); }
  const out = [];
  for (const s of spots) {
    const r = await page.evaluate(async (s) => {
      const G = PH_GAME; await G.view(Object.assign({ seed: 1234, w: 1920, h: 1080, rd: s.rd, dayTime: 0.3 }, s)); G.settings.shimmer = 1;
      const gl = G.gfx.gl, px = new Uint8Array(4); const times = [];
      for (let k = 0; k < 24; k++) { const t0 = performance.now(); G.drawScene(1920, 1080, 10 + k / 60, { film: true, noPlayer: true, alpha: 1 }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); times.push(performance.now() - t0); }
      times.sort((a, b) => a - b); const med = times[Math.floor(times.length / 2)];
      return { lenses: G.RR.stats.lenses, ms: +med.toFixed(2), ids: (G.RR.stats.rects || []).map(r => r[0]).join(','), calls: G.gfx.r.info.render.calls, tris: G.gfx.r.info.render.triangles };
    }, Object.assign({ rd }, s));
    out.push(r); console.log(JSON.stringify(r));
  }
  const by = {}; for (const r of out) { (by[r.lenses] = by[r.lenses] || []).push(r.ms); }
  for (const k of Object.keys(by).sort()) { const a = by[k]; console.log('lenses', k, 'n', a.length, 'avg ms', (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), 'fps', (1000 / (a.reduce((x, y) => x + y, 0) / a.length)).toFixed(0), 'worst', Math.max(...a)); }
  await browser.close();
})();
