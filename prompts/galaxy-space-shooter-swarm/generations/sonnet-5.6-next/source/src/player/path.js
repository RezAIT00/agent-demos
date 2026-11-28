// WP-F2 path machinery for the cinematic autopilot: dense spline paths on a planet surface (lat/lon waypoints) with lazily sampled terrain heights and a
// slope-limited look-ahead altitude envelope ("never clip terrain, climb early over ridges"), plus a plain 3D spline for flyAlong().
// Everything is deterministic: the path is defined in planet-local (body-fixed) coordinates, sampled on a fixed grid, no randomness / wall-clock.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const clampN = (x, a, b) => (x < a ? a : x > b ? b : x);
const smoothN = (a, b, x) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Ground height (m above the body radius) at a planet-local unit direction, clamped to sea level (so AGL over water means above the water). */
export function groundH(body, dir) {
  const pl = body.parts && body.parts.planet;
  if (!pl || !pl.heightAt) return 0;
  let h = pl.heightAt(dir);
  const sea = pl.terrain ? pl.terrain.seaLevel : pl.seaLevel;
  if (sea != null && h < sea) h = sea;
  return h;
}

function catmull(P0, P1, P2, P3, t, out) {
  const t2 = t * t, t3 = t2 * t;
  out.x = 0.5 * (2 * P1.x + (-P0.x + P2.x) * t + (2 * P0.x - 5 * P1.x + 4 * P2.x - P3.x) * t2 + (-P0.x + 3 * P1.x - 3 * P2.x + P3.x) * t3);
  out.y = 0.5 * (2 * P1.y + (-P0.y + P2.y) * t + (2 * P0.y - 5 * P1.y + 4 * P2.y - P3.y) * t2 + (-P0.y + 3 * P1.y - 3 * P2.y + P3.y) * t3);
  out.z = 0.5 * (2 * P1.z + (-P0.z + P2.z) * t + (2 * P0.z - 5 * P1.z + 4 * P2.z - P3.z) * t2 + (-P0.z + 3 * P1.z - 3 * P2.z + P3.z) * t3);
  return out;
}

