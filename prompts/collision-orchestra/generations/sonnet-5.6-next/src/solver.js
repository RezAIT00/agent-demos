// Turns the score into launches. Inverse ballistics gives a first aim, the real integrator corrects it,
// and a full collision run has to prove that the right ball strikes the right thing at the right time.
import { add, sub, mul, mad, norm, dot, len, clamp, wrapPi, polar, dist } from './math.js';
import {
  colliders, elements, elementByKey, pendulums, NETS, CUP, netRho, netProfile, TURRET, MORTAR, turretOmega, tubeAz, tubePivot, aimVec,
  BALL_R, HEAVY_R, STAIR, ESCAPE, stairBarGeom, addStairBar,
} from './layout.js';
import { DT, G, PendState, makeBall, resetFree, freeFlight, stepBall, linkElements } from './physics.js';

export const FEED = 0.30;
export const SAMPLE = 8; // trajectory samples every 8 steps (300 Hz) for ball-to-ball clearance
export const barrelTime = (speed) => (2 * TURRET.barrelL) / speed;

const PARAMS = {
  marimba: { T: 0.95, lo: 2.8, hi: 5.4, strikes: [[0.08, 0], [0.17, 0.08], [-0.05, -0.1], [0.25, 0], [-0.17, 0], [0.1, 0.2], [0.31, -0.12], [-0.28, 0.08], [0.02, -0.22]] },
  tom: { T: 0.92, lo: 3.0, hi: 5.8, strikes: [[0.18, 0.1], [-0.2, 0.16], [0.3, -0.12], [0, -0.3], [0.36, 0.26], [-0.36, -0.16], [0.02, 0.02], [0.5, 0], [-0.5, 0.2]] },
  snare: { T: 0.88, lo: 2.8, hi: 5.4, strikes: [[0.15, 0.1], [-0.22, 0.12], [0.3, -0.18], [0, -0.32], [0.4, 0.25], [-0.4, -0.2], [0, 0.4], [0.55, 0], [-0.55, 0]] },
  kick: { T: 0.58, lo: 1.8, hi: 3.8, strikes: [[0.05, 0.1], [0.22, 0.22], [-0.22, 0.16], [0.25, -0.1], [-0.2, -0.12], [0, 0.36], [0.4, 0.1], [-0.4, 0.1], [0, -0.28]] },
  hat: { T: 0.9, lo: 2.0, hi: 4.4, strikes: [[0.45, 0.2], [-0.45, 0.2], [0.2, 0.5], [-0.2, -0.5], [0.55, -0.2], [0, 0.35], [0, -0.35], [-0.6, 0]] },
  crash: { T: 0.98, lo: 2.4, hi: 5.0, strikes: [[0.6, 0.25], [-0.6, 0.25], [0.3, 0.62], [-0.3, -0.62], [0.68, -0.2], [0, 0.55], [0, -0.55], [-0.68, -0.1], [0.45, -0.45]] },
  bell: { T: 0.76, lo: 1.2, hi: 3.1, strikes: [[0, 0], [0.5, 0], [-0.3, 0.14], [0.85, -0.14], [0, 0.28], [0.3, -0.28], [1.3, 0], [-0.6, 0]] },
  tongue: { T: 0.86, lo: 2.4, hi: 4.8, strikes: [[0, 0], [0.3, 0.1], [-0.3, 0], [0, 0.3], [0, -0.3], [0.35, 0.35], [-0.35, -0.35]] },
  string: { T: 0.96, lo: 3.0, hi: 5.6, strikes: [[0.08, 1], [0.08, -1], [-0.14, 1], [-0.14, -1], [0.22, 1], [0.22, -1], [-0.28, 1], [0.3, -1], [0, 1], [0, -1]] },
  gong: { T: 0.58, lo: 3.6, hi: 4.8, strikes: [[0, 0], [0.05, 0.03], [-0.05, 0.03], [0, -0.05], [0.1, 0], [-0.1, 0]] },
  // staircase bars are only aimed at directly when a viewer clicks one
  glock: { T: 0.8, lo: 1.6, hi: 3.6, strikes: [[0, 0], [0.15, 0.1], [-0.15, 0.1], [0.25, -0.1], [-0.25, -0.1], [0, 0.2], [0, -0.2]] },
};
const T_LIST = [];
for (let T = 0.46; T <= 1.401; T += 0.04) T_LIST.push(Math.round(T * 100) / 100);

