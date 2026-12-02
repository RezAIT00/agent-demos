// Deterministic rigid-sphere simulation: gravity, quadratic drag, Magnus force, spin, restitution and
// Coulomb friction. Tuned surfaces use compliant (spring-damper) contacts resolved on 8x sub-steps.
import { cross, sub, clamp } from './math.js';
import { colliders, elements, pendulums, pendMove, pendRotate, netRho, netPoint, TONGUE, T_BOX, T_DISC, T_CAP, T_NET, MAT, ballMass } from './layout.js';

export const HZ = 2400;
export const DT = 1 / HZ;
export const SUBSTEPS = 8;
export const G = 9.81;

// ---------------------------------------------------------------- pendulum state (analytic between contacts)
// Each pendulum keeps the whole history of its reference states [t, a, b, va, vb], so that any instant of
// the run can be reconstructed exactly (the renderer asks for the past; free decay must never run backwards).
export class PendState {
  constructor(src) {
    this.h = src ? src.h.map((list) => list.slice()) : pendulums.map(() => []);
  }
  eval(i, t, out) {
    const list = this.h[i];
    let lo = 0, hi = list.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[m][0] <= t) lo = m + 1; else hi = m; }
    if (lo === 0) { out[0] = out[1] = out[2] = out[3] = 0; return out; }
    const ref = list[lo - 1];
    const P = pendulums[i], tau = t - ref[0];
    for (let k = 0; k < 2; k++) {
      const x0 = ref[1 + k], v0 = ref[3 + k];
      if (x0 === 0 && v0 === 0) { out[k] = 0; out[2 + k] = 0; continue; }
      const w = P.omega[k], g = P.gamma[k], wd = Math.sqrt(w * w - g * g);
      const e = Math.exp(-g * tau), c = Math.cos(wd * tau), s = Math.sin(wd * tau);
      out[k] = e * (x0 * c + ((v0 + g * x0) / wd) * s);
      out[2 + k] = e * (v0 * c - ((x0 * w * w + g * v0) / wd) * s);
    }
    return out;
  }
  set(i, t, a, b, va, vb) {
    const list = this.h[i];
    while (list.length && list[list.length - 1][0] >= t) list.pop();
    list.push([t, a, b, va, vb]);
  }
}

