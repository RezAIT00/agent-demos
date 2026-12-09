// How long from opening the page to the play icon, with the stages.
import { serve, launch, openPage } from './lib.mjs';
const { server, base } = await serve();
const ctx = await launch(process.argv[2] || 'load');
try {
  const t0 = Date.now();
  const page = await openPage(ctx, base);
  console.log('page load', (Date.now() - t0) / 1000);
  await page.evaluate(() => window.ready);
  console.log('ready', (Date.now() - t0) / 1000);
  console.log(JSON.stringify(await page.evaluate(() => window.__live && window.__live.timings)));
} finally {
  await ctx.close();
  server.close();
}
