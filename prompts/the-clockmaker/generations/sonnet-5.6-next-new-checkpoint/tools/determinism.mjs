// Same t, same pixels: re-render frames whose hash was recorded during the capture, in a different order
// (and one of them twice in a row), and compare. Also renders two unrelated times in between to prove
// the result does not depend on history or on the wall clock.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './lib.mjs';

const DIR = path.join(ROOT, 'work', 'capture');
const hashes = JSON.parse(fs.readFileSync(path.join(DIR, 'hashes.json'), 'utf8'));
const { server, base } = await serve({}, { html: path.join(DIR, 'frozen.html') });
const ctx = await launch('determinism');
const report = { checked: [], ok: true };
try {
  const page = await openPage(ctx, base + '?render=1&ss=1.5', { log: false });
  await page.evaluate(() => window.ready);
  const frames = Object.keys(hashes).map(Number);
  // reverse order, a stray render between each, the first one repeated at the end
  const order = [...frames].reverse().concat(frames[Math.floor(frames.length / 2)]).filter((_, i, a) => i < 8 || i === a.length - 1);
  for (const n of order) {
    await page.evaluate(async (t) => { await window.renderAt(t); }, ((n + 777) % 2400) / 60);   // unrelated frame first
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1000));                          // and a wall-clock gap
    const hex = await page.evaluate(async (t) => {
      await window.renderAt(t);
      const buf = window.readFrame();
      const d = await crypto.subtle.digest('SHA-1', buf);
      return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }, n / 60);
    const same = hex === hashes[n];
    report.checked.push({ frame: n, identical: same });
    if (!same) report.ok = false;
    console.log('frame', n, same ? 'identical' : 'DIFFERENT');
  }
} finally {
  await ctx.close();
  server.close();
}
fs.writeFileSync(path.join(ROOT, 'work', 'determinism.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report));
process.exit(report.ok ? 0 : 1);
