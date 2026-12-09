// ---------- object-chamber tumbling simulation (pure JS, deterministic; also runs in Node) ----------
// Units: millimetres, seconds. Tube frame: tube points to -z, apex (mirror junction) is x=y=0,
// wedge bisector points to -y at roll 0. The chamber is a liquid-filled short cylinder.
export const KAL = {
  L: 125,                    // mirror length, mm (eyepiece z=0 .. z=-L)
  Z0: 125.4, Z1: 134.4,      // chamber front and frosted back window (distance from eyepiece)
  RC: 15.0,                  // chamber inner radius
  D: 9.0,                    // chamber centre below the apex
  WEDGE: Math.PI / 6,        // 30 degrees -> 12-fold dihedral mandala
  RHO_AL: 0.9,               // reflectance per bounce, first-surface aluminium
};
export const SIM = {
  g: 9810,                                   // mm/s^2
  rhoF: 1.222, mu: 0.109,                    // 85 wt% glycerol in water, 20 C (g/cm^3, Pa.s)
  dt: 1 / 600, rec: 5,                       // substep, record every 5th -> 120 Hz
  s0: -12, s1: 33,                           // simulated span
  seed: 69,
};

// object cell spin relative to the tube, rad/s (many kaleidoscopes have a cell that turns on its own bearing)
export const CELL_KEYS = [
  [-12, 0.9], [-8, 0.7], [-4, 0.9], [-1.5, 0.8], [0, 0.9], [0.35, 1.2], [0.8, 3.1], [1.5, 2.8], [2.3, 1.3], [3.5, 1.1], [5.5, 1.25],
  [8.0, 0.75], [9.5, 0.55], [14, 0.4], [15, 0.15], [16.5, 0.2], [20, 1.2], [24, 0.8], [26, 0.6], [30, 0.5], [33, 0.5],
];

export const ROLL_KEYS = [
  [-12, 0.1], [-9.5, 0.55], [-8, 0.0, 'flat'], [-5.4, -0.75], [-3.0, 0.15], [-1.5, -0.55], [0, -0.30], [0.35, -0.22],
  [1.05, 0.42], [1.75, 0.62, 'flat'], [2.7, 0.40], [4.2, 0.80], [6.0, 0.30], [8.0, -0.22], [10.2, 0.28], [12.5, -0.18],
  [14.2, 0.05, 'flat'], [16.4, 0.05, 'flat'], [19, 0.6], [22, -0.5], [24.5, -0.15], [26.5, 0.35], [28.5, 0.1], [30, 0.0], [32, 0.0, 'flat'], [33, 0.0, 'flat'],
];

// minimal quaternion / vector helpers on plain arrays
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qnorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qrotv = (q, v) => {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
};
const qinvrot = (q, v) => qrotv([-q[0], -q[1], -q[2], q[3]], v);

function simRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// piece list: 8 places, 8 cut shards, 9 beads (25 pieces)
export function pieceDefs() {
  const out = [];
  for (let i = 0; i < 8; i++) out.push({ kind: 'place', idx: i, r: 3.7, h: 2.8, rho: 1.262, com: 0.6 });
  for (let i = 0; i < 8; i++) out.push({ kind: 'shard', idx: i, r: [3.3, 3.1, 3.5, 3.0, 3.4, 2.8, 3.2, 3.0][i], h: 2.2, rho: [1.214, 1.228, 1.25, 1.219, 1.226, 1.25, 1.215, 1.231][i], com: 0 });
  for (let i = 0; i < 9; i++) out.push({ kind: 'bead', idx: i, r: [2.1, 1.6, 1.9, 1.45, 1.95, 1.7, 1.4, 1.8, 1.55][i], rho: [1.19, 2.5, 1.222, 2.5, 1.225, 1.15, 2.5, 1.219, 1.226][i], com: 0 });
  return out;
}

function collisionSpheres(d) {
  if (d.kind === 'bead') return [[0, 0, 0, d.r]];
  if (d.kind === 'place') {
    const s = [[0, 0, 0, 1.45]], rr = d.r - 1.45;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; s.push([Math.cos(a) * rr, Math.sin(a) * rr, 0, 1.45]); }
    return s;
  }
  const a = d.r - 1.0;
  return [[-a, 0, 0, 1.0], [0, 0.2, 0, 1.2], [a, 0, 0, 1.0], [0, -d.r * 0.36, 0, 0.9]];
}

