// ---------------------------------------------------------------------------
// The 60-second film: scripted events and the camera. All times in seconds.
// ---------------------------------------------------------------------------
const filmShipX = t => { let x = 0; const dt = 0.25; for (let s = 0; s < t; s += dt) x += filmWeather(s + dt / 2).speed * dt; return x; };

// a focused wave group timed so that a great crest lifts the ship in the trough shot
const FILM_FOCUS = (() => {
  const a = 40 * DEG;
  return { x: filmShipX(45.15) + 5, z: -3, t: 45.15, A: 3.9, dx: Math.cos(a), dz: Math.sin(a), L: 112 };
})();

const FILM_STRIKES = [
  { t: 37.35, az: -128, dist: 2400, seed: 3 },
  { t: 39.05, az: 152, dist: 1500, seed: 11 },
  { t: 40.42, az: -118, dist: 860, seed: 23 },
  { t: 41.12, az: -64, dist: 1150, seed: 29 },
  { t: 42.55, az: 96, dist: 1900, seed: 31 },
  { t: 44.30, az: -98, dist: 640, seed: 47 },
  { t: 45.16, az: -62, dist: 520, seed: 59 },
  { t: 47.05, az: -140, dist: 2100, seed: 71 },
  { t: 49.20, az: -72, dist: 3100, seed: 83 },
];

// the ship's bell: pairs of strokes for the watches, single strokes for fog
const FILM_BELL = [
  { t: 28.55, kind: 'watch' }, { t: 28.98, kind: 'watch' }, { t: 30.20, kind: 'watch' }, { t: 30.63, kind: 'watch' },
  { t: 32.55, kind: 'fog' }, { t: 34.35, kind: 'fog' }, { t: 53.10, kind: 'watch' }, { t: 53.53, kind: 'watch' },
];

// clapper and bell pose: the clapper reaches the bell exactly on each strike time
const BELL_HIT = 0.36;
function bellPoseFor(strikes, t) {
  let clap = 0, swing = 0;
  for (const s of strikes) {
    const d = t - s.t;
    if (d > -0.42 && d < 1.6) {
      if (d < -0.16) clap += -0.26 * smooth(-0.42, -0.16, d);
      else if (d <= 0) { const u = (d + 0.16) / 0.16; clap += lerp(-0.26, BELL_HIT, u * u); }
      else { clap += BELL_HIT * Math.exp(-d * 6.5) * Math.cos(d * 17); swing += 0.05 * Math.exp(-d * 2.2) * Math.sin(d * 8.5); }
    }
  }
  return { swing, clapper: clamp(clap, -0.34, BELL_HIT) };
}

const bump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
function filmFlog(t) {
  return {
    flyingJib: bump(t, 36.1, 36.5, 37.4, 38.0),
    main_royal: bump(t, 35.9, 36.3, 36.9, 37.3) * 0.7,
    main_tgallant: bump(t, 37.2, 37.6, 38.7, 39.5),
    fore_tgallant: bump(t, 37.7, 38.1, 39.2, 39.9) * 0.8,
    outerJib: bump(t, 37.8, 38.2, 39.0, 39.6),
    spanker: bump(t, 38.3, 38.7, 39.6, 40.2) * 0.55,
    mizzenTopmastStaysail: bump(t, 38.0, 38.4, 39.4, 40.0),
    main_course: bump(t, 39.7, 40.2, 40.9, 41.6) * 0.5,
  };
}

