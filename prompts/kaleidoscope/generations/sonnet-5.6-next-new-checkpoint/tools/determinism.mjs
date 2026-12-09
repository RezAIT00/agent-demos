// Same t must give the same pixels, whatever was rendered before it, also after a reload.
import { launch, serve, ROOT } from './browser.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

let last = null;
const server = await serve(async (url, body) => { last = body; });
const { page, close } = await launch();
const times = [0, 6.5, 15.2, 20.0, 26.1, 28.7, 33.0, 39.5];
const load = async () => {
  await page.goto(`${server.url}/kaleidoscope.html?render=1`);
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
};
const grab = async (t) => {
  await page.evaluate(([t, u]) => window.capture(t, u), [t, `${server.url}/frame`]);
  return Buffer.from(last);
};
const compare = (a, b) => {
  let max = 0, differing = 0;
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { differing++; if (d > max) max = d; } }
  return { identical: differing === 0, differingBytes: differing, maxDifference: max };
};
const report = { times: {} };
try {
  await load();
  const first = {};
  for (const t of times) first[t] = await grab(t);
  const again = {};
  for (const t of [...times].reverse()) again[t] = await grab(t);
  await load();
  for (const t of times) {
    const fresh = await grab(t);
    report.times[t] = { sha256: createHash('sha256').update(first[t]).digest('hex').slice(0, 16), reordered: compare(first[t], again[t]), afterReload: compare(first[t], fresh) };
    console.log(t, JSON.stringify(report.times[t]));
  }
  const audio = await page.evaluate(async () => {
    const hash = async (a) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', a.left.buffer))).slice(0, 8).join('.');
    const a = await window.renderAudio();
    const h1 = await hash(a);
    App._audio = null;
    const b = await window.renderAudio();
    return { length: a.left.length, sampleRate: a.sampleRate, first: h1, second: await hash(b) };
  });
  report.audio = audio;
  console.log('audio', JSON.stringify(audio));
  fs.mkdirSync(path.join(ROOT, 'mirrors'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'determinism.json'), JSON.stringify(report, null, 2));
} finally {
  await close();
  server.close();
}
