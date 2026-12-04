// ---- poly.js : 2D polygon utilities, SDF contouring and mitred offsets ----
import { PI, TAU2, clamp, dist2 } from './math.js';

export function area(loop) {
  let a = 0;
  for (let i = 0, n = loop.length; i < n; i++) {
    const p = loop[i], q = loop[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}
export const ccw = (loop) => (area(loop) < 0 ? loop.slice().reverse() : loop);
export const cw = (loop) => (area(loop) > 0 ? loop.slice().reverse() : loop);

export function bbox(loop) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of loop) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}

export function pointInLoop(p, loop) {
  let inside = false;
  const x = p[0], y = p[1];
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const xi = loop[i][0], yi = loop[i][1], xj = loop[j][0], yj = loop[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// region = [outer, hole, hole...]
export function pointInRegion(p, region) {
  if (!pointInLoop(p, region[0])) return false;
  for (let i = 1; i < region.length; i++) if (pointInLoop(p, region[i])) return false;
  return true;
}
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy;
  let t = l > 0 ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
export function loopDist(p, loop) {
  let d = 1e9;
  for (let i = 0, n = loop.length; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    const s = segDist(p[0], p[1], a[0], a[1], b[0], b[1]);
    if (s < d) d = s;
  }
  return d;
}
// depth of a point inside a region (0 if outside)
export function depthInRegion(p, region) {
  if (!pointInRegion(p, region)) return 0;
  let d = 1e9;
  for (const l of region) d = Math.min(d, loopDist(p, l));
  return d;
}
// resample a loop so no edge is longer than `step`
export function densify(loop, step) {
  const out = [];
  for (let i = 0, n = loop.length; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    const k = Math.max(1, Math.ceil(dist2(a, b) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  return out;
}
// maximum penetration depth between two simple polygon regions
export function penetration(ra, rb, step = 0.01) {
  const A = bbox(ra[0]), B = bbox(rb[0]);
  if (A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) return 0;
  let worst = 0;
  const probe = (from, into, ib) => {
    for (const loop of from) {
      for (let i = 0, n = loop.length; i < n; i++) {
        const a = loop[i], b = loop[(i + 1) % n];
        // quick reject per edge
        if (Math.max(a[0], b[0]) < ib[0] || Math.min(a[0], b[0]) > ib[2] || Math.max(a[1], b[1]) < ib[1] || Math.min(a[1], b[1]) > ib[3]) continue;
        const k = Math.max(1, Math.ceil(dist2(a, b) / step));
        for (let j = 0; j < k; j++) {
          const p = [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k];
          if (p[0] < ib[0] || p[0] > ib[2] || p[1] < ib[1] || p[1] > ib[3]) continue;
          const d = depthInRegion(p, into);
          if (d > worst) worst = d;
        }
      }
    }
  };
  probe(ra, rb, B);
  probe(rb, ra, A);
  return worst;
}
export const xform = (loop, ang, tx = 0, ty = 0) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return loop.map(([x, y]) => [c * x - s * y + tx, s * x + c * y + ty]);
};
export const xformAbout = (loop, ang, centre) => {
  const c = Math.cos(ang), s = Math.sin(ang), cx = centre[0], cy = centre[1];
  return loop.map(([x, y]) => [c * (x - cx) - s * (y - cy) + cx, s * (x - cx) + c * (y - cy) + cy]);
};

export function circleLoop(cx, cy, r, n = 0, hole = false) {
  if (!n) n = clamp(Math.ceil(TAU2 * r / 0.06), 20, 720);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU2;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return hole ? out.reverse() : out;
}
export function arcPoints(cx, cy, r, a0, a1, step = 0.05) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / step));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}
export function dedupe(loop, eps = 1e-5) {
  const out = [];
  for (const p of loop) if (!out.length || dist2(out[out.length - 1], p) > eps) out.push(p);
  while (out.length > 1 && dist2(out[0], out[out.length - 1]) <= eps) out.pop();
  return out;
}

// Douglas-Peucker on a closed loop
export function simplify(loop, tol) {
  if (loop.length < 8) return loop;
  let i0 = 0, far = 0, fd = -1;
  for (let i = 1; i < loop.length; i++) { const d = dist2(loop[i], loop[0]); if (d > fd) { fd = d; far = i; } }
  const rec = (pts, a, b, keep) => {
    const stack = [[a, b]];
    while (stack.length) {
      const [s, e] = stack.pop();
      let md = 0, mi = -1;
      for (let i = s + 1; i < e; i++) {
        const d = segDist(pts[i][0], pts[i][1], pts[s][0], pts[s][1], pts[e][0], pts[e][1]);
        if (d > md) { md = d; mi = i; }
      }
      if (md > tol) { keep[mi] = true; stack.push([s, mi], [mi, e]); }
    }
  };
  const pts = loop.concat([loop[0]]);
  const keep = new Array(pts.length).fill(false);
  keep[i0] = keep[far] = keep[pts.length - 1] = true;
  rec(pts, 0, far, keep);
  rec(pts, far, pts.length - 1, keep);
  const out = [];
  for (let i = 0; i < loop.length; i++) if (keep[i]) out.push(loop[i]);
  return out;
}

// ---------------------------------------------------------------------------
// Mitred offset with edge-collapse handling.  d > 0 moves the boundary INTO the
// material for a CCW outer loop or CW hole loop (material on the left).
// Returns, for every input vertex, the offset vertex it maps to (so bevel strips
// can be stitched), plus the cleaned offset loop.
export function offsetLoop(loop, d) {
  const n = loop.length;
  const dirs = [], nrm = [];
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    dirs.push([dx, dy]);
    nrm.push([-dy, dx]); // left normal = into material
  }
  // active edge list (wavefront)
  const next = new Int32Array(n), prev = new Int32Array(n), alive = new Uint8Array(n).fill(1);
  for (let i = 0; i < n; i++) { next[i] = (i + 1) % n; prev[i] = (i + n - 1) % n; }
  const isect = (i, j) => {
    // intersection of offset lines of edges i and j
    const pi = [loop[i][0] + nrm[i][0] * d, loop[i][1] + nrm[i][1] * d];
    const pj = [loop[j][0] + nrm[j][0] * d, loop[j][1] + nrm[j][1] * d];
    const den = dirs[i][0] * dirs[j][1] - dirs[i][1] * dirs[j][0];
    if (Math.abs(den) < 1e-6) {
      // parallel: use the shared vertex offset
      const v = loop[j];
      return [v[0] + nrm[j][0] * d, v[1] + nrm[j][1] * d];
    }
    const t = ((pj[0] - pi[0]) * dirs[j][1] - (pj[1] - pi[1]) * dirs[j][0]) / den;
    return [pi[0] + dirs[i][0] * t, pi[1] + dirs[i][1] * t];
  };
  let count = n;
  for (let pass = 0; pass < 200 && count > 3; pass++) {
    let removed = 0;
    for (let i = 0; i < n && count > 3; i++) {
      if (!alive[i]) continue;
      const a = isect(prev[i], i), b = isect(i, next[i]);
      const dot = (b[0] - a[0]) * dirs[i][0] + (b[1] - a[1]) * dirs[i][1];
      if (dot < -1e-7) {
        alive[i] = 0; count--; removed++;
        next[prev[i]] = next[i]; prev[next[i]] = prev[i];
      }
    }
    if (!removed) break;
  }
  const order = [];
  let s = 0;
  while (s < n && !alive[s]) s++;
  let k = s;
  do { order.push(k); k = next[k]; } while (k !== s && order.length <= n);
  const pts = [];
  const vertOfEdgeStart = new Map(); // edge id -> index of offset vertex at its start
  for (let oi = 0; oi < order.length; oi++) {
    const e = order[oi], pe = order[(oi + order.length - 1) % order.length];
    vertOfEdgeStart.set(e, pts.length);
    pts.push(isect(pe, e));
  }
  // map each original vertex (start of edge i) to an offset vertex
  const map = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let j = i, guard = 0;
    while (!alive[j] && guard++ < n) j = (j + 1) % n;
    map[i] = vertOfEdgeStart.get(j);
  }
  return { pts, map };
}

