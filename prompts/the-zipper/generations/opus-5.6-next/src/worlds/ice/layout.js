import { curve } from '../../engine/util.js';
// Frozen lake. y=0 is the ice, the dogs run toward -Z. The zipper starts at z=22 and runs 50 m toward -Z. All metres.
export const ZL = 50, VW = 8, Z0 = 22, ROPE = 4.6;
const S = curve([[29, 0], [29.35, 1.1], [29.9, 5.2], [30.6, 11.4], [31.4, 18.6], [32.3, 26.7], [33.2, 34.8], [34, 41.8], [34.7, 46], [35.4, 46.8]]);
export const sliderS = t => t <= 29 ? 0 : S(t);
/** z of the rear end of the sled. Before 29 s the team is already running and the rope is slack; from 29 s on it pulls the slider. */
export const teamZ = (t, s, live) => { if (!live && t > 34) { const b = t - 34; return Z0 - S(34) - ROPE - 8.4 * b; } if (live || t >= 29.35) return Z0 - s - ROPE; const a = Z0 - 1.1 - ROPE; return a + 9.1 * (29.35 - t) * (1 - .04 * (29.35 - t)); }; // after the camera has left the rope goes slack and the team simply runs on
const eye = (yaw, pitch) => { const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180; return [-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)]; }; // yaw 0 = along the lake, 90 = across it
export const CAM = [
  // one long dive down to the team, then the camera runs along with the two leaders, an arm's length away, looking back into their faces
  { t: 28.6, p: [2.6, 12.0, 45.5], dir: eye(7, -7), fov: 64, focus: 28, f: 8 },
  { t: 29.0, p: [4.9, 5.2, 24.5], dir: eye(28, -5), fov: 63, focus: 18, f: 8 },
  { t: 29.4, p: [4.4, 1.9, 8.6], dir: eye(65, -7), fov: 60, focus: 5.2, f: 6.3 },
  { t: 29.8, p: [2.9, .95, 1.7], dir: eye(104, 0), fov: 56, focus: 2.7, f: 5 },
  { t: 30.25, p: [2.4, .70, -2.8], dir: eye(122, 3.5), fov: 55, focus: 2.4, f: 4.5 },
  { t: 30.7, p: [2.25, .66, -6.8], dir: eye(133, 3.5), fov: 55, focus: 2.4, f: 4.5 },
  // it lets the team overtake: dogs, sled and lantern run past an arm's length away, then the slider passes below on the left
  { t: 31.1, p: [2.6, 1.0, -8.9], dir: eye(99, -5), fov: 57, focus: 2.5, f: 5 },
  { t: 31.5, p: [3.1, 2.1, -8.0], dir: eye(60, -16), fov: 63, focus: 4, f: 6.3 },
  { t: 31.88, p: [2.9, 3.3, -5.0], dir: eye(30, -20), fov: 70, focus: 5, f: 8 },
  { t: 32.2, p: [1.7, 4.2, -1.9], dir: eye(9, -25), fov: 79, focus: 6, f: 8 },
  // behind the slider: the ice comes open along its whole length, both sides rolled back, gold light from the lining below
  { t: 32.55, p: [.45, 4.7, -.1], dir: eye(1.5, -22.5), fov: 85, focus: 8, f: 8 },
  { t: 33.0, p: [.04, 4.0, -.2], dir: eye(0, -18.5), fov: 84, focus: 11, f: 8 },
  // then down into the opening while the eye rises: teeth and rolled edges slide past on both sides, the V of the opening runs away ahead with the aurora in it
  { t: 33.35, p: [0, 2.5, -1.9], dir: eye(0, 5), fov: 78, focus: 14, f: 8 },
  { t: 33.65, p: [0, 1.15, -3.7], dir: eye(0, 29), fov: 72, focus: 30, f: 8 },
  { t: 33.9, p: [0, 0, -5], dir: [0, .75, -.66], up: [0, .66, .75], fov: 67, focus: 60, f: 8 },
];
