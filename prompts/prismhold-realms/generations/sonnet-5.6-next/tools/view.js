// usage: node view.js '<json array of views>' [outdir]   — renders developer views to PNG
const { open, grab, ROOT } = require('./harness');
const path = require('path'), fs = require('fs');
(async () => {
  let spec = process.argv[2];
  if (spec.endsWith('.json')) spec = fs.readFileSync(spec, 'utf8');
  const views = JSON.parse(spec);
  const out = process.argv[3] || path.join(ROOT, 'work');
  fs.mkdirSync(out, { recursive: true });
  const { browser, page, bootMs } = await open({});
  page.setDefaultTimeout(600000);
  if (!process.env.NOPREP) await page.evaluate(async () => { PH_GAME.HDTEX_gate_off = true; await PH_GAME.prepareAllLenses(); });
  console.log('boot ms', bootMs, await page.evaluate(() => PH_GAME.gfx.rendererName));
  for (const v of views) {
    try {
      const info = await page.evaluate(async (v) => PH_GAME.view(v), v);
      const file = path.join(out, (v.name || 'view') + '.png');
      await grab(page, file);
      console.log(v.name, JSON.stringify(info));
    } catch (e) { console.log('view failed', v.name, e.message.slice(0, 2000)); }
  }
  await browser.close();
})();