function bodyFrom(d, rnd) {
  const sph = collisionSpheres(d);
  let vol, I;
  if (d.kind === 'bead') { vol = (4 / 3) * Math.PI * d.r ** 3; const k = 0.4 * d.r * d.r; I = [k, k, k]; }
  else { const h = d.h || 2.4; vol = Math.PI * d.r * d.r * h * 0.8; I = [(3 * d.r * d.r + h * h) / 12, (3 * d.r * d.r + h * h) / 12, d.r * d.r / 2]; }
  const m = vol * d.rho * 0.001; // grams
  // Stokes terminal velocity with a finite-Reynolds correction (Schiller-Naumann), mm/s
  const req = Math.cbrt((3 * vol) / (4 * Math.PI)) * 1e-3;
  const drho = (d.rho - SIM.rhoF) * 1000;
  let vt = (2 * req * req * Math.abs(drho) * 9.81) / (9 * SIM.mu);
  for (let i = 0; i < 20; i++) { const Re = (SIM.rhoF * 1000 * vt * 2 * req) / SIM.mu; vt = 0.5 * vt + 0.5 * (2 * req * req * Math.abs(drho) * 9.81) / (9 * SIM.mu * (1 + 0.15 * Re ** 0.687)); }
  if (d.kind !== 'bead') vt /= 1.2;
  const buoyAcc = SIM.g * (1 - SIM.rhoF / d.rho); // + sinks
  const tau = Math.abs(buoyAcc) > 1 ? Math.min(0.06, (vt * 1000) / Math.abs(buoyAcc)) : 0.02;
  return {
    d, m, I: I.map((v) => v * m), sph, buoyAcc, tau, vt: vt * 1000 * Math.sign(drho),
    bound: Math.max(...sph.map((s) => Math.hypot(s[0], s[1] + (d.com || 0), s[2]) + s[3])),
    x: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], px: [0, 0, 0], pq: [0, 0, 0, 1],
  };
}

export function rollAt(track, s) { return track(s); }

// generalized inverse mass for a correction along n at world offset r
const wInv = (b, r, n) => {
  const rn = [r[1] * n[2] - r[2] * n[1], r[2] * n[0] - r[0] * n[2], r[0] * n[1] - r[1] * n[0]];
  const l = qinvrot(b.q, rn);
  return 1 / b.m + (l[0] * l[0]) / b.I[0] + (l[1] * l[1]) / b.I[1] + (l[2] * l[2]) / b.I[2];
};
const applyImpulse = (b, r, p) => {
  b.x[0] += p[0] / b.m; b.x[1] += p[1] / b.m; b.x[2] += p[2] / b.m;
  const rp = [r[1] * p[2] - r[2] * p[1], r[2] * p[0] - r[0] * p[2], r[0] * p[1] - r[1] * p[0]];
  const l = qinvrot(b.q, rp);
  const dth = qrotv(b.q, [l[0] / b.I[0], l[1] / b.I[1], l[2] / b.I[2]]);
  const dq = qmul([dth[0] * 0.5, dth[1] * 0.5, dth[2] * 0.5, 0], b.q);
  b.q = qnorm([b.q[0] + dq[0], b.q[1] + dq[1], b.q[2] + dq[2], b.q[3] + dq[3]]);
};
const worldSpheres = (b) => {
  const off = b.d.com || 0;
  return b.sph.map((s) => { const p = qrotv(b.q, [s[0], s[1] + off, s[2]]); return [b.x[0] + p[0], b.x[1] + p[1], b.x[2] + p[2], s[3]]; });
};
const prevPoint = (b, c) => { // where the material point now at c was at the start of the step
  const local = qinvrot(b.q, [c[0] - b.x[0], c[1] - b.x[1], c[2] - b.x[2]]);
  const p = qrotv(b.pq, local);
  return [b.px[0] + p[0], b.px[1] + p[1], b.px[2] + p[2]];
};

