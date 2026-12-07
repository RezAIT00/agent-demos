// The duel as data: clashes, poses, camera moves, damage to the world, and the law of the styles.
// Choreography is written in units of 1/230 m. Camera keys are an orbit: azimuth 0 looks along -z
// (side-on), negative azimuth swings behind A, positive behind B.

const U230 = 1 / 230;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- poses
function conv(who, o) {
  const A = who === 'A';
  const p = {};
  p.x = o.x !== undefined ? o.x * U230 : A ? -2.04 : 2.04;
  p.y = o.y !== undefined ? (40 - o.y) * U230 : 0;
  if (o.sx !== undefined) p.hand = [o.sx * U230, -o.sy * U230, o.hz ?? (o.two ? 0.02 : A ? 0.08 : 0.15)];
  if (o.ox !== undefined) p.off = [o.ox * U230, -o.oy * U230, o.oz ?? (A ? -0.2 : -0.27)];
  if (o.blade !== undefined) p.a = o.blade;
  if (o.hy !== undefined) p.hy = o.hy * U230 + 0.02;
  if (o.hx !== undefined) p.hx = o.hx * U230;
  if (o.fnx !== undefined) p.fR = [o.fnx * U230 * 0.92, -(o.fny || 0) * U230, o.fnz ?? (A ? 0.13 : 0.17)];
  if (o.ffx !== undefined) p.fL = [o.ffx * U230 * 0.92, -(o.ffy || 0) * U230, o.ffz ?? (A ? -0.13 : -0.16)];
  for (const k of ['z', 'yaw', 'lean', 'roll', 'twist', 'head', 'headY', 'two', 'bz', 'broll', 'eyes', 'brow', 'mouth', 'look', 'lookY', 'pupil', 'yawn', 'mie', 'bend', 'wob', 'pop', 'sheath', 'flare', 'bladeLen', 'squash', 'noto', 'smile', 'tail', 'noSword', 'hidden']) {
    if (o[k] !== undefined) p[k] = o[k];
  }
  return p;
}
// put the hand where it must be for the blade to pass through a point of the world
function aimAt(who, pose, c, d) {
  const yaw = yawOf(who, pose);
  const dir = V.norm(rotY(bladeDirLocal(pose), yaw));
  const target = [c[0] * U230, (40 - c[1]) * U230, c[2] || 0];
  const root = [pose.x, groundY3(pose.x, pose.z) + pose.y, pose.z];
  const hand = V.mad(target, dir, -(d * U230 + 0.072));
  pose.hand = rotY(V.sub(hand, root), -yaw);
  return pose;
}
const mkA = (...o) => pose3('A', conv('A', Object.assign({}, ...o)));
const mkB = (...o) => pose3('B', conv('B', Object.assign({}, ...o)));

const AP = {
  hilt: (o) => mkA({ hy: 12, lean: 0.07, fnx: 50, ffx: -46, sheath: 1, brow: -0.35, twist: 0.3 }, o),
  coil: (o) => mkA({ hy: 60, lean: 0.42, fnx: 90, ffx: -88, sheath: 1, brow: -0.9, twist: 0.55, head: -0.1 }, o),
  guard: (o) => mkA({ hy: 22, lean: 0.1, fnx: 62, ffx: -56, sx: 66, sy: -196, blade: -0.32, bz: -0.05, two: 1, brow: -0.6 }, o),
  dash: (o) => mkA({ hy: 62, lean: 0.72, fnx: 118, ffx: -112, ffy: -38, sx: -14, sy: -170, blade: 2.9, bz: -0.55, hz: 0.3, flare: 1, brow: -1, mouth: 'g', twist: 0.55 }, o),
  riseWind: (o) => mkA({ hy: 74, lean: 0.4, fnx: 92, ffx: -80, sx: 0, sy: -146, blade: 2.5, bz: -0.7, hz: 0.28, brow: -1, twist: 0.65, two: 1 }, o),
  cutH: (o, c, d = 110) => aimAt('A', mkA({ hy: 50, lean: 0.34, fnx: 104, ffx: -92, blade: -0.12, bz: -0.22, flare: 0.7, brow: -1, mouth: 'g', twist: -0.1, two: 1 }, o), c, d),
  rise: (o, c, d = 110) => aimAt('A', mkA({ hy: 32, lean: 0.18, fnx: 88, ffx: -78, blade: -0.62, bz: -0.14, flare: 0.8, brow: -1, mouth: 'g', twist: -0.05, two: 1 }, o), c, d),
  down: (o, c, d = 110) => aimAt('A', mkA({ hy: 40, lean: 0.34, fnx: 96, ffx: -76, blade: 0.18, bz: -0.18, flare: 0.6, brow: -1, mouth: 'g', two: 1 }, o), c, d),
  high: (o, c, d = 100) => aimAt('A', mkA({ hy: 66, lean: 0.04, fnx: 78, ffx: -84, blade: -0.2, bz: -0.35, brow: -1, mouth: 'g', head: -0.12, two: 1 }, o), c, d),
  block: (o, c, d = 70) => aimAt('A', mkA({ hy: 40, lean: 0.08, fnx: 80, ffx: -70, blade: -1.35, bz: -0.25, brow: -1, mouth: 'g' }, o), c, d),
  follow: (o) => mkA({ hy: 54, lean: 0.45, fnx: 106, ffx: -96, sx: 76, sy: -238, blade: -0.9, bz: -1.3, hz: -0.2, flare: 0.8, brow: -0.8, twist: -0.55, two: 1 }, o),
  riseFollow: (o) => mkA({ hy: 14, lean: -0.06, fnx: 72, ffx: -62, sx: 44, sy: -340, blade: -1.85, bz: -0.5, hz: -0.1, flare: 0.9, brow: -0.7, twist: -0.4, two: 1 }, o),
  over: (o) => mkA({ hy: 22, lean: -0.12, fnx: 70, ffx: -60, sx: 6, sy: -352, blade: -2.45, bz: 0.15, flare: 0.3, brow: -1, two: 1, head: 0.08 }, o),
  skid: (o) => mkA({ hy: 66, lean: -0.08, fnx: 96, ffx: -78, sx: 60, sy: -182, blade: -0.28, bz: 0.1, brow: -0.8, mouth: 'g', flare: 0.5, two: 1 }, o),
  kneel: (o) => mkA({ hy: 112, lean: 0.4, head: 0.24, fnx: 66, ffx: -116, sx: 86, sy: -142, blade: 1.48, bz: 0.04, ox: 44, oy: -92, oz: -0.2, brow: -0.2, mouth: 'o', eyes: 0.8, two: 0 }, o),
  air: (o) => mkA({ hy: 0, lean: -0.08, fnx: 44, fny: -48, ffx: -40, ffy: -18, sx: 44, sy: -310, blade: -1.9, bz: 0.35, eyes: 1.2, mouth: 'o', brow: 0.4 }, o),
  mie: (o) => mkA({ hy: 72, lean: 0.12, fnx: 118, ffx: -92, sx: -34, sy: -322, blade: -2.3, bz: 0.7, hz: 0.3, ox: 118, oy: -246, oz: -0.12, two: 0, mie: 1, brow: -1, mouth: 'g', head: 0.08, flare: 0.5, twist: 0.45, roll: 0.1 }, o),
  bow: (o) => mkA({ hy: 14, lean: 0.62, head: 0.2, fnx: 30, ffx: -26, sheath: 1, eyes: 0, brow: 0, twist: 0 }, o),
};
const BP = {
  sh: (o) => mkB({ sx: 30, sy: -344, blade: -2.74, bz: 0.28, hz: 0.2, eyes: 0.5, brow: 0 }, o),
  yawn: (o) => mkB({ sx: 30, sy: -344, blade: -2.74, bz: 0.28, hz: 0.2, ox: 56, oy: -388, oz: -0.05, eyes: 0.05, mouth: 'y', yawn: 1, head: -0.28, lean: -0.08, brow: 0.3 }, o),
  rest: (o) => mkB({ sx: 52, sy: -250, blade: 1.0, bz: 0.35, hz: 0.22, ox: -4, oy: -240, eyes: 0.55, brow: -0.1 }, o),
  parry: (o, c, d = 150) => aimAt('B', mkB({ hy: 16, lean: -0.02, blade: 1.32, bz: -0.2, ox: -30, oy: -244, eyes: 0.45, brow: 0 }, o), c, d),
  catch: (o, c, d = 100) => aimAt('B', mkB({ hy: 10, lean: -0.04, blade: -0.08, bz: -0.32, ox: -34, oy: -248, eyes: 0.4, fnx: 52, ffx: -48 }, o), c, d),
  leanBack: (o) => mkB({ lean: -0.52, hx: -34, hy: 34, head: -0.1, fnx: 72, ffx: -72, sx: 8, sy: -296, blade: -2.8, bz: 0.4, ox: 56, oy: -380, oz: -0.05, mouth: 'y', yawn: 1, eyes: 0.05 }, o),
  over: (o) => mkB({ hy: -4, lean: -0.2, fnx: 66, ffx: -62, sx: -8, sy: -482, blade: -2.25, bz: 0.12, two: 1, eyes: 1, brow: -1, head: 0.1 }, o),
  raise: (o) => mkB({ hy: 20, lean: -0.05, fnx: 70, ffx: -64, sx: 44, sy: -380, blade: -1.2, bz: 0.1, two: 1, eyes: 1, brow: -1 }, o),
  slam: (o, c, d = 150) => aimAt('B', mkB({ hy: 62, lean: 0.44, fnx: 112, ffx: -96, blade: 0.12, bz: -0.12, two: 1, brow: -1, mouth: 'g', flare: 0.8, eyes: 1, twist: -0.15 }, o), c, d),
  sweepWind: (o) => mkB({ hy: 26, lean: -0.1, sx: -48, sy: -306, blade: 3.35, bz: -0.9, hz: 0.38, two: 1, fnx: 72, ffx: -72, brow: -1, eyes: 1, twist: 0.7 }, o),
  sweep: (o, c, d = 170) => aimAt('B', mkB({ hy: 50, lean: 0.3, fnx: 108, ffx: -86, blade: 0.1, bz: -0.24, two: 1, brow: -1, mouth: 'g', eyes: 1, flare: 0.7, twist: -0.2 }, o), c, d),
  sweepFollow: (o) => mkB({ hy: 44, lean: 0.38, sx: 66, sy: -310, blade: -0.8, bz: -1.35, hz: -0.25, two: 1, flare: 0.8, fnx: 108, ffx: -86, brow: -0.7, eyes: 1, twist: -0.7 }, o),
  mie: (o) => mkB({ hy: 58, lean: -0.04, fnx: 122, ffx: -92, sx: -70, sy: -424, blade: -2.45, bz: 0.55, hz: 0.4, ox: 120, oy: -286, oz: -0.2, mie: 1, brow: -1, mouth: 'g', head: -0.02, eyes: 1, twist: 0.4 }, o),
  pat: (o) => mkB({ head: 0.14, lean: 0.04, ox: -14, oy: -452, oz: -0.08, sx: 52, sy: -250, blade: 1.0, bz: 0.35, hz: 0.22, eyes: 1, mouth: 'o', brow: 0.6 }, o),
  bow: (o) => mkB({ lean: 0.52, head: 0.2, hy: 14, sx: -20, sy: -224, blade: 2.1, bz: 0.15, hz: 0.24, ox: 30, oy: -224, eyes: 0, fnx: 30, ffx: -28, brow: 0 }, o),
};

