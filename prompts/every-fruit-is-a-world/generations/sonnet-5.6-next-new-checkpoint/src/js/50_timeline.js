// ---------------------------------------------------------------- layout, knife choreography and the one continuous camera move
const LAYOUT = {
  kiwi: { x: 0, z: 0, yaw: 0 },
  dragon: { x: 134, z: -92, yaw: Math.PI / 2 },
  melon: { x: -24, z: -196, yaw: Math.PI / 2 },
  orange: { x: -158, z: -22, yaw: Math.PI / 2 },
  pom: { x: -102, z: 114, yaw: 0.12 },
  fig: { x: 146, z: 40, yaw: 0.35 },
  passion: { x: 168, z: 112, yaw: -0.2 },
  lime: { x: 108, z: 132, yaw: 0.3 },
};

// camera key: [t, frame, [target], azimuth deg, elevation deg, distance mm, aperture mm, exposure, vertical fov deg]
// (20.4 deg = the 100 mm macro; inside a world the lens widens like a probe lens)
// frame 'W' = kitchen; otherwise the resting face of that fruit (face coords: y up from the cut)
const CAM_KEYS = [
  // the hook: knife halfway through the kiwi, the half swinging its world to the lens
  [-2.0, 'W', [14, 29, 0], 6, 54, 186, 6.5, 1.3],
  [0.0, 'W', [14, 29, 0], 10, 52, 170, 6.5, 1.3],
  [1.0, 'W', [18, 29, 0], 14, 49, 164, 6.5, 1.3],
  [2.1, 'kiwi:0', [1, 0, 1], 2, 50, 156, 6.0, 1.28],
  // into the rainforest
  [3.0, 'kiwi:0', [-3, 0, -5], -16, 42, 118, 4.6, 1.15],
  [4.0, 'kiwi:0', [-6, 0.5, -9], -26, 34, 82, 3.0, 1.08],
  [5.0, 'kiwi:0', [-8, 0.5, -6], -8, 31, 54, 2.0, 1.08],
  [6.1, 'kiwi:0', [-1.0, -2.0, -2.0], 18, 36, 39, 1.0, 1.08],
  [6.95, 'kiwi:0', [2.0, -1.0, -3.5], 40, 35, 28, 0.8, 1.08],
  [7.85, 'kiwi:0', 'hero', 55, 22, 6.7, 0.24, 1.1],
  [8.55, 'kiwi:0', 'hero', 58, 22, 5.8, 0.22, 1.1],
  [8.85, 'kiwi:0', 'hero', 57, 24, 6.4, 0.24, 1.1],
  [9.45, 'kiwi:0', [4.0, 2.0, -4.0], 50, 40, 58, 1.8, 1.12],
  // dragonfruit: the blade finishes its stroke and the halves fall away
  [10.2, 'W', [134, 42, -90], 56, 36, 430, 9.0, 1.15],
  [11.0, 'W', [134, 36, -72], 32, 45, 330, 7.5, 1.15],
  [11.9, 'dragon:1', [0, 0, 0], 0, 39, 165, 4.5, 1.08],
  [12.8, 'dragon:1', [-7, 3.4, -2], 20, 8.5, 31, 0.8, 1.02, 29],
  [13.75, 'dragon:1', [-13, 3.4, 3], -24, 7, 24, 0.55, 1.02, 32],
  // watermelon: the wedge splits, then a fast run down the canyon (generated below)
  [14.35, 'W', [50, 28, -90], -22, 50, 560, 8.0, 1.08],
  [14.85, 'W', [-20, 50, -178], -26, 30, 430, 9.0, 1.08],
  [15.85, 'melon:1', [-14, -2, -2], 12, 52, 300, 6.0, 1.05],
  // blood orange
  [19.55, 'W', [-70, 30, -108], 28, 46, 430, 9.0, 1.06],
  [20.25, 'W', [-154, 40, -32], 45, 33, 322, 7.5, 1.04],
  [21.0, 'W', [-158, 30, -40], 28, 40, 235, 6.0, 1.0],
  [21.8, 'orange:0', [0, 0, 0], 8, 44, 150, 4.5, 0.93],
  [22.75, 'orange:0', [0, 1, 4], -6, 28, 74, 2.4, 0.92],
  [23.65, 'orange:0', [0, 2.6, 6], -22, 13, 30, 0.9, 0.92, 27],
  // pomegranate: lift out of the citadel first, then travel
  [23.98, 'orange:0', [0, 1.5, 3], -16, 46, 128, 2.6, 0.95],
  [24.4, 'W', [-128, 32, 45], 2, 57, 450, 7.5, 0.99],
  [25.15, 'W', [-100, 48, 108], 40, 30, 280, 7.0, 1.02],
  [26.3, 'pom:0', [0, 0, 0], 40, 42, 190, 5.5, 0.9],
  [27.4, 'pom:0', [2, 2, 4], 25, 25, 72, 2.2, 0.86],
  [28.45, 'pom:0', [4, 3.6, 10], 10, 13, 30, 0.8, 0.86, 31],
  [29.4, 'pom:0', [0, 4.4, 4], -6, 19, 44, 1.2, 0.86, 27],
  // the whole table: every face a world
  [30.8, 'W', [-80, 18, 0], 17, 43, 760, 8.0, 1.12, 25],
  [32.0, 'W', [-70, 26, -56], 27, 39, 1400, 11.0, 1.12, 29],
  [33.1, 'W', [-58, 24, -48], 21, 39, 1300, 11.0, 1.12, 29],
  // the last drop
  [34.6, 'kiwi:0', [0.6, 14, -0.6], -8, 21, 175, 5.0, 1.12],
  [35.9, 'kiwi:0', [0.6, 7, -0.6], -10, 28, 112, 3.6, 1.1],
  [37.3, 'kiwi:0', [0.6, -2.2, -0.6], -10, 40, 56, 1.9, 1.1],
  [40.0, 'kiwi:0', [0.6, -1.8, -0.6], -13, 45, 80, 2.7, 1.1],
  [42.0, 'kiwi:0', [0.6, -1.8, -0.6], -14, 46, 84, 2.7, 1.1],
];
const FLIGHT = { t0: 16.6, t1: 18.45 };
// gentle reframes (fractions of the frame height) that keep leaves in shot while the orange fills the picture
const NUDGES = [{ t: 20.65, s: 0.35, right: 0.1, up: 0.07, zoom: 1.15 }, { t: 24.0, s: 0.3, right: 0.07, up: 0.1, zoom: 1.1 }, { t: 21.0, s: 0.16, right: 0, up: 0, zoom: 1.08 }];
// the canyon run, in the melon's face frame: skim the mesa tops, look down the gorge
function canyonKeys(fruits) {
  const M = fruits.melon.restMatrix(1), along = fruits.melon.fx.along;
  const at = (u) => {
    if (u > 0.995) { const a = along(0.9, 0), b = along(0.995, 0); return b.clone().add(b.clone().sub(a).multiplyScalar((u - 0.995) / 0.095)); }
    if (u < 0) { const a = along(0.1, 0), b = along(0, 0); return b.clone().add(b.clone().sub(a).multiplyScalar(-u / 0.1)); }
    return along(u, 0);
  };
  const out = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const k = i / n, t = lerp(FLIGHT.t0, FLIGHT.t1, k);
    const u = lerp(0.1, 0.68, k * k * (3 - 2 * k) * 0.25 + k * 0.75);
    const pos = at(u - 0.2), tgt = at(u + 0.07);
    // damp the zig-zag so the flight sweeps rather than shakes
    const mid = at(u - 0.2).lerp(at(u + 0.07), 0.5);
    pos.x = lerp(pos.x, mid.x + (pos.x - mid.x), 1); pos.z = pos.z * 0.6;
    tgt.z = tgt.z * 0.85;
    pos.y = 14.2 + 9 * smooth(0.22, 0.0, k) + 2.5 * smooth(0.9, 1.0, k);
    tgt.y = 4.6 - 1.2 * smooth(0.9, 1.0, k);
    out.push([t, 'P', tgt.applyMatrix4(M), pos.applyMatrix4(M), 0.7, 1.03, 33]);
  }
  // climb out over the salt cliffs and the forest of the green rind
  const P = (x, y, z) => V3(x, y, z).applyMatrix4(M);
  out.push([18.95, 'P', P(74, 1, -27), P(34, 38, 4), 1.0, 1.04, 34]);
  return out;
}