// ---------------------------------------------------------------- signed distance from a point to a collider
const hit = { nx: 0, ny: 1, nz: 0, px: 0, py: 0, pz: 0 };
export function sdf(c, x, y, z, a, b, o = hit) {
  if (c.type === T_BOX) {
    const dx = x - c.c[0], dy = y - c.c[1], dz = z - c.c[2];
    const ax = c.ax, ay = c.ay, az = c.az, h = c.h;
    const lx = dx * ax[0] + dy * ax[1] + dz * ax[2];
    const ly = dx * ay[0] + dy * ay[1] + dz * ay[2];
    const lz = dx * az[0] + dy * az[1] + dz * az[2];
    let ex = lx - clamp(lx, -h[0], h[0]), ey = ly - clamp(ly, -h[1], h[1]), ez = lz - clamp(lz, -h[2], h[2]);
    let d = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (d > 1e-9) { ex /= d; ey /= d; ez /= d; } else {
      const px = h[0] - Math.abs(lx), py = h[1] - Math.abs(ly), pz = h[2] - Math.abs(lz);
      ex = ey = ez = 0;
      if (py <= px && py <= pz) { ey = ly < 0 ? -1 : 1; d = -py; } else if (px <= pz) { ex = lx < 0 ? -1 : 1; d = -px; } else { ez = lz < 0 ? -1 : 1; d = -pz; }
    }
    o.nx = ex * ax[0] + ey * ay[0] + ez * az[0];
    o.ny = ex * ax[1] + ey * ay[1] + ez * az[1];
    o.nz = ex * ax[2] + ey * ay[2] + ez * az[2];
    o.px = x - o.nx * d; o.py = y - o.ny * d; o.pz = z - o.nz * d;
    return d;
  }
  if (c.type === T_DISC) {
    let cc = c.c, n = c.n;
    if (c.pend >= 0 && (a !== 0 || b !== 0)) { const P = pendulums[c.pend]; cc = pendMove(P, cc, a, b); n = pendRotate(P, n, a, b); }
    const dx = x - cc[0], dy = y - cc[1], dz = z - cc[2];
    const ha = dx * n[0] + dy * n[1] + dz * n[2];
    const qx = dx - ha * n[0], qy = dy - ha * n[1], qz = dz - ha * n[2];
    const rad = Math.sqrt(qx * qx + qy * qy + qz * qz);
    const dr = rad - c.R, dh = Math.abs(ha) - c.hh, sg = ha < 0 ? -1 : 1;
    const ir = rad > 1e-9 ? 1 / rad : 0;
    let d, wr, wh;
    if (dr > 0 || dh > 0) {
      const ox = dr > 0 ? dr : 0, oy = dh > 0 ? dh : 0;
      d = Math.sqrt(ox * ox + oy * oy);
      wr = ox / d; wh = (oy / d) * sg;
    } else if (dr > dh) { d = dr; wr = 1; wh = 0; } else { d = dh; wr = 0; wh = sg; }
    o.nx = wr * qx * ir + wh * n[0]; o.ny = wr * qy * ir + wh * n[1]; o.nz = wr * qz * ir + wh * n[2];
    o.px = x - o.nx * d; o.py = y - o.ny * d; o.pz = z - o.nz * d;
    return d;
  }
  if (c.type === T_CAP) {
    let A = c.a, B = c.b;
    if (c.pend >= 0 && (a !== 0 || b !== 0)) { const P = pendulums[c.pend]; A = pendMove(P, A, a, b); B = pendMove(P, B, a, b); }
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
    const t = clamp(((x - A[0]) * ux + (y - A[1]) * uy + (z - A[2]) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
    const cx = A[0] + ux * t, cy = A[1] + uy * t, cz = A[2] + uz * t;
    let ex = x - cx, ey = y - cy, ez = z - cz;
    const l = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-9;
    ex /= l; ey /= l; ez /= l;
    o.nx = ex; o.ny = ey; o.nz = ez;
    o.px = cx + ex * c.rr; o.py = cy + ey * c.rr; o.pz = cz + ez * c.rr;
    return l - c.rr;
  }
  // catch net: curved bowl in stage-polar coordinates
  const net = c.net;
  const rho = netRho(net, x, z);
  if (rho > 1.0) return 1e3;
  const e = 0.004;
  const D = net.yRim - net.yThroat;
  const hAt = (q) => net.yThroat + D * (0.38 * q + 0.62 * q * q);
  const h0 = hAt(rho);
  if (y - h0 < -0.07 || y - h0 > 0.2) return y - h0 > 0 ? y - h0 : 1e3;
  const gx = (hAt(netRho(net, x + e, z)) - hAt(netRho(net, x - e, z))) / (2 * e);
  const gz = (hAt(netRho(net, x, z + e)) - hAt(netRho(net, x, z - e))) / (2 * e);
  const il = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
  o.nx = -gx * il; o.ny = il; o.nz = -gz * il;
  const d = (y - h0) * il;
  o.px = x - o.nx * d; o.py = y - o.ny * d; o.pz = z - o.nz * d;
  return d;
}

// ---------------------------------------------------------------- broad phase
const CELL = 0.2, X0 = -4.8, Y0 = -0.2, Z0 = -4.8, NX = 48, NY = 22, NZ = 48;
function bounds(c) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const grow = (p, m) => { for (let i = 0; i < 3; i++) { if (p[i] - m < lo[i]) lo[i] = p[i] - m; if (p[i] + m > hi[i]) hi[i] = p[i] + m; } };
  const swing = c.pend >= 0 ? 0.42 : 0;
  if (c.type === T_BOX) {
    for (let s = 0; s < 8; s++) {
      const p = [0, 1, 2].map((i) => c.c[i] + c.ax[i] * c.h[0] * (s & 1 ? 1 : -1) + c.ay[i] * c.h[1] * (s & 2 ? 1 : -1) + c.az[i] * c.h[2] * (s & 4 ? 1 : -1));
      grow(p, 0);
    }
  } else if (c.type === T_DISC) {
    for (let i = 0; i < 3; i++) {
      const ext = c.R * Math.sqrt(Math.max(0, 1 - c.n[i] * c.n[i])) + c.hh * Math.abs(c.n[i]);
      lo[i] = c.c[i] - ext - swing; hi[i] = c.c[i] + ext + swing;
    }
  } else if (c.type === T_CAP) { grow(c.a, c.rr + swing); grow(c.b, c.rr + swing); } else {
    for (let u = -1; u <= 1.001; u += 0.25) for (let v = -1; v <= 1.001; v += 0.125) grow(netPoint(c.net, u, v), 0.03);
    lo[1] = c.net.yThroat - 0.05; hi[1] = c.net.yRim + 0.12;
  }
  return [lo, hi];
}
export class World {
  constructor() {
    this.cells = new Array(NX * NY * NZ);
    this.count = 0;
    this.sync();
  }
  sync() {
    for (; this.count < colliders.length; this.count++) this.insert(colliders[this.count]);
  }
  insert(c) {
    const [lo, hi] = bounds(c);
    const m = 0.075;
    c.lo = [lo[0] - m, lo[1] - m, lo[2] - m];
    c.hi = [hi[0] + m, hi[1] + m, hi[2] + m];
    const ix0 = Math.max(0, Math.floor((c.lo[0] - X0) / CELL)), ix1 = Math.min(NX - 1, Math.floor((c.hi[0] - X0) / CELL));
    const iy0 = Math.max(0, Math.floor((c.lo[1] - Y0) / CELL)), iy1 = Math.min(NY - 1, Math.floor((c.hi[1] - Y0) / CELL));
    const iz0 = Math.max(0, Math.floor((c.lo[2] - Z0) / CELL)), iz1 = Math.min(NZ - 1, Math.floor((c.hi[2] - Z0) / CELL));
    for (let i = ix0; i <= ix1; i++) for (let j = iy0; j <= iy1; j++) for (let k = iz0; k <= iz1; k++) {
      const id = (i * NY + j) * NZ + k;
      (this.cells[id] || (this.cells[id] = [])).push(c);
    }
  }
  near(x, y, z) {
    const i = Math.floor((x - X0) / CELL), j = Math.floor((y - Y0) / CELL), k = Math.floor((z - Z0) / CELL);
    if (i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ) return null;
    return this.cells[(i * NY + j) * NZ + k] || null;
  }
}

const floorCollider = { id: -1, name: 'floor', type: -1, mat: MAT.floor, pend: -1 };

export function makeBall(id, r) {
  const m = ballMass(r);
  return {
    id, r, m, I: 0.4 * m * r * r,
    kd: (0.5 * 1.2 * 0.47 * Math.PI * r * r) / m,
    km: (0.5 * 1.2 * Math.PI * r * r * r) / m,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0,
    touching: [], netId: -1, inNet: false,
  };
}
export function resetFree(b, p, v, w) {
  b.x = p[0]; b.y = p[1]; b.z = p[2]; b.vx = v[0]; b.vy = v[1]; b.vz = v[2];
  b.wx = w ? w[0] : 0; b.wy = w ? w[1] : 0; b.wz = w ? w[2] : 0;
  b.touching.length = 0; b.inNet = false; b.netId = -1;
}

function flightAccel(b, o) {
  const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  o[0] = -b.kd * sp * b.vx + b.km * (b.wy * b.vz - b.wz * b.vy);
  o[1] = -G - b.kd * sp * b.vy + b.km * (b.wz * b.vx - b.wx * b.vz);
  o[2] = -b.kd * sp * b.vz + b.km * (b.wx * b.vy - b.wy * b.vx);
}
const acc = [0, 0, 0];
function ballistic(b, h) {
  flightAccel(b, acc);
  b.x += b.vx * h + 0.5 * acc[0] * h * h; b.y += b.vy * h + 0.5 * acc[1] * h * h; b.z += b.vz * h + 0.5 * acc[2] * h * h;
  b.vx += acc[0] * h; b.vy += acc[1] * h; b.vz += acc[2] * h;
  const sd = 1 - 0.06 * h;
  b.wx *= sd; b.wy *= sd; b.wz *= sd;
}

// Contact-free flight from launch step k0 to time t. Used by the solver's aim correction.
export function freeFlight(b, p, v, k0, t) {
  resetFree(b, p, v);
  let k = k0;
  while ((k + 1) * DT <= t) { ballistic(b, DT); k++; }
  const rest = t - k * DT;
  if (rest > 0) ballistic(b, rest);
  return [b.x, b.y, b.z, b.vx, b.vy, b.vz];
}

export function elementAt(c, px, py, pz) {
  if (c.elements === undefined) return -1;
  if (c.elements.length === 1) return c.elements[0];
  const g = TONGUE.geo;
  const d = sub([px, py, pz], g.c);
  const lx = d[0] * g.e1[0] + d[1] * g.e1[1] + d[2] * g.e1[2], ly = d[0] * g.e2[0] + d[1] * g.e2[1] + d[2] * g.e2[2];
  let best = c.elements[0], bd = 1e9;
  for (const ei of c.elements) {
    const el = elements[ei];
    const q = (el.tx - lx) ** 2 + (el.ty - ly) ** 2;
    if (q < bd) { bd = q; best = ei; }
  }
  return best;
}
export function linkElements() {
  for (const c of colliders) c.elements = undefined;
  for (const el of elements) (colliders[el.coll].elements || (colliders[el.coll].elements = [])).push(el.index);
}

function springFor(mat, mred, vn) {
  const tau = mat.tau * Math.pow(2.5 / clamp(vn, 0.35, 9), 0.2);
  const L = Math.log(mat.e);
  const zeta = -L / Math.sqrt(Math.PI * Math.PI + L * L);
  const w0 = Math.PI / tau / Math.sqrt(1 - zeta * zeta);
  return { k: mred * w0 * w0, c: 2 * zeta * mred * w0, tau };
}

const pa = [0, 0, 0, 0];
const cand = [];
const info = { nx: 0, ny: 1, nz: 0, px: 0, py: 0, pz: 0 };

function newEvent(b, c, t, vn, o) {
  const ei = elementAt(c, o.px, o.py, o.pz);
  const ev = {
    t, ball: b.id, r: b.r, coll: c.id, obj: c.name, mat: c.mat.name, el: ei, tuned: !!c.tuned,
    p: [o.px, o.py, o.pz], n: [o.nx, o.ny, o.nz], vn, J: 0, dur: 0, depth: 0, u: 0, v: 0,
  };
  if (ei >= 0) { const l = elements[ei].local(ev.p); ev.u = l[0]; ev.v = l[1]; }
  return ev;
}

// Advance one free ball by exactly one grid step (k -> k+1).
export function stepBall(b, k, world, ps, sink) {
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  const list = world.near(b.x, b.y, b.z);
  cand.length = 0;
  let fine = false;
  const reach = b.r + speed * DT * 1.6 + 0.004;
  if (list !== null) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (b.x < c.lo[0] || b.x > c.hi[0] || b.y < c.lo[1] || b.y > c.hi[1] || b.z < c.lo[2] || b.z > c.hi[2]) continue;
      cand.push(c);
      if (!fine && c.mat.tau > 0) {
        let a = 0, bb = 0;
        if (c.pend >= 0) { ps.eval(c.pend, k * DT, pa); a = pa[0]; bb = pa[1]; }
        if (sdf(c, b.x, b.y, b.z, a, bb, info) < reach) fine = true;
      }
    }
  }
  if (b.y < b.r + speed * DT + 0.002) cand.push(floorCollider);
  for (let i = 0; i < b.touching.length; i++) if (b.touching[i].mat.tau > 0) fine = true;
  const n = fine ? SUBSTEPS : 1;
  const h = DT / n;
  for (let s = 0; s < n; s++) {
    const t = k * DT + s * h;
    for (let i = 0; i < cand.length; i++) {
      const c = cand[i];
      let a = 0, bb = 0, va = 0, vb = 0;
      if (c.pend >= 0) { ps.eval(c.pend, t, pa); a = pa[0]; bb = pa[1]; va = pa[2]; vb = pa[3]; }
      let d;
      if (c === floorCollider) { d = b.y; info.nx = 0; info.ny = 1; info.nz = 0; info.px = b.x; info.py = 0; info.pz = b.z; } else d = sdf(c, b.x, b.y, b.z, a, bb, info);
      const pen = b.r - d;
      let ti = -1;
      for (let q = 0; q < b.touching.length; q++) if (b.touching[q].c === c) { ti = q; break; }
      if (pen <= 0) {
        if (ti >= 0) {
          const T = b.touching[ti];
          if (c.mat.name !== 'string' || pen < -0.004) {
            if (T.ev && T.ev.dur === 0) T.ev.dur = t - T.t0;
            b.touching.splice(ti, 1);
          }
        }
        continue;
      }
      const nx = info.nx, ny = info.ny, nz = info.nz;
      // surface velocity of a moving (pendulum) target at the contact point
      let sx = 0, sy = 0, sz = 0, u1 = null, u2 = null, mred = b.m;
      if (c.pend >= 0) {
        const P = pendulums[c.pend];
        const rel = [info.px - P.pivot[0], info.py - P.pivot[1], info.pz - P.pivot[2]];
        u1 = cross(P.axes[0], rel); u2 = cross(P.axes[1], rel);
        sx = va * u1[0] + vb * u2[0]; sy = va * u1[1] + vb * u2[1]; sz = va * u1[2] + vb * u2[2];
        const q1 = u1[0] * nx + u1[1] * ny + u1[2] * nz, q2 = u2[0] * nx + u2[1] * ny + u2[2] * nz;
        const inv = q1 * q1 / P.I[0] + q2 * q2 / P.I[1];
        if (inv > 1e-9) mred = 1 / (1 / b.m + inv);
      }
      // velocity of the ball's contact point relative to the surface
      const rx = -b.r * nx, ry = -b.r * ny, rz = -b.r * nz;
      const cvx = b.vx + (b.wy * rz - b.wz * ry) - sx;
      const cvy = b.vy + (b.wz * rx - b.wx * rz) - sy;
      const cvz = b.vz + (b.wx * ry - b.wy * rx) - sz;
      const vn = (b.vx - sx) * nx + (b.vy - sy) * ny + (b.vz - sz) * nz;
      const tx = cvx - (cvx * nx + cvy * ny + cvz * nz) * nx;
      const ty = cvy - (cvx * nx + cvy * ny + cvz * nz) * ny;
      const tz = cvz - (cvx * nx + cvy * ny + cvz * nz) * nz;
      const vt = Math.sqrt(tx * tx + ty * ty + tz * tz);

      if (c.mat.name === 'string') {
        if (ti < 0) {
          const approach = Math.max(-vn, 0.02);
          const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
          const onset = t - Math.min(h, pen / approach);
          const ev = newEvent(b, c, onset, sp, info);
          const dv = Math.max(0, -vn) * 0.22;
          b.vx += nx * dv; b.vy += ny * dv; b.vz += nz * dv;
          ev.J = b.m * dv; ev.dur = 0.004; ev.depth = 0.007;
          sink(ev);
          b.touching.push({ c, mat: c.mat, t0: onset, ev: null });
        }
        continue;
      }
      if (c.mat.tau > 0) {
        let T;
        if (ti < 0) {
          const approach = Math.max(-vn, 0);
          const onset = t - Math.min(h, pen / Math.max(approach, 0.05));
          const ev = approach > 0.12 ? newEvent(b, c, onset, approach, info) : null;
          const sp = springFor(c.mat, mred, approach);
          if (ev) { ev.tau = sp.tau; sink(ev); }
          T = { c, mat: c.mat, t0: onset, ev, k: sp.k, cd: sp.c };
          b.touching.push(T);
        } else T = b.touching[ti];
        const Fn = Math.max(0, T.k * pen - T.cd * vn);
        let Ft = 0, ux = 0, uy = 0, uz = 0;
        if (vt > 1e-6) { Ft = Math.min(c.mat.mu * Fn, ((2 / 7) * b.m * vt) / h); ux = -tx / vt; uy = -ty / vt; uz = -tz / vt; }
        const Fx = nx * Fn + ux * Ft, Fy = ny * Fn + uy * Ft, Fz = nz * Fn + uz * Ft;
        b.vx += (Fx / b.m) * h; b.vy += (Fy / b.m) * h; b.vz += (Fz / b.m) * h;
        const ix = ux * Ft, iy = uy * Ft, iz = uz * Ft;
        b.wx += ((ry * iz - rz * iy) / b.I) * h; b.wy += ((rz * ix - rx * iz) / b.I) * h; b.wz += ((rx * iy - ry * ix) / b.I) * h;
        if (c.pend >= 0) {
          const P = pendulums[c.pend];
          const Q1 = -(u1[0] * Fx + u1[1] * Fy + u1[2] * Fz), Q2 = -(u2[0] * Fx + u2[1] * Fy + u2[2] * Fz);
          ps.set(c.pend, t, a, bb, va + (Q1 / P.I[0]) * h, vb + (Q2 / P.I[1]) * h);
          if (ps.onKick) ps.onKick(c.pend, t);
        }
        if (T.ev) { T.ev.J += Fn * h; if (pen > T.ev.depth) T.ev.depth = pen; }
        continue;
      }
      // hard impulse contact
      b.x += nx * pen; b.y += ny * pen; b.z += nz * pen;
      const isNet = c.type === T_NET;
      if (isNet) { b.inNet = true; b.netId = c.id; }
      if (vn < 0) {
        const approach = -vn;
        const e = approach < 0.25 ? 0 : c.mat.e * (1.04 - 0.02 * Math.min(approach, 6));
        const Jn = (1 + e) * approach * b.m;
        let Jt = 0, ux = 0, uy = 0, uz = 0;
        if (vt > 1e-6) { Jt = Math.min(c.mat.mu * Jn, (2 / 7) * b.m * vt); ux = -tx / vt; uy = -ty / vt; uz = -tz / vt; }
        b.vx += (nx * Jn + ux * Jt) / b.m; b.vy += (ny * Jn + uy * Jt) / b.m; b.vz += (nz * Jn + uz * Jt) / b.m;
        const ix = ux * Jt, iy = uy * Jt, iz = uz * Jt;
        b.wx += (ry * iz - rz * iy) / b.I; b.wy += (rz * ix - rx * iz) / b.I; b.wz += (rx * iy - ry * ix) / b.I;
        if (isNet && approach > 0.45) { const grab = 1 - Math.min(0.55, 0.16 * approach); b.vx *= grab; b.vz *= grab; b.wx *= grab; b.wz *= grab; }
        if (ti < 0 && approach > (isNet ? 0.45 : 0.2)) {
          const ev = newEvent(b, c, t, approach, info);
          ev.J = Jn; ev.dur = 0.002;
          sink(ev);
        }
      }
      if (ti < 0) b.touching.push({ c, mat: c.mat, t0: t, ev: null });
    }
    ballistic(b, h);
  }
  if (b.inNet) {
    // netting absorbs energy while the ball rolls to the throat
    const near = Math.abs(b.y - b.r - 0.5) < 0.4;
    if (near && b.touching.some((T) => T.mat === MAT.net)) {
      const f = 1 - 2.2 * DT;
      b.vx *= f; b.vz *= f; b.wx *= f; b.wy *= f; b.wz *= f;
    }
  }
}
