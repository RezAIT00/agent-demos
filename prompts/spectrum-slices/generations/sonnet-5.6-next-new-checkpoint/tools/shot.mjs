// Test stills: node tools/shot.mjs --t 0,1,4.5 [--samples 4] [--scale 1] [--out test/a] [--poses poses.json]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, openEdge } from './browser.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const times = arg('t', '') ? arg('t').split(',').map(Number) : [];
const samples = arg('samples', '4'), scale = arg('scale', '1');
const out = path.resolve(ROOT, arg('out', 'test/shots'));
const poses = arg('poses') ? JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('poses')), 'utf8')) : [];
fs.mkdirSync(out, { recursive: true });

const { server, port } = await serve();
const { context, page, logs } = await openEdge({ profile: 'edge-profile' });
let failed = false;
try {
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/spectrum-slices.html?render=1&samples=${samples}&scale=${scale}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  const grab = async (name, fn, a) => {
    const r = await page.evaluate(({ fnName, a }) => {
      const t = performance.now();
      if (fnName === 'renderAt') window.renderAt(a.t); else window.renderPose(a.t, a.pose);
      const url = document.getElementById('view').toDataURL('image/png');
      return { url, ms: performance.now() - t };
    }, { fnName: fn, a });
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(name, (r.ms / 1000).toFixed(2), 's');
  };
  for (const t of times) await grab('t' + t.toFixed(2).padStart(5, '0'), 'renderAt', { t });
  for (const p of poses) await grab(p.name, 'renderPose', { t: p.t, pose: p });
  console.log(JSON.stringify(await page.evaluate(() => window.filmInfo())));
} catch (e) {
  failed = true;
  console.log('FAILED', e.message);
} finally {
  const bad = logs.filter((l) => !l.includes('[debug]'));
  if (bad.length) console.log(bad.slice(0, 40).map((s) => s.slice(0, 1800)).join('\n'));
  await context.close();
  server.close();
}
process.exit(failed ? 1 : 0);
