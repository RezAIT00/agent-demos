// time every shader program link, in the order the page creates them
import { startServer, openPage } from './harness.mjs';
const { server, port } = await startServer();
const { ctx, page, close } = await openPage(port, '?render=1&w=270&ss=1&samples=1', { width: 270, height: 338 });
await page.addInitScript(() => {
  window.__prog = [];
  const P = WebGL2RenderingContext.prototype;
  const src = new WeakMap(), shaders = new WeakMap();
  const ss = P.shaderSource; P.shaderSource = function (s, code) { src.set(s, code); return ss.call(this, s, code); };
  const at = P.attachShader; P.attachShader = function (p, s) { (shaders.get(p) || shaders.set(p, []).get(p)).push(s); return at.call(this, p, s); };
  const lp = P.linkProgram;
  P.linkProgram = function (p) {
    const a = performance.now(); lp.call(this, p); this.getProgramParameter(p, this.LINK_STATUS);
    const f = (shaders.get(p) || []).map((s) => src.get(s)).find((c) => /gl_Frag|out |gDirect/.test(c) && !/gl_Position/.test(c)) || '';
    const key = (f.match(/void main\(\)\{?\s*\n?([^\n]{0,90})/) || [])[1];
    window.__prog.push([Math.round(performance.now() - a), f.length, key]);
  };
});
await page.reload({ waitUntil: 'load' });
try {
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  await page.evaluate(async () => { for (const t of [5, 18, 23, 27.5, 28.8, 32]) await window.renderAt(t); });
  const list = await page.evaluate(() => window.__prog);
  console.log(list.sort((a, b) => b[0] - a[0]).map((x) => x.join('\t')).join('\n'));
  console.log('total', list.reduce((s, x) => s + x[0], 0));
} finally { await close(); server.close(); }