// ---------------------------------------------------------------- clashes
// f = contact frame, c = contact point (units of 1/230 m, y down from 40 = ground), power = how much it moves the world
const CLASH = [
  { id: 'C1', f: 264, burst: 1.5, c: [170, -150], s: 0.62, power: 0.22, stop: 5, dir: 1.15, attacker: 'A' },
  { id: 't1', f: 288, c: [150, -230], s: 0.36, power: 0.05, stop: 2, dir: 0.5, attacker: 'A', tick: true },
  { id: 't2', f: 300, c: [200, -112], s: 0.36, power: 0.05, stop: 2, dir: -0.9, attacker: 'A', tick: true },
  { id: 't3', f: 312, c: [195, -260], s: 0.36, power: 0.05, stop: 2, dir: 0.2, attacker: 'A', tick: true },
  { id: 'C2', f: 336, c: [205, -342], s: 0.75, power: 0.34, stop: 9, dir: 0.98, attacker: 'A' },
  { id: 'C3', f: 552, c: [-10, -280], s: 1.5, power: 1.0, stop: 9, dir: 1.35, attacker: 'B', hero: true },
  { id: 'C4', f: 768, c: [80, -212], s: 0.95, power: 0.5, stop: 6, dir: -1.15, attacker: 'B' },
  { id: 'C5', f: 948, c: [0, -300], s: 1.65, power: 1.15, stop: 7, dir: 0.85, attacker: 'A', hero: true },
  { id: 'C6', f: 1104, c: [-20, -310], s: 1.0, power: 0.55, stop: 3, dir: 0.92, attacker: 'A' },
  { id: 'C7', f: 1128, c: [40, -172], s: 1.05, power: 0.6, stop: 3, dir: -1.2, attacker: 'A' },
  { id: 'C8', f: 1146, c: [-60, -104], s: 1.1, power: 0.65, stop: 2, dir: -1.05, attacker: 'B' },
  { id: 'C9', f: 1160, c: [30, -390], s: 1.1, power: 0.65, stop: 2, dir: 1.15, attacker: 'B' },
  { id: 'C10', f: 1172, c: [-30, -222], s: 1.15, power: 0.7, stop: 2, dir: -0.75, attacker: 'A' },
  { id: 'C11', f: 1184, c: [20, -262], s: 1.25, power: 0.75, stop: 3, dir: 1.38, attacker: 'B' },
  { id: 'C12', f: 1272, c: [0, -242], s: 2.2, power: 1.7, stop: 52, dir: 0.0, attacker: 'A', hero: true },
];
const CL = Object.fromEntries(CLASH.map((c) => [c.id, c]));
for (const c of CLASH) c.p = [c.c[0] * U230, (40 - c.c[1]) * U230, 0];

// ---------------------------------------------------------------- shots
const K = (f, p, e) => ({ f, p, e });
// camera key: frame, look-at, azimuth, elevation (degrees), distance, lens, roll, ease
const C = (f, t, az, el, d, fov = 40, r = 0, e) => ({ f, p: { t, az, el, d, fov, r }, e });
const cx = (id, dx = 0, dy = 0, dz = 0) => V.add(CL[id].p, [dx, dy, dz]);

