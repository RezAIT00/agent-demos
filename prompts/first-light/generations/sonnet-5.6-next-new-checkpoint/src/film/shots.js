// The cut. Every shot is a pure function of t, framed relative to the measured world.
import * as THREE from 'three';
import { shipOffset, IGNITION, PASS_BY } from './timeline.js';
import { v3, mix, add, track, smooth, smoother, lerp, clamp, dirOf, easeOut } from './util.js';

const col = (r, g, b) => new THREE.Color(r, g, b);
const KEY_WARM = col(1.0, 0.84, 0.64);
const KEY_NEUTRAL = col(0.96, 0.94, 0.92);
const FILL_COOL = col(0.48, 0.64, 1.0);

export function createShots(rig, sunDir) {
  const { W, Wn, Ws, Wu, C, B, S, engineCenter: EC, engineSpread: ES, halfWidth: HW, top, length: L } = rig;
  const K = L / 600; // framing scales with the ship actually built

  const base = (o) => ({
    fov: 40, roll: 0, aperture: 0, near: 2, far: 40000, shake: 0.0004, exposure: 1.0,
    bloom: 0.11, threshold: 1.1, streak: 0.09, flare: 1, vignette: 0.34, stars: 1,
    keyDir: dirOf(-0.35, 0.72, 0.6), keyColor: KEY_NEUTRAL, keyInt: 1.8,
    fillDir: dirOf(0.7, 0.15, 0.7), fillColor: FILL_COOL, fillInt: 0.35,
    sunInt: 3.4, planetInt: 0.9, envInt: 0.75,
    shadowCenter: o.target, shadowRadius: 120,
    ...o,
  });

  // ---- 1: macro on the torch, then one unbroken pull back to the whole yard -----------------
  const logD = track([
    [0, Math.log(1.55)], [1.0, Math.log(1.16)], [2.0, Math.log(1.1)], [3.0, Math.log(2.1)], [4.1, Math.log(5.6)],
    [5.1, Math.log(22)], [6.1, Math.log(95 * K)], [7.4, Math.log(400 * K)], [8.6, Math.log(820 * K)], [9.8, Math.log(930 * K)],
  ]);
  const around = (n, s, u) => v3().addScaledVector(Wn, n).addScaledVector(Ws, s).addScaledVector(Wu, u).normalize();
  const dir0 = around(0.3, 0.57, -0.76);
  const dir1 = around(0.29, 0.84, -0.45);
  const dirMid = dirOf(0.94, 0.25, 0.23);
  // high on the stern quarter: the half-built ship against the lit planet, the sunrise on the limb above
  const dirEnd = dirOf(-0.42, 0.49, 0.765);
  const revealAim = add(C, v3(10, 12 * K, 0));

  function pullBack(t) {
    const d = Math.exp(logD(t));
    const dir = mix(dir0, dir1, smoother(-0.4, 3.0, t)).lerp(dirMid, smoother(2.6, 5.6, t)).lerp(dirEnd, smoother(5.6, 9.5, t)).normalize();
    const toC = revealAim.clone().sub(W);
    const reach = Math.min(toC.length(), 0.22 * Math.max(0, d - 3));
    const target = add(W, toC.clone().normalize(), reach).lerp(revealAim, smoother(6.0, 9.2, t));
    // hold the arc a little below centre while we are close
    target.addScaledVector(Wu, d * 0.035 * (1 - smooth(3, 12, d)));
    const pos = add(target, dir, d);
    const wide = smooth(2.6, 7.0, t);
    const close = 1 - smooth(Math.log(1.6), Math.log(14), Math.log(d));
    return base({
      pos, target,
      fov: lerp(31, 45, smoother(2.8, 8.2, t)),
      roll: lerp(-0.05, 0, smoother(1.5, 5, t)) - 0.075 * smoother(6.5, 9.4, t),
      focus: d < 40 ? pos.distanceTo(W) : pos.distanceTo(target),
      aperture: 0.0095 * close * close,
      near: clamp(d * 0.03, 0.02, 6),
      shake: lerp(0.0011, 0.0003, wide),
      exposure: lerp(0.98, 1.08, wide),
      bloom: lerp(0.13, 0.11, wide), streak: lerp(0.14, 0.09, wide),
      keyDir: v3().addScaledVector(Wn, 0.45).addScaledVector(Wu, 0.85).addScaledVector(Ws, -0.25).normalize()
        .lerp(dirOf(-0.3, 0.7, 0.62), smooth(4, 8, t)).normalize(),
      keyColor: mix3(col(0.55, 0.68, 1.0), KEY_NEUTRAL, wide),
      keyInt: lerp(0.16, 1.9, wide),
      fillInt: lerp(0.04, 0.4, wide), planetInt: lerp(0.12, 1.1, wide), envInt: lerp(0.13, 0.8, wide),
      sunInt: 3.4,
      shadowCenter: target.clone(),
      shadowRadius: clamp(d * 0.9, 2.4, 380 * K),
    });
  }

  // ---- 2: past the gantry legs to her name ---------------------------------------------------------
  function nameShot(t) {
    const k = (t - 9.6) / 3.4;
    const e = 0.7 * k + 0.3 * smooth(0, 1, k);
    // low inside the gantry wall, so nothing crosses the lettering
    const pos = mix(v3(292, -12, 126), v3(196, 5, 108), e);
    const target = mix(v3(108, 16, 0), v3(90, 18, 0), e);
    return base({
      pos, target, fov: 44, focus: pos.distanceTo(target), near: 2, roll: lerp(-0.085, -0.03, e),
      exposure: 1.18, shake: 0.0004, bloom: 0.13,
      keyDir: dirOf(0.45, 0.55, 0.7), keyColor: KEY_WARM, keyInt: 2.5, fillDir: dirOf(-0.8, -0.1, 0.55), fillInt: 0.6, envInt: 0.95,
      shadowCenter: v3(100, 10, 20), shadowRadius: 230,
    });
  }

  // ---- 3: a hull section locks home --------------------------------------------------------------
  const pickEvent = (a, b, fallback) => {
    const c = rig.events.filter((e) => e.t >= a && e.t <= b);
    if (!c.length) return fallback;
    return c.reduce((best, e) => (score(e) > score(best) ? e : best), c[0]);
  };
  const score = (e) => e.strength * 1.6 + (e.pos.z > C.z ? 0.4 : 0) + (e.pos.y > C.y ? 0.15 : 0);
  const outward = (p) => {
    const n = v3(0, p.y - C.y, p.z - C.z);
    if (n.lengthSq() < 25) n.set(0, 0.5, 1);
    n.normalize();
    // never view from the far side or from below the belly
    n.z = Math.max(n.z, 0.55);
    n.y = clamp(n.y, -0.1, 0.8);
    return n.normalize();
  };
  const lockEvent = pickEvent(13.7, 15.0, { t: 14.4, pos: v3(C.x, C.y + 8, C.z + HW * 0.8), strength: 0.8 });
  const dorsal = Math.abs(lockEvent.pos.z - C.z) < 12 && lockEvent.pos.y > C.y;
  function lockShot(t) {
    const p = lockEvent.pos, n = outward(p);
    const k = (t - 13.0) / 2.6;
    const drift = 0.6 * k + 0.4 * easeOut(k, 2);
    const pos = dorsal
      ? mix(add(p, v3(-52, 40, 76)), add(p, v3(-28, 27, 62)), drift)
      : add(p, n, lerp(66, 52, easeOut(k, 2))).add(v3(lerp(-36, -24, k), lerp(16, 9, k), 0));
    const target = add(p, v3(lerp(6, 0, k), dorsal ? lerp(11, 4, drift) : 0, 0));
    return base({
      pos, target, fov: 38, focus: pos.distanceTo(p), aperture: 0.09, near: 1, roll: lerp(-0.07, -0.02, k),
      keyDir: dirOf(0.35, 0.65, 0.68), keyColor: KEY_WARM, keyInt: 2.2, fillInt: 0.45, envInt: 0.8,
      shadowCenter: p.clone(), shadowRadius: 60, shake: 0.0007, exposure: 1.08,
    });
  }

  // ---- 4: flight through the gantries ----------------------------------------------------------------
  const flight = rig.flight || new THREE.CatmullRomCurve3([
    v3(S.x - L * 0.14, C.y + 34, C.z + HW + 52),
    v3(S.x + L * 0.2, C.y + 6, C.z + HW + 28),
    v3(C.x, C.y + 20, C.z + HW + 20),
    v3(B.x - L * 0.2, C.y + 40, C.z + HW + 32),
    v3(B.x + L * 0.1, C.y + 68, C.z + HW + 56),
  ], false, 'centripetal');
  const flightU = track([[15.6, 0.05], [16.7, 0.29], [17.8, 0.52], [18.9, 0.71], [20.4, 0.9]]);
  function flyThrough(t) {
    const u = flightU(t);
    const pos = flight.getPointAt(u);
    const ahead = flight.getPointAt(Math.min(1, u + 0.1));
    if (u > 0.9) ahead.add(flight.getTangentAt(1).multiplyScalar((u - 0.9) * flight.getLength()));
    // look down the corridor and through the midship gate (x = 120), then swing back onto the ship
    const turn = smooth(0.64, 0.895, u);
    const hull = v3(clamp(pos.x + lerp(120, -150, turn), S.x + 40, B.x - 20), C.y + 4, C.z);
    const dirA = ahead.sub(pos).normalize();
    const dirH = hull.clone().sub(pos).normalize();
    const look = dirA.multiplyScalar(lerp(0.66, 0.0, turn)).addScaledVector(dirH, lerp(0.34, 1.0, turn)).normalize();
    const t0 = flight.getTangentAt(Math.max(0, u - 0.04)), t1 = flight.getTangentAt(Math.min(1, u + 0.04));
    const bank = clamp((t0.x * t1.z - t0.z * t1.x) * 0.9, -0.22, 0.22);
    const target = add(pos, look, 90);
    return base({
      pos, target, fov: 60, roll: bank + 0.02 * Math.sin(t * 1.7), focus: 80, near: 0.8,
      keyDir: dirOf(0.25, 0.65, 0.7), keyColor: KEY_WARM, keyInt: 2.0, fillInt: 0.4, envInt: 0.8,
      shadowCenter: add(pos, look, 70), shadowRadius: 110, shake: 0.0012, exposure: 1.05,
    });
  }

  // ---- 5: the command tower is set down aft -------------------------------------------------------------
  const towerAim = v3(S.x + L * 0.25, C.y + 52, C.z);
  function sternShot(t) {
    const k = (t - 20.4) / 2.6;
    const e = smooth(0, 1, k) * 0.6 + 0.4 * k;
    const target = add(towerAim, v3(lerp(-14, 4, e), lerp(4, 12, e), 0));
    const pos = mix(v3(S.x + 22, C.y + 66, C.z + 122), v3(S.x + 44, C.y + 104, C.z + 108), e);
    return base({
      pos, target, fov: 42, focus: pos.distanceTo(target), near: 2, roll: lerp(0.07, 0.015, e),
      keyDir: dirOf(-0.1, 0.55, 0.83), keyColor: KEY_WARM, keyInt: 2.0, fillDir: dirOf(-0.9, 0.2, 0.3), fillInt: 0.55,
      shadowCenter: target.clone(), shadowRadius: 130, exposure: 1.1,
    });
  }

  // ---- 6: lights wake, bow to stern ----------------------------------------------------------------------
  function powerShot(t) {
    const k = (t - 23.0) / 3.0;
    const e = smooth(0, 1, k) * 0.5 + 0.5 * k;
    const pos = mix(v3(B.x + 8, C.y + 14, C.z + 96), v3(B.x + 20, C.y + 66, C.z + 108), e);
    const target = mix(v3(C.x + 150, C.y + 2, C.z), v3(C.x + 70, C.y - 2, C.z), e);
    return base({
      pos, target, fov: 50, focus: pos.distanceTo(target), near: 3, roll: lerp(-0.09, -0.02, e),
      // the yard goes dim so the ship's own light can take over
      keyDir: dirOf(-0.1, 0.8, 0.55), keyColor: col(0.55, 0.68, 1.0), keyInt: 0.22, fillInt: 0.07, envInt: 0.13, planetInt: 0.22, sunInt: 2.0,
      exposure: 1.75, bloom: 0.38, threshold: 0.62,
      shadowCenter: target.clone(), shadowRadius: 300 * K,
    });
  }

  // ---- 7: engines spool -----------------------------------------------------------------------------------------
  function spoolShot(t) {
    const k = (t - 26.0) / 2.35;
    const dir = dirOf(-0.78, 0.2, 0.62).lerp(dirOf(-0.88, 0.08, 0.47), k).normalize();
    const pos = add(EC, dir, ES * lerp(5.4, 4.0, smooth(0, 1, k) * 0.6 + 0.4 * k));
    const target = add(EC, v3(ES * 0.15, -ES * 0.1, 0));
    return base({
      pos, target, fov: 40, focus: pos.distanceTo(EC), near: 1, roll: lerp(-0.07, -0.02, k),
      keyDir: dirOf(-0.3, 0.7, 0.65), keyColor: KEY_NEUTRAL, keyInt: 0.9, fillDir: dirOf(-0.5, -0.3, 0.8), fillInt: 0.25,
      envInt: 0.5, exposure: 1.05, bloom: 0.15, shake: 0.0006 + 0.0012 * k,
      shadowCenter: EC.clone(), shadowRadius: ES * 2.2,
    });
  }

  // ---- 8: a clamp lets go --------------------------------------------------------------------------------------------
  const clampPoint = rig.clamps.length
    ? rig.clamps.reduce((best, c) => {
        const s = (p) => (p.z > C.z ? 1000 : 0) - Math.abs(p.x - (C.x - L * 0.08));
        return s(c) > s(best) ? c : best;
      }, rig.clamps[0])
    : v3(C.x, C.y, C.z + HW + 8);
  function clampShot(t) {
    const k = (t - 28.35) / 1.65;
    const e = 0.55 * k + 0.45 * smooth(0, 1, k);
    // down the length of the hull, so the arms draw back across the frame
    const pos = add(clampPoint, v3(lerp(62, 78, e), lerp(22, 32, e), lerp(44, 52, e)));
    const target = add(clampPoint, v3(lerp(2, -2, e), lerp(-3, -6, e), lerp(14, 22, e)));
    return base({
      pos, target, fov: 44, focus: pos.distanceTo(clampPoint) - 8, aperture: 0.07, near: 1, roll: lerp(0.07, 0.03, e),
      keyDir: dirOf(0.3, 0.7, 0.65), keyColor: KEY_WARM, keyInt: 2.0, fillInt: 0.35,
      shadowCenter: clampPoint.clone(), shadowRadius: 80, exposure: 1.1, shake: 0.0012,
    });
  }

  // ---- 9: ignition ----------------------------------------------------------------------------------------------------------
  const igPivot = add(EC, v3(-ES * 1.3, -ES * 0.2, 0));
  function ignitionShot(t) {
    const k = (t - IGNITION) / 2.4;
    // tight on the bells when they light, then blown back and swung wide by the exhaust
    const blow = easeOut(smooth(0.12, 1.0, k) * 0.85 + 0.15 * k, 1.6);
    const look = dirOf(0.86, -0.07, -0.5).lerp(dirOf(0.74, -0.19, -0.64), smooth(0, 1, k)).normalize();
    const dist = ES * lerp(6.2, 11.6, blow);
    // aim ahead of the bells so the hull stays in frame and the exhaust runs out of it
    const aim = add(igPivot, v3(lerp(ES * 1.5, ES * 1.1, blow) + shipOffset(t) * 0.8, 0, 0));
    const pos = add(add(igPivot, v3(shipOffset(t) * 0.25, 0, 0)), look, -dist);
    return base({
      pos, target: aim, fov: 46, focus: pos.distanceTo(aim), near: 2, roll: lerp(-0.13, -0.045, smooth(0, 1, k)),
      keyDir: dirOf(-0.35, 0.65, 0.68), keyInt: 0.9, fillInt: 0.25, envInt: 0.55,
      exposure: lerp(0.8, 0.92, smooth(IGNITION + 0.2, IGNITION + 1.4, t)),
      bloom: 0.16, streak: 0.22, threshold: 1.2, plumeBoost: lerp(0.4, 0.55, smooth(0.2, 0.8, k)),
      shadowCenter: EC.clone(), shadowRadius: ES * 3,
    });
  }

  // ---- 10: she tears past -------------------------------------------------------------------------------------------------------
  function passShot(t) {
    const stern = EC.x + shipOffset(t);
    const camX = C.x + 55 + (t - 32.4) * 7;
    const pos = v3(camX, C.y + 34 - (t - 32.4) * 3, C.z + HW + 105 * K);
    const lead = track([[32.4, 130], [33.6, 105], [34.2, 70], [34.9, 20], [35.4, 40]])(t);
    const target = v3(stern + lead * K, C.y + 4, C.z);
    return base({
      pos, target, fov: 58, focus: pos.distanceTo(target), near: 1.5,
      roll: track([[32.4, 0.04], [34.2, 0.15], [35.4, 0.03]])(t),
      keyDir: dirOf(-0.2, 0.6, 0.77), keyInt: 1.2, fillInt: 0.25, envInt: 0.6,
      exposure: 0.94, bloom: 0.15, streak: 0.2, threshold: 1.2,
      // dimmed while the bells are closest, so the jet keeps its structure instead of clipping
      plumeBoost: track([[32.4, 0.42], [33.9, 0.36], [34.3, 0.17], [34.55, 0.19], [35.1, 0.4], [35.4, 0.42]])(t),
      shadowCenter: v3(camX, C.y, C.z), shadowRadius: 220,
    });
  }

  // ---- 11: across the sunrise ----------------------------------------------------------------------------------------------------------
  const finV = dirOf(0.67, 0, -0.742);
  const shipAt = (t) => add(C, v3(shipOffset(t), 0, 0));
  const finP = add(shipAt(37.5), finV, -1560).add(v3(0, 276, 0));
  const az = (v) => Math.atan2(v.x, -v.z);
  function finale(t) {
    const k = (t - 35.4) / 4.6;
    const pos = add(finP, v3(24, 5, -14), t - 37.5);
    const ship = shipAt(t);
    const yaw = lerp(az(sunDir), az(ship.clone().sub(pos)), track([[35.4, 0.88], [36.4, 0.66], [37.4, 0.49], [40, 0.55]])(t));
    const pitch = THREE.MathUtils.degToRad(lerp(-15.6, -14.6, smooth(0, 1, k)));
    const look = v3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    return base({
      pos, target: add(pos, look, 1500), fov: track([[35.4, 54], [36.6, 45.5], [38.2, 42.8], [40, 42]])(t),
      focus: pos.distanceTo(ship), near: 8, roll: lerp(-0.05, 0.015, k),
      keyDir: dirOf(-0.45, 0.55, 0.7), keyColor: KEY_NEUTRAL, keyInt: 0.85, fillInt: 0.25, sunInt: 4.2, envInt: 0.8,
      exposure: 1.0, bloom: 0.13, streak: 0.17, flare: 1.15, shake: 0.0003, threshold: 1.2,
      shadowCenter: ship, shadowRadius: 400 * K,
    });
  }

  const shots = [
    { id: 'macro', a: 0, b: 9.6, fn: pullBack, samples: (t) => (t < 4.5 ? 64 : 40) },
    { id: 'name', a: 9.6, b: 13.0, fn: nameShot, samples: 32 },
    { id: 'lock', a: 13.0, b: 15.6, fn: lockShot, samples: 40 },
    { id: 'fly', a: 15.6, b: 20.4, fn: flyThrough, samples: (t) => (t > 18.9 && t < 20.0 ? 72 : 48), shutter: (t) => 1 + 0.25 * smooth(18.9, 19.2, t) * (1 - smooth(19.6, 20.0, t)) },
    { id: 'stern', a: 20.4, b: 23.0, fn: sternShot, samples: 32 },
    { id: 'power', a: 23.0, b: 26.0, fn: powerShot, samples: 32 },
    { id: 'spool', a: 26.0, b: 28.35, fn: spoolShot, samples: 32 },
    { id: 'clamp', a: 28.35, b: 30.0, fn: clampShot, samples: 40 },
    { id: 'ignition', a: 30.0, b: 32.4, fn: ignitionShot, samples: 48 },
    { id: 'pass', a: 32.4, b: 35.4, fn: passShot, samples: 64 },
    { id: 'finale', a: 35.4, b: 40.001, fn: finale, samples: 32 },
  ];

  return {
    list: shots,
    at(t) { return shots.find((s) => t < s.b) || shots[shots.length - 1]; },
    lockEvent,
    clampPoint,
    PASS_BY,
  };
}

function mix3(a, b, k) { return a.clone().lerp(b, k); }
