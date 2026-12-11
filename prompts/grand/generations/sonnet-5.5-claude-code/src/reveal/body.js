// The child's head, torso and shoes as meshed distance fields, in their own rest spaces.
// Pure: returns plain arrays (positions, normals, colors, indices, plus gloss / thin masks).
import { field, mesh, roundCone, ellipsoid, sphere, capsule, custom } from './sdf.js';
import { SKIN } from './handmesh.js';

const lin = (c) => c.map((v) => Math.pow(v / 255, 2.2));
const mixc = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const bump = (d2, r) => Math.exp(-d2 / (r * r));
const dist2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

function finish(surf, paint) {
  const n = surf.positions.length / 3;
  const colors = new Float32Array(n * 3), gloss = new Float32Array(n), thin = new Float32Array(n);
  const p = [0, 0, 0], nor = [0, 0, 0];
  for (let v = 0; v < n; v++) {
    for (let a = 0; a < 3; a++) { p[a] = surf.positions[v * 3 + a]; nor[a] = surf.normals[v * 3 + a]; }
    const r = paint(p, nor);
    colors[v * 3] = r.color[0]; colors[v * 3 + 1] = r.color[1]; colors[v * 3 + 2] = r.color[2];
    gloss[v] = r.gloss ?? 0;
    thin[v] = r.thin ?? 0;
  }
  return { ...surf, colors, gloss, thin };
}

export const EYES = [[26.5, 61, -63.5], [-26.5, 61, -63.5]];
export const EYE_R = 12.4;

/** Head, face and ears: face toward -z, origin at the pivot on top of the neck. */
export function headShape() {
  const skull = [
    ellipsoid([0, 91, 9], [73, 81, 87]),
    ellipsoid([0, 47, -18], [60, 55, 60]),
  ];
  const jaw = [];
  for (const s of [1, -1]) {
    jaw.push(roundCone([s * 55, 40, 6], [s * 15, 4, -48], 15, 13));
    jaw.push(sphere([s * 32, 35, -50], 24.5));
    jaw.push(roundCone([s * 8, 80, -69], [s * 45, 77, -57], 9.5, 8.5));
  }
  jaw.push(ellipsoid([0, 3, -54], [23, 17, 20]));
  jaw.push(sphere([0, 22, -57], 20));
  const sockets = [];
  for (const [x, y] of EYES) sockets.push(ellipsoid([x * 1.03, y + 1, -85], [15.5, 11, 15]));
  const lids = [];
  for (const c of EYES) {
    const shell = (x, y, z) => {
      const r = Math.hypot(x - c[0], y - c[1], z - c[2]);
      return Math.max(r - EYE_R - 1.7, EYE_R - 0.4 - r);
    };
    const slant = Math.sign(c[0]);
    lids.push(custom(c, EYE_R + 3, (x, y, z) => Math.max(shell(x, y, z), c[1] + 1.4 + 0.05 * (x - c[0]) * slant - (y + 0.012 * (x - c[0]) ** 2), z - c[2] - 2)));
    lids.push(custom(c, EYE_R + 3, (x, y, z) => Math.max(shell(x, y, z), y - (c[1] - 5.6 + 0.022 * (x - c[0]) ** 2), z - c[2] - 2)));
  }
  const nose = [
    roundCone([0, 66, -75], [0, 45, -82], 5.2, 6.6),
    sphere([0, 40.5, -82.5], 8.4),
    sphere([7.8, 37.5, -76.5], 6.2),
    sphere([-7.8, 37.5, -76.5], 6.2),
  ];
  const lips = [
    roundCone([-13.5, 21, -70.5], [-2.5, 23, -78], 2.6, 4.1), roundCone([13.5, 21, -70.5], [2.5, 23, -78], 2.6, 4.1),
    capsule([-2.5, 22.4, -78.2], [2.5, 22.4, -78.2], 3.8),
    roundCone([-10, 15.5, -70], [0, 13.5, -75.5], 3.2, 5.0), roundCone([10, 15.5, -70], [0, 13.5, -75.5], 3.2, 5.0),
  ];
  const mouthCut = [capsule([-15, 20, -76.5], [0, 18.2, -82.5], 1.15), capsule([0, 18.2, -82.5], [15, 20, -76.5], 1.15)];
  const nostrils = [ellipsoid([4.8, 33, -81], [2.8, 2.4, 4]), ellipsoid([-4.8, 33, -81], [2.8, 2.4, 4])];
  const ears = [], concha = [];
  for (const s of [1, -1]) {
    ears.push(ellipsoid([s * 73.5, 52, 10], [7.5, 21, 14.5], 0, [0.1, s * 0.28, s * -0.08]));
    ears.push(sphere([s * 71.5, 34, 7], 6.5));
    concha.push(ellipsoid([s * 80.5, 50, 7], [5.5, 10.5, 7.5], 0, [0, s * 0.28, 0]));
    concha.push(capsule([s * 80, 66, 12], [s * 80, 55, 18], 2.6));
  }
  const neck = [roundCone([0, -70, 13], [0, 24, 8], 33, 36)];
  return [
    { prims: skull, k: 34 },
    { prims: jaw, k: 20, join: 16 },
    { prims: neck, k: 0, join: 11 },
    { prims: sockets, k: 0, op: 'cut', join: 9 },
    { prims: nose, k: 6, join: 5 },
    { prims: lips, k: 2.4, join: 3 },
    { prims: mouthCut, k: 0, op: 'cut', join: 1.3 },
    { prims: nostrils, k: 0, op: 'cut', join: 1.6 },
    { prims: lids, k: 1, join: 3.5 },
    { prims: ears, k: 5, join: 3 },
    { prims: concha, k: 1, op: 'cut', join: 2.2 },
  ];
}

