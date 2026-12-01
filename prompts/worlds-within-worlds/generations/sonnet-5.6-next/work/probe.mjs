import { serve, open } from './harness.mjs';
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 640, h: 360, ss: 1, quiet: true });
console.log(await page.evaluate(() => {
  window.renderAt(9.0); const w = window.__worlds[1]; const out = [];
  w.fx.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'ConeGeometry') { out.push({ p: o.position.toArray().map((v) => +v.toFixed(1)), s: o.scale.toArray().map((v) => +v.toFixed(2)), op: o.material.uniforms && o.material.uniforms.uOp ? +o.material.uniforms.uOp.value.toFixed(2) : null, vis: o.visible }); } });
  return { Q: w.child.pos.toArray(), cones: out };
}).then(JSON.stringify));
await browser.close(); server.close();
