// B2 surface life - procedural low-poly geometry toolkit + species builders. Everything in METRES, +Y up, base at y~0.
// Vertex streams: position, normal, aCol (albedo), aGlow (HDR emissive), aSway (0..1 wind weight). Halos: billboard/ground glow quads.
import * as THREE from 'three';
import { TAU, clamp, sstep, vnoise3 } from './util.js';

const Z3 = [0, 0, 0];
const _v = new THREE.Vector3();
const ICO = {};
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

export class MeshB {
  constructor(seed = 1) { this.V = []; this.F = []; this.H = []; this.mat = null; this._r = (seed >>> 0) || 1; for (let i = 0; i < 4; i++) this.rnd(); }
  rnd() { let s = this._r; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this._r = s >>> 0; return this._r / 4294967296; }
  rr(a, b) { return a + (b - a) * this.rnd(); }
  v(x, y, z, col, glow, w, bend) {
    if (this.mat) { _v.set(x, y, z).applyMatrix4(this.mat); x = _v.x; y = _v.y; z = _v.z; }
    this.V.push({ x, y, z, c: col, g: glow || Z3, w: w || 0, b: bend || 0, nx: 0, ny: 0, nz: 0 });
    return this.V.length - 1;
  }
  f(a, b, c, flat) { this.F.push({ a, b, c, flat: !!flat }); }
  /** run fn with a transform applied to every vertex added. */
  place(matrix, fn) { const old = this.mat; this.mat = old ? old.clone().multiply(matrix) : matrix; fn(); this.mat = old; }

