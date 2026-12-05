// ───────────────────────────────────────────────────────────────────────────
// Where every sound is, and how loud each should be for a given camera. The
// same function drives the offline soundtrack (from the flight timeline) and
// the live page (from wherever the visitor is looking).
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { toWorld, toLocal, SLICES, R_SLICE } from '../config.js';
import { fallPath } from '../water.js';
import { warp } from '../flight.js';
import { clamp, smoothstep, DEG } from '../util.js';

export const BEDS = 11; // overview + ten ages
const BED_LEVEL = [1.0, 0.85, 0.9, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.9];

// for each source: loudness close to, how near that is (m) and how far it carries
const REACH = {
  fall: [0.9, 100, 1100],
  volcano: [1.35, 480, 2600], lava: [0.8, 110, 1400], carcass: [1.1, 30, 320], herd: [1.2, 120, 800],
  campFire: [1.2, 26, 280], butchFire: [0.9, 22, 260], mammoths: [1.0, 36, 480], mammothsFar: [0.8, 55, 560],
  market2500: [1.0, 42, 560], kilns: [0.9, 30, 320],
  arena: [0.85, 55, 720], forum: [0.75, 60, 620], fountain: [0.7, 14, 170],
  lists: [1.0, 22, 340], smithy: [1.0, 34, 360], market1350: [0.8, 60, 600], cathedral: [0.7, 160, 1200], windmill: [0.9, 60, 640], waterwheel: [0.9, 36, 360],
  train: [0.9, 40, 720], millsWest: [0.9, 80, 640], millsEast: [0.9, 80, 640], lampsHigh: [0.8, 14, 140], lampsEast: [0.8, 14, 140], lock: [0.8, 20, 220],
  avenue: [1.15, 40, 600], boulevard: [0.8, 34, 520], offices: [1.2, 36, 240], stadium: [1.0, 130, 1100], pitch: [0.8, 70, 560], helicopter: [0.7, 110, 800],
  assembly: [1.25, 80, 760], maglev: [1.1, 46, 520], cleaners: [0.6, 32, 320],
  arcology: [1.1, 300, 1900], silverPlain: [0.9, 66, 520], silverRibs: [0.9, 90, 700], tether: [0.8, 130, 1100],
  deerNear: [1.2, 24, 220], deerFar: [0.8, 24, 220], river: [0.9, 40, 400], rebuild: [1.15, 46, 480], spire: [1.15, 190, 2200],
};

