// ------------------------------------------------------------------ structure batching
// Every vertex carries its own schedule, so each structure is a pure function of t.
const MAT = {
  PLAIN: 0, THATCH: 1, TIMBER: 2, HALFTIMBER: 3, TILES: 4, STONE: 5, BRICK: 6, SLATE: 7, GOTHIC: 8, CONCRETE: 9,
  GLASS: 10, FACADE: 11, STEEL: 12, ARCO: 13, GARDEN: 14, NEON: 15, LAMP: 16, CLOTH: 17, ROAD: 18, DARK: 19,
  STAINED: 20, ENERGY: 21, IRON: 22, LEAD: 23, BRICKPLAIN: 24, PLASTER: 25, SKYLIGHT: 26,
};
const DIE = { NONE: 0, SINK: 1, CRUMBLE: 2, TOPPLE: 3, DISSOLVE: 4, HINGE: 5, SWALLOW: 6 };

class Batch {
  constructor(name) {
    this.name = name;
    this.pos = []; this.nrm = []; this.uv = []; this.mat = []; this.col = []; this.stage = []; this.death = []; this.pivot = []; this.anim = [];
    this.cur = { mat: 0, color: [0.5, 0.5, 0.5], stage: [0, 0.001, 0, 1], death: [999, 1, 0, 0], pivot: [0, 0, 0], anim: [0, 0, 0, 0] };
    this.xf = null;
    this.uOff = 0;
  }
  set(o) { Object.assign(this.cur, o); return this; }
  reset() {
    this.cur = { mat: 0, color: [0.5, 0.5, 0.5], stage: [0, 0.001, 0, 1], death: [999, 1, 0, 0], pivot: [0, 0, 0], anim: [0, 0, 0, 0] };
    this.xf = null;
    return this;
  }
  frame(x, y, z, ang = 0) { this.xf = { x, y, z, c: Math.cos(ang), s: Math.sin(ang), ang }; return this; }
  noframe() { this.xf = null; return this; }
  // local -> world
  P(p) {
    const f = this.xf;
    if (!f) return [p[0], p[1], p[2]];
    return [f.x + p[0] * f.c + p[2] * f.s, f.y + p[1], f.z - p[0] * f.s + p[2] * f.c];
  }
  D(n) {
    const f = this.xf;
    if (!f) return [n[0], n[1], n[2]];
    return [n[0] * f.c + n[2] * f.s, n[1], -n[0] * f.s + n[2] * f.c];
  }
  vert(p, n, u, v) {
    const w = this.P(p), m = this.D(n), c = this.cur;
    this.pos.push(w[0], w[1], w[2]);
    this.nrm.push(m[0], m[1], m[2]);
    this.uv.push(u, v);
    this.mat.push(c.mat);
    this.col.push(c.color[0], c.color[1], c.color[2]);
    this.stage.push(c.stage[0], c.stage[1], c.stage[2], c.stage[3]);
    this.death.push(c.death[0], c.death[1], c.death[2], c.death[3]);
    this.pivot.push(c.pivot[0], c.pivot[1], c.pivot[2]);
    this.anim.push(c.anim[0], c.anim[1], c.anim[2], c.anim[3]);
  }
  faceNormal(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }
  tri(a, b, c, ta = [0, 0], tb = [1, 0], tc = [0.5, 1]) {
    const n = this.faceNormal(a, b, c);
    this.vert(a, n, ta[0], ta[1]); this.vert(b, n, tb[0], tb[1]); this.vert(c, n, tc[0], tc[1]);
  }
  // a,b,c,d counter-clockwise seen from outside
  quad(a, b, c, d, ta, tb, tc, td) {
    if (!ta) {
      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      ta = [0, 0]; tb = [w, 0]; tc = [w, h]; td = [0, h];
    }
    const n = this.faceNormal(a, b, c.every((v, i) => v === b[i]) ? d : c);
    this.vert(a, n, ta[0], ta[1]); this.vert(b, n, tb[0], tb[1]); this.vert(c, n, tc[0], tc[1]);
    this.vert(a, n, ta[0], ta[1]); this.vert(c, n, tc[0], tc[1]); this.vert(d, n, td[0], td[1]);
  }
  // box from y0 upward, centred on (cx, cz) in the current frame
  box(cx, y0, cz, sx, sy, sz, opts = {}) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + sy;
    const vb = opts.vBase ?? y0;
    const t0 = y0 - vb, t1 = y1 - vb, o = this.uOff;
    const side = (a, b, c, d, w) => this.quad(a, b, c, d, [o, t0], [o + w, t0], [o + w, t1], [o, t1]);
    side([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sx); // +z
    side([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], sx); // -z
    side([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sz); // +x
    side([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sz); // -x
    if (opts.top !== false) {
      const m = this.cur.mat;
      if (opts.topMat !== undefined) this.cur.mat = opts.topMat;
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
      this.cur.mat = m;
    }
    if (opts.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  // gabled roof, ridge along local x
  gable(cx, y, cz, sx, sz, rise, opts = {}) {
    const ov = opts.overhang ?? 0.35;
    const x0 = cx - sx / 2 - ov, x1 = cx + sx / 2 + ov;
    const za = cz + sz / 2 + ov, zb = cz - sz / 2 - ov;
    const yl = y - ov * rise / (sz / 2);
    const yr = y + rise;
    const sl = Math.hypot(sz / 2 + ov, yr - yl);
    const roofMat = this.cur.mat, o = this.uOff;
    this.quad([x0, yl, za], [x1, yl, za], [x1, yr, cz], [x0, yr, cz], [o, 0], [o + x1 - x0, 0], [o + x1 - x0, sl], [o, sl]);
    this.quad([x1, yl, zb], [x0, yl, zb], [x0, yr, cz], [x1, yr, cz], [o, 0], [o + x1 - x0, 0], [o + x1 - x0, sl], [o, sl]);
    if (opts.gableMat !== undefined) {
      const keep = this.cur.color;
      this.cur.mat = opts.gableMat;
      if (opts.gableColor) this.cur.color = opts.gableColor;
      const gx0 = cx - sx / 2, gx1 = cx + sx / 2, g0 = cz + sz / 2, g1 = cz - sz / 2, vb = opts.vBase ?? y;
      this.tri([gx1, y, g0], [gx1, y, g1], [gx1, yr - 0.04, cz], [0, y - vb], [sz, y - vb], [sz / 2, yr - vb]);
      this.tri([gx0, y, g1], [gx0, y, g0], [gx0, yr - 0.04, cz], [0, y - vb], [sz, y - vb], [sz / 2, yr - vb]);
      this.cur.mat = roofMat; this.cur.color = keep;
    }
    return this;
  }
  // single sloped plane (lean-to / sawtooth)
  shed(cx, y, cz, sx, sz, rise, opts = {}) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, za = cz + sz / 2, zb = cz - sz / 2;
    this.quad([x0, y, za], [x1, y, za], [x1, y + rise, zb], [x0, y + rise, zb]);
    const m = this.cur.mat;
    if (opts.backMat !== undefined) this.cur.mat = opts.backMat;
    this.quad([x1, y, zb], [x0, y, zb], [x0, y + rise, zb], [x1, y + rise, zb]);
    this.cur.mat = opts.sideMat ?? m;
    this.tri([x1, y, za], [x1, y, zb], [x1, y + rise, zb]);
    this.tri([x0, y, zb], [x0, y, za], [x0, y + rise, zb]);
    this.cur.mat = m;
    return this;
  }
  cylinder(cx, y0, cz, r0, r1, h, segs, opts = {}) {
    const circ = TAU * (r0 + r1) / 2, vb = opts.vBase ?? y0;
    const a0off = opts.rot ?? 0;
    const slope = (r0 - r1) / (h || 1);
    for (let i = 0; i < segs; i++) {
      const a = a0off + i / segs * TAU, b = a0off + (i + 1) / segs * TAU;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const p0 = [cx + ca * r0, y0, cz - sa * r0], p1 = [cx + cb * r0, y0, cz - sb * r0];
      const q1 = [cx + cb * r1, y0 + h, cz - sb * r1], q0 = [cx + ca * r1, y0 + h, cz - sa * r1];
      const na = opts.flat ? null : this.norm([ca, slope, -sa]), nb = opts.flat ? null : this.norm([cb, slope, -sb]);
      const ua = i / segs * circ + this.uOff, ub = (i + 1) / segs * circ + this.uOff;
      const v0 = y0 - vb, v1 = y0 + h - vb;
      if (opts.flat) this.quad(p0, p1, q1, q0, [ua, v0], [ub, v0], [ub, v1], [ua, v1]);
      else {
        this.vert(p0, na, ua, v0); this.vert(p1, nb, ub, v0); this.vert(q1, nb, ub, v1);
        this.vert(p0, na, ua, v0); this.vert(q1, nb, ub, v1); this.vert(q0, na, ua, v1);
      }
      if (opts.cap && r1 > 0.01) this.tri([cx, y0 + h, cz], q0, q1);
    }
    return this;
  }
  norm(n) { const l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }
  cone(cx, y0, cz, r, h, segs, opts = {}) { return this.cylinder(cx, y0, cz, r, 0.001, h, segs, opts); }
  // thin rectangular strut between two points
  beam(a, b, th, th2 = th) {
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2];
    const L = Math.hypot(ax, ay, az) || 1;
    const d = [ax / L, ay / L, az / L];
    let u = Math.abs(d[1]) < 0.95 ? [-d[2], 0, d[0]] : [1, 0, 0];
    u = this.norm(u);
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const c = (p, s, t) => [p[0] + u[0] * s * th / 2 + w[0] * t * th2 / 2, p[1] + u[1] * s * th / 2 + w[1] * t * th2 / 2, p[2] + u[2] * s * th / 2 + w[2] * t * th2 / 2];
    const A = [c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1)];
    const B = [c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], [0, 0], [th, 0], [th, L], [0, L]);
    }
    return this;
  }
  // extruded polygon given as [x,z] list (counter-clockwise from above), optionally tapered/twisted
  loft(rings, opts = {}) {
    // rings: [{y, pts:[[x,z],...]}]
    const n = rings[0].pts.length, vb = opts.vBase ?? rings[0].y;
    const uacc = [0];
    const base = rings[0].pts;
    for (let i = 0; i < n; i++) uacc.push(uacc[i] + Math.hypot(base[(i + 1) % n][0] - base[i][0], base[(i + 1) % n][1] - base[i][1]));
    const normalAt = (ri, i) => {
      const R = rings[ri].pts, a = R[(i + n - 1) % n], b = R[(i + 1) % n];
      const tx = b[0] - a[0], tz = b[1] - a[1];
      const up = rings[Math.min(ri + 1, rings.length - 1)], dn = rings[Math.max(ri - 1, 0)];
      const vx = up.pts[i][0] - dn.pts[i][0], vy = up.y - dn.y, vz = up.pts[i][1] - dn.pts[i][1];
      return this.norm([-tz * vy, tz * vx - tx * vz, tx * vy]);
    };
    for (let r = 0; r < rings.length - 1; r++) {
      const lo = rings[r], hi = rings[r + 1];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = [lo.pts[i][0], lo.y, lo.pts[i][1]], b = [lo.pts[j][0], lo.y, lo.pts[j][1]];
        const c = [hi.pts[j][0], hi.y, hi.pts[j][1]], d = [hi.pts[i][0], hi.y, hi.pts[i][1]];
        const u0 = uacc[i] + this.uOff, u1 = uacc[i + 1] + this.uOff, v0 = lo.y - vb, v1 = hi.y - vb;
        if (opts.smooth) {
          const na = normalAt(r, i), nb = normalAt(r, j), nc = normalAt(r + 1, j), nd = normalAt(r + 1, i);
          this.vert(a, na, u0, v0); this.vert(b, nb, u1, v0); this.vert(c, nc, u1, v1);
          this.vert(a, na, u0, v0); this.vert(c, nc, u1, v1); this.vert(d, nd, u0, v1);
        } else this.quad(a, b, c, d, [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
      }
    }
    if (opts.cap !== false) {
      const top = rings[rings.length - 1];
      let cx = 0, cz = 0;
      for (const p of top.pts) { cx += p[0] / n; cz += p[1] / n; }
      const m = this.cur.mat;
      if (opts.capMat !== undefined) this.cur.mat = opts.capMat;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.tri([cx, top.y, cz], [top.pts[i][0], top.y, top.pts[i][1]], [top.pts[j][0], top.y, top.pts[j][1]]);
      }
      this.cur.mat = m;
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const add = (name, arr, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
    add('position', this.pos, 3); add('normal', this.nrm, 3); add('aUV', this.uv, 2); add('aMat', this.mat, 1);
    add('aColor', this.col, 3); add('aStage', this.stage, 4); add('aDeath', this.death, 4); add('aPivot', this.pivot, 3); add('aAnim', this.anim, 4);
    return g;
  }
  get count() { return this.pos.length / 3; }
}
// regular polygon helper, counter-clockwise seen from above
function ngon(cx, cz, n, rx, rz = rx, rot = 0, rad) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * TAU;
    const m = rad ? rad(a, i) : 1;
    out.push([cx + Math.cos(a) * rx * m, cz - Math.sin(a) * rz * m]);
  }
  return out;
}
function rectPts(cx, cz, w, d, ang = 0, chamfer = 0) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const hw = w / 2, hd = d / 2, k = chamfer;
  const local = k > 0
    ? [[-hw + k, hd], [hw - k, hd], [hw, hd - k], [hw, -hd + k], [hw - k, -hd], [-hw + k, -hd], [-hw, -hd + k], [-hw, hd - k]]
    : [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]];
  return local.map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]);
}

