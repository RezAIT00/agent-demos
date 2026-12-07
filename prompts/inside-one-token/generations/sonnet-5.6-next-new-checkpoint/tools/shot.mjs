// Test renders: node shot.mjs views.json [outDir]  (run through the GPU queue).
// Each view is either {name, pos, target, fov, ...} for the debug camera or {name, t} for
// a film time.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser, gpuName } from './common.mjs';

const file = process.argv[2];
const outDir = path.resolve(process.argv[3] || path.join(ROOT, '.cache', 'shots'));
const only = process.argv[4] ? new RegExp(process.argv[4]) : null;
fs.mkdirSync(outDir, { recursive: true });
const views = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')).filter((v) => !only || only.test(v.name));

const { server, base } = await startServer();
const { context, page, logs } = await openBrowser({ width: 1920, height: 1080, profile: 'shot' });
const t0 = Date.now();
try {
  await page.goto(`${base}/inside-one-token.html?render=1`, { waitUntil: 'load', timeout: 120000 });
  console.log('GPU:', await gpuName(page));
  await page.evaluate(() => window.ready);
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const v of views) {
    const s = Date.now();
    const url = await page.evaluate((view) => {
      if (view.t !== undefined && view.pos === undefined) { window.renderAt(view.t, view); }
      else window.renderView(view);
      return document.getElementById('view').toDataURL('image/png');
    }, v);
    fs.writeFileSync(path.join(outDir, v.name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`${v.name}: ${((Date.now() - s) / 1000).toFixed(2)} s`);
  }
} catch (e) {
  console.log('FAILED', e.message.slice(0, 2000));
  process.exitCode = 1;
} finally {
  fs.writeFileSync(path.join(outDir, 'console.log'), logs.join('\n'));
  await context.close();
  server.close();
}
