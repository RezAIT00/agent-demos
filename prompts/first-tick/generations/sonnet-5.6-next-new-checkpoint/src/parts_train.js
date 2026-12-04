// ---- parts_train.js : going train, train bridges, motion and setting wheels ----
import * as THREE from 'three';
import { PI, TAU2, DEG, polar } from './math.js';
import * as L from './layout.js';
import { circleLoop, contourSDF, sdCircle, sdCapsule, sdUnion, sdSmoothUnion, sdSub, sdInter, ccw } from './poly.js';
import { MeshBuilder, extrude, revolve, thread } from './geometry.js';
import { crossings } from './gears.js';
import { gearSet } from './gearset.js';
import { M, mesh, ann, prism, asm, addScrew, addJewelSetting, addPin, slab, arborGeometry, arborSolids, wheelRegion, SCREW } from './parts_common.js';
import { CB_FEET, CB_PINS, TB_FEET, TB_PINS, FW_POSTS, FW_ANGLES } from './parts_plate.js';

function addWheel(reg, id, name, outline, z, opt) {
  const holes = opt.holes || [];
  const region = wheelRegion(outline, holes, opt.bore || 0);
  const mb = new MeshBuilder();
  extrude([region], z[0], z[1], { ct: opt.c ?? 0.022, cb: opt.c ?? 0.022, mb });
  return reg.add({
    id, name, material: opt.material || 'gilt brass', finish: opt.finish || 'circular graining, polished anglage',
    group: opt.group, meshes: [mesh(mb.build(), opt.mat || 'gilt', opt.fin || 'circular')],
    solids: [prism(region, z[0], z[1])], asm: opt.asm, sound: opt.sound || 'wheel', size: opt.size || 4,
  });
}
function addArbor(reg, id, name, segs, opt) {
  const g = arborGeometry(segs);
  return reg.add({
    id, name, material: 'hardened steel', finish: 'burnished pivots, polished', group: opt.group,
    meshes: [mesh(g, 'steel', 'mirror')], solids: arborSolids(segs),
    pivots: opt.pivots || [], asm: opt.asm, sound: opt.sound || 'arbor', size: 0.6,
  });
}
// hub collet: a small riveting ring that seats a wheel on its arbor
function collar(r0, r1, z0, z1) {
  return revolve([[r0, z0, 0], [r1 - 0.04, z0, 0], [r1, z0 + 0.04, 1], [r1, z1 - 0.04, 5], [r1 - 0.04, z1, 1], [r0, z1, 0], [r0, z0, 2]], { sharp: 35 * DEG });
}

