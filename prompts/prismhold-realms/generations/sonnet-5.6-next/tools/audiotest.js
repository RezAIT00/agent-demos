// offline-render a short timeline per Lens and report levels (peak, rms, NaN count)
const { open } = require('./harness');
(async () => {
  const { browser, page, logs } = await open({});
  page.setDefaultTimeout(200000);
  const res = await page.evaluate(async () => {
    const out = [];
    const lenses = ['photoreal','classic','neon','anime','clay','watercolor','woodblock','blueprint','paper','console','handheld','ascii'];
    for (const l of lenses) {
      const spec = { duration: 12, sections: [{ t0: 0, t1: 12, theme: 'explore', lens: l }], events: [{ t: 1, name: 'block_break', opts: { family: 'stone' }, lens: l }, { t: 2, name: 'lens_switch', lens: l }, { t: 3, name: 'mob_hurt', opts: { species: 'pig' }, lens: l }, { t: 4, name: 'boss_slam', lens: l }, { t: 5, name: 'chime', opts: { pitch: 7 }, lens: l }] };
      const r = await PH_GAME.renderAudioTimeline(spec);
      let peak = 0, sum = 0, nan = 0; const L = r.left;
      for (let i = 0; i < L.length; i++) { const v = L[i]; if (v !== v) nan++; else { const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; } }
      out.push([l, +peak.toFixed(3), +Math.sqrt(sum / L.length).toFixed(4), nan]);
    }
    return out;
  });
  console.log(JSON.stringify(res));
  const errs = logs.filter(l => /error/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 5));
  await browser.close();
})();
