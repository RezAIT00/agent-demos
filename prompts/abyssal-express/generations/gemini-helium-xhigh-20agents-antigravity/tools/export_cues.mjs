import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startStaticServer } from './still.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return undefined;
}

async function main() {
  const outPath = path.resolve(ROOT, process.argv[2] || 'out/cues.json');
  const { server, port } = await startStaticServer(ROOT);
  const browser = await chromium.launch({
    headless: true,
    executablePath: findBrowserExecutable(),
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 540, height: 675 } });
    await page.goto(`http://127.0.0.1:${port}/index.html?w=540&h=675&only=tunnel`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const cues = await page.evaluate(async () => {
      await window.ready;
      return (window.cues || []).slice().sort((a, b) => a.t - b.t);
    });
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(cues, null, 2));
    console.log(JSON.stringify({ out: outPath, count: cues.length }));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
