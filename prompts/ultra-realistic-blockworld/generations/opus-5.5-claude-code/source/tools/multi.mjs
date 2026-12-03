// usage: node tools/multi.mjs outprefix '[{"cam":[x,y,z,yaw,pitch],"time":0.3,"js":"..."}]' [w] [h] [query]
import { launch } from './browser.mjs';
const [prefix, shotsJson, w = '1600', h = '900', q = ''] = process.argv.slice(2);
const shots = JSON.parse(shotsJson);
const { b, page } = await launch(+w, +h);
await page.goto(`http://localhost:43817/blockworld.html?noui=1&freeze=1&${q}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
let i = 0;
for (const s of shots) {
  await page.evaluate(async (s) => {
    const [x, y, z, yaw, pitch] = s.cam; G.titleCam = { x, y: y || (W.gen.surfaceY(x, z) + 6), z, yaw, pitch };
    if (s.time !== undefined) ENV.time = s.time; ENV.frozen = true;
    if (s.js) eval(s.js);
    R.camera.position.set(x, G.titleCam.y, z);
    for (let k = 0; k < 600; k++) { W.update(x, z); G.lod && G.lod.update(R.camera.position); if (W.isMeshedAround(x, z, (s.r || 8))) break; await new Promise(r => setTimeout(r, 50)); }
    R.resetHistory = true;
  }, s);
  await page.waitForTimeout(s.wait || 2500);
  const f = `${prefix}${i++}.png`; await page.screenshot({ path: f }); console.log('saved', f, await page.evaluate(() => (window.__fps || 0).toFixed(0) + 'fps'));
}
await b.close();
