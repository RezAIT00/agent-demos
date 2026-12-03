// node tools/cues.mjs [out/cues.json]  - exports window.cues from the real film.
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchBrowser, openPage, parseArgs, pageQuery, ROOT } from './lib.mjs';

const { pos, opt } = parseArgs(process.argv.slice(2));
const out = path.resolve(ROOT, pos[0] || 'out/cues.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
const { server, base } = await startServer();
const browser = await launchBrowser();
try {
  const { page, info } = await openPage(browser, base, pageQuery(opt));
  const cues = await page.evaluate(() => window.cues);
  cues.sort((a, b) => a.t - b.t);
  fs.writeFileSync(out, JSON.stringify(cues, null, 1));
  console.log(`film: ${info.film}\n${cues.length} cues -> ${out}`);
  const byType = {};
  for (const c of cues) (byType[c.type] ||= []).push(+c.t.toFixed(3));
  for (const [k, v] of Object.entries(byType)) console.log(`  ${k.padEnd(14)} ${v.length}: ${v.slice(0, 12).join(', ')}${v.length > 12 ? ' ...' : ''}`);
} finally {
  await browser.close();
  server.close();
}
