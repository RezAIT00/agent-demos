// ---- kinematics.js : every moving angle is derived from one watch clock ----
import * as THREE from 'three';
import { PI, TAU2, DEG, clamp, sat, smooth, smoother, prog, lerp, polar } from './math.js';
import * as L from './layout.js';
import { gearSet } from './gearset.js';
import * as E from './escapement.js';
import * as TL from './timeline.js';
import { CLICK_PIV, CLICK_BACK } from './parts_plate.js';
import { ratchetOutline, clickOutline, crownOutline, intermediateOutline, windingFaceTeeth } from './parts_plate.js';
import { pointInLoop } from './poly.js';

export const CAGE0 = -143 * DEG;       // cage angle at tau = 0 (frames the slow-motion view)
export const HAND_TIME_T = 57.0;       // the hands read 10:10 at this film time
export const HAND_MIN = -60 * DEG, HAND_HOUR = 55 * DEG;

// ---- mesh solving -----------------------------------------------------------
function segInt(p1, p2, q1, q2) {
  const d1 = (q2[0] - q1[0]) * (p1[1] - q1[1]) - (q2[1] - q1[1]) * (p1[0] - q1[0]);
  const d2 = (q2[0] - q1[0]) * (p2[1] - q1[1]) - (q2[1] - q1[1]) * (p2[0] - q1[0]);
  const d3 = (p2[0] - p1[0]) * (q1[1] - p1[1]) - (p2[1] - p1[1]) * (q1[0] - p1[0]);
  const d4 = (p2[0] - p1[0]) * (q2[1] - p1[1]) - (p2[1] - p1[1]) * (q2[0] - p1[0]);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
// edges of a loop (rotated by a about c) that fall within r of point p
export function nearEdges(loop, a, c, p, r) {
  const cs = Math.cos(a), sn = Math.sin(a), out = [];
  let prev = null, prevIn = false;
  const n = loop.length;
  for (let i = 0; i <= n; i++) {
    const q = loop[i % n];
    const w = [c[0] + cs * q[0] - sn * q[1], c[1] + sn * q[0] + cs * q[1]];
    const inn = Math.abs(w[0] - p[0]) < r && Math.abs(w[1] - p[1]) < r;
    if (prev && (inn || prevIn)) out.push([prev, w]);
    prev = w; prevIn = inn;
  }
  return out;
}
export function edgesCross(A, B) {
  for (const [a, b] of A) for (const [c, d] of B) if (segInt(a, b, c, d)) return true;
  return false;
}
export function meshOverlap(g1, c1, a1, g2, c2, a2, m) {
  const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
  const r1 = Math.hypot(g1[0][0], g1[0][1]);
  const t = (r1 + 0.5 * m) / d;
  const p = [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t];
  const reach = 5.5 * m + 0.2;
  return edgesCross(nearEdges(g1, a1, c1, p, reach), nearEdges(g2, a2, c2, p, reach));
}
// longest free interval of f over [-half, half]; returns [lo, hi]
function freeInterval(hit, half) {
  const N = 240;
  const free = [];
  for (let i = 0; i < N; i++) free.push(!hit(-half + 2 * half * i / N));
  let best = null;
  for (let s = 0; s < N; s++) {
    if (!free[s] || free[(s + N - 1) % N]) continue;
    let len = 0;
    while (len < N && free[(s + len) % N]) len++;
    if (!best || len > best.len) best = { s, len };
  }
  if (!best) return null;
  const step = 2 * half / N;
  let lo = -half + best.s * step, hi = lo + (best.len - 1) * step;
  for (let k = 0; k < 12; k++) { const m = lo - step / (2 << k); if (!hit(m)) lo = m; }
  for (let k = 0; k < 12; k++) { const m = hi + step / (2 << k); if (!hit(m)) hi = m; }
  return [lo, hi];
}
export const meshReport = {};
// solve the angle of gear U given gear K (known).  pick in [0,1]: 0 = low end
function solveMesh(name, u, cu, zu, k, ck, zk, ak, m, pick) {
  const beta = Math.atan2(ck[1] - cu[1], ck[0] - cu[0]);        // from U toward K
  const back = beta + PI;                                       // from K toward U
  // K tooth centred toward U when ak = back ; then U must present a space
  const guess = beta + PI / zu - (ak - back) * zk / zu;
  const hit = (d) => meshOverlap(u, cu, guess + d, k, ck, ak, m);
  const iv = freeInterval(hit, PI / zu);
  if (!iv) { meshReport[name] = { solved: false }; return guess; }
  const [lo, hi] = iv;
  meshReport[name] = { solved: true, backlashDeg: (hi - lo) / DEG };
  return guess + lo + (hi - lo) * pick;
}

// ---- static phases ------------------------------------------------------------
let PH = null;
export function phases() {
  if (PH) return PH;
  const G = gearSet();
  const P = {};
  P.cage = CAGE0;
  // each driver is pushed to the leading side of its backlash (as under load)
  P.third = solveMesh('third wheel / tourbillon pinion', G.thirdWheel, L.THIRD, L.Z_TWHEEL, G.cagePinion, L.TOURB, L.Z_CAGEPIN, P.cage, L.M3, 0.82);
  P.centre = solveMesh('centre wheel / third pinion', G.centreWheel, L.CENTRE, L.Z_CWHEEL, G.thirdPinion, L.THIRD, L.Z_TPIN, P.third, L.M2, 0.18);
  P.barrel = solveMesh('barrel / centre pinion', G.barrel, L.BARREL, L.Z_BARREL, G.centrePinion, L.CENTRE, L.Z_CPIN, P.centre, L.M1, 0.82);
  // escape pinion against the fixed wheel, in the cage frame (offset on arbor)
  const escRot0 = E.escapeRotation(0);
  const pinAng = solveMesh('fixed wheel / escape pinion', G.escapePinion, L.ESC_AX, L.Z_ESCPIN, G.fixedWheel, [0, 0], L.Z_FIXED, -P.cage, L.M4, 0.18);
  P.escPinionOffset = pinAng - escRot0;
  // motion works
  P.cannon = 0;
  P.minute = solveMesh('cannon pinion / minute wheel', G.minuteWheel, L.MINW, L.Z_MINW, G.cannon, L.CENTRE, L.Z_CANNON, P.cannon, L.MW_A, 0.18);
  P.hour = solveMesh('minute pinion / hour wheel', G.hourWheel, L.CENTRE, L.Z_HOURW, G.minutePinion, L.MINW, L.Z_MINPIN, P.minute, L.MW_B, 0.18);
  P.setw1 = solveMesh('minute wheel / setting wheel', G.setw1, L.SETW1, L.Z_SETW, G.minuteWheel, L.MINW, L.Z_MINW, P.minute, L.MW_A, 0.5);
  P.setw2 = solveMesh('setting wheel / intermediate', G.setw2, L.SETW2, L.Z_SETW, G.setw1, L.SETW1, L.Z_SETW, P.setw1, L.MW_A, 0.5);
  // click against ratchet: lift table over one tooth
  const ro = ratchetOutline();
  const cl = clickOutline()[0];
  const B = L.BARREL, Cp = CLICK_PIV;
  // nose = click point closest to the barrel axis
  let nose = cl[0], nd = 1e9;
  for (const q of cl) { const d = Math.hypot(q[0] + Cp[0] - B[0], q[1] + Cp[1] - B[1]); if (d < nd) { nd = d; nose = q; } }
  const distAfter = (a) => { const c = Math.cos(a), s = Math.sin(a); return Math.hypot(c * nose[0] - s * nose[1] + Cp[0] - B[0], s * nose[0] + c * nose[1] + Cp[1] - B[1]); };
  const liftSign = distAfter(0.02) > distAfter(-0.02) ? 1 : -1;
  const npw = [nose[0] + Cp[0], nose[1] + Cp[1]];
  const hitC = (lam, R) => edgesCross(nearEdges(cl, liftSign * lam, Cp, npw, 0.8), nearEdges(ro, R, B, npw, 0.8));
  const N = 360;
  const tooth = TL.TOOTH_RAT;
  const lift = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const R = tooth * i / N;
    let lam = 12 * DEG;
    while (lam > -5 * DEG && !hitC(lam - 0.25 * DEG, R)) lam -= 0.25 * DEG;
    let lo = lam - 0.25 * DEG, hi = lam;
    for (let k = 0; k < 10; k++) { const mid = (lo + hi) / 2; if (hitC(mid, R)) lo = mid; else hi = mid; }
    lift[i] = hi;
  }
  let drop = 0, jump = 0;
  for (let i = 0; i < N; i++) { const d = lift[(i + N - 1) % N] - lift[i]; if (d > jump) { jump = d; drop = i; } }
  P.liftTable = lift; P.liftSign = liftSign; P.liftJump = jump; P.nose = nose;
  P.ratchet = tooth * drop / N + TL.WIND_OFFSET + 1e-5;
  const io = intermediateOutline();
  P.intw = solveMesh('intermediate wheel / ratchet', io, L.INTW, L.Z_INTW, ro, B, L.Z_RATCHET, P.ratchet, L.M_RAT, 0.18);
  P.crown = solveMesh('crown wheel / intermediate', crownOutline(), L.CROWNW, L.Z_CROWNW, io, L.INTW, L.Z_INTW, P.intw, L.M_RAT, 0.18);
  // contrate mesh: set the winding pinion's face teeth into the crown wheel
  {
    const co = crownOutline();
    const teeth = windingFaceTeeth();
    const pts = [];
    for (const t of teeth) for (let i = 0; i < t.length; i++) {
      const a = t[i], b = t[(i + 1) % t.length];
      for (let k = 0; k < 10; k++) pts.push([a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8]);
    }
    const hits = (psi, crown, spin) => {
      const c = Math.cos(-crown), s = Math.sin(-crown);
      let n = 0;
      for (const [u, v] of pts) {
        // local (u,v) -> after rotY: y = v, z = -u ; then roll about the stem
        const cu = Math.cos(psi), su = Math.sin(psi);
        const lu = cu * u - su * v, lv = su * u + cu * v;
        const y0 = lv, z0 = -lu;
        const y = Math.cos(spin) * y0 - Math.sin(spin) * z0;
        const z = L.STEM_Z + Math.sin(spin) * y0 + Math.cos(spin) * z0;
        if (z < L.Z.ratchet[0] || z > L.Z.ratchet[1]) continue;
        for (const x of [15.63, 15.72, 15.80, 15.86]) {
          const dx = x - L.CROWNW[0], dy = y - L.CROWNW[1];
          if (pointInLoop([c * dx - s * dy, s * dx + c * dy], co)) n++;
        }
      }
      return n;
    };
    let best = null;
    const per = TAU2 / L.Z_WINDPIN;
    for (let i = 0; i < 60; i++) {
      const psi = per * i / 60;
      let total = 0;
      for (let j = 0; j < 20; j++) {
        const dc = TAU2 / L.Z_CROWNW * j / 20;
        total += hits(psi, P.crown + dc, -dc * L.Z_CROWNW / L.Z_WINDPIN);
      }
      if (!best || total < best.total) best = { psi, total };
    }
    P.windPinion = best.psi;
    meshReport['winding pinion / crown wheel (contrate)'] = { solved: true, interferingSamples: best.total };
  }
  P.winding = 0;
  PH = P;
  return P;
}
export function clickLift(R) {
  const P = phases();
  const N = P.liftTable.length;
  let u = (R / TL.TOOTH_RAT) % 1; if (u < 0) u += 1;
  const x = u * N, i = Math.floor(x) % N, j = (i + 1) % N, f = x - Math.floor(x);
  const a = P.liftTable[i], b = P.liftTable[j];
  if (a - b > 0.5 * DEG) return a;
  return lerp(a, b, f);
}

