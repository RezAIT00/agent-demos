import { jacketCross } from '../worlds/child/pose.js';
// How each world is nested in the one before:  x_i = a + s * q * (x_{i+1} - b).
// n = normal of world i's sheet at the crossing, pointing to the side the camera comes from.
// from = film time at which world i+1 starts to be drawn behind world i. inside = distance (m of world i) to the sheet
// below which everything not covered by world i is the next world. tail = how long world i is still drawn after the crossing.
export const SKY_R = 2900, ROOF = 62; const e0 = 24 * Math.PI / 180, R0 = SKY_R; // crossing point: 24 degrees above the horizon of the rooftop
export const CROSS = [5.6, 11.6, 17.0, 22.7, 28.2, 33.9];
export const IFACE = [
  // 0 Manhattan sky -> ocean. 1 ocean metre = 80 Manhattan metres. The rooftop eye is at ocean (0, 2.5, 50), the sheet 36 m in front of it.
  { s: 80, a: [0, 62 + R0 * Math.sin(e0), -R0 * Math.cos(e0)], b: [0, 17, 16], n: [0, -Math.sin(e0), Math.cos(e0)], from: -2.7, inside: 890, tail: .25 },
  // 1 sea floor -> desert. 12 desert metres = 1 ocean metre.
  { s: 1 / 12, a: [0, 0, -34], b: [0, 150, -230], n: [0, 1, 0], from: 7.0, inside: .35, tail: .35 },
  // 2 dune crest -> city. 4 city metres = 1 desert metre.
  { s: 1 / 4, a: [0, 24, -520], b: [0, 120, -150], n: [0, 1, 0], from: 13.0, inside: 1.2, tail: .35 },
  // 3 avenue -> jungle. 3 jungle metres = 1 city metre.
  { s: 1 / 3, a: [0, 0, -420], b: [0, 140, 150], n: [0, 1, 0], from: 16.95, inside: 4, tail: .35 },
  // 4 waterfall -> frozen lake. 6 jungle metres = 1 ice metre; the lake surface sits at the foot of the falls.
  { s: 6, a: [0, 105, 0], b: [0, 17.5, 60], n: [0, 0, 1], from: 24.0, inside: 5, tail: .3 },
  // 5 lake ice -> the jacket. 100 ice metres = 1 jacket metre. Ice "down" is the jacket's "outward", ice +u (-Z) is the jacket's "down".
  { s: 100, a: [0, 0, -5], ...jacketCross(CROSS[5] - 40), n: [0, 1, 0], from: 33.4, inside: .5, tail: .3, shut: 36.75 },
];
