// Mirror symmetry check -> mirrors/symmetry*.png and mirrors/symmetry.json
import { launch, serve, ROOT } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
const dir = path.join(ROOT, 'mirrors');
fs.mkdirSync(dir, { recursive: true });
const server = await serve();
const { page, close } = await launch();
try {
  await page.goto(`${server.url}/kaleidoscope.html?render=1`);
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  const report = [];
  for (const [name, s, deg] of [['symmetry.png', 1.6, 30], ['symmetry_t6.png', 6.0, 30], ['symmetry_45deg.png', 1.6, 45], ['symmetry_60deg.png', 1.6, 60]]) {
    const r = await page.evaluate(([s, w]) => App.symmetryProof(s, 1024, w), [s, (deg * Math.PI) / 180]);
    fs.writeFileSync(path.join(dir, name), Buffer.from(r.png.split(',')[1], 'base64'));
    delete r.png;
    report.push({ file: name, simTime: s, ...r });
    console.log(name, JSON.stringify(r));
  }
  fs.writeFileSync(path.join(dir, 'symmetry.json'), JSON.stringify(report, null, 2));
} finally {
  await close();
  server.close();
}