function buildShots() {
  const c = (id) => CL[id].c;
  const hilt = skeleton3('A', AP.hilt({ noto: 0.9 }), 'paint').sword.guard;
  return [
    { id: 'E1', f0: 0, f1: 71, custom: 'e1', A: [K(0, AP.hilt({}))], B: [K(0, BP.sh({}))], cam: [C(0, [0, 1, 0], 0, 5, 6)] },
    {
      // out of her eye, and the world turns out to have depth
      id: 'reveal', f0: 72, f1: 155,
      A: [K(72, AP.hilt({})), K(155, AP.hilt({ hy: 16 }))],
      B: [K(72, BP.sh({})), K(138, BP.sh({ eyes: 0.45 })), K(155, BP.sh({ mouth: 'o', eyes: 0.35, head: -0.08 }))],
      cam: [C(72, [-2.0, 1.38, 0], 74, 3, 0.75, 34), C(104, [-0.9, 1.15, -0.2], 22, 12, 5.4, 40, 0, 'io'), C(155, [0.15, 1.25, -0.4], -34, 6, 7.4, 38, 0, 'io2')],
    },
    {
      id: 'yawn', f0: 156, f1: 191,
      A: [K(156, AP.hilt({}))],
      B: [K(156, BP.sh({ mouth: 'o', eyes: 0.3, head: -0.1 })), K(168, BP.yawn({}), 'io'), K(182, BP.yawn({ head: -0.33 })), K(191, BP.sh({ eyes: 0.3 }), 'io')],
      cam: [C(156, [2.0, 1.72, 0], -52, -4, 2.5, 34, 0.02), C(191, [2.02, 1.8, 0], -66, -8, 1.8, 34, -0.02, 'io')],
    },
    {
      // her thumb eases the blade clear of the scabbard
      id: 'thumb', f0: 192, f1: 215,
      A: [K(192, AP.hilt({ noto: 1 })), K(200, AP.hilt({ noto: 1 })), K(205, AP.hilt({ noto: 0.9 }), 'out5'), K(215, AP.hilt({ noto: 0.89 }))],
      B: [K(192, BP.sh({ eyes: 0.4 }))],
      cam: [C(192, V.add(hilt, [-0.02, 0.01, 0]), 112, 28, 0.78, 30), C(215, V.add(hilt, [-0.04, 0, 0]), 136, 20, 0.55, 30, 0, 'io')],
    },
    {
      id: 'coil', f0: 216, f1: 239,
      A: [K(216, AP.hilt({})), K(229, AP.coil({}), 'io'), K(239, AP.coil({ hy: 70 }))],
      B: [K(216, BP.sh({})), K(236, BP.sh({ x: 362, eyes: 0.45 }), 'io')],
      cam: [C(216, [0.4, 1.05, 0], -76, 0, 4.4, 46), C(239, [0.7, 1.1, -0.1], -80, -5, 3.75, 44, 0, 'io')],
    },
    {
      id: 'C1', f0: 240, f1: 287, ones: true,
      A: [K(240, AP.coil({ hy: 72 })), K(245, AP.dash({ x: -430 }), 'out3'), K(256, AP.dash({ x: -150 }), 'in2'), K(261, AP.dash({ x: -40, blade: 2.7, sx: -34, ffy: -10 })), K(264, AP.cutH({ x: 30 }, c('C1')), 'in3'), K(272, AP.cutH({ x: 34 }, c('C1'))), K(280, AP.follow({ x: 26 }), 'out3'), K(287, AP.guard({ x: 4 }), 'io')],
      B: [K(240, BP.sh({ x: 362 })), K(255, BP.sh({ x: 338, eyes: 0.5 })), K(261, BP.parry({ x: 330 }, [196, -176]), 'io'), K(264, BP.parry({ x: 330 }, c('C1')), 'out2'), K(272, BP.parry({ x: 332 }, c('C1'))), K(287, BP.rest({ x: 342 }), 'io')],
      cam: [C(240, [-1.5, 0.85, 0], -58, 3, 2.9, 44), C(254, [-0.4, 0.85, 0], -34, 2, 3.0, 48, 0, 'in2'), C(262, [0.4, 0.85, 0], -20, 0, 2.7, 48, -0.03), C(264, cx('C1', 0, 0.27), -30, -8, 2.15, 43, -0.12, 'out5'), C(270, cx('C1', 0, 0.27), 6, -5, 2.3, 43, -0.1, 'io2'), C(287, [0.7, 1.0, 0], 20, 5, 3.4, 40, 0, 'io')],
      speed: [[243, 262, 0, 0.9]],
    },
    {
      id: 'ticks', f0: 288, f1: 335, ones: true,
      A: [K(288, AP.rise({ x: 20 }, [150, -230])), K(294, AP.riseFollow({ x: 30 }), 'out3'), K(297, AP.over({ x: 44 })), K(300, AP.down({ x: 62, hy: 72 }, [200, -112]), 'in3'), K(306, AP.follow({ x: 52, blade: 0.9, sx: 82, sy: -156 }), 'out3'), K(309, AP.riseWind({ x: 46 })), K(312, AP.rise({ x: 52 }, [195, -260]), 'in3'), K(318, AP.riseFollow({ x: 24 }), 'out3'), K(326, AP.riseWind({ x: -40, hy: 92 }), 'io'), K(331, AP.over({ x: 0, y: -140, fny: -40, ffy: -64, flare: 1 }), 'out2'), K(336, AP.down({ x: 60, y: -82, flare: 1 }, c('C2')), 'in3')],
      B: [K(288, BP.parry({ x: 330 }, [150, -230])), K(294, BP.rest({ x: 346 }), 'out2'), K(297, BP.rest({ x: 348 })), K(300, BP.parry({ x: 350 }, [200, -112], 170), 'out3'), K(306, BP.rest({ x: 352 }), 'out2'), K(309, BP.rest({ x: 352 })), K(312, BP.parry({ x: 350 }, [195, -260], 110), 'out3'), K(320, BP.rest({ x: 345 }), 'io'), K(331, BP.rest({ x: 334, eyes: 0.35 })), K(336, BP.catch({ x: 330 }, c('C2')), 'out3')],
      cam: [C(288, [0.9, 1.1, 0], -56, 8, 2.6, 40, 0.07), C(299, [0.9, 1.1, 0], -48, 8, 2.45, 40, 0.07), C(300, [1.0, 0.7, 0], -8, -9, 2.2, 44, -0.1, 'snap'), C(311, [1.0, 0.72, 0], -2, -9, 2.1, 44, -0.1), C(312, [0.9, 1.15, 0], 38, 26, 2.8, 40, 0.06, 'snap'), C(322, [0.5, 1.1, 0], 20, 10, 4.0, 40, 0.02, 'io'), C(332, [0.55, 1.55, 0], -14, -10, 3.7, 44, -0.04, 'io'), C(335, cx('C2', -0.1, -0.05), -20, -16, 2.5, 44, -0.08, 'out5')],
    },
    {
      id: 'C2', f0: 336, f1: 383, step: 4, ones: [[336, 351]],
      A: [K(336, AP.down({ x: 60, y: -82, flare: 1 }, c('C2'))), K(348, AP.down({ x: 60, y: -82, flare: 1 }, c('C2'))), K(358, AP.guard({ x: -60, hy: 56 }), 'in2'), K(368, AP.guard({ x: -80, brow: 0.2, mouth: 'o' }), 'io'), K(375, AP.riseWind({ x: -80 }), 'io'), K(383, AP.riseWind({ x: -72, hy: 88 }))],
      B: [K(336, BP.catch({ x: 330 }, c('C2'))), K(348, BP.catch({ x: 330, eyes: 0.15 }, c('C2'))), K(366, BP.sh({ x: 340, eyes: 0.3 }), 'io'), K(383, BP.sh({ x: 340, eyes: 0.15, mouth: 'o', head: -0.1 }))],
      cam: [C(336, cx('C2', -0.1, -0.05), -20, -16, 2.5, 44, -0.08), C(346, cx('C2', -0.1, -0.1), 24, -10, 2.7, 44, -0.04, 'io2'), C(351, cx('C2', -0.15, -0.15), 30, -8, 2.9, 44, -0.02), C(352, [0.5, 1.15, 0], 10, 6, 4.4, 38, 0, 'snap'), C(383, [0.6, 1.15, 0], 2, 5, 4.1, 38)],
    },
    {
      // she cuts, he yawns out of the way, and the limb of the tree behind him comes off
      id: 'whiff', f0: 384, f1: 431, step: 4, ones: [[384, 392]],
      A: [K(384, AP.riseWind({ x: -72, hy: 88 })), K(387, AP.rise({ x: 40 }, [236, -250], 120), 'in3'), K(391, AP.riseFollow({ x: 62 }), 'out3'), K(416, AP.riseFollow({ x: 62, brow: 0.5, mouth: 'o' })), K(431, AP.guard({ x: 44, hy: 8, brow: 0.5, mouth: 'o' }), 'io')],
      B: [K(384, BP.sh({ x: 340, eyes: 0.15, mouth: 'o' })), K(388, BP.leanBack({ x: 364 }), 'out3'), K(406, BP.leanBack({ x: 366 })), K(420, BP.sh({ x: 352, eyes: 0.3 }), 'io'), K(431, BP.sh({ x: 352, eyes: 0.2 }))],
      cam: [C(384, [0.9, 1.15, 0], -48, 8, 3.8, 40), C(391, [1.5, 1.3, -0.2], -58, 8, 3.7, 42), C(403, [3.0, 1.65, -1.2], -38, 6, 5.2, 44, 0, 'out3'), C(420, [2.9, 1.55, -1.1], -34, 8, 5.4, 44), C(431, [2.3, 1.6, -0.6], -34, 6, 4.6, 40, 0, 'io')],
    },
    { id: 'E2', f0: 432, f1: 491, custom: 'e2', step: 4, A: [K(432, AP.guard({ x: -110 }))], B: [K(432, BP.sh({ x: 352, eyes: 0.9, brow: 0 })), K(444, BP.rest({ x: 330, eyes: 1, brow: -1 }), 'snap')], cam: [C(432, [1.55, 1.74, 0], -74, 0, 2.2, 30), C(443, [1.55, 1.74, 0], -76, 0, 2.0, 30), C(452, [1.5, 1.72, 0], -66, -3, 1.5, 38, 0, 'snap'), C(462, [1.2, 1.6, 0], -52, 3, 4.2, 42, 0, 'out3'), C(470, [0.6, 1.3, -0.5], -36, 9, 7.4, 44, 0, 'io')] },
    {
      id: 'windup', f0: 492, f1: 551, ones: [[540, 551]],
      A: [K(492, AP.guard({ x: -110 })), K(521, AP.guard({ x: -118, hy: 44, eyes: 1.15, mouth: 'o' }), 'io'), K(539, AP.guard({ x: -120, hy: 52, eyes: 1.2 })), K(551, AP.guard({ x: -120, hy: 56, sx: 40, sy: -262, blade: -0.5, eyes: 1.2 }), 'io')],
      B: [K(492, BP.rest({ x: 300, eyes: 1, brow: -1 })), K(508, BP.raise({ x: 262 }), 'io'), K(531, BP.over({ x: 232 }), 'io'), K(551, BP.over({ x: 226, lean: -0.25, sy: -490 }))],
      cam: [C(492, [1.2, 1.35, 0], -62, -14, 2.9, 44, -0.03), C(519, [1.1, 1.75, 0], -34, -22, 3.0, 48, -0.09, 'io'), C(520, [0.0, 1.2, 0], 18, 14, 5.4, 40, 0, 'snap'), C(539, [0.0, 1.2, 0], 12, 11, 4.9, 40), C(540, [0.7, 1.9, 0], 64, -14, 2.5, 42, 0.07, 'snap'), C(551, [0.65, 1.95, 0], 70, -16, 2.1, 42, 0.07, 'lin')],
    },
    {
      id: 'C3', f0: 552, f1: 623, ones: true,
      A: [K(552, AP.high({ x: -120 }, c('C3'))), K(561, AP.high({ x: -122, hy: 78 }, [-10, -262])), K(573, AP.skid({ x: -262, flare: 1 }), 'out3'), K(592, AP.skid({ x: -384, hy: 80 }), 'out3'), K(623, AP.skid({ x: -406, hy: 84 }))],
      B: [K(552, BP.slam({ x: 150 }, c('C3'))), K(561, BP.slam({ x: 148, hy: 72 }, [-10, -262])), K(574, BP.slam({ x: 150, hy: 76 }, [-24, -214]), 'out3'), K(602, BP.slam({ x: 152, hy: 70 }, [-24, -214])), K(623, BP.rest({ x: 170, hy: 20, eyes: 1, brow: -0.6 }), 'io')],
      cam: [C(552, cx('C3'), 52, -10, 2.0, 46, -0.14), C(562, cx('C3'), -48, -6, 2.15, 46, -0.1, 'io2'), C(573, cx('C3', 0, -0.1), -42, 0, 2.6, 44, -0.05, 'io'), C(574, [-1.6, 0.3, -5.5], -28, 19, 13.5, 48, 0, 'snap'), C(623, [-2.6, -0.6, -8.5], -37, 24, 18.5, 48, 0, 'out2')],
    },
    {
      id: 'kneel', f0: 624, f1: 671,
      A: [K(624, AP.skid({ x: -424, hy: 80 })), K(642, AP.kneel({ x: -442 }), 'in2'), K(658, AP.kneel({ x: -442, eyes: 0.35 }), 'io'), K(668, AP.kneel({ x: -442, eyes: 0, head: 0.25 }), 'io')],
      B: [K(624, BP.rest({ x: 170, eyes: 1, brow: -0.6 }))],
      cam: [C(624, [-1.85, 0.62, 0], 36, -1, 3.3, 40, 0.02), C(671, [-1.76, 0.92, 0], 68, -4, 1.3, 38, 0.05, 'io')],
    },
    { id: 'E3', f0: 672, f1: 719, custom: 'e3', A: [K(672, AP.kneel({ x: -442, eyes: 0 }))], B: [K(672, BP.rest({ x: 170 }))], cam: [C(672, [-1.8, 1, 0], 70, 2, 1.2, 36)] },
    {
      // four panels, four blows: the camera is a different one in every panel
      id: 'manga', f0: 720, f1: 767, custom: 'manga', ones: true,
      A: [K(720, AP.rise({ x: -150 }, [-40, -230])), K(729, AP.riseFollow({ x: -140 }), 'out3'), K(732, AP.down({ x: -110 }, [-20, -150]), 'in3'), K(738, AP.riseWind({ x: -120 })), K(741, AP.cutH({ x: -90 }, [-10, -200]), 'in3'), K(747, AP.over({ x: -80 }), 'out3'), K(750, AP.down({ x: -60 }, [30, -250]), 'in3'), K(756, AP.rise({ x: -70 }, [40, -240]), 'in3'), K(767, AP.block({ x: -60 }, [50, -226]), 'io')],
      B: [K(720, BP.parry({ x: 160 }, [-40, -230])), K(729, BP.raise({ x: 180 }), 'out3'), K(732, BP.parry({ x: 190 }, [-20, -150], 190), 'in3'), K(738, BP.over({ x: 190 })), K(741, BP.parry({ x: 180 }, [-10, -200], 170), 'in3'), K(747, BP.rest({ x: 200 })), K(750, BP.parry({ x: 210 }, [30, -250], 160), 'in3'), K(756, BP.slam({ x: 220 }, [40, -240]), 'in3'), K(767, BP.sweepWind({ x: 250 }), 'io')],
      cam: [C(720, [0, 1.1, 0], -20, 4, 4, 40)],
    },
    {
      id: 'C4', f0: 768, f1: 791, ones: true,
      A: [K(768, AP.block({ x: -40 }, c('C4'))), K(776, AP.block({ x: -44, hy: 48 }, c('C4'))), K(783, AP.air({ x: -130, y: -64, blade: -1.5 }), 'out2'), K(791, AP.air({ x: -250, y: -196 }), 'out2')],
      B: [K(768, BP.sweep({ x: 250 }, c('C4'))), K(776, BP.sweep({ x: 246 }, c('C4'))), K(783, BP.sweepFollow({ x: 232 }), 'out3'), K(791, BP.sweepFollow({ x: 232 }))],
      cam: [C(768, cx('C4'), 56, -8, 2.0, 46, 0.12), C(774, cx('C4'), 26, -8, 2.1, 46, 0.09, 'io2'), C(780, [0.0, 1.3, 0], 14, -6, 3.8, 44, 0.04, 'io'), C(791, [-0.9, 1.9, 0], 6, -12, 4.6, 44, 0, 'out3')],
    },
    {
      id: 'hang', f0: 792, f1: 815,
      A: [K(792, AP.air({ x: -300, y: -232 })), K(804, AP.air({ x: -308, y: -236 })), K(809, AP.air({ x: -308, y: -236, lookY: 1, head: 0.4, eyes: 1.4, pupil: 0.5, mouth: 'g' }), 'back'), K(815, AP.air({ x: -308, y: -236, lookY: 1, head: 0.42, eyes: 1.4, pupil: 0.45, mouth: 'g' }))],
      B: [K(792, BP.rest({ x: 232, eyes: 0.8 })), K(815, BP.rest({ x: 232, eyes: 0.9, head: -0.2 }), 'io')],
      cam: [C(792, [-1.3, 1.9, 0], 24, -14, 3.8, 46, 0.04), C(815, [-1.33, 1.95, 0], 52, -17, 3.1, 46, -0.05, 'io')],
    },
    {
      id: 'rubber', f0: 816, f1: 863, ones: [[816, 836]],
      A: [K(816, AP.air({ x: -308, y: -236, lookY: 1, head: 0.4, mouth: 'g' })), K(819, AP.riseWind({ x: -240, hy: 90, squash: 0.68, fnx: 70, ffx: -60 }), 'in3'), K(821, AP.over({ x: -224, squash: 1.18 }), 'out2'), K(824, AP.cutH({ x: -184, mouth: 'g' }, [24, -190]), 'in3'), K(829, AP.cutH({ x: -184, bend: 1.0, wob: 1, mouth: 'o' }, [24, -190])), K(836, AP.guard({ x: -176, hy: 16, bend: 1.15, wob: 0.15, blade: -0.9, sx: 70, sy: -250, two: 0, eyes: 1.3, mouth: 'o', brow: 0.7 }), 'back'), K(846, AP.guard({ x: -176, hy: 16, bend: 1.15, blade: -0.9, sx: 70, sy: -250, two: 0, eyes: 1.1, head: 0.12, brow: 0.5, pupil: 0.6, lookY: -0.4 })), K(854, AP.guard({ x: -176, hy: 16, bend: 1.2, blade: -0.9, sx: 70, sy: -250, two: 0, eyes: 0.5, head: 0, brow: -0.1 }), 'io'), K(863, AP.guard({ x: -176, hy: 16, bend: 1.2, blade: -0.9, sx: 70, sy: -250, two: 0, eyes: 0.5 }))],
      B: [K(816, BP.rest({ x: 232 })), K(830, BP.rest({ x: 230, eyes: 1.1, mouth: 'o' }), 'back'), K(863, BP.rest({ x: 230, eyes: 0.5 }))],
      cam: [C(816, [-0.8, 1.2, 0], -14, 10, 4.2, 42), C(822, [-0.4, 0.95, 0], -24, 6, 3.4, 44, 0, 'io'), C(835, [-0.45, 0.95, 0], -16, 5, 3.1, 44), C(836, [-0.55, 1.18, 0], 58, 4, 1.9, 36, 0, 'snap'), C(863, [-0.62, 1.2, 0], 68, 3, 1.62, 36, 0, 'io')],
    },
    {
      // the take: her eyes leave her head, straight at the lens
      id: 'E4', f0: 864, f1: 895, custom: 'e4', ones: true,
      A: [K(864, AP.guard({ x: -176, hy: 16, bend: 1.2, blade: 0.35, sx: 128, sy: -168, two: 0, eyes: 0.5 })), K(866, AP.guard({ x: -176, hy: 40, squash: 0.76, pop: 0, bend: 1.2, blade: 0.35, sx: 128, sy: -160, two: 0, eyes: 0.1 }), 'in2'), K(871, AP.guard({ x: -176, hy: 0, squash: 1.22, pop: 1.12, bend: 1.2, blade: 0.2, sx: 138, sy: -176, two: 0, mouth: 'y', yawn: 1, brow: 1, head: -0.1 }), 'back'), K(874, AP.guard({ x: -176, hy: 4, squash: 1.12, pop: 0.94, bend: 1.2, blade: 0.2, sx: 138, sy: -176, two: 0, mouth: 'y', yawn: 1, brow: 1 })), K(884, AP.guard({ x: -176, hy: 4, squash: 1.1, pop: 1.0, bend: 1.2, blade: 0.2, sx: 138, sy: -176, two: 0, mouth: 'y', yawn: 1, brow: 1 })), K(890, AP.guard({ x: -176, hy: 30, squash: 0.84, pop: 0, bend: 1.2, blade: 0.35, sx: 128, sy: -160, two: 0, eyes: 1.2, mouth: 'o' }), 'in3'), K(895, AP.guard({ x: -176, hy: 16, squash: 1, bend: 1.2, blade: 0.35, sx: 128, sy: -168, two: 0, eyes: 1, mouth: '' }), 'back')],
      B: [K(864, BP.rest({ x: 230, eyes: 0.5, hidden: 1 }))],
      cam: [C(864, [-0.66, 1.2, 0], 74, 0, 1.8, 40), C(870, [-0.55, 1.65, 0], 66, -3, 2.62, 46, 0, 'out3'), C(884, [-0.58, 1.5, 0], 58, -2, 2.15, 46, 0, 'io'), C(895, [-0.62, 1.3, 0], 66, 0, 1.8, 40, 0, 'io')],
    },
    { id: 'E4b', f0: 896, f1: 934, custom: 'e4b', A: [K(896, AP.riseWind({ x: -430 }))], B: [K(896, BP.rest({ x: 330, eyes: 1, brow: -0.8 }))], cam: [C(896, [-1.8, 1.1, 0], 70, 0, 1.5, 34)] },
    {
      id: 'lunge', f0: 935, f1: 947, ones: true,
      A: [K(935, AP.riseWind({ x: -430 })), K(941, AP.dash({ x: -310 }), 'out2'), K(945, AP.riseWind({ x: -196, y: 0, fny: -24, flare: 1 })), K(948, AP.rise({ x: -130, y: -60 }, c('C5')), 'in3')],
      B: [K(935, BP.rest({ x: 330, eyes: 1, brow: -0.8 })), K(942, BP.over({ x: 262 }), 'out2'), K(948, BP.slam({ x: 160, hy: 30, lean: 0.3, blade: 0.5 }, c('C5'), 140), 'in3')],
      cam: [C(935, [-1.7, 0.95, 0], 78, -3, 2.0, 50, 0.07), C(941, [-1.15, 0.95, 0], 70, -4, 1.9, 54, 0.06, 'lin'), C(947, cx('C5', -0.2, -0.1), 14, -10, 2.4, 50, -0.1, 'io')],
      speed: [[935, 947, 0, 1]],
    },
    {
      id: 'C5', f0: 948, f1: 1103, ones: [[948, 975], [1090, 1103]],
      A: [K(948, AP.rise({ x: -130, y: -60 }, c('C5'))), K(957, AP.rise({ x: -132, y: -60 }, c('C5'))), K(972, AP.mie({ x: -262 }), 'out3'), K(979, AP.mie({ x: -262, head: -0.12, mie: 0 }), 'io'), K(984, AP.mie({ x: -262, head: 0.12 }), 'back'), K(1088, AP.mie({ x: -262, head: 0.12 })), K(1097, AP.over({ x: -270, y: 40 }), 'io'), K(1103, AP.over({ x: -200, y: -70, fny: -30, ffy: -40 }), 'in2')],
      B: [K(948, BP.slam({ x: 160, hy: 30, lean: 0.3, blade: 0.5 }, c('C5'), 140)), K(957, BP.slam({ x: 162, hy: 30, lean: 0.3, blade: 0.5 }, c('C5'), 140)), K(972, BP.mie({ x: 262 }), 'out3'), K(979, BP.mie({ x: 262, head: -0.15, mie: 0 }), 'io'), K(984, BP.mie({ x: 262, head: 0.2 }), 'back'), K(1088, BP.mie({ x: 262, head: 0.2 })), K(1097, BP.sweepWind({ x: 262 }), 'io'), K(1103, BP.sweepWind({ x: 200 }), 'in2')],
      cam: [C(948, cx('C5'), 14, -10, 2.4, 50, -0.12), C(955, cx('C5'), -44, 0, 2.3, 48, -0.1, 'io2'), C(974, cx('C5', 0, -0.05), 40, 4, 2.7, 46, -0.06, 'io'), C(975, [0.1, 1.35, -0.9], 18, -2, 6.4, 42, 0, 'snap'), C(1012, [0.0, 1.3, -0.9], -8, -3, 5.5, 42, 0, 'io'), C(1050, [-0.45, 1.25, 0], -36, -1, 3.9, 40, 0, 'io'), C(1051, [-1.1, 1.2, 0], 52, -8, 2.0, 34, -0.06, 'snap'), C(1070, [-1.1, 1.25, 0], 60, -8, 1.6, 34, -0.02), C(1071, [1.1, 1.62, 0], -26, -9, 2.4, 34, 0.06, 'snap'), C(1089, [1.1, 1.68, 0], -36, -9, 1.95, 34, 0.02), C(1090, [0, 1.25, 0], -4, 2, 6.2, 40, 0, 'snap'), C(1103, [0, 1.3, 0], 10, 6, 4.3, 40, 0, 'in2')],
    },
    {
      id: 'flurry', f0: 1104, f1: 1199, ones: true,
      A: [
        K(1104, AP.down({ x: -150, y: -90, flare: 1 }, c('C6'))), K(1108, AP.down({ x: -150, y: -90, flare: 1 }, c('C6'))), K(1115, AP.follow({ x: -220, y: 40, blade: 0.9, sx: 80, sy: -160 }), 'out3'), K(1122, AP.dash({ x: -270 }), 'io'),
        K(1128, AP.cutH({ x: -110 }, c('C7')), 'in3'), K(1132, AP.cutH({ x: -112 }, c('C7'))), K(1137, AP.follow({ x: -190 }), 'out3'), K(1142, AP.riseWind({ x: -230 }), 'io'),
        K(1146, AP.rise({ x: -196, hy: 80 }, c('C8')), 'in3'), K(1149, AP.rise({ x: -196, hy: 80 }, c('C8'))), K(1153, AP.riseFollow({ x: -200, y: -80 }), 'out3'), K(1156, AP.riseWind({ x: -170, y: -190, fny: -40, ffy: -50 })),
        K(1160, AP.rise({ x: -110, y: -170, blade: -0.3, fny: -40, ffy: -60 }, c('C9')), 'in3'), K(1163, AP.rise({ x: -110, y: -170, blade: -0.3, fny: -40, ffy: -60 }, c('C9'))), K(1168, AP.over({ x: -200, y: -40 }), 'out2'),
        K(1172, AP.down({ x: -170 }, c('C10')), 'in3'), K(1175, AP.down({ x: -170 }, c('C10'))), K(1179, AP.riseWind({ x: -230 }), 'out3'),
        K(1184, AP.cutH({ x: -120, blade: -0.4 }, c('C11'), 120), 'in3'), K(1188, AP.cutH({ x: -122, blade: -0.4 }, c('C11'), 120)), K(1199, AP.skid({ x: -380 }), 'out3'),
      ],
      B: [
        K(1104, BP.sweep({ x: 170 }, c('C6'))), K(1108, BP.sweep({ x: 170 }, c('C6'))), K(1115, BP.sweepFollow({ x: 220 }), 'out3'), K(1122, BP.rest({ x: 240, eyes: 1, brow: -1 }), 'io'),
        K(1128, BP.parry({ x: 200, eyes: 1, brow: -1 }, c('C7')), 'in3'), K(1132, BP.parry({ x: 202, eyes: 1, brow: -1 }, c('C7'))), K(1137, BP.raise({ x: 190 }), 'out3'), K(1142, BP.over({ x: 150 }), 'io'),
        K(1146, BP.slam({ x: 100, blade: 0.5 }, c('C8'), 170), 'in3'), K(1149, BP.slam({ x: 100, blade: 0.5 }, c('C8'), 170)), K(1153, BP.sweepFollow({ x: 200 }), 'out3'), K(1156, BP.over({ x: 230, y: -100, fny: -30, ffy: -50 })),
        K(1160, BP.slam({ x: 200, y: -110, hy: 20, blade: 0.35, fny: -30, ffy: -60 }, c('C9'), 160), 'in3'), K(1163, BP.slam({ x: 200, y: -110, hy: 20, blade: 0.35, fny: -30, ffy: -60 }, c('C9'), 160)), K(1168, BP.raise({ x: 210, y: 40 }), 'out2'),
        K(1172, BP.parry({ x: 140, eyes: 1, brow: -1 }, c('C10'), 130), 'in3'), K(1175, BP.parry({ x: 140, eyes: 1, brow: -1 }, c('C10'), 130)), K(1179, BP.sweepWind({ x: 230 }), 'out3'),
        K(1184, BP.sweep({ x: 190 }, c('C11')), 'in3'), K(1188, BP.sweep({ x: 192 }, c('C11'))), K(1199, BP.sweepWind({ x: 390, blade: 3.0 }), 'out3'),
      ],
      cam: [C(1104, cx('C6'), -46, 6, 2.5, 46, 0.1), C(1115, cx('C6'), -30, 6, 2.8, 46, 0.09, 'io2'), C(1116, [0, 1.0, 0], 20, 10, 4.2, 40, -0.04, 'snap'), C(1127, [0.1, 0.95, 0], 30, 8, 3.7, 40, -0.07), C(1128, cx('C7'), 38, -11, 1.9, 48, -0.14, 'out5'), C(1139, cx('C7'), 14, -10, 2.1, 48, -0.11, 'io2'), C(1140, [-0.2, 0.8, 0], -40, 4, 3.6, 42, 0.05, 'snap'), C(1146, cx('C8', 0, 0.1), -22, -9, 1.9, 52, 0.15, 'out5'), C(1153, cx('C8', 0, 0.25), -48, -7, 2.4, 50, 0.12, 'io2'), C(1160, cx('C9'), 30, 36, 2.9, 46, -0.1, 'out3'), C(1168, [0, 1.4, 0], 52, 22, 3.6, 42, -0.04, 'io'), C(1172, cx('C10'), 66, 2, 2.2, 48, 0.1, 'out5'), C(1180, cx('C10'), 20, 8, 3.0, 44, 0.04, 'io'), C(1184, cx('C11'), -62, -4, 2.2, 48, -0.09, 'out5'), C(1192, cx('C11'), -10, 8, 4.0, 42, -0.02, 'io'), C(1199, [0, 1.2, 0], 4, 8, 5.6, 40, 0, 'io')],
    },
    { id: 'E5', f0: 1200, f1: 1247, custom: 'e5', A: [K(1200, AP.skid({ x: -540, eyes: 0 }))], B: [K(1200, BP.sweepWind({ x: 540, eyes: 0 }))], cam: [C(1200, [0, 1.2, 0], 0, 0, 6)] },
    {
      id: 'final', f0: 1248, f1: 1271, ones: true,
      A: [K(1248, AP.riseWind({ x: -580 })), K(1262, AP.dash({ x: -396 }), 'in2'), K(1269, AP.riseWind({ x: -214, y: 20, flare: 1 })), K(1271, AP.riseWind({ x: -178, y: 20, flare: 1 }))],
      B: [K(1248, BP.sweepWind({ x: 580 })), K(1262, BP.over({ x: 404 }), 'in2'), K(1269, BP.over({ x: 234, flare: 1 })), K(1271, BP.over({ x: 196, flare: 1 }))],
      cam: [C(1248, [0, 0.85, 0], -36, -6, 5.4, 46, 0.03), C(1262, [0, 1.0, 0], -18, -9, 4.0, 47, -0.03), C(1271, [0, 1.2, 0], 6, -8, 2.5, 50, -0.12, 'in3')],
      speed: [[1251, 1271, 0, 0.7]],
    },
    {
      id: 'C12', f0: 1272, f1: 1324, custom: 'shatter', ones: true,
      A: [K(1272, AP.rise({ x: -130, blade: -0.35, flare: 1 }, c('C12'), 120))],
      B: [K(1272, BP.slam({ x: 150, hy: 40, lean: 0.34, blade: 0.35 }, c('C12'), 160))],
      cam: [C(1272, cx('C12', 0, -0.02), 8, -8, 2.7, 46, -0.1), C(1274, cx('C12', 0, -0.02), 8, -8, 2.7, 46, -0.1), C(1300, cx('C12'), -20, -2, 3.2, 46, -0.04, 'io2'), C(1324, [0, 1.1, 0], -22, 4, 5.4, 42, 0, 'io')],
    },
    {
      id: 'ending', f0: 1325, f1: 1439,
      A: [K(1325, AP.riseFollow({ x: -300, flare: 0.5, two: 0 })), K(1336, AP.riseFollow({ x: -300, flare: 0.1, eyes: 0.3, two: 0 }), 'io'), K(1344, AP.hilt({ x: -300, noto: 0.35, eyes: 0.2, head: 0.14 }), 'io'), K(1356, AP.hilt({ x: -300, noto: 0.82, eyes: 0.15, head: 0.16 }), 'io'), K(1362, AP.hilt({ x: -300, noto: 1, eyes: 0, brow: 0 }), 'in3'), K(1402, AP.hilt({ x: -300, eyes: 0.9, brow: 0 })), K(1417, AP.bow({ x: -300, headY: 0.45 }), 'io'), K(1439, AP.bow({ x: -300, lean: 0.66, headY: 0.45 }), 'io')],
      B: [K(1325, BP.sweepFollow({ x: 300, flare: 0.5 })), K(1348, BP.rest({ x: 300, eyes: 0.8, brow: -0.4, flare: 0 }), 'io'), K(1368, BP.rest({ x: 300, eyes: 1 })), K(1380, BP.rest({ x: 300, eyes: 1.1, brow: 0.3, mouth: 'o' }), 'io'), K(1393, BP.rest({ x: 300, eyes: 1, head: 0.05 })), K(1400, BP.pat({ x: 300 }), 'back'), K(1408, BP.pat({ x: 300, head: 0.18 })), K(1420, BP.bow({ x: 300, headY: -0.8, eyes: 1 }), 'io'), K(1439, BP.bow({ x: 300, lean: 0.56, headY: -0.8, eyes: 1 }), 'io')],
      cam: [C(1325, [0, 1.15, 0], -22, 4, 5.4, 42), C(1344, [-1.1, 0.95, 0], 24, 6, 3.2, 38, 0, 'io'), C(1363, [-1.25, 0.9, 0], 46, 5, 2.1, 36, 0, 'io'), C(1366, [1.25, 1.65, 0], -50, 2, 2.6, 34, 0, 'snap'), C(1394, [1.28, 1.72, 0], -62, 0, 2.15, 34), C(1408, [1.28, 1.72, 0], -64, 0, 2.15, 34), C(1424, [0, 1.15, -0.6], -4, 3, 7.0, 40, 0, 'io'), C(1439, [0, 2.75, -1.4], 0, -13, 8.8, 42, 0, 'io')],
    },
  ];
}
let SHOTS = null;
const shots = () => SHOTS || (SHOTS = buildShots());
const shotAt = (f) => shots().find((s) => f >= s.f0 && f <= s.f1);
const shotById = (id) => shots().find((s) => s.id === id);

