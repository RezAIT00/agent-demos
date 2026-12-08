// Test renders: node tools/shot.mjs --t 0,2.5,6 [--spp 16] [--scale 1.5] [--out work/shots] [--size 1080x1350] [--q extra]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openFilm } from './lib.mjs';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || '1']; }));
const times = (args.t || '0').split(',').map(Number);
const spp = Number(args.spp || 12);
const scale = Number(args.scale || 1.0);
const [W, H] = (args.size || '1080x1350').split('x').map(Number);
const out = path.join(ROOT, args.out || 'work/shots');
const variants = args.variants ? JSON.parse(fs.readFileSync(path.join(ROOT, args.variants), 'utf8')) : null;
fs.mkdirSync(out, { recursive: true });

const { server, url } = await serve();
const { ctx, page } = await launch({ width: W, height: H });
const t0 = Date.now();
try {
  await openFilm(page, url, `render=1&spp=${spp}&ss=${scale}&w=${W}&h=${H}${args.q ? '&' + args.q : ''}`);
  const info = await page.evaluate(() => window.gpuInfo);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s on ${info}`);
  if (args.pre) await page.evaluate(fs.readFileSync(path.join(ROOT, args.pre), 'utf8'));
  if (args.eval) console.log(await page.evaluate(fs.readFileSync(path.join(ROOT, args.eval), 'utf8')));
  if (variants) {
    for (const v of variants) {
      const data = await page.evaluate(async (v) => {
        const DEG = Math.PI / 180, T = window.filmInternals.THREE;
        window.__cam = () => {
          const a = v.az * DEG, e = v.el * DEG, target = new T.Vector3(...v.tgt);
          if (v.frame) { const [f, i] = v.frame.split(':'); target.applyMatrix4(window.filmInternals.world.fruits[f].restMatrix(Number(i))); }
          const pos = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).multiplyScalar(v.d).add(target);
          return { pos, target, dist: v.d, aperture: v.ap ?? 6, exposure: v.ex ?? 1.4 };
        };
        window.__knife = v.knife || null;
        await window.renderAt(v.t || 0);
        return document.querySelector('canvas#film').toDataURL('image/png');
      }, v);
      fs.writeFileSync(path.join(out, `v_${v.name}.png`), Buffer.from(data.split(',')[1], 'base64'));
      console.log('variant', v.name);
    }
  } else for (const t of times) {
    const s = Date.now();
    const data = await page.evaluate(async (t) => { await window.renderAt(t); return document.querySelector('canvas#film').toDataURL('image/png'); }, t);
    const file = path.join(out, `${args.prefix || 't'}${t.toFixed(2).padStart(5, '0')}.png`);
    fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    const stats = await page.evaluate(() => window.lastStats || '');
    console.log(`t=${t.toFixed(2)} -> ${file} (${((Date.now() - s) / 1000).toFixed(2)} s) ${stats}`);
  }
} finally {
  await ctx.close();
  server.close();
}
