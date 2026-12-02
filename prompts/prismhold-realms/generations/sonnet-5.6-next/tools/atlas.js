// realm_atlas.png for a seed: node tools/atlas.js [seed] [out.png]
const { open } = require('./harness'); const path = require('path'), fs = require('fs');
(async () => {
  const seed = +(process.argv[2] || 1234), out = path.resolve(process.argv[3] || path.join(__dirname, '..', 'realm_atlas.png'));
  const { browser, page, logs } = await open({ width: 1280, height: 720 });
  page.setDefaultTimeout(3600000);
  const stats = await page.evaluate(async (seed) => PH_GAME.makeAtlas({ seed, size: 4096 }), seed);
  console.log(JSON.stringify(stats));
  const url = await page.evaluate(() => PH_GAME.atlasData());
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', out, fs.statSync(out).size);
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 4).join('\n'));
  await browser.close();
})();
