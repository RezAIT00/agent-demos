// ---------------------------------------------------------------- gothic architecture kit
// A Frame is a position + yaw. Local axes: X along a wall, Y up, +Z out of its front face.
class Frame {
  constructor(x = 0, y = 0, z = 0, yaw = 0) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.m = M(x, y, z, yaw); }
  wx(lx, lz) { return this.x + this.c * lx + this.s * lz; }
  wz(lx, lz) { return this.z - this.s * lx + this.c * lz; }
  at(lx = 0, ly = 0, lz = 0, dyaw = 0) { return new Frame(this.wx(lx, lz), this.y + ly, this.wz(lx, lz), this.yaw + dyaw); }
  pt(lx = 0, ly = 0, lz = 0) { return V3(this.wx(lx, lz), this.y + ly, this.wz(lx, lz)); }
  dir(lx, ly, lz) { return V3(this.c * lx + this.s * lz, ly, -this.s * lx + this.c * lz); }
  mat(lx = 0, ly = 0, lz = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return sub(this.m, lx, ly, lz, ry, rx, rz, sx, sy, sz); }
  local(p) { const dx = p.x - this.x, dz = p.z - this.z; return V3(this.c * dx - this.s * dz, p.y - this.y, this.s * dx + this.c * dz); }
}
const F0 = new Frame();
// frame whose X axis runs from a to b, with +Z on the left-hand side of travel turned outward by 'flip'
function frameAlong(ax, az, bx, bz, y = 0) {
  const dx = bx - ax, dz = bz - az;
  const yaw = Math.atan2(-dz, dx);
  return { f: new Frame((ax + bx) / 2, y, (az + bz) / 2, yaw), len: Math.hypot(dx, dz) };
}

// ------------------------------------------------------------ walls
function wallSeg(W, f, o) {
  const { w, h, t = 1, openings = [], layer = L.ASHLAR, tint, detail = 0 } = o;
  const g = wallGeo(w, h, t, openings, { top: o.top });
  W.add(g, f.m, { layer, tint, detail, ao: o.ao });
  if (o.collide !== false) {
    const doors = openings.filter((p) => p.y <= 0.001 && p.type !== 'circle').sort((a, b) => a.x - b.x);
    let x = -w / 2;
    const hh = o.collH ?? h;
    for (const d of doors) {
      const l = d.x - d.w / 2;
      if (l - x > 0.05) W.fbox(f, (x + l) / 2, hh / 2, 0, (l - x) / 2, hh / 2, t / 2, 'stone');
      const clear = d.type === 'rect' ? d.h : d.jamb + d.rise * 0.45;
      if (hh - clear > 0.2) W.fbox(f, d.x, (clear + hh) / 2, 0, d.w / 2, (hh - clear) / 2, t / 2, 'stone');
      x = d.x + d.w / 2;
    }
    if (w / 2 - x > 0.05) W.fbox(f, (x + w / 2) / 2, hh / 2, 0, (w / 2 - x) / 2, hh / 2, t / 2, 'stone');
  }
}

// moulding that follows the jambs and arch of an opening on one face of a wall
function archMold(W, f, o) {
  const { x = 0, y = 0, w, jamb, rise, z = 0, width = 0.28, proj = 0.18, layer = L.DRESSED, face = 1, tint, detail = 0 } = o;
  const arch = archPts(w, rise, o.seg || 14);
  const path = [];
  if (o.jambs !== false && jamb > 0.01) path.push(V3(x - w / 2, y, z));
  for (const p of arch) path.push(V3(x + p.x, y + jamb + p.y, z));
  if (o.jambs !== false && jamb > 0.01) path.push(V3(x + w / 2, y, z));
  // u must point away from the opening, so back faces run the path the other way
  if (face < 0) path.reverse();
  const g = sweep(mouldProfile(width, proj), path, { up: V3(0, 0, face), caps: true });
  W.add(g, f.m, { layer, tint, detail });
  return path;
}
function barAlong(W, f, pts, bw, bd, o = {}) {
  const g = sweep(rectProfile(bw, bd), pts, { up: V3(0, 0, 1), caps: true });
  W.add(g, f.m, { layer: o.layer ?? L.DRESSED, tint: o.tint, detail: o.detail ?? 0, cast: o.cast });
}
const arcPath = (cx, cy, r, a0, a1, z, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i / n); return V3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z); });

function glassPane(W, f, outline, type, aspect, seed, broken, z = 0, circle = null) {
  const contour = outline.slice();
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (const p of contour) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
  const pos = [], uv = [], nrm = [];
  for (const face of faces) {
    let [a, b, c] = face.map((i) => contour[i]);
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) { const t = b; b = c; c = t; }
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, z); nrm.push(0, 0, 1);
      if (circle) uv.push((p.x - circle.x) / (2 * circle.r) + 0.5, (p.y - circle.y) / (2 * circle.r) + 0.5);
      else uv.push((p.x - minx) / (maxx - minx), (p.y - miny) / (maxy - miny));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  W.add(g, f.m, { material: W.glassMat, extra: { aGlass: { size: 4, value: [type, aspect, seed, broken] } }, cast: false, group: 'glass' });
}

// a complete gothic window: mouldings on both faces, sill, hood mould, tracery and glass
function windowUnit(W, f, o) {
  const { x = 0, y, w, jamb, rise, t = 1, lights = w > 1.6 ? 2 : 1, glass = 'lancet', broken = 0, seed = 1, detail = 0 } = o;
  const faces = o.faces || [1, -1];
  for (const s of faces) {
    archMold(W, f, { x, y, w, jamb, rise, z: (s * t) / 2, face: s, width: o.mw ?? clamp(w * 0.12, 0.16, 0.34), proj: o.proj ?? 0.16, detail });
    if (o.hood !== false && s === 1) {
      const hw = w + 2 * (o.mw ?? clamp(w * 0.12, 0.16, 0.34)) + 0.05;
      archMold(W, f, { x, y: y + jamb, w: hw, jamb: 0, rise: rise * (hw / w) * 0.96, z: t / 2, face: 1, width: 0.12, proj: 0.28, jambs: false, detail: Math.max(detail, 1) });
      for (const side of [-1, 1]) W.add(chamferBox(0.24, 0.22, 0.30, 0.07), f.mat(x + side * (hw / 2 + 0.06), y + jamb - 0.06, t / 2 + 0.1), { layer: L.DRESSED, detail: 2 });
    }
    // weathered sill
    const sw = w + 0.55;
    const sill = extrudeXY([[0, 0], [0.42, 0], [0.42, 0.10], [0, 0.30]], sw, 0.02);
    W.add(sill, f.mat(x, y - 0.24, (s * t) / 2 - s * 0.05, s > 0 ? -PI / 2 : PI / 2), { layer: L.DRESSED, detail });
  }
  const spring = y + jamb;
  if (o.tracery !== false && w > 0.9) {
    const bw = clamp(w * 0.045, 0.07, 0.16), bd = Math.min(0.22, t * 0.45);
    const lw = w / lights;
    for (let i = 1; i < lights; i++) {
      const lx = x - w / 2 + i * lw;
      barAlong(W, f, [V3(lx, y, 0), V3(lx, spring + (lights > 1 ? rise * 0.12 : 0), 0)], bw, bd, { detail });
    }
    if (lights > 1) {
      for (let i = 0; i < lights; i++) {
        const cx = x - w / 2 + (i + 0.5) * lw;
        const pts = archPts(lw, lw * 0.82, 8).map((p) => V3(cx + p.x, spring - lw * 0.25 + p.y, 0));
        barAlong(W, f, pts, bw * 0.8, bd * 0.85, { detail: Math.max(detail, 1) });
        // cusps
        for (const sd of [-1, 1]) barAlong(W, f, arcPath(cx + sd * lw * 0.30, spring - lw * 0.04, lw * 0.18, sd > 0 ? PI * 0.62 : PI * 0.38, sd > 0 ? PI * 1.3 : -PI * 0.3, 0, 8), bw * 0.5, bd * 0.6, { detail: 2 });
      }
      const cr = Math.min(w * 0.2, rise * 0.3);
      const cy = spring + rise * 0.46;
      barAlong(W, f, arcPath(x, cy, cr, 0, TAU, 0, 20), bw * 0.85, bd * 0.9, { detail });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + PI / 4;
        barAlong(W, f, arcPath(x + Math.cos(a) * cr * 0.5, cy + Math.sin(a) * cr * 0.5, cr * 0.42, a - 1.9, a + 1.9, 0, 8), bw * 0.45, bd * 0.55, { detail: 2 });
      }
    }
    // saddle bars
    for (let yy = y + 1.2; yy < spring - 0.3; yy += 1.25) barAlong(W, f, [V3(x - w / 2, yy, 0), V3(x + w / 2, yy, 0)], 0.045, 0.07, { layer: L.IRON, detail: 2, cast: true });
  }
  if (glass) {
    const type = glass === 'plain' ? 2 : 1;
    glassPane(W, f, openingOutline({ x, y, w, jamb, rise }, 12), type, (jamb + rise) / w, seed, broken, 0.012);
  }
}

