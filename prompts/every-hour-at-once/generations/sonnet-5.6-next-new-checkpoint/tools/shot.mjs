// Render still frames. Usage: node tools/shot.mjs 0,12.5,38 [scale] [width] [outdir]
// A time may be given as a custom view: t@k:phiDeg:r:y>k:phiDeg:r:y:fov (wedge coordinates).
import fs from 'node:fs';
import path from 'node:path';
import { open, ROOT } from './browser.mjs';

const times = (process.argv[2] || '0').split(',');
const ss = process.argv[3] || '1';
const width = +(process.argv[4] || 1920);
const outdir = path.join(ROOT, process.argv[5] || '.tmp/shots');
const height = Math.round((width * 9) / 16);
fs.mkdirSync(outdir, { recursive: true });

const t0 = Date.now();
const { page, errors, close } = await open({ query: `?render=1&w=${width}&h=${height}&ss=${ss}`, width, height });
try {
  await page.evaluate(() => window.ready.then(() => 1));
  const info = await page.evaluate(() => {
    const a = window.__app;
    const gl = a.pipeline.r.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), marks: a.marks, stats: a.world.stats, heap: performance.memory?.usedJSHeapSize / 1e6 };
  });
  console.log(JSON.stringify(info));
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  const shots = [];
  for (const spec of times) {
    const s = Date.now();
    let name = spec;
    const res = await page.evaluate(async (spec) => {
      const a = window.__app;
      const [ts, view] = spec.split(/[@~]/);
      const t = +ts;
      const zoom = spec.includes('~');
      if (view) {
        const [c, rest] = zoom ? [null, view] : view.split('>');
        const toWorld = (str) => {
          const [k, phi, r, y] = str.split(':').map(Number);
          const th = (k * 15 * Math.PI) / 180, d = 38 + 115 * (0.5 + 0.5 * Math.cos((2 * Math.PI * t) / 50)); // = breathe(t) in src/hours.js
          const p = (phi * Math.PI) / 180;
          const x = r * Math.sin(p), z = -r * Math.cos(p);
          return [x * Math.cos(th) - z * Math.sin(th) + d * Math.sin(th), y, x * Math.sin(th) + z * Math.cos(th) - d * Math.cos(th)];
        };
        const fov = +(rest.split(':')[4] || 50);
        window.renderView(t, zoom ? a.filmPose(t).pos : toWorld(c), toWorld(rest), fov);
      } else window.renderAt(t);
      const gl = a.pipeline.r.getContext();
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { calls: a.pipeline.r.info.render.calls, tris: a.pipeline.r.info.render.triangles, glError: gl.getError() };
    }, spec);
    const url = await page.evaluate(() => document.getElementById('view').toDataURL('image/png'));
    const file = path.join(outdir, name.replace(/[:>@~]/g, '_') + '.png');
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    shots.push(url);
    console.log(spec, '->', file, JSON.stringify(res), ((Date.now() - s) / 1000).toFixed(2), 's');
  }
  // contact sheet (SHEET=name): a grid of everything rendered this turn, for quick review
  if (process.env.SHEET) {
    const cols = +(process.env.COLS || 3), cw = +(process.env.CW || 640), ch = Math.round((cw * 9) / 16);
    const sheet = await page.evaluate(async ({ shots, cols, cw, ch }) => {
      const c = document.createElement('canvas');
      c.width = cols * cw; c.height = Math.ceil(shots.length / cols) * ch;
      const g = c.getContext('2d');
      for (let i = 0; i < shots.length; i++) {
        const img = new Image(); img.src = shots[i]; await img.decode();
        g.drawImage(img, (i % cols) * cw, Math.floor(i / cols) * ch, cw - 2, ch - 2);
      }
      return c.toDataURL('image/jpeg', 0.92);
    }, { shots, cols, cw, ch });
    const file = path.join(outdir, 'sheet_' + process.env.SHEET + '.jpg');
    fs.writeFileSync(file, Buffer.from(sheet.split(',')[1], 'base64'));
    console.log('sheet ->', file);
  }
  if (errors.length) console.log('errors:', errors.length, errors.slice(0, 6).join('\n---\n').slice(0, 6000));
} finally {
  await close();
}
