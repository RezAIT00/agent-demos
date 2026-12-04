// ---------------------------------------------------------------------------
// world.js — the battle: fleets, trajectories, weapons and every event on the
// 60 s timeline. Everything is a pure function of time (or pre-simulated once
// at start-up with a fixed step from seeded state), so renderAt(t) is exact.
// Fleet sector: metres around planet-centric (0, 6500, 168000) km.
// ---------------------------------------------------------------------------
const FLEET_KM = V3(0, 6500, 168000);
const CHASE_KM = V3(-3000, 0.12, 165000);
const SHOT_T = [0, 4.5, 9, 13.5, 18, 21, 24, 34, 38, 43, 47, 50, 56, 60];
const shotIndex = (t) => {
  let i = 0;
  while (i < 12 && t >= SHOT_T[i + 1] - 1e-6) i++;
  return i;
};

// the battle axis is yawed so the star models the ships from the camera side
const BATTLE_YAW = 38 * DEG;
const BL_Q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), BATTLE_YAW);
const BL = (x, y, z) => V3(x, y, z).applyQuaternion(BL_Q);
const shipQ = (yaw = 0, pitch = 0, roll = 0) => BL_Q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, yaw * DEG, pitch * DEG, 'YZX')));
const AXIS = BL(1, 0, 0), SIDE = BL(0, 0, 1);
const toWorld = (xf, local, out = V3()) => out.copy(local).applyQuaternion(xf.q).add(xf.p);
const dirWorld = (xf, local, out = V3()) => out.copy(local).applyQuaternion(xf.q);

// bullet time: sim time slows to 5% inside shot 8
const BT = (() => {
  const rate = (t) => {
    if (t < 34.5 || t >= 37.62) return 1;
    if (t < 35.0) return lerp(1, 0.05, smoother(34.5, 35.0, t));
    if (t < 37.36) return 0.05;
    return lerp(0.05, 1.15, smoother(37.36, 37.62, t));
  };
  const table = [];
  let s = 34;
  for (let i = 0; i <= 4000; i++) {
    table.push(s);
    s += rate(34 + i * 0.001 + 0.0005) * 0.001;
  }
  return {
    rate: (t) => (t < 34 || t >= 38 ? 1 : rate(t)),
    sim(t) {
      if (t < 34 || t >= 38) return t;
      const x = (t - 34) * 1000, i = Math.min(3999, Math.floor(x));
      return lerp(table[i], table[i + 1], x - i);
    },
  };
})();

// ------------------------------- trajectories --------------------------------
const DREAD_Q = shipQ(0);
function dreadXf(t) {
  return { p: BL(30 * (t - 9), 0, 0), q: DREAD_Q };
}
const ESCORT_OFF = [[300, 380, 650], [-500, -420, -700], [900, -250, 800], [-1300, 450, -350], [1400, 520, -650]];
const ESCORT_ROLL = [0, 0, 0, 0, 0];
function escortXf(i, t) {
  const o = ESCORT_OFF[i];
  const w = Math.sin(t * 0.21 + i * 2.1) * 6;
  // for Lightfall the lead escort has broken away, so it never lines up with the flagship's tower
  const away = (i === 0 || i === 3) && t >= 50 ? 1 : 0;
  return { p: BL(o[0] + 30 * (t - 9) - (i === 3 ? 3900 : 5200) * away, o[1] + w - 900 * away, o[2]), q: shipQ(0, 0, ESCORT_ROLL[i]) };
}
const ARK_Q = shipQ(180);
const ARRIVE_ARK = 10.35;
function arkXf(t) {
  const w = clamp((t - ARRIVE_ARK) / 0.55);
  const k = clamp((t - 16) / 31);
  const p = BL(lerp(5600, 5200, k) + Math.pow(1 - w, 3) * 2400, lerp(120, 60, k), lerp(-300, 0, k));
  // she arrives three-quarter on, showing the spiral, then swings her prow to bear
  const swing = 1 - smoother(13.2, 17.6, t);
  const q = swing > 0 ? shipQ(180 - 56 * swing, 0, -7 * swing) : ARK_Q;
  return { p, q, scale: 0.04 + 0.96 * easeOut(w), unfold: smoother(ARRIVE_ARK + 0.1, ARRIVE_ARK + 2.2, t) };
}
const LANCER_OFF = [[4300, 500, 400], [4700, -350, -900], [4000, -150, 900], [5000, 600, -700], [5900, -500, 600], [4400, 100, -1300]];
const lancerArrive = (i) => 10.9 + [0, 0.42, 0.2, 0.66, 0.86, 1.02][i];
function lancerXf(i, t) {
  const o = LANCER_OFF[i];
  const ta = lancerArrive(i);
  const w = clamp((t - ta) / 0.38);
  const adv = -18 * Math.max(0, t - 13);
  const p = BL(o[0] + adv + Math.pow(1 - w, 3) * 1600, o[1] + Math.sin(t * 0.3 + i) * 5, o[2]);
  const q = shipQ(180 + (i % 3 - 1) * 5, Math.sin(i * 2.2) * 3);
  return { p, q, scale: 0.05 + 0.95 * easeOut(w), unfold: smoother(ta, ta + 1.4, t), arrived: t >= ta };
}

