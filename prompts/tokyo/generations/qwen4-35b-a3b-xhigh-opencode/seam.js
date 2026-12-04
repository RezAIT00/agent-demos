const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const PORT = 46500 + Math.floor(Math.random() * 400);
const server = http.createServer((req, res) => {
  const f = path.join(DIR, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(d); });
});
(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: 'new',
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox'],
    defaultViewport: { width: 540, height: 540 },
  });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/tokyo.html?render=1`, { waitUntil: 'networkidle0', timeout: 120000 });
  await page.waitForFunction('window.__ready === true', { timeout: 120000 });
  const a = await page.screenshot({ type: 'png' });
  await page.evaluate('renderAt(12)');
  const b = await page.screenshot({ type: 'png' });
  await page.evaluate('renderAt(0)');
  const c = await page.screenshot({ type: 'png' });
  console.log('t0 vs t12 identical:', Buffer.compare(a, b) === 0, '| t0 vs t0(again):', Buffer.compare(a, c) === 0);
  await browser.close(); server.close();
})().catch(e => { console.error(e.message); process.exit(1); });