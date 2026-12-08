// Find moments where anything, however thin (a pole, a wire, a branch), comes close to the lens.
// Renders every 6th frame small and reads the distance buffer. clipcheck.mjs only knows ground and buildings.
//   node tools/nearcheck.mjs [metres] [first second] [last second]
import { open } from './browser.mjs';

const LIMIT = +(process.argv[2] || 4), FROM = +(process.argv[3] || 0), TO = +(process.argv[4] || 100);
const { page, close } = await open({ query: '?render=1&w=480&h=270&ss=1', width: 480, height: 270, profile: 'profile-clip', quiet: true });
await page.evaluate(() => window.ready.then(() => 1));
const rows = [];
for (let a = Math.round(FROM * 60); a < Math.round(TO * 60); a += 600) {
  rows.push(...await page.evaluate(([a, b, limit]) => {
    const app = window.__app, P = app.pipeline, gl = P.r.getContext();
    const out = [];
    let buf = null;
    for (let f = a; f < b; f += 6) {
      window.renderAt(f / 60);
      const [w, h] = P.size;
      buf = buf || new Float32Array(w * h * 4);
      P.r.setRenderTarget(P.gbuf);
      gl.readBuffer(gl.COLOR_ATTACHMENT3);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, buf);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      P.r.setRenderTarget(null);
      let n = 0, min = 1e9;
      // rows run bottom to top: skip the lowest 30 %, which is usually just the floor underfoot
      for (let y = Math.floor(h * 0.3); y < h; y++) for (let x = 0; x < w; x++) {
        const d = buf[(y * w + x) * 4];
        if (d > 0 && d < limit) { n++; min = Math.min(min, d); }
      }
      out.push([f / 60, n / (w * h * 0.7), min]);
    }
    return out;
  }, [a, Math.min(a + 600, Math.round(TO * 60)), LIMIT]));
}
await close();
const spans = [];
for (const [t, frac, min] of rows) {
  if (frac < 0.004) continue;
  const last = spans[spans.length - 1];
  if (last && t - last.to < 0.25) { last.to = t; if (frac > last.frac) { last.frac = frac; last.at = t; } last.min = Math.min(last.min, min); } else spans.push({ from: t, to: t, frac, at: t, min });
}
console.log(`samples ${rows.length}; moments with more than 0.4 % of the upper frame closer than ${LIMIT} m:`);
for (const s of spans) console.log(`  t ${s.from.toFixed(2)}-${s.to.toFixed(2)} s: up to ${(s.frac * 100).toFixed(1)} % (at ${s.at.toFixed(2)}), nearest ${s.min.toFixed(2)} m`);
