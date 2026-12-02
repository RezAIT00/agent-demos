// The whole closed-loop machine: hopper -> feed -> barrel -> flight -> catch net -> rail -> sump -> chain
// elevator -> hopper. Every ball exists continuously for the whole run; none are created or removed.
import { add, sub, mul, mad, norm, len, lerp, clamp, smooth, polar, radialDir, rng } from './math.js';
import {
  colliders, NETS, RAILS, CUP, ESCAPE, TURRET, MORTAR, HOPPER, SUMP, ELEV, BALL_R, HEAVY_R, tubeAz, tubePivot, aimVec,
} from './layout.js';
import { DT, G, PendState, makeBall, resetFree, stepBall } from './physics.js';
import { FEED } from './solver.js';

export const M_HOPPER = 0, M_FEED = 1, M_BARREL = 2, M_FREE = 3, M_RAIL = 4, M_SUMP = 5, M_ELEV = 6, M_DUMP = 7, M_GATE = 8, M_HOME = 9, M_CRADLE = 10;
export const REC = 5; // record positions every 5 steps (480 Hz)
export const QREC = 20;
export const T_START = -4.0;
export const T_END = 45.6;

const RAIL_BY_NET = new Map(RAILS.map((r) => [r.net, r]));
const CHUTE = { net: 'cup', path: ESCAPE.chute };

// ---------------------------------------------------------------- chain elevator geometry
export const ELEVATOR = (() => {
  const H = ELEV.yTop - ELEV.yBot;
  const mid = mul(add(ELEV.up, ELEV.down), 0.5);
  const half = sub(ELEV.up, mid);
  const rs = len(half);
  const L = 2 * H + 2 * Math.PI * rs;
  const nb = Math.floor(L / ELEV.spacing);
  const spacing = L / nb;
  function at(s) {
    s = ((s % L) + L) % L;
    if (s < H) return [ELEV.up[0], ELEV.yBot + s, ELEV.up[2]];
    s -= H;
    if (s < Math.PI * rs) { const a = s / rs; return [mid[0] + half[0] * Math.cos(a), ELEV.yTop + rs * Math.sin(a), mid[2] + half[2] * Math.cos(a)]; }
    s -= Math.PI * rs;
    if (s < H) return [ELEV.down[0], ELEV.yTop - s, ELEV.down[2]];
    s -= H;
    const a = s / rs;
    return [mid[0] - half[0] * Math.cos(a), ELEV.yBot - rs * Math.sin(a), mid[2] - half[2] * Math.cos(a)];
  }
  const bucketS = (k, t) => (((k * spacing + ELEV.speed * t) % L) + L) % L;
  return { H, L, nb, spacing, rs, mid, at, bucketS };
})();

const DUMP_END = polar(0.215, ELEV.az, 2.53);
function dumpPath(u) {
  const T = ELEV.chute;
  const p0 = [ELEV.up[0], ELEV.yTop, ELEV.up[2]];
  const rd = radialDir(ELEV.az);
  const v0 = [0, ELEV.speed, 0], v1 = [-rd[0] * 0.75, -0.42, -rd[2] * 0.75];
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return [0, 1, 2].map((i) => h00 * p0[i] + h10 * T * v0[i] + h01 * DUMP_END[i] + h11 * T * v1[i]);
}
export const dumpPoint = dumpPath;

export const HEAVY_CRADLE = (() => {
  const d = norm([Math.sin(178 * Math.PI / 180), 0, Math.cos(178 * Math.PI / 180)]);
  return [MORTAR.pivot[0] - d[0] * 0.105, MORTAR.pivot[1] + 0.082, MORTAR.pivot[2] - d[2] * 0.105];
})();

