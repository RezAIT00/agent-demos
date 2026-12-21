import * as THREE from 'three';
const C0 = new THREE.Color(), Yax = new THREE.Vector3(0, 1, 0);
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]], QS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// Bevelled box topology, computed once: 24 verts, 44 tris. Bevels share the face normals, so they shade round.
const BOX_IDX = (() => {
  const vs = [], I = []; for (const [a, sg] of FACES) { const ua = a === 0 ? 2 : 0, va = a === 1 ? 2 : 1; for (const [su, sv] of QS) { const p = [0, 0, 0], s = [0, 0, 0]; p[a] = sg; p[ua] = su * .8; p[va] = sv * .8; s[a] = sg; s[ua] = su; s[va] = sv; vs.push({ p: v3(...p), s, a, sg }); } }
  const tri = (a, b, c) => { const n = vs[b].p.clone().sub(vs[a].p).cross(vs[c].p.clone().sub(vs[a].p)), m = vs[a].p.clone().add(vs[b].p).add(vs[c].p); if (n.dot(m) > 0) I.push(a, b, c); else I.push(a, c, b); };
  for (let f = 0; f < 6; f++) { tri(f * 4, f * 4 + 1, f * 4 + 2); tri(f * 4, f * 4 + 2, f * 4 + 3); }
  const find = (a, s) => vs.findIndex(v => v.a === a && v.s[0] === s[0] && v.s[1] === s[1] && v.s[2] === s[2]);
  for (let w = 0; w < 3; w++) { const a = (w + 1) % 3, b = (w + 2) % 3; for (const x of [-1, 1]) for (const y of [-1, 1]) { const s1 = [0, 0, 0], s2 = [0, 0, 0]; s1[a] = s2[a] = x; s1[b] = s2[b] = y; s1[w] = -1; s2[w] = 1; const p = find(a, s1), q = find(a, s2), r = find(b, s1), t = find(b, s2); tri(p, q, t); tri(p, t, r); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(find(0, [x, y, z]), find(1, [x, y, z]), find(2, [x, y, z]));
  return I;
})();
export class Builder {
  constructor() { this.P = []; this.N = []; this.C = []; this.F = []; this.M = []; this.I = []; this.nv = 0; this.m = new THREE.Matrix4(); this.st = []; this.col = [.5, .5, .5]; this.mt = [1, .4, 0, .5]; this.bolts = []; }
  // colour, painted 0..1, rust 0..1, type (0 generic, 1 chequer deck, 2 helideck, 3 rubber/plastic)
  set(hex, paint = 1, rust = .35, type = 0, seed) { C0.set(hex); this.col = [C0.r, C0.g, C0.b]; this.mt = [paint, rust, type, seed ?? ((this.nv * .618) % 1)]; return this; }
  push(m) { this.st.push(this.m); this.m = this.m.clone().multiply(m); return this; }
  at(x, y, z, ry = 0, rx = 0, rz = 0) { return this.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); }
  pop() { this.m = this.st.pop(); return this; }
  vert(x, y, z, nx, ny, nz, u, v, hu, hv) {
    const e = this.m.elements; this.P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    this.N.push(e[0] * nx + e[4] * ny + e[8] * nz, e[1] * nx + e[5] * ny + e[9] * nz, e[2] * nx + e[6] * ny + e[10] * nz);
    this.C.push(this.col[0], this.col[1], this.col[2]); this.F.push(u, v, hu, hv); this.M.push(this.mt[0], this.mt[1], this.mt[2], this.mt[3]); return this.nv++;
  }
  box(cx, cy, cz, sx, sy, sz, b = .012) {
    const h = [sx / 2, sy / 2, sz / 2], s = this.nv, p = [0, 0, 0], n = [0, 0, 0]; b = Math.min(b, h[0] * .45, h[1] * .45, h[2] * .45);
    for (const [a, sg] of FACES) { const ua = a === 0 ? 2 : 0, va = a === 1 ? 2 : 1; for (const [su, sv] of QS) { p[a] = sg * h[a]; p[ua] = su * (h[ua] - b); p[va] = sv * (h[va] - b); n[0] = n[1] = n[2] = 0; n[a] = sg; this.vert(p[0] + cx, p[1] + cy, p[2] + cz, n[0], n[1], n[2], p[ua], p[va], h[ua], h[va]); } }
    for (const i of BOX_IDX) this.I.push(s + i); return this;
  }
  // box from min/max
  bb(x0, x1, y0, y1, z0, z1, b) { return this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, b); }
  lathe(prof, seg = 12) {
    let y0 = 1e9, y1 = -1e9, rm = 0; for (const [r, y] of prof) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); rm = Math.max(rm, r); } const my = (y0 + y1) / 2, hh = (y1 - y0) / 2 + 1e-4;
    for (let i = 0; i < prof.length - 1; i++) {
      const [ra, ya] = prof[i], [rb, yb] = prof[i + 1], dr = rb - ra, dy = yb - ya, l = Math.hypot(dr, dy); if (l < 1e-6) continue; const nr = dy / l, ny = -dr / l, s = this.nv, cap = Math.abs(ny) > .9;
      for (const [r, y] of [[ra, ya], [rb, yb]]) for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); if (cap) this.vert(r * c, y, r * q, nr * c, ny, nr * q, r, 0, rm, 1e3); else this.vert(r * c, y, r * q, nr * c, ny, nr * q, 0, y - my, 1e3, hh); }
      for (let j = 0; j < seg; j++) { const a = s + j, b = a + seg + 1; this.I.push(a, b, b + 1, a, b + 1, a + 1); }
    } return this;
  }
  static align(p0, p1, roll = 0) { const y = p1.clone().sub(p0).normalize(), ref = Math.abs(y.y) > .95 ? v3(1, 0, 0) : Yax, x = ref.clone().cross(y).normalize(), z = x.clone().cross(y); const m = new THREE.Matrix4().makeBasis(x, y, z); if (roll) m.multiply(new THREE.Matrix4().makeRotationY(roll)); return m.setPosition(p0); }
  cyl(p0, p1, r, seg, caps = true) { const l = p0.distanceTo(p1); if (l < 1e-5) return this; seg ||= r < .02 ? 5 : r < .05 ? 8 : r < .2 ? 12 : r < .8 ? 20 : 32; this.push(Builder.align(p0, p1)); const b = Math.min(r * .2, .012); this.lathe(caps ? [[0, 0], [r - b, 0], [r, b], [r, l - b], [r - b, l], [0, l]] : [[r, 0], [r, l]], seg); return this.pop(); }
  beam(p0, p1, w, h, type = 'I', t = .014, roll = 0) {
    const l = p0.distanceTo(p1); this.push(Builder.align(p0, p1, roll)); const y = l / 2;
    if (type === 'I') { this.box(0, y, h / 2 - t / 2, w, l, t, .003); this.box(0, y, -h / 2 + t / 2, w, l, t, .003); this.box(0, y, 0, t * .8, l, h - t * 2, .001); }
    else if (type === 'L') { this.box(0, y, -h / 2 + t / 2, w, l, t, .003); this.box(-w / 2 + t / 2, y, 0, t, l, h, .003); }
    else if (type === 'C') { this.box(0, y, -h / 2 + t / 2, w, l, t, .003); this.box(0, y, h / 2 - t / 2, w, l, t, .003); this.box(-w / 2 + t / 2, y, 0, t, l, h, .002); }
    else this.box(0, y, 0, w, l, h, t); return this.pop();
  }
  sweep(pts, r, seg = 8) {
    const n = pts.length, s = this.nv, T = v3(), N = v3(), Bn = v3(); let prev = null, len = 0;
    for (let i = 0; i < n; i++) { T.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); if (!prev) N.copy(Math.abs(T.y) > .9 ? v3(1, 0, 0) : Yax).cross(T).normalize(); else N.copy(prev).addScaledVector(T, -prev.dot(T)).normalize(); prev = N.clone(); Bn.crossVectors(T, N); if (i) len += pts[i].distanceTo(pts[i - 1]);
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), nx = N.x * c + Bn.x * q, ny = N.y * c + Bn.y * q, nz = N.z * c + Bn.z * q; this.vert(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r, nx, ny, nz, 0, 0, 1e3, 1e3); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = s + i * (seg + 1) + j, b = a + seg + 1; this.I.push(a, a + 1, b + 1, a, b + 1, b); } return this;
  }
  // pipe through points with rounded elbows, flanges at the straights
  pipe(pts, r, o = {}) {
    const bend = o.bend ?? r * 3, out = [pts[0].clone()], seg = o.seg || (r < .03 ? 6 : r < .1 ? 10 : 16);
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1].clone().sub(pts[i]), c = pts[i + 1].clone().sub(pts[i]), d = Math.min(bend, a.length() * .45, c.length() * .45); a.normalize().multiplyScalar(d).add(pts[i]); c.normalize().multiplyScalar(d).add(pts[i]); for (let k = 0; k <= 6; k++) { const t = k / 6, p = a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(pts[i], 2 * t * (1 - t)).addScaledVector(c, t * t); out.push(p); } }
    out.push(pts[pts.length - 1].clone()); this.sweep(out, r, seg);
    if (o.flange !== false && r > .035) for (let i = 0; i < pts.length - 1; i++) { const L = pts[i].distanceTo(pts[i + 1]), n = Math.floor(L / (o.every || 3.2)); for (let k = 1; k <= n; k++) this.flange(pts[i].clone().lerp(pts[i + 1], k / (n + 1)), pts[i + 1].clone().sub(pts[i]).normalize(), r); }
    return this;
  }
  flange(p, d, r) {
    const R = r * 1.75 + .02, t = Math.max(.018, r * .28); this.push(Builder.align(p.clone().addScaledVector(d, -t - .004), p.clone().addScaledVector(d, 1)));
    this.lathe([[r, 0], [R - .004, 0], [R, .004], [R, t], [r * 1.1, t]], 16); this.lathe([[r * 1.1, t + .008], [R, t + .008], [R, t * 2 + .004], [R - .004, t * 2 + .008], [r, t * 2 + .008]], 16);
    const n = r > .12 ? 10 : 6; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = (R + r * 1.05) / 2; this.bolt(Math.cos(a) * rr, t * 2 + .006, Math.sin(a) * rr, 0, 1, 0, Math.max(.012, r * .16)); this.bolt(Math.cos(a) * rr, 0, Math.sin(a) * rr, 0, -1, 0, Math.max(.012, r * .16)); } return this.pop();
  }
  bolt(x, y, z, nx, ny, nz, s = .018) { const p = v3(x, y, z).applyMatrix4(this.m), n = v3(nx, ny, nz).transformDirection(this.m); this.bolts.push(Builder.align(p, p.clone().add(n), this.bolts.length * 1.7).scale(v3(s, s, s))); return this; }
  boltRow(p0, p1, n, nr, s) { for (let i = 0; i < n; i++) { const p = p0.clone().lerp(p1, n === 1 ? .5 : i / (n - 1)); this.bolt(p.x, p.y, p.z, nr.x, nr.y, nr.z, s); } return this; }
  geometry() { const g = new THREE.BufferGeometry(), a = (n, d, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), k)); a('position', this.P, 3); a('normal', this.N, 3); a('color', this.C, 3); a('aFace', this.F, 4); a('aMat', this.M, 4); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
let boltGeo;
export function finish(b, scene, mat, { cast = true, bolts = true, boltCol = 0x6d6660 } = {}) {
  const out = []; if (b.nv) { const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); out.push(m); }
  if (bolts && b.bolts.length) { if (!boltGeo) { const q = new Builder(); q.set(boltCol, 0, .55); q.lathe([[1.7, 0], [1.7, .22], [0, .22]], 10); q.lathe([[1, .2], [1, 1.05], [.82, 1.2], [0, 1.2]], 6); boltGeo = q.geometry(); }
    const im = new THREE.InstancedMesh(boltGeo, mat, b.bolts.length); b.bolts.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.receiveShadow = true; im.castShadow = false; im.matrixAutoUpdate = false; scene.add(im); out.push(im); }
  return out;
}