class CameraRig {
  constructor(fruits) {
    this.fruits = fruits;
    this.rest = {};
  }
  frameMatrix(name) {
    if (name === 'W') return null;
    if (!this.rest[name]) {
      const [f, i] = name.split(':');
      this.rest[name] = this.fruits[f].restMatrix(Number(i));
    }
    return this.rest[name];
  }
  eval(t) {
    if (!this.track) {
      const rows = [];
      let prevAz = 0;
      const keys = CAM_KEYS.concat(canyonKeys(this.fruits)).sort((a, b) => a[0] - b[0]);
      for (const k of keys) {
        let [tt, frame, tgt, az, el, d, ap, ex, fov = 20.4] = k;
        let M = null, target, dir;
        if (frame === 'P') {
          const off = k[3].clone().sub(tgt);
          d = off.length(); ap = k[4]; ex = k[5]; fov = k[6] || 20.4;
          target = tgt.clone(); dir = off.divideScalar(d);
        } else {
          M = this.frameMatrix(frame);
          const a = az * DEG, e = el * DEG;
          target = tgt === 'hero' ? this.fruits.kiwi.fx.hero.clone() : V3(...tgt);
          dir = V3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
        }
        if (M) {
          target.applyMatrix4(M);
          // azimuth stays a kitchen azimuth; only the target and elevation follow the face tilt
          const up = V3(0, 1, 0).transformDirection(M);
          const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), up);
          dir.applyQuaternion(q);
        }
        let waz = Math.atan2(dir.x, dir.z);
        const wel = Math.asin(clamp(dir.y, -1, 1));
        while (waz - prevAz > Math.PI) waz -= TAU;
        while (waz - prevAz < -Math.PI) waz += TAU;
        prevAz = waz;
        rows.push([tt, [target.x, target.y, target.z, waz, wel, Math.log(d), Math.log(ap), ex, fov]]);
      }
      const wide = smoothTrack(rows, 0.42), tight = smoothTrack(rows, 0.13);
      this.track = (t) => {
        const w = Math.max(smooth(FLIGHT.t0 - 0.35, FLIGHT.t0 + 0.15, t) * (1 - smooth(FLIGHT.t1 - 0.15, FLIGHT.t1 + 0.35, t)), 0.8 * smooth(7.5, 8.0, t) * (1 - smooth(8.8, 9.2, t)));
        if (w <= 0) return wide(t);
        const a = wide(t), b = tight(t);
        return a.map((x, i) => lerp(x, b[i], w));
      };
    }
    const v = this.track(t);
    const target = V3(v[0], v[1], v[2]);
    let dist = Math.exp(v[5]);
    const dir = V3(Math.cos(v[4]) * Math.sin(v[3]), Math.sin(v[4]), Math.cos(v[4]) * Math.cos(v[3]));
    for (const n of NUDGES) {
      const w = Math.exp(-0.5 * ((t - n.t) / n.s) ** 2);
      if (w < 0.002) continue;
      const right = V3(dir.z, 0, -dir.x).normalize(), up = right.clone().cross(dir).negate();
      const frameH = 2 * dist * Math.tan((v[8] * DEG) / 2);
      target.addScaledVector(right, n.right * frameH * w).addScaledVector(up, n.up * frameH * w);
      dist *= 1 + (n.zoom - 1) * w;
    }
    const pos = dir.multiplyScalar(dist).add(target);
    return { pos, target, dist, aperture: Math.exp(v[6]), exposure: v[7], fov: v[8] };
  }
}