function evalKeys(keys, f, mixer) {
  if (f <= keys[0].f) return keys[0].p;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (f <= b.f) {
      const t = (f - a.f) / (b.f - a.f);
      return mixer(a.p, b.p, (E[b.e || 'io'] || E.io)(t));
    }
  }
  return keys[keys.length - 1].p;
}
const mixCam = (a, b, t) => ({ t: V.lerp(a.t, b.t, t), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), d: lerp(a.d, b.d, t), fov: lerp(a.fov, b.fov, t), r: lerp(a.r, b.r, t) });

// frame whose pose is held (hit-stop)
function stopped(f) {
  for (const c of CLASH) if (f >= c.f && f <= c.f + c.stop) return c.f;
  return f;
}
// which drawing to show: characters move on ones, twos or fours
function drawingFrame(sh, f) {
  let ones = sh.ones === true;
  if (Array.isArray(sh.ones)) ones = sh.ones.some(([a, b]) => f >= a && f <= b);
  if (!ones) for (const c of CLASH) if (f >= c.f - 4 && f <= c.f + c.stop + 6) { ones = true; break; }
  const step = ones ? 1 : sh.step || 2;
  return Math.max(sh.f0, sh.f0 + Math.floor((f - sh.f0) / step) * step);
}

// the two poses of shot sh at (fractional) frame f
function posesAt(sh, f) {
  const pf = Math.max(sh.f0, Math.min(sh.f1, f));
  const A = Object.assign({}, evalKeys(sh.A, pf, mixPose)), B = Object.assign({}, evalKeys(sh.B, pf, mixPose));
  const t = pf / FPS;
  // breathing
  for (const [p, ph] of [[A, 0], [B, 1.7]]) {
    const b = Math.sin(t * 2.4 + ph);
    p.hy += b * 0.004;
    if (!p.sheath && p.two < 0.5) p.off = [p.off[0], p.off[1] + b * 0.006, p.off[2]];
  }
  if (sh.id === 'hang') {
    // legs pedal on empty air
    const k = sstep(806, 815, pf), w = pf * 1.5;
    A.fR = [A.fR[0] + Math.sin(w) * 0.19 * k, A.fR[1] + Math.cos(w) * 0.11 * k, A.fR[2]];
    A.fL = [A.fL[0] + Math.sin(w + Math.PI) * 0.19 * k, A.fL[1] + Math.cos(w + Math.PI) * 0.11 * k, A.fL[2]];
  }
  if (sh.id === 'rubber' && pf >= 824) A.wob = Math.max(A.wob, Math.exp(-(pf - 824) / 9));
  if (sh.id === 'E4') A.wob = 0.12;
  if (sh.id === 'ending') {
    B.tail = pf < 1370 ? 1 : 0;
    B.tailDrop = pf < 1370 ? 0 : (pf - 1370) / FPS;
    if (pf >= 1384) B.faceStyle = 'dead';
  }
  return { A, B };
}
// what a frame shows: held drawings, hit-stops included
function drawingAt(sh, f) {
  const df = drawingFrame(sh, f);
  return Math.max(sh.f0, stopped(df));
}

