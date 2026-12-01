// dump an intermediate render target slot after renderAt(t)
import { serve, open, ROOT } from './harness.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [t = '4.6', slot = '2', which = 'out'] = process.argv.slice(2);
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 960, h: 540, ss: 1, quiet: true });
const url = await page.evaluate(([t, slot, which]) => {
  window.renderAt(t);
  const p = window.__pipeline; const S = p.slots[slot];
  p.post(S[which], p.cams[slot], { bloom: 0, thresh: 9, vig: 0, glint: [0, 0, 0], K: 0, tau: 0, focus: 10, aper: 0, frame: 0, fade: 1 });
  return document.getElementById('c').toDataURL('image/png');
}, [+t, +slot, which]);
writeFileSync(join(ROOT, 'work/dbg.png'), Buffer.from(url.split(',')[1], 'base64'));
await browser.close(); server.close();
