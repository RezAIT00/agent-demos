// renderAt must give the same image whatever was drawn before, and in a fresh browser too.
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { server, url } = await serve(root);

async function session(order) {
  const browser = await launch();
  const page = await browser.newPage();
  await page.goto(`${url}/ten-thousand-years.html?capture&ss=2`);
  await page.waitForFunction(() => window.__SCENE_READY__ || window.__SCENE_ERROR__, null, { timeout: 300000, polling: 200 });
  const out = [];
  for (const t of order) {
    const data = await page.evaluate((tt) => { window.renderAt(tt); return document.querySelector('canvas').toDataURL('image/png'); }, t);
    out.push([t, createHash('sha256').update(data).digest('hex').slice(0, 16)]);
  }
  await browser.close();
  return out;
}

const a = await session([30, 10, 30, 44, 51.5, 57, 44, 10]);
const b = await session([51.5, 57, 10, 30, 44]);
const seen = new Map();
let ok = true;
for (const [t, h] of [...a, ...b]) {
  if (!seen.has(t)) seen.set(t, h);
  else if (seen.get(t) !== h) { ok = false; console.log(`MISMATCH at t=${t}: ${seen.get(t)} vs ${h}`); }
}
console.log([...seen].map(([t, h]) => `t=${t} ${h}`).join('\n'));
console.log(ok ? 'DETERMINISTIC: identical across order and across browser sessions' : 'NOT deterministic');
server.close();
