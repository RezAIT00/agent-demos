// ---- escapement.js : Swiss lever geometry, contact solver, beat dynamics ----
// Everything here is in cage coordinates: balance axis (0,0), pallet arbor
// PAL_AX, escape arbor ESC_AX.  The escape wheel turns clockwise (advance
// "adv" is positive clockwise).  Lever angle phi and balance angle theta are
// counter-clockwise positive.
import { PI, TAU2, DEG, clamp, sat, smooth, dist2, wrapPi } from './math.js';
import { arcPoints, circleLoop, dedupe, ccw, penetration, xformAbout, xform, contourSDF,
  sdCircle, sdCapsule, sdUnion, sdSub, sdSmoothUnion, sdPoly, pointInLoop } from './poly.js';
import { R_LOCK, R_HEEL, D_EP, D_BP, R_PIN, FORK_L, PAL_AX, ESC_AX, BANK, LIFT_HALF, Z_ESCAPE } from './layout.js';

export const BEAT_HZ = 6;           // beats per second (21,600 vph)
export const BAL_HZ = 3;
export const PITCH = TAU2 / Z_ESCAPE;      // 24 deg
export const HALF_PITCH = PITCH / 2;       // 12 deg per beat

// ---- escape wheel (club tooth) ----------------------------------------------
const polarL = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
export const ESC_ROOT = 1.06;
export const ESC_TOOTH = {
  rootLead: [ESC_ROOT, 8.6 * DEG],
  lock: [R_LOCK, 0],
  heel: [R_HEEL, 3.7 * DEG],
  back: [1.33, 6.3 * DEG],
  rootTrail: [ESC_ROOT + 0.02, 11.5 * DEG],
};
export function escapeToothLoop() {
  const t = ESC_TOOTH;
  return [t.rootLead, t.lock, t.heel, t.back, t.rootTrail].map(([r, a]) => polarL(r, a));
}
export function escapeWheelOutline() {
  const out = [];
  const t = ESC_TOOTH;
  for (let i = 0; i < Z_ESCAPE; i++) {
    const a = i * PITCH;
    const put = ([r, aa]) => out.push(polarL(r, a + aa));
    put(t.rootLead);
    // leading face, slightly hollow
    put([(t.rootLead[0] + t.lock[0]) / 2 - 0.035, (t.rootLead[1] + t.lock[1]) / 2 + 0.2 * DEG]);
    put(t.lock);
    put(t.heel);
    put(t.back);
    put(t.rootTrail);
    for (let k = 1; k < 5; k++) put([ESC_ROOT + 0.01, t.rootTrail[1] + (PITCH + t.rootLead[1] - t.rootTrail[1]) * (k / 5)]);
  }
  return out;
}
// tooth i (loop, cage coords) for wheel advance adv (clockwise)
const TOOTH = escapeToothLoop();
export function toothAt(i, adv) { return xform(TOOTH, i * PITCH - adv, ESC_AX[0], ESC_AX[1]); }

// ---- pallet stones ------------------------------------------------------------
// Built from the classical lever-escapement construction: the locking corner K
// and discharge corner D are placed where a tooth corner is at the start and
// end of the impulse on the stone.
export const STONE_PARAMS = {
  entry: { beta: 209.2, delta: 6.6, phiU: 3.2013, phiM: -1.0851, draw: 13.0, len: 0.50 },
  exit: { beta: 149.263, delta: 6.6, phiU: -3.1559, phiM: 2.157, draw: 13.5, len: 0.50 },
};
export function buildStone(p) {
  const E = ESC_AX, P = PAL_AX;
  const world = (beta) => [E[0] + R_LOCK * Math.cos(beta), E[1] + R_LOCK * Math.sin(beta)];
  const toLever = (w, phi) => {
    const c = Math.cos(-phi), s = Math.sin(-phi), x = w[0] - P[0], y = w[1] - P[1];
    return [P[0] + c * x - s * y, P[1] + s * x + c * y];
  };
  const dirLever = (v, phi) => {
    const c = Math.cos(-phi), s = Math.sin(-phi);
    return [c * v[0] - s * v[1], s * v[0] + c * v[1]];
  };
  const face = (beta, draw) => {
    const r = [Math.cos(beta), Math.sin(beta)];
    const v = [Math.sin(beta), -Math.cos(beta)]; // tooth motion (clockwise)
    return [r[0] * Math.cos(draw) + v[0] * Math.sin(draw), r[1] * Math.cos(draw) + v[1] * Math.sin(draw)];
  };
  const bK = p.beta * DEG, bD = (p.beta - p.delta) * DEG;
  const K = toLever(world(bK), p.phiU * DEG);
  const D = toLever(world(bD), p.phiM * DEG);
  const tK = dirLever(face(bK, p.draw * DEG), p.phiU * DEG);
  const tD = dirLever(face(bD, p.draw * DEG), p.phiM * DEG);
  // the two long faces are made parallel (a real stone is a parallel-faced bar)
  let tx = tK[0] + tD[0], ty = tK[1] + tD[1];
  const l = Math.hypot(tx, ty); tx /= l; ty /= l;
  const loop = [K, D, [D[0] + tD[0] * p.len, D[1] + tD[1] * p.len], [K[0] + tK[0] * p.len, K[1] + tK[1] * p.len]];
  return { loop: ccw(loop), K, D, axis: [tx, ty] };
}
export const STONES = { entry: buildStone(STONE_PARAMS.entry), exit: buildStone(STONE_PARAMS.exit) };
export function stoneAt(which, phi, stones = STONES) { return xformAbout(stones[which].loop, phi, PAL_AX); }

