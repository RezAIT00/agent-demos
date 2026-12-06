// node tools/shots.mjs <views.json> <outDir>   renders developer views to PNG/JPG.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, launch, openPage } from './lib.mjs';

const [, , viewsFile, outDir] = process.argv;
const views = JSON.parse(readFileSync(viewsFile, 'utf8'));
mkdirSync(outDir, { recursive: true });
const { server, url } = await startServer();
const { context, close } = await launch();
const t0 = Date.now();
try {
  const { page, errors } = await openPage(context, `${url}/world-slices-xl.html?render=1&debug=1`);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s on ${await page.evaluate(() => window.GPU)}`);
  for (const v of views) {
    const data = await page.evaluate((view) => {
      const start = performance.now();
      if (view.flight !== undefined) window.renderAt(view.flight);
      else window.debugView(view);
      const c = document.getElementById('c');
      const url = c.toDataURL('image/jpeg', 0.93);
      return { url, ms: performance.now() - start, stats: window.stats() };
    }, v);
    writeFileSync(join(outDir, `${v.name}.jpg`), Buffer.from(data.url.split(',')[1], 'base64'));
    console.log(`${v.name}: ${data.ms.toFixed(0)} ms, ${data.stats.calls} calls, ${(data.stats.triangles / 1e6).toFixed(2)} M tris`);
  }
  if (errors.length) console.log(`${errors.length} console problems`);
} finally {
  await close();
  server.close();
}
