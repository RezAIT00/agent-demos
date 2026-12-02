// ---------------------------------------------------------------------------
// Geometry toolkit. Everything accumulates into per-material-set builders.
// Attributes: position, normal, uv (metres), aux (material, room, p1, p2),
// tint (rgb). All units are metres.
// ---------------------------------------------------------------------------
const _v = V3(), _w = V3(), _n = V3();

class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.t = []; this.i = []; this.count = 0; }
  vert(p, n, u, v, a, t) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v);
    this.a.push(a[0], a[1], a[2], a[3]); this.t.push(t[0], t[1], t[2]);
    return this.count++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  static opt(o) { return { a: [o.mat || 0, o.room || 0, o.p1 || 0, o.p2 || 0], t: o.tint || [1, 1, 1] }; }

  // surface from fn(i,j) -> {p:Vector3, u, v, a?:[p1,p2]} on an (nu+1)x(nv+1) lattice
  grid(nu, nv, fn, o = {}) {
    const { a, t } = Geo.opt(o);
    const pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(fn(i, j));
    const at = (i, j) => pts[j * (nu + 1) + i].p;
    const base = this.count;
    const du = V3(), dv = V3(), nn = V3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = pts[j * (nu + 1) + i];
      du.subVectors(at(Math.min(i + 1, nu), j), at(Math.max(i - 1, 0), j));
      dv.subVectors(at(i, Math.min(j + 1, nv)), at(i, Math.max(j - 1, 0)));
      nn.crossVectors(du, dv);
      if (nn.lengthSq() < 1e-12) {
        const i2 = i === 0 ? 1 : i - 1, j2 = j === 0 ? 1 : j - 1;
        du.subVectors(at(Math.min(i2 + 1, nu), j2), at(Math.max(i2 - 1, 0), j2));
        dv.subVectors(at(i2, Math.min(j2 + 1, nv)), at(i2, Math.max(j2 - 1, 0)));
        nn.crossVectors(du, dv);
      }
      nn.normalize();
      if (o.flip) nn.negate();
      const aa = q.a ? [a[0], a[1], q.a[0], q.a[1]] : a;
      this.vert(q.p, nn, q.u, q.v, aa, q.t || t);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (o.skip && o.skip(i, j)) continue;
      const k = base + j * (nu + 1) + i, l = k + nu + 1;
      if (o.flip) { this.i.push(k, l, k + 1, k + 1, l, l + 1); }
      else { this.i.push(k, k + 1, l, k + 1, l + 1, l); }
    }
    return this;
  }

  // append a three.js geometry with a transform
  add(geom, m, o = {}) {
    const { a, t } = Geo.opt(o);
    const pos = geom.attributes.position, nor = geom.attributes.normal, uv = geom.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const flip = m.determinant() < 0;
    const base = this.count;
    const us = o.uvScale || [1, 1];
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(m);
      _n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      this.vert(_v, _n, uv ? uv.getX(i) * us[0] : 0, uv ? uv.getY(i) * us[1] : 0, a, t);
    }
    const idx = geom.index;
    const count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const x = idx ? idx.getX(i) : i, y = idx ? idx.getX(i + 1) : i + 1, z = idx ? idx.getX(i + 2) : i + 2;
      if (flip) this.i.push(base + x, base + z, base + y); else this.i.push(base + x, base + y, base + z);
    }
    return this;
  }

  // chamfered box centred at origin of matrix m; uv in metres along the longest axis
  box(sx, sy, sz, m, o = {}) {
    const { a, t } = Geo.opt(o);
    const c = Math.min(o.bevel !== undefined ? o.bevel : 0.012, sx * 0.3, sy * 0.3, sz * 0.3);
    const h = [sx / 2, sy / 2, sz / 2];
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const longAxis = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    const seed = o.seed !== undefined ? o.seed : (this.count % 97) * 0.173;
    const put = (p, n) => {
      const other = longAxis === 0 ? (Math.abs(n[1]) > Math.abs(n[2]) ? 2 : 1) : longAxis === 1 ? (Math.abs(n[0]) > Math.abs(n[2]) ? 2 : 0) : (Math.abs(n[0]) > Math.abs(n[1]) ? 1 : 0);
      let u = p[longAxis] + seed, v = p[other] + seed * 0.37, av = a;
      const slender = [sx, sy, sz][longAxis] > 2.2 * Math.max(...[sx, sy, sz].filter((_, i) => i !== longAxis));
      if (slender && Math.abs(n[longAxis]) > 0.9 && a[3] === 0) { u = p[(longAxis + 1) % 3]; v = p[(longAxis + 2) % 3]; av = [a[0], a[1], a[2], 3]; }
      _v.set(p[0], p[1], p[2]).applyMatrix4(m); _n.set(n[0], n[1], n[2]).applyMatrix3(nm).normalize();
      return this.vert(_v, _n, u, v, av, t);
    };
    const flip = m.determinant() < 0;
    const face = (vs, n) => {
      const ids = vs.map(p => put(p, n));
      // orient outward
      const e1 = [vs[1][0] - vs[0][0], vs[1][1] - vs[0][1], vs[1][2] - vs[0][2]];
      const e2 = [vs[2][0] - vs[0][0], vs[2][1] - vs[0][1], vs[2][2] - vs[0][2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const out = (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0) !== flip;
      if (ids.length === 4) { if (out) this.quad(ids[0], ids[1], ids[2], ids[3]); else this.quad(ids[0], ids[3], ids[2], ids[1]); }
      else { if (out) this.tri(ids[0], ids[1], ids[2]); else this.tri(ids[0], ids[2], ids[1]); }
    };
    const pt = (ax, s, u, uu, v, vv) => { const p = [0, 0, 0]; p[ax] = s; p[u] = uu; p[v] = vv; return p; };
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      for (const s of [-1, 1]) {
        const n = [0, 0, 0]; n[ax] = s;
        face([pt(ax, s * h[ax], u, -h[u] + c, v, -h[v] + c), pt(ax, s * h[ax], u, h[u] - c, v, -h[v] + c), pt(ax, s * h[ax], u, h[u] - c, v, h[v] - c), pt(ax, s * h[ax], u, -h[u] + c, v, h[v] - c)], n);
      }
    }
    if (c > 0) {
      for (let ax = 0; ax < 3; ax++) {   // edges parallel to ax
        const u = (ax + 1) % 3, v = (ax + 2) % 3;
        for (const su of [-1, 1]) for (const sv of [-1, 1]) {
          const n = [0, 0, 0]; n[u] = su * 0.707; n[v] = sv * 0.707;
          face([pt(ax, -h[ax] + c, u, su * h[u], v, sv * (h[v] - c)), pt(ax, h[ax] - c, u, su * h[u], v, sv * (h[v] - c)), pt(ax, h[ax] - c, u, su * (h[u] - c), v, sv * h[v]), pt(ax, -h[ax] + c, u, su * (h[u] - c), v, sv * h[v])], n);
        }
      }
      for (const sx_ of [-1, 1]) for (const sy_ of [-1, 1]) for (const sz_ of [-1, 1]) {
        const n = [sx_ * 0.577, sy_ * 0.577, sz_ * 0.577];
        face([[sx_ * h[0], sy_ * (h[1] - c), sz_ * (h[2] - c)], [sx_ * (h[0] - c), sy_ * h[1], sz_ * (h[2] - c)], [sx_ * (h[0] - c), sy_ * (h[1] - c), sz_ * h[2]]], n);
      }
    }
    return this;
  }

  // tube along points with radius(s) ; uv: u = arc length, v = around (metres)
  tube(points, radius, radial, o = {}) {
    const { a, t } = Geo.opt(o);
    const n = points.length;
    if (n < 2) return this;
    const rfn = typeof radius === 'function' ? radius : () => radius;
    const tang = [], norm = [], bin = [];
    for (let i = 0; i < n; i++) tang.push(V3().subVectors(points[Math.min(i + 1, n - 1)], points[Math.max(i - 1, 0)]).normalize());
    let ref = o.up ? o.up.clone() : (Math.abs(tang[0].y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0));
    let nm = V3().crossVectors(tang[0], ref).normalize();
    for (let i = 0; i < n; i++) {
      if (i > 0) { const q = new THREE.Quaternion().setFromUnitVectors(tang[i - 1], tang[i]); nm.applyQuaternion(q); }
      norm.push(nm.clone()); bin.push(V3().crossVectors(tang[i], nm).normalize());
    }
    const base = this.count;
    let len = 0;
    const lens = [0];
    for (let i = 1; i < n; i++) { len += points[i].distanceTo(points[i - 1]); lens.push(len); }
    const sq = o.square || 0; // superellipse squareness 0..1
    for (let i = 0; i < n; i++) {
      const r = rfn(n > 1 ? lens[i] / (len || 1) : 0, i);
      const ry = o.flat ? r * o.flat : r;
      for (let k = 0; k <= radial; k++) {
        const ang = (k / radial) * TAU + (o.phase || 0);
        let cx = Math.cos(ang), cy = Math.sin(ang);
        if (sq) { const e = 1 - sq * 0.75; cx = Math.sign(cx) * Math.pow(Math.abs(cx), e); cy = Math.sign(cy) * Math.pow(Math.abs(cy), e); }
        const p = V3().copy(points[i]).addScaledVector(norm[i], cx * r).addScaledVector(bin[i], cy * ry);
        const nn = V3().addScaledVector(norm[i], Math.cos(ang) / Math.max(r, 1e-4)).addScaledVector(bin[i], Math.sin(ang) / Math.max(ry, 1e-4)).normalize();
        this.vert(p, nn, lens[i] + (o.uOff || 0), (k / radial) * TAU * r, a, t);
      }
    }
    const R = radial + 1;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < radial; k++) {
      const x = base + i * R + k, y = x + R;
      this.i.push(x, x + 1, y, x + 1, y + 1, y);
    }
    if (o.caps !== false) {
      for (const end of [0, n - 1]) {
        const r = rfn(end === 0 ? 0 : 1, end);
        if (r < 1e-3) continue;
        const nn = tang[end].clone(); if (end === 0) nn.negate();
        const c = this.vert(points[end], nn, 0, 0, a, t);
        const ring = [];
        for (let k = 0; k <= radial; k++) {
          const src = base + end * R + k;
          const p = V3(this.p[src * 3], this.p[src * 3 + 1], this.p[src * 3 + 2]);
          ring.push(this.vert(p, nn, p.x - points[end].x, p.z - points[end].z, a, t));
        }
        for (let k = 0; k < radial; k++) { if (end === 0) this.tri(c, ring[k + 1], ring[k]); else this.tri(c, ring[k], ring[k + 1]); }
      }
    }
    return this;
  }

  cyl(p0, p1, r0, r1, radial, o = {}) {
    return this.tube([p0, p1], (s, i) => (i === 0 ? r0 : r1), radial, o);
  }

  // surface of revolution about local y; profile [[r, y], ...]
  lathe(profile, segs, m, o = {}) {
    let sweep = 0;
    for (let i = 1; i < profile.length; i++) sweep += (profile[i][0] + profile[i - 1][0]) * (profile[i][1] - profile[i - 1][1]);
    const pts = sweep < -1e-7 ? profile.slice().reverse() : profile;
    const g = new Geo();
    let acc = 0;
    const arc = pts.map((p, i) => (i ? (acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0));
    // duplicate profile points at sharp corners so normals stay crisp
    const parts = [[0]];
    for (let i = 1; i < pts.length; i++) {
      parts[parts.length - 1].push(i);
      if (i < pts.length - 1) {
        const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1], bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1];
        const c = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) + 1e-9);
        if (c < 0.72) parts.push([i]);
      }
    }
    for (const part of parts) {
      if (part.length < 2) continue;
      g.grid(segs, part.length - 1, (i, j) => {
        const k = part[j], ang = (i / segs) * TAU;
        return { p: V3(Math.cos(ang) * pts[k][0], pts[k][1], -Math.sin(ang) * pts[k][0]), u: (i / segs) * TAU * Math.max(pts[k][0], 0.05), v: arc[k] };
      }, o);
    }
    return this.append(g, m);
  }

  append(g, m) {
    const base = this.count;
    const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const flip = m ? m.determinant() < 0 : false;
    for (let i = 0; i < g.count; i++) {
      _v.set(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]);
      _n.set(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]);
      if (m) { _v.applyMatrix4(m); _n.applyMatrix3(nm).normalize(); }
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
      this.u.push(g.u[i * 2], g.u[i * 2 + 1]);
      for (let k = 0; k < 4; k++) this.a.push(g.a[i * 4 + k]);
      for (let k = 0; k < 3; k++) this.t.push(g.t[i * 3 + k]);
      this.count++;
    }
    for (let i = 0; i < g.i.length; i += 3) {
      if (flip) this.i.push(base + g.i[i], base + g.i[i + 2], base + g.i[i + 1]);
      else this.i.push(base + g.i[i], base + g.i[i + 1], base + g.i[i + 2]);
    }
    return this;
  }

  // flat polygon (convex or simple) in a plane: pts are Vector3 in order, extruded by vector d
  prism(pts, d, o = {}) {
    const { a, t } = Geo.opt(o);
    const n = pts.length;
    const normal = V3();
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; normal.x += (p.y - q.y) * (p.z + q.z); normal.y += (p.z - q.z) * (p.x + q.x); normal.z += (p.x - q.x) * (p.y + q.y); }
    normal.normalize();
    const dirOut = d.length() > 1e-6 ? d.clone().normalize() : normal.clone();
    const ax = Math.abs(normal.x) > 0.7 ? V3(0, 0, 1) : V3(1, 0, 0);
    const tu = V3().crossVectors(normal, ax).normalize(), tv = V3().crossVectors(normal, tu);
    const contour = pts.map(p => new THREE.Vector2(p.dot(tu), p.dot(tv)));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    const cap = (offset, nn) => {
      const ids = pts.map(p => { const q = p.clone().add(offset); return this.vert(q, nn, p.dot(tu), p.dot(tv), a, t); });
      for (const f of faces) {
        const p0 = pts[f[0]], p1 = pts[f[1]], p2 = pts[f[2]];
        const cr = V3().subVectors(p1, p0).cross(V3().subVectors(p2, p0));
        if (cr.dot(nn) > 0) this.tri(ids[f[0]], ids[f[1]], ids[f[2]]); else this.tri(ids[f[0]], ids[f[2]], ids[f[1]]);
      }
    };
    const front = normal.dot(dirOut) >= 0 ? normal.clone() : normal.clone().negate();
    if (d.length() <= 1e-6 && o.face) { cap(d, front.dot(o.face) >= 0 ? front : front.clone().negate()); return this; }
    cap(d, front);
    if (d.length() > 1e-6) cap(V3(), front.clone().negate());
    if (d.length() > 1e-6) {
      const cen = V3(); pts.forEach(p => cen.add(p)); cen.divideScalar(n);
      let acc = 0;
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n];
        const e = V3().subVectors(q, p);
        const nn = V3().crossVectors(e, d).normalize();
        const mid = V3().addVectors(p, q).multiplyScalar(0.5).sub(cen);
        let flip = false;
        if (nn.dot(mid) < 0) { nn.negate(); flip = true; }
        const L = e.length();
        const i0 = this.vert(p, nn, acc, 0, a, t), i1 = this.vert(q, nn, acc + L, 0, a, t);
        const i2 = this.vert(q.clone().add(d), nn, acc + L, d.length(), a, t), i3 = this.vert(p.clone().add(d), nn, acc, d.length(), a, t);
        const cr = V3().subVectors(q, p).cross(V3().subVectors(q.clone().add(d), p));
        if (cr.dot(nn) > 0) this.quad(i0, i1, i2, i3); else this.quad(i0, i3, i2, i1);
        acc += L;
      }
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 4));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.t, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// matrix helpers
const mT = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const mAt = (p, rx = 0, ry = 0, rz = 0, s = 1) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  return new THREE.Matrix4().compose(p, q, V3(s, s, s));
};
// matrix placing a unit object with local +y along dir
const mAlong = (p, dir) => {
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
  return new THREE.Matrix4().compose(p, q, V3(1, 1, 1));
};
const catenary = (a, b, sag, n) => {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; const p = V3().lerpVectors(a, b, t); p.y -= sag * 4 * t * (1 - t); out.push(p); }
  return out;
};
const spline = (pts, n, closed = false) => {
  const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  return c.getPoints(n);
};