// ── the sources you can see ───────────────────────────────────────────────
export function sourceTable(world) {
  const H = (i, x, z) => world.slices[i].ground?.height(x, z) ?? 4;
  const list = [];
  const add = (id, slice, loop, pos, extra = {}) => {
    const [level, ref, max] = REACH[id.startsWith('fall') ? 'fall' : id.startsWith('lava') ? 'lava' : id];
    list.push({ id, slice, loop, pos, level, ref, max, ...extra });
  };
  const spot = (i, x, z, up = 2) => {
    const v = toWorld(i, x, H(i, x, z) + up, z);
    return () => v;
  };
  const fixed = (i, x, y, z) => {
    const v = toWorld(i, x, y, z);
    return () => v;
  };
  // the nearest point of an upright thing to the camera's height
  const column = (i, x, z, y0, y1) => {
    const out = new THREE.Vector3(), l = new THREE.Vector3();
    return (t, cam) => toWorld(i, x, clamp(toLocal(i, cam, l).y, y0, y1), z, out);
  };
  // the nearest point along a line on the ground
  const along = (i, a, b, y) => {
    const out = new THREE.Vector3(), l = new THREE.Vector3();
    const dx = b[0] - a[0], dz = b[1] - a[1], d2 = dx * dx + dz * dz;
    return (t, cam) => {
      toLocal(i, cam, l);
      const u = clamp(((l.x - a[0]) * dx + (l.z - a[1]) * dz) / d2, 0, 1);
      return toWorld(i, a[0] + dx * u, y, a[1] + dz * u, out);
    };
  };

  // every slab spills into the next
  for (let i = 0; i < SLICES; i++) {
    const f = fallPath(i);
    const pts = Array.from({ length: 13 }, (_, k) => f.at(k / 12));
    add(`fall${i}`, i, 'fall', (t, cam) => pts.reduce((a, b) => (b.distanceToSquared(cam) < a.distanceToSquared(cam) ? b : a)), { offset: i * 0.83 });
  }

  // 66,000,000 BC
  add('volcano', 0, 'volcano', spot(0, 0, -420, 20));
  [[50, -292], [118, -112], [150, -8]].forEach(([x, z], k) => add(`lava${k}`, 0, 'lava', spot(0, x, z, 1), { offset: k * 2.1 }));
  add('carcass', 0, 'carcass', spot(0, -566, 156));
  add('herd', 0, 'herd', spot(0, -342, 96, 5));
  // 20,000 BC
  add('campFire', 1, 'fire', spot(1, -474, 292, 1));
  add('butchFire', 1, 'fire', spot(1, -497, 138, 1), { offset: 3.1 });
  add('mammoths', 1, 'mammoth', spot(1, -500, 288, 3));
  add('mammothsFar', 1, 'mammoth', spot(1, -60, 230, 3), { offset: 4.4 });
  // 2500 BC
  add('market2500', 2, 'market', spot(2, 66, 212));
  add('kilns', 2, 'fire', spot(2, -240, 58, 2), { offset: 1.7 });
  // AD 100
  add('arena', 3, 'arena', spot(3, -552, 446, 9));
  add('forum', 3, 'market', spot(3, 48, 140), { offset: 4.2, rate: 1.04 });
  add('fountain', 3, 'stream', spot(3, 52, 168));
  // 1350: the charge builds towards the clash at 41.4 s
  add('lists', 4, 'gallop', spot(4, -601, 83), { gate: (t) => 0.3 + 0.7 * smoothstep(38.2, 40.6, t) * (1 - smoothstep(41.6, 43.2, t)) });
  add('smithy', 4, 'smithy', spot(4, -100, 124));
  add('market1350', 4, 'market', spot(4, -40, 153), { offset: 6.3, rate: 0.96 });
  add('cathedral', 4, 'bell', spot(4, 102, 110, 40));
  add('windmill', 4, 'windmill', spot(4, 352, -58, 9));
  add('waterwheel', 4, 'waterwheel', spot(4, -476, 214, 3));
  // 1890: the locomotive runs its real course round the town
  {
    const rail = world.slices[5].trainPath;
    const p = new THREE.Vector3(), out = new THREE.Vector3();
    add('train', 5, 'train', rail
      ? (t) => {
        rail.at((((2469 + 9.5 * t) % rail.length) + rail.length) % rail.length, p);
        return toWorld(5, p.x, 11, p.z, out);
      }
      : spot(5, -400, 130, 9));
  }
  add('millsWest', 5, 'works', spot(5, -84, 36, 12));
  add('millsEast', 5, 'works', spot(5, 166, 36, 12), { offset: 2.6, rate: 1.07 });
  add('lampsHigh', 5, 'gaslight', spot(5, -140, 182, 4));
  add('lampsEast', 5, 'gaslight', spot(5, 20, 178, 4), { offset: 2.2 });
  add('lock', 5, 'stream', spot(5, 42, 104), { offset: 3.3 });
  // 2025
  const hp = world.slices[6].HP || 193;
  add('avenue', 6, 'traffic', along(6, [57, -130], [57, 320], 3));
  add('boulevard', 6, 'traffic', along(6, [-300, 120], [300, 120], 3), { offset: 5.1, rate: 0.93 });
  add('offices', 6, 'office', fixed(6, -86, hp + 101, -384));
  add('stadium', 6, 'stadium', spot(6, 562, 118, 12));
  add('pitch', 6, 'stadium', spot(6, -360, 28), { offset: 3.7, rate: 1.09 });
  add('helicopter', 6, 'heli', fixed(6, 210, hp + 70, -230));
  // 2200
  add('assembly', 7, 'swarm', column(7, -152, 56, 30, 220));
  {
    const pts = world.slices[7].maglevPts;
    const ws = pts ? pts.map((q) => toWorld(7, q[0], q[1], q[2])) : [toWorld(7, 0, 17, 60)];
    add('maglev', 7, 'maglev', (t, cam) => ws.reduce((a, b) => (b.distanceToSquared(cam) < a.distanceToSquared(cam) ? b : a)));
  }
  add('cleaners', 7, 'swarm', spot(7, 10, 20, 12), { offset: 3.9, rate: 1.31 });
  // 4000
  add('arcology', 8, 'arcology', fixed(8, 0, 130, -420));
  add('silverPlain', 8, 'silver', spot(8, -40, 110, 1));
  add('silverRibs', 8, 'silver', fixed(8, 0, 110, -150), { offset: 2.9, rate: 0.88 });
  add('tether', 8, 'tether', column(8, 0, -420, 260, 1500));
  // 10,000
  add('deerNear', 9, 'deer', spot(9, -348, 249, 1));
  add('deerFar', 9, 'deer', spot(9, -280, 187, 1), { offset: 3.4 });
  add('river', 9, 'stream', spot(9, -338, 266, 0.5), { offset: 1.2 });
  add('rebuild', 9, 'masonry', spot(9, -24, 295, 8));
  const base = world.slices[9].base || 193;
  add('spire', 9, 'spire', column(9, 0, -420, base + 10, base + 1380));
  return list;
}

