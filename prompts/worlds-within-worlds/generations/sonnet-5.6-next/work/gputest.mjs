import { chromium } from '../node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({
  channel: 'msedge', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--force_high_performance_gpu', '--force-high-performance-gpu'],
});
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
const r = await page.evaluate(() => {
  const gl = document.getElementById('c').getContext('webgl2');
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), max: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
});
console.log(r);
await browser.close();
