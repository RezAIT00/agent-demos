// The child's performance as pure functions of tau: where the body, hands, fingers and feet
// are. While playing, each pressed fingertip is placed on its key's surface (the same dip the
// instrument draws), so touch and sound share one clock. After the last chord: hands to the
// lap, slide off the bench, turn, bow, sit, lift both hands and play the first note again.
//
// Pure (no three.js): scratch/reveal/contact.mjs runs it in Node to measure the fingertips.
import { add, sub, mul, mad, mix, norm, len, dot, clamp, smoother, smooth, track, frame, toWorld, toLocal, dirToWorld, rotX, rotY, rotZ, matMul, withOrigin, lerp } from './vec.js';
import { FINGERS, handFrame, relaxedTip, hangTip, aimFinger, solveFinger, fingerAxes, mirrorX, REST } from './handrig.js';
import { SOLVED } from './solved.js';

const KEY_TOP = -160;
const TOUCH_BLOW = 45, TOUCH_LETOFF = 1.8, ACCEL = 2.5; // as physics/kinematics.js
const touchTime = (vel) => (ACCEL * (TOUCH_BLOW - TOUCH_LETOFF)) / (vel * 1000) + TOUCH_LETOFF / (vel * 1000);
const Z_PREF = [-15, -34, -40, -37, -27];
const WRIST = { y: KEY_TOP + 44, z: 60 };
const UPPER = 218, FORE = 182;
export const SEAT_Y = -325; // bench top plus the child's cushion
export const EXTENDER = { platformY: -690, padY: -674, x: 92 };
const FLOOR = -870;

