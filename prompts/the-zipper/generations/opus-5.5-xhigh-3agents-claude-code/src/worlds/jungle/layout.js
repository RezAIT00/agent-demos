import { fbm, noise3, smooth, clamp, curve } from '../../engine/util.js';
// The gorge. Falls at z=0 in the plane of the zipper, floor y=0, lip y=157, river runs toward +Z. All metres.
export const LIP = 157, VW = 40, ZL = 150, U0 = 3, ZMAX = 540;
export const SUN = (() => { const e = 39.5 * Math.PI / 180, a = 30 * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; })();
// slider position (m up the falls): quick start, steady climb
const S = curve([[23.6, 0], [24.1, 8], [25, 40], [26, 76], [27, 111], [27.8, 134], [28.4, 143], [29, 145]]);
export const sliderS = t => t <= 23.6 ? 0 : S(t);
const footL = curve([[-6, 37], [4, 38.5], [16, 47], [34, 58], [60, 63], [100, 60], [150, 66], [220, 78], [320, 74], [420, 92], [540, 104]]);
const footR = curve([[-6, 37], [4, 39], [14, 49], [30, 57], [58, 55], [96, 60], [150, 72], [220, 70], [320, 86], [420, 84], [540, 98]]);
export const foot = (side, z) => (side < 0 ? footL(z) : footR(z)) + 3.2 * fbm(z * .045, side * 7.3, 2.1, 3) * smooth(4, 30, z) * 2;
// cliff profile: h = height, returns how far the rock stands back from the foot line (negative = toward the river)
const ledge = (h, a, w) => { const x = clamp((h - a) / 2.2); return w * x; };
export function setback(side, z, h) {
  const n1 = noise3(z * .021, side * 3.1, .5), n2 = noise3(z * .034, side * 5.7, 4.5), near = smooth(2, 26, z);
  const tal = Math.max(0, 1 - h / (30 + 16 * n1)); let o = -tal * tal * (21 + 12 * n2) * near;             // talus apron
  o += ledge(h, 44 + 10 * n1, (3.6 + 4 * n2) * near) + ledge(h, 79 + 9 * n2, (3.2 + 4.4 * n1) * near) + ledge(h, 119 + 8 * n1, (2.4 + 3.6 * n2) * near);
  o -= 3.4 * Math.exp(-(((h - 141) / 13) ** 2)) * (.4 + .6 * near);                                          // caprock overhang
  o += Math.pow(clamp((h - 148) / 12), 2) * 7;
  if (side > 0) o += 34 * smooth(34, 92, h) * smooth(20, 52, z) * smooth(250, 190, z);                        // the sunny side stands back in a wooded slope: the noon sun reaches the falls over it
  return o;
}
/** On the sunny side a wooded side valley comes in at 112 to 470 m: the wall sinks to less than a third of its height there and leans back, and the sun reaches the river and the trees of the far bank over it. */
export const notch = (side, z) => side < 0 ? 0 : .72 * smooth(112, 170, z) * smooth(470, 380, z);
export function cliff(side, z, h) { const p = cliff0(side, z, h), k = notch(side, z); if (k > 0) { const y = Math.max(0, Math.min(p[1], LIP)); p[0] += side * k * (.66 * y + 9 * fbm(y * .03, z * .022, 5.5, 3) * smooth(6, 40, y)); p[1] = p[1] - k * y + k * 7 * fbm(y * .035, z * .03, 8.1, 3) * smooth(6, 40, y); } return p; }
/** Point on the wall without the side valley. side ±1, z along the river, h height (0..LIP, beyond: plateau distance). */
export function cliff0(side, z, h) {
  let y = h, extra = 0; if (h > LIP) { extra = h - LIP; y = LIP; }
  const b = setback(side, z, y); let r = 0;
  r += 2.6 * fbm(z * .07, y * .055, side * 9.1, 4) * 2;                                                       // buttresses and coves
  const bed = y * .31 + .8 * noise3(z * .03, side * 2., 8.8); const st = bed - Math.floor(bed); r += (st < .18 ? -(1 - st / .18) : 0) * .75 * (.5 + noise3(Math.floor(bed) * 3.7, z * .05, side)) ; // bedding planes
  const jz = z * .16 + 2.2 * noise3(y * .02, Math.floor(bed * .4) * 1.7, side); const jf = jz - Math.floor(jz); r += (jf < .07 ? .7 : 0);                                                       // vertical joints
  const x = side * (foot(side, z) + b + r * (.35 + .65 * smooth(0, 20, y)) + extra);
  return [x, y + extra * .05 + (extra > 0 ? 2.4 * fbm(extra * .03 * side, z * .03, 3, 3) : 0) * smooth(0, 12, extra), z];
}
export function bed(x, z) { // river bed / gorge floor
  const w = 15 + 5 * Math.sin(z * .031) + 22 * Math.exp(-(((z - 16) / 26) ** 2)) + (5.5 * noise3(z * .085, x < riverX(z) ? 3.3 : 9.7, .5) + 3 * noise3(z * .26, x < riverX(z) ? 5.1 : 1.7, 2.5)) * smooth(34, 60, z), c = riverX(z), d = Math.abs(x - c) - w; return d < 0 ? -2.6 * (1 - Math.exp(d * .12)) : 5.5 * (1 - Math.exp(-d * .11)) + .9 * fbm(x * .16, z * .16, 4.4, 4) * Math.min(1, d * .2); }
