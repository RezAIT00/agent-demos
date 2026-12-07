// Prove the swaps are invisible: draw the same instant as the real page (DOM) and as the WebGL copy,
// at capture settings, and compare. Also the two ends of the loop. -> tmp/handoff/*.png
// node handoff.mjs   then   python handoff.py
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open, ready, root } from './lib.mjs';

const out = join(root, 'tmp', 'handoff');
mkdirSync(out, { recursive: true });
const b = await open({ dsf: 1.5, query: '?render=1&samples=24' });
try {
  await ready(b.page);
  const T0 = await b.page.evaluate(() => window.__film.story.T[0]);
  const back = await b.page.evaluate(() => window.__film.RETURN);
  const pairs = {
    leave_dom: T0 - 1e-6, leave_gl: T0,
    return_gl: back - 1e-6, return_dom: back,
    loop_first: 0, loop_last: 3599 / 60,
  };
  for (const [name, t] of Object.entries(pairs)) {
    await b.page.evaluate(t => window.renderAt(t), t);
    writeFileSync(join(out, name + '.png'), await b.shot('png'));
    console.log(name, t.toFixed(6));
  }
  console.log('errors:', b.errors.length ? b.errors : 'none');
} finally { await b.close(); }
