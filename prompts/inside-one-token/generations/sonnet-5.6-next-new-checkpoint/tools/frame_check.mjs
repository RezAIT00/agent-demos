// Where do the words of light fall on screen, over time? (GPU queue, quick)
import { startServer, openBrowser } from './common.mjs';
const { server, base } = await startServer();
const { context, page } = await openBrowser({ profile: 'shot' });
try {
  await page.goto(`${base}/inside-one-token.html?render=1`, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => window.ready);
  const rows = await page.evaluate(() => {
    const { city, camera, film } = window.app;
    const out = [];
    const V = camera.position.constructor;
    for (let t = 52; t <= 60.001; t += 0.25) {
      film.camera(t, camera); camera.aspect = 16 / 9; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const s = film.state(t);
      city.update(camera, s);
      const g = city.lift.group;
      if (!g.visible) { out.push([t.toFixed(2), 'hidden']); continue; }
      let min = [1e9, 1e9], max = [-1e9, -1e9];
      g.updateMatrixWorld(true);
      g.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) {
          const p = new V(x, y, 0).applyMatrix4(o.matrixWorld).project(camera);
          min = [Math.min(min[0], p.x), Math.min(min[1], p.y)]; max = [Math.max(max[0], p.x), Math.max(max[1], p.y)];
        }
      });
      const px = (v) => Math.round((v * 0.5 + 0.5) * 1920), py = (v) => Math.round((0.5 - v * 0.5) * 1080);
      out.push([t.toFixed(2), `x ${px(min[0])}..${px(max[0])}  y ${py(max[1])}..${py(min[1])}  gain ${s.lift.gain.toFixed(2)} rise ${s.lift.rise.toFixed(0)}`]);
    }
    return out;
  });
  for (const r of rows) console.log(r.join('  '));
} finally { await context.close(); server.close(); }