export const riverX = z => 7 * Math.sin(z * .0215 + .4) * smooth(20, 90, z) + 21 * Math.sin((z - 520) * .0145) * smooth(520, 640, z); // below the gorge it winds through the lowland forest
/** The lowland the gorge opens into: only seen from high above, through the opening in the street. */
export const ZLOW = 1100, XLOW = 150;
// (the key at 22.7 s, on the street, belongs to the city: two keys at one time would divide by zero)
export const CAM = [
  // one dive that brakes all the way (about 125, 105, 90, 70, 55, 40, 33 m/s) while the eye comes up once from the river to the falls
  { t: 23.0, p: [.5, 117.5, 125], look: [0, -1, 33], fov: 63, focus: 115, f: 8 },
  { t: 23.3, p: [5, 92.5, 109], look: [0, 22, 0], fov: 64, focus: 115, f: 8 },
  { t: 23.75, p: [17, 62, 92], look: [-2, 47, 0], fov: 64, focus: 70, f: 2.4 },
  { t: 24.15, p: [28, 47.5, 76], look: [-3, 57, 0], fov: 64, focus: 46, f: 1.6 },
  { t: 24.65, p: [34, 46.5, 57.5], look: [-2, 67, 0], fov: 64, focus: 26, f: 1.6 },
  { t: 25.3, p: [30.5, 59, 44], look: [-1, 76, 0], fov: 64, focus: 18, f: 1.5 },
  { t: 26.0, p: [22, 83, 42], look: [0, 98, 0], fov: 64, focus: 17, f: 1.4 },
  { t: 26.7, p: [12.5, 104, 41], look: [0, 117, 0], fov: 64, focus: 20, f: 1.4 },
  { t: 27.25, p: [4.5, 108, 39], look: [0, 115, 0], fov: 63, focus: 26, f: 1.5 },
  // from 27.5 s on the flight gathers speed without a break, through the falls and down to the lake
  { t: 27.65, p: [1.4, 108, 32], look: [0, 109, 0], fov: 62, focus: 30, f: 3 },
  { t: 27.95, p: [.3, 106.6, 18.5], look: [0, 105, -20], fov: 61, focus: 40, f: 8 },
  { t: 28.2, p: [0, 105, 0], dir: [0, -.06, -1], fov: 60, focus: 60, f: 8 },
];