function roseWindow(W, f, o) {
  const { x = 0, y, r, t = 1.4, broken = 0.05, seed = 2 } = o;
  const faces = o.faces || [1, -1];
  for (const s of faces) {
    const ringOrder = (rad, wd, pj) => {
      const path = arcPath(x, y, rad, 0, TAU, (s * t) / 2, 56).slice(0, -1);
      if (s > 0) path.reverse();
      W.add(sweep(mouldProfile(wd, pj), path, { up: V3(0, 0, s), closed: true }), f.m, { layer: L.DRESSED });
    };
    ringOrder(r, 0.42, 0.26);
    ringOrder(r + 0.52, 0.30, 0.38);
    ringOrder(r + 0.92, 0.20, 0.18);
  }
  const bar = (pts, w_, d_, det = 0) => barAlong(W, f, pts, w_, d_, { detail: det });
  bar(arcPath(x, y, r * 0.2, 0, TAU, 0, 28), 0.16, 0.34);
  bar(arcPath(x, y, r * 0.62, 0, TAU, 0, 48), 0.16, 0.34);
  bar(arcPath(x, y, r * 0.90, 0, TAU, 0, 56), 0.14, 0.32);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    bar([V3(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, 0), V3(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, 0)], 0.13, 0.3);
    // petal heads
    const am = a + TAU / 24, half = TAU / 24;
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12 * 2 - 1;
      const ang = am + u * half;
      const rr = r * (0.62 - 0.17 * Math.pow(Math.abs(u), 1.6));
      pts.push(V3(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, 0));
    }
    bar(pts, 0.09, 0.24, 1);
    bar([V3(x + Math.cos(am) * r * 0.62, y + Math.sin(am) * r * 0.62, 0), V3(x + Math.cos(am) * r * 0.90, y + Math.sin(am) * r * 0.90, 0)], 0.07, 0.2, 1);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    bar(arcPath(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76, r * 0.092, 0, TAU, 0, 14), 0.065, 0.18, 1);
  }
  glassPane(W, f, openingOutline({ type: 'circle', x, y, r }), 0, 1, seed, broken, 0.012, { x, y, r });
}

// ------------------------------------------------------------ parapets
const merlonGeo = () => lib('merlon', () => {
  const parts = [
    { g: chamferBox(1, 1, 1, 0.05, 0.02, new RNG(41)), m: M(0, 0.5, 0), layer: L.ASHLAR },
    { g: extrudeXY([[-0.62, 0], [0.62, 0], [0.62, 0.10], [0, 0.30], [-0.62, 0.10]], 1.10, 0.02), m: M(0, 1.0, 0, PI / 2), layer: L.DRESSED },
  ];
  return mergeParts(parts);
});
const loopGeo = () => lib('loop', () => mergeParts([
  { g: box(0.10, 0.62, 0.04, 0.005), layer: L.IRON, tint: [0.06, 0.06, 0.06] },
  { g: box(0.34, 0.09, 0.04, 0.005), layer: L.IRON, tint: [0.06, 0.06, 0.06] },
]));

// merlons + parapet wall between two points; 'out' is the outward horizontal direction
function crenels(W, a, b, o = {}) {
  const { out = V3(0, 0, 1), mw = 1.15, gw = 0.85, mh = 1.15, th = 0.55, sill = 1.0, damage = 0.06, rng = new RNG(17), layer = L.ASHLAR, collide = true } = o;
  const d = V3().subVectors(b, a); const len = d.length(); if (len < 0.2) return;
  const yaw = Math.atan2(-d.z, d.x);
  const mid = V3().addVectors(a, b).multiplyScalar(0.5);
  if (sill > 0) {
    W.add(chamferBox(len, sill, th, 0.05), M(mid.x, mid.y + sill / 2, mid.z, yaw, 0, Math.atan2(d.y, Math.hypot(d.x, d.z))), { layer });
    W.add(chamferBox(len, 0.14, th + 0.18, 0.045), M(mid.x, mid.y + sill + 0.02, mid.z, yaw, 0, Math.atan2(d.y, Math.hypot(d.x, d.z))), { layer: L.DRESSED, detail: 1 });
    if (collide) W.box(mid.x, mid.y + (sill + mh * 0.6) / 2, mid.z, len / 2, (sill + mh * 0.6) / 2, th / 2, yaw, 'stone');
  }
  const n = Math.max(1, Math.round((len + gw) / (mw + gw)));
  const step = len / n;
  const realW = step * (mw / (mw + gw));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = V3().lerpVectors(a, b, t);
    const roll = rng.next();
    if (roll < damage) continue;
    const broken = roll < damage * 2.4;
    const h = broken ? mh * rng.range(0.3, 0.7) : mh * rng.range(0.96, 1.05);
    W.inst('merlon', merlonGeo(), M(p.x, p.y + sill, p.z, yaw + rng.jitter(0.025), 0, broken ? rng.jitter(0.09) : 0, realW, h, th * 1.02), { color: tintRand(rng, 1, 0.16), detail: 0 });
    if (!broken && i % 2 === 0) W.inst('loop', loopGeo(), M(p.x + out.x * (th / 2 + 0.015), p.y + sill + h * 0.5, p.z + out.z * (th / 2 + 0.015), yaw), { detail: 2, cast: false });
  }
}

const corbelGeo = () => lib('corbel', () => {
  const g = extrudeXY([[0, 0], [0, -1.0], [0.18, -0.98], [0.30, -0.74], [0.52, -0.66], [0.62, -0.42], [0.86, -0.34], [1.0, -0.12], [1.0, 0]], 1.0, 0.05);
  g.rotateY(-PI / 2); // profile now runs out along +Z
  return mergeParts([{ g, layer: L.DRESSED }]);
});
function corbelRow(W, a, b, out, o = {}) {
  const { spacing = 1.1, proj = 0.55, height = 0.8, width = 0.38, rng = new RNG(23), detail = 1 } = o;
  const d = V3().subVectors(b, a); const len = d.length();
  const n = Math.max(1, Math.floor(len / spacing));
  const yaw = Math.atan2(out.x, out.z);
  for (let i = 0; i <= n; i++) {
    const p = V3().lerpVectors(a, b, (i + 0.0) / n);
    W.inst('corbel', corbelGeo(), M(p.x, p.y + rng.jitter(0.015), p.z, yaw, 0, 0, width, height * rng.range(0.95, 1.05), proj), { color: tintRand(rng, 1, 0.14), detail, far: detail === 0 ? 0 : 420 });
  }
}