const heads = new Map(); // shared by the child and the parent
export function buildHead({ voxel = 1.5 } = {}) {
  if (!heads.has(voxel)) heads.set(voxel, shapeHead(voxel));
  return heads.get(voxel);
}

function shapeHead(voxel) {
  const f = field(headShape());
  const surf = mesh(f, [-88, -112, -98], [88, 178, 102], voxel);
  const rose = lin([188, 96, 96]);
  const lip = lin([158, 72, 76]);
  const freckle = lin([150, 96, 70]);
  const shadow = lin([150, 112, 118]);
  return finish(surf, (p, n) => {
    let c = SKIN.slice();
    const ax = Math.abs(p[0]);
    // cheeks, nose tip and chin flush
    c = mixc(c, rose, 0.42 * bump(dist2([ax, p[1], p[2]], [38, 37, -68]), 15));
    c = mixc(c, rose, 0.22 * bump(dist2(p, [0, 39, -90]), 8));
    c = mixc(c, rose, 0.12 * bump(dist2(p, [0, 0, -72]), 12));
    // freckles over the nose and cheeks, a cool shade under the eyes, warmer forehead
    if (p[2] < -55 && p[1] > 26 && p[1] < 55 && ax < 48) {
      const h = Math.sin(Math.floor(p[0] / 1.9) * 127.1 + Math.floor(p[1] / 1.9) * 311.7) * 43758.5453;
      if (h - Math.floor(h) > 0.88) c = mixc(c, freckle, 0.4 * bump((p[1] - 42) ** 2 + (ax - 18) ** 2 * 0.3, 18));
    }
    c = mixc(c, shadow, 0.2 * bump(dist2([ax, p[1], p[2]], [27, 48, -74]), 7));
    c = mixc(c, rose, 0.08 * bump(dist2(p, [0, 110, -70]), 38));
    // contour: sockets, under the brow, nose, lip and chin, and round the edges of the face
    for (const e of EYES) c = mixc(c, shadow, 0.34 * bump((p[0] - e[0]) ** 2 * 0.55 + (p[1] - e[1] - 5) ** 2, 8) * (p[2] < -55 ? 1 : 0));
    if (p[2] < -50) {
      c = mixc(c, shadow, 0.3 * bump((ax - 7.5) ** 2 + (p[1] - 48) ** 2 * 0.08, 4.5));
      c = mixc(c, shadow, 0.28 * bump(p[0] ** 2 * 0.15 + (p[1] - 29) ** 2, 4));
      c = mixc(c, shadow, 0.3 * bump(p[0] ** 2 * 0.12 + (p[1] - 7.5) ** 2, 4));
    }
    c = mixc(c, shadow, 0.4 * Math.min(1, Math.max(0, (ax - 46) / 18)) * (p[2] < -20 ? 1 : 0));
    // ears are thinner and pinker
    const ear = Math.min(1, Math.max(0, (ax - 68) / 7)) * bump((p[1] - 50) ** 2 + (p[2] - 10) ** 2, 22);
    c = mixc(c, rose, 0.38 * ear);
    // lips
    const lipD = ((p[0] / 14.5) ** 2 + ((p[1] - 18.2) / 7.2) ** 2);
    const lipW = p[2] < -68 ? Math.min(1, Math.max(0, (1.15 - lipD) * 2.6)) : 0;
    c = mixc(c, lip, lipW * 0.85);
    if (lipW > 0.2 && Math.abs(p[1] - 18.4 - 0.008 * p[0] * p[0]) < 1.4) c = mixc(c, [0.09, 0.025, 0.022], 0.7);
    // eye rims, nostrils, brows and the shade of the eye sockets
    for (const e of EYES) {
      const d = Math.sqrt(dist2(p, e));
      if (d < EYE_R + 5) c = mixc(c, [0.2, 0.09, 0.07], 0.3 * Math.max(0, 1 - Math.abs(d - EYE_R - 1.5) / 2.5));
    }
    if (p[2] < -76 && p[1] < 36 && bump(dist2([ax, p[1], p[2]], [4.8, 32.5, -80]), 3) > 0.3) c = mixc(c, [0.08, 0.025, 0.018], 0.75);
    const browY = 78.5 - 0.006 * (ax - 24) ** 2;
    if (p[2] < -52 && ax > 9 && ax < 45) c = mixc(c, [0.09, 0.045, 0.028], 0.55 * Math.max(0, 1 - Math.abs(p[1] - browY) / 3.2));
    return { color: c, gloss: lipW * 0.55, thin: ear };
  });
}

