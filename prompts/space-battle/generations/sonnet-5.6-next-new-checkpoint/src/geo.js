// ---------------------------------------------------------------------------
// geo.js — procedural geometry builder. Every vertex carries:
//   aData = (material id, p1, p2, p3)   aTile = (u, v, w, h) in metres
// ---------------------------------------------------------------------------
const MAT = {
  GUN: 0, DARK: 1, BRONZE: 2, HAZARD: 3, GLYPH: 4, GRILLE: 5, BARE: 6, BLACK: 7, COIL: 8, NOZZLE: 9,
  RADIATOR: 10, KGLASS: 11, REDLIT: 12, DECK: 13, WARMLIT: 14,
  OBSIDIAN: 20, NACRE: 21, CRYSTAL: 23, CHAMBER: 24, RIDGE: 25, PILOT: 26, EMITTER: 27, TUB: 29,
  ICE: 30,
};

class Geo {
  constructor() {
    this.p = []; this.n = []; this.d = []; this.t = []; this.i = [];
  }
  get count() { return this.p.length / 3; }
  get tris() { return this.i.length / 3; }

  // default tile coords sit far from any 'edge' so paint chipping only follows real plates
  v(p, n, mat, p1 = 0, p2 = 0, p3 = 0, u = 500, vv = 500, w = 1000, h = 1000) {
    const k = this.p.length / 3;
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.d.push(mat, p1, p2, p3);
    this.t.push(u, vv, w, h);
    return k;
  }

  tri(a, b, c) { this.i.push(a, b, c); }

  // flat triangle
  face3(p0, p1, p2, mat, o = {}) {
    const n = V3().subVectors(p1, p0).cross(V3().subVectors(p2, p0)).normalize();
    const a = this.v(p0, n, mat, o.p1, o.p2, o.p3);
    const b = this.v(p1, n, mat, o.p1, o.p2, o.p3);
    const c = this.v(p2, n, mat, o.p1, o.p2, o.p3);
    this.tri(a, b, c);
  }

  // flat quad p0..p3 counter-clockwise seen from outside; tile coords in metres
  quad(p0, p1, p2, p3, mat, o = {}) {
    const n = V3().subVectors(p2, p0).cross(V3().subVectors(p3, p1)).normalize();
    if (n.lengthSq() < 0.5) return;
    const w = o.w ?? (p0.distanceTo(p1) + p3.distanceTo(p2)) / 2;
    const h = o.h ?? (p0.distanceTo(p3) + p1.distanceTo(p2)) / 2;
    const a = this.v(p0, n, mat, o.p1, o.p2, o.p3, 0, 0, w, h);
    const b = this.v(p1, n, mat, o.p1, o.p2, o.p3, w, 0, w, h);
    const c = this.v(p2, n, mat, o.p1, o.p2, o.p3, w, h, w, h);
    const d = this.v(p3, n, mat, o.p1, o.p2, o.p3, 0, h, w, h);
    this.i.push(a, b, c, a, c, d);
  }

  // convex polygon fan (counter-clockwise from outside)
  poly(pts, mat, o = {}) {
    for (let k = 1; k < pts.length - 1; k++) this.face3(pts[0], pts[k], pts[k + 1], mat, o);
  }