// projecting gallery on corbels with murder holes and its own parapet
function machicolation(W, a, b, out, o = {}) {
  const rng = o.rng || new RNG(31);
  const proj = o.proj ?? 0.85, spacing = o.spacing ?? 1.25;
  corbelRow(W, a, b, out, { spacing, proj, height: 1.25, width: 0.42, rng, detail: 0 });
  const d = V3().subVectors(b, a); const len = d.length();
  const n = Math.max(1, Math.floor(len / spacing));
  const f = frameAlong(a.x, a.z, b.x, b.z, a.y).f;
  const sign = f.dir(0, 0, 1).dot(out) > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const cx = -len / 2 + (i + 0.5) * (len / n);
    const w = len / n - 0.4;
    archMold(W, f, { x: cx, y: -0.42, w, jamb: 0, rise: w * 0.62, z: sign * (proj - 0.06), width: 0.14, proj: 0.1, face: sign, jambs: false, detail: 2 });
    W.add(box(len / n + 0.02, 0.42, 0.2, 0.03), f.mat(cx, 0.3, sign * (proj - 0.1)), { layer: L.DRESSED, detail: 0 });
  }
  const up = V3(0, 0.5, 0);
  const o2 = V3().copy(out).multiplyScalar(proj - 0.2);
  crenels(W, V3().copy(a).add(o2).add(up), V3().copy(b).add(o2).add(up), Object.assign({ out, sill: 0.95, rng, collide: false }, o.crenel || {}));
}

function stringCourse(W, a, b, out, o = {}) {
  const s = o.size ?? 0.3;
  const d = V3().subVectors(b, a); const len = d.length();
  const f = frameAlong(a.x, a.z, b.x, b.z, a.y).f;
  const sign = f.dir(0, 0, 1).dot(out) > 0 ? 1 : -1;
  const g = extrudeXY([[0, -s * 0.55], [s * 0.35, -s * 0.5], [s * 0.55, -s * 0.12], [s, 0], [s, s * 0.2], [0, s * 0.55]], len, 0.015);
  W.add(g, f.mat(0, 0, 0, sign > 0 ? -PI / 2 : PI / 2), { layer: L.DRESSED, detail: o.detail ?? 0, tint: o.tint });
}

// ------------------------------------------------------------ pinnacles, buttresses
const octa = () => lib('octa', () => {
  const T = new Tris();
  const v = [V3(1, 0, 0), V3(-1, 0, 0), V3(0, 1, 0), V3(0, -1, 0), V3(0, 0, 1), V3(0, 0, -1)];
  for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) T.tri(v[x], v[y], v[z], V3().add(v[x]).add(v[y]).add(v[z]));
  return T.geo();
});
const crocketGeo = () => lib('crocket', () => {
  const stem = tube([V3(0, 0, 0), V3(0, 0.34, 0.22), V3(0, 0.66, 0.54), V3(0, 0.48, 0.76)], [0.20, 0.16, 0.13, 0.05], 4, { caps: false });
  return mergeParts([
    { g: stem, layer: L.DRESSED },
    { g: octa(), m: M(0, 0.56, 0.68, 0.7, 0.4, 0.2, 0.25, 0.2, 0.2), layer: L.DRESSED },
    { g: octa(), m: M(0.15, 0.38, 0.33, 0.6, 0, 0.4, 0.14, 0.2, 0.12), layer: L.DRESSED },
    { g: octa(), m: M(-0.15, 0.38, 0.33, -0.6, 0, -0.4, 0.14, 0.2, 0.12), layer: L.DRESSED },
  ]);
});
const budGeo = () => lib('budleaf', () => mergeParts([{ g: octa(), m: M(0, 0.4, 0.46, 0.3, 0.6, 0, 0.2, 0.34, 0.5), layer: L.DRESSED }]));
const finialGeo = () => lib('finial', () => {
  const neck = lathe([[0.001, 0], [0.18, 0], [0.12, 0.12], [0.09, 0.30], [0.22, 0.38], [0.24, 0.46], [0.10, 0.54], [0.07, 0.72], [0.001, 1.0]], 8, { smooth: false });
  const parts = [{ g: neck, layer: L.DRESSED }];
  for (let k = 0; k < 4; k++) parts.push({ g: budGeo(), m: sub(M(0, 0.40, 0, (k * PI) / 2), 0, 0, 0.08, 0, 0.3, 0, 0.46), layer: L.DRESSED });
  return mergeParts(parts);
});
function crocketLine(W, a, b, outward, count, size, rng, detail = 2) {
  const d = V3().subVectors(b, a).normalize();
  const o = V3().copy(outward).addScaledVector(d, -outward.dot(d)).normalize();
  const x = V3().crossVectors(d, o).normalize();
  const basis = new THREE.Matrix4().makeBasis(x, d, o);
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);
  for (let i = 1; i <= count; i++) {
    const p = V3().lerpVectors(a, b, i / (count + 1));
    const s = size * rng.range(0.85, 1.15) * (1 - (i / (count + 1)) * 0.35);
    W.inst('crocket', crocketGeo(), new THREE.Matrix4().compose(p, q, V3(s, s, s)), { color: tintRand(rng, 1, 0.12), detail, cast: detail < 2 });
  }
}
function pinnacle(W, f, o = {}) {
  const s = o.s ?? 0.8, h = o.h ?? 4, rng = o.rng || new RNG(Math.floor((f.x * 13 + f.z * 7) * 10) | 1);
  const shaft = h * (o.shaft ?? 0.34);
  const detail = o.detail ?? 0;
  W.add(chamferBox(s, shaft, s, s * 0.09), f.mat(0, shaft / 2, 0), { layer: L.DRESSED, detail });
  W.add(chamferBox(s * 1.22, s * 0.16, s * 1.22, s * 0.05), f.mat(0, 0.06, 0), { layer: L.DRESSED, detail: 1 });
  for (let k = 0; k < 4; k++) {
    const g = f.at(0, 0, 0, (k * PI) / 2);
    W.add(box(s * 0.34, shaft * 0.62, 0.04, 0.01), g.mat(0, shaft * 0.45, s / 2 + 0.005), { layer: L.DRESSED, tint: [0.45, 0.44, 0.43], detail: 2 });
    archMold(W, g, { y: shaft * 0.14, w: s * 0.42, jamb: shaft * 0.5, rise: s * 0.34, z: s / 2 + 0.02, width: s * 0.07, proj: s * 0.07, detail: 2, seg: 6 });
    const gab = extrudeXY([[-s * 0.62, 0], [s * 0.62, 0], [0, s * 1.15]], s * 0.16, 0.015);
    W.add(gab, g.mat(0, shaft - s * 0.06, s * 0.5), { layer: L.DRESSED, detail: detail || 1 });
    W.inst('finial', finialGeo(), g.mat(0, shaft + s * 1.04, s * 0.52, 0, 0, 0, s * 0.45), { detail: 2 });
  }
  const sh = h - shaft;
  W.add(prism(4, s * 0.60, s * 0.045, sh, { noBottom: true }), f.mat(0, shaft, 0), { layer: L.DRESSED, detail });
  const nc = Math.max(2, Math.floor(sh / (s * 0.55)));
  for (let k = 0; k < 4; k++) {
    const g = f.at(0, 0, 0, (k * PI) / 2);
    const a = g.pt(s * 0.40, shaft + 0.05, s * 0.40), b = g.pt(s * 0.035, h, s * 0.035);
    crocketLine(W, a, b, g.dir(1, 0.2, 1), Math.min(nc, 7), s * 0.30, rng, 2);
  }
  W.inst('finial', finialGeo(), f.mat(0, h - 0.05, 0, 0, 0, 0, s * 0.85), { detail: 1 });
}

