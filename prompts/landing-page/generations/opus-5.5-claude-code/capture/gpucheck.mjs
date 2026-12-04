import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto('about:blank');
const r = await page.evaluate(() => {
  const c = document.createElement('canvas'); const gl = c.getContext('webgl');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null, vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : null, ua: navigator.userAgent };
});
console.log(JSON.stringify(r, null, 1));
await page.goto('edge://gpu');
await page.waitForTimeout(1500);
const txt = await page.evaluate(() => {
  const host = document.querySelector('info-view');
  const root = host && host.shadowRoot ? host.shadowRoot : document;
  return root.textContent.slice(0, 1500);
});
console.log(txt.replace(/\s+/g,' ').slice(0,1200));
await browser.close();