  // armour plate raised from a base quad: bevelled sides, tile coords on top
  plate(c, nrm, height, gap, bevel, mat, o = {}) {
    const cen = V3().add(c[0]).add(c[1]).add(c[2]).add(c[3]).multiplyScalar(0.25);
    const inset = (p, amt) => {
      const d = V3().subVectors(cen, p);
      const l = d.length();
      return p.clone().addScaledVector(d, Math.min(0.45, (amt * 1.41) / Math.max(l, 1e-3)));
    };
    const base = c.map((p) => inset(p, gap));
    const top = c.map((p) => inset(p, gap + bevel).addScaledVector(nrm, height));
    this.quad(top[0], top[1], top[2], top[3], mat, o);
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      this.quad(base[k], base[j], top[j], top[k], mat, { ...o, w: base[k].distanceTo(base[j]), h: 0.05 });
    }
  }

  // oriented box with optional chamfer. m = Matrix4 (rotation+translation)
  box(sx, sy, sz, m, mat, bevel = 0, o = {}) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const T = (x, y, z) => V3(x, y, z).applyMatrix4(m);
    if (bevel <= 0) {
      const c = [T(-hx, -hy, -hz), T(hx, -hy, -hz), T(hx, hy, -hz), T(-hx, hy, -hz), T(-hx, -hy, hz), T(hx, -hy, hz), T(hx, hy, hz), T(-hx, hy, hz)];
      const f = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4]];
      for (const q of f) this.quad(c[q[0]], c[q[1]], c[q[2]], c[q[3]], mat, o);
      return;
    }
    const b = Math.min(bevel, hx * 0.8, hy * 0.8, hz * 0.8);
    // face rectangles
    const FX = (s) => [T(s * hx, -hy + b, s * (hz - b)), T(s * hx, -hy + b, -s * (hz - b)), T(s * hx, hy - b, -s * (hz - b)), T(s * hx, hy - b, s * (hz - b))];
    const FY = (s) => [T(-hx + b, s * hy, s * (hz - b)), T(hx - b, s * hy, s * (hz - b)), T(hx - b, s * hy, -s * (hz - b)), T(-hx + b, s * hy, -s * (hz - b))];
    const FZ = (s) => [T(-s * (hx - b), -hy + b, s * hz), T(s * (hx - b), -hy + b, s * hz), T(s * (hx - b), hy - b, s * hz), T(-s * (hx - b), hy - b, s * hz)];
    for (const s of [1, -1]) {
      this.quad(...FX(s), mat, o);
      this.quad(...FY(s), mat, o);
      this.quad(...FZ(s), mat, o);
    }
    const eq = (a, bb, c, d, outward) => {
      const n = V3().subVectors(c, a).cross(V3().subVectors(d, bb));
      const mid = V3().add(a).add(bb).add(c).add(d).multiplyScalar(0.25);
      const ctr = T(0, 0, 0);
      if (n.dot(mid.sub(ctr)) < 0) this.quad(d, c, bb, a, mat, o);
      else this.quad(a, bb, c, d, mat, o);
    };
    for (const sy2 of [1, -1]) for (const sz2 of [1, -1]) {
      eq(T(-hx + b, sy2 * hy, sz2 * (hz - b)), T(hx - b, sy2 * hy, sz2 * (hz - b)), T(hx - b, sy2 * (hy - b), sz2 * hz), T(-hx + b, sy2 * (hy - b), sz2 * hz));
    }
    for (const sx2 of [1, -1]) for (const sz2 of [1, -1]) {
      eq(T(sx2 * hx, -hy + b, sz2 * (hz - b)), T(sx2 * hx, hy - b, sz2 * (hz - b)), T(sx2 * (hx - b), hy - b, sz2 * hz), T(sx2 * (hx - b), -hy + b, sz2 * hz));
    }
    for (const sx2 of [1, -1]) for (const sy2 of [1, -1]) {
      eq(T(sx2 * hx, sy2 * (hy - b), -hz + b), T(sx2 * hx, sy2 * (hy - b), hz - b), T(sx2 * (hx - b), sy2 * hy, hz - b), T(sx2 * (hx - b), sy2 * hy, -hz + b));
    }
    for (const a of [1, -1]) for (const bb of [1, -1]) for (const c of [1, -1]) {
      const p0 = T(a * hx, bb * (hy - b), c * (hz - b)), p1 = T(a * (hx - b), bb * hy, c * (hz - b)), p2 = T(a * (hx - b), bb * (hy - b), c * hz);
      if (a * bb * c > 0) this.face3(p0, p1, p2, mat, o);
      else this.face3(p0, p2, p1, mat, o);
    }
  }

  boxAt(sx, sy, sz, x, y, z, mat, bevel = 0, o = {}) {
    this.box(sx, sy, sz, new THREE.Matrix4().makeTranslation(x, y, z), mat, bevel, o);
  }

  // tapered cylinder between two points, smooth sides
  cyl(a, b, r0, r1, seg, mat, caps = true, o = {}) {
    const axis = V3().subVectors(b, a);
    const len = axis.length();
    if (len < 1e-6) return;
    axis.divideScalar(len);
    const side = Math.abs(axis.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
    const e1 = V3().crossVectors(side, axis).normalize();
    const e2 = V3().crossVectors(axis, e1);
    const base = this.count;
    for (let k = 0; k <= seg; k++) {
      const ang = (k / seg) * TAU;
      const dir = V3().addScaledVector(e1, Math.cos(ang)).addScaledVector(e2, Math.sin(ang));
      const nn = dir.clone().addScaledVector(axis, (r0 - r1) / len).normalize();
      const u = (k / seg) * TAU * Math.max(r0, r1);
      this.v(a.clone().addScaledVector(dir, r0), nn, mat, o.p1, o.p2, o.p3, 500 + u, 500, 1000, 1000);
      this.v(b.clone().addScaledVector(dir, r1), nn, mat, o.p1, o.p2, o.p3, 500 + u, 500 + len, 1000, 1000);
    }
    for (let k = 0; k < seg; k++) {
      const i0 = base + k * 2;
      this.i.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
    }
    if (caps) {
      for (const [pt, r, nn, flip] of [[a, r0, axis.clone().negate(), true], [b, r1, axis, false]]) {
        if (r <= 0) continue;
        const c = this.v(pt, nn, mat, o.p1, o.p2, o.p3);
        const first = this.count;
        for (let k = 0; k <= seg; k++) {
          const ang = (k / seg) * TAU;
          const dir = V3().addScaledVector(e1, Math.cos(ang)).addScaledVector(e2, Math.sin(ang));
          this.v(pt.clone().addScaledVector(dir, r), nn, mat, o.p1, o.p2, o.p3);
        }
        for (let k = 0; k < seg; k++) {
          if (flip) this.tri(c, first + k + 1, first + k);
          else this.tri(c, first + k, first + k + 1);
        }
      }
    }
  }

  // surface of revolution about +X: profile = [[x, r], ...]; faces outward if
  // profile runs in increasing x with the outside radially away.
  revolveX(profile, seg, mat, center = V3(), o = {}) {
    const base = this.count;
    const n = profile.length;
    for (let i = 0; i < n; i++) {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dr = b[1] - a[1];
      const l = Math.hypot(dx, dr) || 1;
      const nx = -dr / l, nr = dx / l;
      for (let k = 0; k <= seg; k++) {
        const ang = (k / seg) * TAU;
        const c = Math.cos(ang), s = Math.sin(ang);
        const p = V3(profile[i][0], profile[i][1] * c, profile[i][1] * s).add(center);
        const mt = o.matFn ? o.matFn(i) : mat;
        this.v(p, V3(nx, nr * c, nr * s), mt, o.p1, o.p2, o.p3, 500 + ang * Math.max(profile[i][1], 1), 500 + profile[i][0] * 0.001, 1000, 1000);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < seg; k++) {
        const a = base + i * (seg + 1) + k, b = a + seg + 1;
        this.i.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }

  torusX(center, R, rx, rr, seg, tube, mat, o = {}) {
    const base = this.count;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j <= tube; j++) {
        const b = (j / tube) * TAU;
        const cb = Math.cos(b), sb = Math.sin(b);
        // rounded-rectangle cross-section reads as machined metal
        const px = Math.sign(sb) * Math.pow(Math.abs(sb), 0.5);
        const pr = Math.sign(cb) * Math.pow(Math.abs(cb), 0.5);
        const p = V3(px * rx, (R + pr * rr) * ca, (R + pr * rr) * sa).add(center);
        const n = V3(sb / rx, (cb / rr) * ca, (cb / rr) * sa).normalize();
        this.v(p, n, mat, o.p1, o.p2, o.p3, 500 + a * R, 500 + b * rr, 1000, 1000);
      }
    }
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < tube; j++) {
        const a = base + i * (tube + 1) + j, b = a + tube + 1;
        this.i.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  // ellipsoid (latitude about +Y)
  ellipsoid(center, rx, ry, rz, nu, nv, mat, o = {}) {
    this.surface((u, v) => {
      const th = u * TAU, ph = (v - 0.5) * Math.PI;
      return V3(Math.cos(ph) * Math.cos(th) * rx, Math.sin(ph) * ry, -Math.cos(ph) * Math.sin(th) * rz).add(center);
    }, nu, nv, mat, o);
  }

  // smooth parametric surface; outward direction = dP/du x dP/dv
  surface(fn, nu, nv, mat, o = {}) {
    const base = this.count;
    const eps = 1e-4;
    const pts = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv;
        const p = fn(u, v);
        const u0 = clamp(u - eps), u1 = clamp(u + eps), v0 = clamp(v - eps), v1 = clamp(v + eps);
        const du = V3().subVectors(fn(u1, v), fn(u0, v));
        const dv = V3().subVectors(fn(u, v1), fn(u, v0));
        let n = V3().crossVectors(du, dv);
        if (n.lengthSq() < 1e-18) {
          // poles / pinched edges: step inwards for a stable normal
          const vv = clamp(v, 0.004, 0.996), uu = clamp(u, 0.004, 0.996);
          const du2 = V3().subVectors(fn(clamp(uu + eps), vv), fn(clamp(uu - eps), vv));
          const dv2 = V3().subVectors(fn(uu, clamp(vv + eps)), fn(uu, clamp(vv - eps)));
          n = V3().crossVectors(du2, dv2);
        }
        n.normalize();
        if (o.flip) n.negate();
        const d = o.data ? o.data(u, v, p) : [o.p1 || 0, o.p2 || 0, o.p3 || 0];
        const mt = o.matFn ? o.matFn(u, v, p) : mat;
        pts.push(p);
        this.v(p, n, mt, d[0], d[1], d[2], 500 + u * (o.lu || 1), 500 + v * (o.lv || 1), 1000, 1000);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        if (o.flip) this.i.push(a, c, b, b, c, d);
        else this.i.push(a, b, c, b, d, c);
      }
    }
  }

  // faceted crystal prism with pointed tip
  crystal(base, tip, radius, sides, mat, o = {}) {
    const axis = V3().subVectors(tip, base);
    const len = axis.length();
    axis.divideScalar(len);
    const side = Math.abs(axis.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
    const e1 = V3().crossVectors(side, axis).normalize();
    const e2 = V3().crossVectors(axis, e1);
    const ring = (t, r) => {
      const out = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * TAU + 0.3;
        out.push(base.clone().addScaledVector(axis, t * len).addScaledVector(e1, Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r));
      }
      return out;
    };
    const r0 = ring(0, radius), r1 = ring(0.72, radius * 0.86), r2 = ring(0.9, radius * 0.45);
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      this.quad(r0[k], r0[j], r1[j], r1[k], mat, { ...o, p2: 0 });
      this.quad(r1[k], r1[j], r2[j], r2[k], mat, { ...o, p2: 0.7 });
      this.face3(r2[k], r2[j], tip, mat, { ...o, p2: 1 });
    }
  }

  append(other, m) {
    const base = this.count;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = V3();
    for (let k = 0; k < other.count; k++) {
      v.set(other.p[k * 3], other.p[k * 3 + 1], other.p[k * 3 + 2]).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      v.set(other.n[k * 3], other.n[k * 3 + 1], other.n[k * 3 + 2]).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      for (let c = 0; c < 4; c++) {
        this.d.push(other.d[k * 4 + c]);
        this.t.push(other.t[k * 4 + c]);
      }
    }
    for (let k = 0; k < other.i.length; k++) this.i.push(other.i[k] + base);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aData', new THREE.BufferAttribute(new Float32Array(this.d), 4));
    g.setAttribute('aTile', new THREE.BufferAttribute(new Float32Array(this.t), 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}

const matAt = (x, y, z, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
  m.setPosition(x, y, z);
  return m;
};

// matrix whose +Y maps to `up` and +X as close as possible to `fwd`
function frameMatrix(pos, up, fwd, scale = 1, out = new THREE.Matrix4()) {
  const y = up.clone().normalize();
  let x = fwd.clone().addScaledVector(y, -fwd.dot(y));
  if (x.lengthSq() < 1e-8) x = V3(0, 0, 1).addScaledVector(y, -y.z);
  x.normalize();
  const z = V3().crossVectors(x, y);
  out.makeBasis(x.multiplyScalar(scale), y.multiplyScalar(scale), z.multiplyScalar(scale));
  out.setPosition(pos);
  return out;
}