// stepped buttress; f at the foot of the wall face, +Z outward
function buttress(W, f, o) {
  const { w = 1.4, d = 2.2, h = 16, stages = 3, layer = L.ASHLAR, cap = true, collide = true } = o;
  W.add(chamferBox(w + 0.5, 0.9, d + 0.35, 0.12), f.mat(0, 0.45, (d + 0.35) / 2 - 0.05), { layer: L.BLOCKS });
  let y = 0;
  for (let k = 0; k < stages; k++) {
    const sh = h / stages;
    const dk = d * (1 - k * (0.62 / stages)), wk = w * (1 - k * 0.07);
    const slope = (d * 0.62) / stages;
    const body = sh - slope * 0.9;
    W.add(chamferBox(wk, body, dk, 0.07), f.mat(0, y + body / 2, dk / 2 - 0.04), { layer });
    const next = k === stages - 1 ? dk * 0.25 : d * (1 - (k + 1) * (0.62 / stages));
    const wg = extrudeXY([[0, 0], [dk + 0.12, 0], [dk + 0.12, 0.16], [next - 0.02, slope * 0.9 + 0.12], [0, slope * 0.9 + 0.12]], wk + 0.14, 0.025);
    W.add(wg, f.mat(0, y + body - 0.02, -0.04, -PI / 2), { layer: L.DRESSED });
    y += sh;
  }
  if (cap) pinnacle(W, f.at(0, h - 0.15, d * 0.22), { s: w * 0.55, h: o.pinH ?? w * 3.2 });
  if (collide) W.fbox(f, 0, h / 2, d / 2, w / 2, h / 2, d / 2, 'stone');
}

// flying buttress: from the head of a pier (a) up to the wall (b), arch beneath
function flyingButtress(W, a, b, o = {}) {
  const t = o.t ?? 0.8;
  const { f, len } = frameAlong(a.x, a.z, b.x, b.z, 0);
  const x0 = -len / 2, x1 = len / 2;
  const ya = a.y, yb = b.y;
  const th = o.depth ?? 1.1;
  const steep = yb - ya > th * 4.0;
  const springY = ya - th * (steep ? 3.4 : 2.6), crownY = yb - th * 1.35;
  const pts = [[x0, springY]];
  const n = 14;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    if (steep) pts.push([x0 + (x1 - x0) * u, lerp(springY, crownY, u) + th * 1.7 * 4 * u * (1 - u)]);
    else {
      // a shallow flyer takes the full quarter ellipse from pier to wall
      const ang = (u * PI) / 2;
      pts.push([x0 + (x1 - x0) * (1 - Math.cos(ang)), springY + (crownY - springY) * Math.sin(ang)]);
    }
  }
  pts.push([x1, yb], [x0, ya]);
  W.add(extrudeXY(pts, t, 0.04), f.m, { layer: L.ASHLAR });
  const cop = [V3(x0 - 0.15, ya + 0.12, 0), V3(x1, yb + 0.12, 0)];
  const prof = [[-0.12, -t * 0.72], [0.10, -t * 0.72], [0.26, 0], [0.10, t * 0.72], [-0.12, t * 0.72]];
  const sgn = V3().crossVectors(V3(0, 0, 1), V3().subVectors(cop[1], cop[0])).y > 0 ? 1 : -1;
  W.add(sweep(prof.map(([u, v]) => [u * sgn, v]), cop, { up: V3(0, 0, 1) }), f.m, { layer: L.DRESSED });
  // moulded rib under the arch
  const soffit = pts.slice(0, n + 1).map(([x, y]) => V3(x, y, 0));
  W.add(sweep(rectProfile(0.18, t + 0.22), soffit, { up: V3(0, 0, 1) }), f.m, { layer: L.DRESSED, detail: 1 });
  const rng = o.rng || new RNG(Math.floor(len * 97));
  crocketLine(W, f.pt(x0 + 0.3, ya + 0.38, 0), f.pt(x1 - 0.3, yb + 0.38, 0), V3(0, 1, 0), Math.floor(len / 1.3), 0.42, rng, 1);
}

// ------------------------------------------------------------ columns, vaults
function column(W, f, o = {}) {
  const { h = 10, r = 0.7, shafts = 8, layer = L.DRESSED, capital = true, collide = true, tint, detail = 0 } = o;
  const bh = r * 1.2, ch = capital ? r * 1.5 : 0;
  const sides = 8;
  W.add(lathe([[0, 0], [r * 1.85, 0], [r * 1.85, bh * 0.35], [r * 1.62, bh * 0.45], [r * 1.72, bh * 0.62], [r * 1.5, bh * 0.76], [r * 1.38, bh], [0, bh]], sides, { smooth: false }), f.m, { layer, tint, detail });
  const sh = h - bh - ch;
  W.add(cylinder(r * (shafts ? 0.92 : 1.0), sh, shafts ? 10 : 18), f.mat(0, bh, 0), { layer, tint, detail });
  for (let i = 0; i < shafts; i++) {
    const a = (i / shafts) * TAU + PI / shafts;
    const sr = r * (i % 2 ? 0.20 : 0.30);
    W.add(lathe([[sr, 0], [sr, sh]], 8, { smooth: true }), f.mat(Math.cos(a) * r * 1.02, bh, Math.sin(a) * r * 1.02), { layer, tint, detail });
    W.add(lathe([[sr, 0], [sr * 1.5, 0.05], [sr, 0.16]], 8), f.mat(Math.cos(a) * r * 1.02, bh + sh * 0.55, Math.sin(a) * r * 1.02), { layer, tint, detail: 2 });
  }
  if (capital) {
    W.add(lathe([[0, 0], [r * 1.24, 0], [r * 1.34, ch * 0.10], [r * 1.18, ch * 0.18], [r * 1.30, ch * 0.45], [r * 1.78, ch * 0.74], [r * 1.9, ch * 0.78], [r * 1.9, ch], [0, ch]], sides, { smooth: false }), f.mat(0, bh + sh, 0), { layer, tint, detail });
    const rng = new RNG(Math.floor(f.x * 31 + f.z * 17 + h));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      W.inst('crocket', crocketGeo(), f.mat(Math.cos(a) * r * 1.2, bh + sh + ch * 0.30, Math.sin(a) * r * 1.2, PI / 2 - a, 0, 0, r * (i % 2 ? 0.42 : 0.56)), { color: tintRand(rng, 1, 0.1), detail: 2, cast: false });
    }
  }
  if (collide) W.cyl(f.x, f.z, r * 1.5, f.y, f.y + h, 'stone');
}

const pointedProfile = (a, k = 1.55) => Math.sqrt(Math.max(k * k - (k - 1 + a) ** 2, 0)) / Math.sqrt(k * k - (k - 1) ** 2);

// quadripartite rib vault over a w x d bay centred on f; springing at f.y + spring
function groinVault(W, f, o) {
  const { w, d, spring, rise, layer = L.STATUE, ribR = 0.17, web = true, boss = true, tint = [0.82, 0.8, 0.78], detail = 0, damage = 0 } = o;
  const N = 14;
  const heightAt = (u, v) => spring + rise * pointedProfile(Math.min(Math.abs(u), Math.abs(v)));
  const rng = new RNG(Math.floor(Math.abs(f.x * 71 + f.z * 13)) + 5);
  if (web) {
    const T = new Tris();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const u0 = (i / N) * 2 - 1, u1 = ((i + 1) / N) * 2 - 1, v0 = (j / N) * 2 - 1, v1 = ((j + 1) / N) * 2 - 1;
      if (damage > 0 && fbm3(u0 * 1.7 + f.x, v0 * 1.7 + f.z, 0.3, 3) > 0.62 - damage) continue;
      const P = (u, v) => V3((u * w) / 2, heightAt(u, v), (v * d) / 2);
      const a = P(u0, v0), b = P(u1, v0), c = P(u1, v1), e = P(u0, v1);
      const down = V3(0, -1, 0);
      // split along the groin so the crease stays sharp
      if ((u0 + u1) * (v0 + v1) >= 0) { T.tri(a, b, c, down); T.tri(a, c, e, down); } else { T.tri(a, b, e, down); T.tri(b, c, e, down); }
    }
    if (T.p.length) W.add(T.geo(), f.m, { layer, tint, detail, ao: 0.92 });
  }
  const rib = (uv, r) => {
    const pts = uv.map(([u, v]) => V3((u * w) / 2, heightAt(u, v) - r * 0.4, (v * d) / 2));
    W.add(tube(pts, r, 6, { caps: false }), f.m, { layer: L.DRESSED, detail });
  };
  const line = (a, b, n = 16) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
  rib(line([-1, -1], [1, 1], 20), ribR);
  rib(line([-1, 1], [1, -1], 20), ribR);
  rib(line([-1, -1], [1, -1]), ribR * 1.35);
  rib(line([-1, 1], [1, 1]), ribR * 1.35);
  rib(line([-1, -1], [-1, 1]), ribR * 1.1);
  rib(line([1, -1], [1, 1]), ribR * 1.1);
  rib(line([0, -1], [0, 1]), ribR * 0.6);
  rib(line([-1, 0], [1, 0]), ribR * 0.6);
  if (boss) {
    W.add(lathe([[0, -0.55], [0.12, -0.5], [0.2, -0.38], [0.12, -0.26], [0.42, -0.14], [0.48, -0.02], [0.2, 0.08], [0, 0.1]], 10, { smooth: false }), f.mat(0, spring + rise - 0.05, 0), { layer: L.DRESSED, detail: 1 });
    for (let i = 0; i < 6; i++) W.inst('crocket', crocketGeo(), f.mat(Math.cos((i / 6) * TAU) * 0.3, spring + rise - 0.2, Math.sin((i / 6) * TAU) * 0.3, PI / 2 - (i / 6) * TAU, PI * 0.6, 0, 0.36), { detail: 2, cast: false });
  }
}

