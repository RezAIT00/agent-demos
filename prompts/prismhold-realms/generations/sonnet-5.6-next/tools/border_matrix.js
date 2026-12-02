// border_matrix.png: node tools/border_matrix.js [seed] [out.png]
const { open } = require('./harness'); const path = require('path'), fs = require('fs');
(async () => {
  const seed = +(process.argv[2] || 1234), out = path.resolve(process.argv[3] || path.join(__dirname, '..', 'border_matrix.png'));
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'work', 'border_sites_' + seed + '.json'), 'utf8'));
  const sites = data.sites.slice();
  // a pair too short to refine on the map: Papercraft | Blueprint (found by tools/borders.js)
  if (!sites.some(s => (s.a === 8 && s.b === 7) || (s.a === 7 && s.b === 8))) sites.push({ a: 8, b: 7, x: -789, z: 728, nx: 1, nz: 0, y: 67, d: 1038, an: 'Papercraft realm', bn: 'Blueprint realm' });
  sites.sort((p, q) => Math.min(p.a, p.b) * 12 + Math.max(p.a, p.b) - (Math.min(q.a, q.b) * 12 + Math.max(q.a, q.b)));
  const { browser, page, logs } = await open({ width: 640, height: 360 });
  page.setDefaultTimeout(3600000);
  await page.evaluate(async () => { await PH_GAME.prepareAllLenses(); });
  const t0 = Date.now();
  const r = await page.evaluate(async ({ sites, seed }) => PH_GAME.makeBorderSheet(sites, { seed, cols: 6, tw: 640, th: 360 }), { sites, seed });
  console.log(JSON.stringify(r), ((Date.now() - t0) / 1000).toFixed(0) + 's');
  const url = await page.evaluate(() => PH_GAME.borderSheetData());
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', out, fs.statSync(out).size);
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 4).join('\n'));
  await browser.close();
})();
