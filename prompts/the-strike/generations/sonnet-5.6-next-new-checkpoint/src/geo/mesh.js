// Growable indexed triangle mesh with a transform stack and the primitives the
// town is built from. Per vertex: position, normal, uv (metres), colour
// (albedo, stored as sqrt for dark precision) and material parameters
// (id, roughness, parameter, seed).
import { v3, TAU } from '../util.js';

export const M = {
  ASHLAR: 0, PLASTER: 1, TIMBER: 2, SLATE: 3, TILE: 4, BRICK: 5, PAINT: 6, WINDOW: 7,
  IRON: 8, COPPER: 9, GILT: 10, WOOL: 11, CANVAS: 12, LEATHER: 13, SKIN: 14, HAIR: 15,
  WOOD: 16, FRUIT: 17, BARK: 18, LEAF: 19, WATER: 20, CLOCK: 21, LAMPGLASS: 22, FLAME: 23,
  STONE: 24, METAL: 25, RUBBER: 26, CLOTH: 27, FUR: 28, EYE: 29, GROUND: 30, GRASS: 31,
  MOSS: 32, UMBRELLA: 33, FEATHER: 34, CERAMIC: 35, FARWIN: 36, FARSOLID: 37, GLASS: 38,
};

class Mat4 {
  constructor(m) { this.m = m || [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; } // 3x3 columns + translation
  clone() { return new Mat4(this.m.slice()); }
  apply(p) {
    const m = this.m;
    return [m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9], m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10], m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11]];
  }
  dir(p) {
    const m = this.m;
    return [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
  }
  mul(b) {
    const a = this.m, c = b.m, o = new Array(12);
    for (let col = 0; col < 3; col++) {
      const v = this.dir([c[col * 3], c[col * 3 + 1], c[col * 3 + 2]]);
      o[col * 3] = v[0]; o[col * 3 + 1] = v[1]; o[col * 3 + 2] = v[2];
    }
    const t = this.apply([c[9], c[10], c[11]]);
    o[9] = t[0]; o[10] = t[1]; o[11] = t[2];
    return new Mat4(o);
  }
}

export class Mesh {
  constructor(cap = 4096) {
    this.n = 0; this.cap = cap; this.ni = 0; this.icap = cap * 3;
    this.pos = new Float32Array(cap * 3);
    this.nor = new Float32Array(cap * 3);
    this.uv = new Float32Array(cap * 2);
    this.col = new Uint8Array(cap * 4);
    this.mat = new Float32Array(cap * 4);
    this.idx = new Uint32Array(cap * 3);
    this.stack = [new Mat4()];
    this.cur = { id: 0, rough: 0.8, param: 0, seed: 0, color: [0.2, 0.2, 0.2], alpha: 1 };
    this._flip = false;
  }
  get xf() { return this.stack[this.stack.length - 1]; }
  push() { this.stack.push(this.xf.clone()); return this; }
  pop() { this.stack.pop(); return this; }
  translate(x, y, z) { this.stack[this.stack.length - 1] = this.xf.mul(new Mat4([1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z])); return this; }
  rotateY(a) { const c = Math.cos(a), s = Math.sin(a); this.stack[this.stack.length - 1] = this.xf.mul(new Mat4([c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0])); return this; }
  rotateX(a) { const c = Math.cos(a), s = Math.sin(a); this.stack[this.stack.length - 1] = this.xf.mul(new Mat4([1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0])); return this; }
  rotateZ(a) { const c = Math.cos(a), s = Math.sin(a); this.stack[this.stack.length - 1] = this.xf.mul(new Mat4([c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0])); return this; }
  scale(x, y = x, z = x) { this.stack[this.stack.length - 1] = this.xf.mul(new Mat4([x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0])); return this; }

  use(id, color, rough = 0.7, param = 0, seed = 0) {
    const c = this.cur;
    c.id = id; c.color = color || c.color; c.rough = rough; c.param = param; c.seed = seed;
    return this;
  }

  _grow(nv, ni) {
    if (this.n + nv > this.cap) {
      let cap = this.cap;
      while (this.n + nv > cap) cap *= 2;
      const g = (a, k) => { const b = new a.constructor(cap * k); b.set(a); return b; };
      this.pos = g(this.pos, 3); this.nor = g(this.nor, 3); this.uv = g(this.uv, 2); this.col = g(this.col, 4); this.mat = g(this.mat, 4);
      this.cap = cap;
    }
    if (this.ni + ni > this.icap) {
      let cap = this.icap;
      while (this.ni + ni > cap) cap *= 2;
      const b = new Uint32Array(cap); b.set(this.idx); this.idx = b; this.icap = cap;
    }
  }

