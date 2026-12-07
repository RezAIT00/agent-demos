// Screenshots of chosen explore views: node tools/live_views.mjs c 8 title  (GPU queue)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser } from './common.mjs';
const out = path.join(ROOT, '.cache', 'live');
fs.mkdirSync(out, { recursive: true });
const { server, base } = await startServer();
const { context, page, logs } = await openBrowser({ width: 1920, height: 1080, profile: 'live' });
try {
  await page.goto(`${base}/inside-one-token.html`, { waitUntil: 'load', timeout: 120000 });
  await page.evaluate(() => window.ready);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, 'q-title.png') });
  await page.keyboard.press('e');
  await page.waitForTimeout(1500);
  for (const key of process.argv.slice(2)) {
    await page.keyboard.press(key);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(out, `q-${key}.png`) });
  }
  console.log('errors:', logs.filter((l) => l.startsWith('[error]') || l.startsWith('[pageerror]')).slice(0, 5));
} catch (e) { console.log('FAILED', e.message.slice(0, 1500)); process.exitCode = 1; }
finally { await context.close(); server.close(); }
