// The soundtrack exactly as the page renders it: window.renderAudio() -> WAV file.
//   node tools/page_audio.mjs [out.wav]      (opens the page, so it goes through the GPU queue)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser } from './common.mjs';

const out = path.resolve(process.argv[2] || path.join(ROOT, '.cache', 'page_audio.wav'));
let got = null;
const { server, base } = await startServer(async (url, body) => { got = body; });
const { context, page } = await openBrowser({ width: 640, height: 360, profile: 'shot' });
try {
  await page.goto(`${base}/inside-one-token.html?render=1`, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => window.ready);
  const t0 = Date.now();
  await page.evaluate(async (post) => {
    await fetch(post, { method: 'POST', body: new Uint8Array(await window.renderAudio()) });
  }, base + '/audio');
  fs.writeFileSync(out, got);
  console.log(`wrote ${out}: ${got.length} bytes in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} catch (e) { console.log('FAILED', e.message.slice(0, 1500)); process.exitCode = 1; }
finally { await context.close(); server.close(); }
