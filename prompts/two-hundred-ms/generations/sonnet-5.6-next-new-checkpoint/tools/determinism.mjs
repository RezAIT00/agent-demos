// The same time must give the same picture, whatever was drawn before it.
//   node tools/determinism.mjs      (run through the GPU queue)
// Renders one time from every shot in film order, again shuffled, and again in a fresh page.
import { serve, launch } from './lib.mjs';

const TIMES = [0, 2.2, 4.4, 5.9, 7.6, 10.0, 15.0, 18.6, 19.1, 19.9, 21.5, 24.0, 29.0, 33.8, 35.5, 38.7, 40.5, 42.7, 44.8, 47.5, 51.0, 52.5, 54.0, 56.0, 57.2, 58.6, 59.99];
const shuffled = TIMES.map((t, i) => [Math.sin(i * 91.7 + 3.1) % 1, t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const { server, port } = await serve();
const { ctx, page } = await launch({ profile: 'edge-profile', width: 640, height: 360 });
const run = async (order) => {
  await page.goto(`http://127.0.0.1:${port}/two-hundred-ms.html?render=1&w=640&h=360&ss=1&n=3`, { timeout: 120000 });
  await page.waitForFunction(() => window.ready, null, { timeout: 180000 });
  await page.evaluate(() => window.ready);
  const out = {};
  for (const pass of order) {
    for (const t of pass) {
      const h = await page.evaluate((t) => {
        window.renderAt(t);
        const gl = window.__engine.gl, px = new Uint8Array(640 * 360 * 4);
        window.__engine.renderer.setRenderTarget(null);
        gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let h = 2166136261;
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619);
        return h >>> 0;
      }, t);
      (out[t] ||= []).push(h);
    }
  }
  return out;
};
try {
  const a = await run([TIMES, shuffled]);
  const b = await run([shuffled]);
  const bad = TIMES.filter((t) => new Set([...a[t], ...b[t]]).size !== 1);
  console.log(`determinism: ${TIMES.length} times x 3 renders (in order, shuffled, fresh page): ${bad.length ? `DIFFER at ${bad.join(', ')}` : 'all identical'}`);
  if (bad.length) process.exitCode = 1;
} finally {
  await ctx.close();
  server.close();
}
