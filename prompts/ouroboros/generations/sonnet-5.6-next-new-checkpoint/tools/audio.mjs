// node audio.mjs [outfile.wav] : renders the score from the page (window.renderAudio)
// and writes a 32-bit float WAV.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, GPU_ARGS, ROOT } from './server.mjs';
import { writeWav, fetchAudio } from './wav.mjs';

const out = path.resolve(process.argv[2] || path.join(ROOT, 'build', 'score.wav'));
const buffers = new Map();
const { server, base } = await startServer((u, body) => { buffers.set(u.searchParams.get('name'), body); });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
const page = await browser.newPage();
page.setDefaultTimeout(240000);
page.on('pageerror', e => console.log('[pageerror]', e.message));
try {
  await page.goto(`${base}/ouroboros.html?render=1&ss=1`);
  await page.waitForFunction(() => window.renderAudio !== undefined, null, { timeout: 240000 });
  await page.evaluate(() => window.ready);
  const t0 = Date.now();
  const { left, right } = await fetchAudio(page, buffers);
  console.log('synthesised in', (Date.now() - t0) / 1000, 's;', left.length, 'samples');
  writeWav(out, left, right);
  console.log(out);
} finally { await browser.close(); server.close(); }
