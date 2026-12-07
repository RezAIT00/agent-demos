// Check render mode: the same time gives the same pixels, whatever was drawn before it.
// node verify.mjs [--samples 24] [--dsf 1.5] t1 t2 ...   -> tmp/shots + printed hashes
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { open, ready, root } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const samples = +opt('--samples', '24'), dsf = +opt('--dsf', '1.5');
const times = args.map(Number);
const out = join(root, 'tmp', 'verify');
mkdirSync(out, { recursive: true });

const b = await open({ dsf, query: '?render=1&samples=' + samples });
try {
  await ready(b.page);
  const gpu = await b.page.evaluate(() => {
    const c = document.createElement('canvas').getContext('webgl2');
    const e = c.getExtension('WEBGL_debug_renderer_info');
    return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER);
  });
  console.log('GPU:', gpu);
  const hash = buf => createHash('sha1').update(buf).digest('hex').slice(0, 12);
  const first = new Map();
  const go = async (t, pass) => {
    const s = Date.now();
    await b.page.evaluate(t => window.renderAt(t), t);
    const png = await b.shot('png');
    const h = hash(png);
    const name = `t${t.toFixed(3).padStart(6, '0')}`;
    if (pass === 0) { first.set(t, h); writeFileSync(join(out, name + '.png'), png); }
    else if (first.get(t) !== h) writeFileSync(join(out, name + '_again.png'), png);
    console.log(`t ${t} pass ${pass} ${h} ${Date.now() - s}ms${pass ? (first.get(t) === h ? '  identical' : '  DIFFERENT') : ''}`);
  };
  for (const t of times) await go(t, 0);
  for (const t of [...times].reverse()) await go(t, 1);
  console.log('errors:', b.errors.length ? b.errors : 'none');
} finally { await b.close(); }
