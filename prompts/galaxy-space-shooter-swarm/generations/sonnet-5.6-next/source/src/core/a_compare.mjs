// WP-A helper (not part of the game): composes labelled 2x2 comparison sheets from PNGs with the same headless Chrome the shot tool uses.
//   node src/core/a_compare.mjs shots/a_tm_sheet.png "ACES=shots/a_tm_0.png" "AgX=shots/a_tm_1.png" "AgX Punchy (default)=shots/a_tm_2.png" "Neutral=shots/a_tm_3.png"
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [out, ...items] = process.argv.slice(2);
const exe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const cells = items.map((s) => { const i = s.lastIndexOf('='); return [s.slice(0, i), pathToFileURL(path.resolve(s.slice(i + 1))).href]; });
const html = `<!doctype html><body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(2,640px);grid-auto-rows:360px;gap:0">${
  cells.map(([l, f]) => `<div style="position:relative;width:640px;height:360px;overflow:hidden"><img src="${f}" style="width:640px;height:360px;display:block">` +
    `<div style="position:absolute;left:10px;top:8px;font:600 15px system-ui,Segoe UI,sans-serif;color:#fff;background:rgba(0,0,0,.55);padding:3px 9px;border-radius:3px;letter-spacing:.04em">${l}</div></div>`).join('')}</body>`;
const tmp = path.resolve(out + '.html');
fs.writeFileSync(tmp, html);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: Math.ceil(cells.length / 2) * 360 } });
await page.goto(pathToFileURL(tmp).href);
await page.waitForFunction(() => [...document.images].every((i) => i.complete));
await page.screenshot({ path: path.resolve(out) });
await browser.close();
fs.unlinkSync(tmp);
console.log('saved ' + path.resolve(out));
