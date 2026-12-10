// hook scan at low resolution: node tools/scan.mjs variants.json [--step 0.1] [--from 0] [--to 40] [--w 540]
// variants.json: [{ "name": "a", "post": { "vib": 0.3, "tintLo": [..] } }, ...]   (post = App.debugPost)
import fs from 'node:fs';
import { startServer, openPage } from './harness.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const variants = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const step = +arg('step', 0.1), t0 = +arg('from', 0), t1 = +arg('to', 39.95), w = +arg('w', 540);
const { server, port } = await startServer();
const { page, close } = await openPage(port, `?render=1&w=${w}&ss=1.5&samples=2`, { width: w, height: Math.round(w * 1.25) });
try {
  await page.evaluate(() => window.ready);
  for (const v of variants) {
    const rows = await page.evaluate(async ({ v, step, t0, t1 }) => {
      window.__dbg.App.debugPost = v.post || null;
      const gl = document.getElementById('c').getContext('webgl2');
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4), out = [];
      for (let t = t0; t <= t1 + 1e-6; t += step) {
        await window.renderAt(t); gl.finish(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
        const bins = new Float64Array(12); let sv = 0; const n = W * H;
        for (let i = 0; i < b.length; i += 4) {
          const r = b[i] / 255, g = b[i + 1] / 255, bl = b[i + 2] / 255, mx = Math.max(r, g, bl), d = mx - Math.min(r, g, bl);
          sv += mx;
          if (mx >= 0.25 && d / mx >= 0.35) { const h = mx === r ? ((g - bl) / d + 6) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4; bins[Math.min(11, Math.floor(h * 2))]++; }
        }
        out.push({ t: +t.toFixed(3), bins: Array.from(bins, (x) => x / n), v: sv / n });
      }
      window.__dbg.App.debugPost = null;
      return out;
    }, { v, step, t0, t1 });
    const stats = rows.map((r) => ({ t: r.t, n: r.bins.filter((x) => x >= 0.03).length, v: r.v, near: r.bins.filter((x) => x >= 0.03).length + r.bins.filter((x) => x >= 0.022 && x < 0.03).length }));
    const need = (r) => (r.t < 5 ? 4 : 3), minV = (r) => (r.t < 5 ? 0.30 : 0.12);
    const fail = stats.filter((r) => r.n < need(r) || r.v < minV(r));
    const marginal = stats.filter((r) => r.n === need(r) && r.n >= need(r));
    console.log(`variant ${v.name}: ${stats.length} samples, FAIL ${fail.length}, exactly-at-threshold ${marginal.length}; min bins first5s ${Math.min(...stats.filter((r) => r.t < 5).map((r) => r.n))}, after ${Math.min(...stats.filter((r) => r.t >= 5).map((r) => r.n))}; min V first5s ${Math.min(...stats.filter((r) => r.t < 5).map((r) => r.v)).toFixed(3)}, after ${Math.min(...stats.filter((r) => r.t >= 5).map((r) => r.v)).toFixed(3)}; mean V ${(stats.reduce((a, r) => a + r.v, 0) / stats.length).toFixed(3)}`);
    const thin = rows.filter((r) => { const k = [...r.bins].sort((x, y) => y - x)[(r.t < 5 ? 4 : 3) - 1]; return k < 0.036; }).map((r) => r.t + ':' + ([...r.bins].sort((x, y) => y - x)[(r.t < 5 ? 4 : 3) - 1] * 100).toFixed(1));
    console.log('  thin margin (<3.6%):', thin.length, thin.join(' '));
    console.log('  failing t:', fail.map((r) => `${r.t}:${r.n}`).join(' '));
    // compact per-second summary of the bin counts
    const per = []; for (let s = 0; s < 40; s++) { const f = stats.filter((r) => r.t >= s && r.t < s + 1); if (f.length) per.push(Math.min(...f.map((r) => r.n))); }
    console.log('  min bins per second:', per.join(' '));
    fs.writeFileSync(`tmp/scan_${v.name}.json`, JSON.stringify(rows));
  }
} finally { await close(); server.close(); }