export class Machine {
  constructor(world, launches, opts = {}) {
    this.world = world;
    this.launches = launches;
    this.nSmall = opts.balls ?? 212;
    this.ps = new PendState();
    this.events = [];
    this.balls = [];
    const R = rng(20261130);
    const heavy = this.makeState(0, HEAVY_R);
    heavy.mode = M_CRADLE; heavy.p = HEAVY_CRADLE.slice();
    // initial fill: a settled pile in the hopper, a queue in the sump and a few balls riding the chain
    const inSump = 8, onRails = 26;
    let placed = 0, layer = 0;
    const nHop = this.nSmall - inSump - onRails;
    while (placed < nHop) {
      const y = HOPPER.y0 + 0.06 + layer * 0.058;
      const maxR = Math.min(HOPPER.R - 0.032, (y - HOPPER.y0 - 0.032) / HOPPER.k + 0.01);
      for (let x = -maxR; x <= maxR && placed < nHop; x += 0.059) for (let z = -maxR; z <= maxR && placed < nHop; z += 0.059) {
        if (x * x + z * z > maxR * maxR) continue;
        const b = this.makeState(this.balls.length, BALL_R);
        b.mode = M_HOPPER; b.p = [x + (R() - 0.5) * 0.004, y, z + (R() - 0.5) * 0.004];
        placed++;
      }
      layer++;
    }
    for (let i = 0; i < inSump; i++) {
      const b = this.makeState(this.balls.length, BALL_R);
      const a = i * 2.39996, rr = 0.03 + 0.011 * i;
      b.mode = M_SUMP; b.p = [SUMP.cx + Math.cos(a) * rr * 0.8, 0.24 + 0.012 * i, SUMP.cz + Math.sin(a) * rr * 0.8];
    }
    // balls already on their way home when the film opens (held still until just before it starts)
    this.waiting = [];
    for (let i = 0; i < onRails; i++) {
      const b = this.makeState(this.balls.length, BALL_R);
      const id = ['marimba', 'zither', 'toms', 'bells'][i % 4];
      const rail = RAIL_BY_NET.get(id);
      const s = rail.path.length - 0.35 - Math.floor(i / 4) * 0.36 - (i % 4) * 0.11;
      b.mode = M_HOME; b.p = rail.path.at(s); this.waiting.push({ b, rail, s });
    }
    this.N = this.balls.length;
    this.hopper = { name: 'hopper', c: HOPPER, pairs: [], touching: new Map() };
    this.sump = { name: 'sump', c: SUMP, pairs: [], touching: new Map() };
    this.rails = new Map();
    this.schedule = [];
    for (const L of launches) {
      if (!L.heavy) this.schedule.push({ t: L.tL - L.barrelDur - FEED, type: 'feed', L });
      this.schedule.push({ t: L.tL - L.barrelDur - (L.heavy ? 1.35 : 0), type: L.heavy ? 'cradle' : 'barrel', L });
      this.schedule.push({ t: L.tL, k: L.kL, type: 'fire', L });
      if (L.stair) {
        this.schedule.push({ t: L.stair.tRelease, type: 'release', L });
        this.schedule.push({ t: L.stair.tLip, k: L.stair.kLip, type: 'lip', L });
      }
    }
    this.schedule.sort((a, b) => a.t - b.t);
    this.k0 = Math.round(T_START / DT);
    this.k1 = Math.round(T_END / DT);
    this.nFrames = Math.floor(Math.round(T_END / DT) / REC) + 1;
    this.pos = new Float32Array(this.nFrames * this.N * 3);
    this.mode = new Uint8Array(this.nFrames * this.N);
    this.spd = new Float32Array(this.nFrames * this.N);
    this.nQ = Math.floor(Math.round(T_END / DT) / QREC) + 1;
    this.quat = new Float32Array(this.nQ * this.N * 4);
    this.minHopper = 1e9;
    this.lastTick = null;
  }
  makeState(id, r) {
    const ph = makeBall(id, r);
    const b = { id, r, ph, mode: M_HOPPER, p: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1], f: [0, 0, 0] };
    this.balls.push(b);
    return b;
  }
  log(ev) { this.events.push(ev); return ev; }

  // ---------------------------------------------------------- penalty dynamics for the hopper and sump piles
  stepPile(box, mode, k) {
    const t = k * DT;
    const list = this.pileList;
    list.length = 0;
    for (const b of this.balls) {
      if (b.mode === mode) list.push(b);
      // balls arriving off a rail or leaving in a bucket shoulder the sump pile aside (one-way contact)
      else if (mode === M_SUMP && (b.mode === M_ELEV || b.mode === M_RAIL) && b.p[1] < 0.37) {
        const dx = b.p[0] - box.c.cx, dz = b.p[2] - box.c.cz;
        if (dx * dx + dz * dz < 0.085) list.push(b);
      }
    }
    if (mode === M_HOPPER) this.minHopper = t > 0 && t < 38 ? Math.min(this.minHopper, list.length) : this.minHopper;
    if (k % 12 === 0 || box.n !== list.length || box.dirty) {
      box.pairs.length = 0;
      box.dirty = false;
      box.n = list.length;
      const lim = 2 * BALL_R + 0.022, l2 = lim * lim;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const dx = a.p[0] - b.p[0], dy = a.p[1] - b.p[1], dz = a.p[2] - b.p[2];
        if (dx * dx + dy * dy + dz * dz < l2) box.pairs.push(a, b);
      }
    }
    const K = 5.2e4, C = 74, m = list.length ? list[0].ph.m : 1;
    for (const b of list) { b.f[0] = 0; b.f[1] = -G * m; b.f[2] = 0; }
    const P = box.pairs;
    for (let i = 0; i < P.length; i += 2) {
      const a = P[i], b = P[i + 1];
      if (a.mode !== mode && b.mode !== mode) continue;
      const dx = a.p[0] - b.p[0], dy = a.p[1] - b.p[1], dz = a.p[2] - b.p[2];
      const d2 = dx * dx + dy * dy + dz * dz, rr = a.r + b.r;
      if (d2 >= rr * rr || d2 < 1e-12) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d;
      const rvx = a.v[0] - b.v[0], rvy = a.v[1] - b.v[1], rvz = a.v[2] - b.v[2];
      const vn = rvx * nx + rvy * ny + rvz * nz;
      const Fn = Math.max(0, K * Math.min(rr - d, 0.011) - C * clamp(vn, -2.5, 2.5));
      const tx = rvx - vn * nx, ty = rvy - vn * ny, tz = rvz - vn * nz;
      const vt = Math.sqrt(tx * tx + ty * ty + tz * tz);
      const ft = vt > 1e-6 ? Math.min(0.16 * Fn, 22 * vt) / vt : 0;
      const fx = Fn * nx - ft * tx, fy = Fn * ny - ft * ty, fz = Fn * nz - ft * tz;
      a.f[0] += fx; a.f[1] += fy; a.f[2] += fz; b.f[0] -= fx; b.f[1] -= fy; b.f[2] -= fz;
      const key = a.id < b.id ? a.id * 512 + b.id : b.id * 512 + a.id;
      const last = box.touching.get(key);
      if ((last === undefined || k - last > 60) && -vn > 0.2) this.log({ type: 'clack', t, where: box.name, vn: -vn, p: [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2], ball: a.id });
      box.touching.set(key, k);
    }
    const c = box.c, sl = Math.sqrt(1 + c.k * c.k);
    for (const b of list) {
      if (b.mode !== mode) continue;
      const dx = b.p[0] - c.cx, dz = b.p[2] - c.cz;
      const rho = Math.sqrt(dx * dx + dz * dz);
      const ux = rho > 1e-5 ? dx / rho : 0, uz = rho > 1e-5 ? dz / rho : 0;
      let hit = null;
      const dc = ((b.p[1] - c.y0) - c.k * rho) / sl;
      const contacts = [];
      if (dc < b.r) {
        const wr = rho > 0.004 ? 1 : rho / 0.004;
        contacts.push([b.r - dc, (-c.k * ux * wr) / sl, 1 / sl, (-c.k * uz * wr) / sl, 1]);
      }
      if (rho + b.r > c.R && b.p[1] < c.top) contacts.push([rho + b.r - c.R, -ux, 0, -uz, 2]);
      for (const [pen, nx, ny, nz, which] of contacts) {
        const vn = b.v[0] * nx + b.v[1] * ny + b.v[2] * nz;
        const Fn = Math.max(0, 1.1e5 * pen - 130 * vn);
        const tx = b.v[0] - vn * nx, ty = b.v[1] - vn * ny, tz = b.v[2] - vn * nz;
        const vt = Math.sqrt(tx * tx + ty * ty + tz * tz);
        const ft = vt > 1e-6 ? Math.min((mode === M_SUMP ? 0.05 : 0.13) * Fn, 14 * vt) / vt : 0;
        b.f[0] += Fn * nx - ft * tx; b.f[1] += Fn * ny - ft * ty; b.f[2] += Fn * nz - ft * tz;
        const key = 100000 + b.id * 4 + which;
        const last = box.touching.get(key);
        if ((last === undefined || k - last > 60) && -vn > 0.3) this.log({ type: 'clack', t, where: box.name + ':wall', vn: -vn, p: b.p.slice(), ball: b.id });
        box.touching.set(key, k);
      }
    }
    const damp = 1 - 0.9 * DT;
    for (const b of list) {
      if (b.mode !== mode) continue;
      for (let i = 0; i < 3; i++) { b.v[i] = clamp((b.v[i] + (b.f[i] / b.ph.m) * DT) * damp, -3.6, 3.6); b.p[i] += b.v[i] * DT; }
    }
  }
  railClear(rail) {
    const list = this.rails.get(rail);
    return !list || !list.some((o) => o.s < 0.074);
  }

  // ---------------------------------------------------------- rails (bead-on-a-wire rolling dynamics)
  enterRail(b, rail, p, v, t) {
    const start = rail.path.at(0);
    b.mode = M_RAIL;
    b.rail = rail;
    b.s = 0;
    b.sv = clamp(Math.hypot(v[0], v[1], v[2]) * 0.55, 0.28, 1.1);
    b.off = sub(p, start);
    b.offT = t;
    let list = this.rails.get(rail);
    if (!list) this.rails.set(rail, (list = []));
    list.push(b);
  }
  stepRails(k) {
    const t = k * DT;
    for (const [rail, list] of this.rails) {
      const path = rail.path;
      for (const b of list) {
        const i = clamp((b.s / path.ds) | 0, 0, path.N - 2);
        const P = path.pts;
        const ty = (P[i * 3 + 4] - P[i * 3 + 1]) / path.ds;
        let curv = 0;
        if (i > 0) {
          const ax = P[i * 3] - P[i * 3 - 3], az = P[i * 3 + 2] - P[i * 3 - 1];
          const bx = P[i * 3 + 3] - P[i * 3], bz = P[i * 3 + 5] - P[i * 3 + 2];
          const cr = ax * bz - az * bx, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
          if (la > 1e-6 && lb > 1e-6) curv = Math.abs(cr) / (la * lb) / path.ds;
        }
        let a = -(5 / 7) * G * ty;
        a -= 0.018 + 0.045 * b.sv + (0.045 + 0.012 * curv) * curv * 0.2 * b.sv * b.sv + 0.02 * b.sv * b.sv;
        b.sv += a * DT;
        if (b.sv < 0.16) b.sv = 0.16;
        b.s += b.sv * DT;
      }
      // elastic knocks between neighbours on the same wire
      for (let i = 1; i < list.length; i++) {
        const lead = list[i - 1], fol = list[i];
        const gap = lead.r + fol.r + 0.007;
        if (lead.s - fol.s < gap) {
          const rel = fol.sv - lead.sv;
          if (rel > 0) {
            const e = 0.82, m1 = fol.ph.m, m2 = lead.ph.m;
            const v1 = (m1 * fol.sv + m2 * lead.sv - m2 * e * rel) / (m1 + m2);
            const v2 = (m1 * fol.sv + m2 * lead.sv + m1 * e * rel) / (m1 + m2);
            fol.sv = Math.max(0.05, v1); lead.sv = v2;
            if (rel > 0.12) this.log({ type: 'clack', t, where: 'rail', vn: rel, p: fol.p.slice(), ball: fol.id });
          }
          fol.s = Math.max(0, lead.s - gap);
        }
      }
      for (const b of list) {
        const q = path.at(b.s);
        const w = Math.exp(-(t - b.offT) / 0.07);
        const nx = q[0] + b.off[0] * w, ny = q[1] + b.off[1] * w, nz = q[2] + b.off[2] * w;
        b.v[0] = (nx - b.p[0]) / DT; b.v[1] = (ny - b.p[1]) / DT; b.v[2] = (nz - b.p[2]) / DT;
        b.p[0] = nx; b.p[1] = ny; b.p[2] = nz;
      }
      while (list.length && list[0].s >= path.length - 1e-6) {
        const b = list[0];
        if (rail !== CHUTE && !rail.heavy) {
          const e = path.at(path.length);
          let blocked = false;
          for (const o of this.balls) if (o.mode === M_SUMP && Math.hypot(o.p[0] - e[0], o.p[1] - e[1], o.p[2] - e[2]) < 0.054) { blocked = true; o.v[0] += (SUMP.cx - o.p[0]) * 0.02; o.v[2] += (SUMP.cz - o.p[2]) * 0.02; break; }
          if (blocked) { b.s = path.length; b.sv = 0.16; break; }
        }
        if (rail === CHUTE) {
          list.shift();
          b.mode = M_GATE; b.gateT = t;
          this.log({ type: 'gate', t, vn: b.sv, p: b.p.slice(), ball: b.id, what: 'arrive' });
          continue;
        }
        list.shift();
        const tg = path.tangent(path.length);
        if (rail.heavy) {
          b.mode = M_HOME; b.v = [0, 0, 0];
          this.log({ type: 'clack', t, where: 'home', vn: b.sv, p: b.p.slice(), ball: b.id });
        } else {
          b.mode = M_SUMP; b.v = mul(tg, b.sv); this.sump.dirty = true;
        }
      }
    }
  }

  // ---------------------------------------------------------- scheduled launcher actions
  barrelPos(L, t) {
    const heavy = L.heavy;
    const u = clamp((t - (L.tL - L.barrelDur)) / L.barrelDur, 0, 1);
    const s = (heavy ? MORTAR.barrelL : TURRET.barrelL) * u * u;
    if (heavy) return mad(MORTAR.pivot, aimVec(L.yaw, L.pitch), s);
    const az = tubeAz(L.tube, t);
    return mad(tubePivot(az), aimVec(az + L.yawRel, L.pitch), s);
  }
  feedPos(b, t) {
    const L = b.L;
    const u = clamp((t - b.feedT0) / FEED, 0, 1);
    const outlet = [0, HOPPER.y0 + 0.02, 0];
    if (u < 0.34) {
      const f = smooth(0, 1, u / 0.34);
      return [lerp(b.feedFrom[0], outlet[0], f), lerp(b.feedFrom[1], outlet[1], f), lerp(b.feedFrom[2], outlet[2], f)];
    }
    const f = (u - 0.34) / 0.66;
    const br = this.barrelPos(L, Math.min(t, L.tL - L.barrelDur));
    const p1 = [0, 1.62, 0], p2 = [br[0] * 0.35, br[1] - 0.01, br[2] * 0.35];
    const g = 1 - f;
    return [0, 1, 2].map((i) => g * g * g * outlet[i] + 3 * g * g * f * p1[i] + 3 * g * f * f * p2[i] + f * f * f * br[i]);
  }
  takeFromHopper(t) {
    let best = null, bd = 1e9;
    for (const b of this.balls) {
      if (b.mode !== M_HOPPER) continue;
      const d = (b.p[0] * b.p[0] + b.p[2] * b.p[2]) * 2 + (b.p[1] - HOPPER.y0) * (b.p[1] - HOPPER.y0);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) throw new Error('hopper ran dry at t=' + t.toFixed(2));
    this.hopper.dirty = true;
    return best;
  }
  runSchedule(k) {
    const t = k * DT;
    while (this.si < this.schedule.length) {
      const ev = this.schedule[this.si];
      const due = ev.k !== undefined ? ev.k <= k : ev.t <= t;
      if (!due) break;
      this.si++;
      const L = ev.L;
      if (ev.type === 'feed') {
        const b = this.takeFromHopper(t);
        b.mode = M_FEED; b.L = L; L.ball = b.id; b.feedT0 = t; b.feedFrom = b.p.slice();
        this.log({ type: 'feed', t, p: b.p.slice(), ball: b.id });
      } else if (ev.type === 'cradle') {
        const b = this.balls[0];
        b.mode = M_BARREL; b.L = L; L.ball = 0; b.cradleT = t;
        this.log({ type: 'roll', t, dur: 0.75, p: b.p.slice(), ball: 0 });
      } else if (ev.type === 'barrel') {
        const b = this.balls[L.ball];
        b.mode = M_BARREL;
      } else if (ev.type === 'fire') {
        const b = this.balls[L.ball];
        b.mode = M_FREE; b.flight = L;
        resetFree(b.ph, L.M, L.v0);
        b.p = L.M.slice(); b.v = L.v0.slice(); b.freeK = k;
        this.log({ type: 'launch', t: L.tL, p: L.M.slice(), speed: L.speed, tube: L.tube, ball: b.id, heavy: !!L.heavy, dir: norm(L.v0) });
      } else if (ev.type === 'release') {
        const b = this.balls[L.ball];
        b.released = true;
        this.log({ type: 'gate', t, vn: 0.5, p: ESCAPE.gate.slice(), ball: b.id, what: 'open' });
      } else if (ev.type === 'lip') {
        const b = this.balls[L.ball];
        b.mode = M_FREE;
        resetFree(b.ph, ESCAPE.lip, mul(ESCAPE.dir, ESCAPE.vLip));
        b.p = ESCAPE.lip.slice(); b.v = mul(ESCAPE.dir, ESCAPE.vLip);
      }
    }
  }

  step(k) {
    const t = k * DT;
    if (k === Math.round(-2.2 / DT)) {
      this.waiting.sort((a, b) => b.s - a.s);
      for (const w of this.waiting) {
        this.enterRail(w.b, w.rail, w.b.p, [0, 0, 0], t);
        w.b.s = w.s; w.b.off = [0, 0, 0]; w.b.sv = 0.55;
      }
    }
    this.runSchedule(k);
    this.stepPile(this.hopper, M_HOPPER, k);
    this.stepPile(this.sump, M_SUMP, k);
    // free flight
    const free = this.freeList;
    free.length = 0;
    for (const b of this.balls) if (b.mode === M_FREE) free.push(b);
    for (const b of free) {
      stepBall(b.ph, k, this.world, this.ps, (ev) => { ev.type = 'hit'; ev.ball = b.id; this.events.push(ev); });
    }
    for (let i = 0; i < free.length; i++) {
      const A = free[i].ph;
      for (let j = i + 1; j < free.length; j++) {
        const B = free[j].ph;
        const dx = A.x - B.x, dy = A.y - B.y, dz = A.z - B.z, rr = A.r + B.r;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-12) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d;
        const vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny + (A.vz - B.vz) * nz;
        const push = rr - d, wa = B.m / (A.m + B.m), wb = 1 - wa;
        A.x += nx * push * wa; A.y += ny * push * wa; A.z += nz * push * wa;
        B.x -= nx * push * wb; B.y -= ny * push * wb; B.z -= nz * push * wb;
        if (vn < 0) {
          const J = (-(1 + 0.86) * vn) / (1 / A.m + 1 / B.m);
          A.vx += (nx * J) / A.m; A.vy += (ny * J) / A.m; A.vz += (nz * J) / A.m;
          B.vx -= (nx * J) / B.m; B.vy -= (ny * J) / B.m; B.vz -= (nz * J) / B.m;
          if (-vn > 0.15) this.log({ type: 'ballball', t, vn: -vn, p: [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2], ball: free[i].id, other: free[j].id, inNet: A.inNet && B.inNet });
        }
      }
    }
    for (const b of free) {
      const h = b.ph;
      b.p[0] = h.x; b.p[1] = h.y; b.p[2] = h.z; b.v[0] = h.vx; b.v[1] = h.vy; b.v[2] = h.vz;
      if (h.inNet) {
        const net = colliders[h.netId].net;
        const th = polar(net.rc, net.psiDeg, net.yThroat);
        const rail = net === CUP ? CHUTE : RAIL_BY_NET.get(net.id);
        if (Math.hypot(h.x - th[0], h.z - th[2]) < net.throatR && h.y - net.yThroat < h.r + 0.05 && this.railClear(rail)) {
          this.log({ type: 'drop', t, p: b.p.slice(), ball: b.id, net: net.id, vn: Math.hypot(h.vx, h.vy, h.vz) });
          this.enterRail(b, rail, b.p, b.v, t);
        }
      }
      if (h.y < h.r * 0.5 && !b.lost) { b.lost = true; this.log({ type: 'lost', t, ball: b.id, p: b.p.slice() }); }
    }
    this.stepRails(k);
    // kinematic carriers: feed pipe, barrel, escapement, elevator
    for (const b of this.balls) {
      let q = null;
      if (b.mode === M_FEED) q = this.feedPos(b, t);
      else if (b.mode === M_BARREL) {
        if (b.id === 0) {
          const br = MORTAR.pivot, ts = b.cradleT;
          if (t < ts + 0.75) { const f = smooth(0, 1, (t - ts) / 0.75); q = [lerp(HEAVY_CRADLE[0], br[0], f), lerp(HEAVY_CRADLE[1], br[1], f * f), lerp(HEAVY_CRADLE[2], br[2], f)]; } else q = this.barrelPos(b.L, t);
        } else q = this.barrelPos(b.L, t);
      } else if (b.mode === M_GATE) {
        if (b.released) {
          const rel = b.flight.stair.tRelease;
          const a = (ESCAPE.vLip * ESCAPE.vLip) / (2 * ESCAPE.gateDist);
          const s = clamp(0.5 * a * (t - rel) * (t - rel), 0, ESCAPE.gateDist) / ESCAPE.gateDist;
          q = [lerp(ESCAPE.gate[0], ESCAPE.lip[0], s), lerp(ESCAPE.gate[1], ESCAPE.lip[1], s), lerp(ESCAPE.gate[2], ESCAPE.lip[2], s)];
        } else q = ESCAPE.gate;
      } else if (b.mode === M_DUMP) {
        const u = (t - b.dumpT) / ELEV.chute;
        if (u >= 1) {
          b.mode = M_HOPPER;
          const rd = radialDir(ELEV.az);
          b.v = [-rd[0] * 0.75, -0.42, -rd[2] * 0.75];
          b.p = DUMP_END.slice();
          this.hopper.dirty = true;
        } else q = dumpPath(u);
      }
      if (q) { b.v[0] = (q[0] - b.p[0]) / DT; b.v[1] = (q[1] - b.p[1]) / DT; b.v[2] = (q[2] - b.p[2]) / DT; b.p[0] = q[0]; b.p[1] = q[1]; b.p[2] = q[2]; }
    }
    this.stepElevator(k);
    this.rotate(k);
  }

  stepElevator(k) {
    const t = k * DT, E = ELEVATOR;
    if (!this.buckets) this.buckets = Array.from({ length: E.nb }, () => ({ ball: -1, s: 0 }));
    for (let i = 0; i < E.nb; i++) {
      const bk = this.buckets[i];
      const s = E.bucketS(i, t);
      const wrapped = s < bk.s - 0.5;
      if (wrapped) {
        // this bucket is passing the pick-up point: scoop the nearest ball resting there
        let best = null, bd = 0.062;
        for (const b of this.balls) {
          if (b.mode !== M_SUMP) continue;
          const d = Math.hypot(b.p[0] - ELEV.up[0], b.p[1] - ELEV.yBot, b.p[2] - ELEV.up[2]);
          if (d < bd) { bd = d; best = b; }
        }
        if (best) {
          bk.ball = best.id; best.mode = M_ELEV; best.bucket = i; best.pickT = t; best.off = sub(best.p, E.at(s)); this.sump.dirty = true;
          this.log({ type: 'pickup', t, p: best.p.slice(), ball: best.id });
        }
      }
      if (s >= E.H && bk.s < E.H) this.log({ type: 'tick', t, p: [ELEV.up[0], ELEV.yTop, ELEV.up[2]], loaded: bk.ball >= 0 });
      if (wrapped) this.log({ type: 'tick', t, p: [ELEV.up[0], ELEV.yBot, ELEV.up[2]], loaded: bk.ball >= 0, bottom: true });
      if (bk.ball >= 0) {
        const b = this.balls[bk.ball];
        if (s >= E.H - 1e-9 && !wrapped) {
          b.mode = M_DUMP; b.dumpT = t - (s - E.H) / ELEV.speed; bk.ball = -1;
        } else {
          const q = E.at(s), w = Math.exp(-(t - b.pickT) / 0.05);
          const x = q[0] + b.off[0] * w, y = q[1] + b.off[1] * w, z = q[2] + b.off[2] * w;
          b.v[0] = (x - b.p[0]) / DT; b.v[1] = (y - b.p[1]) / DT; b.v[2] = (z - b.p[2]) / DT;
          b.p[0] = x; b.p[1] = y; b.p[2] = z;
        }
      }
      bk.s = s;
    }
  }

  rotate(k) {
    // spin for rendering: true angular velocity in flight, rolling-without-slip everywhere else
    if (k % 4) return;
    const h = 4 * DT;
    for (const b of this.balls) {
      let wx, wy, wz;
      if (b.mode === M_FREE) { wx = b.ph.wx; wy = b.ph.wy; wz = b.ph.wz; } else if (b.mode === M_RAIL || b.mode === M_HOPPER || b.mode === M_SUMP) {
        wx = b.v[2] / b.r; wy = 0; wz = -b.v[0] / b.r;
      } else continue;
      const q = b.q;
      const dx = 0.5 * h * (wx * q[3] + wy * q[2] - wz * q[1]);
      const dy = 0.5 * h * (-wx * q[2] + wy * q[3] + wz * q[0]);
      const dz = 0.5 * h * (wx * q[1] - wy * q[0] + wz * q[3]);
      const dw = 0.5 * h * (-wx * q[0] - wy * q[1] - wz * q[2]);
      q[0] += dx; q[1] += dy; q[2] += dz; q[3] += dw;
      const n = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
      q[0] *= n; q[1] *= n; q[2] *= n; q[3] *= n;
    }
  }

  record(k) {
    if (k < 0) return;
    if (k % REC === 0) {
      const f = k / REC;
      if (f < this.nFrames) for (let i = 0; i < this.N; i++) {
        const b = this.balls[i], o = (f * this.N + i) * 3;
        this.pos[o] = b.p[0]; this.pos[o + 1] = b.p[1]; this.pos[o + 2] = b.p[2];
        this.mode[f * this.N + i] = b.mode;
        this.spd[f * this.N + i] = b.mode === M_RAIL ? b.sv : 0;
      }
    }
    if (k % QREC === 0) {
      const f = k / QREC;
      if (f < this.nQ) for (let i = 0; i < this.N; i++) this.quat.set(this.balls[i].q, (f * this.N + i) * 4);
    }
  }

  *run() {
    this.si = 0;
    this.pileList = [];
    this.freeList = [];
    const total = this.k1 - this.k0;
    for (let k = this.k0; k <= this.k1; k++) {
      this.step(k);
      if (k === -1) this.events.length = 0; // discard the settling pre-roll
      this.record(k);
      if ((k - this.k0) % 4800 === 0) yield (k - this.k0) / total;
    }
    this.events.sort((a, b) => a.t - b.t);
  }

  // interpolated ball position at time t (used by the renderer and the audio)
  sample(i, t, out) {
    const u = clamp(t / (REC * DT), 0, this.nFrames - 1.001);
    const f = u | 0, a = u - f, N = this.N;
    const o = (f * N + i) * 3, p = ((f + 1) * N + i) * 3;
    out[0] = this.pos[o] + (this.pos[p] - this.pos[o]) * a;
    out[1] = this.pos[o + 1] + (this.pos[p + 1] - this.pos[o + 1]) * a;
    out[2] = this.pos[o + 2] + (this.pos[p + 2] - this.pos[o + 2]) * a;
    return out;
  }
  modeAt(i, t) { return this.mode[Math.round(clamp(t / (REC * DT), 0, this.nFrames - 1)) * this.N + i]; }
}

// Compare what actually happened with what was written. Matching uses only the collision log.
export function verifyScore(score, events, elements) {
  const tuned = events.filter((e) => e.type === 'hit' && e.tuned && e.el >= 0);
  const used = new Set();
  const rows = score.map((n, i) => {
    const key = n.key;
    let best = -1, bd = 0.05;
    for (let j = 0; j < tuned.length; j++) {
      if (used.has(j) || elements[tuned[j].el].key !== key) continue;
      const d = Math.abs(tuned[j].t - n.t);
      if (d < bd) { bd = d; best = j; }
    }
    if (best >= 0) used.add(best);
    return { i, key, t: n.t, v: n.v, ev: best >= 0 ? tuned[best] : null, err: best >= 0 ? tuned[best].t - n.t : null };
  });
  const extra = tuned.filter((_, j) => !used.has(j));
  const errs = rows.filter((r) => r.ev).map((r) => Math.abs(r.err));
  return {
    rows, extra,
    matched: errs.length, missing: rows.filter((r) => !r.ev),
    worstMs: errs.length ? Math.max(...errs) * 1000 : NaN,
    meanMs: errs.length ? (errs.reduce((a, b) => a + b, 0) / errs.length) * 1000 : NaN,
  };
}
