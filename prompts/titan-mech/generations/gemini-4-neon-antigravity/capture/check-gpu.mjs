import { chromium } from 'playwright-core';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const USER_DATA_DIR = path.join(__dirname, '.edge-profile-check');

async function testMode(headless) {
  const ctx = await chromium.launchPersistentContext(USER_DATA_DIR + (headless ? '-headless' : '-headed'), {
    executablePath: EDGE_PATH,
    headless,
    viewport: { width: 1280, height: 720 },
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--enable-unsafe-webgpu',
      '--disable-gpu-sandbox',
      '--no-first-run',
      '--no-default-browser-check',
    ],
  });
  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    await page.setContent('<canvas id="c" width="512" height="512"></canvas>');
    const info = await page.evaluate(() => {
      const c = document.getElementById('c');
      const gl = c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
      if (!gl) return { ok: false, error: 'no webgl2' };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const colorFloat = !!gl.getExtension('EXT_color_buffer_float');
      const floatLinear = !!gl.getExtension('OES_texture_float_linear');
      return {
        ok: true,
        vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxDrawBuffers: gl.getParameter(gl.MAX_DRAW_BUFFERS),
        colorFloat,
        floatLinear,
      };
    });
    console.log(headless ? 'HEADLESS:' : 'HEADED:', JSON.stringify(info));
  } finally {
    await ctx.close();
  }
}

await testMode(true);
await testMode(false);
