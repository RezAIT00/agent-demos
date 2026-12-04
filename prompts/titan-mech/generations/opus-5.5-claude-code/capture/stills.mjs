// render selected film times to PNG (for look-dev and the stills/ folder)
// usage: node capture/stills.mjs <outDir> t1 t2 ...   [SUB=n env for sub-frames]
import fs from 'fs'; import path from 'path'; import { openFilm, ROOT } from './browser.mjs';
const outDir = path.resolve(ROOT, process.argv[2] || 'tmp/stills'); fs.mkdirSync(outDir, { recursive: true });
const times = process.argv.slice(3).map(Number);
const { page, close } = await openFilm({ tag: 'stills', sub: process.env.SUB || 4 });
try {
  for (const t of times) {
    const t0 = Date.now();
    if (process.env.DBG) await page.evaluate(`window.setDebug(${process.env.DBG})`);
    await page.evaluate(`window.renderFrame(${t}, ${process.env.OPTS || '{}'})`);
    const png = await page.evaluate(`document.getElementById('cv').toDataURL('image/png')`);
    const f = path.join(outDir, `${process.env.TAG || ''}t${t.toFixed(3).padStart(6, '0')}.png`); fs.writeFileSync(f, Buffer.from(png.split(',')[1], 'base64'));
    console.log('frame', t, ((Date.now() - t0) / 1000).toFixed(1) + 's', f);
  }
} finally { await close(); }
