// Buried secrets: where each cut face opens into a chamber (kind 0 square-cut,
// kind 1 natural) or is dressed flat to carry a relief (kind 2). x is wedge-local
// distance from the centre, y absolute height. Chambers are furnished by the countries.
export const CAVITIES = [
  { w: 0, face: 'A', x: 880, y: -34, hw: 14, hh: 8.4, kind: 1, depth: 14 },   // hot-spring pocket
  { w: 1, face: 'B', x: 1138, y: -26, hw: 12.5, hh: 5.2, kind: 0, depth: 11 },   // painted tomb
  { w: 2, face: 'A', x: 1150, y: -36, hw: 14, hh: 6, kind: 1, depth: 10 },       // ship burial
  { w: 4, face: 'B', x: 1262, y: -86, hw: 11, hh: 6.5, kind: 2, depth: 0 },     // marine reptile skeleton
  { w: 5, face: 'B', x: 1452, y: -15, hw: 14, hh: 13, kind: 0, depth: 12 },     // stepwell cut in half
  { w: 7, face: 'B', x: 1004, y: -13.5, hw: 6.6, hh: 3.4, kind: 1, depth: 7, flatW: 9.5, flatH: 5.4 },   // aardvark burrow and its tunnels
];
