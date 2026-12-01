// Hole / inside-out hunt: in a throw-away debug copy, add a magenta BACK-side
// twin to every single-sided static surface.  On closed, correctly wound meshes
// the twins stay hidden; any magenta on screen marks a hole or flipped surface.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, open, ROOT } from './harness.mjs';
import { execFileSync } from 'node:child_process';

const hook = `
window.__markBackfaces = () => {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0, 3), side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 12 });
  for (const w of WORLDS) {
    const list = [];
    w.scene.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial && o.material.side === THREE.FrontSide && !o.geometry.attributes.aPivot && !o.material.customProgramCacheKey().endsWith('1')) list.push(o); });
    for (const o of list) {
      const wind = o.material === w.mats.wind;
      if (wind) continue;
      let t;
      if (o.isInstancedMesh) { t = new THREE.InstancedMesh(o.geometry, mat, o.count); t.instanceMatrix = o.instanceMatrix; t.frustumCulled = false; }
      else t = new THREE.Mesh(o.geometry, mat);
      t.userData.twin = true; o.add(t);
    }
  }
};
`;
const html = readFileSync(join(ROOT, 'worlds.html'), 'utf8').replace('window.__ready = (async', hook + '\nwindow.__ready = (async');
writeFileSync(join(ROOT, 'work/worlds_debug.html'), html);
process.env.PAGE = 'work/worlds_debug.html';

const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 960, h: 540, ss: 1, quiet: true });
await page.evaluate(() => { window.__markBackfaces(); for (const w of window.__worlds) w.look.bloom = 0; const J = window.__journey, e = J.eval.bind(J); J.eval = (t) => { const p = e(t); p.ap = 0; return p; }; });
const times = (process.argv[2] || '4.75,6.6,9.4,12.2,13.6,14.9,16.3,18.9,20.3,21.9,23.3,26.4,27.5,28.5,29.6,30.75,33.5,35.1,36.9,38.3,40').split(',').map(Number);
const rows = [];
for (const t of times) {
  const r = await page.evaluate((t) => {
    window.renderAt(t);
    const c = document.getElementById('c'); const gl = c.getContext('webgl2'); const a = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, a);
    let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] > 170 && a[i + 2] > 170 && a[i + 1] < 160 && a[i] - a[i + 1] > 70 && a[i + 2] - a[i + 1] > 60 && Math.abs(a[i] - a[i + 2]) < 26) n++;
    return { pct: +(100 * n / (a.length / 4)).toFixed(3), url: c.toDataURL('image/png') };
  }, t);
  rows.push([t, r.pct]);
  writeFileSync(join(ROOT, 'work', 'bf_' + String(t).replace('.', '_') + '.png'), Buffer.from(r.url.split(',')[1], 'base64'));
}
console.log(rows.map(([t, p]) => `t=${t}: ${p}%`).join('\n'));
await browser.close(); server.close();
