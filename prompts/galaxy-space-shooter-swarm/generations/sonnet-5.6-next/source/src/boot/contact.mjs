// Contact sheet: node src/boot/contact.mjs <out.png> <a.png> <b.png> ... [--cols 2] [--w 1800] [--label]
// Tiles several screenshots into one PNG so a whole QA pass can be reviewed with a single image Read.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
let cols = 2, W = 1800;
const files = [];
let out = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--cols') cols = +argv[++i];
  else if (argv[i] === '--w') W = +argv[++i];
  else if (!out) out = path.resolve(ROOT, argv[i]);
  else files.push(path.resolve(ROOT, argv[i]));
}
if (!out || !files.length) { console.error('usage: node src/boot/contact.mjs <out.png> <img>... [--cols 2] [--w 1800]'); process.exit(1); }
const exe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const tile = Math.floor((W - (cols + 1) * 6) / cols);
const html = `<!doctype html><body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},${tile}px);gap:6px;padding:6px;width:${W}px">` +
  files.map((f) => `<figure style="margin:0;position:relative"><img src="${pathToFileURL(f).href}" style="width:${tile}px;display:block"><figcaption style="position:absolute;left:6px;top:4px;color:#8f8;font:12px monospace;text-shadow:0 0 3px #000">${path.basename(f)}</figcaption></figure>`).join('') + '</body>';
const tmp = path.join(path.dirname(out), '_contact_tmp.html');
fs.writeFileSync(tmp, html);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: W, height: 400 } });
await page.goto(pathToFileURL(tmp).href);
await page.waitForFunction(() => [...document.images].every((i) => i.complete));
await page.screenshot({ path: out, fullPage: true });
await browser.close();
fs.unlinkSync(tmp);
console.log('wrote ' + path.relative(ROOT, out));
