// First-pass camera: one continuous move through the spec's second-by-second plan, plus named
// landmarks that other areas should dress with detail. A director will refine the keys.
//
// Each key: t (film s), position, target, focalLength (mm on a 28.8 x 36 mm portrait sensor),
// fNumber, focus (world point), lensScale (1 = citizen-sized camera, 1000 = camera in the
// hall). The path loops: key 0 is also the key at t = 50.
import { layout } from '../piano-data/layout.js';
import { clamp } from '../core/interp.js';
import { DURATION } from '../core/constants.js';

export const SENSOR = { width: 28.8, height: 36 }; // 4:5
export const verticalFov = (focalLength) => (2 * Math.atan(SENSOR.height / 2 / focalLength) * 180) / Math.PI;
/** Lens aperture diameter in world units. */
export const apertureDiameter = (f) => ((f.focalLength / f.fNumber) * f.lensScale) / 1000;

const note = (n) => layout.notes[n - 1];
const str = (n, k = 1) => layout.strings[note(n).stringIds[Math.min(k, note(n).stringIds.length - 1)]];
const along = (s, u, dy = 0) => [0, 1, 2].map((i) => s.agraffe[i] + (s.bridge[i] - s.agraffe[i]) * u + (i === 1 ? dy : 0));
const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];

const HERO = str(56).strike; // the middle wire of the E5 trichord where the hammer meets it
const BASS = str(16, 0); // C2, the copper span ridden on the fermata
const bassAt = (u, side, up) => {
  const p = along(BASS, u);
  const d = BASS.dir;
  const l = Math.hypot(d[0], d[2]);
  return [p[0] + (-d[2] / l) * side, p[1] + up, p[2] + (d[0] / l) * side];
};

export const landmarks = {
  hero: { position: HERO, radius: 25, window: [0, 5], note: 'E5 trichord at the strike line: hammer contact, riders crouching, one hat lost' },
  commuters: { position: along(str(61), 0.45, 1), radius: 70, window: [5.5, 8], note: 'tightrope walkers with balance poles, in threes, on the steel treble wires' },
  market: { position: [...note(50).bridge], radius: 90, window: [7.5, 10], note: 'striped awnings along the curved treble bridge' },
  interchange: { position: [-330, 40, -1330], radius: 130, window: [10, 12], note: 'bass deck over tenor deck, stairs hung from towers (see layout.crossings)' },
  agraffeTowers: { position: [...note(36).agraffe], radius: 70, window: [12, 13.5], note: 'brass agraffe towers' },
  pinHarbour: { position: [...str(44).pin], radius: 80, window: [13, 15], note: 'tuning-pin bollards, cable cars docking' },
  hammerRank: { position: [100, 0, -555], radius: 150, window: [14, 18], note: 'the rank of hammers sliding with the soft pedal' },
  gatehouses: { position: [-90, 35, -625], radius: 300, window: [18, 23], note: 'every damper rising together; citizens looking up' },
  topDistrict: { position: along(str(78), 0.5), radius: 80, window: [23.5, 26], note: 'no gatehouses up here; bridges ring in sympathy' },
  bassSpan: { position: along(BASS, 0.5), radius: 220, window: [28, 36], note: 'C2 copper span, riders on the crest' },
  lidExit: { position: [900, 650, -150], radius: 200, window: [39, 41], note: 'out past the open edge of the lid' },
  child: { position: [0, 170, 262], radius: 320, window: [42, 47], note: 'the child at the keys (bench top y = -365)' },
  parent: { position: [2700, -660, 950], radius: 300, window: [41.5, 46], note: 'parent in the front row filming; audience floor y = -1900' },
  phone: { position: [2520, -520, 910], radius: 90, window: [41.5, 46], note: 'phone screen shows only the child' },
};

const K = (t, position, target, focalLength, fNumber, lensScale = 1, focus = null) => ({
  t, position, target, focalLength, fNumber, lensScale, focus: focus || target,
});

