// one-off experiments: node tools/probe.mjs <script.js>  (GPU queue). The script body runs in
// the page and returns [name, dataURL] pairs.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser } from './common.mjs';
const out = path.join(ROOT, '.cache', 'probe');
fs.mkdirSync(out, { recursive: true });
const { server, base } = await startServer();
const { context, page } = await openBrowser({ profile: 'shot' });
try {
  await page.goto(`${base}/inside-one-token.html?render=1`, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => window.ready);
  const body = fs.readFileSync(process.argv[2], 'utf8');
  const res = await page.evaluate(`(async () => { ${body} })()`);
  for (const [name, url] of res || []) {
    if (url.startsWith('data:')) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    else console.log(name, url);
  }
} catch (e) { console.log('FAILED', e.message.slice(0, 1500)); process.exitCode = 1; }
finally { await context.close(); server.close(); }
