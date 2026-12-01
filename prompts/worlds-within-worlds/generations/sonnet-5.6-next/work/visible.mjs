// For key landmarks: when (and how large) are they on screen along the real journey?
import { serve, open } from './harness.mjs';
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 640, h: 360, ss: 1, quiet: true });
console.log(await page.evaluate(() => {
  const J = window.__journey, P = window.__pipeline; const out = [];
  const THREEv = window.__worlds[1].child.pos.constructor;
  const items = [
    ['industrial: paddle steamer', 3, null], ['medieval: watermill', 4, [28.7, -15, 33]], ['medieval: windmill', 4, [39, -6, -3]], ['medieval: treadwheel cathedral', 4, [-30, -10, 5]], ['medieval: tiltyard knights', 4, [-4, -16, 15]],
    ['modern: subway station', 2, [9, -20, 25.4]], ['modern: airport', 2, [-57, -17, -37]], ['stone: hunters column', 5, [-12, -17, 6]], ['stone: flint knappers', 5, [13, -17, 17]]
  ];
  for (const [name, k, pos] of items) {
    let line = name + ':';
    const seg = J.segs[k];
    for (let t = seg.T0; t < seg.T1; t += 0.35) {
      window.renderAt(t);
      let p = pos;
      if (!p) { /* the steamer moves: find the mesh group that carries paddle wheels */
        let best = null; window.__worlds[k].scene.children.forEach((o) => { if (o.isMesh && o.children.length >= 3 && o.position.x > 25) best = o; }); p = best ? [best.position.x, best.position.y + 2, best.position.z] : [40, -17, 0]; }
      const cam = P.cams[1]; const v = new THREEv(...p).project(cam); const dist = new THREEv(...p).distanceTo(cam.position);
      if (Math.abs(v.x) < 0.88 && Math.abs(v.y) < 0.86 && v.z < 1) line += ` ${t.toFixed(1)}s(x${v.x.toFixed(2)},y${v.y.toFixed(2)},d${dist.toFixed(0)})`;
    }
    out.push(line);
  }
  return out.join('\n');
}));
await browser.close(); server.close();