// ratchet position including the slack taken up between winding strokes
export function ratchetAngle(t) {
  const P = phases();
  const back = TL.WIND_OFFSET - 0.04 * TL.TOOTH_RAT;
  let settle = 0;
  const S = TL.WIND_STROKES;
  for (let i = 0; i < S.length; i++) {
    const next = i + 1 < S.length ? S[i + 1].t0 : 1e9;
    if (t >= S[i].t1 && t < next + 0.07) {
      const down = smooth(prog(t, S[i].t1 + 0.015, S[i].t1 + 0.075));
      const up = smooth(prog(t, next, next + 0.07));
      settle = -back * down * (1 - up);
    }
  }
  return P.ratchet + TL.windingAngle(t) + settle;
}

// ---- the watch state at film time t ------------------------------------------
export function balanceClock(t) { return t >= TL.T_FIRST ? TL.tau(t) : t - TL.T_FIRST; }

export function escState(t) {
  if (t < TL.NUDGE_RELEASE) return E.restState(TL.nudgeTheta(t));
  return E.escapementAt(balanceClock(t));
}

const HAND_REF = () => E.escapementAt(TL.tau(HAND_TIME_T)).total;

// every angle of the going train and motion works as a function of the escape
// wheel's total advance (the single source of motion)
export function trainAngles(total) {
  const P = phases();
  const cageD = -total / 12;
  const cage = P.cage + cageD;
  const third = P.third - cageD * L.Z_CAGEPIN / L.Z_TWHEEL;
  const centre = P.centre - (third - P.third) * L.Z_TPIN / L.Z_CWHEEL;
  const barrel = P.barrel - (centre - P.centre) * L.Z_CPIN / L.Z_BARREL;
  const dc = centre - P.centre;
  const cannon = P.cannon + dc;
  const minute = P.minute - dc * L.Z_CANNON / L.Z_MINW;
  const hour = P.hour - (minute - P.minute) * L.Z_MINPIN / L.Z_HOURW;
  const setw1 = P.setw1 - (minute - P.minute) * L.Z_MINW / L.Z_SETW;
  const setw2 = P.setw2 - (setw1 - P.setw1);
  return { cage, third, centre, barrel, cannon, minute, hour, setw1, setw2, esc: E.escapeRotation(total) };
}
export function windingAngles(R) {
  const P = phases();
  const intw = P.intw - (R - P.ratchet) * L.Z_RATCHET / L.Z_INTW;
  const crown = P.crown - (intw - P.intw) * L.Z_INTW / L.Z_CROWNW;
  return { intw, crown, winding: -(crown - P.crown) * L.Z_CROWNW / L.Z_WINDPIN };
}