// fan vault over a square-ish bay: four trumpets of ribs rising from the corners
function fanVault(W, f, o) {
  const { w, d, spring, rise, layer = L.DRESSED, tint = [0.9, 0.88, 0.84] } = o;
  const R = Math.min(w, d) / 2;
  const curve = (t) => rise * Math.pow(Math.sin((clamp(t, 0, 1) * PI) / 2), 0.62);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const NA = 12, NR = 8;
  for (const [sx, sz] of corners) {
    const T = new Tris();
    const P = (a, t) => {
      // the fan reaches the bay's midlines
      const reach = Math.min((w / 2) / Math.max(Math.cos(a), 1e-3), (d / 2) / Math.max(Math.sin(a), 1e-3), R * 1.22);
      const rr = reach * t;
      return V3((sx * w) / 2 - sx * rr * Math.cos(a), spring + curve((rr) / (R * 1.22)), (sz * d) / 2 - sz * rr * Math.sin(a));
    };
    for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) {
      const a0 = (i / NA) * (PI / 2), a1 = ((i + 1) / NA) * (PI / 2);
      T.quad(P(a0, j / NR), P(a1, j / NR), P(a1, (j + 1) / NR), P(a0, (j + 1) / NR), V3(0, -1, 0));
    }
    W.add(T.geo(), f.m, { layer, tint, ao: 0.9 });
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * (PI / 2);
      const pts = Array.from({ length: 10 }, (_, j) => { const p = P(a, j / 9); p.y -= 0.035; return p; });
      W.add(tube(pts, k % 3 === 0 ? 0.085 : 0.052, 5, { caps: false }), f.m, { layer: L.DRESSED, detail: 1 });
    }
    for (const t of [0.55, 0.98]) {
      const pts = Array.from({ length: 13 }, (_, i) => { const p = P((i / 12) * (PI / 2), t); p.y -= 0.03; return p; });
      W.add(tube(pts, 0.055, 5, { caps: false }), f.m, { layer: L.DRESSED, detail: 1 });
    }
  }
  // the level panel between the fans, with a pendant boss
  W.add(box(w * 0.99, 0.12, d * 0.99, 0.01), f.mat(0, spring + rise + 0.12, 0), { layer, tint: [0.7, 0.68, 0.66], cast: true });
  W.add(lathe([[0, -0.62], [0.09, -0.55], [0.2, -0.36], [0.1, -0.24], [0.34, -0.08], [0.2, 0.06], [0, 0.08]], 8, { smooth: false }), f.mat(0, spring + rise, 0), { layer: L.DRESSED, detail: 1 });
}

// ------------------------------------------------------------ roofs
const slateGeo = () => lib('slate', () => {
  // five faces are enough: the underside always lies against the roof
  const T = new Tris();
  const A = V3(-0.5, -0.5, 0.5), B = V3(0.5, -0.5, 0.5), C = V3(0.5, 0.5, 0.5), D = V3(-0.5, 0.5, 0.5);
  const a = V3(-0.54, -0.56, -0.5), b = V3(0.54, -0.56, -0.5), c = V3(0.54, 0.53, -0.5), d = V3(-0.54, 0.53, -0.5);
  T.quad(A, B, C, D, V3(0, 0, 1));
  T.quad(A, B, b, a, V3(0, -1, 0.3)); T.quad(B, C, c, b, V3(1, 0, 0.3)); T.quad(C, D, d, c, V3(0, 1, 0.3)); T.quad(D, A, a, d, V3(-1, 0, 0.3));
  return mergeParts([{ g: T.geo(), layer: L.SLATE }]);
});
function coneRoof(W, f, o) {
  const { r, h, sides = 24, damage = 0, rng = new RNG(Math.floor(Math.abs(f.x * 91 + f.z * 7)) + 3), finial = true } = o;
  const flare = 1.12;
  const radiusAt = (t) => r * (1 - t) * (1 + (flare - 1) * Math.pow(1 - t, 4));
  const prof = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push([Math.max(radiusAt(t), 0.03), t * h]); }
  const gapA = rng.range(0, TAU);
  if (damage > 0.35) {
    // a torn sector exposes the rafters
    const arc = TAU - damage * 2.6;
    W.add(lathe(prof, sides, { arc, start: gapA, smooth: true }), f.m, { layer: L.SLATE, tint: [0.7, 0.72, 0.78] });
    for (let a = gapA + arc; a <= gapA + TAU; a += 0.34) {
      const top = V3(Math.cos(a) * 0.1, h * 0.97, Math.sin(a) * 0.1);
      const cut = rng.range(0.0, 0.4);
      const bot = V3(Math.cos(a) * radiusAt(cut), cut * h, Math.sin(a) * radiusAt(cut));
      W.add(box(0.18, 1, 0.2, 0.03), new THREE.Matrix4().multiplyMatrices(f.m, MAlong(bot, top, 1, 1, 1)), { layer: L.WOOD, tint: [0.5, 0.45, 0.4] });
    }
    for (const t of [0.22, 0.47, 0.7]) {
      const pts = Array.from({ length: 14 }, (_, i) => { const a = gapA + arc + (i / 13) * (TAU - arc); return V3(Math.cos(a) * radiusAt(t), t * h, Math.sin(a) * radiusAt(t)); });
      W.add(tube(pts, 0.09, 4), f.m, { layer: L.WOOD, tint: [0.5, 0.45, 0.4], detail: 1 });
    }
  } else W.add(lathe(prof, sides, { smooth: true }), f.m, { layer: L.SLATE, tint: [0.7, 0.72, 0.78] });
  // individual slates laid in courses
  const slant = Math.hypot(r, h);
  const course = 0.52;
  const rows = Math.floor(slant / course);
  for (let j = 0; j < rows - 1; j++) {
    const t = (j + 0.5) / rows;
    const rr = radiusAt(t) + 0.035;
    if (rr < 0.35) break;
    const sw = 0.5;
    const n = Math.max(5, Math.floor((TAU * rr) / sw));
    const dr = radiusAt(Math.max(t - 0.02, 0)) - radiusAt(Math.min(t + 0.02, 1));
    const tilt = Math.atan2(dr, 0.04 * h);
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * TAU + rng.jitter(0.02);
      if (damage > 0.35 && mod(a - gapA, TAU) > TAU - damage * 2.6) continue;
      if (rng.next() < 0.015 + damage * 0.18) continue;
      const lift = rng.next() < 0.04 ? rng.range(0.1, 0.32) : rng.range(0.03, 0.075);
      const m = f.mat(Math.cos(a) * rr, t * h, Math.sin(a) * rr, PI / 2 - a, -tilt + lift, rng.jitter(0.045), ((TAU * rr) / n) * 0.93, course * rng.range(1.1, 1.35), 0.045);
      W.inst('slate', slateGeo(), m, { color: tintRand(rng, 0.98, 0.3), detail: 1, cast: false, far: 300 });
    }
  }
  // eaves moulding
  W.add(lathe([[r * flare - 0.1, -0.3], [r * flare + 0.18, -0.05], [r * flare + 0.18, 0.08], [r * flare - 0.2, 0.14]], sides), f.m, { layer: L.DRESSED });
  if (finial) {
    W.add(lathe([[0.001, 0], [0.34, 0], [0.18, 0.3], [0.30, 0.55], [0.09, 0.8], [0.055, 2.4], [0.001, 3.4]], 8, { smooth: false }), f.mat(0, h - 0.5, 0), { layer: L.IRON });
    W.add(box(0.07, 0.07, 1.1, 0.01), f.mat(0, h + 1.45, 0, rng.range(0, PI)), { layer: L.IRON, detail: 1 });
  }
}

