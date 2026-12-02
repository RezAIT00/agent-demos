// usage: node evalx.js '<js expression run in page, may be async>'
const { open } = require('./harness');
(async () => {
  const { browser, page, logs } = await open({});
  page.setDefaultTimeout(110000);
  try { const r = await page.evaluate(process.argv[2]); console.log(typeof r === 'string' ? r : JSON.stringify(r)); } catch (e) { console.log('ERR', e.message.slice(0, 1500)); }
  const errs = logs.filter(l => /error/i.test(l)); if (errs.length) console.log('LOG ERRORS', errs.slice(0, 6));
  await browser.close();
})();
