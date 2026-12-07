// Render stills at given times: node shoot.mjs 0 3.2 20 ... [--out dir] [--dsf 1.5] [--q "&x=1"]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open, ready, root } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const out = opt('--out', join(root, 'tmp', 'shots'));
const dsf = +opt('--dsf', '1');
const q = opt('--q', '');
const times = args.map(Number);
mkdirSync(out, { recursive: true });

const t0 = Date.now();
const b = await open({ dsf, query: '?render=1' + q });
try {
  await ready(b.page);
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  const info = await b.page.evaluate(() => window.__info ? window.__info() : null);
  if (info) console.log(JSON.stringify(info));
  for (const t of times) {
    const s = Date.now();
    await b.page.evaluate(t => window.renderAt(t), t);
    const png = await b.shot('png');
    const name = join(out, `t${t.toFixed(2).padStart(5, '0')}.png`);
    writeFileSync(name, png);
    console.log('t', t, '->', name, (Date.now() - s) + 'ms');
  }
} finally { await b.close(); }