// ------------------------------------------------------------------ structure shader
const STRUCT_VERT = /* glsl */`
  attribute vec2 aUV; attribute float aMat; attribute vec3 aColor;
  attribute vec4 aStage; attribute vec4 aDeath; attribute vec3 aPivot; attribute vec4 aAnim;
  uniform float uTime;
  varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec3 vColor;
  varying vec4 vStage; varying vec4 vDeath; varying float vMat; varying float vOY; varying float vRide; varying float vBase;

  mat3 rotAxisS(vec3 a, float ang) {
    float c = cos(ang), s = sin(ang), o = 1.0 - c;
    return mat3(c + a.x * a.x * o, a.y * a.x * o + a.z * s, a.z * a.x * o - a.y * s,
                a.x * a.y * o - a.z * s, c + a.y * a.y * o, a.z * a.y * o + a.x * s,
                a.x * a.z * o + a.y * s, a.y * a.z * o - a.x * s, c + a.z * a.z * o);
  }
  bool structTransform(out vec3 p, inout vec3 n) {
    float t = uTime;
    p = position;
    if (t < aStage.x || t >= aDeath.x + aDeath.y) return false;
    int anim = int(aAnim.x + 0.5);
    int mode = int(aDeath.z + 0.5);
    vRide = 0.0;
    if (anim == 1 || anim == 4) {
      float a = (anim == 1 ? aAnim.y : (fract(aDeath.w * 7.7) > 0.5 ? 1.0 : -1.0) * (0.9 + fract(aDeath.w * 3.1) * 1.4)) * t + aAnim.z * (anim == 1 ? 1.0 : 0.0) + aDeath.w * 6.28;
      float c = cos(a), s = sin(a);
      vec2 q = p.xz - aPivot.xz;
      p.xz = aPivot.xz + vec2(q.x * c + q.y * s, -q.x * s + q.y * c);
      n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c);
    }
    if (anim == 3 || anim == 4) {
      float pr = clamp((t - aAnim.z) / max(aAnim.w - aAnim.z, 0.001), 0.0, 1.0);
      p.y += aAnim.y * pr;
      vRide = 1.0;
    }
    if (anim == 2) {
      p += n * sin(aUV.x * 2.4 - t * 11.0 + aAnim.z) * aAnim.y * min(aUV.x, 2.0);
    }
    if (anim == 6) { // wheel about a horizontal axle
      mat3 R = rotAxisS(normalize(vec3(aAnim.y, 0.0, aAnim.z)), t * aAnim.w);
      p = aPivot + R * (p - aPivot);
      n = R * n;
    }
    float dk = clamp((t - aDeath.x) / max(aDeath.y, 0.001), 0.0, 1.0);
    if (dk > 0.0) {
      float H = aStage.w - aStage.z;
      if (mode == 1) {
        p.y -= (H + 2.5) * dk * dk;
        p.x += sin(t * 43.0 + aDeath.w * 31.0) * 0.10 * (1.0 - dk);
      } else if (mode == 3) {
        float fa = fract(aDeath.w * 5.37) * 6.2831;
        vec3 axis = vec3(cos(fa), 0.0, sin(fa));
        if (anim == 0 && dot(aAnim.yz, aAnim.yz) > 0.1) axis = normalize(vec3(aAnim.y, 0.0, aAnim.z));
        mat3 R = rotAxisS(axis, dk * dk * 0.95);
        p = aPivot + R * (p - aPivot);
        n = R * n;
        p.y -= smoothstep(0.45, 1.0, dk) * H * 0.92;
      } else if (mode == 5) {
        vec3 axis = normalize(vec3(aAnim.y, 0.0, aAnim.z));
        float k = min(dk * 3.2, 1.0);
        mat3 R = rotAxisS(axis, aAnim.w * k * k);
        p = aPivot + R * (p - aPivot);
        n = R * n;
        p.y -= smoothstep(0.55, 1.0, dk) * (H + 6.0);
      }
    }
    return true;
  }
`;
const STRUCT_MAIN_VERT = /* glsl */`
  void main() {
    vec3 p; vec3 n = normal;
    if (!structTransform(p, n)) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vP = wp.xyz; vN = normalize(mat3(modelMatrix) * n); vUV = aUV; vColor = aColor; vStage = aStage; vDeath = aDeath; vMat = aMat; vOY = position.y; vBase = aPivot.y;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const STRUCT_CUT = /* glsl */`
  varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec3 vColor;
  varying vec4 vStage; varying vec4 vDeath; varying float vMat; varying float vOY; varying float vRide; varying float vBase;
  // construction reveal + crumbling; returns the build edge glow factor
  float structCut(sampler2D noiseTex) {
    float t = uTime;
    float edge = 0.0;
    int m = int(vMat + 0.5);
    float pr = clamp((t - vStage.x) / max(vStage.y - vStage.x, 0.001), 0.0, 1.0);
    float h = vStage.w - vStage.z;
    if (vRide < 0.5 && pr < 1.0) {
      float ry = vStage.z + (h + 0.06) * pr;
      if (m == 10 || m == 11 || m == 13) ry = vStage.z + floor((h + 3.6) * pr / 3.6) * 3.6;
      if (vOY > ry) discard;
      edge = 1.0 - smoothstep(0.0, 0.9, ry - vOY);
    }
    float dk = clamp((t - vDeath.x) / max(vDeath.y, 0.001), 0.0, 1.0);
    int mode = int(vDeath.z + 0.5);
    if (dk > 0.0) {
      vec2 q = vec2(vP.x + vP.z * 0.7, vOY * 1.3 + vP.z * 0.3);
      float nn = texture(noiseTex, q * 0.035).g * 0.65 + texture(noiseTex, q * 0.17).b * 0.35;
      if (mode == 1) {
        if (nn < smoothstep(0.55, 1.0, dk) * 1.15 - 0.1) discard;
      } else if (mode == 2) {
        float cy = vStage.w + 1.5 - (h + 3.5) * dk;
        if (vOY + (nn - 0.5) * 3.0 > cy) discard;
      } else if (mode == 4) {
        float rel = (vOY - vStage.z) / max(h, 1.0);
        // consumed from the top down, with vine-eaten holes just below, so little is left hanging
        if (rel > 1.3 - 1.35 * dk + (texture(noiseTex, vP.xz * 0.045).g - 0.5) * 0.25) discard;
        if (nn < dk * 1.25 - 0.3 + rel * dk * 0.35) discard;
      } else if (mode == 6) {
        // one ragged front for a whole multi-part building (vBase = its ground height), eaten from the
        // top down so that nothing is ever left hanging above what has already gone
        // the ragged edge varies across the ground plan only, so an upright member is cut once, not dashed
        float across = texture(noiseTex, vP.xz * 0.045).g;
        if (vOY > vBase + 66.0 - 72.0 * dk + (across - 0.5) * 7.0) discard;
        if (nn < dk * 0.9 - 0.55) discard;
      } else if (mode == 3 || mode == 5) {
        if (nn < smoothstep(0.5, 1.0, dk) * 1.1 - 0.1) discard;
      }
    }
    return edge;
  }
