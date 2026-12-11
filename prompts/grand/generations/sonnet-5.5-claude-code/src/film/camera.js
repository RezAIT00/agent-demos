// The director's camera: one continuous move, 50 s, looping. Takes priority over storyboard.js.
//
// A key is {t, p: eye, tg: look-at, f: focal mm, n: f-number, ls: lensScale, e: exposure,
// fo: focus point (the look-at point if left out)}.
// Between keys the move is built as look-at point + offset (log distance, azimuth, elevation), so
// scale changes ease in log-distance. Channels are monotone Hermite (no overshoot), sampled and
// then rounded with a periodic Gaussian so that neither velocity nor acceleration jumps.
import { clamp } from '../core/interp.js';
import { DURATION } from '../core/constants.js';

export const SENSOR = { width: 28.8, height: 36 }; // 4:5

/** The look of the whole film (see render/post.js). */
export const grade = {
  tonemap: 'agx',
  exposure: 1.52,
  saturation: 1.5,
  contrast: 1.16,
  lift: 0.004,
  warmth: [0.975, 0.985, 1.05],
  bloom: 0.06,
  vignette: 0.2,
  aberration: 0.0014,
  grain: 0.02,
  look: 1, // amber stage light and violet fill: see the look pass in render/post.js
};

const K = (t, p, tg, f, extra = {}) => ({ t, p, tg, f, n: 4, ls: 1, e: 1, ...extra });

