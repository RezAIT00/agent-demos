// Probe which GPU and WebGL2 features headless Chrome gives us.
const puppeteer = require('puppeteer-core');
const os = require('os');
const path = require('path');
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    userDataDir: path.resolve(__dirname, '../_work/chrome-profile-probe'),
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check'],
  });
  const page = await browser.newPage();
  await page.setContent('<canvas id=c></canvas>');
  const info = await page.evaluate(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    if (!gl) return { err: 'no webgl2' };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : '',
      maxSamples: gl.getParameter(gl.MAX_SAMPLES),
      maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      maxArray: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS),
      maxVTex: gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
      maxTexUnits: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
      maxVarying: gl.getParameter(gl.MAX_VARYING_VECTORS),
      maxAttribs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
      maxUniformVecF: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
      clipControl: !!gl.getExtension('EXT_clip_control'),
      floatLinear: !!gl.getExtension('OES_texture_float_linear'),
      colorFloat: !!gl.getExtension('EXT_color_buffer_float'),
      aniso: !!gl.getExtension('EXT_texture_filter_anisotropic'),
      parallel: !!gl.getExtension('KHR_parallel_shader_compile'),
      multiDraw: !!gl.getExtension('WEBGL_multi_draw'),
    };
  });
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
