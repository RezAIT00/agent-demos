// A small procedural geometry kit: every mesh in the city is built from these.
import * as THREE from 'three';

export class Builder {
  constructor() { this.p = []; this.n = []; this.m = []; this.stack = []; this.mtx = null; this.nm = new THREE.Matrix3(); }

  push(matrix) {
    this.stack.push(this.mtx);
    this.mtx = this.mtx ? this.mtx.clone().multiply(matrix) : matrix.clone();
    this.nm.getNormalMatrix(this.mtx);
  }

  pop() { this.mtx = this.stack.pop(); if (this.mtx) this.nm.getNormalMatrix(this.mtx); }

  at(x, y, z, rotY, fn) {
    const m = new THREE.Matrix4().makeRotationY(rotY || 0);
    m.setPosition(x, y, z);
    this.push(m); fn(); this.pop();
  }

  tri(a, b, c, na, nb, nc, mat) {
    const v = new THREE.Vector3();
    for (const [pt, nn] of [[a, na], [b, nb], [c, nc]]) {
      v.set(pt[0], pt[1], pt[2]);
      if (this.mtx) v.applyMatrix4(this.mtx);
      this.p.push(v.x, v.y, v.z);
      v.set(nn[0], nn[1], nn[2]);
      if (this.mtx) v.applyMatrix3(this.nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.m.push(mat);
    }
  }

  // quad a-b-c-d counter-clockwise as seen from the front
  quad(a, b, c, d, mat, normal) {
    let nn = normal;
    if (!nn) {
      const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const w = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      const c0 = u.cross(w).normalize();
      nn = [c0.x, c0.y, c0.z];
    }
    this.tri(a, b, c, nn, nn, nn, mat);
    this.tri(a, c, d, nn, nn, nn, mat);
  }

  // axis-aligned box centred at (cx, cy, cz); faces: set of 'px nx py ny pz nz' to omit
  box(cx, cy, cz, sx, sy, sz, mat, skip = '') {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    if (!skip.includes('px')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], mat, [1, 0, 0]);
    if (!skip.includes('nx')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], mat, [-1, 0, 0]);
    if (!skip.includes('py')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], mat, [0, 1, 0]);
    if (!skip.includes('ny')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mat, [0, -1, 0]);
    if (!skip.includes('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mat, [0, 0, 1]);
    if (!skip.includes('nz')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], mat, [0, 0, -1]);
  }

  // box with chamfered edges (catches highlights like real concrete and stone)
  chamferBox(cx, cy, cz, sx, sy, sz, c, mat) {
    const h = [sx / 2, sy / 2, sz / 2];
    const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
    const P = (ax, sg, u, v) => {
      // point on face (ax, sg) at in-face signs (u, v)
      const o = [0, 0, 0];
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      o[ax] = sg * h[ax]; o[a1] = u * (h[a1] - c); o[a2] = v * (h[a2] - c);
      return [o[0] + cx, o[1] + cy, o[2] + cz];
    };
    const N = (ax, sg) => { const o = [0, 0, 0]; o[ax] = sg; return o; };
    for (const [ax, sg] of faces) {
      const q = [P(ax, sg, -1, -1), P(ax, sg, 1, -1), P(ax, sg, 1, 1), P(ax, sg, -1, 1)];
      if (sg < 0) q.reverse();
      this.quad(q[0], q[1], q[2], q[3], mat, N(ax, sg));
    }
    // edges
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
        const mk = (face, t) => {
          const o = [0, 0, 0];
          o[ax] = t * (h[ax] - c);
          o[a1] = s1 * (face === 1 ? h[a1] : h[a1] - c);
          o[a2] = s2 * (face === 2 ? h[a2] : h[a2] - c);
          return [o[0] + cx, o[1] + cy, o[2] + cz];
        };
        const nn = [0, 0, 0]; nn[a1] = s1 * Math.SQRT1_2; nn[a2] = s2 * Math.SQRT1_2;
        const q = [mk(1, -1), mk(2, -1), mk(2, 1), mk(1, 1)];
        this.orientedQuad(q, nn, mat);
      }
    }
    // corners
    for (const sx2 of [-1, 1]) for (const sy2 of [-1, 1]) for (const sz2 of [-1, 1]) {
      const s = [sx2, sy2, sz2];
      const pts = [0, 1, 2].map((f) => {
        const o = [0, 1, 2].map((a) => s[a] * (a === f ? h[a] : h[a] - c));
        return [o[0] + cx, o[1] + cy, o[2] + cz];
      });
      const k = 1 / Math.sqrt(3), nn = [sx2 * k, sy2 * k, sz2 * k];
      this.orientedTri(pts, nn, mat);
    }
  }

  orientedTri(p, nn, mat) {
    const u = new THREE.Vector3(...p[1]).sub(new THREE.Vector3(...p[0]));
    const w = new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0]));
    if (u.cross(w).dot(new THREE.Vector3(...nn)) < 0) this.tri(p[0], p[2], p[1], nn, nn, nn, mat);
    else this.tri(p[0], p[1], p[2], nn, nn, nn, mat);
  }

  orientedQuad(q, nn, mat) {
    this.orientedTri([q[0], q[1], q[2]], nn, mat);
    this.orientedTri([q[0], q[2], q[3]], nn, mat);
  }

  // vertical cylinder / cone frustum
  cylinder(cx, cy, cz, rb, rt, h, seg, mat, caps = true) {
    const y0 = cy, y1 = cy + h;
    const slope = (rb - rt) / h;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const k = 1 / Math.hypot(1, slope);
      const n0 = [c0 * k, slope * k, s0 * k], n1 = [c1 * k, slope * k, s1 * k];
      const p00 = [cx + c0 * rb, y0, cz + s0 * rb], p10 = [cx + c1 * rb, y0, cz + s1 * rb];
      const p01 = [cx + c0 * rt, y1, cz + s0 * rt], p11 = [cx + c1 * rt, y1, cz + s1 * rt];
      this.tri(p00, p11, p10, n0, n1, n1, mat);
      this.tri(p00, p01, p11, n0, n0, n1, mat);
      if (caps) {
        if (rt > 0) this.tri([cx, y1, cz], p11, p01, [0, 1, 0], [0, 1, 0], [0, 1, 0], mat);
        if (rb > 0) this.tri([cx, y0, cz], p00, p10, [0, -1, 0], [0, -1, 0], [0, -1, 0], mat);
      }
    }
  }

  // flat-topped ring (annulus) with inner and outer walls, between y0 and y0+h
  ring(cx, y0, cz, ri, ro, h, seg, mat, topMat = mat, a0 = 0, a1 = Math.PI * 2) {
    for (let i = 0; i < seg; i++) {
      const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const P = (c, s, r, y) => [cx + c * r, y, cz + s * r];
      const y1 = y0 + h;
      this.quad(P(c0, s0, ri, y1), P(c1, s1, ri, y1), P(c1, s1, ro, y1), P(c0, s0, ro, y1), topMat, [0, 1, 0]);
      this.quad(P(c0, s0, ro, y0), P(c1, s1, ro, y0), P(c1, s1, ri, y0), P(c0, s0, ri, y0), mat, [0, -1, 0]);
      this.tri(P(c0, s0, ro, y0), P(c0, s0, ro, y1), P(c1, s1, ro, y1), [c0, 0, s0], [c0, 0, s0], [c1, 0, s1], mat);
      this.tri(P(c0, s0, ro, y0), P(c1, s1, ro, y1), P(c1, s1, ro, y0), [c0, 0, s0], [c1, 0, s1], [c1, 0, s1], mat);
      this.tri(P(c0, s0, ri, y0), P(c1, s1, ri, y1), P(c0, s0, ri, y1), [-c0, 0, -s0], [-c1, 0, -s1], [-c0, 0, -s0], mat);
      this.tri(P(c0, s0, ri, y0), P(c1, s1, ri, y0), P(c1, s1, ri, y1), [-c0, 0, -s0], [-c1, 0, -s1], [-c1, 0, -s1], mat);
    }
  }

  // square-section beam from a to b
  beam(a, b, w, h, mat) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const len = d.length();
    d.normalize();
    const up = Math.abs(d.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = d.clone().cross(up).normalize();
    const top = side.clone().cross(d).normalize();
    const m = new THREE.Matrix4().makeBasis(d, top, side);
    m.setPosition(A.clone().add(B).multiplyScalar(0.5));
    this.push(m);
    this.box(0, 0, 0, len, h, w, mat);
    this.pop();
  }

  // round tube along a polyline
  tube(points, r, seg, mat) {
    const pts = points.map((p) => new THREE.Vector3(...p));
    const rings = [];
    let prevSide = null;
    for (let i = 0; i < pts.length; i++) {
      const d = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      let side = prevSide ? prevSide.clone() : (Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
      side.sub(d.clone().multiplyScalar(side.dot(d))).normalize();
      prevSide = side;
      const bin = d.clone().cross(side);
      const ring = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2;
        const nn = side.clone().multiplyScalar(Math.cos(a)).add(bin.clone().multiplyScalar(Math.sin(a)));
        ring.push([pts[i].clone().add(nn.clone().multiplyScalar(r)).toArray(), nn.toArray()]);
      }
      rings.push(ring);
    }
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let k = 0; k < seg; k++) {
        const [p0, n0] = rings[i][k], [p1, n1] = rings[i][k + 1], [q0, m0] = rings[i + 1][k], [q1, m1] = rings[i + 1][k + 1];
        this.tri(p0, p1, q1, n0, n1, m1, mat);
        this.tri(p0, q1, q0, n0, m1, m0, mat);
      }
    }
  }

  // a 1.1 m railing along a straight run: posts, two rails and a kick plate
  railing(a, b, mat, opts = {}) {
    const { height = 1.1, spacing = 1.5, detail = true, kick = true } = opts;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    const n = Math.max(1, Math.round(len / spacing));
    if (detail) {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        this.box(a[0] + dx * t, a[1] + dy * t + height / 2, a[2] + dz * t, 0.05, height, 0.05, mat);
      }
    }
    const rail = (h, w, hh) => this.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], w, hh, mat);
    rail(height, 0.07, 0.06);
    if (detail) { rail(height * 0.55, 0.025, 0.025); if (kick) rail(0.08, 0.012, 0.15); }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  get triangles() { return this.p.length / 9; }
}

