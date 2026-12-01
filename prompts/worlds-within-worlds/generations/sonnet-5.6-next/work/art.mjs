import { serve, open, ROOT } from './harness.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 640, h: 360, ss: 1, quiet: true });
const url = await page.evaluate(() => {
  let map; window.__worlds[5].scene.traverse((o) => { if (o.material && o.material.bumpMap && o.material.emissiveMap) map = o.material.map.image; });
  const c = document.createElement('canvas'); c.width = 1600; c.height = 800;
  c.getContext('2d').drawImage(map, 1048, 400, 2000, 1000, 0, 0, 1600, 800);
  return c.toDataURL('image/png');
});
writeFileSync(join(ROOT, 'work/art.png'), Buffer.from(url.split(',')[1], 'base64'));
await browser.close(); server.close();