export const keys = [
  // 1. the strike: from just above the wires on the bass side of E5, looking across at the pear-shaped
  // head, the gold behind it; the riders are thrown as it falls
  K(0.0, [146.2, 39.4, -558.6], [177.4, 27.6, -556.5], 23.5, { n: 2.8, e: 0.85 }),
  K(1.1, [147, 40.8, -556.1], [177.6, 31.6, -555.6], 22.5, { n: 2.8, e: 0.85 }),
  // pull back along the wires: the capo bar, the lid prop and the sky say grand piano
  K(2.2, [115, 53, -552], [202, 31, -557], 25, { e: 0.9 }),
  K(2.85, [153.7, 93.4, -581.6], [227, 86.7, -530.4], 19.4, { e: 1.15 }),
  // up over the dampers for one look at the city, and down between two trichords (4.3 s) to just under
  // the string plane, along the hammer rank towards the bass as the melody and the left hand start
  K(3.3, [186.9, 129, -561.8], [274.6, 6, -655.8], 26, { e: 0.95 }),
  K(3.85, [227.6, 107.7, -560.7], [183, 24.9, -672.9], 16.8, { e: 1.15 }),
  K(3.95, [211.9, 40.6, -548.9], [143, -22.4, -615.4], 28.8, { e: 0.98 }),
  K(4.45, [214.5, 23.9, -542.6], [167.6, 4, -604.9], 27.8, { e: 0.87 }),
  K(4.9, [224.5, 31, -573.5], [148.9, 18.2, -561.3], 35.5, { e: 1.11 }),
  K(5.35, [225.6, 23.9, -554.1], [155.4, 16.7, -603.8], 45.6, { e: 0.98 }),
  // 2. the city wakes: on under the wires to the bridge market, up between two trichords to the
  // two-level interchange, then the tuning-pin harbour. One readable place per stop.
  K(6.5, [219, 25, -640], [190, 21, -735], 28),
  K(7.32, [262, 26, -705], [215, 23, -748], 30, { e: 0.97 }),
  K(8.2, [264, 27, -702], [216, 23.2, -749], 31, { e: 0.87 }),
  // up through the 5-unit gap between two trichords, looking along the wires
  K(8.55, [174, 20.5, -734], [134, 19, -815], 31, { e: 1.05 }),
  K(8.85, [175.5, 20.8, -730.1], [119.5, -2.1, -839.2], 24),
  K(9.15, [169.1, 32, -739], [131.8, 19.9, -846.2], 25.8),
  K(9.4, [168.4, 50, -742], [119.8, 25.9, -846.2], 25.8),
  K(9.7, [87.8, 91.5, -788.7], [-60.4, -4.2, -943.7], 24),
  K(10.35, [-212.8, 47.1, -899.1], [-229.2, 33.8, -932.2], 31.7),
  K(11.08, [-216.6, 45.9, -908], [-237.8, 36.3, -936.2], 32.8),
  K(11.68, [-160, 94, -662], [-196, 38, -560], 28),
  K(12.25, [-100, 59, -446], [-132, 40, -399], 30),
  K(12.98, [-91.3, 61.2, -454.8], [-135.9, 55.6, -384], 29.4, { e: 0.94 }),
  // 3. soft and loud: the whole rank shifting beside the strut, the third string left ringing, then
  // every gatehouse lifting, then the top treble from above
  K(13.68, [179, 110, -550.1], [102.5, 16.1, -576.6], 29.2, { e: 0.95 }),
  K(15.0, [171.7, 102.1, -547.2], [87.8, 23.2, -589.7], 24.7, { e: 0.95 }),
  K(15.95, [159.5, 42.2, -536.4], [151.7, 31.8, -575], 49, { e: 1.04 }),
  K(16.75, [162, 38, -539], [141, 28, -564], 45),
  K(17.9, [206.5, 38.9, -566.5], [91.5, 21.5, -637.3], 35.8),
  K(19.5, [183.3, 37.1, -547.4], [62.5, 32.7, -638.2], 45.2, { e: 1.15 }),
  K(20.9, [260.9, 66.9, -546.3], [230.9, 32.9, -623.1], 30),
  K(22.3, [294.4, 75.9, -503.4], [334.4, 29.2, -579.1], 24.2, { e: 1.02 }),
  K(23.8, [271.8, 84.6, -486.3], [347, 24.4, -585.9], 32.1),
  K(25.0, [259.8, 88.6, -481.3], [343, 24.4, -580.9], 32.1),
  // 4. over to the bass side for the crescendo and the held chord
  K(25.9, [-78.9, 113.6, -438.4], [-207.6, 58.2, -558.2], 22.5, { e: 1.05 }),
  // low over the copper bass strings: the whole bass rank under them, so the chord is seen as
  // hammers coming up through the wires
  K(26.5, [-342.2, 91.8, -466.2], [-357, 18.6, -560.8], 25),
  K(26.95, [-351, 76.2, -478.6], [-352.4, 27.4, -565.8], 17.7, { e: 1.05, n: 2.8 }),
  K(27.45, [-364, 72, -480], [-400, 11, -570], 20.5, { n: 2.8 }),
  K(28.1, [-374, 69, -480], [-409, 10, -562], 22, { n: 2.8 }),
  K(28.65, [-362, 86, -510], [-388, 22, -640], 28, { n: 2.8 }),
  K(29.15, [-361.9, 126.6, -608.4], [-397.3, 68.7, -755], 41.1, { e: 0.99, n: 2.8 }),
  K(29.5, [-277.8, 135.5, -737.5], [-326, 57.4, -1064], 59.5, { e: 0.86, n: 2.8 }),
  // along one copper bass span (C2) to the riders at its middle: the knot and its pennant rise and
  // fall with the string's one slow cycle; C#2 beside it stays still
  K(30.45, [-304.1, 61.7, -1079.9], [-275.6, 34.9, -1150.7], 47.4, { e: 1.06, n: 2.8 }),
  K(31.35, [-287.3, 56.1, -1129.4], [-276.7, 48, -1151.7], 43.8, { e: 1.05, n: 2.8 }),
  K(33.5, [-287.5, 55, -1130.2], [-274.1, 46.8, -1150.5], 49.5, { e: 0.96, n: 2.8 }),
  K(34.6, [-289, 56.2, -1119.9], [-282.9, 44.2, -1146.9], 45.3, { e: 0.98, n: 2.8 }),
  // 5. the reveal: up into the lid's mirror and past its edge, to her shoulder, her hands, then the
  // hall from behind the parent (src/reveal/views.js; face-hiding angles only)
  K(35.65, [-25.3, 237, -612.1], [-166.6, 133.7, -1054.5], 23),
  K(36.4, [135, 270, -440], [-225, 148, -880], 23),
  K(37.05, [381.3, 499.3, -287.2], [-139.6, 166.7, -746.5], 27.3, { e: 1.13 }),
  K(37.8, [760.6, 576.7, 112.2], [263.8, -71.1, -144.7], 41.7, { e: 1.1, ls: 10 }),
  K(38.45, [928.3, 288.6, 904.5], [-55.4, -43.6, 308.7], 51.8, { e: 1.1, n: 2.8, ls: 1000, fo: [60, -60, 0] }),
  K(39.0, [909.7, 306.6, 855.8], [-23, -34.7, 181], 50, { e: 1.12, n: 2.8, ls: 1000, fo: [60, -60, 0] }),
  // over her right wrist: both hands and the sinking keys
  K(39.7, [389.4, 198.3, 277.6], [55.3, -101.4, 107.2], 61.8, { e: 0.95, ls: 1000, fo: [10, -145, -20] }),
  K(40.7, [392, 204.1, 280.1], [0.7, -134.8, 179.6], 64, { e: 1, ls: 1000, fo: [10, -145, -20] }),
  // out behind her, then round to the audience at a distance: once she turns to face them the lens
  // stays far off and short enough that her face is no bigger than in the wide from behind the parent.
  // The stage views are exposed a stop-third or two up so the blue lamps and red cloth keep their hue.
  K(41.1, [1290, 523.1, 2196.1], [11.6, -194.2, 202.4], 48, { e: 1.1, n: 2.4, ls: 1000, fo: [0, 60, 262] }),
  K(41.55, [2990, 3.1, 2496.1], [11.6, -344.2, 102.4], 36, { e: 1.15, n: 2.0, ls: 1000, fo: [0, 100, 262] }),
  K(42.0, [3890, -471.9, 1426.1], [11.6, -424.2, 2.4], 40, { e: 1.15, n: 2.0, ls: 1000, fo: [0, 100, 262] }),
  K(42.5, [3760.1, -462.1, 1424.5], [-11.2, -427.3, 20], 40, { e: 1.15, n: 2.0, ls: 1000, fo: [0, 100, 262] }),
  K(43.45, [3614.9, -608.2, 1314.6], [1470.5, -439.3, 649.8], 52, { e: 0.9, n: 2.8, ls: 1000, fo: [2512, -658, 1042] }),
  K(44.3, [3680.3, -611.9, 1287], [1461, -381.4, 587.5], 52, { e: 0.9, n: 2.8, ls: 1000, fo: [2512, -658, 1042] }),
  // 6. the encore: back to her shoulder as she lifts her hands, over the rim and down to the first hammer
  K(44.95, [3320.3, 150.1, 2699], [251, -251.4, 245.5], 40, { e: 1.15, n: 2.8, ls: 1000, fo: [0, 60, 262] }),
  K(45.65, [1481.4, 684, 3008.6], [-117.6, -31.6, 222.2], 35.9, { e: 1.15, n: 2.8, ls: 1000, fo: [0, 120, 262] }),
  K(46.4, [900.5, 425.5, 917], [197, -42.6, 67.7], 49.1, { e: 1.01, n: 2.8, ls: 1000, fo: [60, -60, 0] }),
  K(47.25, [370, 660, 560], [60, -40, -120], 40, { e: 0.8, ls: 100 }),
  K(48.15, [262, 200, -420], [165, 10, -590], 30, { ls: 2 }),
  K(48.9, [132.9, 87, -547.4], [175, 46.4, -580.3], 21.8, { e: 0.95 }),
  K(49.45, [139.4, 45.8, -558.5], [179, 39.5, -561.9], 22.8, { n: 2.8, e: 0.85 }),
];

