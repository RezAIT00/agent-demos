import { chromium } from 'playwright-core';

const exe = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({
  executablePath: exe,
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-vsync'],
});
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
const info = await page.evaluate(() => {
  const gl = document.getElementById('c').getContext('webgl2');
  if (!gl) return { err: 'no webgl2' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : 'n/a',
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a',
    maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    floatRT: !!gl.getExtension('EXT_color_buffer_float'),
    halfFloat: !!gl.getExtension('EXT_color_buffer_half_float'),
    maxSamples: gl.getParameter(gl.MAX_SAMPLES),
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
