// node tools/sheet.mjs <out.png|jpg> [--every 1.6 | --times 0,1,2] [--cols 5] [--thumb 324]
// Renders a labelled contact sheet of the cut. Same page options as still.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchBrowser, openPage, parseArgs, pageQuery, DURATION } from './lib.mjs';

const { pos, opt } = parseArgs(process.argv.slice(2));
if (!pos[0]) {
  console.error('usage: node tools/sheet.mjs <out.png> [--every 1.6 | --times 0,1,2] [--cols 5] [--thumb 324]');
  process.exit(2);
}
let times;
if (opt.times) times = String(opt.times).split(',').map(Number);
else {
  const every = Number(opt.every || 1.6);
  times = [];
  for (let t = Number(opt.from || 0.3); t < Number(opt.to || DURATION); t += every) times.push(+t.toFixed(3));
}
const cols = Number(opt.cols || 5);
const tw = Number(opt.thumb || 324);
const th = Math.round((tw * 1350) / 1080);
const out = path.resolve(pos[0]);
fs.mkdirSync(path.dirname(out), { recursive: true });
const type = /\.jpe?g$/i.test(out) ? 'image/jpeg' : 'image/png';

const { server, base } = await startServer();
const browser = await launchBrowser();
let failed = false;
try {
  const { page, info, problems } = await openPage(browser, base, pageQuery(opt));
  console.log(`world: ${info.world}  film: ${info.film}`);
  await page.evaluate(
    (n, cols, tw, th) => {
      const c = document.createElement('canvas');
      c.width = cols * tw;
      c.height = Math.ceil(n / cols) * th;
      window.__sheet = c;
      const g = c.getContext('2d');
      g.fillStyle = '#111';
      g.fillRect(0, 0, c.width, c.height);
    },
    times.length, cols, tw, th
  );
  for (let i = 0; i < times.length; i++) {
    const ms = await page.evaluate(
      async (i, t, cols, tw, th) => {
        const s = performance.now();
        await window.renderFrame(t);
        window.gpuSync();
        const ms = performance.now() - s;
        const g = window.__sheet.getContext('2d');
        const x = (i % cols) * tw, y = Math.floor(i / cols) * th;
        g.imageSmoothingQuality = 'high';
        g.drawImage(window.viewCanvas, x, y, tw, th);
        g.font = 'bold 18px Consolas, monospace';
        const label = t.toFixed(2) + 's';
        g.fillStyle = 'rgba(0,0,0,.65)';
        g.fillRect(x + 4, y + 4, g.measureText(label).width + 10, 24);
        g.fillStyle = '#fff';
        g.fillText(label, x + 9, y + 22);
        g.strokeStyle = '#333';
        g.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
        return ms;
      },
      i, times[i], cols, tw, th
    );
    console.log(`t=${times[i]}s ${ms.toFixed(0)} ms`);
  }
  const url = await page.evaluate((type) => window.__sheet.toDataURL(type, 0.92), type);
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('sheet ->', out);
  if (problems.some((p) => p.startsWith('[pageerror]') || p.startsWith('[error]'))) failed = true;
} catch (e) {
  console.error(e.stack || e);
  failed = true;
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
