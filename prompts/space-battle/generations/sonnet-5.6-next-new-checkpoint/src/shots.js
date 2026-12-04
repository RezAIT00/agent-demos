// ---------------------------------------------------------------------------
// shots.js — the camera. Thirteen shots (with a few internal cuts), each with a
// stated focal length on a 36 mm gate, a human operator's drift and late
// reframing, distance-scaled shake, per-shot exposure and closed-form exposure
// reaction to flashes. Everything is a pure function of t.
// ---------------------------------------------------------------------------
const Shots = (() => {
  // every hard cut: sub-frames never blend across one of these
  const CUTS = [0, 4.5, 9, 13.5, 18, 21, 24, 26.15, 27.35, 28.6, 30.2, 34, 38, 43, 47, 48.15, 50, 56, 60];
  const segment = (t) => {
    let i = 0;
    while (i < CUTS.length - 2 && t >= CUTS[i + 1] - 1e-6) i++;
    return i;
  };

  const at = (xf, x, y, z) => toWorld(xf, V3(x, y, z));
  const DL = (t, x, y, z) => at(dreadXf(t), x, y, z);
  const path3 = (keys) => track3(keys);

  // ---- orbital vantage for the opening: find the exact angle where the star
  // clears the oblate limb ----
  const DAWN = (() => {
    const S = SUN_DIR.clone();
    // seen from just outside the rings and just above their plane, so that the
    // ring sheet reads as a thin lit blade crossing the limb
    const P = V3(0.159, -0.810, 0.565);
    P.addScaledVector(S, -P.dot(S)).normalize();
    const dist = 2.6 * PLANET_R;
    const dirAt = (th) => S.clone().multiplyScalar(Math.cos(th)).addScaledVector(P, Math.sin(th));
    const blocked = (th) => {
      const ro = dirAt(th).multiplyScalar(-dist);
      ro.y /= OBLATE;
      const rd = V3(S.x, S.y / OBLATE, S.z).normalize();
      const b = ro.dot(rd), c = ro.lengthSq() - PLANET_R * PLANET_R, h = b * b - c;
      return h > 0 && -b - Math.sqrt(h) > 0;
    };
    // blocked() is true for small angles (planet centre lies near the sun line)
    let a = 0.15, b = 0.8;
    for (let i = 0; i < 48; i++) {
      const m = (a + b) / 2;
      if (blocked(m)) a = m; else b = m;
    }
    const graze = (a + b) / 2;
    // angle around the limb from the sunrise point to where the rings cross it
    const F = dirAt(graze);
    const around = (phi) => S.clone().applyAxisAngle(F, phi);
    let phi = 0, best = 1e9;
    for (let k = -1800; k <= 1800; k++) {
      const p = (k / 10) * DEG;
      const y = Math.abs(around(p).y);
      if (y < 0.004 && Math.abs(p) < Math.abs(best)) best = p;
    }
    phi = best < 1e8 ? best : 60 * DEG;
    return { S, P, dist, graze, dirAt, phi };
  })();

  // exposure closes down after a flash, then recovers
  const FLASHES = [
    [ARRIVE_ARK, 1.1, 2.6], [11.9, 0.15, 3], [13.62, 0.35, 2.2], [19.82, 0.5, 4], [28.86, 0.15, 5],
    [T1_DIE, 0.55, 3], [T2_DIE, 0.4, 3], [34.63, 0.7, 0.55], [SHOT_FIRE, 1.3, 2.6], [SHOT_HIT, 0.7, 2.4],
    [BEAM_T0 + 0.03, 0.9, 1.6], [REACTOR_T, 1.1, 2.2],
  ];
  const flashDip = (t) => {
    let s = 0;
    for (const [t0, k, d] of FLASHES) {
      const a = t - t0;
      if (a < 0 || a > 6) continue;
      s += k * (1 - Math.exp(-a * 26)) * Math.exp(-a * d);
    }
    return 1 / (1 + s);
  };

  // impacts and launches that physically shake the camera: [t, where, amplitude, reach]
  let SHAKES = null;
  const shakeList = () => SHAKES || (SHAKES = [
    [19.82, () => lancerXf(0, 19.82).p, 0.028, 300],
    [19.1, () => lancerXf(0, 19.1).p, 0.006, 300],
    [19.45, () => lancerXf(0, 19.45).p, 0.007, 300],
    [21.9, () => DL(21.9, 90, -110, 140), 0.012, 90],
    [22.37, () => DL(22.37, 100, -115, 142), 0.012, 90],
    [22.9, () => talonPos(0, 22.9), 0.022, 70],
    [23.38, () => talonPos(1, 23.38), 0.028, 60],
    [28.86, () => heroChasePos(28.9).addScaledVector(CH_R, 21), 0.026, 40],
    [T1_DIE, () => chaseTalonPos(0, T1_DIE), 0.02, 70],
    [T2_DIE, () => chaseTalonPos(1, T2_DIE), 0.012, 90],
    [SHOT_FIRE, () => DL(SHOT_FIRE, 1306, -138, 0), 0.034, 800],
    [SHOT_HIT, () => arkXf(SHOT_HIT).p, 0.014, 1800],
    [BEAM_T0 + 0.02, () => DL(50, 900, 0, 0), 0.009, 3000],
    [51.05, () => DL(51, 300, 0, 0), 0.006, 3000],
    [REACTOR_T + 0.12, () => DL(REACTOR_T, -520, 0, 0), 0.0048, 3200],
  ]);

  const DEFAULT_GRADE = { exposure: 1, autoAmt: 0.55, bloom: 0.045, streak: 0.05, dirt: 0.12, ghost: 1, ca: 0.0022, vignette: 0.22, white: 0, fade: 1, warm: 1, grain: 0.026 };

  // ---------------------------------------------------------------- the shots
  const SEG = [
    // 0 — orbital sunrise, long lens, slow push
    (t) => {
      const u = t / 4.5;
      const th = DAWN.graze + (-0.34 + 0.98 * smoother(-0.15, 1.2, u)) * DEG;
      const F = DAWN.dirAt(th);
      const focal = 56 + 12 * easeInOut(u);
      const tx = 18 / focal;
      // frame between the sunrise point and the ring crossing, limb level
      const centre = DAWN.S.clone().applyAxisAngle(F, DAWN.phi * 0.55);
      const up = centre.clone().addScaledVector(F, -centre.dot(F)).normalize();
      const fwd = centre.clone().addScaledVector(up, tx * 0.07).normalize();
      const crossing = DAWN.S.clone().applyAxisAngle(F, DAWN.phi * 0.8).lerp(F, 0.07).normalize();
      return {
        pos: V3(), fwd, up, focal, sectorKm: F.clone().multiplyScalar(-DAWN.dist), hand: 0.0012, glint: crossing,
        grade: { exposure: 0.5 + 0.45 * smoother(0.8, 2.8, t), autoAmt: 0.2, bloom: 0.055, streak: 0.17, ghost: 1.1, vignette: 0.3, fade: smoother(0.15, 1.5, t) },
        starGain: 0.75, shadowR: 500,
        dawn: [smoother(0.5, 1.9, t), smoother(1.45, 3.1, t)],
      };
    },
    // 1 — Dreadnought: tight on armour, crane back while the hull slides past
    (t) => {
      const a = t - 4.5;
      const e = Math.pow(smoother(0.55, 4.7, a), 1.7);
      // looking forward along the deck, toward the star, so the light rakes the armour
      const startP = DL(t, 214 - 15 * a, 128 + 2.2 * a, 158 + 5 * a);
      // end on the stern quarter so that Kessra stands behind the whole silhouette
      const endP = DL(t, -1560 - 20 * a, 520, 3420);
      // pull out on an exponential in distance so the reveal accelerates smoothly
      const pivot = DL(t, 250 - 15 * a, 40, 60);
      const d0 = startP.clone().sub(pivot), d1 = endP.clone().sub(pivot);
      const r0 = d0.length(), r1 = d1.length();
      const dir = d0.normalize().lerp(d1.normalize(), smoother(0, 1, e)).normalize();
      const pos = pivot.clone().addScaledVector(dir, r0 * Math.pow(r1 / r0, e));
      const tgt = DL(t, 304 - 16 * a, 66, 116).lerp(DL(t, 110, 10, 0), smoother(0.7, 3.9, a));
      const focal = lerp(34, 41, smoother(1, 4.5, a));
      return {
        pos, target: tgt, focal, hand: 0.0022,
        grade: { exposure: 1.0, bloom: 0.04 }, starGain: 0.35,
        shadowC: tgt.clone().lerp(DL(t, 100, 0, 0), e), shadowR: lerp(130, 1500, e), nearC: tgt, nearR: lerp(55, 420, e),
      };
    },
    // 2 — the Veyl arrive
    (t) => {
      const a = t - 9;
      const pos = DL(9, -1750 + 28 * a, 430 - 8 * a, 1520 - 14 * a);
      const tgt = BL(5100, 90, -300).lerp(BL(4900, 110, -330), smoother(10.4, 12.8, t));
      // the operator is a beat late, then punches in
      const kick = smoother(10.52, 11.0, t);
      const focal = 46 + 22 * kick + 5 * smoother(11, 13.5, t);
      tgt.add(BL(0, 150 * smoother(10.35, 10.55, t) * (1 - smoother(10.6, 11.4, t)), 0));
      return {
        pos, target: tgt, focal, hand: 0.0045,
        grade: { exposure: 1.02, streak: 0.09 }, starGain: 0.85,
        shadowC: DL(t, 500, 0, 0), shadowR: 1600, nearC: DL(t, 800, 40, 100), nearR: 420,
      };
    },
    // 3 — opening salvo, far wide on a long lens
    (t) => {
      const a = t - 13.5;
      // look broadside across the gap with the limb of Kessra standing behind the line
      const pos = BL(-12700 + 130 * a, 3300 - 20 * a, 8300 - 60 * a);
      const tgt = BL(2150 + 40 * a, -20, 0);
      return {
        pos, target: tgt, focal: 105 + 10 * smoother(2.2, 3.2, a), hand: 0.0065,
        grade: { exposure: 0.74, autoAmt: 0.25, bloom: 0.062, streak: 0.07 }, starGain: 0.6,
        shadowC: BL(2500, 0, 0), shadowR: 4600, nearC: BL(100, 0, 0), nearR: 1500,
      };
    },
    // 4 — a Lancer under missile fire
    (t) => {
      const a = t - 18;
      const l = lancerXf(0, t).p;
      const pos = l.clone().add(BL(-95 + 22 * a, 62 - 6 * a, 455 - 26 * a));
      const tgt = l.clone().add(BL(-38 + 14 * smoother(1.7, 2.4, a), 2, 0));
      return {
        pos, target: tgt, focal: 38 + 6 * smoother(1.82, 2.15, a), hand: 0.006,
        grade: { exposure: 1.0 }, starGain: 0.4, shadowC: l, shadowR: 260, nearC: l, nearR: 140,
      };
    },
    // 5 — launch bay lip
    (t) => {
      const pos = DL(t, 196, -121, 206);
      const bay = DL(t, 84, -104, 137);
      // follow the first fighter out, a touch late
      const f1 = talonPos(0, t - 0.09), f2 = talonPos(1, t - 0.09);
      const w1 = smoother(22.1, 22.85, t), w2 = smoother(23.1, 23.45, t);
      const tgt = bay.clone().lerp(f1, w1 * 0.8).lerp(f2, w2 * 0.55);
      return {
        pos, target: tgt, focal: 26, hand: 0.009, roll: -0.05,
        grade: { exposure: 1.18, autoAmt: 0.5 }, starGain: 0.3,
        shadowC: bay, shadowR: 190, nearC: bay.clone().lerp(pos, 0.25), nearR: 75,
      };
    },
    // 6 — ring chase, from behind the hunters
    (t) => {
      const h = heroChasePos(t);
      const pos = heroChasePos(t - 0.62).addScaledVector(CH_R, -5 + 2.5 * Math.sin(t * 1.4)).add(V3(0, 11, 0));
      const tgt = heroChasePos(t - 0.12).add(V3(0, 1, 0));
      // the operator punches in on the quarry once the hunters are established
      return chaseSpec(t, pos, tgt, 30 + 22 * smoother(24.75, 25.2, t), h, { hand: 0.009, roll: 0.05 * Math.sin(t * 1.7) });
    },
    // 7 — tight behind the hero
    (t) => {
      const h = heroChasePos(t);
      const lag = heroChasePos(t - 0.07);
      const pos = lag.addScaledVector(CH_F, -17).addScaledVector(CH_R, 3.4 - 5 * smoother(26.4, 27.2, t)).add(V3(0, 5.2, 0));
      const tgt = heroChasePos(t + 0.05).addScaledVector(CH_F, 22).add(V3(0, 0.5, 0));
      return chaseSpec(t, pos, tgt, 24, h, { hand: 0.012, roll: -0.09 * (chaseKeys.x(t + 0.2) - chaseKeys.x(t - 0.2)) / 8 });
    },
    // 8 — through the canopy
    (t) => {
      const x = heroChaseXf(t);
      const a = t - 27.35;
      const pos = at(x, -2.5 + 0.5 * a, 1.72 + 0.03 * a, -(4.1 - 0.12 * a));
      const tgt = at(x, 1.7, 0.8, 0);
      const d = pos.distanceTo(tgt);
      const hunt = 1 + 0.09 * Math.sin(a * 9) * Math.exp(-a * 3.2);
      return Object.assign(chaseSpec(t, pos, tgt, 70, x.p, { hand: 0.004 }), {
        up: dirWorld(x, V3(0, 1, 0)), focus: d * hunt, fstop: 1.5,
        grade: { exposure: 1.2, autoAmt: 0.4, bloom: 0.05 },
        shadowR: 14, shadowC: x.p, nearC: x.p, nearR: 6,
      });
    },
    // 9 — alongside: the near miss and the flip
    (t) => {
      const h = heroChasePos(t);
      const a = t - 28.6;
      const pos = heroChasePos(t - 0.012).addScaledVector(CH_F, -9 + 5.5 * a).addScaledVector(CH_R, -19 + 2.2 * a).add(V3(0, 5.2 - a, 0));
      const tgt = heroChasePos(t + 0.006).addScaledVector(CH_R, 3).add(V3(0, 0.4, 0));
      return chaseSpec(t, pos, tgt, 28, h, { hand: 0.008, roll: 0.04 });
    },
    // 10 — leading the hero, looking back down its guns
    (t) => {
      const h = heroChasePos(t);
      const pos = heroChasePos(t).addScaledVector(CH_F, 25).addScaledVector(CH_R, 7.5 - 2 * smoother(31.8, 33.4, t)).add(V3(0, 6.4, 0));
      const w = smoother(31.5, 32.15, t);
      const t1 = chaseTalonPos(0, Math.min(t - 0.05, T1_DIE + 0.1));
      const t2 = chaseTalonPos(1, Math.min(t - 0.07, T2_DIE + 0.1));
      const tgt = h.clone().lerp(t1.lerp(t2, w), 0.84);
      return chaseSpec(t, pos, tgt, 34 + 12 * smoother(30.9, 31.25, t) - 10 * w + 8 * smoother(32.4, 32.8, t), h, { hand: 0.008 });
    },
    // 11 — bullet time: orbit the instant
    (t) => {
      const a = t - 34;
      const l = lancerXf(1, TORP_T).p;
      const c = l.clone().lerp(battleRef.torpedo.p, 0.44);
      const k = 0.16 * smoother(0, 0.7, a) + 0.74 * smoother(0.55, 3.42, a) + 0.1 * smoother(3.3, 4.0, a);
      const az = (38 + 122 * k) * DEG;
      const el = (13 - 6 * k) * DEG;
      const r = lerp(452, 352, smoother(0.2, 3.4, a));
      const pos = c.clone().add(BL(Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r));
      return {
        pos, target: c.clone().add(BL(0, 4, 0)), focal: 36, hand: 0.0016,
        grade: { exposure: 0.9, bloom: 0.05, autoAmt: 0.5, ca: 0.003 }, starGain: 0.4,
        shadowC: c, shadowR: 260, nearC: l, nearR: 150,
      };
    },
    // 12 — the seed swarm builds the lens; fly through it
    (t) => {
      const pos = SWARM_POS(t);
      const tgt = SWARM_LOOK(t);
      return {
        pos, target: tgt, focal: lerp(32, 24, smoother(40.4, 42.2, t)), hand: 0.004, roll: 0.09 * Math.sin((t - 38) * 0.7),
        grade: { exposure: 1.05, bloom: 0.055 }, starGain: 0.7,
        shadowC: pos.clone().lerp(tgt, 0.4), shadowR: 1500, nearC: pos.clone().lerp(tgt, 0.1), nearR: 260,
      };
    },
    // 13 — the mass driver charges; end looking down the barrel
    (t) => {
      const q = CHARGE_POS(t), l = CHARGE_LOOK(t);
      const pos = DL(t, q.x, q.y, q.z), tgt = DL(t, l.x, l.y, l.z);
      return {
        pos, target: tgt, focal: lerp(30, 40, smoother(45.6, 46.9, t)), hand: 0.0028,
        grade: { exposure: 1.05, bloom: 0.05, autoAmt: 0.65 }, starGain: 0.4,
        shadowC: pos.clone().lerp(tgt, 0.5), shadowR: 800, nearC: pos.clone().lerp(tgt, 0.12), nearR: 160,
      };
    },
    // 14 — the shot, from off the muzzle
    (t) => {
      const a = t - 47;
      const pos = DL(t, 1720 + 18 * a, 70, 640 + 10 * a);
      const tgt = DL(t, 1110, -105, 0).lerp(DL(t, 1330, -125, 0), smoother(47.45, 48.0, t));
      return {
        pos, target: tgt, focal: 31, hand: 0.0045,
        grade: { exposure: 1.0, streak: 0.1 }, starGain: 0.35,
        shadowC: DL(t, 900, -60, 0), shadowR: 900, nearC: DL(t, 1200, -120, 0), nearR: 220,
      };
    },
    // 15 — and the Ark's shield takes it
    (t) => {
      const x = arkXf(t);
      const a = t - 48.15;
      const pos = x.p.clone().add(BL(-1180 + 40 * a, 380, 1840 - 30 * a));
      const tgt = x.p.clone().add(BL(-170, 0, 0));
      return {
        pos, target: tgt, focal: 42 + 5 * smoother(48.55, 48.95, t), hand: 0.0055,
        grade: { exposure: 0.95, streak: 0.09 }, starGain: 0.4,
        shadowC: x.p, shadowR: 900, nearC: x.p.clone().add(BL(-300, 50, 100)), nearR: 380,
      };
    },
    // 16 — Lightfall
    (t) => {
      const a = t - 50;
      const c = DL(Math.min(t, 52), 90, -20, 0);
      // start on the bow quarter where the beam bites, then fall back as she breaks
      const k = smoother(0.2, 4.6, a);
      const pos = c.clone().add(BL(lerp(1750, 420, k), lerp(300, 650, k) + 20 * a, lerp(1650, 3150, k) + 70 * a));
      const tgt = c.clone().add(BL(lerp(250, 40, k), -20, 0));
      const white = t < 50.034 ? 1 : Math.max(0, 1 - (t - 50.034) / 0.1);
      return {
        pos, target: tgt, focal: 34 - 6 * smoother(53.3, 54.6, t), hand: 0.004,
        grade: { exposure: 0.92, streak: 0.12, bloom: 0.055, white, ca: 0.0028 }, starGain: 0.35,
        shadowC: c, shadowR: 1700, nearC: c.clone().add(BL(300, 0, 0)), nearR: 600,
      };
    },
    // 17 — aftermath
    (t) => {
      const a = t - 56;
      const c = AFTER_CAM;
      const pos = c.pos.clone().addScaledVector(c.right, 0.35 * a).addScaledVector(c.up, 0.12 * a);
      const hero = battleRef.heroAfterXf(t).p;
      // a slow, tired pan after the little ship
      const w = smoother(56.8, 59.4, t) * 0.12;
      const dir = c.fwd.clone().multiplyScalar(1 - w).addScaledVector(hero.clone().sub(pos).normalize(), w).normalize();
      return {
        pos, fwd: dir, up: c.up, focal: 19.5 + 2.0 * smoother(56, 60, t), hand: 0.0022,
        grade: { exposure: 1.18, autoAmt: 0.3, streak: 0.14, bloom: 0.06, vignette: 0.3, fade: 1 - smoother(59.0, 59.98, t) }, starGain: 0.6,
        shadowC: hero, shadowR: 60, nearC: hero, nearR: 14,
      };
    },
  ];

  function chaseSpec(t, pos, target, focal, hero, extra = {}) {
    return Object.assign({
      pos, target, focal, sectorKm: CHASE_KM, haze: 1, ringNear: 60,
      grade: { exposure: 1.12, autoAmt: 0.5 }, starGain: 0.35,
      shadowC: hero, shadowR: 150, nearC: hero, nearR: 28,
    }, extra);
  }

  const SWARM_POS = (() => {
    const tr = path3([[38, 4050, 620, 2850], [39.3, 5300, 520, 2250], [40.5, 5750, 360, 1450], [41.5, 5050, 160, 700], [42.35, 3850, -10, 190], [43, 2850, -45, 60]]);
    return (t) => { const v = tr(t); return BL(v.x, v.y, v.z); };
  })();
  const SWARM_LOOK = (() => {
    const tr = path3([[38, 5000, 150, -150], [39.3, 4300, 120, -80], [40.5, 3250, -40, 0], [41.5, 2900, -60, 0], [42.35, 2000, -60, 0], [43, 1500, -100, 0]]);
    return (t) => { const v = tr(t); return BL(v.x, v.y, v.z); };
  })();
  const CHARGE_POS = path3([[43, -560, -265, 470], [44.3, 60, -250, 400], [45.4, 800, -215, 260], [46.1, 1380, -168, 108], [46.55, 1440, -140, 8], [47, 1392, -138, 0]]);
  const CHARGE_LOOK = path3([[43, -160, -120, 0], [44.3, 480, -125, 0], [45.4, 1150, -135, 0], [46.1, 900, -138, 0], [46.55, 300, -138, 0], [47, 0, -138, 0]]);

  let battleRef = null;
  const _q = new THREE.Quaternion();

  return {
    CUTS,
    override: null,   // set by the interactive page for free and follow cameras
    range(t) {
      const i = segment(t);
      return [CUTS[i], CUTS[i + 1]];
    },
    camera(t, battle) {
      battleRef = battle;
      const i = segment(t);
      const s = SEG[i](t);
      const fwd = s.fwd ? s.fwd.clone().normalize() : s.target.clone().sub(s.pos).normalize();
      const upHint = (s.up || V3(0, 1, 0)).clone().normalize();
      const right = V3().crossVectors(fwd, upHint).normalize();
      const up = V3().crossVectors(right, fwd).normalize();
      const tanx = 18 / s.focal;

      // operator: slow drift, small tremor, and shake from nearby violence
      const hand = s.hand ?? 0.003;
      let yaw = (fbm1(t * 0.55, 11 + i) * 2.2 + fbm1(t * 2.7, 31 + i) * 0.35) * hand * tanx * 2.2;
      let pitch = (fbm1(t * 0.62, 47 + i) * 2.0 + fbm1(t * 3.1, 71 + i) * 0.35) * hand * tanx * 2.2;
      let roll = (s.roll || 0) + fbm1(t * 0.4, 83 + i) * hand * 1.6;
      for (const [t0, where, amp, reach] of shakeList()) {
        const a = t - t0;
        if (a < 0 || a > 1.2 || t0 < CUTS[i] - 0.05) continue;
        const k = amp * Math.min(1, reach / Math.max(1, where().distanceTo(s.pos))) * Math.exp(-a * 5.5) * Math.min(1, a * 30);
        yaw += noise1(a * 31, 5) * k * 1.6;
        pitch += noise1(a * 29, 9) * k * 1.6;
        roll += noise1(a * 23, 13) * k * 1.2;
      }
      // jolt as time snaps back
      const j = t - 37.5;
      if (j > 0 && j < 0.6) {
        const k = 0.024 * Math.exp(-j * 7);
        yaw += noise1(j * 34, 2) * k * 2;
        pitch += noise1(j * 31, 4) * k * 2;
      }
      fwd.addScaledVector(right, yaw).addScaledVector(up, pitch).normalize();
      _q.setFromAxisAngle(fwd, roll);
      up.applyQuaternion(_q);
      right.crossVectors(fwd, up).normalize();
      up.crossVectors(right, fwd).normalize();

      const grade = Object.assign({}, DEFAULT_GRADE, s.grade);
      grade.exposure *= flashDip(t);

      const cam = {
        pos: s.pos.clone(), fwd, up, upv: up, right, focal: s.focal,
        sectorKm: s.sectorKm || FLEET_KM, focus: s.focus, fstop: s.fstop,
        haze: s.haze || 0, ringNear: s.ringNear || 0.01, starGain: s.starGain ?? 0.6,
        grade, dawn: s.dawn, shadowC: s.shadowC, shadowR: s.shadowR, nearC: s.nearC, nearR: s.nearR, glint: s.glint,
      };
      if (this.override) this.override(cam, t, battle);
      return cam;
    },
  };
})();

Object.assign(Battle.prototype, {
  shotRange(t) {
    return Shots.range(t);
  },
});