// pitched roof: ridge runs along local Z, span w, centred on f at the eaves
function gableRoof(W, f, o) {
  const { w, d, rise, over = 0.35, damage = 0, rng = new RNG(Math.floor(Math.abs(f.x * 53 + f.z * 29)) + 9), slates = true, thick = 0.14, detail = 0 } = o;
  const half = w / 2 + over;
  const slant = Math.hypot(half, rise);
  const ang = Math.atan2(rise, half);
  const holes = [];
  for (let i = 0; i < Math.round(damage * 5); i++) holes.push({ side: rng.sign(), z: rng.range(-d / 2, d / 2), t: rng.range(0.15, 0.95), r: rng.range(1.0, 1.4 + damage * 2.6) });
  const holed = (side, z, t) => holes.some((h) => h.side === side && Math.hypot(z - h.z, (t - h.t) * slant) < h.r * (0.75 + 0.5 * vnoise3(z * 1.3, t * 7, side)));
  for (const side of [-1, 1]) {
    // boarding under the slates, in panels so holes can open
    const nz = Math.max(2, Math.ceil(d / 0.8)), nt = Math.max(3, Math.ceil(slant / 0.8));
    const T = new Tris();
    const P = (z, t) => V3(side * half * (1 - t), rise * t, z);
    const ref = V3(side * rise, half, 0);
    for (let i = 0; i < nz; i++) for (let j = 0; j < nt; j++) {
      const z0 = -d / 2 + (i / nz) * d, z1 = -d / 2 + ((i + 1) / nz) * d, t0 = j / nt, t1 = (j + 1) / nt;
      if (holed(side, (z0 + z1) / 2, (t0 + t1) / 2)) continue;
      T.quad(P(z0, t0), P(z1, t0), P(z1, t1), P(z0, t1), ref);
    }
    if (T.p.length) W.add(T.geo(), f.m, { layer: L.SLATE, tint: [0.6, 0.62, 0.66], detail });
    if (slates) {
      const course = 0.46;
      for (let j = 0; j < Math.floor(slant / course); j++) {
        const t = ((j + 0.5) * course) / slant;
        const n = Math.ceil(d / 0.46);
        for (let i = 0; i < n; i++) {
          const z = -d / 2 + ((i + 0.5 + (j % 2) * 0.5) / n) * d;
          if (z > d / 2 - 0.1 || holed(side, z, t)) continue;
          if (rng.next() < 0.02 + damage * 0.12) continue;
          const lift = rng.next() < 0.05 ? rng.range(0.08, 0.3) : rng.range(0.03, 0.07);
          const m = f.mat(side * half * (1 - t) + side * Math.sin(ang) * 0.045, rise * t + Math.cos(ang) * 0.045, z, (side * PI) / 2, -(PI / 2 - ang) + lift, rng.jitter(0.05), (d / n) * 0.93, course * rng.range(1.15, 1.4), 0.04);
          W.inst('slate', slateGeo(), m, { color: tintRand(rng, 1.0, 0.3), detail: 1, cast: false, far: 220 });
        }
      }
    }
    // rafters show through the holes
    for (let z = -d / 2 + 0.3; z <= d / 2 - 0.2; z += 0.95) {
      const a = V3(side * half, -0.06, z), b = V3(0, rise - 0.06, z);
      W.add(box(0.12, 1, 0.16, 0.02), new THREE.Matrix4().multiplyMatrices(f.m, MAlong(a, b)), { layer: L.WOOD, tint: [0.55, 0.48, 0.42], detail: holes.length ? 1 : 2 });
    }
  }
  W.add(box(0.2, 0.2, d + 0.1, 0.04), f.mat(0, rise - 0.12, 0), { layer: L.WOOD, tint: [0.5, 0.45, 0.4], detail: 1 });
  if (damage < 0.5) for (let z = -d / 2; z < d / 2; z += 0.62) W.add(chamferBox(0.34, 0.22, 0.55, 0.07), f.mat(0, rise + 0.07, z + 0.3, rng.jitter(0.05)), { layer: L.DRESSED, detail: 1, tint: [0.75, 0.74, 0.72] });
}

// triangular gable wall with coping, crockets and a cross
function gableWall(W, f, o) {
  const { w, h, t = 0.7, layer = L.ASHLAR, openings = [], crockets = true, cross = true } = o;
  const g = wallGeo(w, 0, t, openings, { top: [[0, h]] });
  W.add(g, f.m, { layer });
  for (const side of [-1, 1]) {
    const a = V3(side * (w / 2 + 0.15), -0.05, 0), b = V3(0, h + 0.18, 0);
    const len = a.distanceTo(b);
    W.add(chamferBox(0.34, len, t + 0.28, 0.06), new THREE.Matrix4().multiplyMatrices(f.m, MAlong(a, b, 1, 1, 1 / len)), { layer: L.DRESSED });
    if (crockets) crocketLine(W, f.pt(side * (w / 2), 0.35, 0), f.pt(0, h + 0.35, 0), f.dir(side * h, w / 2, 0).normalize(), Math.floor(len / 0.85), 0.4, new RNG(Math.floor(h * 31 + w)), 1);
  }
  if (cross) W.inst('finial', finialGeo(), f.mat(0, h + 0.2, 0, 0, 0, 0, 1.4), { detail: 0 });
}