// ---- contact ------------------------------------------------------------------
function segInt(p1, p2, q1, q2) {
  const d1 = (q2[0] - q1[0]) * (p1[1] - q1[1]) - (q2[1] - q1[1]) * (p1[0] - q1[0]);
  const d2 = (q2[0] - q1[0]) * (p2[1] - q1[1]) - (q2[1] - q1[1]) * (p2[0] - q1[0]);
  const d3 = (p2[0] - p1[0]) * (q1[1] - p1[1]) - (p2[1] - p1[1]) * (q1[0] - p1[0]);
  const d4 = (p2[0] - p1[0]) * (q2[1] - p1[1]) - (p2[1] - p1[1]) * (q2[0] - p1[0]);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function polysHit(a, b) {
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++)
      if (segInt(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
  return pointInLoop(a[0], b) || pointInLoop(b[0], a);
}
// teeth that can possibly touch a stone (angular window about E)
function nearTeeth(adv) {
  const out = [];
  for (let i = 0; i < Z_ESCAPE; i++) {
    const a = ((i * PITCH - adv) % TAU2 + TAU2) % TAU2;
    if (a > 122 * DEG && a < 232 * DEG) out.push(i);
  }
  return out;
}
export function collides(adv, phi, stones = STONES) {
  const s1 = stoneAt('entry', phi, stones), s2 = stoneAt('exit', phi, stones);
  for (const i of nearTeeth(adv)) {
    const t = toothAt(i, adv);
    const cx = (t[1][0] + t[2][0]) / 2, cy = (t[1][1] + t[2][1]) / 2;
    if (Math.abs(cx - s1[0][0]) < 1.1 && Math.abs(cy - s1[0][1]) < 1.1 && polysHit(t, s1)) return true;
    if (Math.abs(cx - s2[0][0]) < 1.1 && Math.abs(cy - s2[0][1]) < 1.1 && polysHit(t, s2)) return true;
  }
  return false;
}
// quasi-static: from advance `adv`, move to the furthest free position
export function settle(adv, phi, stones = STONES, cap = 16 * DEG) {
  const step = 0.06 * DEG;
  let a = adv;
  if (collides(a, phi, stones)) {
    // pushed back by the stone (draw / recoil)
    let n = 0;
    while (collides(a, phi, stones) && n++ < 400) a -= step;
    let lo = a, hi = a + step;
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (collides(m, phi, stones)) hi = m; else lo = m; }
    return lo;
  }
  while (a - adv < cap && !collides(a + step, phi, stones)) a += step;
  if (a - adv >= cap) return a;
  let lo = a, hi = a + step;
  for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (collides(m, phi, stones)) hi = m; else lo = m; }
  return lo;
}
// the locked rest position on the entry stone with the lever banked at +BANK
export function lockAdvance(stones = STONES) {
  // search one pitch for a position that settles on the entry stone
  let best = null;
  for (let a0 = 0; a0 < PITCH; a0 += 0.5 * DEG) {
    if (collides(a0, BANK, stones)) continue;
    const a = settle(a0, BANK, stones, PITCH + 1 * DEG);
    if (touching(a, BANK, 'entry', stones)) { best = a; break; }
  }
  return best === null ? 0 : ((best % PITCH) + PITCH) % PITCH;
}
export function touching(adv, phi, which, stones = STONES) {
  const s = stoneAt(which, phi, stones);
  for (const i of nearTeeth(adv)) if (polysHit(toothAt(i, adv + 0.05 * DEG), s)) return true;
  return false;
}
// Contact-bound table alpha_c(phi) for a beat starting locked at `start`.
export function beatTable(parity, start, stones = STONES, N = 640) {
  const phi0 = parity === 0 ? BANK : -BANK;
  const adv = new Float64Array(N + 1);
  let a = settle(start, phi0, stones, 2 * DEG);
  for (let i = 0; i <= N; i++) {
    const phi = phi0 + (-2 * phi0) * (i / N);
    a = settle(a, phi, stones);
    adv[i] = a;
  }
  return { parity, phi0, adv, N };
}
export function tableAt(tb, phi) {
  const u = sat((phi - tb.phi0) / (-2 * tb.phi0)) * tb.N;
  const i = Math.min(tb.N - 1, Math.floor(u));
  const f = u - i;
  const a = tb.adv[i], b = tb.adv[i + 1];
  if (b - a > 0.45 * DEG) return a; // the drop is a free flight, not a ramp
  return a + (b - a) * f;
}

