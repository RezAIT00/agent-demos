// The oak in the square: tapered branches grown recursively, lobed wet leaves,
// bare twigs at the crown where the corona sits.
import { M, Mesh } from './mesh.js';
import { v3, lin, TAU, Rand } from '../util.js';
import { OAK } from '../../strike/site.js';

function oakLeaf() {
  const m = new Mesh(64);
  // half outline of a lobed oak leaf, stem at origin, tip at +x
  const half = [[0.0, 0.002], [0.012, 0.008], [0.022, 0.022], [0.03, 0.012], [0.042, 0.032], [0.052, 0.018], [0.064, 0.03], [0.074, 0.014], [0.088, 0.016], [0.096, 0.0]];
  for (const side of [1, -1]) {
    for (let i = 0; i + 1 < half.length; i++) {
      const a = half[i], b = half[i + 1];
      const p = (q) => [q[0], Math.abs(q[1]) * 0.16 + Math.sin(q[0] * 30) * 0.002, q[1] * side];
      const mid = (x) => [x, 0, 0];
      const n = v3.norm([0, 1, -side * 0.16]);
      const v0 = m.vert(mid(a[0]), n, a[0] * 10, 0);
      const v1 = m.vert(p(a), n, a[0] * 10, a[1] * 28);
      const v2 = m.vert(p(b), n, b[0] * 10, b[1] * 28);
      const v3_ = m.vert(mid(b[0]), n, b[0] * 10, 0);
      if (side > 0) m.quadI(v0, v1, v2, v3_); else m.quadI(v0, v3_, v2, v1);
    }
  }
  return m;
}

