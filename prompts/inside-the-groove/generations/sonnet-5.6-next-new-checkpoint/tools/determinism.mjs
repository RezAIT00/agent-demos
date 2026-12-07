// Same t -> same picture, and renderAudio() twice -> same samples.
// Renders a set of frames, then the same set in reverse order after a fresh page
// load, and compares the raw pixels.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './server.mjs';
import { openPage } from './browser.mjs';
import { ROOT } from './lib.mjs';

const frames = [0, 150, 567, 1176, 1356, 1992, 2130, 2682, 3000, 3599];
const { server, base } = await startServer(async () => {});
const pass = async (list) => {
  const { context, page } = await openPage(base, '?render=1&w=1920&ss=1.5', false);
  try {
    for (let i = 0; i < 200; i++) { if (await page.evaluate(() => window.ready !== undefined)) break; await page.waitForTimeout(300); }
    await page.evaluate(() => window.ready.then(() => 1));
    const out = {};
    for (const f of list) {
      out[f] = await page.evaluate(async (f) => {
        await window.renderAt(f / 60);
        const r = window.app.renderer, gl = r.getContext(), b = new Uint8Array(1920 * 1080 * 4);
        r.setRenderTarget(null);
        gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, b);
        const h = await crypto.subtle.digest('SHA-256', b);
        return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
      }, f);
    }
    out.audio = await page.evaluate(async () => {
      const h = await crypto.subtle.digest('SHA-256', await window.renderAudio());
      return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
    });
    return out;
  } finally {
    await context.close();
  }
};
try {
  const a = await pass(frames);
  const b = await pass([...frames].reverse());
  const diff = Object.keys(a).filter((k) => a[k] !== b[k]);
  const report = { build: crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'inside-the-groove.html'))).digest('hex').slice(0, 12), forward: a, reverse: b, identical: diff.length === 0, differing: diff };
  fs.writeFileSync(path.join(ROOT, 'record', 'determinism.json'), JSON.stringify(report, null, 2));
  console.log(report.identical ? 'identical: all frames and the audio' : 'DIFFERENT: ' + diff.join(', '));
} finally {
  server.close();
}
