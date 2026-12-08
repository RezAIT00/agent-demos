// Quick check that headless Edge uses the real GPU and which WebGL2 features it has.
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = await chromium.launchPersistentContext(path.join(ROOT, '.tmp', 'profile-check'), {
  channel: 'msedge', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false'],
});
const page = await ctx.newPage();
await page.setContent('<canvas id="c"></canvas>');
const info = await page.evaluate(() => {
  const gl = document.getElementById('c').getContext('webgl2', { powerPreference: 'high-performance' });
  const d = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: gl.getParameter(d.UNMASKED_RENDERER_WEBGL),
    vendor: gl.getParameter(d.UNMASKED_VENDOR_WEBGL),
    exts: gl.getSupportedExtensions(),
    maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxLayers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS),
    maxUniformVec: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
    maxVUniformVec: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS),
    maxDrawBuffers: gl.getParameter(gl.MAX_DRAW_BUFFERS),
  };
});
console.log(JSON.stringify(info, null, 1));
await ctx.close();