export const keyframes = [
  // 1. the strike
  K(0.0, add(HERO, 64, 27, 56), add(HERO, -7, 1, -9), 48, 2.8, 1, add(HERO, 0, 2, 0)),
  K(1.0, add(HERO, 82, 35, 59), add(HERO, -8, 0, -12), 46, 2.8, 1, add(HERO, 0, 1, 0)),
  K(2.4, add(HERO, 98, 66, 92), add(HERO, -12, -6, -36), 42, 3.2),
  K(4.0, add(HERO, 128, 138, 150), add(HERO, -34, -12, -108), 38, 4),
  K(5.2, add(HERO, 126, 172, 160), add(HERO, -70, -10, -150), 36, 4),
  // 2. the city wakes
  K(6.8, [262, 86, -576], [160, 24, -710], 34, 4),
  K(8.4, [158, 92, -712], [40, 24, -950], 32, 4),
  K(9.8, [-98, 128, -1010], [-300, 36, -1290], 32, 4),
  K(11.1, [-248, 80, -1085], [-340, 38, -1290], 30, 4),
  K(12.5, [-262, 100, -690], [-160, 30, -560], 32, 4),
  K(13.8, [-148, 64, -346], [-56, 50, -520], 28, 4),
  // 3. soft and loud
  K(15.2, [10, 96, -690], [96, 6, -548], 34, 3.5),
  K(16.8, [210, 84, -668], [118, 10, -546], 38, 3.5),
  K(19.0, [352, 188, -905], [-60, 18, -628], 34, 4),
  K(21.6, [246, 262, -1120], [-70, 6, -760], 32, 4),
  K(23.7, [392, 96, -770], [452, 28, -600], 36, 4),
  K(25.4, [566, 84, -706], [430, 28, -588], 34, 4),
  // 4. crescendo and the held chord
  K(26.8, [210, 140, -840], [-120, 30, -960], 30, 4),
  K(28.4, bassAt(0.36, 96, 46), bassAt(0.47, 0, 2), 30, 2.8),
  K(30.4, bassAt(0.38, 58, 20), bassAt(0.5, 0, 1), 28, 2),
  K(32.6, bassAt(0.45, 52, 15), bassAt(0.55, 0, 1), 28, 2),
  K(34.8, bassAt(0.52, 62, 22), bassAt(0.6, 0, 1), 30, 2),
  // 5. the reveal
  K(36.4, [-140, 190, -900], [-130, 24, -760], 32, 4),
  K(38.0, [90, 330, -540], [40, 60, -640], 30, 4),
  K(39.2, [330, 450, -330], [20, 560, -820], 28, 4),
  K(40.4, [880, 640, -140], [60, 120, -420], 30, 4, 12),
  K(41.8, [2300, 380, 620], [-40, -60, -160], 40, 2.8, 300, [0, 160, 262]),
  K(43.2, [4300, -230, 1450], [-60, -230, -150], 45, 2.0, 1000, [0, 150, 262]),
  K(45.2, [4120, -180, 1560], [-60, -220, -140], 47, 2.0, 1000, [0, 150, 262]),
  // 6. the encore: back over the edge and down to the first hammer
  K(46.8, [1900, 640, 820], [20, -60, -220], 38, 2.8, 300, [0, 60, 100]),
  K(48.1, [620, 400, -130], add(HERO, -20, -20, -40), 36, 3.5, 12, HERO),
  K(49.1, add(HERO, 96, 90, 140), add(HERO, -12, -4, -20), 44, 2.8, 1, HERO),
];

// ---- interpolation: target + (log distance, azimuth, elevation), periodic -------------
const N = keyframes.length;
// parameters: target xyz, log distance, azimuth, elevation, focal, log f-number, log lensScale,
// focus offset xyz

