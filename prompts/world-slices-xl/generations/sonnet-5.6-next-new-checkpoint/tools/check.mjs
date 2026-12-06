// node tools/check.mjs [step] — walks the flight path and reports anything the camera
// flies into or grazes (terrain, buildings, cut faces, instanced vegetation), plus speeds.
import { startServer, launch, openPage } from './lib.mjs';

const step = +(process.argv[2] || 0.05);
const { server, url } = await startServer();
const { context, close } = await launch();
try {
  const { page } = await openPage(context, `${url}/world-slices-xl.html?render=1&debug=1`);
  const out = await page.evaluate((dt) => {
    const world = window.world, director = window.director, camera = world.camera;
    // spatial hash of every static instance in disc space
    const hash = new Map(), CELL = 24;
    for (const set of world.sets.values()) {
      const L = set.levels[0];
      if (!L.run) continue;
      const g = L.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox;
      const rad = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z), top = bb.max.y;
      const d = L.run.sorted;
      for (let o = 0; o < d.length; o += 12) {
        const it = { X: d[o], Y: d[o + 1], Z: d[o + 2], r: rad * Math.max(d[o + 4], d[o + 6]), h: top * d[o + 5], name: set.name, w: ((Math.round(Math.atan2(d[o], -d[o + 2]) / (Math.PI / 4)) % 8) + 8) % 8 };
        if (it.h < 0.9) continue;
        const k = Math.floor(it.X / CELL) + ',' + Math.floor(it.Z / CELL);
        if (!hash.has(k)) hash.set(k, []);
        hash.get(k).push(it);
      }
    }
    const rows = [];
    let prev = null, prevV = null, prevQ = null;
    const speeds = [], turns = [];
    let bank = 0;
    for (let i = 0; i <= Math.round(100 / dt); i++) {
      const t = i * dt;
      director.poseFlight(t);
      const p = camera.position;
      // how fast the picture itself turns, and how far the horizon leans
      const q = camera.quaternion.clone();
      if (prevQ) turns.push([t, (prevQ.angleTo(q) * 180) / Math.PI / dt]);
      prevQ = q;
      const rightY = 2 * (q.x * q.y + q.w * q.z);
      bank = Math.max(bank, (Math.abs(Math.asin(Math.max(-1, Math.min(1, rightY)))) * 180) / Math.PI);
      const L = world.locate(p);
      const edge = world.edgeDistance(L.x, L.z);
      const issues = [];
      if (edge > 0) {
        const surf = world.surfaceHeight(L.w, L.x, L.z, 1.2);
        const clr = p.y - surf;
        if (clr < 3.5) issues.push(`ground ${clr.toFixed(1)}`);
        for (const r of [4, 10]) {
          let hit = false;
          for (let a = 0; a < 8; a++) {
            const x = L.x + Math.cos(a * Math.PI / 4) * r, z = L.z + Math.sin(a * Math.PI / 4) * r;
            if (world.edgeDistance(x, z) <= 0) continue;
            if (world.surfaceHeight(L.w, x, z, 0) > p.y - 1) hit = true;
          }
          if (hit) { issues.push(`wall within ${r}`); break; }
        }
      } else if (edge > -7 && p.y < world.terrain.height(L.w, L.x - 0.1, L.z) + 2 && p.y > -600) {
        const h = world.terrain.height(L.w, L.x, L.z);
        if (p.y < h + 1) issues.push(`face ${(-edge).toFixed(1)}`);
      }
      // each wedge has its own outward offset, so test its instances in its own frame
      let near = 1e9, what = '';
      const off = Math.hypot(p.x - L.X, p.z - L.Z);
      for (const dw of [-1, 0, 1]) {
        const w = (L.w + dw + 8) % 8;
        const X = p.x - Math.sin(w * Math.PI / 4) * off, Z = p.z + Math.cos(w * Math.PI / 4) * off;
        const ci = Math.floor(X / CELL), cj = Math.floor(Z / CELL);
        for (let a = -1; a <= 1; a++) {
          for (let b = -1; b <= 1; b++) {
            for (const it of hash.get((ci + a) + ',' + (cj + b)) || []) {
              if (it.w !== w) continue;
              const dh = Math.max(0, Math.hypot(X - it.X, Z - it.Z) - it.r * 0.8);
              const dv = Math.max(0, p.y - (it.Y + it.h), it.Y - p.y);
              const d = Math.hypot(dh, dv);
              if (d < near) { near = d; what = it.name; }
            }
          }
        }
      }
      if (near < 2.5) issues.push(`${what} ${near.toFixed(1)}`);
      if (prev) {
        const v = [(p.x - prev[0]) / dt, (p.y - prev[1]) / dt, (p.z - prev[2]) / dt];
        speeds.push([t, Math.hypot(...v), prevV ? Math.hypot(v[0] - prevV[0], v[1] - prevV[1], v[2] - prevV[2]) / dt : 0]);
        prevV = v;
      }
      prev = [p.x, p.y, p.z];
      if (issues.length) rows.push({ t: +t.toFixed(2), w: L.w, x: Math.round(L.x), z: Math.round(L.z), y: +p.y.toFixed(1), issues: issues.join('; ') });
    }
    // group consecutive rows
    const groups = [];
    for (const r of rows) {
      const g = groups[groups.length - 1];
      if (g && r.t - g.to <= dt * 1.5) { g.to = r.t; g.n++; if (g.n % 6 === 0) g.samples.push(r); }
      else groups.push({ from: r.t, to: r.t, n: 1, samples: [r] });
    }
    const sec = [];
    for (let s = 0; s < 100; s += 2) {
      const part = speeds.filter((q) => q[0] >= s && q[0] < s + 2);
      sec.push(`${s}:${Math.round(part.reduce((m, q) => Math.max(m, q[1]), 0))}/${Math.round(part.reduce((m, q) => Math.max(m, q[2]), 0))}`);
    }
    const rot = [];
    for (let s = 0; s < 100; s += 2) rot.push(`${s}:${Math.round(turns.filter((q) => q[0] >= s && q[0] < s + 2).reduce((m, q) => Math.max(m, q[1]), 0))}`);
    return { groups, sec, rot, bank };
  }, step);
  for (const g of out.groups) {
    console.log(`t ${g.from.toFixed(2)}..${g.to.toFixed(2)}`);
    for (const s of g.samples.slice(0, 5)) console.log(`    t=${s.t} w${s.w} x=${s.x} z=${s.z} y=${s.y} : ${s.issues}`);
  }
  console.log('max speed/accel per 2 s:', out.sec.join(' '));
  console.log('max turn rate (deg/s) per 2 s:', out.rot.join(' '));
  console.log('max bank (deg):', out.bank.toFixed(1));
} finally {
  await close();
  server.close();
}