export function state(t) {
  const P = phases();
  const s = escState(t);
  const A = trainAngles(s.total);
  const R = ratchetAngle(t);
  const W = windingAngles(R);
  const seated = t >= 14.95;
  const click = P.liftSign * (seated ? clickLift(R) : clickLift(P.ratchet));
  const wTot = TL.windingAngle(TL.WIND_STROKES[1].t1);
  const springW = 0.55 * TL.windingAngle(t) / wTot;
  const springFrac = smoother(prog(t, 9.15, 10.75));
  return {
    t, total: s.total, theta: s.theta, phi: s.phi, ...A,
    arbor: R, ratchet: R, ...W, click, springW, springFrac,
  };
}
export function handOffsets() {
  // fixed rotations of the hands on their tubes so that they read 10:10
  const A = trainAngles(HAND_REF());
  return { minute: HAND_MIN - A.cannon, hour: HAND_HOUR - A.hour };
}

// ---- group frames -----------------------------------------------------------
const rz = (x, y, a, z = 0) => { const m = new THREE.Matrix4().makeRotationZ(a); m.setPosition(x, y, z); return m; };
export const CAGE_GROUPS = new Set(['cage', 'balance', 'fork', 'escape']);
export function groupMatrices(st) {
  const cage = rz(L.TOURB[0], L.TOURB[1], st.cage);
  const stem = new THREE.Matrix4().makeRotationX(st.winding);
  stem.setPosition(0, 0, L.STEM_Z);
  return {
    world: new THREE.Matrix4(),
    barrel: rz(L.BARREL[0], L.BARREL[1], st.barrel),
    arbor: rz(L.BARREL[0], L.BARREL[1], st.arbor),
    ratchet: rz(L.BARREL[0], L.BARREL[1], st.ratchet),
    centre: rz(0, 0, st.centre),
    third: rz(L.THIRD[0], L.THIRD[1], st.third),
    cagepin: rz(L.TOURB[0], L.TOURB[1], st.cage),
    cage,
    balance: cage.clone().multiply(rz(0, 0, st.theta)),
    fork: cage.clone().multiply(rz(L.PAL_AX[0], L.PAL_AX[1], st.phi)),
    escape: cage.clone().multiply(rz(L.ESC_AX[0], L.ESC_AX[1], st.esc)),
    crown: rz(L.CROWNW[0], L.CROWNW[1], st.crown),
    intw: rz(L.INTW[0], L.INTW[1], st.intw),
    click: rz(CLICK_PIV[0], CLICK_PIV[1], st.click),
    winding: stem, stem,
    cannon: rz(0, 0, st.cannon),
    minute: rz(L.MINW[0], L.MINW[1], st.minute),
    hour: rz(0, 0, st.hour),
    setw1: rz(L.SETW1[0], L.SETW1[1], st.setw1),
    setw2: rz(L.SETW2[0], L.SETW2[1], st.setw2),
  };
}