class FilmEvents {
  constructor(track) {
    this.track = track;
    this.strikes = FILM_STRIKES.map(s => {
      const rnd = mulberry32(s.seed * 101);
      const m = track.sample(s.t);
      const a = s.az * DEG;
      const strokes = [{ dt: 0, a: 1.0 }];
      let acc = 0;
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) { acc += 0.05 + rnd() * 0.12; strokes.push({ dt: acc, a: 0.35 + rnd() * 0.6 }); }
      return Object.assign({}, s, { x: m.x + Math.cos(a) * s.dist, z: m.z + Math.sin(a) * s.dist, strokes, delay: s.dist / 343 });
    });
    this.bell = FILM_BELL;
    // green water: the two big seas of the storm, plus any other heavy bow plunge in the gale
    this.green = [{ t: 40.72, strength: 1.0 }, { t: 46.05, strength: 0.82 }];
    for (const s of track.slams) if (s.t > 39 && s.t < 50 && s.strength > 0.75 && this.green.every(g => Math.abs(g.t - s.t) > 2.6)) this.green.push({ t: s.t + 0.25, strength: s.strength * 0.7 });
    this.green.sort((a, b) => a.t - b.t);
    // bow impacts that throw spray: physics plunges plus the two staged seas
    this.slams = track.slams.filter(s => this.green.every(g => Math.abs(g.t - 0.25 - s.t) > 1.2)).map(s => ({ t: s.t, strength: s.strength }));
    for (const g of this.green.slice()) if (g.t > 39) this.slams.push({ t: g.t - 0.22, strength: Math.max(g.strength, 0.85) });
    this.slams.sort((a, b) => a.t - b.t);
    this.slaps = track.slaps;
  }
  strikeEnvelope(s, t) {
    let v = 0;
    for (const k of s.strokes) { const d = t - s.t - k.dt; if (d >= 0 && d < 0.5) v += k.a * Math.exp(-d / 0.055) * (0.78 + 0.22 * Math.sin(d * 210 + k.a * 40)); }
    return v;
  }
  flashAt(t) {
    let best = null;
    for (let i = 0; i < this.strikes.length; i++) {
      const s = this.strikes[i];
      if (t < s.t || t > s.t + 1.0) continue;
      const v = this.strikeEnvelope(s, t);
      if (v > 0.002 && (!best || v > best.intensity)) {
        const near = clamp(1000 / s.dist, 0.3, 1.8);
        best = { intensity: Math.min(v, 1.35), index: i, strike: s, world: V3(s.x, 330, s.z), cloudY: 760, power: 0.23 * near, cloudPower: 0.66 };
      }
    }
    return best;
  }
  bellPose(t) { return bellPoseFor(this.bell, t); }
}

// ---------------------------------------------------------------------------
// Camera. Each shot is a set of keys; curves are monotone cubics so the move
// never overshoots. frame: 'yaw' = stabilised drone that follows the ship,
// 'ship' = carried aboard.
// ---------------------------------------------------------------------------
function makeShot(def) {
  const ks = def.keys;
  const curve = get => makeCurve(ks.map(k => [k.t, get(k)]));
  const c = {
    px: curve(k => k.p[0]), py: curve(k => k.p[1]), pz: curve(k => k.p[2]),
    tx: curve(k => k.at[0]), ty: curve(k => k.at[1]), tz: curve(k => k.at[2]),
    fov: curve(k => k.fov),
  };
  return Object.assign({}, def, {
    eval(t) {
      return { pos: V3(c.px(t), c.py(t), c.pz(t)), target: V3(c.tx(t), c.ty(t), c.tz(t)), fov: c.fov(t) };
    },
  });
}

