// ───────────────────────────────────────────────────────────────────────────
// Camera collision for the live page. The slab itself (ground, water, rim) is
// handled analytically; everything built or carved on it is tested against its
// real triangles through a per-slice 8 m grid, assembled a few milliseconds at
// a time when the camera comes near.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { SLICE_M, SLICE_INV, R_SLICE, THICK, SLICES } from './config.js';
import { PASS } from './engine.js';
import { clamp } from './util.js';

const CELL = 8;
const G0 = -1056;
const N = Math.ceil(2112 / CELL);
export const CAM_RADIUS = 1.3;
export const CLEARANCE = 2.0; // metres above ground or water

class Grid {
  constructor(S) {
    this.S = S;
    this.ready = false;
    this.sources = [];
    for (const it of S.items) {
      const m = it.mesh;
      if (it.instanced || m.parent !== S.group || !(it.passes & PASS.MAIN)) continue;
      const g = m.geometry;
      const pos = g.attributes.position;
      if (!pos || pos.itemSize !== 3 || g.isInstancedBufferGeometry) continue;
      let p = pos.array;
      m.updateMatrix();
      const e = m.matrix.elements;
      if (!(e[0] === 1 && e[5] === 1 && e[10] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0)) {
        const v = new THREE.Vector3();
        const q = new Float32Array(p.length);
        for (let k = 0; k < p.length; k += 3) v.fromArray(p, k).applyMatrix4(m.matrix).toArray(q, k);
        p = q;
      }
      const idx = g.index ? g.index.array : null;
      this.sources.push({ p, idx, n: ((idx ? idx.length : pos.count) / 3) | 0 });
    }
    this.count = new Uint32Array(N * N + 1);
    this.big = [];
    this.work = this.run();
  }

  // cells covered by a triangle, or null if it is too small to matter
  range(src, t, out) {
    const { p, idx } = src;
    const a = (idx ? idx[t * 3] : t * 3) * 3;
    const b = (idx ? idx[t * 3 + 1] : t * 3 + 1) * 3;
    const c = (idx ? idx[t * 3 + 2] : t * 3 + 2) * 3;
    const x0 = Math.min(p[a], p[b], p[c]), x1 = Math.max(p[a], p[b], p[c]);
    const y0 = Math.min(p[a + 1], p[b + 1], p[c + 1]), y1 = Math.max(p[a + 1], p[b + 1], p[c + 1]);
    const z0 = Math.min(p[a + 2], p[b + 2], p[c + 2]), z1 = Math.max(p[a + 2], p[b + 2], p[c + 2]);
    if (x1 - x0 < 0.25 && y1 - y0 < 0.25 && z1 - z0 < 0.25) return null;
    out[0] = clamp(((x0 - G0) / CELL) | 0, 0, N - 1);
    out[1] = clamp(((x1 - G0) / CELL) | 0, 0, N - 1);
    out[2] = clamp(((z0 - G0) / CELL) | 0, 0, N - 1);
    out[3] = clamp(((z1 - G0) / CELL) | 0, 0, N - 1);
    return out;
  }

  // two passes (count, then fill), yielding every few thousand triangles
  *run() {
    const r = [0, 0, 0, 0];
    const count = this.count;
    let done = 0;
    for (let s = 0; s < this.sources.length; s++) {
      const src = this.sources[s];
      for (let t = 0; t < src.n; t++) {
        if (++done % 6000 === 0) yield;
        if (!this.range(src, t, r)) continue;
        if ((r[1] - r[0] + 1) * (r[3] - r[2] + 1) > 240) {
          this.big.push(s, t);
          continue;
        }
        for (let j = r[2]; j <= r[3]; j++) for (let i = r[0]; i <= r[1]; i++) count[j * N + i]++;
      }
    }
    const start = (this.start = new Uint32Array(N * N + 1));
    let sum = 0;
    for (let k = 0; k < N * N; k++) {
      start[k] = sum;
      sum += count[k];
    }
    start[N * N] = sum;
    yield;
    const srcOf = (this.srcOf = new Uint16Array(sum));
    const triOf = (this.triOf = new Uint32Array(sum));
    count.fill(0);
    done = 0;
    for (let s = 0; s < this.sources.length; s++) {
      const src = this.sources[s];
      for (let t = 0; t < src.n; t++) {
        if (++done % 6000 === 0) yield;
        if (!this.range(src, t, r)) continue;
        if ((r[1] - r[0] + 1) * (r[3] - r[2] + 1) > 240) continue;
        for (let j = r[2]; j <= r[3]; j++) {
          for (let i = r[0]; i <= r[1]; i++) {
            const k = j * N + i;
            const at = start[k] + count[k]++;
            srcOf[at] = s;
            triOf[at] = t;
          }
        }
      }
    }
    this.ready = true;
  }