// ---------------------------------------------------------------- camera
// [frame, direction in the picture, size in metres]
const SHAKES = [
  [264, -0.3, 0.07], [288, 0.5, 0.025], [300, -0.9, 0.025], [312, 0.2, 0.025], [336, 1.57, 0.06], [396, 1.57, 0.03], [552, 1.5, 0.17], [574, 1.57, 0.22],
  [768, -1.3, 0.09], [783, 1.57, 0.05], [948, 0.8, 0.18], [975, 1.57, 0.12], [1104, 0.5, 0.09], [1128, -1.2, 0.1], [1146, -0.4, 0.1],
  [1160, 0.4, 0.11], [1172, -0.9, 0.11], [1184, 1.2, 0.13], [1272, 1.57, 0.2],
];
function camAt(sh, f) {
  const k = evalKeys(sh.cam, f, mixCam);
  const az = k.az * DEG, el = k.el * DEG;
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const pos = V.mad(k.t, dir, k.d);
  // never let the lens sink into the turf
  pos[1] = Math.max(pos[1], groundY3(pos[0], pos[2]) + 0.14);
  let sx = 0, sy = 0;
  for (const [f0, a, amp] of SHAKES) {
    const age = f - f0;
    if (age < 0 || age > 18 || f0 < sh.f0) continue;
    const v = amp * Math.exp(-age / 3.2) * Math.cos(age * 2.25) * Math.min(1, k.d / 3 + 0.2);
    sx += Math.cos(a) * v;
    sy += Math.sin(a) * v;
  }
  // a hand holds this camera, barely
  sx += vnoise(f * 0.045, 3) * 0.004 * k.d;
  sy += vnoise(f * 0.041, 9) * 0.003 * k.d;
  return { pos, look: k.t, fov: k.fov, roll: k.r, shift: [sx, sy] };
}