  /** Lofted tube/cone through horizontal rings. ring: {y, r, x, z, sx, sz, col, glow, w, jit, lobe:[amt,freq], colf(k,n), glowf(k,n), twist}. r<=0 -> apex. */
  loft(rings, o = {}) {
    const n = o.n || 6, rot = o.rot || 0, fl = !!o.flat, rows = [];
    for (const R of rings) {
      const cx = R.x || 0, cz = R.z || 0;
      const bd = R.bend != null ? R.bend : (o.bend || 0);
      if (!(R.r > 0)) { rows.push([this.v(cx, R.y, cz, R.col, R.glow, R.w, bd)]); continue; }
      const row = [];
      for (let k = 0; k < n; k++) {
        const a = rot + (k / n) * TAU + (R.twist || 0);
        let rr = R.r;
        if (R.lobe) rr *= 1 + R.lobe[0] * Math.cos(a * R.lobe[1]);
        if (R.jit) rr *= 1 + R.jit * (this.rnd() * 2 - 1);
        row.push(this.v(cx + Math.cos(a) * rr * (R.sx || 1), R.y + (R.yj ? R.yj * (this.rnd() * 2 - 1) : 0), cz - Math.sin(a) * rr * (R.sz || 1), R.colf ? R.colf(k, n) : R.col, R.glowf ? R.glowf(k, n) : R.glow, R.w, bd));
      }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) {
      const A = rows[i], B = rows[i + 1];
      if (A.length === 1 && B.length === 1) continue;
      if (B.length === 1) for (let k = 0; k < n; k++) this.f(A[k], A[(k + 1) % n], B[0], fl);
      else if (A.length === 1) for (let k = 0; k < n; k++) this.f(A[0], B[(k + 1) % n], B[k], fl);
      else for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; this.f(A[k], A[k1], B[k1], fl); this.f(A[k], B[k1], B[k], fl); }
    }
    const cap = (R, row, up, spec) => {
      if (row.length < 2) return;
      const cc = this.v(R.x || 0, R.y, R.z || 0, spec.col || R.col, spec.glow || R.glow, R.w, R.bend != null ? R.bend : (o.bend || 0));
      for (let k = 0; k < n; k++) { if (up) this.f(cc, row[k], row[(k + 1) % n], fl); else this.f(cc, row[(k + 1) % n], row[k], fl); }
    };
    if (o.capTop) cap(rings[rings.length - 1], rows[rows.length - 1], true, o.capTop === true ? {} : o.capTop);
    if (o.capBot) cap(rings[0], rows[0], false, o.capBot === true ? {} : o.capBot);
    return rows;
  }

  /** Displaced icosphere. o: {rough, sx, sy, sz, col(nx,ny,nz,k), glow(nx,ny,nz,k), sway(y)|n, flat, floorY} */
  blob(cx, cy, cz, r, detail, o = {}) {
    const g = ICO[detail] || (ICO[detail] = new THREE.IcosahedronGeometry(1, detail));
    const pa = g.attributes.position, base = this.V.length, n = pa.count, rough = o.rough == null ? 0.2 : o.rough;
    const seed = Math.floor(this.rnd() * 1e6), kc = new Map();
    for (let i = 0; i < n; i++) {
      let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      // displacement keyed by quantised direction so shared corners stay shared
      const key = (Math.round(x * 997) * 73856093) ^ (Math.round(y * 997) * 19349663) ^ (Math.round(z * 997) * 83492791);
      let k = kc.get(key);
      if (k === undefined) {
        let h = key ^ seed;
        h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h ^= h >>> 15;
        k = 1 + rough * ((h >>> 0) / 4294967296 * 2 - 1) + (o.bump ? o.bump * (vnoise3(x * 1.7 + seed * 0.001, y * 1.7, z * 1.7) + 0.5 * vnoise3(x * 3.9 + 7.1, y * 3.9, z * 3.9) - 0.75) : 0);
        kc.set(key, k);
      }
      let px = cx + x * r * k * (o.sx || 1), py = cy + y * r * k * (o.sy || 1), pz = cz + z * r * k * (o.sz || 1);
      if (o.floorY != null && py < o.floorY) py = o.floorY;
      const col = o.col ? o.col(x, y, z, k) : [0.2, 0.2, 0.2];
      const gl = o.glow ? o.glow(x, y, z, k) : null;
      const sw = typeof o.sway === 'function' ? o.sway(py) : (o.sway || 0);
      this.v(px, py, pz, col, gl, sw, o.bend || 0);
    }
    for (let i = 0; i < n; i += 3) this.f(base + i, base + i + 1, base + i + 2, o.flat !== false);
  }

  /** Ribbon along points with half-width profile; V cross section (crease). o: {side:[x,y,z], col0, col1, glow0, glow1, w0, w1, crease} */
  ribbon(pts, wid, o) {
    const side = o.side, n = pts.length, rows = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = pts[i], w = wid[i], cr = (o.crease || 0) * w;
      const col = mixc(o.col0, o.col1, t), gl = o.glow0 ? mixc(o.glow0, o.glow1 || o.glow0, t) : null, sw = (o.w0 || 0) + ((o.w1 == null ? 1 : o.w1) - (o.w0 || 0)) * t;
      rows.push([
        this.v(p[0] - side[0] * w, p[1] - side[1] * w, p[2] - side[2] * w, col, gl, sw),
        this.v(p[0], p[1] + cr, p[2], mulc(col, o.mid == null ? 1.0 : o.mid), gl, sw),
        this.v(p[0] + side[0] * w, p[1] + side[1] * w, p[2] + side[2] * w, col, gl, sw),
      ]);
    }
    for (let i = 0; i < n - 1; i++) {
      const A = rows[i], B = rows[i + 1];
      this.f(A[0], B[0], B[1], false); this.f(A[0], B[1], A[1], false);
      this.f(A[1], B[1], B[2], false); this.f(A[1], B[2], A[2], false);
    }
  }

  /** glow sprite: billboard (ground=false) or flat ground disc. col is HDR rgb. */
  halo(x, y, z, r, col, sway = 0, ground = false) { this.H.push({ x, y, z, r: ground ? -r : r, col, w: sway }); }

  build() {
    const V = this.V, F = this.F;
    for (const f of F) {
      const A = V[f.a], B = V[f.b], C = V[f.c];
      const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, vx = C.x - A.x, vy = C.y - A.y, vz = C.z - A.z;
      f.nx = uy * vz - uz * vy; f.ny = uz * vx - ux * vz; f.nz = ux * vy - uy * vx;
      if (!f.flat) for (const q of [A, B, C]) { q.nx += f.nx; q.ny += f.ny; q.nz += f.nz; }
    }
    const n = F.length * 3;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), glo = new Float32Array(n * 3), sw = new Float32Array(n), bd = new Float32Array(n);
    let o = 0;
    for (const f of F) {
      const fl = Math.hypot(f.nx, f.ny, f.nz) || 1;
      for (const idx of [f.a, f.b, f.c]) {
        const q = V[idx];
        let nx, ny, nz;
        if (f.flat) { nx = f.nx / fl; ny = f.ny / fl; nz = f.nz / fl; } else { const l = Math.hypot(q.nx, q.ny, q.nz) || 1; nx = q.nx / l; ny = q.ny / l; nz = q.nz / l; }
        pos[o * 3] = q.x; pos[o * 3 + 1] = q.y; pos[o * 3 + 2] = q.z;
        nor[o * 3] = nx; nor[o * 3 + 1] = ny; nor[o * 3 + 2] = nz;
        col[o * 3] = q.c[0]; col[o * 3 + 1] = q.c[1]; col[o * 3 + 2] = q.c[2];
        glo[o * 3] = q.g[0]; glo[o * 3 + 1] = q.g[1]; glo[o * 3 + 2] = q.g[2];
        sw[o] = q.w; bd[o] = q.b || 0; o++;
      }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(glo, 3));
    g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
    g.setAttribute('aBend', new THREE.BufferAttribute(bd, 1));
    return g;
  }
  buildHalo() {
    const H = this.H; if (!H.length) return null;
    const n = H.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), rad = new Float32Array(n * 4), sw = new Float32Array(n * 4), idx = new Uint16Array(n * 6);
    const C = [-1, -1, 1, -1, 1, 1, -1, 1];
    for (let i = 0; i < n; i++) {
      const h = H[i];
      for (let k = 0; k < 4; k++) {
        const o = i * 4 + k;
        pos[o * 3] = h.x; pos[o * 3 + 1] = h.y; pos[o * 3 + 2] = h.z;
        uv[o * 2] = C[k * 2]; uv[o * 2 + 1] = C[k * 2 + 1];
        col[o * 3] = h.col[0]; col[o * 3 + 1] = h.col[1]; col[o * 3 + 2] = h.col[2];
        rad[o] = h.r; sw[o] = h.w;
      }
      const b = i * 4; idx.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aRad', new THREE.BufferAttribute(rad, 1));
    g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
    return g;
  }
  finish() { return { geo: this.build(), halo: this.buildHalo() }; }
}

// ---- palettes (linear albedo) ----
const BARK = [0.075, 0.045, 0.028];
const ROCKA = [0.2, 0.18, 0.16], ROCKB = [0.11, 0.1, 0.095];

