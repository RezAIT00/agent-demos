// Dev tool: does renderAt(t) give the same pixels every time, whatever was drawn
// before it, and in a fresh browser?   node det.js
const path = require('path');
const crypto = require('crypto');
const puppeteer = require('puppeteer-core');
const { serve, launchArgs, CHROME } = require('./common.js');

const root = path.resolve(__dirname, '..');
const work = path.join(root, '_work');
const TIMES = [0.5, 8.2, 18, 25.9, 34, 42, 50, 63.2, 73.5, 83, 90.7, 99.5];

async function run(port, order) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(work, 'chrome-profile-det'), protocolTimeout: 900000, args: launchArgs });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 960, height: 540 });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await page.goto(`http://127.0.0.1:${port}/time-slices-xl.html?render=1`, { waitUntil: 'load' });
    await page.evaluate(() => window.ready);
    const out = new Map();
    for (const t of order) {
      const url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, t);
      const h = crypto.createHash('md5').update(url).digest('hex').slice(0, 10);
      if (!out.has(t)) out.set(t, []);
      out.get(t).push({ h, url });
    }
    return out;
  } finally {
    await browser.close();
  }
}

(async () => {
  const { server, port } = await serve(root);
  try {
    const a = await run(port, [...TIMES, ...[...TIMES].reverse()]);
    const b = await run(port, [...TIMES].reverse());
    const fs = require('fs');
    const dir = path.join(work, 'det');
    fs.mkdirSync(dir, { recursive: true });
    let bad = 0;
    for (const t of TIMES) {
      const all = [...a.get(t), ...b.get(t)];
      const same = all.every((x) => x.h === all[0].h);
      if (!same) {
        bad++;
        all.forEach((x, i) => fs.writeFileSync(path.join(dir, `t${t}_${i}.png`), Buffer.from(x.url.split(',')[1], 'base64')));
      }
      console.log(`t=${t}: ${all.map((x) => x.h).join(' ')} ${same ? 'same' : 'DIFFERENT'}`);
    }
    console.log(bad ? `${bad} times differ` : 'all identical: two passes in one page and one in a fresh browser');
  } finally {
    server.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
