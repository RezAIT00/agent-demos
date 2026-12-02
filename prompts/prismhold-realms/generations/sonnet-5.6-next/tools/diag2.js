// time every shader program of one lens individually
const { open } = require('./harness');
(async () => {
  const lens = process.argv[2] || 'photoreal';
  const { browser, page } = await open({ echo: true });
  page.setDefaultTimeout(0);
  await page.evaluate(async (lens) => {
    const L = PH_GAME.debug.LENS_BY_ID[lens];
    let t = performance.now();
    if (L.setup) await L.setup(() => { });
    console.log('setup ' + Math.round(performance.now() - t) + 'ms');
    L.buildMaterials();
    const list = Object.entries(L.mat).concat((L.postMats || []).map((m, i) => ['post' + i, m]));
    for (const [k, m] of list) {
      const t0 = performance.now();
      await PH_GAME.debug.compileMaterial(m);
      const ms = Math.round(performance.now() - t0);
      if (ms > 150) console.log('slow ' + k + ' ' + ms + 'ms');
    }
    console.log('all compiled ' + Math.round(performance.now() - t) + 'ms');
  }, lens);
  await browser.close();
})();
