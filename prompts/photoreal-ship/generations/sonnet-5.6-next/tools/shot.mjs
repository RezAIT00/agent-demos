// Debug stills: node tools/shot.mjs batch.json   (array of {out, fn?, opts})
import fs from 'node:fs';
import path from 'node:path';
import { build } from './build.mjs';
import { openPage, waitReady, dataUrlToFile, root } from './harness.mjs';

const batchFile = process.argv[2];
const batch = JSON.parse(batchFile.trim().startsWith('[') ? batchFile : fs.readFileSync(batchFile, 'utf8'));
build();
const t0 = Date.now();
const { page, close } = await openPage({ width: 1920, height: 1080, query: '?bench' });
try {
  await waitReady(page);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)}s  gpu: ${await page.evaluate(() => window.__gpu)}`);
  for (const job of batch) {
    const s = Date.now();
    const res = await page.evaluate(async ({ fn, opts }) => await window[fn](opts), { fn: job.fn || '__still', opts: job.opts });
    if (res && res.url) {
      const out = path.resolve(root, job.out);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      dataUrlToFile(res.url, out);
    }
    console.log(job.out || job.fn, `${Date.now() - s}ms`, res && res.info ? JSON.stringify(res.info) : '');
  }
} finally {
  await close();
}