export function buildTrain(reg) {
  const G = gearSet();
  const Zc = L.Z.centreWheel, Zt = L.Z.thirdWheel, Zf = L.Z.fixedWheel, Zbt = L.Z.barrelTeeth;
  const H = L.THIRD, T = L.TOURB;

  // ---- centre wheel unit (descends as one riveted assembly) -------------------
  const cu = { from: [0, 0, 9] };
  const t1 = [18.15, 19.25];
  const ride = () => asm(t1[0], t1[1], cu.from, { riding: true });
  addArbor(reg, 'centre.arbor', 'Centre arbor', [[0.165, -2.78, -2.43], [0.40, -2.43, -2.35], [0.34, -2.35, -0.68], [0.52, -0.68, -0.40], [0.34, -0.40, 0.05], [0.24, 0.05, 0.97], [0.215, 0.97, 1.72]],
    { group: 'centre', asm: asm(t1[0], t1[1], cu.from), pivots: [{ x: 0, y: 0, z0: -2.78, z1: -2.62, r: 0.165 }, { x: 0, y: 0, z0: 0.62, z1: 0.86, r: 0.24 }] });
  addWheel(reg, 'centre.pinion', 'Centre pinion (12 leaves)', G.centrePinion, Zbt, { group: 'centre', bore: 0.34, material: 'hardened steel', mat: 'steel', fin: 'mirror', finish: 'polished leaves', asm: ride(), sound: 'none', size: 1 });
  addWheel(reg, 'centre.wheel', 'Centre wheel (80 teeth)', G.centreWheel, Zc, {
    group: 'centre', bore: 0.52, asm: ride(),
    holes: crossings({ n: 5, rIn: 1.20, rOut: 5.22, width: 0.62, widthOut: 0.44, fillet: 0.32, phase: 0.2 }),
  });
  reg.add({ id: 'centre.collet', name: 'Centre wheel rivet collet', material: 'gilt brass', finish: 'polished', group: 'centre', meshes: [mesh(collar(0.52, 0.80, Zc[1], Zc[1] + 0.07), 'gilt', 'mirror')], solids: [ann(0.80, Zc[1], Zc[1] + 0.07, 0.52)], asm: ride(), sound: 'none', size: 0.8 });

  // ---- third wheel unit ---------------------------------------------------------
  const t2 = [19.30, 20.25];
  const ride2 = () => asm(t2[0], t2[1], cu.from, { riding: true });
  addArbor(reg, 'third.arbor', 'Third wheel arbor', [[0.125, -1.0, -0.72], [0.30, -0.72, -0.68], [0.34, -0.68, -0.36], [0.30, -0.36, -0.14], [0.22, -0.14, 0.55], [0.12, 0.55, 0.86]],
    { group: 'third', asm: asm(t2[0], t2[1], cu.from), pivots: [{ x: H[0], y: H[1], z0: -1.0, z1: -0.80, r: 0.125 }, { x: H[0], y: H[1], z0: 0.62, z1: 0.86, r: 0.12 }] });
  addWheel(reg, 'third.pinion', 'Third pinion (10 leaves)', G.thirdPinion, Zc, { group: 'third', bore: 0.34, material: 'hardened steel', mat: 'steel', fin: 'mirror', finish: 'polished leaves', asm: ride2(), sound: 'none', size: 0.8 });
  addWheel(reg, 'third.wheel', 'Third wheel (75 teeth)', G.thirdWheel, Zt, {
    group: 'third', bore: 0.30, asm: ride2(),
    holes: crossings({ n: 5, rIn: 1.05, rOut: 5.30, width: 0.58, widthOut: 0.40, fillet: 0.28, curve: 0.0, phase: 0.55 }),
  });
  reg.add({ id: 'third.collet', name: 'Third wheel rivet collet', material: 'gilt brass', finish: 'polished', group: 'third', meshes: [mesh(collar(0.30, 0.60, Zt[1], Zt[1] + 0.07), 'gilt', 'mirror')], solids: [ann(0.60, Zt[1], Zt[1] + 0.07, 0.30)], asm: ride2(), sound: 'none', size: 0.7 });

  // ---- tourbillon drive pinion: lower cage arbor ------------------------------
  const t3 = [20.25, 20.85];
  const sq = 0.15;
  const sqL = [[-sq, -sq], [sq, -sq], [sq, sq], [-sq, sq]];
  {
    const segs = [[0.145, -1.0, -0.75], [0.30, -0.75, -0.36], [0.30, -0.14, 0.30], [0.215, 0.30, 0.92]];
    const mb = new MeshBuilder();
    mb.add(arborGeometry([[0.145, -1.0, -0.75], [0.30, -0.75, -0.36], [0.30, -0.36, 0.30], [0.215, 0.30, 0.92]]));
    extrude([[sqL]], 0.92, 1.19, { ct: 0.03, mb });
    reg.add({
      id: 'cage.arbor', name: 'Tourbillon lower arbor', material: 'hardened steel', finish: 'burnished pivot, square drive',
      group: 'cagepin', meshes: [mesh(mb.build(), 'steel', 'mirror')], solids: [...arborSolids(segs), prism([sqL], 0.92, 1.19)],
      pivots: [{ x: T[0], y: T[1], z0: -1.0, z1: -0.80, r: 0.145 }, { x: T[0], y: T[1], z0: 0.34, z1: 0.54, r: 0.215 }],
      asm: asm(t3[0], t3[1], [0, 0, 8]), sound: 'arbor', size: 0.7,
    });
    addWheel(reg, 'cage.pinion', 'Tourbillon drive pinion (10 leaves)', G.cagePinion, Zt, { group: 'cagepin', bore: 0.30, material: 'hardened steel', mat: 'steel', fin: 'mirror', finish: 'polished leaves', asm: asm(t3[0], t3[1], [0, 0, 8], { riding: true }), sound: 'none', size: 0.8 });
  }

  // ---- fixed fourth wheel -------------------------------------------------------
  const t4 = [20.95, 21.75];
  const fwScrews = FW_POSTS.map(([x, y]) => [x - T[0], y - T[1]]);
  const fwRec = [];
  const fwRegion = [ccw(G.fixedWheel),
    ...crossings({ n: 4, rIn: 0.92, rOut: 4.02, width: 0.92, widthOut: 0.46, fillet: 0.3, phase: FW_ANGLES[0] * DEG }),
    circleLoop(0, 0, 0.40, 56, true),
    ...fwScrews.map(([x, y]) => circleLoop(x, y, SCREW.mid.tr, 28, true))];
  reg.add({
    id: 'fixed.wheel', name: 'Fixed fourth wheel (72 teeth)', material: 'rhodium-plated German silver', finish: 'circular graining, polished anglage',
    place: M(T[0], T[1], 0), meshes: [mesh(extrude([fwRegion], Zf[0], Zf[1], { ct: 0.03, cb: 0.02 }), 'ger', 'circular')],
    solids: [prism(fwRegion, Zf[0], Zf[1])],
    holes: [...FW_POSTS.map(([x, y]) => ({ x, y, z0: Zf[0], z1: Zf[1], r: SCREW.mid.tr, kind: 'screw' })), { x: T[0], y: T[1], z0: Zf[0], z1: Zf[1], r: 0.40, kind: 'jewel' }],
    asm: asm(t4[0], t4[1], [0, 0, 7.5]), sound: 'smallBridge', size: 4,
  });
  {
    const g = revolve([[0.218, 0.0, 0], [0.37, 0, 0], [0.40, 0.03, 1], [0.40, 0.22, 2], [0.37, 0.25, 1], [0.31, 0.25, 0], [0.25, 0.17, 1], [0.218, 0.16, 1], [0.218, 0, 2]], { sharp: 40 * DEG, seg: 64 });
    reg.add({
      id: 'fixed.jewel', name: 'Tourbillon upper pivot jewel', material: 'synthetic ruby', finish: 'polished, oil sink',
      place: M(T[0], T[1], 0.31), meshes: [mesh(g, 'ruby', 'mirror')], solids: [ann(0.40, 0, 0.25, 0.218)],
      bores: [{ x: T[0], y: T[1], z0: 0.31, z1: 0.56, r: 0.218 }], asm: asm(t4[0], t4[1], [0, 0, 7.5], { riding: true }), sound: 'none', size: 0.4,
    });
    reg.extras.push({ kind: 'oil', id: 'fixed.oil', group: 'world', x: T[0], y: T[1], z: 0.49, r: 0.28, h: 0.11, geo: revolve([[0.28, 0, 0], [0.272, 0.05, 0], [0.245, 0.085, 0], [0.222, 0.09, 0]], { seg: 48, sharp: 70 * DEG }), t0: -1, ride: 'fixed.jewel' });
  }
  FW_POSTS.forEach(([x, y], i) => addScrew(reg, `fixed.screw${i + 1}`, `Fixed wheel screw ${i + 1}`, 'mid', x, y, Zf[1] - 0.0, { size: { hh: 0.2, len: 0.85 }, asm: asm(21.7 + i * 0.2, 22.45 + i * 0.2, [0, 0, 5]) }));

  // ---- centre bridge ------------------------------------------------------------
  const zb = L.Z.bridge;
  const clearT = sdCircle(T[0], T[1], 6.08);
  const cbSDF = sdSub(sdSmoothUnion(0.8,
    sdCircle(0, 0, 2.15),
    sdCapsule([0, 0], CB_FEET[0], 1.35, 1.05), sdCircle(CB_FEET[0][0], CB_FEET[0][1], 1.2),
    sdCapsule([0, 0], CB_FEET[1], 1.35, 1.0), sdCircle(CB_FEET[1][0], CB_FEET[1][1], 1.15),
    sdCircle(CB_PINS[0][0], CB_PINS[0][1], 0.62), sdCircle(CB_PINS[1][0], CB_PINS[1][1], 0.62),
    sdCapsule([0, 0], L.MINW, 1.2, 0.8), sdCapsule(L.MINW, L.SETW1, 0.8, 0.75),
  ), clearT);
  const cbRegions = contourSDF(cbSDF, [-10, -10, 10, 8], 0.03, 0.002);
  const cj = addJewelSetting(reg, 'cb.jewel', 'Centre wheel upper', 0, 0, zb[1], { rj: 0.56, Rc: 0.95, rb: 0.245, hc: 0.30, rot: 2.3, oilAt: 23.75 });
  const cbs = slab({
    regions: cbRegions, z0: zb[0], z1: zb[1], c: 0.16, cbDepth: 0.30,
    screws: CB_FEET.map(([x, y]) => ({ x, y, head: SCREW.bridge.hr, thread: SCREW.bridge.tr })), jewels: [cj],
    holes: [...CB_PINS.map(([x, y]) => ({ x, y, r: 0.24 })), { x: L.MINW[0], y: L.MINW[1], r: 0.22 }, { x: L.SETW1[0], y: L.SETW1[1], r: 0.22 }],
  });
  const t5 = [22.40, 23.55];
  const from5 = [0, 0, 9];
  reg.add({ id: 'bridge.centre', name: 'Centre wheel bridge', material: 'rhodium-plated German silver', finish: 'Cotes de Geneve, polished anglage', meshes: [mesh(cbs.geo, 'ger', 'cotes')], solids: cbs.solids, holes: cbs.holes, asm: asm(t5[0], t5[1], from5), sound: 'bridge', size: 6 });
  for (const id of ['cb.jewel.chaton', 'cb.jewel.jewel', 'cb.jewel.cscrew1', 'cb.jewel.cscrew2', 'cb.jewel.cscrew3']) reg.get(id).asm = { t0: t5[0], t1: t5[1], from: from5, riding: true };
  reg.extras.find((e) => e.id === 'cb.jewel.oil').ride = 'bridge.centre';
  CB_PINS.forEach(([x, y], i) => addPin(reg, `cb.pin${i + 1}`, `Centre bridge steady pin ${i + 1}`, x, y, -0.62, 0.72, 0.24, { asm: asm(21.95 + i * 0.12, 22.35 + i * 0.12, [0, 0, 4]) }));
  CB_FEET.forEach(([x, y], i) => addScrew(reg, `cb.screw${i + 1}`, `Centre bridge screw ${i + 1}`, 'bridge', x, y, zb[1] - 0.30, { asm: asm(23.50 + i * 0.22, 24.35 + i * 0.22, [0, 0, 6]) }));

  // ---- third wheel bridge -----------------------------------------------------
  const tbSDF = sdSub(sdSmoothUnion(0.8,
    sdCircle(H[0], H[1], 1.45),
    sdCapsule(TB_FEET[0], H, 1.15, 1.35), sdCircle(TB_FEET[0][0], TB_FEET[0][1], 1.15),
    sdCapsule(H, TB_FEET[1], 1.35, 1.1), sdCircle(TB_FEET[1][0], TB_FEET[1][1], 1.15),
    sdCircle(TB_PINS[0][0], TB_PINS[0][1], 0.62), sdCircle(TB_PINS[1][0], TB_PINS[1][1], 0.62),
  ), sdCircle(T[0], T[1], 5.88));   // clears the orbiting escape pinion
  const tbRegions = contourSDF(tbSDF, [-16, -9, -2, 5], 0.03, 0.002);
  const toT = Math.atan2(T[1] - H[1], T[0] - H[0]);
  const tj = addJewelSetting(reg, 'tb.jewel', 'Third wheel upper', H[0], H[1], zb[1], { rj: 0.34, Rc: 0.54, rb: 0.125, hc: 0.30, screws: 2, rot: toT + PI / 2, screwSize: { hr: 0.13 }, oilAt: 25.6 });
  const tbs = slab({
    regions: tbRegions, z0: zb[0], z1: zb[1], c: 0.16, cbDepth: 0.30,
    screws: TB_FEET.map(([x, y]) => ({ x, y, head: SCREW.bridge.hr, thread: SCREW.bridge.tr })), jewels: [tj],
    holes: TB_PINS.map(([x, y]) => ({ x, y, r: 0.24 })),
  });
  const t6 = [24.30, 25.35];
  reg.add({ id: 'bridge.third', name: 'Third wheel bridge', material: 'rhodium-plated German silver', finish: 'Cotes de Geneve, polished anglage', meshes: [mesh(tbs.geo, 'ger', 'cotes')], solids: tbs.solids, holes: tbs.holes, asm: asm(t6[0], t6[1], from5), sound: 'bridge', size: 5 });
  for (const id of ['tb.jewel.chaton', 'tb.jewel.jewel', 'tb.jewel.cscrew1', 'tb.jewel.cscrew2']) reg.get(id).asm = { t0: t6[0], t1: t6[1], from: from5, riding: true };
  reg.extras.find((e) => e.id === 'tb.jewel.oil').ride = 'bridge.third';
  TB_PINS.forEach(([x, y], i) => addPin(reg, `tb.pin${i + 1}`, `Third bridge steady pin ${i + 1}`, x, y, -0.62, 0.72, 0.24, { asm: asm(23.85 + i * 0.12, 24.25 + i * 0.12, [0, 0, 4]) }));
  TB_FEET.forEach(([x, y], i) => addScrew(reg, `tb.screw${i + 1}`, `Third bridge screw ${i + 1}`, 'bridge', x, y, zb[1] - 0.30, { asm: asm(25.30 + i * 0.22, 26.10 + i * 0.22, [0, 0, 6]) }));

  // ---- motion works ---------------------------------------------------------------
  const Zcn = L.Z.cannon, Zmw = L.Z.minuteWheel, Zmp = L.Z.minutePinion, Zhw = L.Z.hourWheel;
  {
    const mb = new MeshBuilder();
    extrude([wheelRegion(G.cannon, [], 0.217)], Zcn[0], Zcn[1], { ct: 0.025, cb: 0.025, mb });
    revolve([[0.33, Zcn[1], 2], [0.33, 1.9, 2], [0.30, 1.95, 1], [0.30, 5.55, 5], [0.25, 5.62, 1], [0.25, 5.98, 5], [0.22, 6.01, 1], [0.217, 6.01, 0], [0.217, Zcn[1], 2]], { mb, sharp: 35 * DEG, seg: 64 });
    reg.add({
      id: 'motion.cannon', name: 'Cannon pinion (12 leaves)', material: 'steel', finish: 'polished', group: 'cannon',
      meshes: [mesh(mb.build(), 'steel', 'mirror')], solids: [prism(wheelRegion(G.cannon, [], 0.217), Zcn[0], Zcn[1]), ann(0.33, Zcn[1], 1.9, 0.217), ann(0.30, 1.9, 5.58, 0.217), ann(0.25, 5.58, 6.01, 0.217)],
      asm: asm(25.95, 26.45, [0, 0, 7]), sound: 'small', size: 0.8,
    });
  }
  // studs for the loose wheels
  const stud = (id, name, x, y, z0, z1, r, t) => reg.add({
    id, name, material: 'steel', finish: 'polished', place: M(x, y, 0),
    meshes: [mesh(revolve([[0, z0, 0], [r - 0.04, z0, 0], [r, z0 + 0.04, 1], [r, z1 - 0.03, 5], [r - 0.03, z1, 1], [0.12, z1, 0], [0.105, z1 - 0.04, 1], [0.105, z1 - 0.35, 2], [0, z1 - 0.35, 3]], { seg: 40, sharp: 35 * DEG }), 'steel', 'mirror')],
    solids: [ann(r, z0, z1 - 0.35), ann(r, z1 - 0.35, z1, 0.105)], holes: [{ x, y, z0: z1 - 0.35, z1, r: 0.105, kind: 'screw' }],
    asm: t, sound: 'pin', size: r,
  });
  stud('motion.minstud', 'Minute wheel stud', L.MINW[0], L.MINW[1], 0.40, 1.76, 0.22, asm(25.70, 26.10, [0, 0, 5]));
  addWheel(reg, 'motion.minwheel', 'Minute wheel (36 teeth)', G.minuteWheel, Zmw, { group: 'minute', bore: 0.225, holes: crossings({ n: 4, rIn: 0.85, rOut: 1.85, width: 0.34, fillet: 0.16 }), asm: asm(26.20, 26.75, [0, 0, 6]), sound: 'small', size: 2 });
  addWheel(reg, 'motion.minpinion', 'Minute pinion (10 leaves)', G.minutePinion, Zmp, { group: 'minute', bore: 0.225, material: 'steel', mat: 'steel', fin: 'mirror', finish: 'polished leaves', asm: asm(26.20, 26.75, [0, 0, 6], { riding: true }), sound: 'none', size: 0.6 });
  addScrew(reg, 'motion.minscrew', 'Minute wheel stud screw', { hr: 0.34, hh: 0.14, tr: 0.105, len: 0.30, pitch: 0.1 }, L.MINW[0], L.MINW[1], 1.76, { asm: asm(26.7, 27.2, [0, 0, 4]) });
  {
    const hole = 0.335;
    const region = wheelRegion(G.hourWheel, crossings({ n: 4, rIn: 0.80, rOut: 1.95, width: 0.34, fillet: 0.16, phase: 0.7 }), hole);
    const mb = new MeshBuilder();
    extrude([region], Zhw[0], Zhw[1], { ct: 0.022, cb: 0.022, mb });
    revolve([[0.60, Zhw[1], 2], [0.55, Zhw[1] + 0.12, 1], [0.46, 2.2, 5], [0.46, 5.12, 5], [0.40, 5.20, 1], [0.40, 5.52, 5], [0.37, 5.55, 1], [hole, 5.55, 0], [hole, Zhw[1], 2]], { mb, sharp: 35 * DEG, seg: 72 });
    reg.add({
      id: 'motion.hourwheel', name: 'Hour wheel (40 teeth) with tube', material: 'gilt brass', finish: 'circular graining', group: 'hour',
      meshes: [mesh(mb.build(), 'gilt', 'circular')],
      solids: [prism(region, Zhw[0], Zhw[1]), ann(0.60, Zhw[1], 2.2, hole), ann(0.46, 2.2, 5.16, hole), ann(0.40, 5.16, 5.55, hole)],
      asm: asm(26.65, 27.30, [0, 0, 8]), sound: 'wheel', size: 2.4,
    });
    const w = [circleLoop(0, 0, 1.30, 96), circleLoop(0, 0, 0.66, 64, true)];
    const slits = [0, 1, 2].map((i) => {
      const a = i * TAU2 / 3 + 0.4;
      const pts = [];
      for (let k = 0; k <= 16; k++) pts.push(polar(1.12, a + k / 16 * 1.35));
      for (let k = 16; k >= 0; k--) pts.push(polar(0.92, a + k / 16 * 1.35));
      return pts.reverse();
    });
    reg.add({
      id: 'motion.washer', name: 'Hour wheel spring washer', material: 'phosphor bronze', finish: 'satin', group: 'hour',
      meshes: [mesh(extrude([[...w, ...slits]], Zhw[1] + 0.12, Zhw[1] + 0.17, { ct: 0.012 }), 'bronze', 'straight')],
      solids: [prism(w, Zhw[1] + 0.12, Zhw[1] + 0.17)], asm: asm(27.15, 27.55, [0, 0, 6]), sound: 'tick', size: 1.3,
    });
  }
  // setting wheels
  stud('motion.setstud1', 'Setting wheel stud', L.SETW1[0], L.SETW1[1], 0.42, 1.31, 0.22, asm(26.5, 26.9, [0, 0, 5]));
  stud('motion.setstud2', 'Intermediate setting wheel stud', L.SETW2[0], L.SETW2[1], -0.68, 1.31, 0.30, asm(26.7, 27.1, [0, 0, 5]));
  addWheel(reg, 'motion.setw1', 'Setting wheel (24 teeth)', G.setw1, Zmw, { group: 'setw1', bore: 0.225, material: 'steel', mat: 'steel', fin: 'sunray', finish: 'sunray brushing', holes: crossings({ n: 3, rIn: 0.6, rOut: 1.12, width: 0.28, fillet: 0.12 }), asm: asm(26.95, 27.45, [0, 0, 5]), sound: 'small', size: 1.5 });
  addWheel(reg, 'motion.setw2', 'Intermediate setting wheel (24 teeth)', G.setw2, Zmw, { group: 'setw2', bore: 0.305, material: 'steel', mat: 'steel', fin: 'sunray', finish: 'sunray brushing', holes: crossings({ n: 3, rIn: 0.62, rOut: 1.12, width: 0.28, fillet: 0.12, phase: 1 }), asm: asm(27.15, 27.65, [0, 0, 5]), sound: 'small', size: 1.5 });
  addScrew(reg, 'motion.setscrew1', 'Setting wheel screw', { hr: 0.36, hh: 0.14, tr: 0.105, len: 0.30, pitch: 0.1 }, L.SETW1[0], L.SETW1[1], 1.31, { asm: asm(27.4, 27.85, [0, 0, 4]) });
  addScrew(reg, 'motion.setscrew2', 'Intermediate wheel screw', { hr: 0.42, hh: 0.14, tr: 0.105, len: 0.30, pitch: 0.1 }, L.SETW2[0], L.SETW2[1], 1.31, { asm: asm(27.6, 28.05, [0, 0, 4]) });
}