/** Bodice, shoulders and hips: pelvis at the origin, upright, facing -z. */
export function torsoShape() {
  const body = [
    ellipsoid([0, 14, 8], [92, 62, 72]),
    ellipsoid([0, 96, 3], [73, 72, 54]),
    ellipsoid([0, 205, 5], [88, 105, 63]),
    ellipsoid([0, 278, 10], [98, 52, 56]),
    ellipsoid([0, 266, 22], [84, 70, 47]),
  ];
  for (const s of [1, -1]) {
    body.push(roundCone([s * 16, 322, 9], [s * 100, 304, 8], 37, 33));
    body.push(sphere([s * 108, 298, 8], 33));
  }
  return [
    { prims: body, k: 34 },
    { prims: [capsule([0, 342, -2], [0, 420, 2], 35)], k: 0, op: 'cut', join: 7 },
  ];
}

export function buildTorso({ voxel = 4 } = {}) {
  const f = field(torsoShape());
  const surf = mesh(f, [-150, -55, -75], [150, 368, 82], voxel);
  // soft creases where the velvet gathers into the waist
  for (let v = 0; v < surf.positions.length / 3; v++) {
    const x = surf.positions[v * 3], y = surf.positions[v * 3 + 1], z = surf.positions[v * 3 + 2];
    const a = Math.atan2(x, -z);
    const w = bump((y - 118) ** 2, 36);
    const fold = 1.7 * w * Math.sin(a * 17 + 2.2 * Math.sin(a * 5 + y * 0.03));
    for (let k = 0; k < 3; k++) surf.positions[v * 3 + k] += surf.normals[v * 3 + k] * fold;
    const g = 1.7 * w * 17 * Math.cos(a * 17 + 2.2 * Math.sin(a * 5 + y * 0.03)) / Math.max(40, Math.hypot(x, z));
    const tx = Math.cos(a), tz = Math.sin(a);
    surf.normals[v * 3] -= tx * g;
    surf.normals[v * 3 + 2] -= tz * g;
    const l = Math.hypot(surf.normals[v * 3], surf.normals[v * 3 + 1], surf.normals[v * 3 + 2]);
    for (let k = 0; k < 3; k++) surf.normals[v * 3 + k] /= l;
  }
  return surf;
}

/** One Mary Jane shoe with the foot in it: ankle at the origin, toe toward -z. */
export function buildShoe({ voxel = 2 } = {}) {
  const leather = [
    ellipsoid([0, -32, 15], [29, 27, 29]),
    roundCone([0, -36, 4], [0, -42, -62], 26, 22),
    ellipsoid([0, -41, -78], [31, 15.5, 36]),
    ellipsoid([0, -48, -40], [34, 9, 74]),
    ellipsoid([0, -48, 18], [27, 10, 26]),
  ];
  const strap = [];
  for (let i = 0; i < 8; i++) {
    const a = -1.25 + (i * 2.5) / 7, b = -1.25 + ((i + 1) * 2.5) / 7;
    strap.push(capsule([Math.sin(a) * 27, -37 + Math.cos(a) * 21, -26], [Math.sin(b) * 27, -37 + Math.cos(b) * 21, -26], 3.6, 1));
  }
  const foot = [roundCone([0, -4, 0], [0, -30, -8], 20, 22, 2), roundCone([0, -30, -4], [0, -38, -66], 21, 15, 2)];
  const groups = [
    { prims: leather, k: 14 },
    { prims: [custom([0, -80, -30], 130, (x, y) => -55 - y)], k: 0, op: 'cut', join: 3 },
    { prims: [ellipsoid([0, -8, -24], [21, 24, 40])], k: 0, op: 'cut', join: 3 },
    { prims: foot, k: 8, join: 0 },
    { prims: strap, k: 1, join: 0 },
  ];
  const f = field(groups);
  const surf = mesh(f, [-42, -62, -122], [42, 26, 50], voxel);
  const tights = lin([226, 214, 196]);
  const black = lin([16, 14, 18]);
  return finish(surf, (p) => {
    let dt = 1e9, dl = 1e9;
    for (const s of foot) dt = Math.min(dt, s.d(p[0], p[1], p[2]));
    for (const s of [...leather, ...strap]) dl = Math.min(dl, s.d(p[0], p[1], p[2]));
    const cloth = dt < 0.6 && dl > 1.2 && p[1] > -40;
    return { color: cloth ? tights : black, gloss: cloth ? 0 : 1 };
  });
}

export { lin };