// one substep of the overdamped rigid bodies in the turning, liquid-filled cell
export function physicsStep(B, roll, wc, dt) {
  const N = B.length, cx = 0, cy = -KAL.D, zFront = -KAL.Z0, zBack = -KAL.Z1;
  // gravity (world -y) expressed in the rotating tube frame
  const gx = -SIM.g * Math.sin(roll), gy = -SIM.g * Math.cos(roll);
  const ux = -gx / SIM.g, uy = -gy / SIM.g;
  for (const b of B) {
    b.px = b.x.slice(); b.pq = b.q.slice();
    const k = b.buoyAcc / SIM.g;
    // the liquid turns with the cell: drag pulls each piece toward the local fluid velocity
    const fx = -wc * (b.x[1] - cy), fy = wc * (b.x[0] - cx);
    const damp = 1 / (1 + dt / b.tau);
    b.v[0] = (b.v[0] + gx * k * dt + (dt / b.tau) * fx) * damp;
    b.v[1] = (b.v[1] + gy * k * dt + (dt / b.tau) * fy) * damp;
    b.v[2] *= damp;
    // bottom-heavy pieces: buoyancy acts at the geometric centre, weight at the centre of mass
    if (b.d.com) {
      const r = qrotv(b.q, [0, b.d.com, 0]);
      const Fb = b.m * SIM.g * (SIM.rhoF / b.d.rho);
      const tz = r[0] * (uy * Fb) - r[1] * (ux * Fb);
      b.w[2] += (tz / b.I[2]) * dt;
      // keep the window facing the eye (weak righting couple from the moulded back)
      const nz = qrotv(b.q, [0, 0, 1]);
      b.w[0] += nz[1] * 18 * dt; b.w[1] += -nz[0] * 18 * dt;
    }
    const adamp = 1 / (1 + dt / 0.11);
    const wz = b.d.com ? 0 : wc;
    b.w[0] *= adamp; b.w[1] *= adamp; b.w[2] = (b.w[2] + (dt / 0.11) * wz) * adamp;
    b.x[0] += b.v[0] * dt; b.x[1] += b.v[1] * dt; b.x[2] += b.v[2] * dt;
    const dq = qmul([b.w[0], b.w[1], b.w[2], 0], b.q);
    b.q = qnorm([b.q[0] + 0.5 * dt * dq[0], b.q[1] + 0.5 * dt * dq[1], b.q[2] + 0.5 * dt * dq[2], b.q[3] + 0.5 * dt * dq[3]]);
  }
  const WS = B.map(worldSpheres);
  // piece - piece
  for (let i = 0; i < N; i++) {
    const A = B[i];
    for (let j = i + 1; j < N; j++) {
      const C = B[j];
      const dx = C.x[0] - A.x[0], dy = C.x[1] - A.x[1], dz = C.x[2] - A.x[2];
      const lim = A.bound + C.bound;
      if (dx * dx + dy * dy + dz * dz > lim * lim) continue;
      // deepest sphere pair only
      let best = 0, ba = null, bc = null;
      for (const a of WS[i]) for (const c of WS[j]) {
        const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2];
        const rr = a[3] + c[3], d2 = ex * ex + ey * ey + ez * ez;
        if (d2 < rr * rr) { const pen = rr - Math.sqrt(d2); if (pen > best) { best = pen; ba = a; bc = c; } }
      }
      if (!ba) continue;
      let n = [bc[0] - ba[0], bc[1] - ba[1], bc[2] - ba[2]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
      const cp = [ba[0] + n[0] * (ba[3] - best / 2), ba[1] + n[1] * (ba[3] - best / 2), ba[2] + n[2] * (ba[3] - best / 2)];
      const ra = [cp[0] - A.x[0], cp[1] - A.x[1], cp[2] - A.x[2]], rc = [cp[0] - C.x[0], cp[1] - C.x[1], cp[2] - C.x[2]];
      const pa = prevPoint(A, cp), pc = prevPoint(C, cp);
      const lam = (best * 0.85) / (wInv(A, ra, n) + wInv(C, rc, n));
      // friction: cancel part of the relative tangential slip of this step
      const rel = [(cp[0] - pc[0]) - (cp[0] - pa[0]), (cp[1] - pc[1]) - (cp[1] - pa[1]), (cp[2] - pc[2]) - (cp[2] - pa[2])];
      const rn = rel[0] * n[0] + rel[1] * n[1] + rel[2] * n[2];
      const tan = [rel[0] - rn * n[0], rel[1] - rn * n[1], rel[2] - rn * n[2]];
      const tl = Math.hypot(tan[0], tan[1], tan[2]);
      applyImpulse(A, ra, [-lam * n[0], -lam * n[1], -lam * n[2]]);
      applyImpulse(C, rc, [lam * n[0], lam * n[1], lam * n[2]]);
      if (tl > 1e-7) {
        const t = [tan[0] / tl, tan[1] / tl, tan[2] / tl];
        const lt = Math.min(tl / (wInv(A, ra, t) + wInv(C, rc, t)), 0.25 * lam);
        applyImpulse(A, ra, [lt * t[0], lt * t[1], lt * t[2]]);
        applyImpulse(C, rc, [-lt * t[0], -lt * t[1], -lt * t[2]]);
      }
    }
  }
  // walls: cylinder and the two windows
  for (let i = 0; i < N; i++) {
    const b = B[i];
    for (const sp of worldSpheres(b)) {
      const contacts = [];
      const ex = sp[0] - cx, ey = sp[1] - cy, dr = Math.hypot(ex, ey);
      if (dr + sp[3] > KAL.RC) contacts.push([[-ex / dr, -ey / dr, 0], dr + sp[3] - KAL.RC]);
      if (sp[2] + sp[3] > zFront) contacts.push([[0, 0, -1], sp[2] + sp[3] - zFront]);
      if (sp[2] - sp[3] < zBack) contacts.push([[0, 0, 1], zBack - (sp[2] - sp[3])]);
      for (const [n, pen] of contacts) {
        const cp = [sp[0] - n[0] * sp[3], sp[1] - n[1] * sp[3], sp[2] - n[2] * sp[3]];
        const r = [cp[0] - b.x[0], cp[1] - b.x[1], cp[2] - b.x[2]];
        const prev = prevPoint(b, cp);
        const lam = pen / wInv(b, r, n);
        const wallw = Math.abs(n[2]) > 0.5 ? 0 : wc;
        const rel = [cp[0] - prev[0] + wallw * (cp[1] - cy) * dt, cp[1] - prev[1] - wallw * (cp[0] - cx) * dt, cp[2] - prev[2]];
        const rn = rel[0] * n[0] + rel[1] * n[1] + rel[2] * n[2];
        const tan = [rel[0] - rn * n[0], rel[1] - rn * n[1], rel[2] - rn * n[2]];
        const tl = Math.hypot(tan[0], tan[1], tan[2]);
        applyImpulse(b, r, [lam * n[0], lam * n[1], lam * n[2]]);
        if (tl > 1e-7) {
          const t = [tan[0] / tl, tan[1] / tl, tan[2] / tl];
          const lt = Math.min(tl / wInv(b, r, t), (Math.abs(n[2]) > 0.5 ? 0.05 : 0.35) * lam);
          applyImpulse(b, r, [-lt * t[0], -lt * t[1], -lt * t[2]]);
        }
      }
    }
  }
  for (const b of B) {
    b.v = [(b.x[0] - b.px[0]) / dt, (b.x[1] - b.px[1]) / dt, (b.x[2] - b.px[2]) / dt];
    const dq = qmul(b.q, [-b.pq[0], -b.pq[1], -b.pq[2], b.pq[3]]);
    const sg = dq[3] < 0 ? -1 : 1;
    b.w = [(2 * dq[0] * sg) / dt, (2 * dq[1] * sg) / dt, (2 * dq[2] * sg) / dt];
    const sp = Math.hypot(b.v[0], b.v[1], b.v[2]);
    if (sp > 140) { b.v[0] *= 140 / sp; b.v[1] *= 140 / sp; b.v[2] *= 140 / sp; }
  }
}