let _tables = null;
export function tables() {
  if (_tables) return _tables;
  const a0 = lockAdvance();
  const t0 = beatTable(0, a0);
  const end0 = t0.adv[t0.N];
  const t1 = beatTable(1, end0);
  const end1 = t1.adv[t1.N];
  _tables = { a0: t0.adv[0], t0, t1, beat0: end0 - t0.adv[0], beat1: end1 - t1.adv[0], pair: end1 - t0.adv[0] };
  return _tables;
}

// ---- impulse pin, fork, roller ------------------------------------------------
export const PLAY = 0.22 * DEG;
export const PIN_A = 0.082;                  // impulse pin half width
export const NOTCH_W = PIN_A + FORK_L * Math.sin(PLAY) + 0.006;
export const SAFETY_R = 0.48;
export const GUARD_TIP = D_BP - SAFETY_R - 0.016;   // from pallet arbor
export const pinPhi = (theta) => {
  const x = R_PIN * Math.cos(theta) - D_BP, y = R_PIN * Math.sin(theta);
  return wrapPi(Math.atan2(y, x) - PI);
};
// D-shaped ruby impulse pin at balance angle theta (flat face toward the fork)
export function pinLoop(theta) {
  const pts = [];
  const flat = 0.042;
  const a0 = Math.acos(flat / PIN_A);
  for (let i = 0; i <= 20; i++) {
    const a = a0 + (TAU2 - 2 * a0) * (i / 20);
    pts.push([R_PIN + PIN_A * Math.cos(a), PIN_A * Math.sin(a)]);
  }
  return xform(pts, theta);
}
export function forkRegions() {
  if (forkRegions.cache) return forkRegions.cache;
  const P = PAL_AX;
  const at = (d, off = 0) => [P[0] - d, off];     // d = distance along lever toward balance
  const notchBottom = FORK_L - 0.17;
  const mouth = FORK_L + 0.06;
  const body = sdSmoothUnion(0.16,
    sdCircle(P[0], P[1], 0.34),
    sdCapsule(P, at(1.9), 0.17, 0.105),
    sdCapsule(at(1.9), at(FORK_L - 0.28), 0.105, 0.16),
    sdCapsule(P, [P[0] - 0.9, 0], 0.17, 0.12),
  );
  const head = sdUnion(
    sdCapsule(at(FORK_L - 0.30, 0), at(FORK_L - 0.10, 0), 0.20),
    sdCapsule(at(FORK_L - 0.14, 0.19), at(FORK_L + 0.13, 0.33), 0.085, 0.045),
    sdCapsule(at(FORK_L - 0.14, -0.19), at(FORK_L + 0.13, -0.33), 0.085, 0.045),
  );
  const notch = sdPoly(ccw([
    at(notchBottom, NOTCH_W), at(mouth, NOTCH_W), at(mouth + 0.24, NOTCH_W + 0.18),
    at(mouth + 0.5, NOTCH_W + 0.25), at(mouth + 0.5, -NOTCH_W - 0.25), at(mouth + 0.24, -NOTCH_W - 0.18),
    at(mouth, -NOTCH_W), at(notchBottom, -NOTCH_W),
  ]));
  // pallet arms reach to the outer end of each stone
  const arms = [];
  for (const k of ['entry', 'exit']) {
    const s = STONES[k];
    const mid = [(s.K[0] + s.D[0]) / 2 + s.axis[0] * 0.40, (s.K[1] + s.D[1]) / 2 + s.axis[1] * 0.40];
    const tip = [(s.K[0] + s.D[0]) / 2 + s.axis[0] * 0.30, (s.K[1] + s.D[1]) / 2 + s.axis[1] * 0.30];
    arms.push(sdSmoothUnion(0.12, sdCapsule(P, mid, 0.17, 0.13), sdCapsule(mid, tip, 0.15)));
  }
  const tail = sdCapsule(P, [P[0] + 0.30, 0], 0.15, 0.09);
  const escClear = sdCircle(ESC_AX[0], ESC_AX[1], R_HEEL + 0.075);
  const slots = ['entry', 'exit'].map((k) => sdPoly(stoneSlot(k)));
  const f = sdSub(sdSmoothUnion(0.10, body, head, arms[0], arms[1], tail), notch, escClear, ...slots, sdCircle(P[0], P[1], 0.068));
  const regions = contourSDF(f, [-0.2, -1.5, D_BP + 0.8, 1.5], 0.016, 0.0015);
  forkRegions.cache = regions;
  return regions;
}
export function stoneSlot(which) {
  // slot cut in the pallet frame: stone outline, open toward the wheel
  const l = STONES[which].loop;
  const c = l.reduce((s, p) => [s[0] + p[0] / l.length, s[1] + p[1] / l.length], [0, 0]);
  return ccw(l.map((p) => [c[0] + (p[0] - c[0]) * 1.015, c[1] + (p[1] - c[1]) * 1.015]));
}
// safety roller with passing hollow (balance coordinates at theta = 0)
export function safetyRollerLoop() {
  const f = sdSub(sdCircle(0, 0, SAFETY_R), sdCircle(SAFETY_R + 0.075, 0, 0.205), sdCircle(0, 0, 0.0));
  return contourSDF(f, [-0.6, -0.6, 0.6, 0.6], 0.008, 0.0008)[0][0];
}
export function guardPinLoop() {
  // dart pointing from the fork toward the balance axis
  const P = PAL_AX, w = 0.028;
  return ccw([
    [P[0] - GUARD_TIP, 0], [P[0] - GUARD_TIP + 0.06, -w], [P[0] - FORK_L + 0.30, -w],
    [P[0] - FORK_L + 0.30, w], [P[0] - GUARD_TIP + 0.06, w],
  ]);
}
export const BANK_PIN_R = 0.085;
export const BANK_PIN_D = 1.75;
export function bankingPins() {
  // pins touch the lever exactly at +/- BANK
  const P = PAL_AX;
  const edge = 0.17 + (0.105 - 0.17) * (BANK_PIN_D / 1.9); // lever half width there
  const res = [];
  for (const s of [1, -1]) {
    // lever rotated by s*BANK moves toward -s*y at the balance side
    const off = edge + BANK_PIN_R + 0.004;
    const local = [P[0] - BANK_PIN_D, -s * off];
    res.push(xformAbout([local], s * BANK, P)[0]);
  }
  return res;
}