// ------------------------------------------------------------ round towers
function roundTower(W, f, o) {
  const { r, h, roofH = 0, rng = new RNG(Math.floor(Math.abs(f.x * 37 + f.z * 11)) + 7), sides = 28, machic = true, crown = true, slits = null, lit = 0.12, damage = 0, baseSkirt = true, collide = true, windows = true } = o;
  const batter = r * 0.16;
  const gallery = o.gallery || 0, GH = 4.4;
  const prof = [];
  if (baseSkirt) prof.push([r + batter, -(o.below ?? 2)], [r + batter, 0.2], [r + 0.12, Math.min(5, h * 0.2)]);
  else prof.push([r, -(o.below ?? 0)]);
  prof.push([r, Math.min(5.01, h * 0.2 + 0.01)], [r, gallery || h]);
  W.add(lathe(prof, sides, { smooth: true }), f.m, { layer: L.ASHLAR });
  if (gallery) {
    // an open arcade at wall-walk height, so the walk passes through the tower
    W.add(lathe([[0, gallery - 0.02], [r, gallery - 0.02]], sides), f.m, { layer: L.FLAG });
    W.add(lathe([[r, gallery + GH], [r, h]], sides, { smooth: true }), f.m, { layer: L.ASHLAR });
    W.add(lathe([[r, gallery + GH], [0, gallery + GH + 0.01]], sides), f.m, { layer: L.DRESSED });
    W.add(lathe([[r - 0.9, gallery + GH - 0.5], [r + 0.06, gallery + GH - 0.1], [r + 0.2, gallery + GH + 0.2], [r - 0.05, gallery + GH + 0.4]], sides), f.m, { layer: L.DRESSED });
    const open = o.openAngles || [];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + 0.12;
      if (open.some((w) => Math.abs(Math.atan2(Math.sin(a - w), Math.cos(a - w))) < 0.5)) continue;
      const px = Math.cos(a) * (r - 0.55), pz = Math.sin(a) * (r - 0.55);
      W.add(chamferBox(1.05, GH, 1.05, 0.12), f.mat(px, gallery + GH / 2, pz, -a), { layer: L.BLOCKS });
      W.cyl(f.wx(px, pz), f.wz(px, pz), 0.55, f.y + gallery, f.y + gallery + GH, 'stone');
    }
    // a pillar carries the middle
    column(W, f.at(0, gallery, 0), { h: GH, r: 0.55, shafts: 6, collide: true });
  }
  // plinth + string courses
  const ring = (y, grow, hh) => W.add(lathe([[r - 0.1, y - hh], [r + grow * 0.55, y - hh * 0.6], [r + grow, y], [r + grow, y + hh * 0.35], [r - 0.1, y + hh * 0.9]], sides), f.m, { layer: L.DRESSED });
  if (baseSkirt) ring(Math.min(5, h * 0.2), 0.26, 0.3);
  for (let y = 12; y < h - 4; y += 9.5) ring(y, 0.2, 0.24);
  // weathered blocks standing proud of the face
  for (let i = 0; i < r * h * 0.16; i++) {
    const a = rng.range(0, TAU), y = rng.range(1.0, h - 1.5);
    const rr = (baseSkirt && y < 5 ? lerp(r + batter, r + 0.12, sat(y / 5)) : r) - 0.1;
    if (o.gallery && y > o.gallery - 0.6 && y < o.gallery + 4.8) continue;
    W.inst('block' + (i % 3), blockGeo(i % 3), f.mat(Math.cos(a) * rr, y, Math.sin(a) * rr, PI / 2 - a, 0, 0, rng.range(0.5, 1.2), rng.range(0.32, 0.55), 0.28), { layer: L.BLOCKS, color: tintRand(rng, 1.0, 0.2), detail: 2, cast: false });
  }
  const slitHeights = slits || (windows ? Array.from({ length: Math.max(0, Math.floor((h - 8) / 7)) }, (_, i) => 7 + i * 7) : []);
  slitHeights.forEach((y, k) => {
    if (o.gallery && y > o.gallery - 1.8 && y < o.gallery + 6) return;
    const n = Math.max(3, Math.round(r * 0.8));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.55 + rng.jitter(0.1);
      const g = new Frame(f.wx(Math.cos(a) * r, Math.sin(a) * r), f.y + y, f.wz(Math.cos(a) * r, Math.sin(a) * r), f.yaw + PI / 2 - a);
      const glow = rng.next() < lit;
      arrowSlit(W, g, { glow, tall: 1.6 + rng.range(-0.2, 0.5), rng });
    }
  });
  if (crown) {
    const n = Math.round((TAU * r) / 1.25);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      W.inst('corbel', corbelGeo(), f.mat(Math.cos(a) * (r - 0.06), h - 0.35, Math.sin(a) * (r - 0.06), PI / 2 - a, 0, 0, 0.44, machic ? 1.35 : 0.7, machic ? 0.95 : 0.45), { color: tintRand(rng, 1, 0.14), detail: 0 });
    }
    const R = r + (machic ? 0.72 : 0.28);
    W.add(lathe([[R - 0.55, h - 0.35], [R, h - 0.35], [R, h + 0.95], [R + 0.14, h + 1.0], [R + 0.14, h + 1.18], [R - 0.55, h + 1.18], [R - 0.55, h - 0.35]], sides), f.m, { layer: L.ASHLAR });
    W.add(lathe([[0, h - 0.05], [R - 0.45, h - 0.05]], sides), f.m, { layer: L.FLAG });
    const nm = Math.round((TAU * R) / 2.0);
    for (let i = 0; i < nm; i++) {
      const a = (i / nm) * TAU;
      if (rng.next() < damage * 0.5 + 0.03) continue;
      W.inst('merlon', merlonGeo(), f.mat(Math.cos(a) * (R - 0.24), h + 1.16, Math.sin(a) * (R - 0.24), PI / 2 - a, 0, 0, 1.15, rng.range(0.95, 1.2), 0.5), { color: tintRand(rng, 1, 0.16), detail: 0 });
    }
  } else {
    // a snapped crown: ragged courses of stone
    for (let i = 0; i < 90; i++) {
      const a = rng.range(0, TAU);
      const jag = Math.max(0, fbm3(a * 1.6, f.x, 0.7, 3) + 0.45) * 5.5;
      for (let y = 0; y < jag; y += 0.6) {
        if (rng.next() < 0.35) continue;
        W.inst('block' + (i % 3), blockGeo(i % 3), f.mat(Math.cos(a) * (r - 0.35), h + y + 0.2, Math.sin(a) * (r - 0.35), PI / 2 - a, rng.jitter(0.1), rng.jitter(0.1), rng.range(0.8, 1.5), 0.6, 0.7), { layer: L.ASHLAR, color: tintRand(rng, 1, 0.2), detail: 0 });
      }
    }
    W.add(lathe([[0, h - 0.1], [r, h - 0.1]], sides), f.m, { layer: L.FLAG, tint: [0.5, 0.5, 0.5] });
  }
  if (roofH > 0) coneRoof(W, f.at(0, h + 1.9, 0), { r: r + 0.35, h: roofH, sides, damage, rng });
  if (collide) {
    const cr = r + (baseSkirt ? batter * 0.7 : 0.1);
    if (gallery) {
      W.cyl(f.x, f.z, cr, f.y - (o.below ?? 2), f.y + gallery - 0.02, 'stone');
      W.cyl(f.x, f.z, r, f.y + gallery + GH, f.y + h + 1, 'stone');
    } else W.cyl(f.x, f.z, cr, f.y - (o.below ?? 2), f.y + h + 1, 'stone');
  }
  W.minimap.towers.push([f.x, f.z, r]);
}

const slitGeo = (tall) => lib('slitframe', () => mergeParts([
  { g: chamferBox(0.22, 1.0, 0.34, 0.05), m: M(-0.27, 0, 0.0), layer: L.DRESSED },
  { g: chamferBox(0.22, 1.0, 0.34, 0.05), m: M(0.27, 0, 0.0), layer: L.DRESSED },
  { g: extrudeXY([[-0.46, 0.5], [0.46, 0.5], [0.46, 0.62], [0, 0.80], [-0.46, 0.62]], 0.4, 0.025), m: M(0, 0.0, 0.0), layer: L.DRESSED },
  { g: extrudeXY([[0, 0], [0.34, 0], [0.34, 0.05], [0, 0.16]], 0.86, 0.02), m: M(0, -0.62, -0.08, -PI / 2), layer: L.DRESSED },
]));
function arrowSlit(W, f, o = {}) {
  const tall = o.tall ?? 1.6;
  W.inst('slitframe', slitGeo(), f.mat(0, 0, 0.07, 0, 0, 0, 1, tall, 1), { detail: 1, far: 460 });
  if (o.glow) {
    W.inst('slitglow', lib('slitglow', () => new THREE.PlaneGeometry(0.34, 0.98)), f.mat(0, 0, 0.035, 0, 0, 0, 1, tall, 1), { material: W.windowGlow, detail: 0, cast: false, color: [1, o.rng ? o.rng.range(0.7, 1.1) : 1, 1] });
    W.windows && W.windows.push(f.pt(0, 0, 0.4));
  } else W.inst('slitdark', lib('slitdark', () => new THREE.PlaneGeometry(0.34, 0.98)), f.mat(0, 0, 0.035, 0, 0, 0, 1, tall, 1), { layer: L.IRON, detail: 1, far: 460, cast: false, color: [0.05, 0.05, 0.055] });
}