// Glaives: loose squadrons that advance on the Kharr line
const GLAIVE_PLAN = (() => {
  const rng = makeRng(0x61a);
  const list = [];
  for (let i = 0; i < 36; i++) {
    const sq = Math.floor(i / 6);
    const base = [[3300, 300, 650], [3700, -380, 100], [3000, 120, -750], [4300, 420, -200], [3500, -120, 1000], [2800, 380, 150]][sq];
    const p = V3(base[0] + (i % 6) * 55 + rng.range(-30, 30), base[1] + ((i % 3) - 1) * 40 + rng.range(-16, 16), base[2] + (Math.floor((i % 6) / 3) - 0.5) * 120 + rng.range(-30, 30));
    const v = V3(-rng.range(70, 150) - sq * 8, rng.range(-12, 12) - (base[1] > 0 ? 8 : -8), rng.range(-18, 18));
    list.push({ p, v, ta: 11.25 + i * 0.047 + rng.range(0, 0.08), phase: rng.f() * TAU, amp: rng.range(8, 30), w: rng.range(0.5, 1.1), dieAt: 1e9 });
  }
  list[5].dieAt = 16.4;
  list[14].dieAt = 17.3;
  list[22].dieAt = 29;
  list[31].dieAt = 44.5;
  return list;
})();
function glaivePos(i, t, out = V3()) {
  const g = GLAIVE_PLAN[i];
  const d = Math.max(0, t - 12);
  const x = g.p.x + g.v.x * d * (d > 14 ? 14 / d + 0.25 * (1 - 14 / d) : 1);
  const y = g.p.y + g.v.y * Math.min(d, 18) + Math.sin(t * g.w + g.phase) * g.amp;
  const z = g.p.z + g.v.z * Math.min(d, 18) + Math.cos(t * g.w * 0.8 + g.phase) * g.amp;
  return out.copy(BL(x, y, z));
}
function glaiveXf(i, t) {
  const p = glaivePos(i, t);
  const v = glaivePos(i, t + 0.1).sub(glaivePos(i, t - 0.1)).multiplyScalar(5);
  const a = glaivePos(i, t + 0.4).add(glaivePos(i, t - 0.4)).sub(p.clone().multiplyScalar(2)).multiplyScalar(1 / 0.16);
  const q = quatLook(v.lengthSq() > 1 ? v : BL(-1, 0, 0), V3(0, 1, 0).addScaledVector(a, 1 / 40));
  const ta = GLAIVE_PLAN[i].ta;
  const w = clamp((t - ta) / 0.2);
  if (w < 1) p.add(BL(Math.pow(1 - w, 3) * 700, 0, 0));
  return { p, q, scale: 0.1 + 0.9 * easeOut(w), arrived: t >= ta && t < GLAIVE_PLAN[i].dieAt };
}