// ================================================ SPECIES =======================================================
function conifer(lod, seed, o = {}) {
  const b = new MeshB(seed), H = o.H || 16, slim = o.slim || 1, hero = lod >= 3, tiers = Math.max(3, Math.round(((hero ? 9 : lod >= 1 ? 6 : 4) + (H > 24 ? 2 : 0)) * (o.broken ? 0.62 : 1))), hk = H / 16;
  const bk = hero ? mixc(BARK, [0.1, 0.07, 0.05], 0.4) : BARK;
  b.loft([{ y: -0.5, r: 0.7 * hk, col: mulc(bk, 0.5), lobe: hero ? [0.25, 5] : null }, { y: 0.4, r: 0.42 * hk, col: mulc(bk, 0.8) }, { y: 2.2, r: 0.32 * hk, col: bk }, { y: H * 0.9, r: 0.05 * hk, col: bk, w: 0.85 }], { n: hero ? 9 : 5, flat: !hero });
  if (o.broken) b.loft([{ y: H * 0.5, r: 0.3 * hk, col: bk, w: 0.7 }, { y: H * 0.66, r: 0.2 * hk, col: mulc(bk, 0.8), w: 0.8, jit: 0.4 }, { y: H * 0.7, r: 0.04, col: mulc(bk, 0.7), w: 0.8 }], { n: 5, flat: true });   // splintered snag above the last bough
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y0 = H * ((o.broken ? 0.08 : 0.1) + (o.broken ? 0.5 : 0.76) * f), R = (3.2 * (1 - (o.broken ? 0.45 : 0.8) * f) + 0.4) * slim * (0.82 + 0.36 * b.rnd()) * Math.sqrt(hk), h = H * (0.2 - 0.06 * f);
    const dark = mixc([0.01, 0.03, 0.024], [0.018, 0.05, 0.036], f), light = mixc([0.04, 0.1, 0.055], [0.085, 0.19, 0.08], f);
    if (hero) {   // drooping boughs: underside, drooping fringe, lit shoulder, apex - smooth shaded
      b.loft([
        { y: y0 + h * 0.25, r: R * 0.2, col: mulc(dark, 0.7), w: y0 / H },
        { y: y0 - R * 0.08, r: R * 0.7, col: dark, w: y0 / H },
        { y: y0 - R * 0.3, r: R * 0.98, col: mixc(dark, light, 0.25), w: Math.min(1, y0 / H + 0.1), jit: 0.2 },
        { y: y0 - R * 0.06, r: R * 0.86, col: mixc(dark, light, 0.55), w: Math.min(1, y0 / H + 0.1), jit: 0.12 },
        { y: y0 + h * 0.5, r: R * 0.48, col: mixc(dark, light, 0.8), w: (y0 + h * 0.5) / H },
        { y: y0 + h, r: 0, col: light, w: (y0 + h) / H },
      ], { n: 14, rot: t * 0.9 + b.rnd(), flat: false, bend: 1 });
      continue;
    }
    b.loft([
      { y: y0 + h * 0.2, r: R * 0.22, col: dark, w: y0 / H },
      { y: y0 - R * 0.17, r: R, col: mixc(dark, light, 0.4), w: Math.min(1, y0 / H + 0.1), jit: 0.2 },
      { y: y0 + h, r: 0, col: light, w: (y0 + h) / H },
    ], { n: lod >= 1 ? 7 : 5, rot: t * 0.9 + b.rnd(), flat: true, bend: 1 });
  }
  return b.finish();
}

function broadleaf(lod, seed, o = {}) {
  const b = new MeshB(seed), bark = [0.085, 0.05, 0.032], shape = o.shape || 0, hero = lod >= 3;
  const det = hero ? 2 : 0;
  let blobs, th = 6.4, lean = 0.35;
  if (shape === 1) { blobs = [[0.2, 9.6, 0, 2.7], [1.1, 11.6, 0.4, 2.2], [-0.9, 10.2, -0.6, 2.4], [0.3, 7.9, 0.9, 2.1], [-0.5, 8.4, -1.0, 2.0]]; th = 8.5; lean = 0.2; }       // tall, narrow
  else if (shape === 2) { blobs = [[0.0, 7.2, 0, 3.4], [3.6, 6.4, 0.8, 2.6], [-3.5, 6.6, -0.9, 2.7], [0.8, 6.3, 3.5, 2.6], [-0.6, 6.5, -3.6, 2.5], [0.2, 8.4, 0.3, 2.3]]; th = 5.4; lean = 0.7; }  // wide umbrella
  else blobs = [[0.3, 7.6, 0, 3.6], [2.6, 6.5, 0.7, 2.8], [-2.3, 6.8, -0.8, 3.0], [0.6, 9.3, 1.0, 2.5], [-0.7, 6.3, 2.5, 2.5], [1.0, 6.6, -2.4, 2.7]];
  if (hero) {   // satellite clumps break the silhouette into leafy masses
    const extra = [];
    for (const [x, y, z, r] of blobs) for (let k = 0; k < 2; k++) { const a = b.rnd() * TAU; extra.push([x + Math.cos(a) * r * 0.85, y + (b.rnd() - 0.3) * r * 0.7, z + Math.sin(a) * r * 0.85, r * (0.4 + 0.25 * b.rnd())]); }
    blobs = blobs.concat(extra);
  }
  b.loft([{ y: -0.5, r: 0.95, col: mulc(bark, 0.45), lobe: [0.3, 5] }, { y: 0.8, r: 0.6, x: 0.05, col: mulc(bark, 0.8), lobe: hero ? [0.12, 5] : null }, { y: 1.8, r: 0.48, x: 0.1, col: bark }, { y: th * 0.55, r: 0.34, x: lean * 1.2, z: 0.1, col: bark, w: 0.2 }, { y: th, r: 0.2, x: lean, col: bark, w: 0.45 }], { n: hero ? 10 : 6, flat: !hero });
  if (lod >= 1) for (const [dx, dz] of (hero ? [[1.4, 0.4], [-1.2, -0.7], [0.3, 1.5], [-0.4, -1.4]] : [[1.4, 0.4], [-1.2, -0.7]])) b.loft([{ y: th * 0.6, r: 0.22, x: lean, col: bark, w: 0.3 }, { y: th * 0.85, r: 0.13, x: lean + dx * 0.6, z: dz * 0.6, col: bark, w: 0.5 }, { y: th + 0.2, r: 0.07, x: lean + dx, z: dz, col: bark, w: 0.6 }], { n: hero ? 6 : 4, flat: !hero });
  const dk = [0.008, 0.028, 0.02], lt = [0.046, 0.118, 0.036], warm = [0.15, 0.1, 0.022];
  for (const [x, y, z, r] of (lod >= 1 ? blobs : blobs.slice(0, 4)))
    b.blob(x, y, z, r, det, {
      flat: lod < 1, bend: 1, rough: hero ? 0.16 : lod >= 1 ? 0.3 : 0.24, bump: hero ? 0.3 : 0, sy: hero ? 0.8 : 0.93,
      col: (nx, ny, nz, k) => { const lit = clamp((ny * 0.5 + 0.5) * (0.5 + 0.55 * k), 0, 1) ** 1.6; return mixc(mixc(dk, lt, lit), warm, clamp((k - 1) * 3 + 0.12, 0, 1) * 0.3 * lit); },
      sway: (py) => clamp(py / 10, 0, 1) * 0.95,
    });
  return b.finish();
}