// ---- assembly motion ------------------------------------------------------------
// approach: fast from far outside, decelerating into the seat
// distance to go (as a fraction of the stated travel): quick entry, long soft landing
const approach = (u) => 0.78 * Math.pow(1 - u, 3) + 0.22 * Math.pow(1 - u, 9);
const settleBounce = (dt) => (dt > 0 && dt < 0.32 ? 0.035 * Math.exp(-dt * 16) * Math.abs(Math.sin(dt * 34)) : 0);

// returns {vis, off:[x,y,z], spin}
export function assemblyAt(part, t) {
  const a = part.asm;
  if (!a) return { vis: true, off: [0, 0, 0], spin: 0 };
  if (t < a.t0) return { vis: false, off: [a.from ? a.from[0] : 0, a.from ? a.from[1] : 0, a.from ? a.from[2] : 0], spin: 0 };
  if (a.keys) {
    const K = a.keys;
    if (t >= K[K.length - 1][0]) return { vis: true, off: K[K.length - 1][1], spin: 0 };
    let i = 0; while (i + 2 < K.length && t >= K[i + 1][0]) i++;
    const u = smoother(prog(t, K[i][0], K[i + 1][0]));
    return { vis: true, off: [0, 1, 2].map((k) => lerp(K[i][1][k], K[i + 1][1][k], u)), spin: 0 };
  }
  const from = a.from;
  const len = Math.hypot(...from) || 1;
  const dir = from.map((v) => v / len);
  const u = prog(t, a.t0, a.t1);
  let dist = 0, spin = 0;
  if (a.screw) {
    const { pitch, len: sl, hand } = a.screw;
    const engage = Math.min(sl * 0.92, 1.4);
    const split = 0.42;
    if (u < split) {
      const v = u / split;
      dist = engage + (len - engage) * approach(v);
      spin = engage / pitch * TAU2 * hand;
    } else {
      const v = (u - split) / (1 - split);
      const e = v < 0.8 ? v * 1.1 : 0.88 + 0.12 * (1 - Math.pow(1 - (v - 0.8) / 0.2, 2)); // snug stop
      dist = engage * (1 - Math.min(1, e));
      spin = dist / pitch * TAU2 * hand;
    }
  } else if (a.press) {
    if (u < 0.55) dist = 0.30 + (len - 0.30) * approach(u / 0.55);
    else { const v = (u - 0.55) / 0.45; dist = 0.30 * (1 - smoother(v)); }
  } else if (a.coil) {
    dist = 0;
  } else {
    dist = len * approach(u);
    if (t > a.t1) dist = settleBounce(t - a.t1);
  }
  return { vis: true, off: dir.map((d) => d * dist), spin };
}

