// Dev tool: CPU-profile the page load and print the hottest functions.
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { build } = require('./build.js');
const { serve, launchArgs, CHROME } = require('./common.js');

const root = path.resolve(__dirname, '..');
const work = path.join(root, '_work');

(async () => {
  await build({ quiet: true, minify: false });
  const { server, port } = await serve(root);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(work, 'chrome-profile-live'), protocolTimeout: 600000, args: [...launchArgs, '--window-size=1920,1170'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    const cdp = await page.createCDPSession();
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    const key = process.argv[2];
    if (!key) await cdp.send('Profiler.start');
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${port}/time-slices-xl.html${key ? '' : '?render=1'}`, { waitUntil: 'load' });
    await page.evaluate(async () => window.ready);
    console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (key) {
      // steady state of one live view
      await new Promise((r) => setTimeout(r, 1000));
      await page.keyboard.press(key);
      await new Promise((r) => setTimeout(r, 12000));
      await cdp.send('Profiler.start');
      await new Promise((r) => setTimeout(r, 5000));
    }
    const { profile } = await cdp.send('Profiler.stop');
    console.log(await page.evaluate(() => 'programs ' + window.__world.renderer.info.programs.length + ' | ' + window.__world.renderer.info.programs.map((p) => p.name).sort().join(',')));
    const self = new Map();
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    for (let i = 0; i < profile.samples.length; i++) {
      const n = byId.get(profile.samples[i]);
      const f = n.callFrame;
      const key = `${f.functionName || '(anon)'} :${f.lineNumber}`;
      self.set(key, (self.get(key) || 0) + (profile.timeDeltas[i] || 0));
    }
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 45);
    for (const [k, v] of top) console.log((v / 1000).toFixed(0).padStart(6), 'ms', k);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