function grass(lod, seed, o = {}) {
  const b = new MeshB(seed), blades = lod >= 2 ? 8 : lod === 1 ? 6 : 4;
  const c0 = o.c0 || [0.018, 0.055, 0.012], c1 = o.c1 || [0.16, 0.36, 0.05], g1 = o.glowTip || null, hMul = o.h || 1;
  for (let i = 0; i < blades; i++) {
    const a = b.rnd() * TAU, d = Math.sqrt(b.rnd()) * 0.42, bx = Math.cos(a) * d, bz = -Math.sin(a) * d;
    const h = (0.5 + b.rnd() * 0.65) * hMul, lean = 0.2 + b.rnd() * 0.55, la = b.rnd() * TAU, lx = Math.cos(la) * lean * h, lz = -Math.sin(la) * lean * h;
    const w0 = (0.055 + b.rnd() * 0.035) * (o.fat || 1), v = 0.75 + b.rnd() * 0.5, pts = [], T = [0, 0.5, 1];
    for (const t of T) pts.push([bx + lx * t * t, h * t * (1 - 0.12 * t * t), bz + lz * t * t]);
    b.ribbon(pts, [w0, w0 * 0.75, 0.004], { side: [Math.cos(la + 1.5708), 0, -Math.sin(la + 1.5708)], col0: mulc(c0, v), col1: mulc(c1, v), glow1: g1, glow0: g1 ? [0, 0, 0] : null, w0: 0, w1: 1, crease: 0.35 });
  }
  return b.finish();
}

function frond(b, ox, oy, oz, ang, L, droop, wid, c0, c1, sw0, segs = 6, glow0, glow1) {
  const pts = [], wd = [], dx = Math.cos(ang), dz = -Math.sin(ang);
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1), r = L * t;
    pts.push([ox + dx * r, oy + Math.sin(t * 2.2) * L * 0.38 - droop * t * t * L, oz + dz * r]);
    wd.push(wid * Math.pow(Math.sin(Math.PI * Math.min(t * 0.92 + 0.04, 1)), 0.7) * (1 - 0.2 * t) + 0.004);
  }
  b.ribbon(pts, wd, { side: [-dz, 0, dx], col0: c0, col1: c1, glow0, glow1, w0: sw0, w1: 1, crease: 0.22 });
}

function fern(lod, seed, o = {}) {
  const b = new MeshB(seed), n = lod >= 2 ? 9 : lod >= 1 ? 7 : 5;
  for (let i = 0; i < n; i++) frond(b, 0, 0.05, 0, (i / n) * TAU + b.rnd() * 0.4, b.rr(0.9, 1.5), 0.55, 0.16, o.c0 || [0.02, 0.07, 0.025], o.c1 || [0.1, 0.3, 0.06], 0.25, lod >= 2 ? 5 : 4, o.g0, o.g1);
  return b.finish();
}

function shrub(lod, seed, o = {}) {
  const b = new MeshB(seed), dk = o.dk || [0.02, 0.06, 0.02], lt = o.lt || [0.12, 0.28, 0.05];
  const bl = [[0, 0.55, 0, 0.8], [0.7, 0.4, 0.3, 0.6], [-0.6, 0.38, -0.3, 0.62], [0.1, 0.4, -0.7, 0.5]];
  for (const [x, y, z, r] of bl) b.blob(x, y, z, r, lod >= 3 ? 2 : 0, { flat: false, bend: 1, rough: lod >= 3 ? 0.14 : 0.3, bump: lod >= 3 ? 0.28 : 0, sy: 0.8, floorY: 0.0, col: (nx, ny, nz, k) => mixc(dk, lt, clamp((ny * 0.5 + 0.5) * (0.5 + 0.6 * k), 0, 1)), sway: (py) => clamp(py / 1.2, 0, 1) * 0.8 });
  if (o.berry) for (let i = 0; i < 6; i++) { const a = b.rnd() * TAU; b.blob(Math.cos(a) * 0.7, 0.5 + b.rnd() * 0.5, Math.sin(a) * 0.7, 0.07, 0, { rough: 0.1, col: () => o.berry, glow: () => o.berryGlow, sway: 0.5 }); }
  return b.finish();
}

function boulder(lod, seed, o = {}) {
  const b = new MeshB(seed), A = o.a || ROCKA, B = o.b || ROCKB;
  const mk = (x, y, z, r, sx, sy, sz, d) => b.blob(x, y, z, r, d, {
    rough: lod >= 3 ? 0.05 : o.rough == null ? 0.3 : o.rough, bump: lod >= 3 ? 0.34 : 0, flat: lod < 3, bend: 0.55, sx, sy, sz, floorY: -0.25,
    col: (nx, ny, nz, k) => { const band = 0.5 + 0.5 * Math.sin(ny * 7 + nx * 2.3 + k * 4); const rk = mixc(B, A, clamp(band * 0.7 + (ny * 0.5 + 0.5) * 0.4 * k, 0, 1)); return o.moss ? mixc(rk, [0.035, 0.1, 0.03], clamp((ny - 0.2) * 2.0 + (k - 1) * 1.5, 0, 1) * o.moss) : rk; },
    glow: o.glowFn || null,
  });
  mk(0, 0.55, 0, 1.0, 1.15, 0.78, 0.95, lod >= 3 ? 3 : lod >= 2 ? 2 : lod >= 1 ? 1 : 0);
  mk(1.15, 0.2, 0.5, 0.45, 1, 0.8, 1, lod >= 3 ? 2 : lod >= 1 ? 1 : 0);
  if (lod >= 1) mk(-0.95, 0.15, -0.7, 0.33, 1, 0.8, 1, 0);
  return b.finish();
}

function pebbles(lod, seed, o = {}) {
  const b = new MeshB(seed), A = o.a || ROCKA, B = o.b || ROCKB;
  const n = lod >= 1 ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const a = b.rnd() * TAU, d = Math.sqrt(b.rnd()) * 0.7, r = b.rr(0.07, 0.3);
    b.blob(Math.cos(a) * d, r * 0.3, Math.sin(a) * d, r, 0, { rough: 0.3, sy: 0.7, floorY: -0.02, col: (nx, ny, nz, k) => mixc(B, A, clamp(k * (0.4 + ny * 0.3 + 0.3), 0, 1)), glow: o.glowFn || null });
  }
  return b.finish();
}

