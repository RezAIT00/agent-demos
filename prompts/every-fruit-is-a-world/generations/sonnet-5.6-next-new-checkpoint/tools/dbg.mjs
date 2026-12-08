// Debug runner: node tools/dbg.mjs script.js [outdir] [WxH] [spp]  — script returns {name: dataURL | text}
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openFilm } from './lib.mjs';
const [file, out = 'work/dbg', size = '540x675', spp = '8'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
fs.mkdirSync(path.join(ROOT, out), { recursive: true });
const { server, url } = await serve();
const { ctx, page } = await launch({ width: W, height: H });
try {
  await openFilm(page, url, `render=1&spp=${spp}&ss=1&w=${W}&h=${H}`);
  const res = await page.evaluate(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  if (typeof res === 'string') console.log(res);
  else for (const [k, v] of Object.entries(res || {})) {
    if (typeof v === 'string' && v.startsWith('data:image')) fs.writeFileSync(path.join(ROOT, out, k + '.png'), Buffer.from(v.split(',')[1], 'base64'));
    else console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
  }
} finally { await ctx.close(); server.close(); }