// ---------------------------------------------------------------- interpolation
const N = keys.length;
function toParams(k, prevAz) {
  const d = [k.p[0] - k.tg[0], k.p[1] - k.tg[1], k.p[2] - k.tg[2]];
  const r = Math.hypot(...d);
  let az = Math.atan2(d[0], d[2]);
  if (prevAz !== undefined) {
    while (az - prevAz > Math.PI) az -= 2 * Math.PI;
    while (az - prevAz < -Math.PI) az += 2 * Math.PI;
  }
  const fo = k.fo ?? k.tg;
  return [k.tg[0], k.tg[1], k.tg[2], Math.log(r), az, Math.asin(clamp(d[1] / r, -1, 1)), Math.log(k.f),
    Math.log(k.n), Math.log(k.ls), fo[0] - k.tg[0], fo[1] - k.tg[1], fo[2] - k.tg[2], k.e];
}

const P = [];
{
  let az;
  for (const k of keys) {
    const q = toParams(k, az);
    az = q[4];
    P.push(q);
  }
}
const AZ_WRAP = toParams(keys[0], P[N - 1][4])[4] - P[0][4];
const COUNT = P[0].length;
const value = (i, c) => {
  const turns = Math.floor(i / N);
  return P[i - turns * N][c] + (c === 4 ? turns * AZ_WRAP : 0);
};
const timeAt = (i) => {
  const turns = Math.floor(i / N);
  return keys[i - turns * N].t + turns * DURATION;
};
const slope = (i, c) => {
  const h0 = timeAt(i) - timeAt(i - 1);
  const h1 = timeAt(i + 1) - timeAt(i);
  const d0 = (value(i, c) - value(i - 1, c)) / h0;
  const d1 = (value(i + 1, c) - value(i, c)) / h1;
  if (d0 * d1 <= 0) return 0;
  const w1 = 2 * h1 + h0;
  const w2 = h1 + 2 * h0;
  return (w1 + w2) / (w1 / d0 + w2 / d1);
};