function crystal(lod, seed, o = {}) {
  const b = new MeshB(seed), cnt = o.count || (lod >= 3 ? 11 : lod >= 1 ? 8 : 5), gl = o.glow || [0.1, 0.7, 1.0], alb = o.alb || [0.02, 0.05, 0.08], ice = !!o.ice;
  for (let i = 0; i < cnt; i++) {
    const main = i === 0, L = main ? 1.0 : b.rr(0.28, 0.72), r = (main ? 0.14 : b.rr(0.08, 0.13)) * (o.fat || 1);
    const tilt = main ? b.rr(0, 0.14) : b.rr(0.28, 0.8), az = b.rnd() * TAU, off = main ? 0 : b.rr(0.04, 0.3), oa = b.rnd() * TAU;
    const kb = b.rr(0.75, 1.3), Lm = L * (o.len || 8);
    const q = new THREE.Quaternion().setFromAxisAngle(_v.set(Math.cos(az), 0, -Math.sin(az)), tilt);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(oa) * off * (o.len || 8) * 0.25, -0.3, -Math.sin(oa) * off * (o.len || 8) * 0.25), q, new THREE.Vector3(1, 1, 1));
    const rr = r * (o.len || 8) * 0.5;
    const rg = [
      { y: 0, r: rr * 0.95, col: alb, glow: mulc(gl, 0.1 * kb) },
      { y: Lm * 0.72, r: rr, col: alb, glow: mulc(gl, 0.55 * kb), w: 0.1 },
    ];
    if (lod >= 3) rg.push({ y: Lm * 0.8, r: rr * 0.84, col: mixc(alb, [0.5, 0.6, 0.7], 0.15), glow: mulc(gl, 1.3 * kb), w: 0.12 });   // chamfered shoulder
    rg.push({ y: Lm, r: 0, col: mixc(alb, [0.5, 0.6, 0.7], ice ? 0.5 : 0.1), glow: mulc(gl, 2.2 * kb), w: 0.15 });
    b.place(m, () => b.loft(rg, { n: lod >= 3 ? 8 : 6, flat: true, rot: b.rnd() }));
    if (main) { b.halo(0, Lm * 0.8, 0, Lm * 0.9 + 1.2, mulc(gl, 0.35), 0.1); }
  }
  b.halo(0, 0.15, 0, (o.len || 8) * 0.7, mulc(gl, 0.2), 0, true);
  return b.finish();
}

function fungus(lod, seed, o = {}) {
  const b = new MeshB(seed), gl = o.glow || [1.0, 0.15, 1.1], H = o.h || 3.2, Rc = o.cap || 1.9, st = o.stem || [0.5, 0.46, 0.56];
  b.loft([{ y: -0.3, r: 0.42, col: mulc(st, 0.4) }, { y: 0.4, r: 0.3, col: st, glow: mulc(gl, 0.05) }, { y: H * 0.5, r: 0.26, x: 0.1, col: st, glow: mulc(gl, 0.1), w: 0.2 }, { y: H * 0.93, r: 0.32, x: 0.05, col: mulc(st, 0.8), glow: mulc(gl, 0.4), w: 0.3 }], { n: lod >= 1 ? 7 : 5 });
  const n = lod >= 3 ? 22 : lod >= 1 ? 12 : 8;
  b.loft([
    { y: H * 0.9, r: 0.3, x: 0.05, col: [0.08, 0.02, 0.08], glow: mulc(gl, 0.6), w: 0.3 },
    { y: H * 0.98, r: Rc, col: [0.1, 0.025, 0.09], glow: mulc(gl, 1.0), w: 0.45, jit: 0.07 },
    { y: H * 1.04, r: Rc * 1.01, col: [0.14, 0.04, 0.12], glow: mulc(gl, 3.2), w: 0.5 },
    { y: H * 1.22, r: Rc * 0.78, col: [0.16, 0.05, 0.14], glow: mulc(gl, 0.22), w: 0.6 },
    { y: H * 1.4, r: Rc * 0.38, col: [0.18, 0.06, 0.16], glow: mulc(gl, 0.18), w: 0.65 },
    { y: H * 1.46, r: 0, col: [0.2, 0.07, 0.17], glow: mulc(gl, 0.3), w: 0.65 },
  ], { n, flat: false, rot: 0.2 });
  if (lod >= 1) for (let i = 0; i < 7; i++) { const a = b.rnd() * TAU, d = b.rr(0.15, 0.75) * Rc; b.blob(Math.cos(a) * d, H * (1.42 - 0.38 * (d / Rc) ** 1.3), -Math.sin(a) * d, 0.12 * Rc * b.rr(0.5, 1), 0, { rough: 0.1, col: () => [0.3, 0.1, 0.3], glow: () => mulc(gl, 6), sway: 0.65 }); }
  b.halo(0, H * 0.92, 0, Rc * 1.8, mulc(gl, 0.5), 0.4);
  b.halo(0, 0.1, 0, Rc * 4.2, mulc(gl, 0.16), 0, true);
  return b.finish();
}

