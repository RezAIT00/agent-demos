// Try to select the discrete GPU (RTX 3090) instead of the integrated Radeon.
import { chromium } from 'playwright-core';
const exe = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const sets = {
  hp: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'],
  gl: ['--use-gl=angle', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'],
  vulkan: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-features=Vulkan'],
  d3d11hp: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-power-saving'],
};
for (const [name, args] of Object.entries(sets)) {
  try {
    const browser = await chromium.launch({ executablePath: exe, headless: true, args });
    const page = await browser.newPage();
    await page.setContent('<canvas id=c></canvas>');
    const r = await page.evaluate(() => {
      const gl = document.getElementById('c').getContext('webgl2');
      if (!gl) return 'no webgl2';
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a';
    });
    console.log(name.padEnd(8), r);
    await browser.close();
  } catch (e) { console.log(name.padEnd(8), 'ERR', e.message.split('\n')[0]); }
}
