// QA: what geometry sits close in front of the lens? node tools/nearlens.mjs <from> <to> [step] [maxDist]
// Casts a grid of rays from the film camera and reports hits nearer than maxDist metres.
import { startServer, launchBrowser, openPage } from './lib.mjs';

const [from, to, step = 0.1, maxDist = 30] = process.argv.slice(2).map(Number);
const { server, base } = await startServer();
const browser = await launchBrowser();
try {
  const { page } = await openPage(browser, base, { fs: 1 }, { quiet: true });
  for (let t = from; t <= to + 1e-6; t += step) {
    const res = await page.evaluate(
      async (t, maxDist) => {
        await window.renderFrame(t);
        const { THREE, camera, world } = window.debug;
        const ray = new THREE.Raycaster();
        ray.far = maxDist;
        ray.camera = camera;
        const meshes = [];
        world.root.traverseVisible((o) => {
          if (o.isMesh && !o.material.transparent && o.geometry.attributes.position && o.material.depthWrite !== false) meshes.push(o);
        });
        const hits = {};
        const NX = 8, NY = 10;
        for (let j = 0; j < NY; j++)
          for (let i = 0; i < NX; i++) {
            ray.setFromCamera(new THREE.Vector2(((i + 0.5) / NX) * 2 - 1, ((j + 0.5) / NY) * 2 - 1), camera);
            let h;
            try { h = ray.intersectObjects(meshes, false)[0]; } catch { continue; }
            if (!h) continue;
            const o = h.object;
            const id = h.batchId ?? h.instanceId;
            const path = [];
            for (let p = o; p && p !== world.root; p = p.parent) path.push(p.name || p.type);
            const key = path.join('<') + ` ${o.type}#${o.id}` + (id !== undefined ? `[${id}]` : '');
            const e = (hits[key] ||= { n: 0, d: 1e9 });
            e.n++;
            e.d = Math.min(e.d, h.distance);
          }
        return { hits, total: NX * NY };
      },
      t,
      maxDist
    );
    const list = Object.entries(res.hits).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    const frac = Object.values(res.hits).reduce((a, e) => a + e.n, 0) / res.total;
    if (list.length) console.log(`t=${t.toFixed(2)} near ${(frac * 100).toFixed(0)}%: ` + list.map(([k, e]) => `${k} x${e.n} d=${e.d.toFixed(1)}`).join(' | '));
  }
} finally {
  await browser.close();
  server.close();
}