// ---------- light and sky of each world (the kitchen's late-morning sun otherwise)
const SUN_KITCHEN = { sun: [10.4, 9.3, 7.6], dir: [-0.40, 0.56, -0.72], amb: [1, 1, 1] };
const MOODS = {
  kitchen: Object.assign({ top: [0.3, 0.6, 1.2], hor: [1.2, 1.2, 1.1], glow: [0, 0, 0], w: 0, stars: 0, cloud: 0, ex: 1 }, SUN_KITCHEN),
  kiwi: { sun: [10.6, 9.6, 7.8], dir: [-0.45, 0.55, -0.7], amb: [0.95, 1.03, 1.05], top: [0.10, 0.34, 0.95], hor: [0.95, 1.3, 1.35], glow: [0.7, 0.6, 0.3], w: 0.92, stars: 0, cloud: 0.75, ex: 1 },
  dragon: { sun: [6.4, 2.6, 2.4], dir: [-0.66, 0.24, -0.70], amb: [0.46, 0.38, 0.92], top: [0.012, 0.016, 0.17], hor: [0.78, 0.10, 0.28], glow: [2.2, 0.62, 0.10], w: 1, stars: 1, cloud: 0.45, ex: 1.04 },
  melon: { sun: [12.0, 9.6, 6.9], dir: [-0.62, 0.55, -0.45], amb: [1.0, 0.95, 0.95], top: [0.03, 0.22, 0.95], hor: [0.55, 0.95, 1.45], glow: [0.6, 0.45, 0.25], w: 1, stars: 0, cloud: 0.4, ex: 1 },
  orange: { sun: [11.0, 5.6, 2.3], dir: [-0.82, 0.26, -0.40], amb: [0.62, 0.52, 0.78], top: [0.005, 0.10, 0.85], hor: [1.5, 0.55, 0.14], glow: [2.2, 1.0, 0.25], w: 1, stars: 0.25, cloud: 0.65, ex: 0.95 },
  pom: { sun: [9.0, 6.0, 4.2], dir: [-0.45, 0.42, -0.79], amb: [0.55, 0.40, 0.55], top: [0.0, 0.055, 0.50], hor: [0.52, 0.22, 0.70], glow: [1.5, 0.8, 0.3], w: 0.95, stars: 0, cloud: 0.35, ex: 0.92 },
};
// [t, mood, fruit whose rim bounds the world, half index, rx, rz]
const MOOD_KEYS = [
  [-9, 'kitchen'], [3.4, 'kitchen'], [4.9, 'kiwi', 'kiwi', 0, 27, 28], [8.5, 'kiwi', 'kiwi', 0, 27, 28], [9.5, 'kitchen', 'kiwi', 0, 27, 28],
  [11.0, 'kitchen', 'dragon', 1, 56, 40], [12.2, 'dragon', 'dragon', 1, 56, 40], [13.85, 'dragon', 'dragon', 1, 56, 40], [14.5, 'kitchen', 'dragon', 1, 56, 40],
  [15.5, 'kitchen', 'melon', 1, 100, 56], [16.5, 'melon', 'melon', 1, 100, 56], [19.0, 'melon', 'melon', 1, 100, 56], [19.7, 'kitchen', 'melon', 1, 100, 56],
  [21.3, 'kitchen', 'orange', 0, 35, 35], [22.3, 'orange', 'orange', 0, 35, 35], [23.9, 'orange', 'orange', 0, 35, 35], [24.6, 'kitchen', 'orange', 0, 35, 35],
  [25.9, 'kitchen', 'pom', 0, 44, 44], [27.1, 'pom', 'pom', 0, 44, 44], [29.2, 'pom', 'pom', 0, 44, 44], [30.3, 'kitchen', 'pom', 0, 44, 44], [99, 'kitchen'],
];
const _mc = {};
function moodAt(t, fruits) {
  let i = 0;
  while (i < MOOD_KEYS.length - 2 && t >= MOOD_KEYS[i + 1][0]) i++;
  const a = MOOD_KEYS[i], b = MOOD_KEYS[i + 1];
  const f = smooth(a[0], b[0], t);
  const A = MOODS[a[1]], B = MOODS[b[1]];
  const v3 = (k) => V3(lerp(A[k][0], B[k][0], f), lerp(A[k][1], B[k][1], f), lerp(A[k][2], B[k][2], f));
  const ref = a[2] && fruits[a[2]] ? a : (b[2] && fruits[b[2]] ? b : null);
  let centre = V3(0, -9999, 0), rad = V2(1, 1);
  if (ref) {
    const key = ref[2] + ref[3];
    if (!_mc[key]) _mc[key] = V3().setFromMatrixPosition(fruits[ref[2]].restMatrix(ref[3]));
    centre = _mc[key]; rad = V2(ref[4], ref[5]);
  }
  const sunDir = v3('dir').normalize();
  return { sun: v3('sun'), sunDir, amb: v3('amb'), top: v3('top'), hor: v3('hor'), glow: v3('glow'), w: ref ? lerp(A.w, B.w, f) : 0, stars: lerp(A.stars, B.stars, f), cloud: lerp(A.cloud, B.cloud, f), ex: lerp(A.ex, B.ex, f), centre, rad };
}