// world matrix of a part (null when not yet present)
export function partMatrix(part, t, groups, reg, out = new THREE.Matrix4()) {
  const a = assemblyAt(part, t);
  if (!a.vis) return null;
  out.copy(groups[part.group]);
  const tmp = new THREE.Matrix4();
  if (part.asm && part.asm.local) {
    if (part.asm.follow) {
      const f = reg.get(part.asm.follow);
      const fa = assemblyAt(f, t);
      out.multiply(tmp.makeTranslation(...fa.off));
    }
    out.multiply(part.place);
    out.multiply(tmp.makeTranslation(...a.off));
  } else {
    out.multiply(tmp.makeTranslation(...a.off));
    out.multiply(part.place);
  }
  if (a.spin) out.multiply(tmp.makeRotationZ(a.spin));
  return out;
}

// one-time adjustments that depend on solved phases
export function applyPhases(reg) {
  if (reg.phased) return;
  reg.phased = true;
  const P = phases();
  const esc = reg.get('escape.pinion');
  esc.place = new THREE.Matrix4().makeRotationZ(P.escPinionOffset).premultiply(esc.place);
  const H = handOffsets();
  const wp = reg.get('winding.pinion');
  wp.place = wp.place.clone().multiply(new THREE.Matrix4().makeRotationZ(P.windPinion));
  const mh = reg.get('hand.minute'), hh = reg.get('hand.hour');
  if (mh) mh.place = mh.place.clone().multiply(new THREE.Matrix4().makeRotationZ(H.minute));
  if (hh) hh.place = hh.place.clone().multiply(new THREE.Matrix4().makeRotationZ(H.hour));
  // the winding stem is withdrawn to case the movement, then re-inserted
  const stem = reg.get('stem');
  stem.asm = { t0: 15.25, t1: 16.0, keys: [[15.25, [9, 0, 0]], [15.95, [0, 0, 0]], [53.75, [0, 0, 0]], [54.40, [11, 0, 0]], [56.15, [11, 0, 0]], [56.85, [0, 0, 0]]] };
  const crown = reg.get('case.crown');
  // the crown is screwed onto the withdrawn stem, then both go home together
  if (crown) crown.asm = { t0: 54.55, t1: 56.85, keys: [[54.55, [24, 0, 0]], [55.30, [11, 0, 0]], [56.15, [11, 0, 0]], [56.85, [0, 0, 0]]] };
}

// balance-spring end positions for the click spring flex
export function clickDisplacement(click) {
  // movement of the back of the click where the spring blade rests
  const Cp = CLICK_PIV;
  const q = CLICK_BACK;
  const x = q[0] - Cp[0], y = q[1] - Cp[1];
  const P = phases();
  const a0 = P.liftSign * clickLift(P.ratchet);
  const d = click - a0;
  return [-y * d, x * d];
}
