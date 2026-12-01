// Count instanced people / vehicles / animals per world, plus scene triangles.
import { serve, open } from './harness.mjs';
const { server, port } = await serve(async () => {});
const { browser, page, errors } = await open(port, { w: 640, h: 360, ss: 1, quiet: true });
const res = await page.evaluate(() => window.__worlds.map((w) => {
  window.renderAt(w.index === 0 ? 1 : [0, 6, 13, 20, 27, 34][w.index]);
  const c = { world: w.name, people: 0, vehicles: 0, animals: 0 };
  let tris = 0;
  w.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry; const n = o.isInstancedMesh ? o.count : 1;
    tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * n;
    if (!o.isInstancedMesh) return;
    const k = g.userData.kind;
    if (k === 'person') c.people += n; else if (k === 'vehicle') c.vehicles += n; else if (k === 'animal') c.animals += n;
  });
  c.triangles = Math.round(tris);
  return c;
}));
console.table(res);
console.log('total triangles', res.reduce((a, b) => a + b.triangles, 0));
const real = errors.filter((e) => !/favicon|404/.test(e));
console.log('page errors/warnings:', real.length ? real.slice(0, 4) : 'none');
await browser.close(); server.close();
