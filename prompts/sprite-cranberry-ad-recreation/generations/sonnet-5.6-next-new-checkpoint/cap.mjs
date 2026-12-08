// quick still capture: node cap.mjs OUTDIR frame [frame...]  (frames numbered from 0 at 24 fps)
import fs from 'node:fs';
import path from 'node:path';
import { openPage } from './capture.mjs';
const [out, ...frames] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const { browser, page } = await openPage();
const t0 = Date.now();
for (const f of frames) {
  const data = await page.evaluate(([f, s]) => { window.renderAt(f / 24, { samples: s }); return document.getElementById('view').toDataURL('image/jpeg', 0.92); }, [Number(f), Number(process.env.SAMPLES || 2)]);
  fs.writeFileSync(path.join(out, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
}
console.log(`${frames.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await browser.close();