export function simulate(seed, rollTrack, cellTrack, { s0 = SIM.s0, s1 = SIM.s1 } = {}) {
  const rnd = simRng(seed);
  const defs = pieceDefs();
  const B = defs.map((d) => bodyFrom(d, rnd));
  // initial placement: random non-overlapping in the chamber
  const cx = 0, cy = -KAL.D;
  const order = B.map((_, i) => i).sort((a, b) => B[b].bound - B[a].bound);
  const placed = [];
  // a few near-neutral jewels start close to the mirror junction (centre of the mandala)
  const roll0 = rollTrack(s0), centreSet = [[8, 2.6, -0.02], [18, 5.0, -0.2], [20, 6.2, 0.2], [10, 8.4, 0.06]];
  for (const [i, rr, off] of centreSet) {
    const a = -Math.PI / 2 + off;
    B[i].x = [Math.cos(a) * rr, Math.sin(a) * rr, -(KAL.Z0 + 2.5 + rnd() * 3)];
    placed.push([...B[i].x, B[i].bound]);
    order.splice(order.indexOf(i), 1);
  }
  for (const i of order) {
    const b = B[i];
    for (let tries = 0; tries < 400; tries++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (KAL.RC - b.bound * 0.8);
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      const z = -(b.d.kind === 'place' ? KAL.Z0 + 1.9 + rnd() * 5 : KAL.Z0 + b.bound * 0.6 + rnd() * (KAL.Z1 - KAL.Z0 - b.bound * 1.2));
      const need = tries > 300 ? 0.5 : tries > 150 ? 0.75 : 0.95;
      if (placed.every((p) => Math.hypot(p[0] - x, p[1] - y, (p[2] - z) * 1.5) > (p[3] + b.bound) * need)) {
        b.x = [x, y, z]; placed.push([x, y, z, b.bound]); break;
      }
      if (tries === 399) b.x = [x, y, z];
    }
    if (b.d.kind === 'place') { const a = (rnd() - 0.5) * 0.9; b.q = [0, 0, Math.sin(a / 2), Math.cos(a / 2)]; }
    else if (b.d.kind === 'shard') b.q = qnorm([(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5, rnd() - 0.5, rnd() + 0.2]);
    else b.q = qnorm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
  }
  for (const i of centreSet.map((c) => c[0])) {
    const b = B[i];
    b.q = b.d.kind === 'shard' ? qnorm([(rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.4, rnd() - 0.5, rnd() + 0.2]) : qnorm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
  }
  const dt = SIM.dt;
  const steps = Math.round((s1 - s0) / dt);
  const nrec = Math.floor(steps / SIM.rec) + 1;
  const N = B.length;
  const data = new Float32Array(nrec * N * 7);
  let rec = 0, beta = 0;
  const cell = new Float32Array(nrec);
  for (let step = 0; step <= steps; step++) {
    const s = s0 + step * dt;
    const wc = cellTrack(s);
    beta += wc * dt;
    if (step % SIM.rec === 0 && rec < nrec) {
      for (let i = 0; i < N; i++) {
        const b = B[i], o = (rec * N + i) * 7;
        // store the geometric centre (what the renderer draws)
        const g = qrotv(b.q, [0, b.d.com || 0, 0]);
        data[o] = b.x[0] + g[0]; data[o + 1] = b.x[1] + g[1]; data[o + 2] = b.x[2] + g[2];
        data[o + 3] = b.q[0]; data[o + 4] = b.q[1]; data[o + 5] = b.q[2]; data[o + 6] = b.q[3];
      }
      cell[rec] = beta;
      rec++;
    }
    physicsStep(B, rollTrack(s), wc, dt);
  }
  return { data, cell, N, nrec: rec, s0, rate: 1 / (dt * SIM.rec), defs, bodies: B };
}

export function simCell(sim, s) {
  const f = Math.min(sim.nrec - 1.001, Math.max(0, (s - sim.s0) * sim.rate));
  const k = Math.floor(f), u = f - k;
  return sim.cell[k] * (1 - u) + sim.cell[k + 1] * u;
}

// interpolated state of piece i at sim time s (tube frame)
export function simSample(sim, i, s, out = { p: [0, 0, 0], q: [0, 0, 0, 1] }) {
  const f = Math.min(sim.nrec - 1.001, Math.max(0, (s - sim.s0) * sim.rate));
  const k = Math.floor(f), u = f - k;
  const a = (k * sim.N + i) * 7, b = ((k + 1) * sim.N + i) * 7, d = sim.data;
  for (let c = 0; c < 3; c++) out.p[c] = d[a + c] * (1 - u) + d[b + c] * u;
  let dot = 0;
  for (let c = 0; c < 4; c++) dot += d[a + 3 + c] * d[b + 3 + c];
  const sg = dot < 0 ? -1 : 1;
  let l = 0;
  for (let c = 0; c < 4; c++) { out.q[c] = d[a + 3 + c] * (1 - u) + sg * d[b + 3 + c] * u; l += out.q[c] * out.q[c]; }
  l = Math.sqrt(l);
  for (let c = 0; c < 4; c++) out.q[c] /= l;
  return out;
}

// bodies for interactive play, starting from the recorded state at sim time s
export function liveBodies(sim, s) {
  const tmp = { p: [0, 0, 0], q: [0, 0, 0, 1] };
  return sim.defs.map((d, i) => {
    const b = bodyFrom(d, null);
    simSample(sim, i, s, tmp);
    b.q = tmp.q.slice();
    const g = qrotv(b.q, [0, d.com || 0, 0]);
    b.x = [tmp.p[0] - g[0], tmp.p[1] - g[1], tmp.p[2] - g[2]];
    return b;
  });
}
export function bodyCentre(b) { const g = qrotv(b.q, [0, b.d.com || 0, 0]); return [b.x[0] + g[0], b.x[1] + g[1], b.x[2] + g[2]]; }