`;

function structMaterial() {
  return shaderMat({
    uniforms: { ...G },
    side: THREE.DoubleSide,
    vertexShader: STRUCT_VERT + STRUCT_MAIN_VERT,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + STRUCT_CUT + /* glsl */`
      uniform float uLit;
      uniform float uRuin;
      uniform samplerCube uEnv;
      uniform vec3 uEnvCenter;
      uniform float uUseEnv;

      // box-filtered periodic pulse (duty d) -- antialiased bricks, windows, tiles
      float pint(float x, float d) { return floor(x) * d + min(fract(x), d); }
      float pulses(float x, float d) {
        float w = max(fwidth(x), 1e-4);
        return (pint(x + 0.5 * w, d) - pint(x - 0.5 * w, d)) / w;
      }
      float inside(float x, float d, float off) { return pulses(x - off, d); }

      // a window that may be lit; ids are stable so lights twinkle deterministically
      float windowLight(vec2 id, float seed, float prob, out float warmth) {
        float r = hash13(vec3(id, seed * 91.7));
        float period = 0.9 + r * 2.6;
        float phase = floor((uTime + r * 17.0) / period);
        float on = step(hash13(vec3(id + 17.0, phase + seed * 13.0)), prob);
        warmth = hash13(vec3(id + 41.0, seed));
        if (uTime > 47.9) {
          float die = 48.05 + hash13(vec3(id + 5.0, seed * 3.0)) * 2.2;
          if (uTime > die) on = 0.0;
          else if (uTime > die - 0.35) on *= step(0.5, hash13(vec3(id, floor(uTime * 22.0))));
        }
        return on;
      }

      // smooth 3D value noise: no stretching on any face, whichever way it points
      float vn3(vec3 p) {
        vec3 i = floor(p), f = p - i;
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x);
        float b = mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x);
        float c = mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x);
        float d = mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x);
        return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
      }

      vec3 envRefl(vec3 R) {
        if (uUseEnv > 0.5) {
          vec3 d = normalize((vP - uEnvCenter) + R * 130.0);
          return textureLod(uEnv, d, 0.0).rgb;
        }
        return skyBase(R) * (R.y < 0.0 ? 0.35 : 1.0);
      }

      void main() {
        if (vP.y < uClipY) discard;
        float edge = structCut(uNoise);
        float dk0 = clamp((uTime - vDeath.x) / max(vDeath.y, 0.001), 0.0, 1.0);
        int m = int(vMat + 0.5);
        vec3 V = normalize(uCamPos - vP);
        vec3 N = normalize(vN);
        bool back = !gl_FrontFacing;
        if (back) N = -N;
        float u = vUV.x, v = vUV.y;
        float seed = vDeath.w;
        vec3 col = vColor;
        float rough = 0.85, spec = 0.0, ao = 1.0, trans = 0.0, wrap = 0.08;
        vec3 emis = vec3(0.0);
        float hAbove = vOY - vStage.z;
        vec4 n1 = nz(vec2(u, v) * 0.043 + seed * 3.7);
        vec4 n2 = nz(vec2(u, v) * 0.31 + seed * 1.9);
        float dist = length(uCamPos - vP);
        float glassAmt = 0.0;

        if (m == 0) {
          col *= 0.75 + 0.5 * n2.g;
        } else if (m == 1) { // thatch
          float streak = nz(vec2(u * 0.55, v * 0.06) + seed).a;
          float layer = pulses(v / 0.85 + n2.r * 0.25, 0.82);
          col *= (0.55 + 0.9 * streak) * mix(0.55, 1.08, layer);
          col *= 0.8 + 0.4 * n1.g;
          rough = 1.0; trans = 0.2; wrap = 0.25;
        } else if (m == 2) { // timber
          float plank = pulses(u / 0.42, 0.86);
          float id = floor(u / 0.42);
          col *= (0.65 + 0.7 * hash11(id + seed * 51.0)) * mix(0.5, 1.0, plank);
          col *= 0.75 + 0.5 * nz(vec2(u * 0.9, v * 0.09)).b;
        } else if (m == 3) { // half-timbered
          float fh = 2.7;
          vec2 cell = vec2(floor(u / 1.7), floor(v / fh));
          float r = hash13(vec3(cell, seed * 37.0));
          if (v < fh * 0.95) {
            // ground floor in rubble stone
            vec2 sq = vec2(u / 0.8 + floor(v / 0.42) * 0.37, v / 0.42);
            col = mix(vec3(0.22, 0.18, 0.14), vec3(0.34, 0.28, 0.20), hash12(floor(sq) + seed)) * (0.8 + 0.4 * n2.g);
          } else {
            col *= 0.86 + 0.28 * n2.r;
            float post = pulses(u / 1.7 + 0.06, 0.12);
            float beam = pulses(v / fh + 0.07, 0.13);
            float diag = 0.0;
            if (r > 0.55) {
              float fu = fract(u / 1.7), fv = fract(v / fh);
              float d1 = r > 0.78 ? abs(fu - fv) : abs(1.0 - fu - fv);
              diag = 1.0 - smoothstep(0.05, 0.05 + fwidth(u / 1.7) * 1.2, d1);
            }
            float frameW = max(max(post, beam), diag);
            col = mix(col, vec3(0.060, 0.036, 0.022), sat(frameW));
          }
          // windows
          float wx = inside(u / 1.7, 0.44, 0.31), wy = inside(v / fh, 0.40, 0.34);
          float win = wx * wy * step(0.42, hash13(vec3(cell, seed * 11.0 + 3.0)));
          if (v < 0.9) win = 0.0;
          if (win > 0.01) {
            float warm; float on = windowLight(cell, seed, uLit, warm);
            col = mix(col, vec3(0.035, 0.03, 0.035), win);
            emis += win * on * mix(vec3(2.4, 1.05, 0.28), vec3(2.8, 1.7, 0.62), warm);
          }
          ao = 0.65 + 0.35 * smoothstep(0.0, 3.0, v);
        } else if (m == 4) { // clay tiles
          float row = v / 0.52;
          float tu = u / 0.55 + mod(floor(row), 2.0) * 0.5;
          float h = hash12(vec2(floor(tu), floor(row)) + seed * 33.0);
          float lap = pulses(row, 0.80);
          col *= mix(0.78, 1.22, mix(0.5, h, sat(1.0 - fwidth(tu) * 1.2))) * mix(0.56, 1.06, lap);
          col = mix(col, vec3(0.10, 0.11, 0.045), smoothstep(0.62, 0.8, n1.r) * 0.45);
          col *= 0.82 + 0.36 * n2.g;
          rough = 0.65; spec = 0.12;
        } else if (m == 5 || m == 8) { // ashlar
          float rh = m == 8 ? 0.72 : 0.62;
          float row = v / rh;
          float su = u / 1.35 + hash11(floor(row) * 3.3) ;
          float h = hash12(vec2(floor(su), floor(row)) + seed * 21.0);
          float mortar = pulses(row, 0.90) * pulses(su, 0.94);
          col *= mix(0.82, 1.18, mix(0.5, h, sat(1.0 - fwidth(su) * 1.2))) * mix(0.66, 1.0, mortar);
          col *= 0.8 + 0.4 * n1.g;
          col *= 1.0 - 0.25 * smoothstep(0.52, 0.75, nz(vec2(u * 0.13, v * 0.012)).r);
          ao = 0.6 + 0.4 * smoothstep(-0.5, m == 8 ? 9.0 : 4.0, hAbove);
          col = mix(col, vec3(0.07, 0.10, 0.035), smoothstep(0.60, 0.78, n1.b) * (1.0 - smoothstep(0.0, 4.0, hAbove)) * 0.8);
        } else if (m == 6 || m == 24) { // brick
          float row = v / 0.38;
          float su = u / 0.8 + mod(floor(row), 2.0) * 0.5;
          float h = hash12(vec2(floor(su), floor(row)) + seed * 17.0);
          float mortar = pulses(row, 0.82) * pulses(su, 0.9);
          col = mix(vec3(0.26, 0.20, 0.15), col * mix(0.72, 1.25, mix(0.5, h, sat(1.0 - fwidth(su) * 1.4))), mix(0.82, mortar, sat(1.0 - fwidth(row) * 0.8)));
          col *= 0.72 + 0.55 * n1.g;
          if (m == 6) {
            vec2 cell = vec2(floor(u / 3.0), floor((v - 0.8) / 3.9));
            float fu = fract(u / 3.0) - 0.5, fv = fract((v - 0.8) / 3.9);
            float wx = inside(u / 3.0, 0.46, 0.27);
            float arch = 0.70 + 0.12 * sqrt(sat(1.0 - fu * fu / 0.053));
            float wy = smoothstep(0.16, 0.18, fv) * (1.0 - smoothstep(arch - 0.015, arch + 0.015, fv));
            float win = wx * wy * step(0.6, v) * step(v, vStage.w - vStage.z - 1.2);
            float frameL = max(pulses(u / 0.75, 0.12), pulses(v / 0.95, 0.12));
            if (win > 0.01) {
              float warm; float on = windowLight(cell, seed, uLit * 1.15, warm);
              vec3 pane = vec3(0.030, 0.034, 0.042) + envRefl(reflect(-V, N)) * 0.05;
              col = mix(col, mix(pane, vec3(0.05, 0.035, 0.025), frameL), win);
              emis += win * (1.0 - frameL) * on * mix(vec3(2.2, 0.85, 0.20), vec3(2.6, 1.5, 0.55), warm);
            }
          }
          ao = 0.65 + 0.35 * smoothstep(0.0, 5.0, v);
        } else if (m == 7 || m == 23) { // slate / lead
          float row = v / (m == 7 ? 0.5 : 2.4);
          float lap = pulses(row, m == 7 ? 0.82 : 0.93);
          float seam = m == 23 ? pulses(u / 0.9, 0.86) : 1.0;
          float h = hash12(vec2(floor(u / 0.6), floor(row)) + seed * 7.0);
          col *= mix(0.68, 1.04, lap) * mix(0.72, 1.0, seam) * (0.88 + 0.24 * mix(0.5, h, sat(1.0 - fwidth(u / 0.6))));
          col *= 0.8 + 0.4 * n1.g;
          if (m == 23) col = mix(col, vec3(0.10, 0.20, 0.16), smoothstep(0.55, 0.75, n1.a) * 0.6);
          rough = 0.42; spec = 0.35;
        } else if (m == 9) { // concrete
          float j = pulses(u / 3.2, 0.985) * pulses(v / 2.4, 0.98);
          col *= mix(0.6, 1.0, j) * (0.82 + 0.32 * n1.g) * (0.92 + 0.16 * n2.b);
          col *= 1.0 - 0.2 * smoothstep(0.55, 0.75, nz(vec2(u * 0.09, v * 0.01)).g);
          ao = 0.7 + 0.3 * smoothstep(0.0, 3.0, hAbove);
        } else if (m == 10) { // glass curtain wall
          vec2 cell = vec2(floor(u / 2.1), floor(v / 3.6));
          float mull = 1.0 - pulses(u / 2.1 + 0.03, 0.935);
          float floorLine = 1.0 - pulses(v / 3.6, 0.80);
          vec2 jit = vec2(hash13(vec3(cell, seed * 5.0)), hash13(vec3(cell + 9.0, seed))) - 0.5;
          vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-4));
          vec3 Ng = normalize(N + T * (jit.x * 0.05 + (n1.r - 0.5) * 0.06) + vec3(0.0, jit.y * 0.04, 0.0));
          vec3 R = reflect(-V, Ng);
          float F = 0.36 + 0.64 * pow(1.0 - sat(dot(Ng, V)), 3.0);
          // curtain walls pick up the golden sky: lift the reflected ray toward the horizon band
          vec3 refl = mix(envRefl(R), skyBase(normalize(vec3(R.x, abs(R.y) * 0.5 + 0.05, R.z))), 0.35) * mix(vec3(1.0), vColor * 2.4, 0.55) * 1.12;
          vec3 body = vColor * 0.10 * (hemiAmbient(N) + uSunCol * max(dot(N, uSunDir), 0.0) * 0.25);
          vec3 glassCol = body + refl * (F * 0.9 + 0.06);
          float sunGl = pow(max(dot(R, uSunDir), 0.0), 220.0);
          glassCol += uSunCol * sunGl * 1.4;
          vec3 frameCol = mix(vColor * 0.5 + 0.12, vec3(0.45, 0.42, 0.38), hash11(seed * 13.0));
          float warm; float on = windowLight(cell, seed, uLit * 0.34, warm);
          float pane = (1.0 - mull) * (1.0 - floorLine);
          emis += glassCol * pane;
          emis += pane * on * mix(vec3(0.95, 0.52, 0.18), vec3(0.55, 0.78, 1.0), step(0.80, warm)) * (0.3 + 0.6 * hash12(cell + seed)) * step(0.28, fract(v / 3.6));
          col = frameCol * sat(mull + floorLine);
          glassAmt = pane;
          rough = 0.3; spec = 0.2;
        } else if (m == 11) { // punched-window facade
          vec2 cell = vec2(floor(u / 2.4), floor(v / 3.3));
          col *= 0.84 + 0.3 * n1.g;
          float win = inside(u / 2.4, 0.56, 0.22) * inside(v / 3.3, 0.55, 0.26) * step(v, vStage.w - vStage.z - 0.8);
          float shop = step(v, 3.0) * inside(u / 3.6, 0.86, 0.07) * step(0.35, v);
          win = max(win * step(3.0, v), shop);
          if (win > 0.01) {
            float warm; float on = windowLight(cell, seed, shop > 0.1 ? uLit * 1.1 : uLit * 0.55, warm);
            vec3 R = reflect(-V, N);
            vec3 pane = vec3(0.022, 0.028, 0.038) + envRefl(R) * (0.10 + 0.16 * hash12(cell + 3.0));
            col = col * (1.0 - win);
            emis += pane * win;
            emis += win * on * mix(vec3(1.05, 0.52, 0.17), vec3(0.6, 0.78, 0.95), step(0.84, warm)) * (0.4 + 0.6 * warm);
            col += vec3(0.0);
          }
          float ledge = 1.0 - pulses(v / 3.3 + 0.07, 0.90);
          col *= 1.0 - 0.32 * ledge * step(3.0, v);
          col *= mix(1.0, 0.82, (1.0 - pulses(u / 7.2 + 0.05, 0.9)) * step(0.5, fract(seed * 9.0)));
          ao = 0.7 + 0.3 * smoothstep(0.0, 6.0, v);
        } else if (m == 12) { // dark steel
          col *= 0.7 + 0.6 * n2.g; rough = 0.35; spec = 0.5;
        } else if (m == 22) { // painted / rusting iron
          col *= 0.65 + 0.7 * n2.g;
          col = mix(col, vec3(0.19, 0.07, 0.025), smoothstep(0.52, 0.72, n1.r) * 0.6);
          rough = 0.45; spec = 0.35;
        } else if (m == 13) { // arcology skin
          vec2 cell = vec2(floor(u / 3.0), floor(v / 3.6));
          float fv = v / 3.6;
          float glassBand = inside(fv, 0.50, 0.30);
          float rib = 1.0 - pulses(u / 6.0, 0.93);
          float g = glassBand * (1.0 - rib);
          vec3 R = reflect(-V, N);
          float F = 0.34 + 0.66 * pow(1.0 - sat(dot(N, V)), 3.0);
          vec3 pane = vec3(0.035, 0.12, 0.17) + mix(envRefl(R), skyBase(normalize(vec3(R.x, abs(R.y) * 0.5 + 0.05, R.z))), 0.4) * F * vec3(0.72, 0.98, 1.12);
          float warm; float on = windowLight(cell, seed, uLit * 0.30, warm);
          emis += g * (pane + on * mix(vec3(0.20, 0.75, 0.95), vec3(0.95, 0.68, 0.40), step(0.55, warm)) * 0.7);
          col = vColor * (0.88 + 0.2 * n1.g) * (1.0 - g);
          float ring = 1.0 - pulses(v / 14.4 + 0.02, 0.975);
          float ringOn = uTime < 48.1 + hash11(floor(v / 14.4) + seed * 9.0) * 1.8 ? 1.0 : 0.0;
          emis += vec3(0.15, 1.25, 1.55) * ring * 1.5 * ringOn;
          rough = 0.35; spec = 0.3;
        } else if (m == 14) { // hanging gardens
          vec2 q = vec2(u, v);
          vec4 g1 = nz(q * 0.021 + seed), g2 = nz(q * 0.057 + g1.gb * 0.4);
          col = mix(vec3(0.028, 0.070, 0.016), vec3(0.17, 0.235, 0.036), smoothstep(0.34, 0.68, g1.r * 0.45 + g2.g * 0.55));
          col *= 0.62 + 0.8 * g2.r;
          if (g1.b > 0.66 && g2.a > 0.58) col = mix(col, vec3(0.45, 0.14, 0.22), 0.6);
          N = normalize(N + (vec3(g2.g, g1.g, g2.a) - 0.5) * 1.5);
          col = mix(col, col * vec3(2.3, 1.2, 0.35), uSeason.x * 0.6);
          trans = 0.9; wrap = 0.4;
        } else if (m == 15) { // neon sign
          float id = floor(seed * 977.0);
          float start = max(33.0 + hash11(id) * 3.0, vStage.x);
          float on = step(start, uTime);
          if (uTime < start + 0.55) on *= step(0.45, hash12(vec2(id, floor(uTime * 24.0))));
          if (hash11(id + 3.0) > 0.8) on *= step(0.12, hash12(vec2(id + 1.0, floor(uTime * 9.0))));
          float die = 48.0 + hash11(id + 7.0) * 1.8;
          if (uTime > die - 0.4) on *= step(0.55, hash12(vec2(id, floor(uTime * 21.0))));
          if (uTime > die) on = 0.0;
          float glyph = 0.55 + 0.45 * step(0.42, hash12(floor(vec2(u, v) / 0.7) + id));
          emis += vColor * on * glyph * 5.2;
          col = vColor * 0.08;
        } else if (m == 16) { // lamps and fires
          float id = floor(seed * 733.0);
          float tw = 0.75 + 0.25 * sin(uTime * (7.0 + hash11(id) * 9.0) + id);
          float dusk = smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(uTime * 3.4 + hash11(id + 2.0) * 1.4));
          float die = 48.1 + hash11(id + 7.0) * 2.0;
          float on = uTime > die ? 0.0 : 1.0;
          emis += vColor * tw * (0.35 + 0.65 * dusk) * on * 2.3;
          col = vColor * 0.05;
        } else if (m == 17) { // awnings and banners
          float st = pulses(u / 1.1 + 0.25, 0.5);
          col = mix(vColor, vec3(0.78, 0.70, 0.52), st * step(0.5, fract(seed * 13.0)));
          if (fract(seed * 29.0) > 0.5) {
            float d = abs(u - 0.9) + abs(fract(v / 1.8) - 0.5) * 1.8;
            col = mix(col, vec3(0.85, 0.60, 0.10), 1.0 - smoothstep(0.45, 0.55, d));
          }
          trans = 1.0; wrap = 0.5;
        } else if (m == 18) { // road deck
          col *= 0.8 + 0.4 * n2.g;
        } else if (m == 19) { // openings
          float warm; float on = windowLight(floor(vec2(u, v) / 1.2), seed, uLit * 1.4, warm);
          emis += on * vec3(1.05, 0.46, 0.12) * (0.35 + warm * 0.8);
          col = vec3(0.018, 0.013, 0.010);
        } else if (m == 20) { // stained glass with tracery
          float lead = max(1.0 - pulses(u / 0.62, 0.86), 1.0 - pulses(v / 0.9, 0.9));
          vec2 id = floor(vec2(u / 0.62, v / 0.9));
          float h = hash12(id + seed * 5.0);
          vec3 glass = h < 0.33 ? vec3(0.55, 0.05, 0.05) : h < 0.66 ? vec3(0.05, 0.12, 0.55) : vec3(0.60, 0.34, 0.04);
          float pulse = 0.35 + 0.65 * smoothstep(0.2, 0.9, 0.5 + 0.5 * sin(uTime * 2.6 + seed * 9.0));
          float die = 48.2 + h * 1.7;
          float lit = (uTime > die ? 0.0 : 1.0) * smoothstep(21.6, 22.3, uTime);
          vec3 R = reflect(-V, N);
          emis += (glass * (0.16 + 1.9 * pulse * lit) + envRefl(R) * 0.06) * (1.0 - lead);
          col = vec3(0.16, 0.13, 0.10) * lead;
        } else if (m == 21) { // energy: bright composite
          float die = 48.4 + fract(seed * 3.3) * 1.2;
          float on = uTime > die ? 0.0 : 1.0;
          float flow = 0.7 + 0.3 * sin(v * 0.35 - uTime * 14.0);
          emis += vColor * on * flow * 3.2;
          col = vColor * 0.12;
        } else if (m == 26) { // north-light glazing on the sawtooth roofs
          vec2 cell = vec2(floor(u / 1.4), floor(v / 1.2));
          float frameL = max(1.0 - pulses(u / 1.4 + 0.04, 0.9), 1.0 - pulses(v / 1.2 + 0.04, 0.9));
          float warm; float on = windowLight(cell, seed, uLit * 0.35, warm);
          emis += (envRefl(reflect(-V, N)) * 0.16 + on * vec3(0.75, 0.38, 0.12)) * (1.0 - frameL);
          col = vec3(0.07, 0.06, 0.055);
        } else if (m == 25) { // plaster
          col *= 0.84 + 0.32 * n2.r;
          ao = 0.7 + 0.3 * smoothstep(0.0, 3.0, v);
        }

        if (back) { col *= dk0 > 0.0 ? 0.55 : 0.16; emis *= 0.25; spec = 0.0; }   // broken masonry is not a black void

        // age: cracks, moss and climbing vines. 3D noise, so flat quays and walls weather alike
        if (uTime > 47.6) {
          float fine = sat(1.0 - length(fwidth(vP)) * 0.9);   // fade sub-pixel detail
          float crackT = smoothstep(48.2, 50.6, uTime);
          vec3 cp = vP * 0.34 + seed * 17.0;
          cp += (vn3(vP * 1.15) - 0.5) * 0.9;                   // jagged, not wavy
          float c1 = abs(vn3(cp) - 0.5);
          float crack = (1.0 - smoothstep(0.003, 0.014, c1)) * crackT * smoothstep(0.42, 0.62, vn3(vP * 0.12 + 5.3));
          col *= 1.0 - 0.62 * crack;
          emis *= 1.0 - crack;
          float grime = smoothstep(48.4, 51.0, uTime);
          col = mix(col, vec3(0.085, 0.078, 0.060) * (0.6 + n2.g), grime * 0.35);
          emis *= 1.0 - 0.72 * smoothstep(48.8, 50.8, uTime) * (m == 10 || m == 13 || m == 11 || m == 20 ? 1.0 : 0.0);
          float onset = 48.25 + fract(seed * 4.7) * 1.4;
          float climb = max(uTime - onset, 0.0) * 10.5;
          float na = vn3(vP * 0.115 + seed * 3.1), nb = vn3(vP * 0.43 + 9.1), nc = vn3(vP * 1.45 + 2.7);
          float front = climb + (na - 0.5) * 46.0 + (nb - 0.5) * 12.0 - max(hAbove, 0.0);
          float thick = smoothstep(50.0, 54.0, uTime);
          float patchN = na * 0.34 + nb * 0.36 + mix(0.5, nc, fine) * 0.30;
          float thr = 0.47 + thick * 0.13;
          float cover = smoothstep(-1.0, 1.5, front) * smoothstep(thr + 0.035, thr - 0.035, patchN);
          if (cover > 0.001) {
            float nd = vn3(vP * 3.1 + 11.0);
            float lf = mix(0.5, nd, fine), lc = mix(0.5, nc, fine);
            vec3 leaf = mix(vec3(0.050, 0.092, 0.022), vec3(0.190, 0.235, 0.058), smoothstep(0.30, 0.70, nb));
            leaf = mix(leaf, vec3(0.15, 0.10, 0.035), smoothstep(0.62, 0.80, vn3(vP * 0.27 + 31.0)) * 0.7);
            leaf *= (0.72 + 0.56 * smoothstep(0.25, 0.75, lc)) * (0.55 + 0.9 * smoothstep(0.25, 0.75, lf));
            leaf = mix(leaf, leaf * vec3(2.4, 1.2, 0.35), uSeason.x * 0.6);
            col = mix(col, leaf, cover);
            emis *= 1.0 - cover;
            N = normalize(N + (vec3(nc, nd, nb) - 0.5) * 1.9 * cover * fine);
            trans = mix(trans, 0.8, cover); spec *= 1.0 - cover; rough = mix(rough, 0.95, cover);
            glassAmt *= 1.0 - cover;
          }
        }

        if (edge > 0.0) {
          col = mix(col, vec3(0.45, 0.30, 0.14), edge * 0.6);
          if (m == 10 || m == 11 || m == 13) emis += vec3(2.2, 1.35, 0.55) * edge * 0.55;
        }
        if (uSeason.z > 0.0 && N.y > 0.3) col = mix(col, vec3(0.70, 0.74, 0.86), uSeason.z * 0.55 * smoothstep(0.3, 0.8, N.y));

        float sh = sunShadow(vP, N);
        vec3 c = litSurface(col, N, vP, V, rough, spec * sh, ao, trans, wrap, sh);
        c += emis;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
function structDepthMaterial() {
  return shaderMat({
    uniforms: { uTime: G.uTime, uNoise: G.uNoise },
    side: THREE.DoubleSide,
    vertexShader: STRUCT_VERT + STRUCT_MAIN_VERT,
    fragmentShader: `uniform float uTime; uniform sampler2D uNoise;` + STRUCT_CUT + `void main(){ structCut(uNoise); gl_FragColor = vec4(1.0); }`,
  });
}
