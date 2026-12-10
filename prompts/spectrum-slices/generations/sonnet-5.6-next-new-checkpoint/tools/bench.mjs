// Frame time of the interactive renderer (one sample per frame) at 1080x1350.
import { serve, openEdge } from './browser.mjs';
const scales = (process.argv[2] || '1').split(',').map(Number);
const { server, port } = await serve();
const { context, page, logs } = await openEdge({ profile: 'edge-profile' });
try {
  await page.goto(`http://127.0.0.1:${port}/spectrum-slices.html?render=1`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  for (const s of scales) {
    const out = [];
    for (const t of [0, 1.4, 2.5, 4, 5.5, 8, 10.5, 13, 16, 18, 20, 22.4, 24.5, 26, 28, 30.8, 31.8, 33.5, 35, 36.5, 38]) {
      const ms = await page.evaluate(([t, s]) => window.bench(t, s), [t, s]);
      out.push(`${t}:${ms.toFixed(1)}`);
    }
    console.log('scale', s, 'ms per frame', out.join('  '));
  }
} catch (e) { console.log('FAILED', e.message); } finally {
  const bad = logs.filter((l) => l.includes('[error]') || l.includes('pageerror'));
  if (bad.length) console.log(bad.slice(0, 10).join('\n'));
  await context.close(); server.close();
}
