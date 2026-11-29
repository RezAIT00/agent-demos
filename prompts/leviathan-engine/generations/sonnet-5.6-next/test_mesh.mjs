// Verifies that gears laid out like growTrain does (centre distance = sum of pitch radii, omega ratio = -N1/N2, phase formula)
// never interpenetrate: points of each outline are tested against the other gear's polar boundary r(phi).
import fs from 'fs'; const TAU = Math.PI * 2;
const src = fs.readFileSync('src/30_gears.js', 'utf8');
const a = src.indexOf('const GM0'), b = src.indexOf('function makeGearGeometry');
const prelude = 'const TAU=Math.PI*2; const lerp=(a,b,t)=>a+(b-a)*t;\n';
const { gearOutlinePts, GM0 } = new Function(prelude + src.slice(a, b).replace(/const GEARS[^\n]*\n/, '').replace(/const gearGeoCache[^\n]*\n/, '') + '\nreturn {gearOutlinePts, GM0};')();
const BINS = 40000;
function polar(pts) { const tab = new Float64Array(BINS); for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; for (let j = 0; j <= 12; j++) { const x = p[0] + (q[0] - p[0]) * j / 12, y = p[1] + (q[1] - p[1]) * j / 12; const ph = (Math.atan2(y, x) + TAU) % TAU; const bi = Math.min(BINS - 1, Math.floor(ph / TAU * BINS)); tab[bi] = Math.max(tab[bi], Math.hypot(x, y)); } } for (let i = 0; i < BINS; i++) if (tab[i] === 0) { let l = i, r = i; while (tab[l % BINS] === 0) l--; while (tab[r % BINS] === 0) r++; tab[i] = Math.max(tab[(l + BINS) % BINS], tab[r % BINS]); } return tab; }
const Ns = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80];
const G = Object.fromEntries(Ns.map(N => { const o = gearOutlinePts(N, N >= 48 ? 4 : 6); const dense = []; for (let i = 0; i < o.pts.length; i++) { const p = o.pts[i], q = o.pts[(i + 1) % o.pts.length]; for (let j = 0; j < 3; j++) dense.push([p[0] + (q[0] - p[0]) * j / 3, p[1] + (q[1] - p[1]) * j / 3]); } return [N, { ...o, dense, tab: polar(o.pts) }]; }));
let bad = 0, total = 0, worst = 0; const badPairs = [];
for (const N1 of Ns) for (const N2 of Ns) {
  const A = G[N1], B = G[N2]; const d = A.rp + B.rp + 0.0008 * GM0;
  for (const ang of [0.3, 2.1, 4.0]) {
    const th1 = 0.37, om1 = 1.0; const th2 = (N1 * (ang - th1) + N2 * (ang + Math.PI) - Math.PI) / N2; const om2 = -om1 * N1 / N2;
    const cx2 = d * Math.cos(ang), cy2 = d * Math.sin(ang); let pen = 0;
    for (let s = 0; s < 60; s++) {
      const t = s / 60 * (TAU / N1) / om1, tha = th1 + om1 * t, thb = th2 + om2 * t;
      const ca = Math.cos(tha), sa = Math.sin(tha), cb = Math.cos(thb), sb = Math.sin(thb);
      for (const p of A.dense) { const x = ca * p[0] - sa * p[1] - cx2, y = sa * p[0] + ca * p[1] - cy2; const rho = Math.hypot(x, y); if (rho > B.ra) continue; const ph = ((Math.atan2(y, x) - thb) % TAU + TAU) % TAU; const rb = B.tab[Math.min(BINS - 1, Math.floor(ph / TAU * BINS))]; if (rho < rb - 1e-7) pen = Math.max(pen, rb - rho); }
      for (const p of B.dense) { const x = cb * p[0] - sb * p[1] + cx2, y = sb * p[0] + cb * p[1] + cy2; const rho = Math.hypot(x, y); if (rho > A.ra) continue; const ph = ((Math.atan2(y, x) - tha) % TAU + TAU) % TAU; const ra = A.tab[Math.min(BINS - 1, Math.floor(ph / TAU * BINS))]; if (rho < ra - 1e-7) pen = Math.max(pen, ra - rho); }
    }
    total++; if (pen > 0) { bad++; worst = Math.max(worst, pen / GM0); badPairs.push(`${N1}/${N2}:${(pen / GM0).toFixed(3)}`); }
  }
}
console.log(`pairs tested: ${total}, interpenetrating: ${bad}, worst penetration: ${worst.toFixed(4)} modules`); console.log(badPairs.slice(0, 40).join(' '));
