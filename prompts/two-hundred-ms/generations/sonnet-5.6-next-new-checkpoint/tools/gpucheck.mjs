import { launch, serve } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

fs.writeFileSync(path.join(ROOT, 'work', 'gpucheck.html'), `<!doctype html><canvas id=c></canvas><script>
const gl = document.getElementById('c').getContext('webgl2');
const d = gl && gl.getExtension('WEBGL_debug_renderer_info');
window.info = gl ? { renderer: gl.getParameter(d.UNMASKED_RENDERER_WEBGL), vendor: gl.getParameter(d.UNMASKED_VENDOR_WEBGL),
  maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), parallel: !!gl.getExtension('KHR_parallel_shader_compile'),
  cbf: !!gl.getExtension('EXT_color_buffer_float'), secure: window.isSecureContext } : { renderer: 'no webgl2' };
</script>`);
const { server, port } = await serve();
const { ctx, page } = await launch();
await page.goto(`http://127.0.0.1:${port}/work/gpucheck.html`);
console.log(await page.evaluate(() => window.info));
await ctx.close();
server.close();