// ---- balance motion -----------------------------------------------------------
export const amplitudeAt = (tb) => (tb <= 0 ? 90 : 90 + 180 * smooth(tb / 2)) * DEG;
export const thetaBeat = (tb) => amplitudeAt(tb) * Math.sin(TAU2 * BAL_HZ * tb);

// ---- beat dynamics ------------------------------------------------------------
// For beat k (centred on tb = k/6) simulate the wheel under a finite angular
// acceleration against the contact bound: unlock (with recoil), catch, impulse,
// drop, lock.
const HALF_WIN = 1 / 12;
const beatCache = new Map();
export const KAPPA = 4.5 * DEG * 1e6;   // wheel angular acceleration (rad/s^2 of tb)

export function simulateBeat(k) {
  if (beatCache.has(k)) return beatCache.get(k);
  const T = tables();
  const parity = ((k % 2) + 2) % 2;
  const tbl = parity === 0 ? T.t0 : T.t1;
  const dir = parity === 0 ? 1 : -1; // sign of balance velocity
  const tc = k / BEAT_HZ;
  const A = amplitudeAt(tc);
  const w = TAU2 * BAL_HZ;
  // time at which theta reaches value th (relative to beat centre)
  const timeFor = (th) => Math.asin(clamp(th / A, -0.999, 0.999)) / w;
  const tEnter = timeFor(-LIFT_HALF);
  const tExit = timeFor(LIFT_HALF);
  const start = tEnter - 0.0012, end = tExit + 0.0040;
  const dt = 2e-6;
  const n = Math.ceil((end - start) / dt) + 1;
  const advArr = new Float64Array(n), phiArr = new Float64Array(n);
  const base = tbl.adv[0];
  let adv = base, vel = 0;
  let tUnlock = null, tImpulse = null, tDrop = null, tBank = null;
  let wasFree = false;
  let lead = 0;  // 0: pin drives lever, 1: wheel drives lever, lever leads pin
  let phiPrev = parity === 0 ? BANK : -BANK;
  const lockTarget = tbl.adv[tbl.N];
  const startPhi = parity === 0 ? BANK : -BANK;
  for (let i = 0; i < n; i++) {
    const t = start + i * dt;
    // balance angle inside this beat (amplitude of the beat centre)
    const th = dir * A * Math.sin(w * t);
    // pin play: the lever lags while the pin unlocks, leads once the wheel drives
    const pp = pinPhi(th) + dir * PLAY * (1 - 2 * lead);
    let phi = clamp(pp, -BANK, BANK);
    if (t < tEnter) phi = startPhi;
    if (t > tExit) phi = -startPhi;
    // the pin never pulls the lever back
    phi = parity === 0 ? Math.min(phi, phiPrev) : Math.max(phi, phiPrev);
    phiPrev = phi;
    if (tUnlock === null && Math.abs(phi - startPhi) > 0.01 * DEG) tUnlock = t;
    const bound = tableAt(tbl, phi);
    const free = adv + vel * dt + 0.5 * KAPPA * dt * dt;
    if (free >= bound) {
      // in contact: follow the face
      const newVel = (bound - adv) / dt;
      if (wasFree && tImpulse === null && tUnlock !== null && bound > base + 0.05 * DEG && bound < lockTarget - 2.2 * DEG) tImpulse = t;
      wasFree = false;
      adv = bound;
      vel = clamp(newVel, 0, 80);
    } else {
      if (tUnlock !== null && free > base + 0.02 * DEG) wasFree = true;
      vel += KAPPA * dt;
      adv = free;
    }
    if (tImpulse === null && tUnlock !== null && adv > base + 1.2 * DEG) tImpulse = t;
    if (tImpulse !== null) lead = Math.min(1, lead + dt / 0.00025);
    if (tDrop === null && adv >= lockTarget - 0.03 * DEG) tDrop = t;
    if (tBank === null && Math.abs(phi + startPhi) < 0.005 * DEG) tBank = t;
    advArr[i] = adv;
    phiArr[i] = phi;
  }
  const res = {
    k, parity, dir, tc, A, start, end, dt, n,
    adv: advArr, phi: phiArr, base,
    total: advArr[n - 1] - base,
    tUnlock, tImpulse, tDrop, tBank, tEnter, tExit,
  };
  beatCache.set(k, res);
  return res;
}