function glowStalk(lod, seed, o = {}) {
  const b = new MeshB(seed), gl = o.glow || [0.1, 0.9, 1.0], n = lod >= 1 ? 4 : 3, stem = o.stem || [0.02, 0.07, 0.07];
  for (let s = 0; s < n; s++) {
    const a = b.rnd() * TAU, H = b.rr(2.4, 5.6), bend = b.rr(0.4, 1.4), dx = Math.cos(a), dz = -Math.sin(a), rings = [];
    for (let i = 0; i < 5; i++) { const t = i / 4; rings.push({ y: H * t, x: dx * bend * t * t * 1.4, z: dz * bend * t * t * 1.4, r: 0.06 * (1 - 0.65 * t) + 0.012, col: stem, glow: mulc(gl, 0.1 + 0.5 * t * t), w: t }); }
    b.loft(rings, { n: 4 });
    const tx = dx * bend * 1.4, tz = dz * bend * 1.4, orb = b.rr(0.14, 0.3);
    b.blob(tx, H + orb * 0.5, tz, orb, lod >= 3 ? 2 : lod >= 1 ? 1 : 0, { rough: 0.03, flat: false, col: () => [0.05, 0.1, 0.12], glow: (nx, ny) => mulc(gl, 9 + 5 * ny), sway: 1 });
    b.halo(tx, H + orb * 0.5, tz, orb * 6 + 0.5, mulc(gl, 0.6), 1);
    if (lod >= 1) { const t = 0.62; b.blob(dx * bend * t * t * 1.4, H * t, dz * bend * t * t * 1.4, orb * 0.5, 0, { rough: 0.05, col: () => [0.05, 0.1, 0.12], glow: () => mulc(gl, 7), sway: t }); }
  }
  b.halo(0, 0.1, 0, 3.6, mulc(gl, 0.12), 0, true);
  return b.finish();
}

