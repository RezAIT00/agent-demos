// walk the film camera and report where it comes too close to solid things.
// usage: node collide.js [t0 t1]    also: node collide.js --map x0 x1 phi0 phi1
const { open } = require('./lib');
(async () => {
  const args = process.argv.slice(2);
  const s = await open();
  if (args[0] === '--map') {
    const [x0, x1, p0, p1] = args.slice(1).map(Number);
    const r = await s.page.evaluate(({ x0, x1, p0, p1 }) => {
      const m = window.__mbc, D = 180 / Math.PI;
      return {
        avenues: m.AVENUES.map(a => +(a * D).toFixed(2)),
        zones: m.ZONES.map(z => [z.type, z.x0, z.x1, +(z.a0 * D).toFixed(0), +(z.a1 * D).toFixed(0)]),
        canal: [m.CANAL.x0, m.CANAL.x1],
        towers: m.NOTES.filter(n => n.x >= x0 && n.x <= x1 && n.phi * D >= p0 && n.phi * D <= p1).map(n => [n.x, +(n.phi * D).toFixed(2), n.tooth]).sort((a, b) => a[1] - b[1]),
      };
    }, { x0, x1, p0, p1 });
    console.log(JSON.stringify(r));
  } else {
    const [t0 = 0, t1 = 45] = args.map(Number);
    const res = await s.page.evaluate(({ t0, t1 }) => {
      const m = window.__mbc, v = m.makeView(), D = 180 / Math.PI, out = [], R = 200;
      for (let t = t0; t <= t1 + 1e-6; t += 1 / 30) {
        m.filmView(t, v);
        const { x, y, z } = v.pos;
        const rad = Math.hypot(y, z), h = rad - R;
        const th = Math.atan2(-z, y), phi = ((th - m.Phi(t)) % (2 * Math.PI) + 4 * Math.PI) % (2 * Math.PI);
        const arc = phi * R, mg = v.near * 0.7 + 0.5;
        const hits = [];
        if (h < 45) for (const b of m.ROOFS) if (x > b.x0 - mg && x < b.x1 + mg && arc > b.a0 - mg && arc < b.a1 + mg && h < b.h + mg) { hits.push('building h=' + b.h.toFixed(0)); break; }
        if (h < 58) for (const n of m.NOTES) {
          let da = ((n.phi - phi + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * R;
          const half = h < 8.5 ? 4.2 : h < 44 ? 3.6 : 1.0;
          const dx = Math.abs(n.x - x), under = h < 6 && (dx < 2.2 || Math.abs(da) < 2.2);
          if (!under && dx < half + mg && Math.abs(da) < half + mg) { hits.push('tower ' + n.id + ' dx=' + dx.toFixed(1) + ' da=' + da.toFixed(1)); break; }
        }
        for (let i = 0; i < 50; i++) {
          const tx = -490 + 20 * i;
          if (Math.abs(x - tx) > 9 + mg || z < -mg) continue;
          const yu = 246 + z * 0.2126, L = 400 * Math.pow(150 / 400, i / 49);
          if (z < L && y > yu - mg - 0.5 && y < yu + 9 + mg) hits.push('tooth ' + i);
        }
        if (h < 1.2 + mg * 0.5) hits.push('ground h=' + h.toFixed(1));
        if (hits.length) out.push(t.toFixed(2) + ' x=' + x.toFixed(1) + ' h=' + h.toFixed(1) + ' th=' + (th * D).toFixed(1) + ' phi=' + (phi * D).toFixed(1) + ' ' + hits.join(', '));
      }
      return out;
    }, { t0, t1 });
    console.log(res.join('\n') || 'clear');
  }
  await s.close();
})();