export function muzzleAt(az, yaw, pitch) {
  return mad(tubePivot(az), aimVec(yaw, pitch), TURRET.barrelL);
}

export class Solver {
  constructor(world, score) {
    this.world = world;
    this.score = score;
    this.ps = new PendState();
    this.bins = new Map();
    this.trajs = [];
    this.tubeBusy = Array.from({ length: TURRET.N }, () => []);
    this.tubeUse = new Float64Array(TURRET.N).fill(-10);
    this.launches = [];
    this.failures = [];
    this.trials = 0;
    this.ball = makeBall(-1, BALL_R);
    this.heavy = makeBall(-2, HEAVY_R);
    this.scratch = makeBall(-3, BALL_R);
    this.scratchHeavy = makeBall(-4, HEAVY_R);
  }

  // ------------------------------------------------------------ aiming
  aim(tube, kL, C, T, ball) {
    const tL = kL * DT, tHit = tL + T;
    const heavy = tube < 0;
    const az = heavy ? 0 : tubeAz(tube, tL);
    const pivot = heavy ? MORTAR.pivot : tubePivot(az);
    const L = heavy ? MORTAR.barrelL : TURRET.barrelL;
    const omega = heavy ? 0 : turretOmega(tL);
    let M = mad(pivot, norm([C[0] - pivot[0], 0.7, C[2] - pivot[2]]), L);
    let v0 = [(C[0] - M[0]) / T, (C[1] - M[1]) / T + 0.5 * G * T, (C[2] - M[2]) / T];
    let yaw = 0, pitch = 0, speed = 0, err = 1;
    for (let it = 0; it < 9; it++) {
      const rel = [v0[0] - omega * M[2], v0[1], v0[2] + omega * M[0]];
      speed = len(rel);
      yaw = Math.atan2(rel[0], rel[2]);
      pitch = Math.asin(rel[1] / speed);
      M = mad(pivot, aimVec(yaw, pitch), L);
      v0 = [rel[0] + omega * M[2], rel[1], rel[2] - omega * M[0]];
      const p = freeFlight(ball, M, v0, kL, tHit);
      const e = [C[0] - p[0], C[1] - p[1], C[2] - p[2]];
      err = len(e);
      if (err < 2e-6 && it > 1) break;
      v0 = mad(v0, e, 1 / T);
    }
    return { M, v0, yaw, pitch, speed, yawRel: heavy ? 0 : wrapPi(yaw - az), err, omega };
  }
  tubesFor(kL, C, speedGuess) {
    const tL = kL * DT;
    const want = Math.atan2(C[0], C[2]);
    const start = tL - barrelTime(speedGuess) - FEED - 0.03, end = tL + 0.10;
    const list = [];
    for (let i = 0; i < TURRET.N; i++) {
      const off = Math.abs(wrapPi(want - tubeAz(i, tL)));
      if (off > TURRET.yawMax * 1.05) continue;
      if (this.tubeBusy[i].some(([a, b]) => start < b && end > a)) continue;
      list.push([off + 0.12 * Math.exp(-(tL - this.tubeUse[i])), i]);
    }
    list.sort((a, b) => a[0] - b[0]);
    return list.map((x) => x[1]);
  }