function flower(lod, seed, o = {}) {
  const b = new MeshB(seed), gl = o.glow || [1.0, 0.45, 0.2], pet = o.petal || [0.6, 0.12, 0.2], H = b.rr(0.35, 0.7);
  b.loft([{ y: 0, r: 0.012, col: [0.03, 0.1, 0.02] }, { y: H, r: 0.008, x: 0.05, col: [0.05, 0.14, 0.03], w: 1 }], { n: 3 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.ribbon([[0.05, H, 0], [0.05 + Math.cos(a) * 0.07, H + 0.04, -Math.sin(a) * 0.07], [0.05 + Math.cos(a) * 0.15, H + 0.03, -Math.sin(a) * 0.15]], [0.01, 0.045, 0.01], { side: [-Math.sin(a) * -1, 0, Math.cos(a) * -1], col0: pet, col1: mulc(pet, 1.4), glow0: mulc(gl, 0.4), glow1: mulc(gl, 1.4), w0: 1, w1: 1 }); }
  b.blob(0.05, H + 0.05, 0, 0.035, 0, { rough: 0, col: () => [0.2, 0.15, 0.05], glow: () => mulc(gl, 6), sway: 1 });
  b.halo(0.05, H + 0.05, 0, 0.8, mulc(gl, 0.3), 1);
  return b.finish();
}

function palm(lod, seed) {
  const b = new MeshB(seed), H = 11, rings = [], bk = [0.12, 0.085, 0.05];
  const pr = lod >= 3 ? 11 : lod >= 1 ? 7 : 4; for (let i = 0; i < pr; i++) { const t = i / (pr - 1); rings.push({ y: H * t, x: Math.sin(t * 1.6) * 1.4, z: 0.2 * t, r: 0.34 * (1 - 0.45 * t) + 0.05, col: mixc(mulc(bk, 0.5), bk, t), w: t * 0.6, colf: (k) => (k % 2 ? mulc(bk, 0.7) : bk) }); }
  b.loft(rings, { n: lod >= 3 ? 10 : lod >= 1 ? 7 : 5 });
  const tx = Math.sin(1.6) * 1.4, tz = 0.2, n = lod >= 3 ? 16 : lod >= 1 ? 11 : 6;
  for (let i = 0; i < n; i++) frond(b, tx, H, tz, (i / n) * TAU + b.rnd() * 0.3, b.rr(3.6, 5.2), b.rr(0.6, 1.2), 0.5, [0.03, 0.1, 0.03], [0.09, 0.26, 0.05], 0.5, lod >= 3 ? 7 : lod >= 1 ? 4 : 3);
  for (let i = 0; i < 3; i++) b.blob(tx + b.rr(-0.3, 0.3), H - 0.5, tz + b.rr(-0.3, 0.3), 0.22, 0, { rough: 0.08, col: () => [0.15, 0.09, 0.03], sway: 0.75 });
  return b.finish();
}

function cactus(lod, seed, o = {}) {
  const b = new MeshB(seed), H = 5.5, g = [0.045, 0.16, 0.08], g2 = [0.12, 0.28, 0.1], n = lod >= 3 ? 16 : lod >= 1 ? 10 : 7;
  const col = (k) => (k % 2 ? g : g2);
  b.loft([{ y: -0.3, r: 0.62, col: g, colf: col }, { y: H * 0.4, r: 0.55, col: g, colf: col, w: 0.15 }, { y: H * 0.9, r: 0.48, col: g, colf: col, w: 0.4 }, { y: H, r: 0.3, col: g2, w: 0.45 }, { y: H + 0.2, r: 0, col: g2, w: 0.45 }], { n, flat: false });
  for (const [s, y0, len] of [[1, 2.0, 1.6], [-1, 2.8, 1.2]]) {
    const rings = [];
    for (let i = 0; i < 5; i++) { const t = i / 4; rings.push({ y: y0 + (t < 0.4 ? 0 : (t - 0.4) * len * 1.8), x: s * Math.min(t * 1.8, 1) * len * 0.8, r: 0.32 * (1 - 0.2 * t), col: g, colf: col, w: 0.4 + 0.5 * t }); }
    rings.push({ y: rings[4].y + 0.5, x: rings[4].x, r: 0, col: g2, w: 1 });
    b.loft(rings, { n: Math.min(n, 8), flat: false });
  }
  if (o.flower !== false) b.blob(0, H + 0.25, 0, 0.18, 0, { rough: 0.05, col: () => [0.5, 0.1, 0.25], glow: () => [3.5, 0.8, 1.2], sway: 0.5 });
  return b.finish();
}

function spire(lod, seed, o = {}) {
  const b = new MeshB(seed), H = o.h || 18, bands = o.bands || [[0.55, 0.2, 0.09], [0.7, 0.38, 0.14], [0.78, 0.62, 0.4], [0.32, 0.1, 0.05], [0.6, 0.3, 0.12]];
  const rings = [], N = lod >= 3 ? 18 : 11;
  for (let i = 0; i <= N; i++) {
    const t = i / N, neck = 1 - 0.45 * Math.sin(Math.PI * Math.min(t * 1.15, 1)) * (1 - t * 0.2), cap = t > 0.78 ? 1 + 0.5 * Math.sin((t - 0.78) / 0.22 * Math.PI) : 1;
    rings.push({ y: H * t - 0.8, r: 3.3 * neck * cap * (t > 0.97 ? 0.5 : 1), col: bands[(i + (seed & 3)) % bands.length], jit: 0.1, glow: o.glow ? mulc(o.glow, Math.pow(1 - t, 3)) : null });
  }
  rings.push({ y: H + 0.3, r: 0, col: bands[0] });
  b.loft(rings, { n: lod >= 3 ? 14 : lod >= 1 ? 8 : 6, flat: true });
  return b.finish();
}

function basalt(lod, seed, o = {}) {
  const b = new MeshB(seed), n = lod >= 1 ? 19 : 7, dk = o.dk || [0.03, 0.028, 0.03], gl = o.glow || [1.6, 0.35, 0.05];
  const cells = [[0, 0]];
  for (let r = 1; r <= 2; r++) for (let k = 0; k < 6 * r; k++) { const a = (k / (6 * r)) * TAU; cells.push([Math.cos(a) * r * 0.92, -Math.sin(a) * r * 0.92]); }
  for (let i = 0; i < Math.min(n, cells.length); i++) {
    const [x, z] = cells[i], d = Math.hypot(x, z), h = Math.max(0.4, b.rr(1.2, 3.8) * (1.15 - d * 0.28));
    b.loft([{ y: -0.6, r: 0.5, x, z, col: dk, glow: mulc(gl, 0.5 * (1 - sstep(0, 1.5, d) * 0.3) * b.rr(0.2, 1)) }, { y: h, r: 0.5, x, z, col: mulc(dk, 1.4), glow: mulc(gl, 0.03) }], { n: 6, flat: true, rot: 0.5, capTop: { col: mulc(dk, 1.8) } });
  }
  b.halo(0, 0.8, 0, 3.0, mulc(gl, 0.14), 0);
  b.halo(0, 0.1, 0, 8, mulc(gl, 0.12), 0, true);
  return b.finish();
}

function vent(lod, seed, o = {}) {
  const b = new MeshB(seed), gl = o.glow || [2.0, 0.55, 0.08], dk = [0.035, 0.03, 0.033];
  b.loft([
    { y: -0.5, r: 6.0, col: dk, jit: 0.1, glow: mulc(gl, 0.1) },
    { y: 1.4, r: 3.6, col: mulc(dk, 1.3), jit: 0.14, glow: mulc(gl, 0.18) },
    { y: 2.5, r: 2.2, col: mulc(dk, 1.6), jit: 0.1, glow: mulc(gl, 1.2) },
    { y: 2.2, r: 1.5, col: [0.4, 0.1, 0.02], glow: mulc(gl, 7) },
    { y: 1.5, r: 0.7, col: [0.4, 0.1, 0.02], glow: mulc(gl, 14) },
  ], { n: 9, flat: true, capTop: { glow: mulc(gl, 18), col: [0.4, 0.12, 0.02] } });
  b.halo(0, 2.6, 0, 8, mulc(gl, 1.3), 0);
  b.halo(0, 0.1, 0, 22, mulc(gl, 0.22), 0, true);
  return b.finish();
}

function deadTree(lod, seed, o = {}) {
  const b = new MeshB(seed), bk = o.bark || [0.045, 0.04, 0.04], gl = o.glow || null;
  // simple: build with explicit ring y values
  const branch = (x, y, z, dx, dy, dz, len, rad, depth) => {
    const rings = [], m = 3;
    for (let i = 0; i <= m; i++) { const t = i / m; rings.push({ y: y + dy * len * t, x: x + dx * len * t, z: z + dz * len * t, r: rad * (1 - 0.7 * t) + 0.01, col: bk, glow: gl, w: Math.min(1, (y + dy * len * t) / 9) }); }
    b.loft(rings, { n: 4 });
    if (depth <= 0) return;
    const ex = x + dx * len, ey = y + dy * len, ez = z + dz * len, kids = depth > 1 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const a = b.rnd() * TAU, sp = b.rr(0.5, 0.95); let nx = dx + Math.cos(a) * sp, ny = dy * 0.6 + b.rr(0.15, 0.6), nz = dz - Math.sin(a) * sp; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      branch(ex, ey, ez, nx, ny, nz, len * b.rr(0.55, 0.78), rad * 0.62, depth - 1);
    }
  };
  b.loft([{ y: -0.5, r: 0.6, col: bk, lobe: [0.3, 4] }, { y: 1.4, r: 0.38, col: bk }, { y: 3.2, r: 0.3, x: 0.2, col: bk, w: 0.2 }], { n: 6 });
  branch(0.2, 3.2, 0, 0.1, 1, 0, 3.4, 0.28, lod >= 1 ? 3 : 2);
  for (let i = 0; i < 2; i++) { const a = b.rnd() * TAU; branch(0.2, 2.4, 0, Math.cos(a) * 0.8, 0.7, -Math.sin(a) * 0.8, 2.6, 0.18, lod >= 1 ? 2 : 1); }
  return b.finish();
}

