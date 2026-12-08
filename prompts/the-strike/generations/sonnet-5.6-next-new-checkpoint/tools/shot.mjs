// Render chosen film times to PNG for inspection.
// usage: node tools/shot.mjs <t[,t...]> [outDir] [width] [scale] [samples]
import { serve, browser, watch, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';

// a .json argument is a list of inspection views [{name,t,pos,look,vfov,...}]
const arg = process.argv[2] || '0';
const views = arg.endsWith('.json') ? JSON.parse(readFileSync(isAbsolute(arg) ? arg : join(ROOT, arg), 'utf8')) : null;
const times = views ? views.map((v) => v.t) : arg.split(',').map(Number);
const outArg = process.argv[3] || '.tmp/shots';
const out = isAbsolute(outArg) ? outArg : join(ROOT, outArg);
const width = Number(process.argv[4] || 1920);
const scale = Number(process.argv[5] || 1.5);
const samples = Number(process.argv[6] || 4);
mkdirSync(out, { recursive: true });

const { server, url } = await serve(async () => {});
const ctx = await browser({ width, height: Math.round((width * 9) / 16) });
const page = await ctx.newPage();
let failed = false;
watch(page, (m) => { console.log(m); if (/pageerror|THREE\.WebGLProgram: Shader Error/.test(m)) failed = true; });
try {
  await page.goto(`${url}/the-strike.html?render=1`);
  const info = await Promise.race([
    page.evaluate(() => window.ready),
    new Promise((_, rej) => setTimeout(() => rej(new Error('not ready after 180 s')), 180000)),
  ]);
  console.log('ready', JSON.stringify(info));
  for (let i = 0; i < times.length; i++) {
    if (failed) break;
    const t = times[i];
    const view = views ? views[i] : null;
    const t0 = Date.now();
    const res = await page.evaluate(async ([t, width, scale, samples, view]) => {
      const height = Math.round((width * 9) / 16);
      const r = view
        ? await window.renderView(view, t, { width, height, samples: 1, ...(view.opts || {}) })
        : await window.renderAt(t, { width, height, scale, samples });
      const url = document.getElementById('c').toDataURL('image/png');
      return { url, exposure: r.exposure };
    }, [t, width, scale, samples, view]);
    const name = view ? `${view.name}.png` : `t${t.toFixed(2).padStart(5, '0')}.png`;
    writeFileSync(join(out, name), Buffer.from(res.url.split(',')[1], 'base64'));
    console.log(name, `${Date.now() - t0} ms`, 'exposure', res.exposure.toFixed(3));
  }
} finally {
  await ctx.close();
  server.close();
}