// Talons: two launched from the starboard bay (shot 6), the rest on patrol
const TALON_COUNT = 18;
const LAUNCH_T = [21.25, 21.75, 22.25, 22.7];
const TALON_PLAN = (() => {
  const rng = makeRng(0x7a1);
  const list = [];
  for (let i = 0; i < TALON_COUNT; i++) {
    const sq = Math.floor((i - 4) / 4);
    const base = [[900, 220, 420], [1300, -260, -180], [700, 420, -420], [1500, 80, 560]][Math.max(0, sq) % 4];
    list.push({
      p: V3(base[0] + (i % 4) * 46 + rng.range(-20, 20), base[1] + rng.range(-40, 40), base[2] + (i % 4) * 34 + rng.range(-25, 25)),
      v: V3(rng.range(90, 170), rng.range(-14, 14), rng.range(-24, 24)), phase: rng.f() * TAU, amp: rng.range(6, 22), w: rng.range(0.5, 1.2), dieAt: 1e9,
    });
  }
  list[8].dieAt = 16.9;
  list[13].dieAt = 36;
  return list;
})();
// launched Talon: drops from the bay, lights its drives, accelerates away
function launchLocal(i, t, out = V3()) {
  const t0 = LAUNCH_T[i];
  const a = t - t0;
  const bay = DREAD_BAYS[0];
  const lane = (i % 2 ? -1 : 1);
  const x0 = bay.x - 26 + (i % 2) * 34, y0 = -74, z0 = bay.z + lane * 4;
  if (a < 0) return out.set(x0, y0, z0);
  const drop = Math.min(a, 2.2);
  const burn = Math.max(0, a - 0.62);
  return out.set(
    x0 + 42 * burn * burn + 4 * a,
    y0 - 38 * drop + 7.5 * drop * drop * 0.5 - 2.5 * burn,
    z0 + 9 * a + 5.5 * burn * burn,
  );
}
function talonPos(i, t, out = V3()) {
  if (i < 4) {
    const d = dreadXf(t);
    return toWorld(d, launchLocal(i, t), out);
  }
  const g = TALON_PLAN[i];
  const d = t - 13;
  return out.copy(BL(g.p.x + g.v.x * d * (Math.abs(d) > 9 ? 9 / Math.abs(d) + 0.3 * (1 - 9 / Math.abs(d)) : 1),
    g.p.y + g.v.y * clamp(d, -9, 12) + Math.sin(t * g.w + g.phase) * g.amp,
    g.p.z + g.v.z * clamp(d, -9, 12) + Math.cos(t * g.w * 0.7 + g.phase) * g.amp));
}
function talonXf(i, t) {
  const p = talonPos(i, t);
  if (i < 4) {
    const a = t - LAUNCH_T[i];
    const burn = Math.max(0, a - 0.62);
    const q = shipQ(-Math.min(14, burn * 9), -Math.min(3, burn * 2));
    return { p, q, thrust: a < 0.6 ? 0.04 : Math.min(1, 0.25 + (a - 0.6) * 3), arrived: a > -0.8 && t < 34 };
  }
  const v = talonPos(i, t + 0.1).sub(talonPos(i, t - 0.1)).multiplyScalar(5);
  return { p, q: quatLook(v), thrust: 0.75, arrived: t < TALON_PLAN[i].dieAt };
}

// ------------------------------ ring-chase paths ------------------------------
const CH_F = V3(-0.25, 0, -0.968).normalize();
const CH_R = V3().crossVectors(CH_F, V3(0, 1, 0)).normalize();
const chaseKeys = {
  x: track1([[22, 0], [24, 0], [25.2, 14], [26.4, -12], [27.8, -2], [28.9, -16], [30, 6], [31.5, 10], [33, 8], [35, 6]]),
  y: track1([[22, 4], [24, 2], [25.2, -8], [26.4, 6], [27.8, 4], [28.9, -3], [30, 5], [31.5, 2], [33, 0], [35, 0]]),
};
function heroChasePos(t, out = V3()) {
  const s = 212 * (t - 24);
  return out.set(0, 0, 0).addScaledVector(CH_F, s).addScaledVector(CH_R, chaseKeys.x(t)).add(V3(0, 104 + chaseKeys.y(t), 0));
}
const FLIP0 = 29.35, FLIP1 = 30.15;
function heroChaseXf(t) {
  const p = heroChasePos(t);
  const v = heroChasePos(t + 0.08).sub(heroChasePos(t - 0.08)).multiplyScalar(1 / 0.16);
  const lat = heroChasePos(t + 0.25).add(heroChasePos(t - 0.25)).sub(p.clone().multiplyScalar(2)).multiplyScalar(16);
  const bank = V3(0, 1, 0).addScaledVector(CH_R, clamp(lat.dot(CH_R) / 22, -2.2, 2.2));
  const q = quatLook(v, bank);
  const flip = smoother(FLIP0, FLIP1, t);
  if (flip > 0) {
    // flip-and-fire: rotate about the local up axis while still drifting forward
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI * flip));
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), Math.sin(flip * Math.PI) * 0.7));
  }
  return { p, q, v, flip };
}
const T1_DIE = 31.28, T2_DIE = 32.85;
function chaseTalonPos(k, t, out = V3()) {
  if (k === 0) {
    heroChasePos(t - 0.36, out).addScaledVector(CH_R, 13 + 4 * Math.sin(t * 1.9)).add(V3(0, 5 + 3 * Math.sin(t * 1.3), 0));
  } else {
    const drift = smoother(31.4, 32.85, t) * -11;
    heroChasePos(t - 0.52, out).addScaledVector(CH_R, -20 + 3 * Math.sin(t * 1.6 + 2) + drift).add(V3(0, -5 + 2 * Math.sin(t * 2.1), 0));
  }
  return out;
}
function chaseTalonXf(k, t) {
  const p = chaseTalonPos(k, t);
  const v = chaseTalonPos(k, t + 0.08).sub(chaseTalonPos(k, t - 0.08)).multiplyScalar(1 / 0.16);
  const lat = chaseTalonPos(k, t + 0.2).add(chaseTalonPos(k, t - 0.2)).sub(p.clone().multiplyScalar(2)).multiplyScalar(25);
  const q = quatLook(v, V3(0, 1, 0).addScaledVector(CH_R, clamp(lat.dot(CH_R) / 26, -2, 2)));
  return { p, q, v };
}