/** A smooth path over the surface of `body` through unit directions `ctrl` (planet-local). Samples every ~ds metres. */
export class SurfacePath {
  /** opts: { ds=12, scurve:{amp,wavelength,phase}|null, tail=0 (extra metres extrapolated past the last waypoint) } */
  constructor(body, ctrl, opts = {}) {
    this.body = body; this.R = body.radius; this.ds = opts.ds || 12;
    const R = this.R, ds = this.ds;
    const pts = ctrl.map((c) => c.clone().normalize());
    this.nOrig = pts.length;
    if (opts.tail > 0 && pts.length >= 2) {                                     // extend along the last tangent so the ship can keep flying past the end
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const t = b.clone().sub(a); t.addScaledVector(b, -t.dot(b)); t.normalize();
      pts.push(b.clone().addScaledVector(t, opts.tail / R).normalize());
    }
    const dirs = [], ctrlIdx = [];
    const tmp = new V3();
    if (pts.length === 2) {
      const a = pts[0], b = pts[1], th = Math.acos(clampN(a.dot(b), -1, 1)), sn = Math.max(Math.sin(th), 1e-9);
      const n = Math.max(2, Math.ceil((th * R) / ds));
      for (let i = 0; i <= n; i++) { const t = i / n; dirs.push(new V3().copy(a).multiplyScalar(Math.sin((1 - t) * th) / sn).addScaledVector(b, Math.sin(t * th) / sn).normalize()); }
      ctrlIdx.push(0, n);
    } else {
      for (let i = 0; i < pts.length - 1; i++) {
        const P0 = pts[Math.max(i - 1, 0)], P1 = pts[i], P2 = pts[i + 1], P3 = pts[Math.min(i + 2, pts.length - 1)];
        const seg = Math.acos(clampN(P1.dot(P2), -1, 1)) * R, steps = Math.max(2, Math.ceil(seg / ds));
        ctrlIdx.push(dirs.length);
        for (let j = 0; j < steps; j++) dirs.push(catmull(P0, P1, P2, P3, j / steps, new V3()).normalize());
      }
      ctrlIdx.push(dirs.length); dirs.push(pts[pts.length - 1].clone());
    }
    // optional S-curve: lateral offset in the local tangent plane, faded in/out at the ends
    const N0 = dirs.length;
    if (opts.scurve) {
      const A = opts.scurve.amp, lam = opts.scurve.wavelength, ph = opts.scurve.phase || 0;
      const base = dirs.map((d) => d.clone());
      let acc = 0; const sc = [0];
      for (let i = 1; i < N0; i++) { acc += base[i].distanceTo(base[i - 1]) * R; sc.push(acc); }
      const total = acc;
      for (let i = 0; i < N0; i++) {
        const a = base[Math.max(i - 1, 0)], b = base[Math.min(i + 1, N0 - 1)];
        tmp.copy(b).sub(a); tmp.addScaledVector(base[i], -tmp.dot(base[i])); tmp.normalize();
        const right = new V3().crossVectors(tmp, base[i]).normalize();
        const fade = smoothN(0, lam * 0.5, sc[i]) * smoothN(0, lam * 0.5, total - sc[i]);
        dirs[i].copy(base[i]).addScaledVector(right, (A * Math.sin(TAU * sc[i] / lam + ph) * fade) / R).normalize();
      }
    }
    const N = dirs.length;
    this.n = N; this.dirs = new Float64Array(N * 3); this.s = new Float64Array(N); this.ground = new Float64Array(N).fill(NaN);
    for (let i = 0; i < N; i++) { this.dirs[i * 3] = dirs[i].x; this.dirs[i * 3 + 1] = dirs[i].y; this.dirs[i * 3 + 2] = dirs[i].z; }
    let acc = 0;
    for (let i = 1; i < N; i++) { const dx = this.dirs[i * 3] - this.dirs[i * 3 - 3], dy = this.dirs[i * 3 + 1] - this.dirs[i * 3 - 2], dz = this.dirs[i * 3 + 2] - this.dirs[i * 3 - 1]; acc += Math.sqrt(dx * dx + dy * dy + dz * dz) * R; this.s[i] = acc; }
    this.total = acc;
    this.endS = this.s[Math.min(ctrlIdx[this.nOrig - 1], N - 1)];                 // arc length of the last REAL waypoint (tail excluded)
    this._t = new V3();
  }

  idxAt(sv) {
    const s = this.s, N = this.n;
    let k = clampN(Math.round(sv / this.ds), 0, N - 1);
    while (k > 0 && s[k] > sv) k--;
    while (k < N - 1 && s[k + 1] <= sv) k++;
    return k;
  }
  dirAt(sv, out) {
    const k = this.idxAt(sv), D = this.dirs;
    if (k >= this.n - 1) return out.set(D[k * 3], D[k * 3 + 1], D[k * 3 + 2]);
    const f = clampN((sv - this.s[k]) / Math.max(this.s[k + 1] - this.s[k], 1e-9), 0, 1);
    return out.set(D[k * 3] + (D[k * 3 + 3] - D[k * 3]) * f, D[k * 3 + 1] + (D[k * 3 + 4] - D[k * 3 + 1]) * f, D[k * 3 + 2] + (D[k * 3 + 5] - D[k * 3 + 2]) * f).normalize();
  }
  /** unit tangent (planet-local, horizontal) at arc length sv */
  tangentAt(sv, out) {
    const k = this.idxAt(clampN(sv, 0, this.total)), k0 = Math.max(k - 1, 0), k1 = Math.min(k + 1, this.n - 1), D = this.dirs;
    out.set(D[k1 * 3] - D[k0 * 3], D[k1 * 3 + 1] - D[k0 * 3 + 1], D[k1 * 3 + 2] - D[k0 * 3 + 2]);
    const dx = D[k * 3], dy = D[k * 3 + 1], dz = D[k * 3 + 2], d = out.x * dx + out.y * dy + out.z * dz;
    out.x -= d * dx; out.y -= d * dy; out.z -= d * dz;
    return out.normalize();
  }
  curvatureAt(sv) {
    const d = 25, a = this.tangentAt(sv - d, this._t).clone(), b = this.tangentAt(sv + d, this._t);
    return a.sub(b).length() / (2 * d);
  }
  groundAt(k) {
    let g = this.ground[k];
    const pl = this.body.parts && this.body.parts.planet;
    if (g !== g && (!pl || !pl.heightAt)) return 0;                              // terrain not streamed in yet: answer 0 but do NOT cache it
    if (g !== g) { g = groundH(this.body, _dir.set(this.dirs[k * 3], this.dirs[k * 3 + 1], this.dirs[k * 3 + 2])); this.ground[k] = g; }
    return g;
  }
}
const _dir = new V3();

