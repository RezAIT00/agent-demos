// debugging: run a page-side script after ready and print what it returns
import fs from 'node:fs';
import { startServer, openPage } from './harness.mjs';
const { server, port } = await startServer();
const { page, close } = await openPage(port, '?render=1&w=270&ss=1&samples=1', { width: 270, height: 338 });
try {
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  console.log(JSON.stringify(await page.evaluate(fs.readFileSync(process.argv[2], 'utf8')), null, 1));
} finally { await close(); server.close(); }
