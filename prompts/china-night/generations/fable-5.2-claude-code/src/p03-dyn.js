// ───────────────────────── dynamic rigid bodies (train cars, boats, people, dragon…) ─────────────────────────
const DYNB = new BoxStore(8192);
class Rigid {
  constructor() { this.i0 = DYNB.n; this.n = 0; }
  box(cx, cy, cz, w, h, d, c, o) { DYNB.add(cx, cy, cz, w, h, d, c, o); this.n++; return this; }        // centre in body space
  bb(cx, y0, cz, w, h, d, c, o) { return this.box(cx, y0 + h / 2, cz, w, h, d, c, o); }
  done() { this.L = DYNB.m.slice(this.i0 * 16, (this.i0 + this.n) * 16); return this; }
  // position + yaw (+ optional pitch about body x, roll about z, uniform scale)
  place(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    // R = Ry * Rx * Rz
    const a00 = cy * cz + sy * sx * sz, a01 = -cy * sz + sy * sx * cz, a02 = sy * cx, a10 = cx * sz, a11 = cx * cz, a12 = -sx, a20 = -sy * cz + cy * sx * sz, a21 = sy * sz + cy * sx * cz, a22 = cy * cx;
    const L = this.L, m = DYNB.m; let k = this.i0 * 16;
    for (let i = 0, j = 0; i < this.n; i++, j += 16, k += 16) {
      for (let c = 0; c < 3; c++) { const lx = L[j + c * 4], ly = L[j + c * 4 + 1], lz = L[j + c * 4 + 2]; m[k + c * 4] = (a00 * lx + a01 * ly + a02 * lz) * s; m[k + c * 4 + 1] = (a10 * lx + a11 * ly + a12 * lz) * s; m[k + c * 4 + 2] = (a20 * lx + a21 * ly + a22 * lz) * s; }
      const lx = L[j + 12], ly = L[j + 13], lz = L[j + 14];
      m[k + 12] = x + (a00 * lx + a01 * ly + a02 * lz) * s; m[k + 13] = y + (a10 * lx + a11 * ly + a12 * lz) * s; m[k + 14] = z + (a20 * lx + a21 * ly + a22 * lz) * s;
    }
  }
}
// closed / open path sampler: pts [[x,y,z]...] evenly spaced; returns position + heading at u in [0,1)
function pathAt(pts, u, closed, out) {
  const n = pts.length, f = closed ? (((u % 1) + 1) % 1) * n : clamp(u, 0, 1) * (n - 1), i = Math.floor(f), t = f - i;
  const a = pts[closed ? i % n : Math.min(i, n - 1)], b = pts[closed ? (i + 1) % n : Math.min(i + 1, n - 1)];
  out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t;
  const dx = b[0] - a[0], dz = b[2] - a[2]; out[3] = (dx || dz) ? Math.atan2(dx, dz) : (out[3] || 0);
  return out;
}
// a little voxel person; returns a Rigid.  kind: 0 walker, 1 with lantern
function makePerson(shirt, pants, skin, extra) {
  const r = new Rigid();
  r.bb(0, 0, 0, 0.34, 0.34, 0.24, pants || col('#2b2f44'));
  r.bb(0, 0.34, 0, 0.40, 0.40, 0.26, shirt);
  r.bb(0, 0.74, 0, 0.28, 0.28, 0.28, skin || col('#e8b88a'));
  r.bb(0, 0.96, 0, 0.30, 0.10, 0.30, col('#1c1a20'));
  if (extra) extra(r);
  return r.done();
}
const PEOPLE = [];
// walker on a path.  laps: integer loops per 12 s for closed paths; for open paths ping-pong with `laps` round trips
function addWalker(pts, closed, laps, phase, opt = {}) {
  const shirt = opt.shirt || pick(CLOTH), r = makePerson(shirt, opt.pants, opt.skin, opt.extra);
  PEOPLE.push({ r, pts, closed, laps, phase, s: opt.s || 1, lg: opt.glow, gy: opt.gy || 0.6, off: opt.off || 0 });
}
const _pa = [0, 0, 0, 0];
UPD.push(t => {
  for (const p of PEOPLE) {
    let u = p.phase + p.laps * t / LOOP, ry;
    if (p.closed) { pathAt(p.pts, u, true, _pa); ry = _pa[3] + (p.laps < 0 ? Math.PI : 0); }
    else { const f = ((u % 1) + 1) % 1, tri = f < 0.5 ? f * 2 : 2 - f * 2; pathAt(p.pts, tri, false, _pa); ry = _pa[3] + (f < 0.5 ? 0 : Math.PI); }
    const bob = Math.abs(Math.sin((t * 4 + p.phase * 20) * Math.PI)) * 0.06;
    const ox = Math.cos(ry) * p.off, oz = -Math.sin(ry) * p.off;
    p.r.place(_pa[0] + ox, _pa[1] + bob, _pa[2] + oz, ry, p.s);
    if (p.lg !== undefined) dglowSet(p.lg, _pa[0] + ox + Math.sin(ry) * 0.3, _pa[1] + p.gy, _pa[2] + oz + Math.cos(ry) * 0.3);
  }
});
