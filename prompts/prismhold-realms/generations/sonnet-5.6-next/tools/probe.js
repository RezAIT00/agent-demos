const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'],
  });
  const page = await browser.newPage();
  await page.setContent('<canvas id=c></canvas>');
  const info = await page.evaluate(async () => {
    const gl = document.getElementById('c').getContext('webgl2');
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    const a = new OfflineAudioContext(2, 48000, 48000);
    const p = a.createPanner(); p.panningModel = 'HRTF';
    return {
      r: gl.getParameter(d.UNMASKED_RENDERER_WEBGL),
      layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS),
      texsize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      attrs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
      draw: gl.getParameter(gl.MAX_DRAW_BUFFERS),
      samples: gl.getParameter(gl.MAX_SAMPLES),
      par: !!gl.getExtension('KHR_parallel_shader_compile'),
      cfloat: !!gl.getExtension('EXT_color_buffer_float'),
      aniso: !!gl.getExtension('EXT_texture_filter_anisotropic'),
      cores: navigator.hardwareConcurrency,
      mem: navigator.deviceMemory,
    };
  });
  console.log(info);
  await browser.close();
})();
