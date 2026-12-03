// Checks that a frame is a pure function of t: renders each time fresh, then again
// after jumping around, and compares pixel hashes. node tools/determinism.mjs [--times 2,9,18]
import crypto from 'node:crypto';
import { startServer, launchBrowser, openPage, parseArgs, pageQuery } from './lib.mjs';

const { opt } = parseArgs(process.argv.slice(2));
const times = String(opt.times || '2.5,9,17.25,26,31.5,37').split(',').map(Number);

const { server, base } = await startServer();
const browser = await launchBrowser();
const shot = async (page, t) => {
  const url = await page.evaluate(async (t) => {
    await window.renderFrame(t);
    return window.viewCanvas.toDataURL('image/png');
  }, t);
  return crypto.createHash('md5').update(url).digest('hex');
};
let bad = 0;
try {
  const a = await openPage(browser, base, pageQuery(opt), { quiet: true });
  const first = [];
  for (const t of times) first.push(await shot(a.page, t));
  const b = await openPage(browser, base, pageQuery(opt), { quiet: true });
  for (let i = times.length - 1; i >= 0; i--) {
    await shot(b.page, (times[i] + 11.3) % 40);
    const h = await shot(b.page, times[i]);
    const same = h === first[i];
    if (!same) bad++;
    console.log(`t=${times[i]}s ${same ? 'same' : 'DIFFERENT'}`);
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(bad ? 1 : 0);