// knife keys: [t, [x, edgeY, z], yaw, rock, lean, contactX]
const KNIFE_KEYS = (() => {
  const H = Math.PI / 2, dr = LAYOUT.dragon, me = LAYOUT.melon, or = LAYOUT.orange, pm = LAYOUT.pom;
  const k = (t, x, y, z, yaw, rock = -0.05, lean = 0, cx = 120) => [t, [x, y, z], yaw, rock, lean, cx];
  return [
    k(-3.0, 0, 62, 2, 0, -0.13, 0, 170), k(-1.2, 0, 40, 2, 0, -0.13, 0, 170), k(0.0, -0.2, 27, 2, 0, -0.13, 0, 170),
    k(1.2, -0.3, 13, 2, 0, -0.12, 0, 170), k(2.5, -0.3, 0.3, 2, 0, -0.09, 0, 170), k(3.1, -0.3, 0.4, 2, 0, -0.09, 0, 170),
    k(4.2, -8, 70, 6, 0), k(5.8, 60, 150, -50, 0.9), k(7.3, dr.x, 110, dr.z, H),
    // dragonfruit: parts at 10.0
    k(8.25, dr.x, 82, dr.z, H, -0.05), k(9.5, dr.x, 46, dr.z, H, -0.03), k(11.0, dr.x, 0.4, dr.z, H, -0.005), k(11.2, dr.x, 2, dr.z, H, -0.01),
    // watermelon: parts at 15.0
    k(11.75, 62, 126, -168, H), k(12.4, me.x, 104, me.z, H, -0.04), k(13.9, me.x, 60, me.z, H, -0.03), k(15.9, me.x, 0.4, me.z, H, -0.005), k(16.15, me.x, 3, me.z, H, -0.01),
    // blood orange: parts at 20.0
    k(17.2, -110, 150, -100, 2.1), k(18.3, or.x, 74, or.z, H), k(19.5, or.x, 40, or.z, H, -0.03), k(20.8, or.x, 0.4, or.z, H, -0.005), k(20.98, or.x, 3, or.z, H, -0.01),
    k(21.35, or.x - 120, 34, or.z + 4, H, -0.02), k(22.0, -205, 118, 70, 0.9),
    // pomegranate: parts at 25.0
    k(22.8, pm.x, 94, pm.z, pm.yaw, -0.06), k(24.25, pm.x, 52, pm.z, pm.yaw, -0.05), k(25.95, pm.x, 0.4, pm.z, pm.yaw, -0.005), k(26.2, pm.x, 3, pm.z, pm.yaw, -0.01),
    // laid down along the front of the board for the wide view of the whole table
    k(27.3, -130, 110, 150, 0.8), k(28.9, -26, 0.4, 212, H, 0.0, -H, 100), k(30.2, -26, 0.4, 212, H, 0.0, -H, 100), k(31.5, -26, 0.4, 212, H, 0.0, -H, 100),
    // then up and over to the kiwi, where the last bead of juice gathers on its edge
    k(32.4, 14, 104, 88, 1.38, -0.06, -0.1, 170), k(33.25, 47.95, 66.9, 0.6, 1.42, -0.16, 0.25, 188), k(34.9, 47.95, 66.9, 0.6, 1.42, -0.16, 0.25, 188),
    k(35.5, 47.95, 68, 0.6, 1.42, -0.16, 0.25, 188), k(36.3, 10, 128, -24, 1.42, -0.1, 0.3, 170), k(37.2, -96, 120, 50, 1.6, -0.06, -0.6, 140),
    k(38.3, -26, 0.4, 212, H, 0.0, -H, 100), k(40.0, -26, 0.4, 212, H, 0.0, -H, 100), k(43.0, -26, 0.4, 212, H, 0.0, -H, 100),
  ];
})();
const knifeTrack = hermiteTrack(KNIFE_KEYS.map((k) => [k[0], [k[1][0], k[1][1], k[1][2], k[2], k[3], k[4], k[5]]]));
function poseKnife(knife, t) {
  const v = window.__knife || knifeTrack(t);
  const p = V3(v[0], Math.max(0.2, v[1]), v[2]);
  knifeMatrix(knife.group.matrix, p, v[3], v[4], v[5], v[6]);
  knife.group.matrixWorldNeedsUpdate = true;
}