/** A 53-bit string hash (cyrb53), to name a question put to the hand search. */
function nameOf(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** record(name, answer): solve every pose afresh and report it (bake.mjs writes solved.js). */
export function createChoreography({ score, layout, kin, record = null }) {
  const keys = layout.keys;
  const T0 = score.tauNextPhrase; // reveal clock: seconds after this are "rel"
  const blacks = keys.filter((k) => !k.white);
  const keyTopAt = (x, z) => {
    for (const k of blacks) if (z < k.zFront + 2 && Math.abs(x - k.x) < k.width / 2 + 2) return k.yTop;
    return KEY_TOP;
  };
  const surfaceY = (note, z, tau) => {
    const k = keys[note - 1];
    return k.yTop - kin.keyDipAt(note, tau) * ((z - k.pivotZ) / (k.zFront - k.pivotZ));
  };

  // ---------------------------------------------------------------- notes per hand
  const HANDS = ['R', 'L'];
  const side = [1, -1];
  const AXES = side.map((m) => [0, 1, 2, 3, 4].map((i) => fingerAxes(i, m)));
  const notes = HANDS.map((h) => score.notes.filter((n) => n.hand === h).map((n) => ({
    ...n, i: n.finger - 1, ts: n.tau - touchTime(n.vel), dx: 0, z: Z_PREF[n.finger - 1],
  })).sort((a, b) => a.tau - b.tau));
  const restX = [0, 1, 2, 3, 4].map((i) => relaxedTip(i, 1)[0]);

  const contact = (n, tau) => [
    keys[n.note - 1].x + kin.shiftAt(tau) + n.dx,
    surfaceY(n.note, n.z, tau) + FINGERS[n.i].r[3],
    n.z,
  ];

  // ---------------------------------------------------------------- one hand pose
  const handVectors = (m, yaw, pitch = -0.05) => {
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fwd = [-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp];
    const up0 = [Math.sin(yaw) * sp, cp, Math.cos(yaw) * sp];
    const x = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const roll = 0.06 * m; // slight pronation: thumb side low
    const up = norm(mad(mul(up0, Math.cos(roll)), x, Math.sin(roll)));
    return { fwd, up };
  };

  let seed = 12345;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // The search's answers depend only on what is asked, so they are looked up in solved.js and
  // searched for only when the score, the keys or the hand have changed since it was written.
  const settings = JSON.stringify([FINGERS, Z_PREF, WRIST, KEY_TOP]);
  const asked = (n) => {
    const k = keys[n.note - 1];
    return [n.note, n.i, k.x, k.yTop, k.pivotZ, k.zFront];
  };
  let searched = 0;
  const times = new Map(); // the same question again may get a different (seeded) answer

  // search the wrist and each new key contact so every held finger reaches comfortably
  function solvePose(h, group, held) {
    const question = nameOf(JSON.stringify([h, group.map(asked), held.map((n) => [...asked(n), n.dx, n.z])]) + settings);
    times.set(question, (times.get(question) ?? 0) + 1);
    const name = `${question}:${times.get(question)}`;
    const known = record ? undefined : SOLVED[name];
    if (known) {
      group.forEach((n, k) => { n.dx = known[4 + 2 * k]; n.z = known[5 + 2 * k]; });
      return { wrist: known.slice(0, 3), yaw: known[3] };
    }
    searched++;
    const m = side[h];
    const shoulderX = m * 122;
    const fixed = held.map((n) => ({ n, dx: n.dx, z: n.z, free: false }));
    const fresh = group.map((n) => ({ n, dx: 0, z: Z_PREF[n.i], free: true }));
    const cons = [...fixed, ...fresh];
    const xNat = cons.reduce((s, c) => s + keys[c.n.note - 1].x - m * restX[c.n.i], 0) / cons.length;
    const yawPref = -0.4 * Math.atan2(xNat - shoulderX, 240);
    const v = [xNat, WRIST.y, WRIST.z, yawPref];
    for (const c of fresh) v.push(c.dx, c.z);
    const step = [10, 4, 9, 0.1];
    for (let k = 0; k < fresh.length; k++) step.push(3, 6);
    const cost = (v) => {
      const [x, y, z, yaw] = v;
      const { fwd, up } = handVectors(m, yaw);
      const H = handFrame({ wrist: [x, y, z], fwd, up });
      let e = 0.02 * (y - WRIST.y) ** 2 + 0.003 * (z - WRIST.z) ** 2 + 30 * (yaw - yawPref) ** 2 + 0.0025 * (x - xNat) ** 2;
      // knuckles stay above the keys
      for (let i = 0; i < 5; i++) {
        const B = toWorld(H, mirrorX(FINGERS[i].base, m));
        e += (i ? 5 : 2) * Math.max(0, KEY_TOP + (i ? 22 : 12) - B[1]) ** 2;
      }
      let q = 4;
      for (const c of cons) {
        const dx = c.free ? clamp(v[q], -8, 8) : c.dx;
        const cz = c.free ? clamp(v[q + 1], -46, -6) : c.z;
        if (c.free) q += 2;
        const f = FINGERS[c.n.i];
        const key = keys[c.n.note - 1];
        const B = toWorld(H, mirrorX(f.base, m));
        const ax = AXES[h][c.n.i];
        const U = dirToWorld(H, ax.U), F = dirToWorld(H, ax.F);
        const reach = f.L[0] + f.L[1] + f.L[2];
        for (const dip of [10, 0]) {
          const C = [key.x + dx, key.yTop - dip * ((cz - key.pivotZ) / (key.zFront - key.pivotZ)) + f.r[3], cz];
          const sol = aimFinger(f, B, C, U, F);
          const D = len(sub(C, B));
          e += (dip ? 1 : 0.4) * (90 * sol.error ** 2 + 0.035 * (D - 0.85 * reach) ** 2);
          if (c.n.i > 0) {
            const tipAngle = sol.a - sol.b * (1 + f.kappa);
            e += (dip ? 1 : 0.4) * (14 * Math.max(0, tipAngle + 0.62) ** 2 + 20 * Math.max(0, -1.75 - tipAngle) ** 2 + 18 * Math.max(0, sol.a - 0.12) ** 2 + 18 * Math.max(0, -0.85 - sol.a) ** 2);
          } else e += 8 * Math.max(0, sol.a - 0.35) ** 2 + 8 * Math.max(0, -0.5 - sol.a) ** 2;
          // keep the finger near its natural direction
          const d = sub(C, B);
          const lx = dot(d, H.x) * m, lf = -dot(d, H.z);
          const natural = c.n.i === 0 ? -0.75 : f.splay;
          const off = Math.abs(Math.atan2(lx, lf) - natural);
          e += (dip ? 1 : 0.4) * (5 * off * off + 140 * Math.max(0, off - (c.n.i === 0 ? 0.6 : 0.4)) ** 2);
        }
        if (c.free) {
          e += 0.06 * dx * dx + 0.5 * (v[q - 2] - dx) ** 2;
          e += 0.012 * (cz - Z_PREF[c.n.i]) ** 2 + 0.5 * (v[q - 1] - cz) ** 2;
        }
      }
      return e;
    };
    let best = cost(v);
    for (let round = 0; round < 7; round++) {
      for (let sweep = 0; sweep < 24; sweep++) {
        let moved = false;
        for (let k = 0; k < v.length; k++) {
          for (const dir of [1, -1]) {
            const old = v[k];
            v[k] = old + dir * step[k];
            const e = cost(v);
            if (e < best - 1e-6) {
              best = e;
              moved = true;
              break;
            }
            v[k] = old;
          }
        }
        if (!moved) break;
      }
      for (let k = 0; k < step.length; k++) step[k] *= 0.55;
      // joint moves, to get out of narrow valleys (seeded, so the same every time)
      for (let trial = 0; trial < 160; trial++) {
        const old = v.slice();
        for (let k = 0; k < v.length; k++) v[k] += (random() - 0.5) * step[k] * 5;
        const e = cost(v);
        if (e < best - 1e-6) best = e;
        else for (let k = 0; k < v.length; k++) v[k] = old[k];
      }
    }
    let q = 4;
    for (const c of fresh) {
      c.n.dx = clamp(v[q], -8, 8);
      c.n.z = clamp(v[q + 1], -46, -6);
      q += 2;
    }
    record?.(name, [v[0], v[1], v[2], v[3], ...fresh.flatMap((f) => [f.n.dx, f.n.z])]);
    return { wrist: [v[0], v[1], v[2]], yaw: v[3] };
  }

  /** How far short of its key the finger of note n would be in this pose. */
  function reachError(h, pose, n) {
    const m = side[h];
    const { fwd, up } = handVectors(m, pose.yaw);
    const H = handFrame({ wrist: pose.wrist, fwd, up });
    const f = FINGERS[n.i], key = keys[n.note - 1], ax = AXES[h][n.i];
    const C = [key.x + n.dx, key.yTop - 10 * ((n.z - key.pivotZ) / (key.zFront - key.pivotZ)) + f.r[3], n.z];
    return aimFinger(f, toWorld(H, mirrorX(f.base, m)), C, dirToWorld(H, ax.U), dirToWorld(H, ax.F)).error;
  }

  // onset groups, one pose each
  const timeline = HANDS.map((_, h) => {
    const list = notes[h];
    const groups = [];
    for (const n of list) {
      const g = groups[groups.length - 1];
      if (g && n.tau - g[0].tau < 0.03) g.push(n);
      else groups.push([n]);
    }
    const out = [];
    for (const g of groups) {
      if (g[0].encore) {
        // the first note again, with exactly the first touch, so the film loops
        const first = out[0];
        g.forEach((n, k) => { const o = groups[0][k]; n.dx = o.dx; n.z = o.z; });
        out.push({ pose: first.pose, arrive: g[0].ts - 0.02, tau: g[0].tau });
        continue;
      }
      const arrive = Math.min(...g.map((n) => n.ts)) - 0.012;
      // keys still down when the next press starts stay under their fingers, if the hand can
      let held = list.filter((n) => n.tau < g[0].tau - 0.03 && n.off > arrive + 0.004 && !g.some((o) => o.i === n.i));
      let pose;
      for (;;) {
        pose = solvePose(h, g, held);
        let worst = null, err = 0.9;
        for (const n of held) {
          const e = reachError(h, pose, n);
          if (e > err) { err = e; worst = n; }
        }
        if (!worst) break;
        worst.release = Math.max(worst.tau + 0.06, arrive);
        held = held.filter((n) => n !== worst);
      }
      out.push({ pose, arrive, tau: g[0].tau, notes: g, keeps: [...g, ...held] });
    }
    return out;
  });
  // the left hand does not play the first note: it waits above its own first keys
  const leftWait = { wrist: add(timeline[1][0].pose.wrist, [6, 16, 4]), yaw: timeline[1][0].pose.yaw };
  timeline[1].unshift({ pose: leftWait, arrive: -10, tau: -10 });
  timeline[1].push({ pose: leftWait, arrive: T0 + 7.5, tau: T0 + 7.5 });

  // travel intervals between poses
  const travel = timeline.map((list, h) => list.map((k, i) => {
    const next = list[i + 1];
    if (!next) return null;
    let depart = Math.max(k.tau + 0.01, next.arrive - 0.42);
    depart = Math.min(depart, next.arrive - 0.09);
    const d = len(sub(next.pose.wrist, k.pose.wrist));
    // before a leap the hand waits for its keys to rise, letting go a little early if it must
    if (d > 45) {
      const leaving = notes[h].filter((n) => n.ts < next.arrive && (n.release ?? n.off) > depart && !(next.keeps ?? []).includes(n) && n.tau < next.tau - 0.03);
      for (const n of leaving) depart = Math.max(depart, Math.min(n.release ?? n.off, next.arrive - 0.045));
      for (const n of leaving) n.release = Math.min(n.release ?? n.off, depart);
    }
    const held = notes[h].some((n) => n.ts < next.arrive && (n.release ?? n.off) > depart);
    return { depart, arrive: next.arrive, arc: held ? 0 : Math.min(18, d * 0.14) };
  }));

  function keyboardPose(h, tau) {
    const list = timeline[h];
    let i = 0;
    while (i < list.length - 1 && tau >= travel[h][i].arrive) i++;
    // i is the pose being left or held; list[i + 1] the next one
    const t = travel[h][i];
    const a = list[i].pose;
    if (!t || tau <= t.depart) return { wrist: a.wrist, yaw: a.yaw };
    const b = list[i + 1].pose;
    const u = smoother(t.depart, t.arrive, tau);
    const wrist = mix(a.wrist, b.wrist, u);
    wrist[1] += t.arc * Math.sin(Math.PI * u);
    return { wrist, yaw: lerp(a.yaw, b.yaw, u) };
  }

  /** Mean wrist x of both hands, averaged over a moment, for the lean of the body. */
  function handCentre(tau) {
    let x = 0, w = 0;
    for (let k = -4; k <= 4; k++) {
      const g = 5 - Math.abs(k);
      x += g * (keyboardPose(0, tau + k * 0.11).wrist[0] + keyboardPose(1, tau + k * 0.11).wrist[0]) / 2;
      w += g;
    }
    return x / w;
  }

  // ---------------------------------------------------------------- the body (rel = tau - T0)
  const SIT = [0, SEAT_Y + 62, 298];
  const STAND = [525, -232, 262];
  const pelvisT = track([[5.75, SIT], [6.1, [80, -258, 306]], [6.5, [330, -236, 300]], [7.05, STAND],
    [8.65, STAND], [9.1, [340, -238, 302]], [9.5, [90, -256, 306]], [9.95, SIT]]);
  const yawT = track([[5.8, 0], [6.3, -0.65], [7.05, -Math.PI / 2], [8.65, -Math.PI / 2], [9.2, -0.8], [9.9, 0]]);
  const bendT = track([[0, 0.13], [4.9, 0.12], [5.35, 0.02], [5.8, 0.1], [6.2, 0.2], [6.85, 0.04], [7.1, 0.06],
    [7.68, 0.7], [8.08, 0.72], [8.6, 0.03], [9.2, 0.16], [9.85, 0.06], [10.35, 0.09], [10.95, 0.15]]);
  // where the head turns and how far it looks down
  const headYawT = track([[4.9, 0], [5.15, -0.1], [5.7, -0.95], [6.1, -0.35], [6.9, 0.12], [7.25, 0.05], [8.2, 0], [8.6, 0.1], [9.3, 0.05], [10.1, 0]]);
  const headDownT = track([[4.9, 0.34], [5.35, 0.02], [5.8, -0.03], [6.2, 0.25], [6.85, 0.02], [7.15, 0.08],
    [7.75, 0.4], [8.12, 0.4], [8.65, -0.02], [9.3, 0.18], [9.9, 0.05], [10.4, 0.3], [10.95, 0.44]]);
  const playingW = (rel) => 1 - smoother(4.9, 5.5, rel) + smoother(9.9, 10.6, rel);

  function body(tau) {
    const rel = tau - T0;
    const seated = 1 - smoother(5.7, 6.4, rel) + smoother(9.1, 9.9, rel);
    const play = clamp(playingW(rel), 0, 1);
    const centre = handCentre(rel > 9 ? 0.2 : tau);
    const pelvis = pelvisT(rel);
    pelvis[0] += centre * 0.2 * seated;
    const breathe = Math.sin((tau * Math.PI * 2) / 3.4);
    const bend = bendT(rel) + 0.008 * breathe;
    const yaw = yawT(rel);
    const roll = -clamp(centre / 1800, -0.09, 0.09) * seated * play;
    // the eyes follow the hands, a little behind the music
    const r = keyboardPose(0, tau + 0.12).wrist[0], l = keyboardPose(1, tau + 0.12).wrist[0];
    const lookX = r * 0.68 + l * 0.32 - pelvis[0];
    const lookYaw = clamp(-Math.atan2(rel > 9 ? keyboardPose(0, 0).wrist[0] - pelvis[0] : lookX, 330) * 0.75, -0.55, 0.55);
    const headYaw = headYawT(rel) + lookYaw * play;
    const headDown = headDownT(rel) + (0.07 + 0.025 * Math.sin(tau * 2.1)) * play * (rel < 5 ? 1 : 0);
    const headRoll = 0.05 * Math.sin(tau * 1.15 + 0.6) * play - 0.07 * smooth(5.3, 5.8, rel) * (1 - smooth(5.9, 6.3, rel));

    const R0 = matMul(matMul(rotY(yaw), rotZ(roll * 0.5)), rotX(-bend * 0.55));
    const pf = withOrigin(R0, pelvis);
    const lumbar = toWorld(pf, [0, 100, 0]);
    const R1 = matMul(matMul(R0, rotX(-bend * 0.27)), rotZ(roll * 0.5));
    const lf = withOrigin(R1, lumbar);
    const chestO = toWorld(lf, [0, 140, 0]);
    const R2 = matMul(R1, rotX(-bend * 0.18));
    const cf = withOrigin(R2, chestO);
    const neck = toWorld(cf, [0, 120, 2]);
    const Rn = matMul(matMul(R2, rotY(headYaw * 0.35)), rotX(-headDown * 0.45));
    const headO = toWorld(withOrigin(Rn, neck), [0, 44, -6]);
    const Rh = matMul(matMul(matMul(R2, rotY(headYaw)), rotX(-headDown)), rotZ(headRoll));
    return {
      rel, play, seated: clamp(seated, 0, 1), yaw, bend, breathe,
      pelvis: pf, lumbar: lf, chest: cf, neck: withOrigin(Rn, neck), head: withOrigin(Rh, headO),
      shoulders: side.map((m) => toWorld(cf, [m * 120, 100, 6])),
      hips: side.map((m) => toWorld(pf, [m * 62, -20, 0])),
      headDown,
    };
  }

  // ---------------------------------------------------------------- hands
  function modeWeights(rel) {
    return {
      lap: smoother(4.93, 5.85, rel) * (1 - smoother(9.92, 10.5, rel)),
      hang: smoother(5.85, 6.75, rel) * (1 - smoother(8.75, 9.75, rel)),
      lift: smoother(8.0, 9.0, rel) * (1 - smoother(10.7, 11.0, rel)),
    };
  }

  function wristPose(h, tau, B) {
    const m = side[h];
    const rel = B.rel;
    const k = keyboardPose(h, tau);
    const w = modeWeights(rel);
    let wrist = add(k.wrist, [0, 58 * w.lift, 16 * w.lift]);
    let { fwd, up } = handVectors(m, k.yaw, -0.05 + 0.1 * w.lift);
    // lifting off the keys at the end of a phrase
    wrist[1] += 3.5 * Math.sin((tau * Math.PI * 2) / 3.4 + h) * (1 - w.lap);
    if (w.lap > 0) {
      const lap = [m * 74 + B.pelvis.o[0] * 0.5, SEAT_Y + 118, 168];
      const lf = handVectors(m, m * 0.35, -0.42);
      const arc = Math.sin(Math.PI * w.lap);
      wrist = mix(wrist, lap, w.lap);
      wrist[1] += 46 * arc;
      wrist[2] += 12 * arc;
      fwd = norm(mix(fwd, lf.fwd, w.lap));
      up = norm(mix(up, norm([m * 0.12, 0.9, -0.42]), w.lap));
    }
    if (w.hang > 0) {
      const S = B.shoulders[h];
      const out = dirToWorld(B.chest, [m, 0, 0]);
      const front = dirToWorld(B.chest, [0, 0, -1]);
      // beside the thigh, in the hips' frame: the arms stay at her sides while the back bends
      const beside = toWorld(B.pelvis, [m * 262, -88, -2]);
      const arm = norm(sub(beside, S));
      const hang = mad(S, arm, 393);
      wrist = mix(wrist, hang, w.hang);
      // swing out round the skirt on the way down from the lap and back
      wrist = mad(wrist, out, 52 * Math.sin(Math.PI * w.hang));
      fwd = norm(mix(fwd, norm(mad(arm, front, 0.1)), w.hang));
      up = norm(mix(up, norm(mad(out, front, 0.12)), w.hang));
    }
    return { wrist, fwd, up, w };
  }

  function fingerTarget(h, i, tau, H, w) {
    const m = side[h];
    const list = notes[h];
    const r = FINGERS[i].r[3];
    const loose = Math.max(w.lap, w.hang);
    let rest = toWorld(H, relaxedTip(i, m, 0.12 * i * loose + 0.12 * w.lap + 0.05 * w.lift, 0));
    if (w.hang > 0) rest = mix(rest, toWorld(H, hangTip(i, m)), w.hang);
    if (loose < 0.999) {
      const floor = keyTopAt(rest[0], rest[2] - r - 2) + r + 4;
      if (rest[2] < 4 && rest[1] < floor) rest[1] = lerp(floor, rest[1], loose);
    }
    let prev = null, next = null;
    for (const n of list) {
      if (n.i !== i) continue;
      if (n.ts <= tau) prev = n;
      else { next = n; break; }
    }
    let target = rest;
    let press = 0; // 1 while the tip must be exactly on a key
    // a finger needed again leaves its key a moment early
    const down = prev ? prev.release ?? prev.off : 0;
    const off = prev && next ? Math.min(down, next.ts - 0.035) : down;
    if (prev) {
      if (tau <= off) {
        target = contact(prev, tau);
        press = 1;
      } else {
        const up = contact(prev, tau);
        up[1] += 12 * smoother(0, 0.075, tau - off);
        target = mix(up, rest, smoother(0.02, 0.2, tau - off));
        press = 1 - smoother(0, 0.03, tau - off);
      }
    }
    if (next) {
      const free = prev ? next.ts - off : 10;
      const Ta = clamp(free, 0.03, next.encore ? 0.3 : 0.24);
      if (tau > next.ts - Ta) {
        const u = smoother(next.ts - Ta, next.ts, tau);
        target = mix(target, contact(next, tau), u);
        target[1] += 10 * Math.sin(Math.PI * u) * Math.min(1, Ta * 6);
        press = Math.max(press, smoother(next.ts - 0.03, next.ts, tau));
      }
    }
    return { target, press };
  }

  function hand(h, tau, B) {
    const m = side[h];
    const p = wristPose(h, tau, B);
    let H = handFrame(p);
    const targets = [], press = [];
    for (let i = 0; i < 5; i++) {
      const f = fingerTarget(h, i, tau, H, p.w);
      targets.push(f.target);
      press.push(f.press);
    }
    // the wrist gives way so a pressing finger is exactly on its key
    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      for (let i = 0; i < 5; i++) {
        if (press[i] < 0.02) continue;
        const f = FINGERS[i], ax = AXES[h][i];
        const sol = solveFinger(f, toWorld(H, mirrorX(f.base, m)), targets[i], dirToWorld(H, ax.U), dirToWorld(H, ax.F));
        if (sol.error < 0.03) continue;
        const k = Math.min(1, press[i] * 1.6) * 1.04;
        p.wrist = mad(p.wrist, sub(targets[i], sol.joints[3]), k);
        H = handFrame(p);
        moved = true;
      }
      if (!moved) break;
    }
    // two-bone arm
    let S = B.shoulders[h];
    let d = sub(p.wrist, S);
    let D = len(d);
    const max = UPPER + FORE - 3;
    if (D > max) {
      S = mad(S, d, (D - max) / D); // the shoulder reaches forward
      d = sub(p.wrist, S);
      D = max;
    }
    const dir = mul(d, 1 / len(d));
    const along = (UPPER * UPPER - FORE * FORE + D * D) / (2 * D);
    const out = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
    const polePlay = dirToWorld(B.chest, [m * 0.62, -0.62, 0.48]);
    const poleHang = dirToWorld(B.chest, [m * 0.8, 0.0, 0.7]);
    const pole = norm(mix(polePlay, poleHang, p.w.hang));
    const side2 = norm(mad(pole, dir, -dot(pole, dir)));
    const elbow = mad(mad(S, dir, along), side2, out);
    return { wrist: p.wrist, fwd: p.fwd, up: p.up, forearm: norm(sub(p.wrist, elbow)), elbow, shoulder: S, targets, press, w: p.w };
  }

  // ---------------------------------------------------------------- feet
  const ANKLE_SIT = [[EXTENDER.x, EXTENDER.platformY + 56, 52], [-EXTENDER.x, EXTENDER.platformY + 56, 52]];
  const standY = FLOOR + 55;
  // right foot (nearer the treble) steps off first
  const footR = track([[5.85, ANKLE_SIT[0]], [6.15, [270, -640, 200]], [6.45, [470, standY, 318]], [8.75, [470, standY, 318]],
    [9.05, [330, -640, 260]], [9.45, [EXTENDER.x, EXTENDER.platformY + 56, 52]]]);
  const footL = track([[6.2, ANKLE_SIT[1]], [6.55, [180, -600, 150]], [6.95, [505, standY, 196]], [8.7, [505, standY, 196]],
    [9.15, [300, -620, 150]], [9.55, [0, -590, 80]], [9.85, ANKLE_SIT[1]]]);
  const footYawT = track([[5.8, 0], [6.5, -1.35], [8.7, -1.35], [9.5, 0]]);

  function feet(tau) {
    const rel = tau - T0;
    const seated = 1 - smoother(5.8, 6.3, rel) + smoother(9.3, 9.85, rel);
    const press = [kin.pedalAt('sustain', tau), kin.pedalAt('soft', tau)];
    const yaw = footYawT(rel);
    return [footR, footL].map((f, k) => {
      const ankle = f(rel);
      // heel on the platform, toe on the pedal: the toe goes down with it
      const pitch = clamp(seated, 0, 1) * (0.13 - 0.1 * press[k]);
      const toe = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
      return { ankle, fwd: toe, seated: clamp(seated, 0, 1), press: press[k] };
    });
  }

  const THIGH = 296, SHIN = 292;
  function leg(k, B, foot) {
    const hip = B.hips[k];
    const d = sub(foot.ankle, hip);
    const D = Math.min(len(d), THIGH + SHIN - 2);
    const dir = norm(d);
    const along = (THIGH * THIGH - SHIN * SHIN + D * D) / (2 * D);
    const out = Math.sqrt(Math.max(0, THIGH * THIGH - along * along));
    const pole = norm(dirToWorld(B.pelvis, [side[k] * 0.06, 0.35, -1]));
    const bend = norm(mad(pole, dir, -dot(pole, dir)));
    return { hip, knee: mad(mad(hip, dir, along), bend, out), ankle: foot.ankle };
  }

  /** Everything at tau. */
  function at(tau) {
    const B = body(tau);
    const F = feet(tau);
    return { body: B, hands: [hand(0, tau, B), hand(1, tau, B)], feet: F, legs: [leg(0, B, F[0]), leg(1, B, F[1])] };
  }

  /** When the finger of note n really leaves its key. */
  const releaseOf = (h, n) => {
    const same = notes[h].find((o) => o.i === n.i && o.ts > n.ts);
    const down = n.release ?? n.off;
    return same ? Math.min(down, same.ts - 0.035) : down;
  };

  return { at, notes, timeline, contact, surfaceY, keyTopAt, releaseOf, T0, searched };
}
