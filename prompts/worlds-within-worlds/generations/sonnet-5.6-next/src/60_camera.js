/* =====================================================================
   The unbroken journey.  Each segment lives entirely in one world's
   frame and is a clamped C2 spline in LOG-POLAR coordinates about that
   world's child globe (or final focus).  At every glass crossing both
   sides are given the identical zoom rate  |v| / radius, so position
   and velocity are continuous after the similarity re-base.
   ===================================================================== */
const T_CROSS = [0, 3.7, 10.7, 17.7, 24.7, 31.7, 40];
const DURATION = 40;
const Z_RATE = [0, 0.74, 0.74, 0.74, 0.72, 0.72];

function clampedSpline(ts, ys, m0, mn) {
  const n = ts.length, h = [], a = new Array(n), bb = new Array(n), c = new Array(n), d = new Array(n);
  for (let i = 0; i < n - 1; i++) h.push(ts[i + 1] - ts[i]);
  bb[0] = 2 * h[0]; c[0] = h[0]; d[0] = 6 * ((ys[1] - ys[0]) / h[0] - m0); a[0] = 0;
  for (let i = 1; i < n - 1; i++) { a[i] = h[i - 1]; bb[i] = 2 * (h[i - 1] + h[i]); c[i] = h[i]; d[i] = 6 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1]); }
  a[n - 1] = h[n - 2]; bb[n - 1] = 2 * h[n - 2]; c[n - 1] = 0; d[n - 1] = 6 * (mn - (ys[n - 1] - ys[n - 2]) / h[n - 2]);
  for (let i = 1; i < n; i++) { const w = a[i] / bb[i - 1]; bb[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
  const M2 = new Array(n); M2[n - 1] = d[n - 1] / bb[n - 1];
  for (let i = n - 2; i >= 0; i--) M2[i] = (d[i] - c[i] * M2[i + 1]) / bb[i];
  return (t, out) => {
    let i = 0; while (i < n - 2 && t > ts[i + 1]) i++;
    const hh = h[i], A = (ts[i + 1] - t) / hh, B = (t - ts[i]) / hh;
    const y = A * ys[i] + B * ys[i + 1] + ((A * A * A - A) * M2[i] + (B * B * B - B) * M2[i + 1]) * hh * hh / 6;
    const dy = (ys[i + 1] - ys[i]) / hh - (3 * A * A - 1) / 6 * hh * M2[i] + (3 * B * B - 1) / 6 * hh * M2[i + 1];
    if (out) { out.v = y; out.d = dy; }
    return y;
  };
}

const dirFromAzEl = (az, el) => V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
function unwrap(arr) { for (let i = 1; i < arr.length; i++) { while (arr[i] - arr[i - 1] > Math.PI) arr[i] -= TAU; while (arr[i] - arr[i - 1] < -Math.PI) arr[i] += TAU; } return arr; }
function yawPitch(v) { return [Math.atan2(v.x, v.z), Math.asin(clamp(v.y / v.length(), -1, 1))]; }

class Journey {
  constructor(worlds) {
    this.worlds = worlds; this.segs = [];
    /* 1. link the frames: yaw of each child frame and entry elevation */
    for (let k = 0; k < worlds.length - 1; k++) {
      const ch = worlds[k].child;
      ch.approach = dirFromAzEl(ch.az * DEG, ch.el * DEG);
      worlds[k + 1].yawInParent = ch.az * DEG;
      worlds[k + 1].entryEl = ch.el * DEG;
    }
    /* 2. build one spline per world */
    for (let k = 0; k < worlds.length; k++) this.segs.push(this.buildSeg(k));
  }
  buildSeg(k) {
    const W = this.worlds[k], ch = W.child, T0 = T_CROSS[k], T1 = T_CROSS[k + 1];
    const C = ch ? ch.pos : V3(...W.focusPoint);
    const keys = [];
    let v0 = null, v1 = null;
    if (k > 0) {
      const p = dirFromAzEl(0, W.entryEl).multiplyScalar(R_WORLD);
      v0 = p.clone().multiplyScalar(-Z_RATE[k]);
      const [yw, pt] = yawPitch(p.clone().negate());
      keys.push({ t: T0, p, yaw: yw, pitch: pt, fov: 62, focus: 60, ap: 0 });
    }
    for (const q of W.path) {
      const p = V3(...q.p);
      const lk = q.look === 'child' ? C.clone() : V3(...q.look);
      const [yw, pt] = yawPitch(lk.clone().sub(p));
      keys.push({ t: q.t, p, yaw: yw, pitch: pt, fov: q.fov ?? 55, focus: q.focus ?? lk.distanceTo(p), ap: q.ap ?? 0.5 });
    }
    if (ch) {
      const a = ch.approach, p = C.clone().addScaledVector(a, ch.r);
      v1 = a.clone().multiplyScalar(-Z_RATE[k + 1] * ch.r);
      const [yw, pt] = yawPitch(a.clone().negate());
      keys.push({ t: T1, p, yaw: yw, pitch: pt, fov: 62, focus: ch.r, ap: 0 });
    }
    keys.sort((a, b) => a.t - b.t);
    const ts = keys.map((q) => q.t);
    const rho = [], az = [], el = [];
    for (const q of keys) { const d = q.p.clone().sub(C); const L = d.length(); rho.push(Math.log(L)); az.push(Math.atan2(d.x, d.z)); el.push(Math.asin(clamp(d.y / L, -1, 1))); }
    unwrap(az);
    const yaws = unwrap(keys.map((q) => q.yaw)), pit = keys.map((q) => q.pitch), fov = keys.map((q) => q.fov), foc = keys.map((q) => Math.log(q.focus)), ap = keys.map((q) => q.ap);
    const polarVel = (p, v) => {
      const d = p.clone().sub(C), L = d.length(), rd = d.dot(v) / L;
      const hz2 = d.x * d.x + d.z * d.z;
      const s = d.y / L;
      return [rd / L, (d.z * v.x - d.x * v.z) / hz2, (v.y / L - d.y * rd / (L * L)) / Math.sqrt(Math.max(1 - s * s, 1e-9))];
    };
    let m0 = [0, 0, 0], m1 = [0, 0, 0];
    if (v0) m0 = polarVel(keys[0].p, v0); else if (W.startVel) m0 = polarVel(keys[0].p, V3(...W.startVel));
    if (v1) m1 = polarVel(keys[keys.length - 1].p, v1);
    return {
      k, T0, T1, C,
      rho: clampedSpline(ts, rho, m0[0], m1[0]), az: clampedSpline(ts, az, m0[1], m1[1]), el: clampedSpline(ts, el, m0[2], m1[2]),
      yaw: clampedSpline(ts, yaws, 0, 0), pitch: clampedSpline(ts, pit, 0, 0), fov: clampedSpline(ts, fov, 0, 0),
      focus: clampedSpline(ts, foc, 0, 0), ap: clampedSpline(ts, ap, 0, 0)
    };
  }
  segAt(t) { let k = 0; while (k < this.worlds.length - 1 && t >= T_CROSS[k + 1]) k++; return k; }
  eval(t) {
    t = clamp(t, 0, DURATION);
    const k = this.segAt(t), s = this.segs[k], o = {};
    const r = Math.exp(s.rho(t)), az = s.az(t), el = s.el(t);
    const pos = dirFromAzEl(az, el).multiplyScalar(r).add(s.C);
    const yaw = s.yaw(t, o); const yd = o.d;
    return {
      k, pos, yaw, pitch: s.pitch(t), fov: s.fov(t), roll: clamp(yd * 0.085, -0.17, 0.17),
      focus: Math.exp(s.focus(t)), ap: Math.max(s.ap(t), 0)
    };
  }
  /* pose in world k  ->  same physical pose in world k+1 / k-1 */
  toChild(p, k) {
    const ch = this.worlds[k].child, psi = this.worlds[k + 1].yawInParent;
    const q = p.pos.clone().sub(ch.pos).applyAxisAngle(V3(0, 1, 0), -psi).multiplyScalar(R_WORLD / ch.r);
    return { pos: q, yaw: p.yaw - psi, pitch: p.pitch, roll: p.roll, fov: p.fov };
  }
  toParent(p, k) {
    const ch = this.worlds[k - 1].child, psi = this.worlds[k].yawInParent;
    const q = p.pos.clone().multiplyScalar(ch.r / R_WORLD).applyAxisAngle(V3(0, 1, 0), psi).add(ch.pos);
    return { pos: q, yaw: p.yaw + psi, pitch: p.pitch, roll: p.roll, fov: p.fov };
  }
  /* how much of the outer world shows through the shell of world j */
  seeAmount(j, t) {
    if (j < 1) return 0;
    const tau = t - T_CROSS[j];
    if (tau < 0) return 0.1 + 0.56 * smooth(-1.4, 0, tau);
    return 0.66 * (1 - smooth(0.05, j === 5 ? 1.45 : 1.9, tau));
  }
  /* strength of the pass-through-glass lens effects */
  crossing(t) {
    let best = 0, tau = 0, j = 0;
    for (let i = 1; i < this.worlds.length; i++) { const d = t - T_CROSS[i]; const K = Math.exp(-Math.pow(d / 0.36, 2)); if (K > best) { best = K; tau = d; j = i; } }
    return { K: best, tau, j };
  }
}

/* camera samples for one world, available while that world is still being built,
   so generators can keep the flight corridor clear */
function samplePath(w, k, n = 140) {
  const j = Object.create(Journey.prototype); j.worlds = [];
  j.worlds[k] = w;
  if (w.child) w.child.approach = dirFromAzEl(w.child.az * DEG, w.child.el * DEG);
  const s = j.buildSeg(k), out = [];
  for (let i = 0; i <= n; i++) {
    const t = lerp(s.T0, s.T1, i / n);
    const p = dirFromAzEl(s.az(t), s.el(t)).multiplyScalar(Math.exp(s.rho(t))).add(s.C);
    out.push(p);
  }
  return out;
}
/* is a vertical cylinder (centre x,z, radius rad, up to height top) clear of the flight path? */
function pathClear(w, x, z, rad, top, margin = 3.2) {
  for (const p of w.pathPts) {
    if (p.y > top + margin * 0.8) continue;
    const dx = p.x - x, dz = p.z - z;
    if (dx * dx + dz * dz < (rad + margin) * (rad + margin)) return false;
  }
  return true;
}
/* is the sight line from the flight path to a landmark unobstructed enough? */
function sightClear(w, x, z, rad, top, from, to, tgt) {
  for (let i = from; i <= to; i++) {
    const p = w.pathPts[i]; if (!p) continue;
    const ax = tgt[0] - p.x, az = tgt[2] - p.z, L2 = ax * ax + az * az;
    const u = clamp(((x - p.x) * ax + (z - p.z) * az) / L2, 0, 1);
    if (u <= 0.02 || u >= 0.93) continue;
    const dx = p.x + ax * u - x, dz = p.z + az * u - z;
    if (dx * dx + dz * dz < rad * rad && top > lerp(p.y, tgt[1], u) - 1.5) return false;
  }
  return true;
}