/**
 * Slope-limited upper envelope of (ground + agl): the lowest height H(s0) (metres above the body radius) such that the ship can still clear every obstacle
 * ahead while climbing no steeper than tan(climb) after a smooth pull-up (scale L), and descends no steeper than tan(down) behind peaks.
 */
export function envelope(path, s0, p) {
  const { v, lookAhead, back, tanUp, tanDown, margin, aglAt } = p;
  const L = Math.max(40, v * 0.9), L2 = Math.max(60, v * 1.4);
  const kMin = path.idxAt(Math.max(0, s0 - back)), kMax = path.idxAt(Math.min(path.total, s0 + lookAhead));
  let H = -1e12;
  for (let j = kMin; j <= kMax; j++) {
    const sj = path.s[j], d = sj - s0;
    const gj = path.groundAt(j) + aglAt(sj) + margin;
    const drop = d >= 0 ? tanUp * (d - L * (1 - Math.exp(-d / L))) : tanDown * (-d - L2 * (1 - Math.exp(d / L2)));
    const c = gj - drop;
    if (c > H) H = c;
  }
  return H;
}

/** Plain 3D Catmull-Rom spline (positions as V3), sampled every ~ds metres. Used by flyAlong(). */
export class Spline3 {
  constructor(points, { ds = 0, closed = false } = {}) {
    const pts = points.map((q) => (q.isVector3 ? q.clone() : new V3(q[0], q[1], q[2])));
    if (closed) pts.push(pts[0].clone());
    let chord = 0; for (let i = 1; i < pts.length; i++) chord += pts[i].distanceTo(pts[i - 1]);
    this.ds = ds || clampN(chord / 4000, 4, 4000);
    const out = [], tmp = new V3(), n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const P0 = closed ? pts[(i - 1 + n - 1) % (n - 1)] : pts[Math.max(i - 1, 0)], P1 = pts[i], P2 = pts[i + 1], P3 = closed ? pts[(i + 2) % (n - 1)] : pts[Math.min(i + 2, n - 1)];
      const steps = Math.max(2, Math.ceil(P1.distanceTo(P2) / this.ds));
      for (let j = 0; j < steps; j++) out.push(catmull(P0, P1, P2, P3, j / steps, tmp).clone());
    }
    out.push(pts[n - 1].clone());
    this.n = out.length; this.pts = out; this.s = new Float64Array(this.n);
    let acc = 0; for (let i = 1; i < this.n; i++) { acc += out[i].distanceTo(out[i - 1]); this.s[i] = acc; }
    this.total = acc;
  }
  idxAt(sv) { const s = this.s, N = this.n; let k = clampN(Math.round(sv / this.ds), 0, N - 1); while (k > 0 && s[k] > sv) k--; while (k < N - 1 && s[k + 1] <= sv) k++; return k; }
  at(sv, out) {
    const k = this.idxAt(clampN(sv, 0, this.total));
    if (k >= this.n - 1) return out.copy(this.pts[this.n - 1]);
    const f = clampN((sv - this.s[k]) / Math.max(this.s[k + 1] - this.s[k], 1e-9), 0, 1);
    return out.copy(this.pts[k]).lerp(this.pts[k + 1], f);
  }
  tangentAt(sv, out) {
    const k = this.idxAt(clampN(sv, 0, this.total));
    return out.copy(this.pts[Math.min(k + 1, this.n - 1)]).sub(this.pts[Math.max(k - 1, 0)]).normalize();
  }
  curvatureAt(sv) { const d = Math.max(this.ds * 2, 15), a = this.tangentAt(sv - d, new V3()), b = this.tangentAt(sv + d, new V3()); return a.sub(b).length() / (2 * d); }
}
