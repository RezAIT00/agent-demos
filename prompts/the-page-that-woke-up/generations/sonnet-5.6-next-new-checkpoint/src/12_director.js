/* the director: one continuous camera, the page's own transform, and the light of each stage */
const Director = (() => {
  const GROUND = -600;
  const BLOOM = [0, 2000, -6500];
  const TREE = [0, GROUND, -8400];

  // Catmull-Rom in time through keys; "stop" keys have no velocity
  function path(keys) {
    const n = keys.length, dim = keys[0].v.length;
    const m = keys.map((k, i) => {
      if (i === 0 || i === n - 1 || k.stop) return new Array(dim).fill(0);
      const a = keys[i - 1], b = keys[i + 1];
      return k.v.map((_, d) => (b.v[d] - a.v[d]) / (b.t - a.t));
    });
    return (t, out) => {
      if (t <= keys[0].t) { for (let d = 0; d < dim; d++) out[d] = keys[0].v[d]; return out; }
      if (t >= keys[n - 1].t) { for (let d = 0; d < dim; d++) out[d] = keys[n - 1].v[d]; return out; }
      let i = 0; while (t > keys[i + 1].t) i++;
      const a = keys[i], b = keys[i + 1], h = b.t - a.t, s = (t - a.t) / h, s2 = s * s, s3 = s2 * s;
      for (let d = 0; d < dim; d++) out[d] = (2 * s3 - 3 * s2 + 1) * a.v[d] + (s3 - 2 * s2 + s) * h * m[i][d] + (-2 * s3 + 3 * s2) * b.v[d] + (s3 - s2) * h * m[i + 1][d];
      return out;
    };
  }

  function create(THREE, story, model) {
    // the distance at which the flat page exactly fills the eye
    const HOME_Z = V.h / 2 / Math.tan(15 * Math.PI / 180);
    const [, tIn, tOut, tWorld, tBloom, tHome] = story.T;
    const scroll0 = Math.round(story.sample(tIn + 1.4)[2]);
    const snap0 = Float32Array.from(story.sample(tIn + 1.4));
    const cookie = [snap0[1], snap0[0]];
    const K = {
      x0: tIn + 1.0, x1: tIn + 1.9,
      tilt0: tIn + 1.95, tilt1: tIn + 4.9,
      road0: tOut - 1.0, road1: tOut + 2.6,
      roll0: tOut + 0.8, roll1: tOut + 5.6,
      release0: tOut - 0.45, release1: tOut + 4.6,
      tree0: tOut + 4.5, tree1: tWorld + 4.0,
      settle0: tWorld - 3.4, settle1: tWorld + 5.0,
      gather0: tBloom - 1.8, gather1: tBloom + 2.2,
      home0: tHome + 0.15, home1: 57.15,
      back0: 57.2, back1: 57.6,
      tIn, tOut, tWorld, tBloom, tHome,
    };

    const camPath = path([
      { t: K.x0, v: [0, 0, HOME_Z, 0, 0, 0, 30], stop: true },
      { t: K.x1, v: [0, 0, HOME_Z, 0, 0, 0, 30], stop: true },
      { t: tIn + 3.8, v: [-1080, 190, 2230, 0, -60, -90, 32] },
      { t: tIn + 6.0, v: [-1250, -2200, 1250, 0, -430, 40, 36] },
      { t: tOut + 0.6, v: [-1500, 360, 2500, 0, -300, -300, 36] },
      { t: tOut + 4.0, v: [-1550, 1380, 4850, 0, 60, -2600, 38] },
      { t: tOut + 8.0, v: [760, 760, 2750, -60, 260, -3000, 40] },
      { t: tWorld + 0.4, v: [520, 430, 1400, 0, 480, -4500, 42] },
      { t: tWorld + 5.2, v: [-660, 260, -900, 60, 780, -7000, 44] },
      { t: tWorld + 10.0, v: [430, 640, -2500, 0, 1400, -8000, 43] },
      // close on the bud as it opens, then drawing back as it grows
      { t: tBloom + 0.8, v: [-400, 1680, -3050, 0, 2000, -6500, 39] },
      { t: tBloom + 4.5, v: [60, 2050, -1900, 0, 2000, -6500, 39] },
      { t: tHome + 0.1, v: [340, 2150, -1520, 0, 2000, -6500, 39] },
      // draw well back first, so everything streams toward the page from the far side
      { t: tHome + 1.0, v: [260, 1250, 900, 0, 900, -4600, 36] },
      { t: tHome + 2.05, v: [60, 230, 2230, 0, 90, -1400, 31] },
      { t: K.home1, v: [0, 0, HOME_Z, 0, 0, 0, 30], stop: true },
    ]);
    const focusPath = path([
      { t: K.x0, v: [HOME_Z] }, { t: tIn + 6.4, v: [2200] }, { t: tOut + 4, v: [6000] }, { t: tOut + 8, v: [4000] },
      { t: tWorld + 0.4, v: [3800] }, { t: tWorld + 5.2, v: [4200] }, { t: tWorld + 10, v: [4800] }, { t: tBloom + 0.8, v: [3450] }, { t: tBloom + 4.5, v: [4600] }, { t: tHome, v: [4950] }, { t: K.home1, v: [HOME_Z], stop: true },
    ]);

    const sm = U.smoother;
    const qTilt = new THREE.Quaternion(), qRoad = new THREE.Quaternion(), qA = new THREE.Quaternion();
    const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);
    qRoad.setFromAxisAngle(X, -Math.PI / 2).multiply(qA.setFromAxisAngle(Z, Math.PI));
    const ROAD_POS = new THREE.Vector3(0, GROUND + 27, -800);

    const S = {
      matrix: new THREE.Matrix4(), quat: new THREE.Quaternion(), pos: new THREE.Vector3(), normal: new THREE.Vector3(),
      eye: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30,
    };
    const tmp = [0, 0, 0, 0, 0, 0, 0], tmpF = [0];

    // everything about the scene at time t
    function at(t) {
      const tilt = sm(K.tilt0, K.tilt1, t), road = sm(K.road0, K.road1, t);
      qTilt.setFromAxisAngle(X, -tilt * 1.12);
      S.quat.copy(qTilt).slerp(qRoad, road);
      S.pos.set(0, 0, 0).lerp(ROAD_POS, road);
      S.matrix.compose(S.pos, S.quat, ONE);
      S.normal.set(0, 0, 1).applyQuaternion(S.quat);
      S.t = t; S.road = road; S.tilt = tilt;
      S.spread = sm(K.tilt0 + 0.1, K.tilt0 + 2.8, t) * (1 - 0.86 * road);
      S.roll = sm(K.roll0 - 0.8, K.roll0 + 0.2, t);
      S.rollFront = U.lerp(scroll0 + 1240, model.doc.h + 700, U.smooth(K.roll0, K.roll1, t));
      camPath(t, tmp);
      S.eye.set(tmp[0], tmp[1], tmp[2]); S.look.set(tmp[3], tmp[4], tmp[5]); S.fov = tmp[6];
      const narrow = Math.min(2.2, Math.max(1, (16 / 9) / (V.w / V.h)));
      if (narrow > 1) {
        const away = sm(tIn + 1.9, tIn + 4, t) * (1 - sm(tHome + 1, K.home1, t));
        S.fov = 2 * Math.atan(Math.tan(S.fov * Math.PI / 360) * U.lerp(1, narrow, away * 0.85)) * 180 / Math.PI;
      }
      // a slow breath of the hand-held rig, still when it meets the page
      const w = sm(tIn + 2, tIn + 5, t) * (1 - sm(tHome, tHome + 2, t));
      S.eye.x += U.noise3(t * 0.23, 2.1, 0) * 14 * w; S.eye.y += U.noise3(t * 0.19, 7.7, 0) * 11 * w;
      S.focus = focusPath(t, tmpF)[0];
      const away = 1 - sm(tHome + 1.95, K.home1 - 0.05, t);
      S.lit = sm(tIn + 1.8, tIn + 3.4, t) * (1 - sm(tHome + 1.2, K.home1 - 0.05, t));
      S.cine = sm(tIn + 2.2, tIn + 3.9, t) * (1 - sm(tHome + 1.6, K.home1, t));
      S.space = sm(tIn + 1.9, tIn + 3.2, t) * away;
      S.dawn = sm(tOut + 0.8, tOut + 9.5, t) * (1 - 0.55 * sm(tBloom - 1.8, tBloom + 1.2, t));
      S.aurora = (0.2 * sm(tIn + 2.0, tIn + 5.0, t) + 0.8 * sm(tOut + 1.0, tOut + 7.0, t)) * away;
      S.night = sm(K.gather0 - 0.2, K.gather0 + 2.6, t) * (1 - sm(tHome + 0.2, tHome + 1.9, t));
      S.ground = sm(tOut + 0.2, tOut + 3.6, t) * (1 - sm(tBloom - 1.4, tBloom + 0.8, t)) * (1 - sm(tHome + 0.4, tHome + 1.8, t));
      S.fog = 0.000022 * sm(tOut, tOut + 5, t) * (1 - sm(tHome + 0.5, tHome + 2, t)) * (1 - S.night);
      S.frame = sm(tOut - 0.5, tOut + 0.9, t) * (1 - sm(tOut + 5.5, tOut + 8.0, t));
      S.stars = sm(tIn + 1.8, tIn + 4, t) * (1 - 0.7 * S.dawn) * away;
      S.world = sm(tWorld - 3.0, tWorld + 2.0, t);
      S.gather = sm(K.gather0, K.gather1, t);
      S.home = sm(K.home0, K.home1, t);
      S.exposure = 0.92;
      S.glow = (0.3 + 0.04 * S.world + 0.16 * S.gather) * S.cine;
      S.shafts = sm(tOut + 4, tOut + 10, t) * (1 - S.gather) * 0.34;
      S.aperture = 5.5 * sm(tIn + 2.5, tIn + 5, t) * (1 - 0.5 * S.road) + 6 * S.world * (1 - 0.6 * S.gather) + 3 * S.road * (1 - S.world);
      S.aperture *= 1 - sm(tHome + 0.8, tHome + 2.2, t);
      return S;
    }

    // page pixels to the page's own flat coordinates
    const localX = px => px - V.w / 2;
    const localY = (py, layer) => V.h / 2 - (layer === 0 ? py - scroll0 : py);
    const homeY = py => V.h / 2 - py;

    // the flower: a slowly turning frame facing the visitor
    const bq = new THREE.Quaternion(), bq2 = new THREE.Quaternion();
    // the rings turn at their own rates, so the arms wind into spirals while the flower is open
    const bloomClock = t => U.smooth(tBloom - 1, tBloom + 1.2, t) * (t - tBloom);
    const rate = r => 0.19 - 0.25 * U.smooth(480, 1050, r) + 0.11 * U.smooth(1150, 1750, r);
    const spinAt = (r, t) => bloomClock(t) * rate(r) + 0.12 * U.smooth(tBloom - 2, tBloom + 6, t);
    // everything gathers into a closed bud (0) that opens (1), the outer whorl first
    const openAt = (r, t) => { const d = U.clamp((1800 - r) / 1400) * 1.5; return U.smoother(tBloom - 0.3 + d, tBloom + 2.3 + d, t); };
    // then waves travel out from the heart
    const waveAt = (r, t) => Math.sin((t - tBloom) * 2.1 - r * 0.0056) * U.smooth(tBloom + 1.5, tBloom + 3.5, t);
    function bloomPoint(r, ang, depth, t, out) {
      const shut = 1 - openAt(r, t), wave = waveAt(r, t);
      const rr = r * (1 - 0.45 * shut) * (1 + 0.024 * wave);
      const a = ang + spinAt(r, t);
      out.set(BLOOM[0] + Math.cos(a) * rr, BLOOM[1] + Math.sin(a) * rr, BLOOM[2] + depth + shut * r * 0.5 + wave * 26);
      return out;
    }
    // orientation of something lying in the flower: "up" points outward, tipped toward or away
    function bloomQuat(ang, tip, t, out, r, twist = 0) {
      bq.setFromAxisAngle(Z, ang + spinAt(r, t) - Math.PI / 2);
      // r = 0 marks something that never folds
      bq2.setFromAxisAngle(X, r > 0 ? tip + (1 - openAt(r, t)) * 1.15 + 0.16 * waveAt(r, t) : tip);
      out.copy(bq).multiply(bq2);
      if (twist) out.multiply(bq2.setFromAxisAngle(Z, twist));
      return out;
    }

    return { at, S, K, T: story.T, scroll0, cookie, localX, localY, homeY, bloomPoint, bloomQuat, bloomClock, spinAt, openAt, waveAt, HOME_Z, GROUND, BLOOM, TREE };
  }
  return { create, GROUND, BLOOM, TREE };
})();
