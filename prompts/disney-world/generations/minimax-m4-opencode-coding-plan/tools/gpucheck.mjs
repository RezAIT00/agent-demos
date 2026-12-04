// Check that WebGL runs on the real GPU (not SwiftShader) in headless Edge.
import { chromium } from 'playwright-core';

const exe = process.env.BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const argSets = {
  d3d11: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
  default: ['--enable-gpu', '--ignore-gpu-blocklist'],
};
const which = process.argv[2] || 'd3d11';
const browser = await chromium.launch({ executablePath: exe, headless: true, args: argSets[which] });
const page = await browser.newPage();
await page.setContent('<canvas id=c width=64 height=64></canvas>');
const info = await page.evaluate(() => {
  const gl = document.getElementById('c').getContext('webgl2');
  if (!gl) return { err: 'no webgl2' };
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    version: gl.getParameter(gl.VERSION),
    maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxSamples: gl.getParameter(gl.MAX_SAMPLES),
    floatBuf: !!gl.getExtension('EXT_color_buffer_float'),
    halfFloatBuf: !!gl.getExtension('EXT_color_buffer_half_float'),
  };
});
console.log(which, JSON.stringify(info, null, 1));
await browser.close();