// Escapement state for "balance clock" tb (seconds).  Valid for tb >= -1/12.
export function escapementAt(tb) {
  const T = tables();
  const k = Math.max(0, Math.floor((tb + HALF_WIN) * BEAT_HZ));
  const b = simulateBeat(k);
  const rel = tb - b.tc;
  const u = (rel - b.start) / b.dt;
  let adv, phi;
  if (u <= 0) { adv = b.adv[0]; phi = b.phi[0]; }
  else if (u >= b.n - 1) { adv = b.adv[b.n - 1]; phi = b.phi[b.n - 1]; }
  else {
    const i = Math.floor(u), f = u - i;
    adv = b.adv[i] + (b.adv[i + 1] - b.adv[i]) * f;
    phi = b.phi[i] + (b.phi[i + 1] - b.phi[i]) * f;
  }
  // total advance: k completed beats of exactly half a pitch
  const local = adv - b.base;
  // distribute the (tiny) table asymmetry so each pair is exactly one pitch
  const scale = HALF_PITCH / b.total;
  const total = k * HALF_PITCH + local * (Math.abs(scale - 1) < 0.06 ? scale : 1);
  return { total, phi, theta: thetaBeat(tb), k, parity: b.parity, beat: b };
}
// quasi-static state while the balance is deflected by the watchmaker's nudge
export function restState(theta) {
  const T = tables();
  const phi = clamp(pinPhi(clamp(theta, -LIFT_HALF, LIFT_HALF)), -BANK, BANK);
  const local = phi >= -BANK ? tableAt(T.t0, phi) - T.t0.adv[0] : 0;
  return { total: local * (HALF_PITCH / T.beat0), phi, theta };
}

// absolute escape wheel rotation (cage frame, CCW positive) from total advance
export const escapeRotation = (total) => -(tables().a0 + total);
