// Locate a source of cross-session variation: hash canvas textures, geometry
// buffers and frames in two fresh sessions, plus in-session repeatability.
import { serve, open } from './harness.mjs';
const { server, port } = await serve(async () => {});
async function session(order) {
  const { browser, page } = await open(port, { w: 1920, h: 1080, ss: 2, quiet: true });
  const r = await page.evaluate((order) => {
    const hash = (arr) => { let h = 2166136261 >>> 0; const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };
    const c = document.getElementById('c'), gl = c.getContext('webgl2');
    const frame = (t) => { window.renderAt(t); const a = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, a); return hash(a); };
    const frames = order.map((t) => [t, frame(t)]);
    const out = { frames, tex: {}, geo: {} };
    window.__worlds[5].scene.traverse((o) => {
      const m = o.material;
      if (m && m.bumpMap && m.emissiveMap) for (const k of ['map', 'bumpMap', 'emissiveMap']) { const img = m[k].image; const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); out.tex[k] = hash(cx.getImageData(0, 0, cv.width, cv.height).data); }
    });
    window.__worlds.forEach((w) => {
      let h = '';
      w.scene.traverse((o) => { if (o.isMesh) { for (const k in o.geometry.attributes) { const a = o.geometry.attributes[k]; if (a.array) h = hash(new Uint32Array([parseInt(h || '0', 16) >>> 0, parseInt(hash(a.array), 16) >>> 0])); } } });
      out.geo[w.name] = h;
    });
    return out;
  }, order);
  await browser.close();
  return r;
}
const A = await session([40, 40, 35.1, 40, 12, 40]);
const B = await session([40, 40]);
console.log('session A frames', JSON.stringify(A.frames));
console.log('session B frames', JSON.stringify(B.frames));
console.log('canvas textures  A', JSON.stringify(A.tex));
console.log('canvas textures  B', JSON.stringify(B.tex));
console.log('geometry hashes equal per world:', Object.keys(A.geo).map((k) => `${k}:${A.geo[k] === B.geo[k]}`).join('  '));
server.close();