// ── the year markers going by, and the moments that get a sound of their own ─
export const MARK_TIMES = [...[12.05, 20.05, 28.05, 36.25, 44.05, 52.05, 67.55, 76.95, 84.15].map((t) => warp(t) + 0.35), warp(90.7) + 0.25];
const MARK_ROOT = [38, 34, 43, 36, 41, 34, 45, 39, 41, 34];
export const SWELL_LEAD = 1.6;

// [time, shot, slice, local x, z, height above ground, gain]
const MOMENTS = [
  [6.1, 'screech', 0, -760, 380, 130, 0.5],
  [7.2, 'growl', 0, -566, 156, 3, 0.75],
  [8.5, 'growl', 0, -560, 152, 3, 0.55],
  [9.8, 'sauropod', 0, -342, 96, 9, 0.9],
  [16.2, 'trumpet', 1, -500, 288, 4, 0.7],
  [18.4, 'trumpet', 1, -488, 284, 4, 0.45],
  [25.2, 'bray', 2, 30, 200, 2, 0.55],
  [26.4, 'bleat', 2, 66, 212, 1, 0.6],
  [31.9, 'cornu', 3, -552, 446, 10, 0.7],
  [32.9, 'crowdRoar', 3, -552, 446, 8, 1.0],
  [34.1, 'crowdRoar', 3, -540, 452, 8, 0.6],
  [39.1, 'tollBell', 4, 102, 110, 40, 0.55],
  [39.6, 'cornu', 4, -601, 83, 3, 0.45],
  [41.4, 'clash', 4, -601, 83, 2, 1.0],
  [41.6, 'crowdRoar', 4, -598, 74, 3, 0.45],
  [48.5, 'whistle', 5, -400, 120, 12, 0.7],
  [50.9, 'hooter', 5, -224, 36, 40, 0.55],
  [56.5, 'matchWhistle', 6, -360, 28, 2, 0.4],
  [65.7, 'horn', 6, 57, 140, 2, 0.55],
  [66.5, 'passby', 6, 54, 175, 2, 0.7],
  [71.4, 'chime', 7, -152, 56, 120, 0.4],
  [73.5, 'chime', 7, -152, 56, 130, 0.55],
  [75.3, 'passby', 7, 56, 108, 8, 0.65],
  [81.0, 'gong', 8, 0, -420, 130, 0.65],
  [83.1, 'chime', 8, -30, -116, 96, 0.4],
  [89.2, 'deerCall', 9, -347, 249, 2, 0.75],
  [90.05, 'deerCall', 9, -330, 240, 2, 0.4],
  [93.0, 'birdBurst', 9, 60, 60, 40, 0.55],
  [94.3, 'chime', 9, 0, -420, 400, 0.35],
  [95.6, 'chime', 9, 0, -420, 700, 0.4],
  [96.5, 'gong', 9, 0, -420, 900, 0.6],
];