// An instanced mesh with a per-instance vec4, and optional levels of detail that are
// re-selected on the CPU from the camera position each frame.
export class LodField {
  constructor(geoms, material, items, { distances, radius, group, castCull = true }) {
    this.items = items;                       // [{m: Matrix4, p: [4], c: Vector3}]
    this.distances = distances;
    this.radius = radius;
    this.castCull = castCull;
    this.meshes = geoms.map((g) => {
      const geo = g.clone();
      const param = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, items.length) * 4), 4);
      param.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iParam', param);
      const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.count = 0;
      group.add(mesh);
      return mesh;
    });
    this.sphere = new THREE.Sphere(new THREE.Vector3(), radius);
  }

  update(camera, frustum, lodBias = 1, maxDist = Infinity) {
    const counts = this.meshes.map(() => 0);
    const cam = camera.position;
    for (const it of this.items) {
      const dist = Math.max(0, it.c.distanceTo(cam) - this.radius);
      if (dist > maxDist) continue;
      if (this.castCull && dist > 1) {
        this.sphere.center.copy(it.c);
        if (!frustum.intersectsSphere(this.sphere)) continue;
      }
      let lod = 0;
      while (lod < this.distances.length && dist > this.distances[lod] * lodBias) lod++;
      if (lod >= this.meshes.length) continue;
      const mesh = this.meshes[lod], i = counts[lod]++;
      it.m.toArray(mesh.instanceMatrix.array, i * 16);
      const pa = mesh.geometry.attributes.iParam.array;
      pa[i * 4] = it.p[0]; pa[i * 4 + 1] = it.p[1]; pa[i * 4 + 2] = it.p[2]; pa[i * 4 + 3] = it.p[3];
    }
    for (let k = 0; k < this.meshes.length; k++) {
      const mesh = this.meshes[k];
      mesh.count = counts[k];
      mesh.visible = counts[k] > 0;
      if (counts[k] > 0) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, counts[k] * 16);
        mesh.instanceMatrix.needsUpdate = true;
        const a = mesh.geometry.attributes.iParam;
        a.clearUpdateRanges();
        a.addUpdateRange(0, counts[k] * 4);
        a.needsUpdate = true;
      }
    }
  }

  dispose(group) {
    for (const m of this.meshes) { group.remove(m); m.geometry.dispose(); m.dispose(); }
  }
}
