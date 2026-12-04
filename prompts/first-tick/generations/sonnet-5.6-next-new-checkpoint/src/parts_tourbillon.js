// ---- parts_tourbillon.js : the one-minute flying tourbillon and escapement ----
// All parts here are in cage coordinates (balance/cage axis at the origin).
import * as THREE from 'three';
import { PI, TAU2, DEG, polar, rot2 } from './math.js';
import * as L from './layout.js';
import { circleLoop, contourSDF, sdCircle, sdCapsule, sdUnion, sdSmoothUnion, sdSub, sdInter, ccw, cw, offsetLoop, dedupe } from './poly.js';
import { MeshBuilder, extrude, revolve, thread, ribbon, tube, chamfer, walls, cap } from './geometry.js';
import { crossings } from './gears.js';
import { gearSet } from './gearset.js';
import * as E from './escapement.js';
import { makeEngravingField, engravedFace } from './engrave.js';
import { M, mesh, ann, prism, asm, addScrew, screwGeometry, jewelGeometry, capJewelGeometry, dropletGeometry, arborGeometry, arborSolids, SCREW, FIN } from './parts_common.js';

export const PILLARS = L.PILLAR_ANG.map((a) => polar(L.PILLAR_R, a));
export const ESC_FEET = [[6.16, 1.82], [6.16, -1.82]];
export const PAL_FEET = [[2.42, 1.76], [2.42, -1.76]];
export const STUD_ANG = 205 * DEG;
export const STUD_R = 2.05;
export const HS = { r0: 0.62, r1: 3.02, turns: 13, z: L.Z.hairspring, t: 0.034, h: 0.15, riseZ: 0.30 };

// hairspring rest shape: flat Archimedean spiral then a raised overcoil to the
// stud.  Returns points [x,y,z,s] with s = 0 at the collet, 1 at the stud.
export function hairspringRest() {
  const pts = [];
  const flatTurns = HS.turns;
  const aEnd = STUD_ANG - 0.80 * TAU2;           // where the strip starts to rise
  const a0 = aEnd - flatTurns * TAU2;
  const n = Math.round(flatTurns * 220);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = a0 + flatTurns * TAU2 * u;
    const r = HS.r0 + (HS.r1 - HS.r0) * u;
    pts.push([r * Math.cos(a), r * Math.sin(a), HS.z]);
  }
  // overcoil: bend up, then sweep inwards above the outer coils to the stud
  const m = 200;
  for (let i = 1; i <= m; i++) {
    const u = i / m;
    const a = aEnd + 0.80 * TAU2 * u;
    const lift = Math.min(1, u / 0.20);
    const z = HS.z + HS.riseZ * lift * lift * (3 - 2 * lift);
    const k = Math.max(0, (u - 0.28) / 0.72);
    const r = HS.r1 + (HS.r1 - HS.r0) / flatTurns * u * 0.8 - (HS.r1 + 0.15 - STUD_R) * k * k * (3 - 2 * k);
    pts.push([r * Math.cos(a), r * Math.sin(a), z]);
  }
  // normalised arc length
  let s = 0; const len = [0];
  for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); len.push(s); }
  return pts.map((p, i) => [p[0], p[1], p[2], len[i] / s]);
}
// deformation applied for a balance angle theta (mirrors the vertex shader)
export function hairspringDeform(x, y, s, theta) {
  const free = Math.min(1, s / 0.88);                  // overcoil end stays put
  const rot = theta * Math.pow(1 - free, 1.0);         // inner end follows collet
  const r = Math.hypot(x, y);
  const breathe = Math.sin(PI * Math.min(1, s / 0.9));
  const k = 1 - (theta / (TAU2 * HS.turns)) * -1;      // winding changes radius
  const scale = 1 + (1 / (1 + theta / (TAU2 * HS.turns)) - 1) * breathe * breathe;
  const a = Math.atan2(y, x) + rot;
  return [r * scale * Math.cos(a), r * scale * Math.sin(a)];
}
function hairspringGeometry() {
  const pts = hairspringRest();
  const mb = new MeshBuilder();
  ribbon(pts.map((p) => [p[0], p[1], p[2]]), HS.t, HS.h, 0, mb);
  const g = mb.build();
  // arc parameter per vertex (nearest sample along the sweep order)
  const sAttr = new Float32Array(g.attributes.position.count);
  const n = pts.length;
  // ribbon() emits 4 side strips of 2n vertices followed by two end caps
  let v = 0;
  for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) { sAttr[v++] = pts[i][3]; sAttr[v++] = pts[i][3]; }
  for (let k = 0; k < 4; k++) sAttr[v++] = 0;
  for (let k = 0; k < 4; k++) sAttr[v++] = 1;
  g.setAttribute('sparam', new THREE.Float32BufferAttribute(sAttr, 1));
  return g;
}

