// Where the interactive frame time goes.
import { serve, openEdge } from './browser.mjs';
const { server, port } = await serve();
const { context, page, logs } = await openEdge({ profile: 'edge-profile' });
try {
  await page.goto(`http://127.0.0.1:${port}/spectrum-slices.html?render=1`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  const rows = await page.evaluate(() => {
    const F = window.__film, R = F.renderer;
    F.setSize(1080, 1350, 1);
    const probe = new Uint8Array(4);
    const sync = () => R.readRenderTargetPixels(F.ldr, 0, 0, 1, 1, probe);
    const acc = {};
    const wrap = (name) => { const f = F[name].bind(F); F[name] = (...a) => { sync(); const t0 = performance.now(); const r = f(...a); sync(); acc[name] = (acc[name] || 0) + performance.now() - t0; return r; }; };
    ['sample', 'renderShadows', 'draw', 'post'].forEach(wrap);
    const out = [];
    for (const t of [0, 2.5, 5.5, 10.5, 13, 18, 24.5, 28, 30.8, 33.5]) {
      F.frame(t, {});
      for (const k in acc) acc[k] = 0;
      R.info.autoReset = false; R.info.reset();
      for (let i = 0; i < 6; i++) F.frame(t + i / 60, {});
      out.push(t + ': ' + Object.entries(acc).map(([k, v]) => k + ' ' + (v / 6).toFixed(1)).join(', ') + ' | calls ' + (R.info.render.calls / 6 | 0) + ' tris ' + (R.info.render.triangles / 6e6).toFixed(1) + 'M');
    }
    return out;
  });
  console.log(rows.join('\n'));
} catch (e) { console.log('FAILED', e.message); } finally {
  const bad = logs.filter((l) => l.includes('[error]') || l.includes('pageerror'));
  if (bad.length) console.log(bad.slice(0, 10).join('\n'));
  await context.close(); server.close();
}