const FILM_SHOTS = [
  makeShot({ name: 'dawn', t0: 0, t1: 8, frame: 'yaw', minAbove: 0.62, keys: [
    { t: 0.0, p: [-318, 1.15, -128], at: [-120, 4.0, -45], fov: 42 },
    { t: 2.4, p: [-252, 1.25, -108], at: [-60, 5.5, -22], fov: 42 },
    { t: 4.4, p: [-188, 3.0, -90], at: [-8, 10.5, -4], fov: 40 },
    { t: 6.4, p: [-124, 11.5, -68], at: [0, 16, -1], fov: 40 },
    { t: 8.0, p: [-84, 19.5, -52], at: [2, 17.5, 0], fov: 40 },
  ] }),
  makeShot({ name: 'hull', t0: 8, t1: 18, frame: 'yaw', keys: [
    { t: 8.0, p: [43.5, 3.5, 11.0], at: [33.0, 3.6, 0.2], fov: 38 },
    { t: 9.4, p: [39.0, 2.7, 13.2], at: [30.2, 2.2, 1.0], fov: 41 },
    { t: 10.7, p: [27.5, 1.9, 14.5], at: [20.0, 1.7, 3.0], fov: 46 },
    { t: 11.8, p: [13.0, 1.35, 12.0], at: [3.0, 0.7, 4.5], fov: 50 },
    { t: 12.45, p: [6.0, -0.3, 9.8], at: [-3.0, -0.8, 4.0], fov: 54 },
    { t: 13.15, p: [0.5, -2.45, 8.9], at: [-8.0, -2.0, 3.6], fov: 60 },
    { t: 13.8, p: [-4.6, -0.4, 11.6], at: [-9.0, 1.2, 2.5], fov: 54 },
    { t: 14.55, p: [-9.6, 4.6, 15.0], at: [-3.5, 8.0, 1.5], fov: 50 },
    { t: 15.55, p: [-10.2, 13.0, 12.6], at: [-1.5, 17.0, 0.5], fov: 48 },
    { t: 16.55, p: [-7.4, 21.4, 7.4], at: [-2.5, 19.2, 0.2], fov: 50 },
    { t: 17.3, p: [-3.9, 23.1, 3.3], at: [-10.5, 8.0, -0.8], fov: 58 },
    { t: 18.0, p: [-3.5, 23.0, 2.7], at: [-16.0, 3.4, -1.2], fov: 60 },
  ] }),
  makeShot({ name: 'cabin', t0: 18, t1: 21.6, frame: 'ship', rideRoll: 0.55, handheld: 0.5, aperture: 0.006, keys: [
    { t: 18.0, p: [-16.55, 6.35, -1.80], at: [-19.3, 4.1, -1.80], fov: 58 },
    { t: 18.85, p: [-18.35, 5.15, -1.80], at: [-20.2, 3.0, -1.70], fov: 62 },
    { t: 19.45, p: [-19.35, 3.75, -1.62], at: [-23.8, 3.1, -0.65], fov: 66 },
    { t: 20.05, p: [-22.4, 3.55, -0.62], at: [-28.2, 3.15, -0.15], fov: 66 },
    { t: 20.7, p: [-24.55, 3.55, -0.95], at: [-30.6, 3.0, 0.75], fov: 66 },
    { t: 21.6, p: [-25.25, 3.42, -1.45], at: [-30.4, 2.85, 0.95], fov: 60 },
  ] }),
  makeShot({ name: 'below', t0: 21.6, t1: 35, frame: 'ship', rideRoll: 0.5, handheld: 0.5, keys: [
    { t: 21.6, p: [27.35, 3.34, -1.15], at: [22.6, 2.85, 0.75], fov: 68 },
    { t: 22.7, p: [25.55, 3.26, -0.72], at: [21.6, 2.55, 0.20], fov: 68 },
    { t: 23.45, p: [22.55, 3.12, -0.86], at: [20.6, 1.15, -0.86], fov: 68 },
    { t: 24.05, p: [21.72, 1.75, -0.86], at: [17.4, -0.9, -0.55], fov: 68 },
    { t: 24.65, p: [19.2, 0.35, -1.05], at: [11.0, -2.1, 0.30], fov: 66 },
    { t: 25.55, p: [11.2, -0.15, -1.45], at: [2.0, -2.4, 0.65], fov: 64 },
    { t: 26.35, p: [-0.2, -0.7, -0.95], at: [-6.8, 0.2, 0.05], fov: 62 },
    { t: 27.05, p: [-6.15, 0.35, -0.10], at: [-6.95, 5.0, 0.05], fov: 62 },
    { t: 27.7, p: [-6.30, 3.15, 0.05], at: [-5.6, 8.2, 1.9], fov: 60 },
    { t: 28.35, p: [-7.2, 5.3, 4.4], at: [1.0, 8.0, 1.0], fov: 58 },
    { t: 29.6, p: [-13.5, 8.2, 19.0], at: [2.0, 11.0, 0.0], fov: 54 },
    { t: 31.4, p: [-6.0, 8.4, 43.0], at: [3.0, 13.5, 0.0], fov: 50 },
    { t: 33.2, p: [26.0, 5.8, 54.0], at: [5.0, 14.5, 0.0], fov: 46 },
    { t: 35.0, p: [49.0, 4.6, 44.0], at: [8.0, 15.0, 0.0], fov: 45 },
  ] }),
  makeShot({ name: 'storm', t0: 35, t1: 50, frame: 'yaw', minAbove: 1.5, handheld: 1.0, keys: [
    { t: 35.0, p: [-66, 13.5, -52], at: [0, 13.0, 0], fov: 42 },
    { t: 37.2, p: [-40, 10.5, -47], at: [2, 12.0, 0], fov: 42 },
    { t: 39.0, p: [10, 11.5, -38], at: [14, 8.0, 0], fov: 46 },
    { t: 40.5, p: [41.5, 10.6, -25], at: [23, 4.6, 0.5], fov: 48 },
    { t: 41.7, p: [57.0, 9.4, -3], at: [21, 6.4, 0.5], fov: 46 },
    { t: 42.75, p: [48, 5.6, 28], at: [12, 8.5, 0], fov: 45 },
    { t: 43.9, p: [27, 0.4, 47], at: [3, 11.5, 0], fov: 42 },
    { t: 45.15, p: [19, -0.4, 49], at: [1, 12.5, 0], fov: 40 },
    { t: 46.5, p: [10, 0.9, 49], at: [0, 12.0, 0], fov: 40 },
    { t: 48.2, p: [-20, 7.6, 42], at: [-3, 9.5, 0], fov: 41 },
    { t: 50.0, p: [-40, 10.0, 28], at: [-8, 8.0, 0], fov: 40 },
  ] }),
  makeShot({ name: 'moon', t0: 50, t1: 60.001, frame: 'yaw', minAbove: 2.0, keys: [
    { t: 50.0, p: [-61, 6.2, -25], at: [-14, 8.4, 0], fov: 46 },
    { t: 52.6, p: [-65, 8.0, -37], at: [-9, 10.8, 1], fov: 46 },
    { t: 55.5, p: [-82, 11.6, -55], at: [-2, 14.0, 5], fov: 47 },
    { t: 58.0, p: [-106, 17.0, -74], at: [4, 18.0, 12], fov: 49 },
    { t: 60.0, p: [-128, 21.0, -88], at: [8, 20.0, 17], fov: 50 },
  ] }),
];
const FILM_CUTS = FILM_SHOTS.slice(1).map(s => s.t0);

