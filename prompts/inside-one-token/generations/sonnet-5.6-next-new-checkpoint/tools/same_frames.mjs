// The film was captured from a frozen copy of the build (.cache/film.html). This renders the
// same times from that copy and from the delivered page and compares every pixel, so the
// delivered page is shown to be the one the film came from.   (GPU queue)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, startServer, openBrowser } from './common.mjs';

// Optional arguments: two other builds to compare, e.g. the build a film segment came from.
const FILES = process.argv.length > 3 ? process.argv.slice(2, 4) : ['.cache/film.html', 'inside-one-token.html'];
const TIMES = [0, 4.5, 9.8, 18.8, 31.6, 46, 51.5, 53.4, 59.9];
const { server, base } = await startServer();
const { context, page } = await openBrowser({ profile: 'shot' });
const hashes = {};
try {
  for (const file of FILES) {
    await page.goto(`${base}/${file}?render=1`, { waitUntil: 'load', timeout: 120000 });
    await page.evaluate(() => window.ready);
    hashes[file] = [];
    for (const t of TIMES) {
      const url = await page.evaluate((at) => { window.renderAt(at, { ss: 1, samples: 6, maxSamples: 24 }); return document.getElementById('view').toDataURL('image/png'); }, t);
      hashes[file].push(crypto.createHash('sha256').update(url).digest('hex').slice(0, 16));
    }
  }
  const [a, b] = Object.values(hashes);
  const differ = TIMES.filter((_, i) => a[i] !== b[i]);
  console.log(differ.length ? `DIFFER at ${differ.join(', ')} s` : `${FILES.join(' and ')} give identical pixels at ${TIMES.length} times (${TIMES.join(', ')} s)`);
  if (differ.length) process.exitCode = 1;
} catch (e) { console.log('FAILED', e.message.slice(0, 1500)); process.exitCode = 1; }
finally { await context.close(); server.close(); }
