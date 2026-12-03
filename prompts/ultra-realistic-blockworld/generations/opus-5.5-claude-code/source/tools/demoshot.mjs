// usage: node tools/demoshot.mjs outprefix "t1,t2,..." [K] [w] [h]
import { launch } from './browser.mjs';
const [prefix, ts, K = '2', w = '1600', h = '900'] = process.argv.slice(2);
const { b, page } = await launch(+w, +h);
const t0 = Date.now();
await page.goto(`http://localhost:43817/blockworld.html?demo=1`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 });
console.log('demo ready', Date.now() - t0, 'ms');
for (const t of ts.split(',').map(Number)) {
  const s = Date.now();
  await page.evaluate(async ([t, K]) => { await window.renderAt(t, { K }); }, [t, +K]);
  await page.screenshot({ path: `${prefix}${t.toFixed(1)}.png` });
  console.log('t', t, 'ms', Date.now() - s);
}
await b.close();