// ------------------------------------------------------------ stairs
// straight flight climbing toward +Z from f; surf for footsteps
function stairFlight(W, f, o) {
  const { w, height, length, layer = L.FLAG, surf = 'stone', solid = true, collide = true } = o;
  const n = Math.max(1, Math.round(Math.abs(height) / 0.19));
  const rise = height / n, run = length / n;
  const rng = new RNG(Math.floor(Math.abs(f.x * 11 + f.z * 5)) + n);
  for (let i = 0; i < n; i++) {
    const top = rise * (i + 1);
    const under = solid ? Math.min(0, height) - 0.4 : top - 0.28;
    W.add(chamferBox(w * rng.range(0.985, 1.0), top - under, run + 0.04, 0.028), f.mat(rng.jitter(0.012), (top + under) / 2, run * (i + 0.5), rng.jitter(0.004)), { layer, detail: 0 });
  }
  if (collide) {
    const a = f.pt(0, 0, 0), b = f.pt(0, height, length);
    W.rampAB(a, b, w, surf, solid ? Math.abs(height) + 0.4 : 0.6);
  }
}

function spiralStair(W, o) {
  const { x, z, r0, r1, y0, y1, pitch, a0 = 0, dir = 1, layer = L.FLAG, newel = false, surf = 'stone', rail = false, collide = true } = o;
  const stepRise = 0.2;
  const n = Math.round((y1 - y0) / stepRise);
  const dA = (TAU / pitch) * stepRise * dir;
  const rng = new RNG(Math.floor(Math.abs(x * 3 + z * 7)) + n);
  const r0f = o.r0f || (() => r0), r1f = o.r1f || (() => r1);
  const wedge = (ra, rb, span, thick) => {
    const T = new Tris();
    const P = (r, a, y) => V3(Math.cos(a) * r, y, Math.sin(a) * r);
    const s = span;
    T.quad(P(ra, 0, 0), P(rb, 0, 0), P(rb, s, 0), P(ra, s, 0), V3(0, 1, 0));
    T.quad(P(ra, 0, -thick), P(rb, 0, -thick), P(rb, s, -thick), P(ra, s, -thick), V3(0, -1, 0));
    const tang0 = V3(0, 0, -Math.sign(s)), tang1 = V3(-Math.sin(s), 0, Math.cos(s)).multiplyScalar(Math.sign(s));
    T.quad(P(ra, 0, 0), P(rb, 0, 0), P(rb, 0, -thick), P(ra, 0, -thick), tang0);
    T.quad(P(ra, s, 0), P(rb, s, 0), P(rb, s, -thick), P(ra, s, -thick), tang1);
    T.quad(P(rb, 0, 0), P(rb, s, 0), P(rb, s, -thick), P(rb, 0, -thick), V3(Math.cos(s / 2), 0, Math.sin(s / 2)));
    T.quad(P(ra, 0, 0), P(ra, s, 0), P(ra, s, -thick), P(ra, 0, -thick), V3(-Math.cos(s / 2), 0, -Math.sin(s / 2)));
    return T.geo();
  };
  for (let i = 0; i < n; i++) {
    const a = a0 + dA * i, y = y0 + stepRise * (i + 1);
    const t = (y - y0) / (y1 - y0);
    const ra = r0f(t), rb = r1f(t);
    const g = wedge(ra, rb, dA * 1.04, 0.36);
    g.rotateY(0);
    const m = new THREE.Matrix4().makeRotationY(-a);
    m.setPosition(x, y, z);
    W.add(g, m, { layer, detail: o.detail ?? 0, tint: tintRand(rng, 1, 0.1) });
    if (rail && i % 3 === 0) {
      const am = a + dA * 0.5;
      const px = x + Math.cos(am) * (rb - 0.14), pz = z + Math.sin(am) * (rb - 0.14);
      W.add(chamferBox(0.2, 1.15, 0.2, 0.05), M(px, y + 0.55, pz, -am), { layer: L.DRESSED, detail: 1 });
      const bm = a0 + dA * (i + 3) + dA * 0.5;
      const tb = (y + stepRise * 3 - y0) / (y1 - y0);
      if (i + 3 < n) {
        const q = V3(x + Math.cos(bm) * (r1f(tb) - 0.14), y + stepRise * 3 + 1.05, z + Math.sin(bm) * (r1f(tb) - 0.14));
        W.add(box(0.22, 1, 0.16, 0.03), MAlong(V3(px, y + 1.05, pz), q), { layer: L.DRESSED, detail: 0 });
      }
    }
    if (rail && i % 9 === 4) {
      // corbel bracket carrying the tread from the shaft
      W.inst('corbel', corbelGeo(), M(x + Math.cos(a) * (ra - 0.05), y - 0.3, z + Math.sin(a) * (ra - 0.05), PI / 2 - a, 0, 0, 0.5, 1.6, (rb - ra) * 0.85), { detail: 0 });
    }
  }
  if (newel) W.add(cylinder(r0, y1 - y0 + 1.0, 14), M(x, y0, z), { layer: L.DRESSED });
  if (collide) W.spiral(x, z, r0, r1, a0, dir, y0, y1, pitch, surf, { r0f: o.r0f, r1f: o.r1f, r1max: Math.max(r1, o.r1f ? o.r1f(0) : r1), rail: o.confine !== false });
}

// ------------------------------------------------------------ chains and rubble
const linkGeo = () => lib('link', () => {
  const g = new THREE.TorusGeometry(0.5, 0.15, 4, 8);
  g.scale(0.68, 1.0, 1.0);
  return mergeParts([{ g, layer: L.IRON }]);
});
function chainMatrices(a, b, size, sag = 0) {
  const len = a.distanceTo(b) * (1 + sag * sag * 2.2);
  const n = Math.max(2, Math.ceil(len / (size * 0.74)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = V3().lerpVectors(a, b, t);
    p.y -= sag * a.distanceTo(b) * 4 * t * (1 - t) * 0.5;
    pts.push(p);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = V3().subVectors(pts[i + 1], pts[i]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, i % 2 ? PI / 2 : 0));
    out.push(new THREE.Matrix4().compose(V3().addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5), q, V3(size, size, size)));
  }
  return out;
}
function chainRun(W, a, b, o = {}) {
  for (const m of chainMatrices(a, b, o.size ?? 0.2, o.sag ?? 0)) W.inst('link', linkGeo(), m, { color: o.color || [0.8, 0.78, 0.75], detail: o.detail ?? 2, far: o.far });
}

function rubblePile(W, x, y, z, radius, count, o = {}) {
  const rng = o.rng || new RNG(Math.floor(Math.abs(x * 61 + z * 19)) + count);
  const big = o.size ?? 0.6;
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU), d = Math.pow(rng.next(), 0.7) * radius;
    const s = big * rng.range(0.18, 1.0) * (1 - (d / radius) * 0.5);
    const hy = y + (1 - d / radius) * (o.heap ?? big * 0.9) * rng.next() + s * 0.2;
    const ashlar = rng.next() < (o.blocks ?? 0.42);
    const m = M(x + Math.cos(a) * d, hy, z + Math.sin(a) * d, rng.range(0, TAU), rng.jitter(0.5), rng.jitter(0.5), ashlar ? s * rng.range(1.0, 1.9) : s, ashlar ? s * 0.62 : s, ashlar ? s * 0.85 : s);
    if (ashlar) W.inst('block' + (i % 3), blockGeo(i % 3), m, { layer: o.layer ?? L.ASHLAR, color: tintRand(rng, 0.95, 0.24), detail: s > 0.45 ? 1 : 2 });
    else W.inst('rubble' + (i % 4), rubbleGeo(i % 4), m, { layer: o.rockLayer ?? L.BLOCKS, color: tintRand(rng, 0.9, 0.24), detail: s > 0.45 ? 1 : 2 });
  }
  if (o.collide) W.cyl(x, z, radius * 0.55, y - 0.5, y + (o.heap ?? big) + 0.2, 'gravel');
}