// ---------------------------------------------------------------- what the fight does to the world
const lightPhase = (f) => (f < 954 ? 'gold' : f < 1275 ? 'dusk' : 'night');
function worldState(f) {
  const since = (a) => (f < a ? 0 : (f - a) / FPS);
  return {
    crack: f < 553 ? 0 : clamp((f - 553) / 16),
    gateCut: f >= 968,
    gateT: since(968),
    limbT: since(396),
    crownT: since(780),
    strip: clamp((f >= 336 ? 0.14 : 0) + (f >= 553 ? 0.22 : 0) + (f >= 949 ? 0.2 : 0) + (f >= 1273 ? 0.2 : 0)),
    canyon: f < 560 ? 0 : f < 624 ? E.out2(clamp((f - 560) / 52)) : 1,
    canyonW: f >= 1272 ? 1.75 : f >= 948 ? 1.2 : 1,
    wave: f < 976 ? 0 : f < 1100 ? E.out2(clamp((f - 976) / 84)) : f < 1200 ? 1 : 0,
    moon: f < 954 ? 0 : f < 1275 ? 0.1 + 0.2 * sstep(954, 1200, f) : 0.34 + 0.5 * sstep(1290, 1439, f),
  };
}

// ---------------------------------------------------------------- the law of the styles
// Only a held clash or an opening eye can change how the world is drawn.
// kind 'cut': the frame is cut at 'split'; the next style is already on the far side; the old half
// falls away between 'open0' and 'open1'.   kind 'eye': the new style soaks out from an iris.
const SWITCHES = [
  { f: 46, kind: 'eye', from: 'ink', to: 'paint', end: 70, by: 'E1' },
  { f: 266, kind: 'cut', clash: 'C1', from: 'paint', to: 'saku', open0: 274, open1: 281 },
  { f: 338, kind: 'cut', clash: 'C2', from: 'saku', to: 'dead', open0: 346, open1: 352 },
  { f: 452, kind: 'eye', from: 'dead', to: 'grim', end: 470, by: 'E2' },
  { f: 556, kind: 'cut', clash: 'C3', from: 'grim', to: 'saku', open0: 566, open1: 573 },
  { f: 680, kind: 'eye', from: 'saku', to: 'ink', end: 704, by: 'E3' },
  { f: 770, kind: 'cut', clash: 'C4', from: 'ink', to: 'toon', open0: 778, open1: 785 },
  { f: 918, kind: 'eye', from: 'toon', to: 'saku', end: 934, by: 'E4' },
  { f: 954, kind: 'cut', clash: 'C5', from: 'saku', to: 'wood', open0: 966, open1: 975 },
  { f: 1105, kind: 'cut', clash: 'C6', from: 'wood', to: 'grim', open0: 1112, open1: 1119 },
  { f: 1129, kind: 'cut', clash: 'C7', from: 'grim', to: 'toon', open0: 1137, open1: 1143 },
  { f: 1147, kind: 'cut', clash: 'C8', from: 'toon', to: 'ink', open0: 1155, open1: 1159 },
  // the last three come too fast for the old drawing to leave: the cuts stack
  { f: 1161, kind: 'cut', clash: 'C9', from: 'ink', to: 'dead', open0: 1193, open1: 1200 },
  { f: 1173, kind: 'cut', clash: 'C10', from: 'dead', to: 'paint', open0: 1194, open1: 1200 },
  { f: 1185, kind: 'cut', clash: 'C11', from: 'paint', to: 'saku', open0: 1195, open1: 1200 },
];
// settled style at frame f, and the cuts or soakings that are live on it
function stylesAt(f) {
  let base = 'ink';
  const live = [];
  for (const s of SWITCHES) {
    if (f < s.f) break;
    const done = s.kind === 'eye' ? s.end : s.open1;
    if (f > done && !live.length) base = s.to;
    else live.push(s);
  }
  if (f >= 1200) { return { base: f >= 1325 ? 'paint' : 'saku', live: [] }; }
  return { base, live };
}
