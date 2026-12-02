// ═══════════════════════════════════════════════════════════════════════════
//  Snow in liquid. Fixed 120 Hz steps, seeded, no wall clock.
//  Everything is integrated in the globe's own frame; the liquid carries:
//   • spin lag    : the water's angular velocity chases the globe's (viscous coupling)
//   • slosh       : a Hill spherical vortex (divergence-free, tangent at the glass)
//                   driven by a damped oscillator on the globe's acceleration
//   • turbulence  : three bands of divergence-free Fourier modes whose energy is pumped
//                   by shaking and dies off at different rates
//   • jolt vortices
//  Flakes relax toward (water velocity + settling along effective gravity + flutter),
//  collide with the glass and an SDF of the village, and stack in a deposit grid.
// ═══════════════════════════════════════════════════════════════════════════
const DT = 1 / 120;
const G_ACC = 160;                       // world gravity in globe radii / s²
const N_FLAKE = 30500, N_GLIT = 3000, NP = N_FLAKE + N_GLIT;
const TG = 22;                           // turbulence grid
const DEP_N = 58, DEP_CAP = 9;           // deposit grid (volumetric drifts)
const BUBBLE_R = 0.064;

class SnowSim {
  constructor() {
    const f = () => new Float32Array(NP), f3 = () => new Float32Array(NP * 3);
    this.pos = f3(); this.vel = f3(); this.restG = f3(); this.nrm = f3();
    this.state = new Uint8Array(NP); this.cell = new Int32Array(NP);
    this.ang = f(); this.timer = f(); this.grace = f(); this.shade = f(); this.shelter = f();
    this.since = f();                  // sim time of the last land / lift-off
    // per-flake constants
    this.size = f(); this.vt = f(); this.k = f(); this.fph = f(); this.ffq = f(); this.fam = f();
    this.spin = f(); this.holdCos = f(); this.delay = f(); this.liftThr = f(); this.shape = f(); this.rot = f();
    this.axis = f3(); this.n0 = f3(); this.n1 = f3();
    const R = mulberry32(90210);
    for (let i = 0; i < NP; i++) {
      const glit = i >= N_FLAKE;
      const u = R();
      const size = glit ? 0.0034 + R() * 0.0024 : 0.0037 + Math.pow(u, 2.1) * 0.0066;
      this.size[i] = size;
      const q = clamp((size - 0.0037) / 0.0066, 0, 1);
      this.vt[i] = glit ? 0.24 + R() * 0.14 : 0.128 + 0.155 * Math.sqrt(q) + (R() - 0.5) * 0.036;
      const tau = glit ? 0.05 + R() * 0.03 : 0.06 + 0.07 * q + R() * 0.02;
      this.k[i] = 1 - Math.exp(-DT / tau);
      this.fph[i] = R() * TAU; this.ffq[i] = 2.4 + R() * 4.6; this.fam[i] = glit ? 0.012 + R() * 0.02 : 0.028 + R() * 0.05;
      this.spin[i] = (R() < 0.5 ? -1 : 1) * (glit ? 3.2 + R() * 6 : 0.8 + R() * 3.2);
      this.holdCos[i] = Math.cos(0.42 + R() * 0.68);
      this.delay[i] = 0.015 + Math.pow(R(), 1.7) * 0.42;
      this.liftThr[i] = 0.115 + Math.pow(R(), 1.35) * 0.62;
      this.shape[i] = glit ? 16 + Math.floor(R() * 4) : Math.floor(R() * 16);
      this.rot[i] = R() * TAU;
      let ax, ay, az, l;
      do { ax = R() * 2 - 1; ay = R() * 2 - 1; az = R() * 2 - 1; l = ax * ax + ay * ay + az * az; } while (l > 1 || l < 0.05);
      l = Math.sqrt(l); ax /= l; ay /= l; az /= l;
      this.axis.set([ax, ay, az], i * 3);
      let px = Math.abs(ay) < 0.9 ? -az : 0, py = Math.abs(ay) < 0.9 ? 0 : az, pz = Math.abs(ay) < 0.9 ? ax : -ay;
      const pl = Math.hypot(px, py, pz); px /= pl; py /= pl; pz /= pl;
      this.n0.set([px, py, pz], i * 3);
      this.n1.set([ay * pz - az * py, az * px - ax * pz, ax * py - ay * px], i * 3);
    }
    // turbulence modes: u = Σ amp·(k̂×â)·cos(k·x + ωτ + φ)  →  divergence-free by construction
    this.modes = [];
    const bands = [[6, 2.6, 4.2, 0.37], [7, 5.2, 7.4, 0.25], [6, 8.4, 10.6, 0.155]];
    bands.forEach(([n, k0, k1, amp], band) => {
      for (let m = 0; m < n; m++) {
        const dir = () => { let x, y, z, l; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.05); l = Math.sqrt(l); return V3(x / l, y / l, z / l); };
        const kd = dir(), a = V3().crossVectors(kd, dir()).normalize();
        const km = k0 + R() * (k1 - k0);
        this.modes.push({ band, kx: kd.x * km, ky: kd.y * km, kz: kd.z * km, px: a.x * amp / km, py: a.y * amp / km, pz: a.z * amp / km, w: (R() * 2 - 1) * (1.2 + band * 1.4), ph: R() * TAU });
      }
    });
    this.tu = new Float32Array(TG * TG * TG * 3);
    this.pot = new Float32Array(TG * TG * TG * 3);
    this.tm = new Float32Array(TG * TG * TG);
    this.dep = new Uint8Array(DEP_N * DEP_N * DEP_N);
    // scratch
    this._q = new THREE.Quaternion(); this._v = V3(); this._m = new THREE.Matrix3(); this._m4 = new THREE.Matrix4();
    this.keyDir = V3(-0.74, 0.6, 0.42).normalize();
  }

  depIndex(x, y, z) {
    const s = DEP_N / 2;
    let i = ((x + 1) * s) | 0, j = ((y + 1) * s) | 0, k = ((z + 1) * s) | 0;
    i = i < 0 ? 0 : i >= DEP_N ? DEP_N - 1 : i; j = j < 0 ? 0 : j >= DEP_N ? DEP_N - 1 : j; k = k < 0 ? 0 : k >= DEP_N ? DEP_N - 1 : k;
    return i + DEP_N * (j + DEP_N * k);
  }

  settleAt(i, x, y, z, nx, ny, nz, gx, gy_, gz) {
    const o = i * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.vel[o] = this.vel[o + 1] = this.vel[o + 2] = 0;
    this.state[i] = 1; this.timer[i] = 0; this.since[i] = this.time || 0;
    this.restG[o] = gx; this.restG[o + 1] = gy_; this.restG[o + 2] = gz;
    const c = this.depIndex(x, y, z);
    this.cell[i] = c; if (this.dep[c] < 250) this.dep[c]++;
    // lie roughly flat on the support, with a little disorder
    const jx = hash3(i, 3, 1) - 0.5, jy = hash3(i, 5, 2) - 0.5, jz = hash3(i, 7, 3) - 0.5;
    let ax = nx + jx * 0.42, ay = ny + jy * 0.42, az = nz + jz * 0.42;
    const l = Math.hypot(ax, ay, az) || 1;
    this.nrm[o] = ax / l; this.nrm[o + 1] = ay / l; this.nrm[o + 2] = az / l;
    // sheltered flakes are harder to lift; shaded ones render darker
    const above = sdfAt(x - gx * 0.07, y - gy_ * 0.07, z - gz * 0.07);
    this.shelter[i] = clamp(above / 0.05, 0.4, 1);
    let vis = 1;
    const kd = this.keyDir;
    for (let s = 1; s <= 6; s++) {
      const t = s * s * 0.011 + 0.008;
      const d = sdfAt(x + kd.x * t, y + kd.y * t, z + kd.z * t);
      if (d < 0.004) { vis = 0.45 + s * 0.05; break; }
    }
    this.shade[i] = vis * (0.55 + 0.45 * clamp(sdfAt(x + nx * 0.045, y + ny * 0.045, z + nz * 0.045) / 0.035, 0, 1));
  }

  release(i, ux, uy, uz, kick) {
    const o = i * 3, c = this.cell[i];
    if (this.dep[c] > 0) this.dep[c]--;
    this.state[i] = 0; this.grace[i] = 0.55 + hash3(i, this.stepN, 9) * 0.35; this.timer[i] = 0; this.shade[i] = 1; this.since[i] = this.time;
    this.vel[o] = ux * 0.3 + this.nrm[o] * kick + (hash3(i, this.stepN, 1) - 0.5) * kick;
    this.vel[o + 1] = uy * 0.3 + this.nrm[o + 1] * kick + (hash3(i, this.stepN, 2) - 0.5) * kick;
    this.vel[o + 2] = uz * 0.3 + this.nrm[o + 2] * kick + (hash3(i, this.stepN, 3) - 0.5) * kick;
    this.pos[o] += this.nrm[o] * 0.004; this.pos[o + 1] += this.nrm[o + 1] * 0.004; this.pos[o + 2] += this.nrm[o + 2] * 0.004;
  }

  reset() {
    const R = mulberry32(777);
    this.dep.fill(0); this.state.fill(0); this.timer.fill(0); this.grace.fill(0);
    this.stepN = 0; this.time = 0; this.turbTime = 11.3;
    this.wFluid = V3(0, 0, 0); this.wPrev = V3(0, 0, 0);
    this.sloshX = V3(); this.sloshU = V3();
    this.E = [0.0, 0.0, 0.0];
    this.vortices = []; this.lastVortex = -9; this.vortexCount = 0;
    this.gLocal = V3(0, -1, 0); this.gMag = 1;
    this.pend = V3(0, -1, 0); this.pendV = V3();
    this.bub = V3(0.12, 1, 0.22).normalize(); this.bubV = V3();
    this.micro = [0, 1, 2, 3].map((i) => ({ p: this.bub.clone().multiplyScalar(R_IN - 0.02).add(V3((i - 1.5) * 0.03, -0.004, (i % 2) * 0.03)), v: V3(), r: [0.016, 0.012, 0.0095, 0.008][i] }));
    this.swayX = 0; this.swayZ = 0;
    // most of the snow has already settled into drifts…
    const nSettled = Math.floor(NP * 0.70);
    for (let i = 0; i < NP; i++) {
      const o = i * 3;
      // spread settled / airborne evenly through the size classes
      const settled = hash3(i, 17, 23) < 0.842;
      let placed = false;
      if (settled) {
        for (let tries = 0; tries < 14 && !placed; tries++) {
          const a = R() * TAU;
          // some of it banks into a drift around the rim of the village
          const rim = R() < 0.36;
          const r = rim ? 0.725 + R() * 0.15 : Math.sqrt(R()) * 0.86;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (rim && z > 0.30) continue;      // keep the front rim low so the village stays in view
          let y = Math.sqrt(Math.max(0, R_IN * R_IN - r * r)) - 0.02;
          let hit = false;
          for (let s = 0; s < 260 && y > -0.72; s++) {
            const d = sdfAt(x, y, z) - this.size[i] * 0.35;
            if (d < 0.0012) { hit = true; break; }
            y -= Math.max(d * 0.7, 0.0025);
          }
          if (!hit) continue;
          if (x * x + y * y + z * z > (R_IN - 0.012) ** 2) continue;
          if (pondDist(x, z) < 1.0 && y < POND.y + 0.02 && R() < 0.93) continue;
          if (Math.abs(r - TRACK_R) < 0.034 && y < -0.27 && R() < 0.9) continue;
          if (z > 0.16 && y < groundH(x, z) + 0.02 && R() < 0.5) continue;
          if (distPoly(STREAM, x, z) < 0.036 && R() < 0.8) continue;
          if (Math.hypot(x - PLACE.fox.x, z - PLACE.fox.z) < 0.078 && y < -0.33 && R() < 0.9) continue;
          if (y < groundH(x, z) + 0.014 && FOOTPRINTS(x, z) > 0.12 && R() < 0.9) continue;
          const e = 0.012;
          let nx = sdfAt(x + e, y, z) - sdfAt(x - e, y, z), ny = sdfAt(x, y + e, z) - sdfAt(x, y - e, z), nz = sdfAt(x, y, z + e) - sdfAt(x, y, z - e);
          const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
          if (ny < 0.5) continue;
          if (y > groundH(x, z) + 0.045 && R() < 0.58) continue;
          let yy = y + 0.0004 + R() * 0.0016;
          let guard = 0;
          while (this.dep[this.depIndex(x, yy, z)] >= DEP_CAP && guard++ < 4) yy += 2 / DEP_N * 0.55;
          this.settleAt(i, x, yy, z, nx, ny, nz, 0, -1, 0);
          placed = true;
        }
      }
      if (!placed) {
        // …the rest is still drifting lazily
        for (let tries = 0; tries < 40; tries++) {
          const x = R() * 1.8 - 0.9, z = R() * 1.8 - 0.9, y = -0.3 + Math.pow(R(), 0.72) * 1.21;
          if (x * x + y * y + z * z > 0.9 * 0.9 || sdfAt(x, y, z) < 0.025) continue;
          this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
          break;
        }
        this.vel[o] = 0; this.vel[o + 1] = -this.vt[i]; this.vel[o + 2] = 0;
        this.shade[i] = 1;
        const nx = R() - 0.5, ny = R() - 0.5, nz = R() - 0.5, l = Math.hypot(nx, ny, nz) || 1;
        this.nrm.set([nx / l, ny / l, nz / l], o);
      }
      this.ang[i] = R() * TAU;
    }
    this.updateTurbulence();
    const rest = { q: new THREE.Quaternion(), a: V3(), w: V3() };
    for (let s = 0; s < 40; s++) this.step(rest);
    this.stepN = 0; this.time = 0; this.since.fill(-10);
  }

  // The velocity is the curl of a vector potential that is faded to zero at the glass:
  // u = ∇×(ψA). That is divergence-free by construction (flakes can't pile up inside the
  // water) and has no component through the wall.
  updateTurbulence() {
    const tu = this.tu, tm = this.tm, A = this.pot;
    const tt = this.turbTime;
    // calm floor keeps a faint convection so airborne flakes meander
    const amp = [0.078 + Math.sqrt(this.E[0]) * 1.1, 0.052 + Math.sqrt(this.E[1]) * 1.06, 0.016 + Math.sqrt(this.E[2]) * 1.0];
    const nm = this.modes.length;
    const phase = new Float64Array(nm), am = new Float64Array(nm);
    for (let m = 0; m < nm; m++) { phase[m] = this.modes[m].ph + this.modes[m].w * tt; am[m] = amp[this.modes[m].band]; }
    const vs = this.vortices;
    const h = 2 / (TG - 1);
    let o = 0;
    for (let k = 0; k < TG; k++) for (let j = 0; j < TG; j++) for (let i = 0; i < TG; i++, o += 3) {
      const x = -1 + i * h, y = -1 + j * h, z = -1 + k * h;
      const r = Math.sqrt(x * x + y * y + z * z);
      let psi = 1;
      if (r > 0.52) { const q = (r - 0.52) / (R_IN - 0.52); psi = Math.max(-0.45, 1 - q * q); }
      if (r > 1.28) { A[o] = A[o + 1] = A[o + 2] = 0; continue; }
      let ax = 0, ay = 0, az = 0;
      for (let m = 0; m < nm; m++) {
        const M = this.modes[m];
        const c = Math.sin(M.kx * x + M.ky * y + M.kz * z + phase[m]) * am[m];
        ax += M.px * c; ay += M.py * c; az += M.pz * c;
      }
      for (let q = 0; q < vs.length; q++) {
        const v = vs[q];
        const dx = x - v.cx, dy = y - v.cy, dz = z - v.cz;
        const along = dx * v.ax + dy * v.ay + dz * v.az;
        const p2 = dx * dx + dy * dy + dz * dz - along * along;
        const f = v.s * 0.42 * Math.exp(-p2 / 0.13 - (along * along) / 0.32);
        ax += v.ax * f; ay += v.ay * f; az += v.az * f;
      }
      A[o] = ax * psi; A[o + 1] = ay * psi; A[o + 2] = az * psi;
    }
    const sx = 3, sy = TG * 3, sz = TG * TG * 3, inv = 1 / (2 * h);
    o = 0;
    let n = 0;
    for (let k = 0; k < TG; k++) for (let j = 0; j < TG; j++) for (let i = 0; i < TG; i++, o += 3, n++) {
      if (i === 0 || j === 0 || k === 0 || i === TG - 1 || j === TG - 1 || k === TG - 1) { tu[o] = tu[o + 1] = tu[o + 2] = 0; tm[n] = 0; continue; }
      const ux = ((A[o + sy + 2] - A[o - sy + 2]) - (A[o + sz + 1] - A[o - sz + 1])) * inv;
      const uy = ((A[o + sz] - A[o - sz]) - (A[o + sx + 2] - A[o - sx + 2])) * inv;
      const uz = ((A[o + sx + 1] - A[o - sx + 1]) - (A[o + sy] - A[o - sy])) * inv;
      tu[o] = ux; tu[o + 1] = uy; tu[o + 2] = uz;
      tm[n] = Math.sqrt(ux * ux + uy * uy + uz * uz);
    }
  }

  // kin = { q: globe orientation, a: world acceleration of its centre, w: world angular velocity }
  step(kin) {
    const dt = DT;
    this.stepN++; this.time += dt;
    const qi = this._q.copy(kin.q).invert();
    const A = kin.a;
    // effective gravity in the accelerating frame, expressed in globe coordinates
    const ge = V3(-A.x, -G_ACC - A.y, -A.z);
    let gm = ge.length() / G_ACC;
    ge.normalize().applyQuaternion(qi);
    this.gLocal.copy(ge); this.gMag = gm;
    const gx = ge.x, gyl = ge.y, gz = ge.z;

    const alpha = V3().subVectors(kin.w, this.wPrev).divideScalar(dt);
    this.wPrev.copy(kin.w);
    // viscous spin-up: the water chases the glass
    const wRelW = V3().subVectors(this.wFluid, kin.w);
    this.wFluid.addScaledVector(wRelW, -(1 - Math.exp(-dt / 1.8)));
    // a barely-there ambient swirl keeps the calm snow wandering
    this.wFluid.y += (0.11 - this.wFluid.y) * dt * 0.08;
    const Wr = V3().subVectors(this.wFluid, kin.w).applyQuaternion(qi);
    // slosh: damped oscillator pushed by the globe's acceleration
    const w0 = TAU * 1.55, zeta = 0.2;
    const ax = clamp(A.x, -90, 90), ay = clamp(A.y, -90, 90), az = clamp(A.z, -90, 90);
    this.sloshU.x += (-ax * 0.2 - this.sloshX.x * w0 * w0 - this.sloshU.x * 2 * zeta * w0) * dt;
    this.sloshU.y += (-ay * 0.2 - this.sloshX.y * w0 * w0 - this.sloshU.y * 2 * zeta * w0) * dt;
    this.sloshU.z += (-az * 0.2 - this.sloshX.z * w0 * w0 - this.sloshU.z * 2 * zeta * w0) * dt;
    this.sloshX.addScaledVector(this.sloshU, dt);
    const SU = V3().copy(this.sloshU).clampLength(0, 1.7).applyQuaternion(qi);
    // turbulent energy: pumped by agitation, each band decays at its own rate
    const amag = A.length(), wr = Wr.length(), al = Math.min(alpha.length(), 60);
    const drive = Math.max(0, amag - 7) * 0.0135 + Math.max(0, wr - 0.45) * 0.07 + Math.max(0, al - 2) * 0.0035;
    const taus = [3.35, 2.4, 1.6], gains = [0.5, 0.44, 0.34], caps = [0.72, 0.56, 0.4];
    for (let b = 0; b < 3; b++) this.E[b] = Math.max(0, Math.min(caps[b], this.E[b] * Math.exp(-dt / taus[b]) + drive * gains[b] * dt - (drive < 0.05 ? 0.0065 * dt : 0)));
    const Etot = this.E[0] + this.E[1] + this.E[2];
    this.turbTime += dt * (0.55 + 2.1 * Math.sqrt(Etot));
    // sharp jolts shed a vortex
    if (amag > 38 && this.time - this.lastVortex > 0.2) {
      this.lastVortex = this.time;
      const n = this.vortexCount++;
      const al_ = V3().copy(A).applyQuaternion(qi).normalize();
      const rnd = V3(hash3(n, 1, 5) - 0.5, hash3(n, 2, 5) - 0.5, hash3(n, 3, 5) - 0.5).normalize();
      const axis = V3().crossVectors(al_, rnd).normalize();
      this.vortices.push({ ax: axis.x, ay: axis.y, az: axis.z, cx: (hash3(n, 4, 5) - 0.5) * 0.85, cy: (hash3(n, 5, 5) - 0.4) * 0.8, cz: (hash3(n, 6, 5) - 0.5) * 0.85, s: (n % 2 ? -1 : 1) * Math.min(1.4, amag / 62) });
      if (this.vortices.length > 7) this.vortices.shift();
    }
    for (const v of this.vortices) v.s *= Math.exp(-dt / 2.3);
    while (this.vortices.length && Math.abs(this.vortices[0].s) < 0.03) this.vortices.shift();
    if (this.stepN % 3 === 0) this.updateTurbulence();

    this.stepHanging(kin, qi, ge, gm);

    // basis perpendicular to gravity for the flutter
    let e1x = -gz, e1y = 0, e1z = gx;
    let el = Math.hypot(e1x, e1y, e1z);
    if (el < 0.2) { e1x = 0; e1y = gz; e1z = -gyl; el = Math.hypot(e1x, e1y, e1z); }
    e1x /= el; e1y /= el; e1z /= el;
    const e2x = gyl * e1z - gz * e1y, e2y = gz * e1x - gx * e1z, e2z = gx * e1y - gyl * e1x;

    const pos = this.pos, vel = this.vel, state = this.state, tu = this.tu, tm = this.tm, dep = this.dep;
    const ts = (TG - 1) * 0.5, TG2 = TG * TG;
    const gset = Math.min(gm, 1.7) / (1 + 0.55 * (this.E[0] + this.E[1]));
    const invA2 = 1 / (R_IN * R_IN);
    const SUx = SU.x, SUy = SU.y, SUz = SU.z, Wx = Wr.x, Wy = Wr.y, Wz = Wr.z;
    const suMag = SU.length();
    const calm = gm > 0.72 && gm < 1.34 && amag < 20;
    const t = this.time;
    const jolt = amag > 42;
    const agitated = this.E[0] + this.E[1] + this.E[2] > 0.05;
    // exact rotation for the water's rigid spin over one step (forward Euler would spiral outward)
    const spinQ = new THREE.Quaternion();
    const wl = Math.hypot(Wx, Wy, Wz);
    if (wl > 1e-6) spinQ.setFromAxisAngle(V3(Wx / wl, Wy / wl, Wz / wl), wl * dt);
    const SM = new THREE.Matrix4().makeRotationFromQuaternion(spinQ).elements;

    for (let i = 0; i < NP; i++) {
      const o = i * 3;
      let x = pos[o], y = pos[o + 1], z = pos[o + 2];
      // turbulence lookup indices
      let fx = (x + 1) * ts, fy = (y + 1) * ts, fz = (z + 1) * ts;
      fx = fx < 0 ? 0 : fx > TG - 1.001 ? TG - 1.001 : fx;
      fy = fy < 0 ? 0 : fy > TG - 1.001 ? TG - 1.001 : fy;
      fz = fz < 0 ? 0 : fz > TG - 1.001 ? TG - 1.001 : fz;
      const ix = fx | 0, iy = fy | 0, iz = fz | 0;
      const tx = fx - ix, ty = fy - iy, tz = fz - iz;
      const n000 = ix + TG * (iy + TG * iz);

      if (state[i] === 1) {
        const rg = gx * this.restG[o] + gyl * this.restG[o + 1] + gz * this.restG[o + 2];
        if (rg < this.holdCos[i]) {
          this.timer[i] += dt * (1 + (this.holdCos[i] - rg) * 2.6);
          if (this.timer[i] > this.delay[i]) { this.release(i, 0, 0, 0, 0.05); continue; }
        } else if (this.timer[i] > 0) this.timer[i] = Math.max(0, this.timer[i] - dt);
        // can the water scour this flake off?
        if (((i + this.stepN) & 3) === 0) {
          const sw = tm[n000] * (1 - tx) + tm[n000 + 1] * tx;
          const cx = Wy * z - Wz * y, cy = Wz * x - Wx * z, cz = Wx * y - Wy * x;
          const stir = (sw + suMag * 0.34 + Math.sqrt(cx * cx + cy * cy + cz * cz) * 0.2) * this.shelter[i];
          if (stir > this.liftThr[i] + 0.045 && hash3(i, this.stepN, 4) < (stir - this.liftThr[i]) * 0.42) {
            this.release(i, tu[n000 * 3] + cx * 0.2 + SUx * 0.4, tu[n000 * 3 + 1] + cy * 0.2 + SUy * 0.4, tu[n000 * 3 + 2] + cz * 0.2 + SUz * 0.4, 0.09 + stir * 0.12);
          } else if (jolt && hash3(i, this.stepN, 5) < (amag - 42) * 0.0011) this.release(i, SUx * 0.5, SUy * 0.5, SUz * 0.5, 0.22);
        }
        continue;
      }

      // ── water velocity at the flake (sampled at the mid-step point when stirred) ──
      let ux, uy, uz;
      let mx = 0, my = 0, mz = 0;
      if (agitated) {
        const a = n000 * 3;
        mx = x + tu[a] * dt * 0.5; my = y + tu[a + 1] * dt * 0.5; mz = z + tu[a + 2] * dt * 0.5;
        let gx_ = (mx + 1) * ts, gy2 = (my + 1) * ts, gz_ = (mz + 1) * ts;
        gx_ = gx_ < 0 ? 0 : gx_ > TG - 1.001 ? TG - 1.001 : gx_;
        gy2 = gy2 < 0 ? 0 : gy2 > TG - 1.001 ? TG - 1.001 : gy2;
        gz_ = gz_ < 0 ? 0 : gz_ > TG - 1.001 ? TG - 1.001 : gz_;
        const jx = gx_ | 0, jy = gy2 | 0, jz = gz_ | 0;
        mx = gx_ - jx; my = gy2 - jy; mz = gz_ - jz;
        const base = jx + TG * (jy + TG * jz);
        const A0 = base * 3, A1 = A0 + 3, A2 = A0 + TG * 3, A3 = A2 + 3, A4 = A0 + TG2 * 3, A5 = A4 + 3, A6 = A4 + TG * 3, A7 = A6 + 3;
        const q000 = (1 - mx) * (1 - my) * (1 - mz), q100 = mx * (1 - my) * (1 - mz), q010 = (1 - mx) * my * (1 - mz), q110 = mx * my * (1 - mz);
        const q001 = (1 - mx) * (1 - my) * mz, q101 = mx * (1 - my) * mz, q011 = (1 - mx) * my * mz, q111 = mx * my * mz;
        ux = tu[A0] * q000 + tu[A1] * q100 + tu[A2] * q010 + tu[A3] * q110 + tu[A4] * q001 + tu[A5] * q101 + tu[A6] * q011 + tu[A7] * q111;
        uy = tu[A0 + 1] * q000 + tu[A1 + 1] * q100 + tu[A2 + 1] * q010 + tu[A3 + 1] * q110 + tu[A4 + 1] * q001 + tu[A5 + 1] * q101 + tu[A6 + 1] * q011 + tu[A7 + 1] * q111;
        uz = tu[A0 + 2] * q000 + tu[A1 + 2] * q100 + tu[A2 + 2] * q010 + tu[A3 + 2] * q110 + tu[A4 + 2] * q001 + tu[A5 + 2] * q101 + tu[A6 + 2] * q011 + tu[A7 + 2] * q111;
      } else {
        const a = n000 * 3, b = a + 3, c = a + TG * 3, d = c + 3, e = a + TG2 * 3, f = e + 3, g = e + TG * 3, h = g + 3;
        const w000 = (1 - tx) * (1 - ty) * (1 - tz), w100 = tx * (1 - ty) * (1 - tz), w010 = (1 - tx) * ty * (1 - tz), w110 = tx * ty * (1 - tz);
        const w001 = (1 - tx) * (1 - ty) * tz, w101 = tx * (1 - ty) * tz, w011 = (1 - tx) * ty * tz, w111 = tx * ty * tz;
        ux = tu[a] * w000 + tu[b] * w100 + tu[c] * w010 + tu[d] * w110 + tu[e] * w001 + tu[f] * w101 + tu[g] * w011 + tu[h] * w111;
        uy = tu[a + 1] * w000 + tu[b + 1] * w100 + tu[c + 1] * w010 + tu[d + 1] * w110 + tu[e + 1] * w001 + tu[f + 1] * w101 + tu[g + 1] * w011 + tu[h + 1] * w111;
        uz = tu[a + 2] * w000 + tu[b + 2] * w100 + tu[c + 2] * w010 + tu[d + 2] * w110 + tu[e + 2] * w001 + tu[f + 2] * w101 + tu[g + 2] * w011 + tu[h + 2] * w111;
      }
      const r2n = (x * x + y * y + z * z) * invA2;
      const pU = (x * SUx + y * SUy + z * SUz) * invA2;
      ux += SUx * (1 - 2 * r2n) + x * pU;
      uy += SUy * (1 - 2 * r2n) + y * pU;
      uz += SUz * (1 - 2 * r2n) + z * pU;
      const d0 = sdfAt(x, y, z);
      const nb = d0 < 0.09 ? 0.36 + 0.64 * (d0 <= 0 ? 0 : d0 / 0.09) : 1;
      ux *= nb; uy *= nb; uz *= nb;

      // ── settling, side-slip, drag ──
      const ph = this.fph[i] + t * this.ffq[i];
      const c1 = Math.cos(ph) * this.fam[i], c2 = Math.sin(ph * 0.73 + i) * this.fam[i];
      const sv = this.vt[i] * gset;
      const bob = 1 + 0.22 * Math.sin(ph * 2.0);
      const k = this.k[i];
      let vx = vel[o], vy = vel[o + 1], vz = vel[o + 2];
      vx += (gx * sv * bob + e1x * c1 + e2x * c2 - vx) * k;
      vy += (gyl * sv * bob + e1y * c1 + e2y * c2 - vy) * k;
      vz += (gz * sv * bob + e1z * c1 + e2z * c2 - vz) * k;
      const px = x, py = y, pz = z;
      {
        const rx = SM[0] * x + SM[4] * y + SM[8] * z, ry = SM[1] * x + SM[5] * y + SM[9] * z, rz = SM[2] * x + SM[6] * y + SM[10] * z;
        // near the village the spin is dragged along with the geometry
        x += (rx - x) * nb + (ux + vx) * dt; y += (ry - y) * nb + (uy + vy) * dt; z += (rz - z) * nb + (uz + vz) * dt;
      }
      // tumble faster when the water around it is shearing
      const um = Math.abs(ux) + Math.abs(uy) + Math.abs(uz) + wl * 0.5;
      this.ang[i] += this.spin[i] * (1 + um * 2.4) * (1 + 0.45 * Math.cos(ph)) * dt;
      if (this.grace[i] > 0) this.grace[i] -= dt;

      const sz = this.size[i] * 0.45;
      let contact = false, nx = 0, ny = 0, nz = 0;
      // the village
      if (d0 < 0.04) {
        const d = sdfAt(x, y, z) - sz;
        if (d < 0) {
          const e = 0.011;
          let gxn = sdfAt(x + e, y, z) - sdfAt(x - e, y, z), gyn = sdfAt(x, y + e, z) - sdfAt(x, y - e, z), gzn = sdfAt(x, y, z + e) - sdfAt(x, y, z - e);
          const gl = Math.sqrt(gxn * gxn + gyn * gyn + gzn * gzn) || 1;
          gxn /= gl; gyn /= gl; gzn /= gl;
          const push = Math.min(-d, 0.018);
          x += gxn * push; y += gyn * push; z += gzn * push;
          const vn = vx * gxn + vy * gyn + vz * gzn;
          if (vn < 0) { vx -= gxn * vn; vy -= gyn * vn; vz -= gzn * vn; }
          vx *= 0.9; vy *= 0.9; vz *= 0.9;
          nx = gxn; ny = gyn; nz = gzn;
          contact = true;
        }
      }
      // the glass
      const lim = R_IN - this.size[i] * 0.9 - hash3(i, 31, 7) * (state[i] === 1 ? 0.006 : 0.006 + Math.min(0.04, tm[n000] * 0.075));
      const rr2 = x * x + y * y + z * z;
      if (rr2 > lim * lim) {
        const rl = Math.sqrt(rr2), s = lim / rl;
        x *= s; y *= s; z *= s;
        nx = -x / lim; ny = -y / lim; nz = -z / lim;
        const vn = vx * nx + vy * ny + vz * nz;
        if (vn < 0) { vx -= nx * vn; vy -= ny * vn; vz -= nz * vn; }
        vx *= 0.975; vy *= 0.975; vz *= 0.975;
        // eddies peel flakes back off the wall instead of leaving them plastered there
        const sc = tm[n000] - 0.16;
        if (sc > 0) { const kick = Math.min(0.2, sc * 0.17) * (0.4 + hash3(i, 41, 3)); vx += nx * kick; vy += ny * kick; vz += nz * kick; x += nx * kick * 0.012; y += ny * kick * 0.012; z += nz * kick * 0.012; }
        contact = true;
      }
      const quiet = calm && this.grace[i] <= 0 && (tm[n000] + suMag * 0.34) < this.liftThr[i] * 0.92;
      if (contact) {
        const support = -(nx * gx + ny * gyl + nz * gz);
        if (support > 0.55 && quiet) {
          this.settleAt(i, x, y, z, nx, ny, nz, gx, gyl, gz);
          continue;
        }
      }
      // stacking on other flakes: a full cell behaves as solid ground
      const ci = this.depIndex(x, y, z);
      if (dep[ci] >= DEP_CAP) {
        if (quiet) {
          // avalanche to a free lower neighbour to keep a natural angle of repose
          const step = 2 / DEP_N;
          const spin = hash3(i, this.stepN, 8) * TAU;
          let moved = false;
          for (let q = 0; q < 3; q++) {
            const a = spin + q * TAU / 3, ca = Math.cos(a) * step * 0.95, sa = Math.sin(a) * step * 0.95;
            const sx = x + e1x * ca + e2x * sa + gx * step * 0.55, sy = y + e1y * ca + e2y * sa + gyl * step * 0.55, szz = z + e1z * ca + e2z * sa + gz * step * 0.55;
            if (dep[this.depIndex(sx, sy, szz)] < DEP_CAP && sdfAt(sx, sy, szz) > sz && sx * sx + sy * sy + szz * szz < lim * lim) {
              vx = (sx - x) * 6; vy = (sy - y) * 6; vz = (szz - z) * 6;
              x = lerp(x, sx, 0.16); y = lerp(y, sy, 0.16); z = lerp(z, szz, 0.16);
              moved = true;
              break;
            }
          }
          if (!moved) {
            let rx = px - gx * 0.002, ry = py - gyl * 0.002, rz = pz - gz * 0.002;
            let guard = 0;
            while (dep[this.depIndex(rx, ry, rz)] >= DEP_CAP && guard++ < 3) { rx -= gx * 0.019; ry -= gyl * 0.019; rz -= gz * 0.019; }
            const rl = Math.hypot(rx, ry, rz);
            if (rl > lim) { rx *= lim / rl; ry *= lim / rl; rz *= lim / rl; }
            this.settleAt(i, rx, ry, rz, -gx, -gyl, -gz, gx, gyl, gz);
            continue;
          }
        }
      }
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      vel[o] = vx; vel[o + 1] = vy; vel[o + 2] = vz;
    }
  }

  // lantern pendulum and the trapped air bubble
  stepHanging(kin, qi, ge, gm) {
    const dt = DT;
    // pendulum
    const d = this.pend, v = this.pendV;
    const gdot = d.dot(ge);
    const acc = V3().copy(ge).addScaledVector(d, -gdot).multiplyScalar(75 * Math.min(gm, 2.2));
    acc.addScaledVector(v, -2.1);
    const aloc = V3().copy(kin.a).applyQuaternion(qi);
    acc.addScaledVector(aloc.addScaledVector(d, -aloc.dot(d)), -0.22);
    v.addScaledVector(acc, dt);
    d.addScaledVector(v, dt).normalize();
    v.addScaledVector(d, -v.dot(d));
    const cosMax = Math.cos(1.02);
    if (-d.y < cosMax) {
      const hx = d.x, hz = d.z, hl = Math.hypot(hx, hz) || 1, s = Math.sin(1.02);
      d.set((hx / hl) * s, -cosMax, (hz / hl) * s);
      v.multiplyScalar(0.55); v.addScaledVector(d, -v.dot(d));
    }
    this.swayX = d.x; this.swayZ = d.z;
    // bubble: buoyancy drives it "up" the inside of the glass
    const b = this.bub, bv = this.bubV;
    const Rb = R_IN - BUBBLE_R * 0.86;
    const up = V3().copy(ge).negate();
    const ba = V3().copy(up).addScaledVector(b, -up.dot(b)).multiplyScalar(15 * Math.min(gm, 2.4));
    const minY = -0.352 / Rb;
    if (b.y < minY + 0.2) {
      // pinned by the village platform: drift to the side facing the room
      const front = V3(-0.72, 0, 0.7).applyQuaternion(qi);
      front.y = 0; front.normalize();
      ba.addScaledVector(front.addScaledVector(b, -front.dot(b)), 4.2);
    }
    const E = this.E[0] + this.E[1];
    ba.x += wobble(this.time * 9, 1) * E * 9; ba.y += wobble(this.time * 9, 2) * E * 9; ba.z += wobble(this.time * 9, 3) * E * 9;
    ba.addScaledVector(bv, -5.2);
    bv.addScaledVector(ba, dt);
    bv.clampLength(0, 3.2);
    b.addScaledVector(bv, dt).normalize();
    bv.addScaledVector(b, -bv.dot(b));
    if (b.y < minY) {
      const hl = Math.hypot(b.x, b.z) || 1, s = Math.sqrt(1 - minY * minY);
      b.set((b.x / hl) * s, minY, (b.z / hl) * s);
      if (bv.y < 0) bv.y *= -0.12;
    }
    // micro bubbles trail the big one
    const head = V3().copy(b).multiplyScalar(R_IN - 0.02);
    this.micro.forEach((m, i) => {
      const tgt = V3().copy(head).add(V3((i - 1.5) * 0.052, -0.012 * i, ((i % 2) - 0.5) * 0.06));
      const a = V3().subVectors(tgt, m.p).multiplyScalar(5 + i).addScaledVector(up, 1.6).addScaledVector(m.v, -3.2);
      a.x += wobble(this.time * 6, 11 + i) * E * 16; a.y += wobble(this.time * 6, 21 + i) * E * 16; a.z += wobble(this.time * 6, 31 + i) * E * 16;
      m.v.addScaledVector(a, dt);
      m.p.addScaledVector(m.v, dt);
      const l = m.p.length(), lim = R_IN - m.r * 1.15;
      if (l > lim) { m.p.multiplyScalar(lim / l); m.v.multiplyScalar(0.7); }
      if (m.p.y < -0.34) { m.p.y = -0.34; m.v.y *= -0.2; }
    });
  }
}