// ---------------------------------------------------------------------------
// Signed distance primitives (negative inside)
export const sdCircle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
export const sdCapsule = (a, b, ra, rb = ra) => (x, y) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l = dx * dx + dy * dy || 1e-9;
  let t = ((x - a[0]) * dx + (y - a[1]) * dy) / l;
  t = clamp(t, 0, 1);
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) - (ra + (rb - ra) * t);
};
export const sdPoly = (loop) => (x, y) => {
  const d = loopDist([x, y], loop);
  return pointInLoop([x, y], loop) ? -d : d;
};
export const sdArc = (c, r, a0, a1, w) => (x, y) => {
  // thick arc of half-width w running CCW from a0 to a1
  let a = Math.atan2(y - c[1], x - c[0]);
  let span = ((a1 - a0) % TAU2 + TAU2) % TAU2;
  let rel = ((a - a0) % TAU2 + TAU2) % TAU2;
  if (rel <= span) return Math.abs(Math.hypot(x - c[0], y - c[1]) - r) - w;
  const p0 = [c[0] + r * Math.cos(a0), c[1] + r * Math.sin(a0)];
  const p1 = [c[0] + r * Math.cos(a1), c[1] + r * Math.sin(a1)];
  return Math.min(Math.hypot(x - p0[0], y - p0[1]), Math.hypot(x - p1[0], y - p1[1])) - w;
};
export const sdUnion = (...f) => (x, y) => { let d = 1e9; for (const g of f) { const v = g(x, y); if (v < d) d = v; } return d; };
export const sdSmoothUnion = (k, ...f) => (x, y) => {
  let d = f[0](x, y);
  for (let i = 1; i < f.length; i++) {
    const e = f[i](x, y);
    const h = clamp(0.5 + 0.5 * (e - d) / k, 0, 1);
    d = e + (d - e) * h - k * h * (1 - h);
  }
  return d;
};
export const sdSub = (a, ...b) => (x, y) => { let d = a(x, y); for (const g of b) { const v = -g(x, y); if (v > d) d = v; } return d; };
export const sdInter = (...f) => (x, y) => { let d = -1e9; for (const g of f) { const v = g(x, y); if (v > d) d = v; } return d; };
export const sdGrow = (f, r) => (x, y) => f(x, y) - r;

