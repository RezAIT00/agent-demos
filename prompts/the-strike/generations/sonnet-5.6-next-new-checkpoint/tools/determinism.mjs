// renderAt(t) must be stateless: the same t gives the same pixels, whatever was
// drawn before it and whichever browser session draws it.
// usage: node tools/determinism.mjs [width] [scale] [samples]
import { serve, browser, watch, ROOT } from './lib.mjs';
import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const width = Number(process.argv[2] || 1920);
const scale = Number(process.argv[3] || 1.5);
const samples = Number(process.argv[4] || 4);
const TIMES = [0, 10, 19.8, 41.35, 46, 55];

const { server, url } = await serve(async () => {});
const runs = [];
for (const order of [[...TIMES, TIMES[2]], [...TIMES].reverse()]) {
  const ctx = await browser({ width, height: Math.round((width * 9) / 16) });
  const page = await ctx.newPage();
  watch(page, (m) => { if (/pageerror|Shader Error/.test(m)) console.log(m.slice(0, 300)); });
  await page.goto(`${url}/the-strike.html?render=1`);
  await page.evaluate(() => window.ready);
  const seen = [];
  for (const t of order) {
    const px = await page.evaluate(async ([t, o]) => {
      await window.renderAt(t, o);
      return document.getElementById('c').toDataURL('image/png');
    }, [t, { width, height: Math.round((width * 9) / 16), scale, samples }]);
    seen.push({ t, hash: createHash('sha256').update(px).digest('hex'), png: px });
  }
  runs.push(seen);
  await ctx.close();
}
server.close();

const lines = [];
let same = true;
for (const t of TIMES) {
  const all = runs.flatMap((r, i) => r.filter((x) => x.t === t).map((x) => ({ ...x, run: i })));
  const ok = all.every((x) => x.hash === all[0].hash);
  same = same && ok;
  lines.push(`t=${t}: ${all.length} renders in 2 browser sessions, ${ok ? 'identical' : 'DIFFERENT'} (sha256 ${all.map((x) => x.hash.slice(0, 12)).join(' ')})`);
  if (!ok) {
    mkdirSync(join(ROOT, '.tmp/det'), { recursive: true });
    all.forEach((x, i) => writeFileSync(join(ROOT, `.tmp/det/t${t}_${i}.png`), Buffer.from(x.png.split(',')[1], 'base64')));
  }
}
lines.push(same ? 'PASS: renderAt is deterministic' : 'FAIL');
console.log(lines.join('\n'));
writeFileSync(join(ROOT, 'strike/determinism.txt'), `${width}x${Math.round((width * 9) / 16)}, render scale ${scale}, ${samples} sub-frames\n${lines.join('\n')}\n`);
