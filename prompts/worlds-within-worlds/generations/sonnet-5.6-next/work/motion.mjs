// Numerical check of the camera path at 60 fps: apparent zoom rate (speed divided
// by distance to the focus), view rotation rate, and clearance from geometry.
import { serve, open, ROOT } from './harness.mjs';
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 640, h: 360, ss: 1, quiet: true });
const r = await page.evaluate(() => {
  const J = window.__journey, out = [];
  const dirOf = (p) => [Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)];
  let prev = null;
  for (let f = 0; f <= 2400; f++) {
    const t = f / 60; const p = J.eval(t); const k = p.k; const C = J.segs[k].C;
    if (prev) {
      let q = prev; if (prev.k !== k) q = { ...J.toChild(prev, prev.k), k };
      const d = p.pos.distanceTo(C); const speed = p.pos.distanceTo(q.pos) * 60;
      const a = dirOf(p), b = dirOf(q); const ang = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 60 * 180 / Math.PI;
      out.push({ t, k, d, speed, zoom: speed / (k < 5 ? d : Math.max(d, 6)), ang, roll: p.roll * 180 / Math.PI, fov: p.fov, y: p.pos.y });
    }
    prev = p;
  }
  return out;
});
console.log('   t  world   speed  zoom/s  turn deg/s  roll  fov  height');
for (let i = 0; i < r.length; i += 24) { const o = r[i]; console.log(o.t.toFixed(2).padStart(5), String(o.k).padStart(4), o.speed.toFixed(1).padStart(8), o.zoom.toFixed(2).padStart(6), o.ang.toFixed(1).padStart(9), o.roll.toFixed(1).padStart(7), o.fov.toFixed(0).padStart(4), (o.y + 18).toFixed(1).padStart(7)); }
const maxAng = r.reduce((m, o) => (o.ang > m.ang ? o : m));
console.log('max turn rate', maxAng.ang.toFixed(1), 'deg/s at', maxAng.t.toFixed(2));
for (const T of [3.7, 10.7, 17.7, 24.7, 31.7]) {
  const i = r.findIndex((o) => o.t >= T);
  const f = (o) => (o.speed / (o.k !== r[i].k ? (o.d) : o.d)).toFixed(3);
  console.log('crossing', T, 'turn before/after', r[i - 2].ang.toFixed(2), r[i + 2].ang.toFixed(2));
}
await browser.close(); server.close();
