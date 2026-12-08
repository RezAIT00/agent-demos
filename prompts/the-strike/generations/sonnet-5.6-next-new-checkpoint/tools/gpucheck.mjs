import { chromium } from 'playwright-core';
const ctx = await chromium.launchPersistentContext('C:/demos/the-strike/.tmp/profile', {
  channel: 'msedge', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false'],
});
const page = await ctx.newPage();
await page.setContent('<canvas id=c></canvas>');
const info = await page.evaluate(() => {
  const gl = document.getElementById('c').getContext('webgl2');
  if (!gl) return 'no webgl2';
  const e = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: gl.getParameter(e.UNMASKED_RENDERER_WEBGL),
    tex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    units: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
    vunits: gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
    layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS),
    drawbuf: gl.getParameter(gl.MAX_DRAW_BUFFERS),
    float: !!gl.getExtension('EXT_color_buffer_float'),
    parallel: !!gl.getExtension('KHR_parallel_shader_compile'),
  };
});
console.log(JSON.stringify(info));
await ctx.close();