// scripted exposure (stops) and lens state
const FILM_EV = makeCurve([[0, 0.05], [5, 0.0], [8, 0.1], [11.8, 0.1], [13.1, 0.35], [14.2, 0.1], [18, 0.1], [18.45, 0.85], [19.0, 0.5], [19.5, 0.0], [21.5, -0.1], [21.7, 0.15], [23.2, 0.3], [23.75, 1.25], [24.5, 1.15], [25.3, 0.55], [26.6, 0.1], [27.6, -0.3], [29, -0.38], [34.4, -0.55], [35.2, 0.55], [37, 0.8], [38.6, 0.82], [40, 0.9], [48, 0.96], [49.9, 0.4], [50.1, 0.92], [56, 0.9], [58.5, 0.72], [60, 0.62]]);
const FILM_DROPS = makeCurve([[0, 0], [8.9, 0], [9.6, 0.22], [11.5, 0.2], [12.4, 0.0], [13.95, 0.0], [14.15, 0.6], [15.2, 0.22], [16.6, 0.0], [27, 0], [35.5, 0.0], [38.5, 0.18], [40.9, 0.6], [42.5, 0.3], [43.8, 0.5], [46.4, 0.62], [48.5, 0.3], [50, 0.0], [60, 0]]);

function filmShotAt(t) {
  for (let i = FILM_SHOTS.length - 1; i >= 0; i--) if (t >= FILM_SHOTS[i].t0) return FILM_SHOTS[i];
  return FILM_SHOTS[0];
}
// shot chosen by the frame's own time so that motion-blur samples never straddle a cut
function filmCamera(t, frameT) {
  const shot = filmShotAt(frameT === undefined ? t : frameT);
  const tt = clamp(t, shot.t0, shot.t1 - 1e-4);
  const c = shot.eval(tt);
  const cam = { pos: c.pos, target: c.target, fov: c.fov, frame: shot.frame, rideRoll: shot.rideRoll, minAbove: shot.minAbove, aperture: shot.aperture || 0, shot: shot.name };
  if (shot.handheld) {
    const k = shot.handheld * (shot.name === 'storm' ? 1.0 : 0.35);
    cam.target.x += k * 0.16 * fbm1(tt * 1.3, 201, 3);
    cam.target.y += k * 0.20 * fbm1(tt * 1.7, 202, 3) + (shot.name === 'storm' ? 0.07 * fbm1(tt * 7.0, 204, 2) : 0);
    cam.target.z += k * 0.16 * fbm1(tt * 1.1, 203, 3);
    cam.pos.y += k * 0.045 * fbm1(tt * 2.1, 205, 3);
    cam.roll = k * 0.012 * fbm1(tt * 0.9, 206, 2);
  }
  if (t >= 8 && t < 9.6) { cam.aperture = 0.035 * (1 - smooth(8.6, 9.6, t)); cam.focus = cam.pos.distanceTo(cam.target); }
  cam.drops = FILM_DROPS(tt);
  cam.dropSeed = shot.t0;
  return cam;
}