// ------------------------------ key fixed events ------------------------------
const TORP_T = 34.62;        // sim time of the torpedo detonation (shot 8)
const SHOT_FIRE = 47.38;     // mass driver
const SHOT_HIT = 48.52;
const BEAM_T0 = 50.04, BEAM_T1 = 51.72;
const CUT_START_X = 1230, CUT_SPEED = 2450 / (51.62 - 50.06);
const SPLIT_T = 51.8, REACTOR_T = 53.75;
const LENS_X = 3200;
const lensCentre = () => BL(LENS_X, -60, 0);
const cutFrontX = (t) => CUT_START_X - CUT_SPEED * (t - 50.06);

// the fixed viewpoint of the last shot: the star to the right, Kessra to the left
const AFTER_CAM = (() => {
  const toPlanet = V3(0, -6500, -168000).normalize();
  const e = toPlanet.clone().addScaledVector(SUN_DIR, -toPlanet.dot(SUN_DIR)).normalize();
  const at = (deg) => SUN_DIR.clone().multiplyScalar(Math.cos(deg * DEG)).addScaledVector(e, Math.sin(deg * DEG)).normalize();
  const fwd = at(37);
  const right = V3().crossVectors(fwd, V3(0, 1, 0)).normalize();
  const up = V3().crossVectors(right, fwd);
  // a little roll lifts the star and lets Kessra's limb rise from the lower left
  const roll = new THREE.Quaternion().setFromAxisAngle(fwd, -7 * DEG);
  right.applyQuaternion(roll);
  up.applyQuaternion(roll);
  const wreck = BL(1470, 0, 0);
  const pos = wreck.clone().addScaledVector(at(62), -2900).addScaledVector(up, 60);
  return { pos, fwd, right, up, wreck, fall: toPlanet };
})();

// proportional-navigation missile, integrated once with a fixed step
function flyMissile(p0, v0, targetAt, seed) {
  const dt = 1 / 60;
  const rng = makeRng(seed);
  const p = p0.clone(), v = v0.clone();
  const path = [p.clone()];
  const wA = rng.f() * TAU, wR = rng.range(40, 130);
  let prev = 1e12;
  for (let k = 1; k <= 780; k++) {
    const tf = k * dt;
    const T = targetAt(tf);
    const vT = targetAt(tf + dt).sub(T).multiplyScalar(1 / dt);
    const r = T.clone().sub(p);
    const dist = r.length();
    const rh = r.clone().multiplyScalar(1 / Math.max(dist, 1e-3));
    const vr = vT.sub(v);
    const omega = r.clone().cross(vr).multiplyScalar(1 / Math.max(dist * dist, 1));
    const Vc = -r.dot(vr) / Math.max(dist, 1e-3);
    const a = omega.cross(rh).multiplyScalar(4 * Math.max(Vc, 150));
    const sp = v.length();
    const dir = v.clone().multiplyScalar(1 / Math.max(sp, 1e-3));
    if (tf > 0.3) {
      a.addScaledVector(dir, sp < 920 ? 330 : 0);
      a.addScaledVector(rh.clone().addScaledVector(dir, -rh.dot(dir)), sp * 1.25);
      // evasive corkscrew that dies away near the target
      const w = Math.min(1, dist / 1500) * wR;
      a.add(V3(0, Math.cos(wA + tf * 5.2) * w, Math.sin(wA + tf * 5.2) * w));
    }
    const am = a.length();
    if (am > 1100) a.multiplyScalar(1100 / am);
    v.addScaledVector(a, dt);
    p.addScaledVector(v, dt);
    path.push(p.clone());
    if (dist < 30 || (dist > prev && dist < 160)) return { path, T: tf };
    prev = dist;
  }
  return { path, T: 780 * dt };
}
function pathAt(path, age, out = V3()) {
  const x = clamp(age * 60, 0, path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(x));
  return out.copy(path[i]).lerp(path[i + 1], x - i);
}