  // raw vertex in local space
  vert(p, n, u = 0, v = 0, color = null) {
    this._grow(1, 0);
    const i = this.n++;
    const xf = this.xf;
    const wp = xf.apply(p);
    let wn = xf.dir(n);
    const l = Math.hypot(wn[0], wn[1], wn[2]) || 1;
    this.pos[i * 3] = wp[0]; this.pos[i * 3 + 1] = wp[1]; this.pos[i * 3 + 2] = wp[2];
    this.nor[i * 3] = wn[0] / l; this.nor[i * 3 + 1] = wn[1] / l; this.nor[i * 3 + 2] = wn[2] / l;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    const c = color || this.cur.color;
    this.col[i * 4] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[0]))) * 255);
    this.col[i * 4 + 1] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[1]))) * 255);
    this.col[i * 4 + 2] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[2]))) * 255);
    this.col[i * 4 + 3] = 255;
    this.mat[i * 4] = this.cur.id; this.mat[i * 4 + 1] = this.cur.rough; this.mat[i * 4 + 2] = this.cur.param; this.mat[i * 4 + 3] = this.cur.seed;
    return i;
  }
  tri(a, b, c) { this._grow(0, 3); this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  quadI(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  // planar quad given counter-clockwise corners (seen from the front)
  quad(p0, p1, p2, p3, uvs, n) {
    const nn = n || v3.norm(v3.cross(v3.sub(p1, p0), v3.sub(p3, p0)));
    const w = v3.dist(p0, p1), h = v3.dist(p0, p3);
    const u = uvs || [[0, 0], [w, 0], [w, h], [0, h]];
    const a = this.vert(p0, nn, u[0][0], u[0][1]);
    const b = this.vert(p1, nn, u[1][0], u[1][1]);
    const c = this.vert(p2, nn, u[2][0], u[2][1]);
    const d = this.vert(p3, nn, u[3][0], u[3][1]);
    this.quadI(a, b, c, d);
    return this;
  }
  triangle(p0, p1, p2, uvs) {
    const n = v3.norm(v3.cross(v3.sub(p1, p0), v3.sub(p2, p0)));
    const u = uvs || [[p0[0] + p0[2], p0[1]], [p1[0] + p1[2], p1[1]], [p2[0] + p2[2], p2[1]]];
    const a = this.vert(p0, n, u[0][0], u[0][1]);
    const b = this.vert(p1, n, u[1][0], u[1][1]);
    const c = this.vert(p2, n, u[2][0], u[2][1]);
    this.tri(a, b, c);
    return this;
  }

  // axis-aligned box in local space; skip: string of faces to omit ('x','X','y','Y','z','Z')
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const uo = this.cur.uvOffset || 0;
    if (!skip.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [[x0 + uo, y0], [x1 + uo, y0], [x1 + uo, y1], [x0 + uo, y1]], [0, 0, 1]);
    if (!skip.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [[-x1 + uo, y0], [-x0 + uo, y0], [-x0 + uo, y1], [-x1 + uo, y1]], [0, 0, -1]);
    if (!skip.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [[-z1 + uo, y0], [-z0 + uo, y0], [-z0 + uo, y1], [-z1 + uo, y1]], [1, 0, 0]);
    if (!skip.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [[z0 + uo, y0], [z1 + uo, y0], [z1 + uo, y1], [z0 + uo, y1]], [-1, 0, 0]);
    if (!skip.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], [0, 1, 0]);
    if (!skip.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [0, -1, 0]);
    return this;
  }
  // box with chamfered vertical and top edges, for stonework and beams
  cbox(x0, y0, z0, x1, y1, z1, c = 0.02) {
    const X = [x0, x0 + c, x1 - c, x1], Y = [y0, y0 + c, y1 - c, y1], Z = [z0, z0 + c, z1 - c, z1];
    // faces
    this.quad([X[1], Y[1], z1], [X[2], Y[1], z1], [X[2], Y[2], z1], [X[1], Y[2], z1]);
    this.quad([X[2], Y[1], z0], [X[1], Y[1], z0], [X[1], Y[2], z0], [X[2], Y[2], z0]);
    this.quad([x1, Y[1], Z[2]], [x1, Y[1], Z[1]], [x1, Y[2], Z[1]], [x1, Y[2], Z[2]]);
    this.quad([x0, Y[1], Z[1]], [x0, Y[1], Z[2]], [x0, Y[2], Z[2]], [x0, Y[2], Z[1]]);
    this.quad([X[1], y1, Z[2]], [X[2], y1, Z[2]], [X[2], y1, Z[1]], [X[1], y1, Z[1]]);
    this.quad([X[1], y0, Z[1]], [X[2], y0, Z[1]], [X[2], y0, Z[2]], [X[1], y0, Z[2]]);
    // edges
    const e = (a, b, cc, d) => this.quad(a, b, cc, d);
    e([X[2], Y[1], z1], [x1, Y[1], Z[2]], [x1, Y[2], Z[2]], [X[2], Y[2], z1]);
    e([x1, Y[1], Z[1]], [X[2], Y[1], z0], [X[2], Y[2], z0], [x1, Y[2], Z[1]]);
    e([X[1], Y[1], z0], [x0, Y[1], Z[1]], [x0, Y[2], Z[1]], [X[1], Y[2], z0]);
    e([x0, Y[1], Z[2]], [X[1], Y[1], z1], [X[1], Y[2], z1], [x0, Y[2], Z[2]]);
    e([X[1], Y[2], z1], [X[2], Y[2], z1], [X[2], y1, Z[2]], [X[1], y1, Z[2]]);
    e([X[2], Y[2], z0], [X[1], Y[2], z0], [X[1], y1, Z[1]], [X[2], y1, Z[1]]);
    e([x1, Y[2], Z[2]], [x1, Y[2], Z[1]], [X[2], y1, Z[1]], [X[2], y1, Z[2]]);
    e([x0, Y[2], Z[1]], [x0, Y[2], Z[2]], [X[1], y1, Z[2]], [X[1], y1, Z[1]]);
    // corners
    this.triangle([X[2], Y[2], z1], [x1, Y[2], Z[2]], [X[2], y1, Z[2]]);
    this.triangle([x1, Y[2], Z[1]], [X[2], Y[2], z0], [X[2], y1, Z[1]]);
    this.triangle([X[1], Y[2], z0], [x0, Y[2], Z[1]], [X[1], y1, Z[1]]);
    this.triangle([x0, Y[2], Z[2]], [X[1], Y[2], z1], [X[1], y1, Z[2]]);
    return this;
  }

  // surface of revolution about local Y. profile: [[r,y],...] bottom to top
  lathe(profile, seg = 12, a0 = 0, a1 = TAU) {
    const full = Math.abs(a1 - a0 - TAU) < 1e-6;
    const rows = [];
    let v = 0;
    for (let i = 0; i < profile.length; i++) {
      const [r, y] = profile[i];
      const p = profile[Math.max(0, i - 1)], q = profile[Math.min(profile.length - 1, i + 1)];
      const dr = q[0] - p[0], dy = q[1] - p[1];
      const l = Math.hypot(dr, dy) || 1;
      const nr = dy / l, ny = -dr / l;
      if (i) v += Math.hypot(r - profile[i - 1][0], y - profile[i - 1][1]);
      const row = [];
      for (let k = 0; k <= seg; k++) {
        const a = a0 + (a1 - a0) * k / seg;
        const s = Math.sin(a), c = Math.cos(a);
        row.push(this.vert([r * s, y, r * c], [nr * s, ny, nr * c], a * Math.max(0.05, profile[0][0]), v));
      }
      rows.push(row);
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let k = 0; k < seg; k++) this.quadI(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    }
    return this;
  }
  cylinder(r0, r1, y0, y1, seg = 12, capTop = true, capBottom = false) {
    this.lathe([[r0, y0], [r1, y1]], seg);
    const cap = (r, y, up) => {
      const c = this.vert([0, y, 0], [0, up, 0], 0, 0);
      const ring = [];
      for (let k = 0; k <= seg; k++) {
        const a = TAU * k / seg;
        ring.push(this.vert([r * Math.sin(a), y, r * Math.cos(a)], [0, up, 0], r * Math.sin(a), r * Math.cos(a)));
      }
      for (let k = 0; k < seg; k++) up > 0 ? this.tri(c, ring[k], ring[k + 1]) : this.tri(c, ring[k + 1], ring[k]);
    };
    if (capTop && r1 > 0) cap(r1, y1, 1);
    if (capBottom && r0 > 0) cap(r0, y0, -1);
    return this;
  }
  sphere(c, r, seg = 12, rings = 8, sy = 1) {
    const rows = [];
    for (let j = 0; j <= rings; j++) {
      const th = Math.PI * j / rings - Math.PI / 2;
      const row = [];
      for (let k = 0; k <= seg; k++) {
        const ph = TAU * k / seg;
        const n = [Math.cos(th) * Math.sin(ph), Math.sin(th), Math.cos(th) * Math.cos(ph)];
        row.push(this.vert([c[0] + n[0] * r, c[1] + n[1] * r * sy, c[2] + n[2] * r], [n[0], n[1] / sy, n[2]], ph * r, th * r));
      }
      rows.push(row);
    }
    for (let j = 0; j < rings; j++) for (let k = 0; k < seg; k++) this.quadI(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]);
    return this;
  }
  // tube along a polyline; radius may be a number or (t)=>r
  tube(points, radius, seg = 6, caps = true) {
    const n = points.length;
    const rf = typeof radius === 'function' ? radius : () => radius;
    let normal = null;
    const rows = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const d = v3.norm(v3.sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]));
      if (!normal) {
        normal = v3.norm(v3.cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      } else {
        normal = v3.norm(v3.sub(normal, v3.mul(d, v3.dot(normal, d))));
      }
      const bi = v3.cross(d, normal);
      if (i) acc += v3.dist(p, points[i - 1]);
      const r = rf(i / (n - 1));
      const row = [];
      for (let k = 0; k <= seg; k++) {
        const a = TAU * k / seg;
        const nn = v3.add(v3.mul(normal, Math.cos(a)), v3.mul(bi, Math.sin(a)));
        row.push(this.vert(v3.add(p, v3.mul(nn, r)), nn, a * Math.max(r, 0.005), acc));
      }
      rows.push(row);
    }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) this.quadI(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    if (caps) {
      for (const end of [0, n - 1]) {
        const p = points[end];
        const d = v3.norm(v3.sub(points[end === 0 ? 0 : n - 1], points[end === 0 ? 1 : n - 2]));
        const c = this.vert(p, d, 0, 0);
        const row = rows[end];
        for (let k = 0; k < seg; k++) end === 0 ? this.tri(c, row[k + 1], row[k]) : this.tri(c, row[k], row[k + 1]);
      }
    }
    return this;
  }
  // grid surface from fn(u,v)->[x,y,z], normals from finite differences
  surface(fn, nu, nv, uvScale = [1, 1], flip = false) {
    const rows = [];
    const e = 1e-4;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const p = fn(u, v);
        const du = v3.sub(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v));
        const dv = v3.sub(fn(u, Math.min(1, v + e)), fn(u, Math.max(0, v - e)));
        let n = v3.norm(v3.cross(du, dv));
        if (flip) n = v3.mul(n, -1);
        row.push(this.vert(p, n, u * uvScale[0], v * uvScale[1]));
      }
      rows.push(row);
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        if (flip) this.quadI(rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]);
        else this.quadI(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
      }
    }
    return this;
  }
  // extrude a closed 2D polygon (xy, counter-clockwise) from z0 to z1
  extrude(poly, z0, z1) {
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]);
    }
    const tris = triangulate(poly);
    for (const t of tris) {
      this.triangle([poly[t[0]][0], poly[t[0]][1], z1], [poly[t[1]][0], poly[t[1]][1], z1], [poly[t[2]][0], poly[t[2]][1], z1]);
      this.triangle([poly[t[0]][0], poly[t[0]][1], z0], [poly[t[2]][0], poly[t[2]][1], z0], [poly[t[1]][0], poly[t[1]][1], z0]);
    }
    return this;
  }
  // append another mesh through the current transform
  append(src, colorMul = null) {
    this._grow(src.n, src.ni);
    const base = this.n;
    const xf = this.xf;
    for (let i = 0; i < src.n; i++) {
      const p = xf.apply([src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]]);
      const nn = v3.norm(xf.dir([src.nor[i * 3], src.nor[i * 3 + 1], src.nor[i * 3 + 2]]));
      const j = this.n++;
      this.pos.set(p, j * 3); this.nor.set(nn, j * 3);
      this.uv[j * 2] = src.uv[i * 2]; this.uv[j * 2 + 1] = src.uv[i * 2 + 1];
      for (let k = 0; k < 4; k++) { this.col[j * 4 + k] = src.col[i * 4 + k]; this.mat[j * 4 + k] = src.mat[i * 4 + k]; }
      if (colorMul) for (let k = 0; k < 3; k++) this.col[j * 4 + k] = Math.min(255, this.col[j * 4 + k] * colorMul[k]);
    }
    for (let i = 0; i < src.ni; i++) this.idx[this.ni++] = base + src.idx[i];
    return this;
  }
}

// ear clipping for simple polygons
export function triangulate(poly) {
  const idx = poly.map((_, i) => i);
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0;
  const out = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length];
      const a = poly[i0], b = poly[i1], c = poly[i2];
      if (area(a, b, c) <= 0) continue;
      let ok = true;
      for (const j of idx) {
        if (j === i0 || j === i1 || j === i2) continue;
        if (inside(poly[j], a, b, c)) { ok = false; break; }
      }
      if (!ok) continue;
      out.push([i0, i1, i2]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}
