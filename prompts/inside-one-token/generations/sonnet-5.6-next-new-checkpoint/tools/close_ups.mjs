// How close can the visitor get? Render plaques from a few metres (GPU queue).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser } from './common.mjs';

const out = path.join(ROOT, '.cache', 'close');
fs.mkdirSync(out, { recursive: true });
const { server, base } = await startServer();
const { context, page, logs } = await openBrowser({ profile: 'shot' });
try {
  await page.goto(`${base}/inside-one-token.html?render=1`, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => window.ready);
  const views = await page.evaluate(() => {
    const { city } = window.app;
    const items = city.neuronItems.filter((it) => it.l === 1).sort((a, b) => b.a - a.a);
    const it = items[0];
    const f = city.focusTower;
    const d = Math.hypot(it.c.x - f.x, it.c.z - f.z);
    const dir = [(it.c.x - f.x) / d, (it.c.z - f.z) / d];
    const base = it.c.y - 7.8;
    const at = (dist, side, up, ty) => ({
      pos: [it.c.x + dir[0] * (0.97 + dist) - dir[1] * side, base + up, it.c.z + dir[1] * (0.97 + dist) + dir[0] * side],
      target: [it.c.x + dir[0] * 0.97, base + ty, it.c.z + dir[1] * 0.97],
    });
    const deck = city.fields.length;
    const y = 120 + 1 * 160;
    return [
      { name: 'neuron-2m', ...at(2, 0.4, 1.7, 1.45), fov: 46, exposure: 1.6 },
      { name: 'neuron-6m', ...at(6, 2.0, 2.4, 2.0), fov: 46, exposure: 1.6 },
      { name: 'neuron-14m', ...at(14, 5.0, 6, 5), fov: 46, exposure: 1.6 },
      { name: 'head-sign', pos: [f.x + 3.2, 0, f.z + 22], target: [f.x, 0, f.z + 17.17], fov: 46, head: true, exposure: 1.6 },
      { name: 'floor-sign', pos: [f.x - 6 + 4, y - 0.4, f.z + 22], target: [f.x - 6, y - 0.9, f.z + 12.7], fov: 46, exposure: 1.6 },
    ];
  });
  // head plaques hang under each bridge deck of the attention hall
  const deck = await page.evaluate(async () => {
    const m = await Promise.resolve(window.app);
    const f = m.city.focusTower;
    const sign = m.city.fields.find((x) => x.maxDist === 260);
    const items = sign.items.filter((s) => s.p[0] === 0 && Math.abs(s.c.x - f.x) < 20 && s.p[1] === 8 + 3);
    const e = items[0].m.elements ?? items[0].m;
    return [e[12], e[13], e[14], e[8], e[10]];
  });
  const h = views.find((v) => v.head);
  const len = Math.hypot(deck[3], deck[4]) || 1;
  const nx = deck[3] / len, nz = deck[4] / len;
  h.pos = [deck[0] + nx * 3.6 - nz * 1.4, deck[1] + 0.35, deck[2] + nz * 3.6 + nx * 1.4];
  h.target = [deck[0], deck[1] + 0.2, deck[2]];
  const only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
  for (const v of views.filter((x) => only.test(x.name))) {
    const url = await page.evaluate((view) => { window.renderView({ samples: 16, ...view }); return document.getElementById('view').toDataURL('image/png'); }, v);
    fs.writeFileSync(path.join(out, v.name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(v.name, 'ok');
  }
} catch (e) {
  console.log('FAILED', e.message.slice(0, 2000));
  process.exitCode = 1;
} finally {
  await context.close();
  server.close();
}
