import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-webgl','--enable-unsafe-webgpu','--disable-gpu-vsync']
});
const page = await browser.newPage();
const r = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2', {antialias:false});
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), vendor: gl.getParameter(ext.UNMASKED_VENDOR_WEBGL), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), maxRB: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), samples: gl.getParameter(gl.MAX_SAMPLES), floatRT: !!gl.getExtension('EXT_color_buffer_float') };
});
console.log(JSON.stringify(r, null, 2));
await browser.close();
