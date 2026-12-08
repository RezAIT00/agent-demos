// Walk every frame of the flight and report where the lens comes close to ground, buildings or rock.
//   node tools/clipcheck.mjs
import { open } from './browser.mjs';

const { page, close } = await open({ query: '?render=1&w=320&h=180&ss=1', width: 320, height: 180, profile: 'profile-clip', quiet: true });
await page.evaluate(() => window.ready.then(() => 1));
const { out: rows, reasons } = await page.evaluate(() => {
  const app = window.__app, ex = app.makeExplorer(app, app.canvas);
  const dirs = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) { const n = Math.hypot(x, y, z); dirs.push([x / n, y / n, z / n]); }
  const out = [], reasons = [];
  for (let f = 0; f < 6000; f++) {
    const t = f / 60, p = app.filmPose(t).pos;
    let clear = 8;
    for (const R of [0, 0.5, 1, 2, 3, 5]) {
      const hit = (R === 0 ? [[0, 0, 0]] : dirs).some((d) => ex.solid([p[0] + d[0] * R, p[1] + d[1] * R, p[2] + d[2] * R], t, 0));
      if (hit) { clear = R; break; }
    }
    // what is closest: the nearest solid sample, in the wedge's own terms
    let why = null;
    if (clear <= 2) {
      const pts = clear === 0 ? [[0, 0, 0]] : dirs.map((d) => [d[0] * clear, d[1] * clear, d[2] * clear]);
      for (const o of pts) {
        const q = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
        if (!ex.solid(q, t, 0)) continue;
        const at = ex.locate(q, t);
        const phi = at.phi * 180 / Math.PI;
        why = { k: at.k, r: Math.round(at.r), phi: +phi.toFixed(2), y: +q[1].toFixed(1), top: +ex.topAt(at).toFixed(1), face: +(at.r * Math.sin((7.5 - Math.abs(phi)) * Math.PI / 180) - 10).toFixed(1), dir: o.map((v) => +v.toFixed(1)).join() };
        break;
      }
    }
    out.push(clear);
    reasons.push(why);
  }
  return { out, reasons };
});
await close();
const spans = [];
for (let f = 0; f < 6000; f++) {
  if (rows[f] > 2) continue;
  const last = spans[spans.length - 1];
  if (last && f - last.to <= 3) { last.to = f; if (rows[f] < last.min) { last.min = rows[f]; last.at = f; } } else spans.push({ from: f, to: f, min: rows[f], at: f });
}
console.log('frames with something within 2 m:', rows.filter((r) => r <= 2).length, 'inside something:', rows.filter((r) => r === 0).length);
for (const s of spans) console.log(`  t ${(s.from / 60).toFixed(2)}-${(s.to / 60).toFixed(2)} s: clearance ${s.min} m (worst at ${(s.at / 60).toFixed(2)}) ${JSON.stringify(reasons[s.at])}`);
