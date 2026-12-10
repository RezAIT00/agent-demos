// time the live page's boot: node tools/boot.mjs
import { startServer, openPage } from './harness.mjs';
const { server, port } = await startServer();
const t0 = Date.now();
const { page, close } = await openPage(port, '', { width: 1080, height: 1350 });
try {
  await page.evaluate(() => { window.__t = []; });
  await page.evaluate(() => window.ready);
  console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
  console.log(JSON.stringify(await page.evaluate(() => window.bootTimes)));
} finally { await close(); server.close(); }