function toParams(k, prevAz) {
  const dx = k.position[0] - k.target[0];
  const dy = k.position[1] - k.target[1];
  const dz = k.position[2] - k.target[2];
  const r = Math.hypot(dx, dy, dz);
  let az = Math.atan2(dx, dz);
  if (prevAz !== undefined) {
    while (az - prevAz > Math.PI) az -= 2 * Math.PI;
    while (az - prevAz < -Math.PI) az += 2 * Math.PI;
  }
  const el = Math.asin(clamp(dy / r, -1, 1));
  return [k.target[0], k.target[1], k.target[2], Math.log(r), az, el, k.focalLength,
    Math.log(k.fNumber), Math.log(k.lensScale), k.focus[0] - k.target[0], k.focus[1] - k.target[1],
    k.focus[2] - k.target[2]];
}

const P = [];
{
  let az;
  for (const k of keyframes) {
    const p = toParams(k, az);
    az = p[4];
    P.push(p);
  }
  // make the azimuth of the wrap-around key continuous with the last one
  const first = toParams(keyframes[0], az);
  P.push(first);
}
const TIMES = keyframes.map((k) => k.t).concat([DURATION]);
const AZ_WRAP = P[N][4] - P[0][4];
const COUNT = P[0].length;

function value(i, c) {
  if (i < 0) return P[N + i][c] - (c === 4 ? AZ_WRAP : 0);
  if (i > N) return P[i - N][c] + (c === 4 ? AZ_WRAP : 0);
  return P[i][c];
}
const timeAt = (i) => (i < 0 ? TIMES[N + i] - DURATION : i > N ? TIMES[i - N] + DURATION : TIMES[i]);

// monotone (no overshoot) Hermite slopes
const SLOPES = [];
for (let i = 0; i <= N; i++) {
  const m = new Array(COUNT);
  for (let c = 0; c < COUNT; c++) {
    const h0 = timeAt(i) - timeAt(i - 1);
    const h1 = timeAt(i + 1) - timeAt(i);
    const d0 = (value(i, c) - value(i - 1, c)) / h0;
    const d1 = (value(i + 1, c) - value(i, c)) / h1;
    if (d0 * d1 <= 0) m[c] = 0;
    else {
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[c] = (w1 + w2) / (w1 / d0 + w2 / d1);
    }
  }
  SLOPES.push(m);
}

/** Camera at film time t. position/target/focus in world units. */
export function cameraAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  let i = 0;
  while (i < N - 1 && t >= TIMES[i + 1]) i++;
  const h = TIMES[i + 1] - TIMES[i];
  const u = (t - TIMES[i]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  const v = new Array(COUNT);
  for (let c = 0; c < COUNT; c++) {
    v[c] =
      P[i][c] * (2 * u3 - 3 * u2 + 1) +
      h * SLOPES[i][c] * (u3 - 2 * u2 + u) +
      P[i + 1][c] * (-2 * u3 + 3 * u2) +
      h * SLOPES[i + 1][c] * (u3 - u2);
  }
  const target = [v[0], v[1], v[2]];
  const r = Math.exp(v[3]);
  const ce = Math.cos(v[5]);
  const position = [
    target[0] + r * ce * Math.sin(v[4]),
    target[1] + r * Math.sin(v[5]),
    target[2] + r * ce * Math.cos(v[4]),
  ];
  const focus = [target[0] + v[9], target[1] + v[10], target[2] + v[11]];
  // the focus plane is perpendicular to the view axis: distance measured along it
  const along = [0, 1, 2].reduce((s, i) => s + (focus[i] - position[i]) * (target[i] - position[i]), 0);
  return {
    t,
    position,
    target,
    focus,
    focalLength: v[6],
    fNumber: Math.exp(v[7]),
    lensScale: Math.exp(v[8]),
    focusDistance: along / r,
  };
}

export const storyboard = { keyframes, cameraAt, landmarks, SENSOR, verticalFov, apertureDiameter };