  // ------------------------------------------------------------ verification run
  clashes(k, b, crit, air) {
    const arr = this.bins.get(k / SAMPLE);
    if (!arr) return false;
    for (let q = 0; q < arr.length; q++) {
      const tr = arr[q].tr, i = arr[q].i;
      const dx = b.x - tr.pos[i * 3], dy = b.y - tr.pos[i * 3 + 1], dz = b.z - tr.pos[i * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      const oCrit = i <= tr.crit, oAir = i <= tr.air;
      let m = -1;
      if (crit || oCrit) m = 0.016; else if (air && oAir) m = 0.006;
      if (m < 0) continue;
      const lim = b.r + tr.r + m;
      if (d2 < lim * lim) return true;
    }
    return false;
  }

  // loose: only the aimed-at strikes are required; anything the ball does afterwards is allowed
  trial({ ball, k0, pos, vel, expect, maxAfter = 6.5, clearance = true, loose = false }) {
    this.trials++;
    const ps = new PendState(this.ps);
    resetFree(ball, pos, vel);
    const events = [];
    let idx = 0, why = null, firstNet = null, capture = null;
    const sink = (ev) => {
      events.push(ev);
      if (why) return;
      const isNet = ev.mat === 'net';
      if (idx < expect.length) {
        const x = expect[idx];
        if (ev.el === x.el && Math.abs(ev.t - x.t) <= x.tol) idx++;
        else if (ev.el === x.el) why = 'timing';
        else why = 'hit:' + ev.obj.split(':')[0];
      } else if (!isNet && !loose) why = 'after:' + ev.obj.split(':')[0];
    };
    const samples = [];
    const lastT = expect.length ? expect[expect.length - 1].t : k0 * DT + 0.8;
    let crit = -1, air = -1;
    let k = k0, sample0 = -1;
    const kMax = Math.ceil((lastT + maxAfter) / DT);
    for (; k < kMax; k++) {
      if (k % SAMPLE === 0) {
        if (sample0 < 0) sample0 = k / SAMPLE;
        const i = samples.length / 3;
        const isCrit = idx < expect.length || k * DT < lastT + 0.03;
        if (isCrit) crit = i;
        const isAir = firstNet === null;
        if (isAir) air = i;
        if (clearance && this.clashes(k, ball, isCrit, isAir)) { why = 'clash'; break; }
        samples.push(ball.x, ball.y, ball.z);
      }
      stepBall(ball, k, this.world, ps, sink);
      if (why) break;
      if (idx < expect.length && (k + 1) * DT > expect[idx].t + 0.02) { why = 'miss'; break; }
      if (ball.inNet) {
        const net = colliders[ball.netId].net;
        const rho = netRho(net, ball.x, ball.z);
        if (firstNet === null) {
          firstNet = { k, rho, net };
          if (rho > (net.cup ? 0.8 : 0.9)) { why = 'rim'; break; }
          if (idx < expect.length) { why = 'netEarly'; break; }
        }
        if (rho > 0.985) { why = 'escape'; break; }
        const th = polar(net.rc, net.psiDeg, net.yThroat);
        const hd = Math.hypot(ball.x - th[0], ball.z - th[2]);
        if (hd < net.throatR && ball.y - net.yThroat < ball.r + 0.05) { capture = { k: k + 1, net, p: [ball.x, ball.y, ball.z], v: [ball.vx, ball.vy, ball.vz] }; break; }
      } else if (k % 24 === 0) {
        for (let n = 0; n < NETS.length; n++) {
          const net = NETS[n];
          const rho = netRho(net, ball.x, ball.z);
          if (rho > 0.9 && rho < 1.1 && Math.abs(ball.y - net.yRim) < ball.r + 0.018) why = 'rim';
        }
        if (why) break;
      }
      if (ball.y < 0.12) { why = 'floor'; break; }
    }
    if (!why && !capture) why = firstNet ? 'stuck' : 'lost';
    const traj = { s0: sample0, pos: Float32Array.from(samples), crit, air, r: ball.r };
    const ok = !why || (loose && expect.length > 0 && idx >= expect.length);
    return { ok, why, events, traj, ps, capture, firstNet, matched: idx, endK: k };
  }

  commit(res, record) {
    this.ps = res.ps;
    const tr = res.traj;
    this.trajs.push(tr);
    for (let i = 0; i < tr.pos.length / 3; i++) {
      const key = tr.s0 + i;
      let a = this.bins.get(key);
      if (!a) this.bins.set(key, (a = []));
      a.push({ tr, i });
    }
    if (record) {
      record.events = res.events;
      record.capture = { t: res.capture.k * DT, net: res.capture.net.id };
      record.traj = tr;
      if (record.tube >= 0) {
        this.tubeBusy[record.tube].push([record.tL - record.barrelDur - FEED - 0.03, record.tL + 0.10]);
        this.tubeUse[record.tube] = record.tL;
      }
      this.launches.push(record);
    }
  }

  strikeAt(el, u, v, r, t) {
    if (el.pend !== undefined) {
      const s = this.ps.eval(el.pend, t, [0, 0, 0, 0]);
      return el.strike(u, v, r, s[0], s[1]);
    }
    return el.strike(u, v, r);
  }

  candidates(note, el, ball) {
    const P = PARAMS[el.inst];
    const vt = P.lo + (P.hi - P.lo) * note.v;
    const out = [];
    P.strikes.forEach(([u, v], si) => {
      const s = this.strikeAt(el, u, v, ball.r, note.t);
      for (const T of T_LIST) {
        const M = el.inst === 'gong' ? MORTAR.pivot : [0, 0, 0];
        let Mx = M[0], My = M[1], Mz = M[2];
        if (el.inst !== 'gong') { const d = Math.hypot(s.C[0], s.C[2]); Mx = (s.C[0] / d) * 0.52; Mz = (s.C[2] / d) * 0.52; My = 1.64; }
        const vx = (s.C[0] - Mx) / T, vz = (s.C[2] - Mz) / T, vy = (s.C[1] - My) / T - 0.5 * G * T;
        const sp = Math.hypot(vx, vy, vz);
        let vn = -(vx * s.n[0] + vy * s.n[1] + vz * s.n[2]);
        if (el.inst === 'string') vn = sp;
        if (vn < 0.8) continue;
        if (el.inst !== 'string' && vn / sp < 0.34) continue;
        const cost = Math.abs(vn - vt) / vt + 0.45 * Math.abs(T - P.T) + 0.035 * si;
        out.push({ u, v, T, cost, vt, C: s.C, n: s.n });
      }
    });
    out.sort((a, b) => a.cost - b.cost);
    return out;
  }

  launchRecord(tube, kL, a, T, extra) {
    return {
      tube, kL, tL: kL * DT, M: a.M, v0: a.v0, yaw: a.yaw, yawRel: a.yawRel, pitch: a.pitch, speed: a.speed, T,
      barrelDur: tube < 0 ? (2 * MORTAR.barrelL) / a.speed : barrelTime(a.speed), ...extra,
    };
  }

  *attempts(C, tHit, T, ball, heavy) {
    const kL = Math.round((tHit - T) / DT);
    const Tx = tHit - kL * DT;
    if (heavy) {
      const a = this.aim(-1, kL, C, Tx, ball);
      if (a.err < 1e-4) yield { tube: -1, kL, a, T: Tx };
      return;
    }
    const sp = dist(C, [0, 1.6, 0]) / Tx + 2;
    const tubes = this.tubesFor(kL, C, sp);
    let n = 0;
    for (const tube of tubes) {
      const a = this.aim(tube, kL, C, Tx, ball);
      if (a.err > 1e-4 || Math.abs(a.yawRel) > TURRET.yawMax || a.pitch < TURRET.pitchMin || a.pitch > TURRET.pitchMax) continue;
      yield { tube, kL, a, T: Tx };
      if (++n >= 2) break;
    }
  }

  solveSingle(ni) {
    const note = this.score[ni];
    const el = elementByKey.get(note.key);
    const ball = note.heavy ? this.heavy : this.ball;
    const cands = this.candidates(note, el, ball);
    const reasons = {};
    let tried = 0;
    for (const c of cands) {
      for (const at of this.attempts(c.C, note.t, c.T, ball, note.heavy)) {
        tried++;
        const res = this.trial({ ball, k0: at.kL, pos: at.a.M, vel: at.a.v0, expect: [{ el: el.index, t: note.t, tol: 0.0006 }] });
        if (res.ok) {
          this.commit(res, this.launchRecord(at.tube, at.kL, at.a, at.T, { notes: [ni], heavy: !!note.heavy, u: c.u, v: c.v, tried }));
          return true;
        }
        reasons[res.why] = (reasons[res.why] || 0) + 1;
      }
      if (tried > 420) break;
    }
    this.failures.push({ ni, key: note.key, t: note.t, cands: cands.length, reasons });
    return false;
  }

  // Two notes from one ball: Newton iteration on (strike point on the first target, flight time).
  solveChain(ids) {
    const n1 = this.score[ids[0]], n2 = this.score[ids[1]];
    const A = elementByKey.get(n1.key), B = elementByKey.get(n2.key);
    const ball = this.ball;
    const sB = this.strikeAt(B, 0, 0, ball.r, n2.t);
    const reasons = {};
    const probe = (p) => {
      const s = this.strikeAt(A, p[0], p[1], ball.r, n1.t);
      const it = this.attempts(s.C, n1.t, p[2], ball, false).next();
      if (it.done) return null;
      const at = it.value;
      // fly to the first strike, then follow contact-free until the ball meets the second target's plane
      const ps = new PendState(this.ps);
      resetFree(ball, at.a.M, at.a.v0);
      let k = at.kL, touched = false;
      const sink = () => {};
      for (; k < (n1.t + 0.08) / DT; k++) {
        stepBall(ball, k, this.world, ps, sink);
        if (ball.touching.some((T) => T.c.id === A.coll)) touched = true;
        else if (touched) { k++; break; }
      }
      if (!touched) return null;
      const st = [ball.x, ball.y, ball.z, ball.vx, ball.vy, ball.vz];
      const k1 = k;
      let prev = dot(sub(st, sB.P), sB.n) - ball.r;
      for (let t = k1 * DT + 0.004; t < n2.t + 0.5; t += 0.004) {
        const q = freeFlight(this.scratch, st.slice(0, 3), st.slice(3, 6), k1, t);
        const d = dot(sub(q, sB.P), sB.n) - ball.r;
        if (prev > 0 && d <= 0) {
          const tc = t - 0.004 * (d / (d - prev));
          const qc = freeFlight(this.scratch, st.slice(0, 3), st.slice(3, 6), k1, tc);
          const loc = B.local(mad(qc, sB.n, -ball.r));
          return { res: [(tc - n2.t) / 0.02, loc[0] * 0.35, loc[1] * 0.35], tc, loc, at };
        }
        prev = d;
      }
      return null;
    };
    const starts = [];
    for (const T of [0.86, 0.72, 1.0, 0.6, 1.14, 1.28]) for (const u of [0, -0.35, 0.35]) for (const v of [0, -0.35, 0.35]) starts.push([u, v, T]);
    for (let p of starts) {
      let r = probe(p);
      for (let it = 0; it < 14 && r; it++) {
        const err = Math.hypot(...r.res);
        if (Math.abs(r.tc - n2.t) < 0.0004 && Math.hypot(r.loc[0], r.loc[1]) < 0.55) {
          const res = this.trial({ ball, k0: r.at.kL, pos: r.at.a.M, vel: r.at.a.v0, expect: [{ el: A.index, t: n1.t, tol: 0.0006 }, { el: B.index, t: n2.t, tol: 0.0015 }] });
          if (res.ok) {
            this.commit(res, this.launchRecord(r.at.tube, r.at.kL, r.at.a, r.at.T, { notes: ids.slice(), u: p[0], v: p[1], chain: n1.chain }));
            return true;
          }
          reasons[res.why] = (reasons[res.why] || 0) + 1;
          break;
        }
        const J = [], h = [0.01, 0.01, 0.004];
        let bad = false;
        for (let j = 0; j < 3; j++) {
          const q = p.slice(); q[j] += h[j];
          const rq = probe(q);
          if (!rq) { bad = true; break; }
          J.push(rq.res.map((x, i) => (x - r.res[i]) / h[j]));
        }
        if (bad) break;
        const dp = solve3(J, r.res.map((x) => -x));
        if (!dp) break;
        let step = 1, next = null, np = null;
        for (let ls = 0; ls < 5; ls++, step *= 0.5) {
          np = [clamp(p[0] + dp[0] * step, -0.75, 0.75), clamp(p[1] + dp[1] * step, -0.75, 0.75), clamp(p[2] + dp[2] * step, 0.46, 1.42)];
          next = probe(np);
          if (next && Math.hypot(...next.res) < err) break;
          next = null;
        }
        if (!next) break;
        p = np; r = next;
      }
    }
    this.failures.push({ ni: ids[0], key: n1.key + '>' + n2.key, t: n1.t, reasons });
    return false;
  }

  // ------------------------------------------------------------ the staircase
  designStair(ids) {
    const notes = ids.map((i) => this.score[i]);
    const ball = this.ball;
    const kLip = Math.round((notes[0].t - ESCAPE.tauFall) / DT);
    const lipPos = ESCAPE.lip, lipVel = mul(ESCAPE.dir, ESCAPE.vLip);
    const bars = [];
    for (let j = 0; j < notes.length; j++) {
      const tj = notes[j].t;
      const tNext = j + 1 < notes.length ? notes[j + 1].t : tj + (notes[j].t - notes[j - 1].t);
      const W = j + 1 < notes.length ? STAIR.waypoints[j + 1] : STAIR.exit;
      // fly the ball through the bars built so far, stopping just before strike j
      resetFree(ball, lipPos, lipVel);
      const ps = new PendState(this.ps);
      const ks = Math.floor((tj - 0.004) / DT);
      for (let k = kLip; k < ks; k++) stepBall(ball, k, this.world, ps, () => {});
      const st = [ball.x, ball.y, ball.z, ball.vx, ball.vy, ball.vz];
      const C = freeFlight(this.scratch, st.slice(0, 3), st.slice(3, 6), ks, tj);
      const vin = C.slice(3, 6);
      const evaluate = (tx, tz) => {
        const n = norm([tx, 1, tz]);
        const g = stairBarGeom(j, mad(C.slice(0, 3), n, -ball.r), n);
        g.id = 100000; g.lo = [-99, -99, -99]; g.hi = [99, 99, 99];
        const mini = { near: () => [g] };
        const b = this.scratch;
        resetFree(b, st.slice(0, 3), st.slice(3, 6));
        const ke = Math.floor(tNext / DT);
        for (let k = ks; k < ke; k++) stepBall(b, k, mini, ps, () => {});
        const q = freeFlight(this.ball, [b.x, b.y, b.z], [b.vx, b.vy, b.vz], ke, tNext);
        return [q[0] - W[0], q[2] - W[2], q[1], q[4]];
      };
      const T = tNext - tj;
      const want = [(W[0] - C[0]) / T, 1.15, (W[2] - C[2]) / T];
      let g0 = norm(sub(want, vin));
      let p = [g0[0] / g0[1], g0[2] / g0[1]];
      let f = evaluate(p[0], p[1]);
      for (let it = 0; it < 30 && Math.hypot(f[0], f[1]) > 1e-4; it++) {
        const h = 2e-4;
        const fx = evaluate(p[0] + h, p[1]), fz = evaluate(p[0], p[1] + h);
        const a = (fx[0] - f[0]) / h, b2 = (fz[0] - f[0]) / h, c = (fx[1] - f[1]) / h, d = (fz[1] - f[1]) / h;
        const det = a * d - b2 * c;
        if (Math.abs(det) < 1e-9) break;
        let dx = (-f[0] * d + b2 * f[1]) / det, dz = (-a * f[1] + c * f[0]) / det;
        const m = Math.hypot(dx, dz);
        if (m > 0.12) { dx *= 0.12 / m; dz *= 0.12 / m; }
        p = [p[0] + dx, p[1] + dz];
        f = evaluate(p[0], p[1]);
      }
      const n = norm([p[0], 1, p[1]]);
      const S = mad(C.slice(0, 3), n, -ball.r);
      addStairBar(j, S, n);
      this.world.sync();
      linkElements();
      bars.push({ j, S, n, vin: len(vin), vyIn: vin[1], nextY: f[2], nextVy: f[3], miss: Math.hypot(f[0], f[1]) });
    }
    this.stairBars = bars;
    const expect = notes.map((nt, j) => ({ el: elementByKey.get('stair:' + j).index, t: nt.t, tol: 0.0015 }));
    const res = this.trial({ ball, k0: kLip, pos: lipPos, vel: lipVel, expect });
    this.stairResult = { ok: res.ok, why: res.why, matched: res.matched, events: res.events.map((e) => [e.obj, +e.t.toFixed(4), +e.vn.toFixed(2)]) };
    if (!res.ok) this.failures.push({ ni: ids[0], key: 'stair', t: notes[0].t, reasons: { [res.why]: res.matched } });
    else this.commit(res, null);
    return { kLip, tLip: kLip * DT, tRelease: kLip * DT - (2 * ESCAPE.gateDist) / ESCAPE.vLip, lipPos, lipVel, res };
  }

  // A later ball down the same stairs: the bars are static and it leaves the escapement in the identical
  // state, so physics repeats the run exactly a whole number of steps later. It is still proven by a trial.
  replayStair(ids, first, firstIds) {
    const shift = (this.score[ids[0]].t - this.score[firstIds[0]].t) / DT;
    const kShift = Math.round(shift);
    const kLip = first.kLip + kShift;
    const expect = ids.map((i) => ({ el: elementByKey.get(this.score[i].key).index, t: this.score[i].t, tol: 0.0015 }));
    const res = this.trial({ ball: this.ball, k0: kLip, pos: first.lipPos, vel: first.lipVel, expect });
    if (!res.ok) this.failures.push({ ni: ids[0], key: 'stair-repeat', t: this.score[ids[0]].t, reasons: { [res.why]: res.matched } });
    else this.commit(res, null);
    return { kLip, tLip: kLip * DT, tRelease: kLip * DT - (2 * ESCAPE.gateDist) / ESCAPE.vLip, lipPos: first.lipPos, lipVel: first.lipVel, res };
  }

  // Lob the staircase ball into the catch cup early enough to settle against the gate.
  solveCup(ids, stair) {
    const ball = this.ball;
    const reasons = {};
    const th = polar(CUP.rc, CUP.psiDeg, CUP.yThroat);
    for (const lead of [1.5, 1.7, 1.35, 1.9, 2.1]) {
      const tHit = stair.tRelease - lead;
      for (const T of [0.92, 1.0, 0.84, 1.08, 1.16, 0.76]) {
        for (const off of [[0, 0], [0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]]) {
          const C = [th[0] + off[0], th[1] + 0.075, th[2] + off[1]];
          for (const at of this.attempts(C, tHit, T, ball, false)) {
            const res = this.trial({ ball, k0: at.kL, pos: at.a.M, vel: at.a.v0, expect: [] });
            if (res.ok && res.capture.net === CUP && res.capture.k * DT < stair.tRelease - 0.65) {
              this.commit(res, this.launchRecord(at.tube, at.kL, at.a, at.T, { notes: ids.slice(), chain: this.score[ids[0]].chain, stair: { kLip: stair.kLip, tLip: stair.tLip, tRelease: stair.tRelease } }));
              const rec = this.launches[this.launches.length - 1];
              rec.stairEvents = stair.res.events;
              rec.stairCapture = { t: stair.res.capture.k * DT, net: stair.res.capture.net.id };
              return true;
            }
            reasons[res.why || 'late-or-wrong-net'] = (reasons[res.why || 'late-or-wrong-net'] || 0) + 1;
          }
        }
      }
    }
    this.failures.push({ ni: ids[0], key: 'cup', t: stair.tRelease, reasons });
    return false;
  }

  jobs() {
    const jobs = [], chains = new Map();
    this.score.forEach((n, i) => {
      if (n.chain) {
        if (!chains.has(n.chain)) { const j = { t: n.t, ids: [], chain: n.chain }; chains.set(n.chain, j); jobs.push(j); }
        chains.get(n.chain).ids.push(i);
      } else jobs.push({ t: n.t, ids: [i] });
    });
    jobs.sort((a, b) => a.t - b.t);
    return jobs;
  }

  // Generator so the page can stay responsive while it solves.
  *run() {
    const jobs = this.jobs();
    const stairJob = jobs.find((j) => j.chain === 'stair');
    const stair = stairJob ? this.designStair(stairJob.ids) : null;
    // every staircase flight is committed before anything else so later shots keep out of its way
    const runs = new Map(stair ? [['stair', stair]] : []);
    for (const job of jobs) if (job.chain && job.chain !== 'stair' && job.chain.startsWith('stair')) runs.set(job.chain, this.replayStair(job.ids, stair, stairJob.ids));
    let done = 0;
    for (const job of jobs) {
      const run = job.chain ? runs.get(job.chain) : undefined;
      if (run) { if (run.res.ok) this.solveCup(job.ids, run); } else if (job.chain) this.solveChain(job.ids);
      else this.solveSingle(job.ids[0]);
      yield ++done / jobs.length;
    }
    this.launches.sort((a, b) => a.tL - b.tL);
  }
}

function solve3(J, b) {
  // J[j][i] = d res_i / d p_j ; damped normal equations
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], g = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) { A[i][j] = J[i][0] * J[j][0] + J[i][1] * J[j][1] + J[i][2] * J[j][2]; }
    g[i] = J[i][0] * b[0] + J[i][1] * b[1] + J[i][2] * b[2];
    A[i][i] *= 1.001; A[i][i] += 1e-9;
  }
  const det3 = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const D = det3(A);
  if (Math.abs(D) < 1e-14) return null;
  return [0, 1, 2].map((c) => det3(A.map((row, r) => row.map((x, k) => (k === c ? g[r] : x)))) / D);
}
