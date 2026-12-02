// stress test: the raw multisampled scene buffer and the final 8-bit frame, many repeats at many instants
import { launch } from './browser.mjs';
const app = await launch({ query: 'capture=1&w=1920&h=1080&ss=1.5' });
const res = await app.page.evaluate(() => {
  const o = window.orchestra, post = o.post, r = o.renderer;
  const raw = () => { const t = post.sceneRT; const b = new Uint16Array(t.width * t.height * 4); r.readRenderTargetPixels(t, 0, 0, t.width, t.height, b); return b; };
  const count = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i+1] !== b[i+1] || a[i+2] !== b[i+2]) n++; return n; };
  const rows = [];
  let scene = 0, final = 0;
  for (const t of [1.25, 2.52, 18.1333, 21.3, 25.1667, 29.38, 33.0, 35.2, 37.5167, 37.5667, 37.75, 38.2, 42.5167]) {
    window.renderAt(t); const a = raw(), fa = o.readPixels();
    let s = 0, f = 0;
    for (let i = 0; i < 8; i++) { if (i === 4) window.renderAt((t * 1.7) % 45); window.renderAt(t); s += count(a, raw()); f += count(fa, o.readPixels()); }
    rows.push(`${t}: scene ${s} final ${f}`); scene += s; final += f;
  }
  return { rows, scene, final };
});
console.log(res.rows.join(' | ')); console.log('TOTAL differing: raw scene pixels', res.scene, ' final frame pixels', res.final);
console.log('page errors:', app.errors.filter((e) => !/404/.test(e)).length);
await app.close();