const RATE = 120;
const SAMPLES = DURATION * RATE;
const raw = Array.from({ length: COUNT }, () => new Float64Array(SAMPLES));
{
  let i = -1;
  for (let j = 0; j < SAMPLES; j++) {
    const t = j / RATE;
    while (t >= timeAt(i + 1)) i++;
    const h = timeAt(i + 1) - timeAt(i);
    const u = (t - timeAt(i)) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    for (let c = 0; c < COUNT; c++) {
      raw[c][j] = value(i, c) * (2 * u3 - 3 * u2 + 1) + h * slope(i, c) * (u3 - 2 * u2 + u)
        + value(i + 1, c) * (-2 * u3 + 3 * u2) + h * slope(i + 1, c) * (u3 - u2);
    }
  }
}

// rounding width in seconds: narrow around the loop point (frame 0 stays as keyed), wider inside
const widthAt = (t) => {
  const d = Math.min(t, DURATION - t);
  return 0.04 + 0.22 * clamp((d - 0.15) / 1.6, 0, 1);
};
const smooth = Array.from({ length: COUNT }, () => new Float64Array(SAMPLES));
for (let j = 0; j < SAMPLES; j++) {
  const sigma = widthAt(j / RATE) * RATE;
  const reach = Math.ceil(sigma * 3);
  const weights = [];
  let sum = 0;
  for (let k = -reach; k <= reach; k++) {
    const w = Math.exp(-0.5 * (k / sigma) ** 2);
    weights.push(w);
    sum += w;
  }
  for (let c = 0; c < COUNT; c++) {
    let acc = 0;
    for (let k = -reach; k <= reach; k++) {
      const m = j + k;
      const turns = Math.floor(m / SAMPLES);
      acc += weights[k + reach] * (raw[c][m - turns * SAMPLES] + (c === 4 ? turns * AZ_WRAP : 0));
    }
    smooth[c][j] = acc / sum;
  }
}

const sample = (c, m) => {
  const turns = Math.floor(m / SAMPLES);
  return smooth[c][m - turns * SAMPLES] + (c === 4 ? turns * AZ_WRAP : 0);
};

/** Camera at film time t. position/target/focus in world units. */
export function cameraAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  const x = t * RATE;
  const j = Math.floor(x);
  const u = x - j;
  const v = new Array(COUNT);
  for (let c = 0; c < COUNT; c++) {
    const a = sample(c, j - 1), b = sample(c, j), d = sample(c, j + 1), e = sample(c, j + 2);
    v[c] = b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)));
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
    focalLength: Math.exp(v[6]),
    fNumber: Math.exp(v[7]),
    lensScale: Math.exp(v[8]),
    focusDistance: along / r,
    exposure: v[12],
  };
}
