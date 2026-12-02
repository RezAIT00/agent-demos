// time each stage of a lens's preparation
const { open } = require('./harness');
(async () => {
  const lens = process.argv[2] || 'photoreal';
  const { browser, page } = await open({ echo: true });
  page.setDefaultTimeout(0);
  const steps = [
    ['hdtex compile', `(async()=>{ const t=performance.now(); await HDTEX.compile(); return performance.now()-t; })()`],
  ];
  await page.addScriptTag({ content: `window.__log = [];` });
  const res = await page.evaluate(async (lens) => {
    const out = [];
    const L = PH_GAME.debug.LENS_BY_ID[lens];
    const HD = PH_GAME.debug.HDTEX;
    let t = performance.now();
    const mats = [];
    console.log('compiling baker programs one by one');
    const r = PH_GAME.gfx.r;
    for (const name of PH_GAME.debug.bakeNames()) { const t0 = performance.now(); await PH_GAME.debug.compileOne(name); console.log('baker ' + name + ' ' + Math.round(performance.now() - t0) + 'ms'); }
    t = performance.now();
    await L.prepare((p) => { if (Math.floor(p * 10) !== window.__pp) { window.__pp = Math.floor(p * 10); console.log('progress ' + Math.round(p * 100) + '% at ' + Math.round(performance.now() - t) + 'ms'); } });
    console.log('prepare total ' + Math.round(performance.now() - t) + 'ms');
    return out;
  }, lens);
  await browser.close();
})();
