// Compile scene shaders (D3D11) and report errors and timings: node tools/compile.mjs board die ...
import fs from 'node:fs';
import path from 'node:path';
import { launch, serve, ROOT } from './lib.mjs';
const names = process.argv.slice(2);
const { server, port } = await serve();
// COLD=1 uses a throw-away profile, so nothing comes out of the shader cache
const profile = process.env.COLD ? `edge-cold-${Date.now()}` : 'edge-profile';
const { ctx, page } = await launch({ width: 320, height: 180, profile });
try {
  await page.goto(`http://127.0.0.1:${port}/${process.env.HTML || 'two-hundred-ms.html'}?render=1&lazy=1&w=320&h=180&ss=1&n=1`);
  await page.waitForFunction(() => window.ready);
  if (process.env.GREP) await page.evaluate((g) => { window.__grep = g; }, process.env.GREP);
  const res = await page.evaluate(async (names) => {
    const e = window.__engine, gl = e.gl, out = [];
    const list = names.length ? names : Object.keys(window.__scenes);
    for (const n of list) {
      e.initScene(n);
      const mat = window.__scenes[n].material;
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, '#version 300 es\n' + mat.vertexShader); gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      const t0 = performance.now();
      gl.shaderSource(fs, '#version 300 es\n' + mat.fragmentShader); gl.compileShader(fs);
      const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
      const ok = gl.getProgramParameter(p, gl.LINK_STATUS);
      const ms = performance.now() - t0;
      let log = '';
      if (!ok) {
        log = gl.getShaderInfoLog(fs) + gl.getProgramInfoLog(p);
        const dbg = gl.getExtension('WEBGL_debug_shaders');
        const m = log.match(/\((\d+),(\d+)-(\d+)\): error/);
        if (dbg && m) {
          const src = dbg.getTranslatedShaderSource(fs).split('\n');
          const L = +m[1];
          log += '\n--- translated ---\n' + src.slice(Math.max(0, L - 6), L + 3).map((s, i) => `${Math.max(0, L - 6) + i + 1}: ${s}`).join('\n');
        }
      }
      if (window.__grep) {
        const src = gl.getExtension('WEBGL_debug_shaders').getTranslatedShaderSource(fs).split('\n');
        src.forEach((s, i) => { if (s.includes(window.__grep)) log += '\n' + (i + 1) + ': ' + s; });
      }
      out.push({ n, ok, ms: Math.round(ms), log: log.slice(0, 3000) });
    }
    return out;
  }, names);
  for (const r of res) console.log(`${r.n}: ${r.ok ? 'ok' : 'FAILED'} (${r.ms} ms)${r.log ? '\n' + r.log : ''}`);
} finally {
  await ctx.close(); server.close();
  if (process.env.COLD) fs.rmSync(path.join(ROOT, 'work', profile), { recursive: true, force: true });
}
