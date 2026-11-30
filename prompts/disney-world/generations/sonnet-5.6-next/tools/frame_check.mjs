// Verifies that every floating object stays inside the frame over the whole loop.
import { openDiorama } from './browser.mjs';

const { browser, page } = await openDiorama({ size: 540, ss: 1, samples: 1 });
const report = await page.evaluate(() => {
  const { scene, camera } = window.__three;
  const out = [];
  const box = { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, who: {} };
  const objs = scene.children.filter((o) => (o.isMesh || o.isGroup || o.isInstancedMesh) && o !== scene.children[0]);
  const v = new (camera.position.constructor)();
  for (let f = 0; f < 48; f++) {
    window.__debugCam = null;
    window.renderAt(f * 0.25);
    scene.updateMatrixWorld(true);
    objs.forEach((o, i) => {
      o.traverse((m) => {
        if (!m.isMesh || m.isInstancedMesh || !m.geometry.attributes.position || !m.visible) return;
        if (m.material && m.material.emissiveIntensity === 0.13) return; // background clouds may crop
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const bb = m.geometry.boundingBox;
        // sample real vertices (bounding-box corners overstate round shapes)
        const pa = m.geometry.attributes.position;
        const step = Math.max(1, Math.floor(pa.count / 600));
        for (let k = 0; k < pa.count; k += step) {
          v.fromBufferAttribute(pa, k).applyMatrix4(m.matrixWorld).project(camera);
          const x = (v.x + 1) * 540, y = (1 - v.y) * 540;
          if (x < box.minX) { box.minX = x; box.who.minX = [i, +(f * 0.25).toFixed(2)]; }
          if (x > box.maxX) { box.maxX = x; box.who.maxX = [i, +(f * 0.25).toFixed(2)]; }
          if (y < box.minY) { box.minY = y; box.who.minY = [i, +(f * 0.25).toFixed(2)]; }
          if (y > box.maxY) { box.maxY = y; box.who.maxY = [i, +(f * 0.25).toFixed(2)]; }
        }
      });
    });
  }
  for (const k of Object.keys(box.who)) {
    const o = objs[box.who[k][0]];
    const p = o.position;
    box.who[k] = { t: box.who[k][1], at: [Math.round(p.x), Math.round(p.y), Math.round(p.z)] };
  }
  return box;
});
console.log('extent in a 1080 frame:', JSON.stringify(report, (k, val) => (typeof val === 'number' ? Math.round(val * 10) / 10 : val)));
await browser.close();
