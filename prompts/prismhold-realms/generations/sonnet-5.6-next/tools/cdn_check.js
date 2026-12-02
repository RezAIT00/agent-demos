// loads prismhold-realms.html with NO request routing: the pinned three.js must come from the real CDN. node tools/cdn_check.js
const { open } = require('./harness');
(async () => {
  const reqs = [];
  const { browser, context, page, logs, bootMs } = await open({ cdn: true, width: 960, height: 540 });
  const info = await page.evaluate(() => ({ ready: PH_GAME.ready, renderer: PH_GAME.gfx.rendererName.slice(0, 60), importmap: document.querySelector('script[type=importmap]').textContent.replace(/\s+/g, ' ').slice(0, 300) }));
  const urls = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name + ' ' + (e.responseStatus || '?')).filter(n => /jsdelivr/.test(n)));
  console.log(JSON.stringify({ bootMs, ...info, jsdelivrRequests: urls }, null, 1));
  const errs = logs.filter(l => /\[error\]|pageerror/.test(l)); console.log('errors:', errs.length, errs.slice(0, 3).join(' | ').slice(0, 400));
  await browser.close();
})();