  // call fn(ax,ay,az, bx,by,bz, cx,cy,cz) for triangles near the box
  visit(x0, y0, z0, x1, y1, z1, fn) {
    const emit = (s, t) => {
      const { p, idx } = this.sources[s];
      const a = (idx ? idx[t * 3] : t * 3) * 3;
      const b = (idx ? idx[t * 3 + 1] : t * 3 + 1) * 3;
      const c = (idx ? idx[t * 3 + 2] : t * 3 + 2) * 3;
      const ay = p[a + 1], by = p[b + 1], cy = p[c + 1];
      if ((ay < y0 && by < y0 && cy < y0) || (ay > y1 && by > y1 && cy > y1)) return;
      const ax = p[a], bx = p[b], cx = p[c];
      if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1)) return;
      const az = p[a + 2], bz = p[b + 2], cz = p[c + 2];
      if ((az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) return;
      fn(ax, ay, az, bx, by, bz, cx, cy, cz);
    };
    const i0 = clamp(((x0 - G0) / CELL) | 0, 0, N - 1), i1 = clamp(((x1 - G0) / CELL) | 0, 0, N - 1);
    const j0 = clamp(((z0 - G0) / CELL) | 0, 0, N - 1), j1 = clamp(((z1 - G0) / CELL) | 0, 0, N - 1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * N + i;
        for (let e = this.start[k], end = this.start[k + 1]; e < end; e++) emit(this.srcOf[e], this.triOf[e]);
      }
    }
    for (let k = 0; k < this.big.length; k += 2) emit(this.big[k], this.big[k + 1]);
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _q = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
const _tri = new THREE.Triangle();
const _ray = new THREE.Ray();

export class Collider {
  constructor(world) {
    this.world = world;
    this.grids = new Map();
  }

  // slices whose air space contains the world point
  near(p, pad = 0) {
    const out = [];
    for (let i = 0; i < SLICES; i++) {
      const l = _q.copy(p).applyMatrix4(SLICE_INV[i]);
      if (Math.abs(l.x) < 1120 + pad && Math.abs(l.z) < 1120 + pad && l.y > -700 - pad && l.y < 700 + pad) out.push(i);
    }
    return out;
  }

  grid(i) {
    let g = this.grids.get(i);
    if (!g) {
      g = new Grid(this.world.slices[i]);
      this.grids.set(i, g);
    }
    g.used = performance.now();
    return g;
  }

  // spend up to `ms` building the grids around the camera
  update(p, ms = 5) {
    const t0 = performance.now();
    for (const i of this.near(p)) {
      const g = this.grid(i);
      while (!g.ready && performance.now() - t0 < ms) g.work.next();
      if (performance.now() - t0 >= ms) break;
    }
    // keep at most four slices' worth in memory
    if (this.grids.size > 4) {
      let oldest = null, ot = Infinity;
      for (const [i, g] of this.grids) if (g.used < ot) { ot = g.used; oldest = i; }
      this.grids.delete(oldest);
    }
  }

  // surface height (ground or water) under a slice-local point
  floor(i, x, z) {
    return Math.max(this.world.slices[i].ground.height(x, z), 0);
  }

  // altitude of a world point above whatever slice is below it (metres)
  altitude(p) {
    let alt = Infinity;
    for (let i = 0; i < SLICES; i++) {
      const l = _q.copy(p).applyMatrix4(SLICE_INV[i]);
      if (l.x * l.x + l.z * l.z > R_SLICE * R_SLICE) continue;
      const h = l.y - this.floor(i, l.x, l.z);
      if (h > -4 && h < alt) alt = h;
    }
    return alt;
  }

