// Dump the browser's GPU adapter list (incl. LUIDs) from edge://gpu / chrome://gpu. usage: node tools/gpuinfo.mjs [extra chromium args...]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const exe = process.env.ASC_BROWSER || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => fs.existsSync(p));
const extra = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', ...extra] });
const page = await (await browser.newContext()).newPage();
let text = '';
for (const url of ['edge://gpu', 'chrome://gpu']) {
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(2500);
    text = await page.evaluate(() => {
      const out = [];
      const walk = (n) => { if (n.shadowRoot) walk(n.shadowRoot); for (const c of n.childNodes || []) { if (c.nodeType === 3) out.push(c.textContent); else walk(c); } };
      walk(document);
      return out.join('\n');
    });
    if (text.length > 200) break;
  } catch (e) { text = 'ERR ' + e.message; }
}
const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
const keep = lines.filter((l) => /GPU\d|LUID|Active|Adapter|ANGLE|Direct3D|VENDOR|Hardware accel|WebGL:|WebGL2/i.test(l));
console.log(keep.slice(0, 60).join('\n'));
console.log('--- total lines', lines.length);
await browser.close();
