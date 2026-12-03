// usage: node tools/demodbg.mjs prefix t "d1,d2,..."  (renders demo frame t with U.uDebug values)
import { launch } from './browser.mjs';
const [prefix, t, ds] = process.argv.slice(2);
const { b, page } = await launch(1600, 900);
await page.goto(`http://localhost:43817/blockworld.html?demo=1`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 });
for (const d of ds.split(',').map(Number)) {
  await page.evaluate(async ([t, d]) => { U.uDebug.value = d; await window.renderAt(t, { K: 1 }); }, [+t, d]);
  await page.screenshot({ path: `${prefix}${d}.png` }); console.log('saved', d);
}
await b.close();