  // keep a local point out of the slab (ground, water and rim)
  slab(i, l) {
    const radial = Math.hypot(l.x, l.z);
    if (radial < R_SLICE + CLEARANCE) {
      const top = this.floor(i, Math.min(Math.max(l.x, -999), 999), Math.min(Math.max(l.z, -999), 999)) + CLEARANCE;
      if (l.y < top && l.y > -THICK - 40) {
        const up = top - l.y;
        const out = R_SLICE + CLEARANCE - radial;
        const down = l.y + THICK + 40;
        if (up <= out && up <= down) l.y = top;
        else if (out <= down) {
          const k = (R_SLICE + CLEARANCE) / Math.max(radial, 1);
          l.x *= k;
          l.z *= k;
        } else l.y = -THICK - 40;
      }
    }
  }

  // stop a move from `from` to `to` (world) at the first surface, sliding along it
  sweep(i, from, to) {
    const g = this.grids.get(i);
    if (!g || !g.ready) return;
    const a = _a.copy(from).applyMatrix4(SLICE_INV[i]);
    const b = _b.copy(to).applyMatrix4(SLICE_INV[i]);
    for (let pass = 0; pass < 3; pass++) {
      _d.subVectors(b, a);
      const len = _d.length();
      if (len < 1e-4 || len > 400) break;
      _d.divideScalar(len);
      _ray.origin.copy(a);
      _ray.direction.copy(_d);
      const reach = len + CAM_RADIUS;
      const ex = a.x + _d.x * reach, ey = a.y + _d.y * reach, ez = a.z + _d.z * reach;
      let best = reach;
      const normal = new THREE.Vector3();
      const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), hit = new THREE.Vector3();
      g.visit(Math.min(a.x, ex), Math.min(a.y, ey), Math.min(a.z, ez), Math.max(a.x, ex), Math.max(a.y, ey), Math.max(a.z, ez), (ax, ay, az, bx, by, bz, cx, cy, cz) => {
        v0.set(ax, ay, az);
        v1.set(bx, by, bz);
        v2.set(cx, cy, cz);
        if (_ray.intersectTriangle(v0, v1, v2, false, hit)) {
          const t = hit.distanceTo(a);
          if (t < best) {
            best = t;
            _tri.set(v0, v1, v2).getNormal(normal);
          }
        }
      });
      if (best >= reach) break;
      if (normal.dot(_d) > 0) normal.negate();
      // go as far as the skin allows, then slide what is left along the face
      const go = Math.max(0, best - CAM_RADIUS);
      const stop = a.clone().addScaledVector(_d, go);
      const rest = b.clone().sub(stop);
      rest.addScaledVector(normal, -rest.dot(normal));
      a.copy(stop);
      b.copy(stop).add(rest);
    }
    to.copy(b).applyMatrix4(SLICE_M[i]);
  }

  // push a world point at least CAM_RADIUS away from every triangle
  push(i, p) {
    const g = this.grids.get(i);
    const l = _n.copy(p).applyMatrix4(SLICE_INV[i]);
    if (g && g.ready) {
      const r = CAM_RADIUS;
      for (let iter = 0; iter < 3; iter++) {
        let moved = false;
        g.visit(l.x - r, l.y - r, l.z - r, l.x + r, l.y + r, l.z + r, (ax, ay, az, bx, by, bz, cx, cy, cz) => {
          _tri.a.set(ax, ay, az);
          _tri.b.set(bx, by, bz);
          _tri.c.set(cx, cy, cz);
          _tri.closestPointToPoint(l, _q);
          const d = _q.distanceTo(l);
          if (d < r && d > 1e-5) {
            l.addScaledVector(_c.subVectors(l, _q).divideScalar(d), r - d);
            moved = true;
          }
        });
        if (!moved) break;
      }
    }
    this.slab(i, l);
    p.copy(l).applyMatrix4(SLICE_M[i]);
  }

  // resolve a camera move; returns the permitted position (modifies `to`)
  move(from, to) {
    const slices = this.near(to, 20);
    for (const i of slices) {
      if (!this.grids.has(i)) continue;
      // long moves are swept in steps so the ray never skips a wall
      const dist = from.distanceTo(to);
      if (dist < 400) this.sweep(i, from, to);
    }
    for (const i of slices) this.push(i, to);
    return to;
  }
}
