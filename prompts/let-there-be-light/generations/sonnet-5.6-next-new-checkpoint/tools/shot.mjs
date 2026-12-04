// Render stills:  node tools/shot.mjs <outDir> <subframes> <t> [t ...]      (times in seconds; a:b:step ranges allowed)
import { launch, ROOT } from './cdp.mjs';
import { writePNG } from './png.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const [outArg, subArg, ...timeArgs] = process.argv.slice(2);
const out = path.resolve(ROOT, outArg);
mkdirSync(out, { recursive: true });
const times = [];
for (const a of timeArgs) {
  if (a.includes(':')) { const [s, e, st] = a.split(':').map(Number); for (let t = s; t <= e + 1e-9; t += st) times.push(+t.toFixed(5)); }
  else times.push(Number(a));
}
const b = await launch();
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  const t0 = Date.now();
  await b.evaluate('window.ready.then(()=>true)', 180000);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const t of times) {
    const s = Date.now();
    const b64 = await b.evaluate(`window.captureRGBA(${t}, ${Number(subArg)})`, 180000);
    const rgba = Buffer.from(b64, 'base64');
    const name = `t${t.toFixed(3).padStart(7, '0')}.png`;
    writePNG(path.join(out, name), 1920, 1080, rgba);
    console.log(`${name}  ${((Date.now() - s) / 1000).toFixed(2)} s`);
  }
} catch (e) {
  console.error(String(e.message || e).slice(0, 4000));
  process.exitCode = 1;
} finally {
  await b.close();
}