function alienTree(lod, seed, o = {}) {
  const b = new MeshB(seed), gl = o.glow || [0.1, 0.8, 1.0], bk = o.bark || [0.05, 0.035, 0.07], lf = o.leaf || [0.008, 0.032, 0.05], lf2 = o.leaf2 || [0.018, 0.1, 0.09];
  const rings = [], H = 24, tn = lod >= 3 ? 14 : lod >= 1 ? 8 : 5, ns = lod >= 3 ? 14 : lod >= 1 ? 9 : 6;
  for (let i = 0; i <= tn; i++) { const t = i / tn; rings.push({ y: H * t - 0.8, x: Math.sin(t * 2.0) * 1.8, r: (2.3 * Math.pow(1 - t, 2.2) + 0.55), col: mixc(mulc(bk, 0.6), bk, t), glow: mulc(gl, 0.04 + 0.12 * t * t), w: t * 0.5, lobe: t < 0.4 ? [0.3 * (1 - t / 0.4), 5] : null }); }
  b.loft(rings, { n: ns });
  const tx = Math.sin(2.0) * 1.8;
  const plates = lod >= 1 ? [[H - 1.5, 9.5], [H + 1.8, 7], [H + 4.5, 4.2]] : [[H - 1.5, 9.5], [H + 2.4, 6]];
  const pn = lod >= 3 ? 20 : lod >= 1 ? 12 : 8;
  plates.forEach(([y, R], i) => b.loft([
    { y: y - 1.5, r: R * 0.16, x: tx, col: lf, glow: mulc(gl, 0.9), w: 0.75 },
    { y: y - 0.8, r: R * 0.62, x: tx, col: lf, glowf: (k) => mulc(gl, k % 2 ? 1.5 : 0.35), w: 0.85, jit: 0.1 },
    { y: y - 0.45, r: R, x: tx, col: mixc(lf, lf2, 0.3), glowf: (k) => mulc(gl, k % 2 ? 3.2 : 1.0), w: 0.95, jit: 0.2 },
    { y: y + 0.7, r: R * 0.74, x: tx, colf: (k) => mixc(lf2, mulc(lf2, 1.6), (k % 3) / 2), glow: mulc(gl, 0.05), w: 1, jit: 0.12, yj: 0.45 },
    { y: y + 1.5, r: R * 0.3, x: tx, col: mulc(lf2, 1.5), w: 1 },
    { y: y + 1.9, r: 0, x: tx, col: mulc(lf2, 1.7), w: 1 },
  ], { n: pn, flat: lod < 3, rot: i, bend: 0.85 }));
  const nv = lod >= 3 ? 18 : lod >= 1 ? 9 : 3;
  for (let i = 0; i < nv; i++) {
    const a = b.rnd() * TAU, d = b.rr(0.3, 0.9) * 8.5, len = b.rr(4, 11), x = tx + Math.cos(a) * d, z = -Math.sin(a) * d, y0 = H - 1.9;
    b.loft([{ y: y0, x, z, r: 0.08, col: lf, glow: mulc(gl, 0.1), w: 0.8 }, { y: y0 - len, x, z, r: 0.04, col: lf, glow: mulc(gl, 0.5), w: 1 }], { n: 3 });
    b.blob(x, y0 - len, z, 0.22, 0, { rough: 0.05, col: () => lf, glow: () => mulc(gl, 9), sway: 1 });
  }
  b.halo(tx, H - 2.0, 0, 15, mulc(gl, 0.16), 0.9);
  b.halo(0, 0.1, 0, 13, mulc(gl, 0.10), 0, true);
  return b.finish();
}

/** crown-normal metadata (object space): mode 0 = spherical about c, 1 = cylindrical about the trunk axis; k = how far foliage normals bend toward it */
export function crownFor(fn, o = {}) {
  switch (fn) {
    case 'conifer': return { mode: 1, c: [0, 0, 0], k: 0.9 };
    case 'broadleaf': { const sh = o.shape || 0; return { mode: 0, c: sh === 1 ? [0.2, 9.4, 0] : sh === 2 ? [0, 6.9, 0] : [0.3, 7.5, 0], k: 0.84 }; }
    case 'shrub': return { mode: 0, c: [0, 0.5, 0], k: 0.78 };
    case 'alienTree': return { mode: 1, c: [0, 0, 0], k: 0.7 };
    case 'boulder': return { mode: 0, c: [0, 0.5, 0], k: 0.6 };
    default: return null;
  }
}
/** procedural foliage / bark look per species: leaf = noise-dissolved crown edge strength, bark = stripe depth, lean/aspect = per-instance shape variation */
export const TREE_LOOK = {
  conifer: { leaf: 0.62, leafScale: 3.6, bark: 0.9, lean: 0.07, aspect: 0.3 },
  broadleaf: { leaf: 0.55, leafScale: 2.1, bark: 0.85, lean: 0.1, aspect: 0.36 },
  shrub: { leaf: 0.45, leafScale: 3.0, aspect: 0.3 },
  deadTree: { bark: 1.0, lean: 0.1, aspect: 0.3 },
  palm: { lean: 0.14, aspect: 0.2 },
  alienTree: { bark: 0.5, lean: 0.05, aspect: 0.25 },
  boulder: { aspect: 0.3 },
};

function log(lod, seed, o = {}) {
  const b = new MeshB(seed), bk = [0.07, 0.05, 0.035], moss = [0.035, 0.1, 0.03], L = 5 + b.rnd() * 5, n = lod >= 1 ? 8 : 6;
  const m = new THREE.Matrix4().compose(new THREE.Vector3(-L * 0.5, 0.42, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2 + (b.rnd() - 0.5) * 0.12)), new THREE.Vector3(1, 1, 1));
  b.place(m, () => b.loft([{ y: 0, r: 0.5, col: bk, jit: 0.05, colf: (k) => (k % 2 ? mulc(bk, 0.7) : mixc(bk, moss, 0.4)) }, { y: L * 0.5, r: 0.44, col: bk, jit: 0.05, colf: (k) => (k < n / 2 ? mixc(bk, moss, 0.55) : bk) }, { y: L, r: 0.36, col: mulc(bk, 0.8), jit: 0.1 }], { n, flat: true, capBot: { col: [0.2, 0.15, 0.1] }, capTop: { col: [0.2, 0.15, 0.1] } }));
  if (lod >= 1) for (let i = 0; i < 2; i++) b.blob((b.rnd() - 0.5) * L * 0.6, 0.3, (b.rnd() - 0.5) * 0.9, 0.35, 0, { rough: 0.3, sy: 0.5, floorY: 0.0, bend: 0.6, col: () => moss });
  return b.finish();
}

export const SPECIES = { log, conifer, broadleaf, grass, fern, shrub, boulder, pebbles, crystal, fungus, glowStalk, flower, palm, cactus, spire, basalt, vent, deadTree, alienTree };