export function eventList(world) {
  const list = [{ t: 0.015, shot: 'hook', gain: 0.95, send: 0.3 }];
  MARK_TIMES.forEach((m, i) => list.push({ t: m - SWELL_LEAD, shot: 'swell', arg: MARK_ROOT[i], gain: 0.8, send: 0.22 }));
  for (const [t, shot, i, x, z, up, gain] of MOMENTS) {
    // heights over 50 m are given from the slab's datum, the rest above ground
    const y = (up > 50 ? 0 : world.slices[i].ground?.height(x, z) ?? 4) + up;
    list.push({ t, shot, gain, pos: toWorld(i, x, y, z), send: 0.3 });
  }
  return list.sort((a, b) => a.t - b.t);
}

// ── the camera ────────────────────────────────────────────────────────────
// position, view axes, horizontal half angle
export function poseOf(position, target, fov, aspect = 16 / 9, pose = {}) {
  pose.pos = (pose.pos || new THREE.Vector3()).copy(position);
  pose.fwd = (pose.fwd || new THREE.Vector3()).copy(target).sub(position).normalize();
  pose.right = (pose.right || new THREE.Vector3()).crossVectors(pose.fwd, THREE.Object3D.DEFAULT_UP).normalize();
  pose.half = Math.atan(Math.tan((fov * DEG) / 2) * aspect);
  return pose;
}

const local = new THREE.Vector3();
const dir = new THREE.Vector3();

// how much of each age is around the camera; index 0 is the open sky
export function bedWeights(pose, out = new Float32Array(BEDS)) {
  let sum = 0, most = 0;
  for (let i = 0; i < SLICES; i++) {
    toLocal(i, pose.pos, local);
    const radial = Math.max(0, Math.hypot(local.x, local.z) - (R_SLICE - 20));
    const above = Math.max(0, local.y - 330, -330 - local.y);
    const d = Math.hypot(radial, above * 1.5);
    const w = Math.exp(-((d / 210) ** 2));
    out[i + 1] = w * w;
    sum += w * w;
    most = Math.max(most, w);
  }
  const presence = smoothstep(0.03, 0.75, most);
  for (let i = 1; i < BEDS; i++) out[i] = sum > 1e-9 ? (out[i] / sum) * presence : 0;
  out[0] = 1 - presence;
  return out;
}

export function bedGains(weights, out = new Float32Array(BEDS)) {
  for (let k = 0; k < BEDS; k++) out[k] = Math.sqrt(weights[k]) * BED_LEVEL[k];
  return out;
}

// gain, pan and brightness of one source: louder as the camera nears, and
// placed to the side of the frame it is on
export function hear(pose, p, ref, max, out = {}) {
  dir.copy(p).sub(pose.pos);
  const d = dir.length();
  if (d >= max) {
    out.gain = 0;
    out.pan = 0;
    out.cut = 900;
    return out;
  }
  dir.divideScalar(Math.max(d, 1e-3));
  const near = Math.pow(ref / Math.max(ref, d), 0.95) * (1 - smoothstep(max * 0.55, max, d));
  const ahead = dir.dot(pose.fwd);
  const seen = smoothstep(Math.cos(Math.min(pose.half * 1.55, 2.6)), Math.cos(pose.half * 0.6), ahead);
  out.gain = near * (0.32 + 0.68 * seen);
  out.pan = clamp(dir.dot(pose.right) / Math.max(Math.sin(pose.half), 0.35), -1, 1) * 0.85 * smoothstep(3, 18, d);
  out.cut = clamp(650 + 17000 * Math.pow(70 / (70 + d), 1.3), 650, 17000);
  return out;
}

// wind past the lens on the fast legs
export function windFor(speed) {
  return { gain: Math.pow(smoothstep(28, 420, speed), 0.85), cut: clamp(260 + speed * 5.5, 260, 3600) };
}

// close beside a slab's cut face, below its surface: the weight of the ages
export function rumbleFor(pose) {
  let best = 0;
  for (let i = 0; i < SLICES; i++) {
    toLocal(i, pose.pos, local);
    const out = Math.hypot(local.x, local.z) - R_SLICE;
    if (out < -20 || out > 190 || local.y < -340 || local.y > 40) continue;
    const k = (1 - smoothstep(55, 175, out)) * smoothstep(-340, -230, local.y) * (1 - smoothstep(-14, 30, local.y));
    best = Math.max(best, k);
  }
  return best;
}