export function buildTourbillon(reg) {
  const G = gearSet();
  const O = [0, 0], P = L.PAL_AX, EA = L.ESC_AX;
  const Zc = L.Z.carriage, Ze = L.Z.escLevel, Zk = L.Z.cocks;
  const T = L.TOURB;
  const carry = [0, 0, 8.5];
  const tc = [28.15, 29.65];
  const rideC = () => ({ t0: tc[0], t1: tc[1], from: carry, riding: true });

  // ---- carriage (skeletal lower plate) --------------------------------------
  const ring = sdSub(sdCircle(0, 0, L.CAGE_R), sdCircle(0, 0, 6.30));
  const carrSDF = sdSub(sdSmoothUnion(0.35,
    ring,
    sdCircle(0, 0, 1.15),
    sdCapsule(O, PILLARS[0], 0.52, 0.36), sdCapsule(O, PILLARS[1], 0.52, 0.36),
    sdCapsule(O, P, 0.62, 0.55), sdCircle(P[0], P[1], 0.66),
    sdCapsule(P, PAL_FEET[0], 0.44, 0.34), sdCapsule(P, PAL_FEET[1], 0.44, 0.34),
    sdCapsule(PAL_FEET[0], polar(6.5, 55 * DEG), 0.24, 0.3), sdCapsule(PAL_FEET[1], polar(6.5, -34 * DEG), 0.0, 0.0),
    sdCircle(ESC_FEET[0][0], ESC_FEET[0][1], 0.50), sdCircle(ESC_FEET[1][0], ESC_FEET[1][1], 0.50),
    sdCapsule(polar(6.5, 180 * DEG), polar(1.0, 180 * DEG), 0.30, 0.42),
    sdCapsule(P, EA, 0.34, 0.34), sdCircle(EA[0], EA[1], 0.46), sdCapsule(EA, [6.55, 0], 0.30, 0.26),
    ...E.bankingPins().map(([x, y]) => sdCircle(x, y, 0.30)),
  ), sdCircle(100, 100, 0.1));
  const cReg = contourSDF(carrSDF, [-7.2, -7.2, 7.2, 7.2], 0.025, 0.0018);
  const holeC = (x, y, r) => circleLoop(x, y, r, 32, true);
  const carrHoles = [
    [0, 0, 0.345], [P[0], P[1], 0.285],
    ...PILLARS.map(([x, y]) => [x, y, 0.17]),
    ...ESC_FEET.map(([x, y]) => [x, y, 0.15]),
    ...PAL_FEET.map(([x, y]) => [x, y, 0.15]),
    [EA[0], EA[1], 0.215],
    ...E.bankingPins().map(([x, y]) => [x, y, E.BANK_PIN_R * 0.8]),
  ];
  const regions = cReg.map((r) => {
    const out = [...r];
    for (const [x, y, rad] of carrHoles) if (inside([x, y], r[0])) out.push(holeC(x, y, rad));
    return out;
  });
  {
    const mb = new MeshBuilder();
    extrude(regions, Zc[0], Zc[1], { ct: 0.085, cb: 0.05, mb });
    // hub that grips the square of the lower arbor
    const sq = 0.156;
    const sqHole = [[-sq, -sq], [-sq, sq], [sq, sq], [sq, -sq]];
    const hub = [circleLoop(0, 0, 0.62, 64), sqHole];
    extrude([hub], 0.92, Zc[0], { cb: 0.07, top: false, mb });
    cap(mb, [circleLoop(0, 0, 0.345, 40), circleLoop(0, 0, 0.17, 28, true)], Zc[0], true, 3);
    reg.add({
      id: 'cage.carriage', name: 'Tourbillon carriage (lower)', material: 'rhodium-plated steel', finish: 'straight grain, wide polished anglage',
      group: 'cage', meshes: [mesh(mb.build(), 'steel', 'straight', { dir: 0 })],
      solids: [...regions.map((r) => prism(r, Zc[0], Zc[1])), prism(hub, 0.92, Zc[0])],
      holes: carrHoles.map(([x, y, r]) => ({ x, y, z0: Zc[0], z1: Zc[1], r, kind: 'bore', cage: true })),
      asm: { t0: tc[0], t1: tc[1], from: carry }, sound: 'carriage', size: 7,
    });
  }
  // balance lower end stone and hole jewel; pallet lower jewel
  const jewelPart = (id, name, x, y, z0, h, rj, rb, a, group = 'cage', oil = false, extra = {}) => {
    reg.add({
      id, name, material: 'synthetic ruby', finish: 'polished, oil sink', group, place: M(x, y, z0),
      meshes: [mesh(jewelGeometry(rj, h, rb), 'ruby', 'mirror')], solids: [ann(rj, 0, h, rb)],
      bores: [{ x, y, z0, z1: z0 + h, r: rb, cage: true }], asm: a, sound: 'jewelTiny', size: rj, ...extra,
    });
    if (oil) reg.extras.push({ kind: 'oil', id: id + '.oil', group, x, y, z: z0 + h * 0.52, r: rj * 0.55, h: h * 0.28, geo: dropletGeometry(rj * 0.55, rj * 0.24), t0: -1, ride: id });
  };
  reg.add({
    id: 'balance.lower.endstone', name: 'Balance lower end stone', material: 'synthetic ruby', finish: 'polished', group: 'cage',
    place: M(0, 0, 1.205), meshes: [mesh(capJewelGeometry(0.34, 0.075), 'ruby', 'mirror')], solids: [ann(0.34, 0, 0.078)], asm: rideC(), sound: 'none', size: 0.3,
  });
  jewelPart('balance.lower.jewel', 'Balance lower hole jewel', 0, 0, 1.295, 0.17, 0.34, 0.064, rideC());
  jewelPart('pallet.lower.jewel', 'Pallet arbor lower jewel', P[0], P[1], 1.24, 0.21, 0.28, 0.074, rideC(), 'cage', false);

  jewelPart('escape.lower.jewel', 'Escape arbor lower jewel', EA[0], EA[1], 1.23, 0.22, 0.21, 0.09, rideC());
  // banking pins
  E.bankingPins().forEach(([x, y], i) => {
    reg.add({
      id: `cage.bankpin${i + 1}`, name: `Banking pin ${i + 1}`, material: 'steel', finish: 'polished', group: 'cage',
      place: M(x, y, 0), meshes: [mesh(revolve([[0, 1.36, 0], [0.068, 1.36, 0], [0.068, 1.45, 2], [E.BANK_PIN_R, 1.47, 1], [E.BANK_PIN_R, 1.86, 5], [E.BANK_PIN_R - 0.03, 1.90, 1], [0, 1.905, 0]], { seg: 32, sharp: 30 * DEG }), 'steel', 'mirror')],
      solids: [ann(0.068, 1.36, 1.45), ann(E.BANK_PIN_R, 1.45, 1.905)], asm: rideC(), sound: 'none', size: 0.1,
    });
  });
  // cage pillars with their screws from beneath
  PILLARS.forEach(([x, y], i) => {
    const prof = [[0, 1.215, 0], [0.165, 1.215, 0], [0.165, 1.45, 2], [0.44, 1.45, 0], [0.47, 1.48, 1], [0.47, 1.60, 5], [0.40, 1.68, 1], [0.27, 1.80, 5], [0.25, 2.55, 5], [0.34, 2.70, 5], [0.34, 2.82, 1], [0.25, 2.94, 5], [0.27, 3.62, 5], [0.40, 3.74, 5], [0.47, 3.80, 1], [0.47, 3.92, 5], [0.44, 3.95, 1], [0.121, 3.95, 0], [0.121, 3.60, 2], [0, 3.60, 3]];
    reg.add({
      id: `cage.pillar${i + 1}`, name: `Cage pillar ${i + 1}`, material: 'steel', finish: 'mirror polished, turned collars', group: 'cage',
      place: M(x, y, 0), meshes: [mesh(revolve(prof, { seg: 56, sharp: 35 * DEG }), 'steel', 'mirror')],
      solids: [ann(0.165, 1.215, 1.45), ann(0.47, 1.45, 3.45), ann(0.47, 3.45, 3.60), ann(0.47, 3.60, 3.95, 0.121)],
      holes: [{ x, y, z0: 3.60, z1: 3.95, r: 0.12, kind: 'screw', cage: true }], asm: rideC(), sound: 'none', size: 0.5,
    });
  });
  // short legs for the upper cocks
  const leg = (id, name, x, y) => {
    const prof = [[0, 1.32, 0], [0.145, 1.32, 0], [0.145, 1.45, 2], [0.26, 1.45, 0], [0.28, 1.47, 1], [0.28, 1.56, 5], [0.20, 1.64, 1], [0.20, 1.96, 5], [0.28, 2.03, 1], [0.28, 2.10, 5], [0.26, 2.12, 1], [0.10, 2.12, 0], [0.10, 1.80, 2], [0, 1.80, 3]];
    reg.add({
      id, name, material: 'steel', finish: 'polished', group: 'cage', place: M(x, y, 0),
      meshes: [mesh(revolve(prof, { seg: 40, sharp: 35 * DEG }), 'steel', 'mirror')],
      solids: [ann(0.145, 1.32, 1.45), ann(0.28, 1.45, 1.80), ann(0.28, 1.80, 2.12, 0.10)],
      holes: [{ x, y, z0: 1.80, z1: 2.12, r: 0.10, kind: 'screw', cage: true }], asm: rideC(), sound: 'none', size: 0.3,
    });
  };
  ESC_FEET.forEach(([x, y], i) => leg(`cage.escleg${i + 1}`, `Escape cock pillar ${i + 1}`, x, y));
  PAL_FEET.forEach(([x, y], i) => leg(`cage.palleg${i + 1}`, `Pallet cock pillar ${i + 1}`, x, y));
  PILLARS.forEach(([x, y], i) => {
    const sc = { hr: 0.34, hh: 0.16, tr: 0.12, len: 0.30, pitch: 0.12 };
    // fixes the pillar spigot from beneath the carriage
    const g = screwGeometry({ ...sc, hand: 1 });
    const place = new THREE.Matrix4().makeRotationX(PI);
    place.setPosition(x, y, 1.20);
    reg.add({
      id: `cage.pillarfix${i + 1}`, name: `Pillar fixing screw ${i + 1}`, material: 'heat-blued steel', finish: 'blued, slotted', group: 'cage',
      place, meshes: [mesh(g, 'blued', 'mirror')], solids: [ann(0.34, 0, 0.16)], asm: rideC(), sound: 'none', size: 0.34,
    });
  });

  // ---- escape wheel, arbor, pinion --------------------------------------------
  const te = [29.85, 31.05];
  const fromE = [0, 0, 7.5];
  const rideE = () => ({ t0: te[0], t1: te[1], from: fromE, riding: true });
  {
    // overhung pinion: lower pivot in the carriage, upper pivot in the escape cock
    const segs = [[0.120, 0.31, 0.57], [0.11, 0.57, 1.20], [0.088, 1.20, 1.46], [0.11, 1.46, 1.66], [0.20, 1.66, 1.74], [0.132, 1.74, 1.92], [0.08, 1.92, 2.28]];
    reg.add({
      id: 'escape.arbor', name: 'Escape arbor', material: 'hardened steel', finish: 'burnished pivots', group: 'escape',
      meshes: [mesh(arborGeometry(segs, { cham: 0.018 }), 'steel', 'mirror')], solids: arborSolids(segs),
      pivots: [{ x: EA[0], y: EA[1], z0: 1.23, z1: 1.45, r: 0.088, cage: true }, { x: EA[0], y: EA[1], z0: 2.14, z1: 2.28, r: 0.08, cage: true }],
      asm: rideC(), sound: 'none', size: 0.3,
    });
    const pin = [ccw(G.escapePinion), circleLoop(0, 0, 0.120, 40, true)];
    const z = L.Z.fixedWheel;
    reg.add({
      id: 'escape.pinion', name: 'Escape pinion (6 leaves)', material: 'hardened steel', finish: 'polished leaves', group: 'escape',
      meshes: [mesh(extrude([pin], z[0], z[1], { ct: 0.008, cb: 0.008 }), 'steel', 'mirror')], solids: [prism(pin, z[0], z[1])],
      asm: rideC(), sound: 'none', size: 0.4,
    });
    const outline = E.escapeWheelOutline();
    const region = [ccw(outline), ...crossings({ n: 4, rIn: 0.36, rOut: 0.90, width: 0.21, widthOut: 0.14, curve: 0.30, fillet: 0.06 }), circleLoop(0, 0, 0.132, 40, true)];
    reg.add({
      id: 'escape.wheel', name: 'Club-tooth escape wheel (15 teeth)', material: 'gold-plated hardened steel', finish: 'circular graining, polished teeth and anglage', group: 'escape',
      meshes: [mesh(extrude([region], Ze[0], Ze[1] - 0.02, { ct: 0.022, cb: 0.015 }), 'escgold', 'circular')], solids: [prism(region, Ze[0], Ze[1])],
      asm: { t0: te[0], t1: te[1], from: fromE }, sound: 'arbor', size: 1.6,
    });
    reg.add({
      id: 'escape.collet', name: 'Escape wheel collet', material: 'steel', finish: 'mirror polished', group: 'escape',
      meshes: [mesh(revolve([[0.132, 1.86, 0], [0.27, 1.86, 0], [0.29, 1.88, 1], [0.23, 1.95, 5], [0.16, 1.95, 1], [0.132, 1.93, 1], [0.132, 1.86, 2]], { seg: 48, sharp: 40 * DEG }), 'steel', 'mirror')],
      solids: [ann(0.29, 1.88, 1.95, 0.132)], asm: rideE(), sound: 'none', size: 0.3,
    });
  }

  // ---- pallet fork -------------------------------------------------------------
  const tf = [31.10, 32.10];
  const rideF = () => ({ t0: tf[0], t1: tf[1], from: fromE, riding: true });
  {
    const regs = E.forkRegions().map((r) => r.map((l) => l.map(([x, y]) => [x - P[0], y - P[1]])));
    reg.add({
      id: 'pallet.fork', name: 'Pallet fork with horns', material: 'hardened steel', finish: 'black (mirror) polish, polished anglage', group: 'fork',
      meshes: [mesh(extrude(regs, Ze[0], Ze[1] - 0.02, { ct: 0.012, cb: 0.008 }), 'steel', 'mirror')], solids: regs.map((r) => prism(r, Ze[0], Ze[1] - 0.02)),
      asm: { t0: tf[0], t1: tf[1], from: fromE }, sound: 'fork', size: 2,
    });
    for (const [which, label] of [['entry', 'Entry'], ['exit', 'Exit']]) {
      const loop = E.STONES[which].loop.map(([x, y]) => [x - P[0], y - P[1]]);
      reg.add({
        id: `pallet.stone.${which}`, name: `${label} pallet stone`, material: 'synthetic ruby', finish: 'mirror-polished faces', group: 'fork',
        meshes: [mesh(extrude([[loop]], Ze[0] - 0.012, Ze[1] + 0.012, { ct: 0.018, cb: 0.018 }), 'ruby', 'mirror')], solids: [prism([loop], Ze[0] - 0.012, Ze[1] + 0.012)],
        asm: rideF(), sound: 'none', size: 0.2,
      });
    }
    const segs = [[0.07, 1.30, 1.48], [0.115, 1.48, 1.66], [0.067, 1.66, 1.93], [0.115, 1.93, 2.06], [0.068, 2.06, 2.30]];
    reg.add({
      id: 'pallet.arbor', name: 'Pallet arbor', material: 'hardened steel', finish: 'burnished pivots', group: 'fork',
      meshes: [mesh(arborGeometry(segs, { cham: 0.014 }), 'steel', 'mirror')], solids: arborSolids(segs),
      pivots: [{ x: P[0], y: P[1], z0: 1.30, z1: 1.45, r: 0.07, cage: true }, { x: P[0], y: P[1], z0: 2.14, z1: 2.30, r: 0.068, cage: true }],
      asm: rideF(), sound: 'none', size: 0.2,
    });
    const gp = E.guardPinLoop().map(([x, y]) => [x - P[0], y - P[1]]);
    const mb = new MeshBuilder();
    extrude([[gp]], 1.545, 1.615, { ct: 0.012, cb: 0.012, mb });
    const px = -(L.FORK_L - 0.30);
    revolve([[0, 1.545, 0], [0.04, 1.545, 0], [0.045, 1.56, 1], [0.045, 1.75, 2], [0, 1.75, 0]], { cx: px, cy: 0, mb, seg: 20 });
    reg.add({
      id: 'pallet.guardpin', name: 'Guard pin (dart)', material: 'brass', finish: 'polished', group: 'fork',
      meshes: [mesh(mb.build(), 'gold', 'mirror')], solids: [prism([gp], 1.545, 1.615), ann(0.045, 1.545, 1.74, 0, px, 0)],
      asm: rideF(), sound: 'none', size: 0.1,
    });
  }
  // ---- upper cocks ---------------------------------------------------------------
  const cock = (id, name, centre, feet, jewelBore, t, soundKind, knees = null) => {
    const arm = knees
      ? [sdCapsule(feet[0], knees[0], 0.27, 0.20), sdCapsule(knees[0], centre, 0.20, 0.24), sdCapsule(centre, knees[1], 0.24, 0.20), sdCapsule(knees[1], feet[1], 0.20, 0.27)]
      : [sdCapsule(feet[0], centre, 0.34, 0.27), sdCapsule(centre, feet[1], 0.27, 0.34)];
    const sdf = sdSub(sdSmoothUnion(knees ? 0.22 : 0.3,
      sdCircle(centre[0], centre[1], knees ? 0.45 : 0.48),
      ...arm,
      sdCircle(feet[0][0], feet[0][1], 0.40), sdCircle(feet[1][0], feet[1][1], 0.40)),
      sdCircle(centre[0], centre[1], 0.27), sdCircle(feet[0][0], feet[0][1], 0.10), sdCircle(feet[1][0], feet[1][1], 0.10));
    const regs = contourSDF(sdf, [centre[0] - 3, -3, centre[0] + 3, 3], 0.016, 0.0012);
    const from = [0, 0, 6.5];
    reg.add({
      id, name, material: 'hardened steel', finish: 'black (mirror) polish, polished anglage', group: 'cage',
      meshes: [mesh(extrude(regs, Zk[0], Zk[1], { ct: 0.075, cb: 0.02 }), 'steel', 'mirror')], solids: regs.map((r) => prism(r, Zk[0], Zk[1])),
      holes: [{ x: centre[0], y: centre[1], z0: Zk[0], z1: Zk[1], r: 0.27, kind: 'jewel', cage: true }, ...feet.map(([x, y]) => ({ x, y, z0: Zk[0], z1: Zk[1], r: 0.10, kind: 'screw', cage: true }))],
      asm: asm(t[0], t[1], from), sound: soundKind, size: 1.8,
    });
    jewelPart(id + '.jewel', name + ' jewel', centre[0], centre[1], Zk[0] + 0.01, 0.20, 0.27, jewelBore, { t0: t[0], t1: t[1], from, riding: true }, 'cage', true);
    feet.forEach(([x, y], i) => addScrew(reg, `${id}.screw${i + 1}`, `${name} screw ${i + 1}`, { hr: 0.25, hh: 0.17, tr: 0.10, len: 0.50, pitch: 0.1 }, x, y, Zk[1], { group: 'cage', asm: asm(t[1] - 0.1 + i * 0.18, t[1] + 0.45 + i * 0.18, [0, 0, 4.5]), sound: 'screwTiny' }));
  };
  cock('cage.esccock', 'Escape cock', EA, ESC_FEET, 0.082, [32.10, 32.80], 'smallBridge');
  cock('cage.palcock', 'Pallet cock', P, PAL_FEET, 0.070, [32.85, 33.50], 'smallBridge', [[2.84, 0.86], [2.84, -0.86]]);

  // ---- balance staff with rollers --------------------------------------------
  const ts = [33.85, 34.65];
  const fromS = [0, 0, 7];
  const rideS = () => ({ t0: ts[0], t1: ts[1], from: fromS, riding: true });
  {
    const segs = [[0.06, 1.30, 1.47], [0.14, 1.47, 1.50], [0.17, 1.50, 1.64], [0.13, 1.64, 1.97], [0.20, 1.97, 2.09], [0.16, 2.09, 2.78], [0.30, 2.78, 2.80], [0.27, 2.80, 3.14], [0.20, 3.14, 3.62], [0.12, 3.62, 4.02], [0.06, 4.02, 4.19]];
    reg.add({
      id: 'balance.staff', name: 'Balance staff', material: 'hardened steel', finish: 'burnished conical pivots', group: 'balance',
      meshes: [mesh(arborGeometry(segs, { cham: 0.012 }), 'steel', 'mirror')], solids: arborSolids(segs),
      pivots: [{ x: 0, y: 0, z0: 1.30, z1: 1.46, r: 0.06, cage: true }, { x: 0, y: 0, z0: 4.06, z1: 4.19, r: 0.06, cage: true }],
      asm: { t0: ts[0], t1: ts[1], from: fromS }, sound: 'arbor', size: 0.3,
    });
    const saf = [ccw(E.safetyRollerLoop()), circleLoop(0, 0, 0.17, 40, true)];
    reg.add({
      id: 'balance.safetyroller', name: 'Safety roller with passing hollow', material: 'steel', finish: 'mirror polished', group: 'balance',
      meshes: [mesh(extrude([saf], L.Z.safety[0], L.Z.safety[1], { ct: 0.012, cb: 0.012 }), 'steel', 'mirror')], solids: [prism(saf, L.Z.safety[0], L.Z.safety[1])], asm: rideS(), sound: 'none', size: 0.5,
    });
    const pinL = E.pinLoop(0);
    const rt = [circleLoop(0, 0, 0.75, 120), circleLoop(0, 0, 0.20, 40, true), cw(pinL.map((p) => [L.R_PIN + (p[0] - L.R_PIN) * 1.01, p[1] * 1.01]))];
    reg.add({
      id: 'balance.roller', name: 'Impulse roller table', material: 'steel', finish: 'mirror polished', group: 'balance',
      meshes: [mesh(extrude([rt], L.Z.roller[0], L.Z.roller[1], { ct: 0.022, cb: 0.022 }), 'steel', 'mirror')], solids: [prism(rt, L.Z.roller[0], L.Z.roller[1])], asm: rideS(), sound: 'none', size: 0.7,
    });
    reg.add({
      id: 'balance.impulsepin', name: 'Impulse pin (D-section ruby)', material: 'synthetic ruby', finish: 'polished', group: 'balance',
      meshes: [mesh(extrude([[ccw(pinL)]], 1.72, 2.12, { ct: 0.014, cb: 0.022 }), 'ruby', 'mirror')], solids: [prism([ccw(pinL)], 1.72, 2.12)], asm: rideS(), sound: 'none', size: 0.1,
    });
  }
  // ---- balance wheel: arrives hovering, is trimmed with screws, then seats ---
  const Zb = L.Z.balance;
  const hover = 4.2;
  const balKeys = [[34.55, [0, 0, 8.5]], [34.95, [0, 0, hover]], [35.55, [0, 0, hover]], [36.05, [0, 0, 0]]];
  {
    const mb = new MeshBuilder();
    const rim = [circleLoop(0, 0, L.BAL_R, 420), circleLoop(0, 0, 4.14, 400, true)];
    extrude([rim], Zb[0], Zb[1], { ct: 0.075, cb: 0.06, mb });
    // two arms and the hub, curving down from the rim
    const hubSDF = sdSub(sdSmoothUnion(0.45, sdCircle(0, 0, 0.66),
      sdCapsule([0, -4.22], [0, 4.22], 0.17, 0.17), sdCircle(0, -4.15, 0.30), sdCircle(0, 4.15, 0.30)),
      sdCircle(0, 0, 0.272));
    const hub = contourSDF(sdInter(hubSDF, sdCircle(0, 0, 4.17)), [-1, -4.4, 1, 4.4], 0.018, 0.0012);
    extrude(hub, Zb[0] + 0.05, Zb[1] - 0.06, { ct: 0.055, cb: 0.04, mb });
    reg.add({
      id: 'balance.wheel', name: 'Balance wheel (two-arm, free-sprung)', material: 'beryllium bronze, gold plated', finish: 'circular graining, polished anglage', group: 'balance',
      meshes: [mesh(mb.build(), 'balgold', 'circular')],
      solids: [prism(rim, Zb[0], Zb[1]), ...hub.map((r) => prism(r, Zb[0] + 0.05, Zb[1] - 0.06))],
      asm: { t0: 34.55, t1: 36.05, keys: balKeys }, sound: 'balance', size: 4.5,
    });
  }
  // 16 gold timing screws and 2 larger poising screws, radially in the rim
  const timing = [];
  for (let k = 1; k < 18; k++) { if (k === 9) continue; timing.push(k * 20); }
  const radialScrew = (id, name, angDeg, spec, t) => {
    const a = angDeg * DEG;
    const g = screwGeometry({ ...spec, hand: 1 });
    // local +Z of the screw points radially outwards
    const place = new THREE.Matrix4();
    const z = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const x = new THREE.Vector3(0, 0, 1);
    const y = new THREE.Vector3().crossVectors(z, x);
    place.makeBasis(x, y, z);
    place.setPosition(L.BAL_R * Math.cos(a), L.BAL_R * Math.sin(a), (Zb[0] + Zb[1]) / 2);
    reg.add({
      id, name, material: '18k gold', finish: 'polished, slotted', group: 'balance', place,
      meshes: [mesh(g, 'gold', 'mirror')], solids: [ann(spec.hr, 0.002, spec.hh)], radial: { r: L.BAL_R, into: 'balance.wheel', len: spec.len },
      asm: { t0: t, t1: t + 0.34, from: [0, 0, 1.5], screw: { pitch: spec.pitch, len: spec.len, hand: 1 }, local: true, follow: 'balance.wheel' },
      sound: 'screwTiny', size: spec.hr,
    });
  };
  timing.forEach((a, i) => radialScrew(`balance.tscrew${i + 1}`, `Balance timing screw ${i + 1}`, a, { hr: 0.155, hh: 0.27, tr: 0.085, len: 0.32, pitch: 0.08 }, 34.80 + i * 0.026));
  [0, 180].forEach((a, i) => radialScrew(`balance.pscrew${i + 1}`, `Balance poising screw ${i + 1}`, a, { hr: 0.20, hh: 0.32, tr: 0.09, len: 0.34, pitch: 0.08 }, 35.12 + i * 0.05));

  // ---- hairspring, collet, stud ----------------------------------------------
  const th = [36.00, 36.75];
  const fromH = [0, 0, 5.5];
  {
    const c = [];
    const gap = 0.16;
    const pts = [];
    for (let i = 0; i <= 80; i++) pts.push(polar(0.50, gap + (TAU2 - 2 * gap) * (i / 80)));
    for (let i = 80; i >= 0; i--) pts.push(polar(0.203, gap + (TAU2 - 2 * gap) * (i / 80)));
    reg.add({
      id: 'balance.collet', name: 'Hairspring collet (split)', material: 'steel', finish: 'polished', group: 'balance',
      meshes: [mesh(extrude([[ccw(pts)]], 3.30, 3.60, { ct: 0.05 }), 'steel', 'mirror')], solids: [ann(0.50, 3.30, 3.60, 0.203)],
      asm: { t0: th[0], t1: th[1], from: fromH }, sound: 'hairspring', size: 0.5,
    });
    reg.add({
      id: 'balance.hairspring', name: 'Hairspring with raised overcoil', material: 'Nivarox-type alloy, blued', finish: 'polished ribbon', group: 'balance',
      meshes: [mesh(hairspringGeometry(), 'hspring', 'mirror')], dynamic: 'hairspring',
      solids: [ann(HS.r1, HS.z - HS.h / 2, HS.z + HS.h / 2, 0.55)], asm: { t0: th[0], t1: th[1], from: fromH, riding: true }, sound: 'none', size: 3,
    });
    const sp = polar(STUD_R, STUD_ANG);
    reg.add({
      id: 'hairspring.stud', name: 'Hairspring stud', material: 'steel', finish: 'polished', group: 'cage', place: M(sp[0], sp[1], 0),
      meshes: [mesh(revolve([[0, 3.66, 0], [0.10, 3.66, 0], [0.13, 3.70, 1], [0.13, 3.95, 5], [0.12, 4.20, 5], [0.07, 4.20, 0], [0.07, 4.05, 2], [0, 4.05, 3]], { seg: 32, sharp: 35 * DEG }), 'steel', 'mirror')],
      solids: [ann(0.13, 3.66, 4.05), ann(0.13, 4.05, 4.20, 0.07)], holes: [{ x: sp[0], y: sp[1], z0: 4.05, z1: 4.20, r: 0.07, kind: 'screw', cage: true }],
      asm: { t0: th[0], t1: th[1], from: fromH, riding: true }, sound: 'none', size: 0.2,
    });
  }

  // ---- engraved balance bridge with shock setting ------------------------------
  const tb = [36.55, 37.45];
  const fromB = [0, 0, 7];
  const rideB = () => ({ t0: tb[0], t1: tb[1], from: fromB, riding: true });
  const Zbb = L.Z.balBridge;
  const stud = polar(STUD_R, STUD_ANG);
  {
    const base = sdSmoothUnion(0.7,
      sdCapsule(O, PILLARS[0], 1.20, 0.52), sdCapsule(O, PILLARS[1], 1.20, 0.52),
      sdCircle(PILLARS[0][0], PILLARS[0][1], 0.74), sdCircle(PILLARS[1][0], PILLARS[1][1], 0.74),
      sdCircle(0, 0, 1.50),
      sdCapsule(O, stud, 0.46, 0.30));
    const sdf = sdSub(base, sdCircle(0, 0, 0.76), sdCircle(PILLARS[0][0], PILLARS[0][1], 0.12), sdCircle(PILLARS[1][0], PILLARS[1][1], 0.12), sdCircle(stud[0], stud[1], 0.132));
    const regs = contourSDF(sdf, [-7.4, -7.4, 7.4, 7.4], 0.022, 0.0016);
    const mb = new MeshBuilder();
    const c = 0.12;
    const screwCB = PILLARS.map(([x, y]) => ({ x, y, r: 0.455 }));
    // lower body (with the jewel seat and screw bores)
    for (const region of regs) {
      for (const loop of region) {
        if (Math.abs(polyArea(loop)) < 0.1) continue; // small bores
        const off = offsetLoop(loop, c);
        chamfer(mb, loop, off, Zbb[1] - c, Zbb[1], true, 1);
        walls(mb, loop, Zbb[0] + 0.06, Zbb[1] - c, 0);
        const offB = offsetLoop(loop, 0.06);
        chamfer(mb, loop, offB, Zbb[0] + 0.06, Zbb[0], false, 1);
      }
      const bottomLoops = region.map((l) => (Math.abs(polyArea(l)) < 0.1 ? l : offsetLoop(l, 0.06).pts));
      cap(mb, bottomLoops, Zbb[0], false, 3);
    }
    // seats for the pillar screws
    const cbD = 0.22;
    for (const s of screwCB) {
      revolve([[s.r + 0.05, Zbb[1] - 0.03, 1], [s.r, Zbb[1] - 0.075, 1], [s.r, Zbb[1] - cbD, 2], [0.12, Zbb[1] - cbD, 3], [0.12, Zbb[0], 2]], { cx: s.x, cy: s.y, mb, seg: 48 });
    }
    revolve([[0.80, Zbb[1], 1], [0.76, Zbb[1] - 0.04, 1], [0.76, Zbb[0], 2]], { mb, seg: 96 });
    // the engraved upper face
    const topSDF = (x, y) => Math.max(sdf(x, y) + c, -(Math.hypot(x - PILLARS[0][0], y - PILLARS[0][1]) - 0.50), -(Math.hypot(x - PILLARS[1][0], y - PILLARS[1][1]) - 0.50), -(Math.hypot(x, y) - 0.80), -(Math.hypot(x - stud[0], y - stud[1]) - 0.15));
    const field = makeEngravingField([
      { angle: L.PILLAR_ANG[0], len: 6, sign: 1 },
      { angle: L.PILLAR_ANG[1], len: 6, sign: 1 },
    ]);
    const face = engravedFace(topSDF, [-4.4, -7.0, 4.4, 7.0], Zbb[1], field, {
      res: 0.017, depth: 0.075, border: 0.07, collar: 1.02,
      flats: [[PILLARS[0][0], PILLARS[0][1], 0.66], [PILLARS[1][0], PILLARS[1][1], 0.66], [stud[0], stud[1], 0.30]],
    });
    mb.add(face);
    reg.add({
      id: 'cage.balancebridge', name: 'Hand-engraved balance bridge', material: 'rose gold', finish: 'hand-engraved acanthus scrolls, stippled ground, polished anglage', group: 'cage',
      meshes: [mesh(mb.build(), 'bridgegold', 'satin')], solids: regs.map((r) => prism(r, Zbb[0], Zbb[1])),
      holes: [...PILLARS.map(([x, y]) => ({ x, y, z0: Zbb[0], z1: Zbb[1], r: 0.12, kind: 'screw', cage: true })), { x: stud[0], y: stud[1], z0: Zbb[0], z1: Zbb[1], r: 0.07, kind: 'screw', cage: true }],
      asm: { t0: tb[0], t1: tb[1], from: fromB }, sound: 'balanceBridge', size: 5,
    });
    // pillar screws sit in their counterbores
    // (the bridge's collision solid has the counterbores removed)
    const solidsTop = reg.get('cage.balancebridge');
    solidsTop.solids = regs.map((r) => prism([r[0], ...r.slice(1)], Zbb[0], Zbb[1] - cbD));
    const upper = contourSDF(sdSub(sdf, ...screwCB.map((s) => sdCircle(s.x, s.y, s.r))), [-7.4, -7.4, 7.4, 7.4], 0.03, 0.002);
    solidsTop.solids.push(...upper.map((r) => prism(r, Zbb[1] - cbD, Zbb[1])));
  }
  // shock setting at the upper pivot
  {
    const a = L.PILLAR_ANG[0] + PI / 2;
    const scr = [polar(0.80, a), polar(0.80, a + PI)];
    const ringPts = (r) => circleLoop(0, 0, r, 120);
    const f0 = (x, y) => {
      let d = Math.max(Math.hypot(x, y) - 0.755, -(Math.hypot(x, y) - 0.335));
      for (const [sx, sy] of scr) d = Math.max(d, -(Math.hypot(x - sx, y - sy) - 0.172));
      return d;
    };
    const chReg = contourSDF(f0, [-0.9, -0.9, 0.9, 0.9], 0.008, 0.0007);
    reg.add({
      id: 'shock.chaton', name: 'Shock absorber setting (chaton)', material: '18k gold', finish: 'polished bevels', group: 'cage',
      meshes: [mesh(extrude(chReg, 4.19, 4.43, { ct: 0.07 }), 'gold', 'circular')], solids: chReg.map((r) => prism(r, 4.19, 4.43)),
      asm: rideB(), sound: 'none', size: 0.7,
    });
    jewelPart('shock.holejewel', 'Balance upper hole jewel', 0, 0, 4.05, 0.16, 0.33, 0.064, rideB(), 'cage', false);
    reg.add({
      id: 'shock.endstone', name: 'Balance upper end stone', material: 'synthetic ruby', finish: 'polished', group: 'cage',
      place: M(0, 0, 4.225), meshes: [mesh(capJewelGeometry(0.30, 0.11), 'ruby', 'mirror')], solids: [ann(0.30, 0, 0.115)], asm: rideB(), sound: 'none', size: 0.3,
    });
    // lyre spring holding the end stone
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160 * TAU2 * 0.86 + a + 0.45;
      const r = 0.40 + 0.17 * Math.cos(3 * (t - a));
      pts.push([r * Math.cos(t), r * Math.sin(t), 4.445 + 0.015 * Math.cos(3 * (t - a))]);
    }
    reg.add({
      id: 'shock.spring', name: 'Lyre shock spring', material: 'gold alloy', finish: 'polished wire', group: 'cage',
      meshes: [mesh(tube(pts, 0.033, 10, 5), 'gold', 'mirror')], solids: [], asm: rideB(), sound: 'none', size: 0.5,
    });
    scr.forEach(([x, y], i) => addScrew(reg, `shock.screw${i + 1}`, `Shock setting screw ${i + 1}`, SCREW.chaton, x, y, 4.40, { group: 'cage', asm: rideB() }));
    // tapped holes for the two setting screws in the balance bridge
    const bridge = reg.get('cage.balancebridge');
    for (const [x, y] of scr) {
      bridge.holes.push({ x, y, z0: 4.04, z1: Zbb[1], r: SCREW.chaton.tr, kind: 'screw', cage: true });
      for (const s of bridge.solids) if (s.k === 'prism' && inside([x, y], s.loops[0])) s.loops.push(circleLoop(x, y, SCREW.chaton.tr, 20, true));
    }
  }
  PILLARS.forEach(([x, y], i) => addScrew(reg, `cage.pillarscrew${i + 1}`, `Balance bridge screw ${i + 1}`, { hr: 0.42, hh: 0.22, tr: 0.12, len: 0.55, pitch: 0.14 }, x, y, Zbb[1] - 0.22, { group: 'cage', asm: asm(37.02 + i * 0.12, 37.52 + i * 0.1, [0, 0, 4.5]) }));
  addScrew(reg, 'hairspring.studscrew', 'Stud screw', { hr: 0.15, hh: 0.12, tr: 0.07, len: 0.30, pitch: 0.07 }, stud[0], stud[1], Zbb[1], { group: 'cage', asm: asm(37.15, 37.65, [0, 0, 4]), sound: 'screwTiny' });

  // ---- seconds pointer on the cage -------------------------------------------
  {
    const A = L.PILLAR_ANG[1];
    const p0 = polar(5.55, A);
    const root = polar(5.55, A);
    const outline = [[5.40, -0.20], [5.80, -0.16], [6.30, -0.07], [7.18, -0.018], [7.18, 0.018], [6.30, 0.07], [5.80, 0.16], [5.40, 0.20]].map((p) => rot2(p, A));
    const mb = new MeshBuilder();
    extrude([[ccw(outline), circleLoop(p0[0], p0[1], 0.10, 24, true)]], 4.70, 4.78, { ct: 0.016, mb });
    // spacer post standing on the bridge
    revolve([[0.10, 4.40, 0], [0.19, 4.40, 0], [0.19, 4.67, 2], [0.17, 4.70, 1], [0.10, 4.70, 0], [0.10, 4.40, 2]], { cx: p0[0], cy: p0[1], mb, seg: 32 });
    reg.add({
      id: 'cage.pointer', name: 'Seconds pointer', material: 'heat-blued steel', finish: 'blued, polished', group: 'cage',
      meshes: [mesh(mb.build(), 'blued', 'mirror')], solids: [prism([ccw(outline), circleLoop(p0[0], p0[1], 0.10, 20, true)], 4.70, 4.78), ann(0.19, 4.40, 4.70, 0.10, p0[0], p0[1])],
      holes: [{ x: p0[0], y: p0[1], z0: 4.40, z1: 4.78, r: 0.10, kind: 'screw', cage: true }],
      asm: asm(37.45, 37.72, [0, 0, 4]), sound: 'tick', size: 1.5,
    });
    reg.get('cage.balancebridge').holes.push({ x: p0[0], y: p0[1], z0: Zbb[0], z1: Zbb[1], r: 0.10, kind: 'screw', cage: true });
    for (const s of reg.get('cage.balancebridge').solids) if (s.k === 'prism' && inside(p0, s.loops[0])) s.loops.push(circleLoop(p0[0], p0[1], 0.10, 20, true));
    addScrew(reg, 'cage.pointerscrew', 'Seconds pointer screw', { hr: 0.17, hh: 0.10, tr: 0.10, len: 0.52, pitch: 0.1 }, p0[0], p0[1], 4.78, { group: 'cage', asm: asm(37.66, 37.95, [0, 0, 3.5]), sound: 'screwTiny' });
  }
}
function inside(p, loop) {
  let r = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    if ((loop[i][1] > p[1]) !== (loop[j][1] > p[1]) && p[0] < (loop[j][0] - loop[i][0]) * (p[1] - loop[i][1]) / (loop[j][1] - loop[i][1]) + loop[i][0]) r = !r;
  }
  return r;
}
function polyArea(l) {
  let a = 0;
  for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
