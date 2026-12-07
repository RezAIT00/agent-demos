// Run the mind's calibration in the page and print thresholds.
import { open, ready } from './lib.mjs';
const b = await open({ dsf: 1.5 });
try {
  await ready(b.page);
  const r = await b.page.evaluate(() => window.__calibrate());
  console.log(JSON.stringify(r));
} finally { await b.close(); }