// Marching squares on an SDF; returns regions [[outer, hole...], ...]
export function contourSDF(f, box, res = 0.03, tol = 0.0025) {
  const [x0, y0, x1, y1] = box;
  const nx = Math.ceil((x1 - x0) / res) + 3, ny = Math.ceil((y1 - y0) / res) + 3;
  const ox = x0 - res * 1.013, oy = y0 - res * 1.007;
  // coarse-to-fine evaluation: skip blocks far from the boundary
  const val = new Float32Array(nx * ny).fill(NaN);
  const B = 8;
  for (let bj = 0; bj < ny; bj += B) {
    for (let bi = 0; bi < nx; bi += B) {
      const cx = ox + (bi + B / 2) * res, cy = oy + (bj + B / 2) * res;
      const dc = f(cx, cy);
      const reach = res * B * 0.75 + res;
      const far = Math.abs(dc) > reach * 1.6;
      for (let j = bj; j < Math.min(ny, bj + B); j++) {
        for (let i = bi; i < Math.min(nx, bi + B); i++) {
          let v = far ? (dc > 0 ? 1 : -1) : f(ox + i * res, oy + j * res);
          if (v === 0) v = 1e-7;
          if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) v = Math.abs(v) + 1e-6;
          val[j * nx + i] = v;
        }
      }
    }
  }
  const segs = new Map(); // start key -> [endKey]
  const pts = new Map();
  const edgePoint = (i0, j0, i1, j1) => {
    const key = (j0 * nx + i0) * 2 + (j1 !== j0 ? 1 : 0);
    if (!pts.has(key)) {
      const a = val[j0 * nx + i0], b = val[j1 * nx + i1];
      let t = a / (a - b);
      let px = ox + (i0 + (i1 - i0) * t) * res, py = oy + (j0 + (j1 - j0) * t) * res;
      // refine along the edge by bisection / secant
      let lo = 0, hi = 1, flo = f(ox + i0 * res, oy + j0 * res), fhi = f(ox + i1 * res, oy + j1 * res);
      if ((flo < 0) !== (fhi < 0)) {
        for (let it = 0; it < 10; it++) {
          const m = (lo + hi) / 2;
          const fm = f(ox + (i0 + (i1 - i0) * m) * res, oy + (j0 + (j1 - j0) * m) * res);
          if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else { hi = m; fhi = fm; }
        }
        t = (lo + hi) / 2;
        px = ox + (i0 + (i1 - i0) * t) * res; py = oy + (j0 + (j1 - j0) * t) * res;
      }
      pts.set(key, [px, py]);
    }
    return key;
  };
  const add = (a, b) => { segs.set(a, b); };
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const v0 = val[j * nx + i], v1 = val[j * nx + i + 1], v2 = val[(j + 1) * nx + i + 1], v3 = val[(j + 1) * nx + i];
      const code = (v0 < 0 ? 1 : 0) | (v1 < 0 ? 2 : 0) | (v2 < 0 ? 4 : 0) | (v3 < 0 ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const B_ = () => edgePoint(i, j, i + 1, j);
      const R_ = () => edgePoint(i + 1, j, i + 1, j + 1);
      const T_ = () => edgePoint(i, j + 1, i + 1, j + 1);
      const L_ = () => edgePoint(i, j, i, j + 1);
      // inside (negative) kept on the LEFT of each directed segment
      switch (code) {
        case 1: add(B_(), L_()); break;
        case 2: add(R_(), B_()); break;
        case 3: add(R_(), L_()); break;
        case 4: add(T_(), R_()); break;
        case 5: { const c = (v0 + v1 + v2 + v3) / 4; if (c < 0) { add(B_(), R_()); add(T_(), L_()); } else { add(B_(), L_()); add(T_(), R_()); } break; }
        case 6: add(T_(), B_()); break;
        case 7: add(T_(), L_()); break;
        case 8: add(L_(), T_()); break;
        case 9: add(B_(), T_()); break;
        case 10: { const c = (v0 + v1 + v2 + v3) / 4; if (c < 0) { add(L_(), B_()); add(R_(), T_()); } else { add(R_(), B_()); add(L_(), T_()); } break; }
        case 11: add(R_(), T_()); break;
        case 12: add(L_(), R_()); break;
        case 13: add(B_(), R_()); break;
        case 14: add(L_(), B_()); break;
      }
    }
  }
  const loops = [];
  const used = new Set();
  for (const start of segs.keys()) {
    if (used.has(start)) continue;
    const loop = [];
    let k = start;
    while (k !== undefined && !used.has(k)) { used.add(k); loop.push(pts.get(k)); k = segs.get(k); }
    if (loop.length > 3) {
      const s = simplify(dedupe(loop, res * 0.12), tol);
      if (s.length >= 3 && Math.abs(area(s)) > res * res * 4) loops.push(s);
    }
  }
  return nestLoops(loops);
}

export function nestLoops(loops) {
  const outers = [], holes = [];
  for (const l of loops) (area(l) > 0 ? outers : holes).push(l);
  const regions = outers.map((o) => [o]);
  const areas = outers.map((o) => area(o));
  for (const h of holes) {
    let best = -1;
    for (let i = 0; i < outers.length; i++) {
      if (pointInLoop(h[0], outers[i]) && (best < 0 || areas[i] < areas[best])) best = i;
    }
    if (best >= 0) regions[best].push(h);
  }
  return regions;
}