export function buildOak(ctx) {
  const { mesh, proxy } = ctx;
  const R = new Rand(2024);
  const base = [OAK.x, 0, OAK.z];
  const twigs = [];
  const leaves = [];

  const branch = (start, dir, length, r0, r1, depth) => {
    const pts = [start];
    let p = start, d = dir;
    const segs = depth === 0 ? 8 : depth < 3 ? 6 : 4;
    for (let i = 1; i <= segs; i++) {
      d = v3.norm(v3.add(d, [R.gauss() * 0.16, R.gauss() * 0.1 + (depth > 0 ? 0.07 : 0), R.gauss() * 0.16]));
      p = v3.add(p, v3.mul(d, length / segs));
      pts.push(p);
    }
    mesh.use(M.BARK, lin(0x4a3a2a), 0.65, depth, R.f() * 30);
    const seg = depth === 0 ? 20 : depth === 1 ? 12 : depth === 2 ? 8 : 5;
    mesh.tube(pts, (t) => {
      const rr = r0 + (r1 - r0) * t;
      return depth === 0 ? rr * (1 + 0.9 * Math.pow(Math.max(0, 1 - t * 4), 2)) : rr;
    }, seg, false);
    if (depth <= 1) {
      proxy.use(M.BARK, lin(0x3a2c20), 0.7);
      proxy.tube([pts[0], pts[pts.length >> 1], pts[pts.length - 1]], (t) => r0 + (r1 - r0) * t, 5, false);
    }
    if (depth >= 4 || r1 < 0.009) {
      twigs.push({ pts, end: p, dir: d });
      return;
    }
    const nChild = depth === 0 ? 7 : depth === 1 ? 5 : 4;
    for (let c = 0; c < nChild; c++) {
      const t = depth === 0 ? 0.42 + 0.58 * (c / nChild) + R.range(-0.04, 0.04) : R.range(0.25, 1.0);
      const idx = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
      const f = t * (pts.length - 1) - idx;
      const at = v3.lerp(pts[idx], pts[idx + 1], Math.min(1, f));
      const az = (c / nChild) * TAU + R.range(-0.5, 0.5) + depth * 1.3;
      const lift = depth === 0 ? R.range(0.15, 0.7) : R.range(-0.15, 0.65);
      const side = [Math.cos(az), lift, Math.sin(az)];
      const nd = v3.norm(v3.add(v3.mul(d, depth === 0 ? 0.15 : 0.55), side));
      const cl = length * (depth === 0 ? R.range(0.78, 1.0) : R.range(0.52, 0.72));
      const cr = (r0 + (r1 - r0) * t) * (depth === 0 ? 0.6 : 0.62);
      branch(at, nd, cl, cr, cr * 0.4, depth + 1);
    }
    // leader continues upward from the trunk
    if (depth === 0) branch(p, v3.norm([d[0] * 0.4, 1, d[2] * 0.4]), length * 0.86, r1 * 0.9, r1 * 0.25, 2);
  };
  branch(base, [0, 1, 0], 6.4, 0.52, 0.28, 0);

  // leaves in clumps along the twigs
  const proto = oakLeaf();
  const greens = [0x1f3412, 0x2a4016, 0x34481a, 0x22381a, 0x3e4a14];
  let n = 0;
  for (const tw of twigs) {
    const count = 26;
    for (let i = 0; i < count; i++) {
      const t = R.range(0.2, 1.05);
      const idx = Math.min(tw.pts.length - 2, Math.floor(Math.min(0.999, t) * (tw.pts.length - 1)));
      const at = v3.lerp(tw.pts[idx], tw.pts[idx + 1], Math.min(1, t * (tw.pts.length - 1) - idx));
      const p = v3.add(at, [R.gauss() * 0.09, R.gauss() * 0.07, R.gauss() * 0.09]);
      if (p[1] > OAK.height - 0.55 || p[1] < 3.2) continue;
      mesh.push().translate(p[0], p[1], p[2]).rotateY(R.f() * TAU).rotateZ(R.range(-0.9, 0.5)).rotateX(R.range(-0.7, 0.7)).scale(R.range(0.8, 1.35));
      mesh.append(proto);
      mesh.pop();
      const col = lin(R.pick(greens));
      for (let k = mesh.n - proto.n; k < mesh.n; k++) {
        mesh.col[k * 4] = Math.sqrt(col[0]) * 255; mesh.col[k * 4 + 1] = Math.sqrt(col[1]) * 255; mesh.col[k * 4 + 2] = Math.sqrt(col[2]) * 255;
        mesh.mat[k * 4] = M.LEAF; mesh.mat[k * 4 + 1] = 0.28; mesh.mat[k * 4 + 2] = 0; mesh.mat[k * 4 + 3] = n % 97;
      }
      if (n % 9 === 0) leaves.push(p);
      n++;
    }
  }
  // the topmost dead twigs, ending exactly where the streamer starts
  const apex = [OAK.x - 0.7, OAK.height, OAK.z + 0.3];
  mesh.use(M.BARK, lin(0x4a3a2a), 0.65, 4, 3);
  mesh.tube([[OAK.x - 0.2, 12.8, OAK.z], [OAK.x - 0.45, 14.6, OAK.z + 0.15], [OAK.x - 0.5, 16.1, OAK.z + 0.18], [apex[0], apex[1], apex[2]]], (t) => 0.09 * (1 - t) + 0.006, 7);
  mesh.tube([[OAK.x - 0.5, 16.1, OAK.z + 0.18], [OAK.x - 0.25, 16.8, OAK.z + 0.35], [OAK.x - 0.18, 17.3, OAK.z + 0.5]], (t) => 0.03 * (1 - t) + 0.005, 6);
  mesh.tube([[OAK.x - 0.45, 15.2, OAK.z + 0.15], [OAK.x - 1.0, 16.2, OAK.z - 0.15], [OAK.x - 1.25, 16.9, OAK.z - 0.2]], (t) => 0.034 * (1 - t) + 0.005, 6);

  // proxy foliage
  const pr = new Rand(9);
  proxy.use(M.LEAF, lin(0x223614), 0.6);
  for (const p of leaves) {
    if (!pr.chance(0.55)) continue;
    const s = 0.17;
    const a = [p[0] + pr.range(-s, s), p[1] + pr.range(-s, s), p[2] + pr.range(-s, s)];
    const b = [p[0] + pr.range(-s, s), p[1] + pr.range(-s, s), p[2] + pr.range(-s, s)];
    proxy.triangle(p, a, b);
  }
  // moss and roots at the foot
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.3;
    mesh.use(M.BARK, lin(0x3a2c1e), 0.6, 1, k);
    mesh.tube([[OAK.x + Math.cos(a) * 0.4, 0.4, OAK.z + Math.sin(a) * 0.4], [OAK.x + Math.cos(a) * 0.85, 0.1, OAK.z + Math.sin(a) * 0.85], [OAK.x + Math.cos(a + 0.15) * 1.35, -0.03, OAK.z + Math.sin(a + 0.15) * 1.35]], (t) => 0.17 * (1 - t) + 0.03, 8);
  }
  mesh.use(M.IRON, lin(0x1c1812), 0.4);
  const ringPts = [];
  for (let k = 0; k <= 40; k++) { const a = (k / 40) * TAU; ringPts.push([OAK.x + Math.cos(a) * 1.55, 0.03, OAK.z + Math.sin(a) * 1.55]); }
  mesh.tube(ringPts, 0.04, 6, false);
  return { twigs: twigs.filter((t) => t.end[1] > 14).map((t) => t.end).slice(0, 40) };
}
