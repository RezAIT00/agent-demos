// ---- parts_plate.js : main plate, plate jewels, barrel, winding & setting ----
import * as THREE from 'three';
import { PI, TAU2, DEG, polar } from './math.js';
import * as L from './layout.js';
import { circleLoop, contourSDF, sdCircle, sdCapsule, sdUnion, sdSmoothUnion, sdSub, sdInter, sdPoly, ccw, cw, offsetLoop, dedupe, arcPoints } from './poly.js';
import { MeshBuilder, extrude, revolve, thread, holeLiner, cap, walls, chamfer, ribbon, tube, merge } from './geometry.js';
import { involuteGear, cycloidGear, crossings } from './gears.js';
import { M, mesh, ann, prism, asm, addScrew, addJewelSetting, addPin, slab, wheelRegion, arborGeometry, arborSolids, SCREW, rng } from './parts_common.js';

// ---- shared hole positions -------------------------------------------------
export const BB_FEET = [[-2.27, 9.29], [11.65, -2.55], [6.17, 15.76], [16.32, 3.99]];
export const BB_PINS = [[-2.75, 11.15], [10.55, -3.25]];
export const CB_FEET = [[-7.60, 4.40], polar(8.8, -40 * DEG)];
export const CB_PINS = [[-6.45, 5.40], [5.47, -5.86]];
export const TB_FEET = [[-13.4, -6.0], [-9.5, 2.0]];
export const TB_PINS = [[-12.85, -4.45], [-10.8, 1.25]];
export const FW_ANGLES = [-105, -15];
export const FW_POSTS = FW_ANGLES.map((a) => polar(1.80, a * DEG, L.TOURB));
export const DIAL_FEET = [[-8.25, 14.3], [-15.5, -5.6], [15.5, -5.6]];
export const SET_LEVER_PIV = [17.15, -2.05];
export const YOKE_PIV = [14.3, -2.75];
export const YOKE_SPRING_SCREW = [13.05, -4.4];
export const JUMPER_SCREWS = [[16.05, -4.15], [14.9, -4.9]];
export const STEM_COCK_SCREWS = [[17.94, 1.05], [17.94, -1.05]];
const R_RAT = L.M_RAT * L.Z_RATCHET / 2;
export const CLICK_PIV = polar(R_RAT + 1.30, 80 * DEG, L.BARREL);
export const CLICK_SPRING_SCREW = polar(R_RAT + 2.60, 114.5 * DEG, L.BARREL);
export const CLICK_BACK = polar(R_RAT + 1.26, 104 * DEG, L.BARREL);
export const SPRING = { r0: 0.97, r1: 7.33, t: 0.085, len: 330, z0: -2.15, z1: -1.01 };

// the pivot-jewel settings carried by the plate (pressed in during 0-8 s)
export const PLATE_JEWELS = [
  { key: 'jw.third', label: 'Third wheel lower', x: L.THIRD[0], y: L.THIRD[1], z: L.FLOOR1, t: 2.55, rb: 0.13, rj: 0.46, Rc: 0.80 },
  { key: 'jw.cage', label: 'Tourbillon lower', x: L.TOURB[0], y: L.TOURB[1], z: L.FLOOR1, t: 3.95, rb: 0.15, rj: 0.55, Rc: 0.92 },
  { key: 'jw.centre', label: 'Centre wheel lower', x: 0, y: 0, z: L.FLOOR2, t: 5.20, rb: 0.17, rj: 0.55, Rc: 0.92 },
  { key: 'jw.barrel', label: 'Barrel arbor lower', x: L.BARREL[0], y: L.BARREL[1], z: L.FLOOR2, t: 6.35, rb: 0.36, rj: 0.80, Rc: 1.20 },
];
export const OIL_TIMES = { 'jw.third': 3.55, 'jw.cage': 7.20, 'jw.centre': 5.72, 'jw.barrel': 7.05 };

export function buildPlate(reg) {
  // ---- plate jewels first (their recesses shape the plate) -------------------
  const settings = PLATE_JEWELS.map((j) => {
    const t = j.t;
    return addJewelSetting(reg, j.key, j.label, j.x, j.y, j.z, {
      rj: j.rj, Rc: j.Rc, rb: j.rb, hc: 0.30, rot: rng() * TAU2, screwSize: { len: 0.28 },
      asmChaton: asm(t - 0.75, t - 0.05, [0, 0, 4.2], { press: true }),
      asmJewel: asm(t - 0.45, t + 0.20, [0, 0, 4.8], { press: true }),
      asmScrew: asm(t + 0.12, t + 0.62, [0, 0, 2.6]),
      oilAt: OIL_TIMES[j.key],
    });
  });

  // ---- pockets ---------------------------------------------------------------
  const B = L.BARREL, T = L.TOURB, H = L.THIRD;
  const slot = sdCapsule([15.25, 0], [17.05, 0], 1.0);
  const U1 = sdSmoothUnion(0.35,
    sdCircle(0, 0, 6.42), sdCircle(H[0], H[1], 6.45), sdCircle(T[0], T[1], 1.55), sdCircle(B[0], B[1], 8.76), slot);
  const U2 = sdSmoothUnion(0.30, sdCircle(B[0], B[1], 8.55), sdCircle(0, 0, 1.36));
  const R = L.PLATE_R;
  const u1 = contourSDF(U1, [-R, -R, R, R], 0.045, 0.0025);
  const u2 = contourSDF(U2, [-R, -R, R, R], 0.045, 0.0025);
  const u1Loops = u1.flat();   // outlines and islands of the shallow sink
  const u2Loops = u2.flat();
  const asHole = (l) => l.slice().reverse();

  // ---- holes in the plate ------------------------------------------------------
  const top = []; // tapped holes in the top surface: {x,y,r,depth}
  const addHole = (x, y, r, depth, threaded = true) => top.push({ x, y, r, depth, threaded });
  for (const [x, y] of BB_FEET) addHole(x, y, SCREW.bridge.tr, 0.95);
  for (const [x, y] of CB_FEET) addHole(x, y, SCREW.bridge.tr, 0.95);
  for (const [x, y] of TB_FEET) addHole(x, y, SCREW.bridge.tr, 0.95);
  for (const [x, y] of [...BB_PINS, ...CB_PINS, ...TB_PINS]) addHole(x, y, 0.24, 0.7, false);
  for (const [x, y] of DIAL_FEET) addHole(x, y, 0.36, 1.0, false);
  addHole(SET_LEVER_PIV[0], SET_LEVER_PIV[1], SCREW.small.tr, 0.75);
  addHole(YOKE_PIV[0], YOKE_PIV[1], SCREW.small.tr, 0.75);
  addHole(YOKE_SPRING_SCREW[0], YOKE_SPRING_SCREW[1], SCREW.small.tr, 0.7);
  for (const [x, y] of JUMPER_SCREWS) addHole(x, y, SCREW.small.tr, 0.7);
  for (const [x, y] of STEM_COCK_SCREWS) addHole(x, y, SCREW.small.tr, 0.75);
  addHole(L.SETW2[0], L.SETW2[1], 0.30, 0.7, false);

  const deepHoles = []; // holes that continue below the first sink floor
  const mb = new MeshBuilder();
  const c = 0.16;
  const solids = [], holes = [];

  // top layer: z [FLOOR1, 0]
  {
    const disc = circleLoop(0, 0, R, 720);
    const sinks = [...u1.map((r) => asHole(r[0])), ...u1.flatMap((r) => r.slice(1).map(asHole))];
    const z0 = L.FLOOR1, z1 = 0;
    const topLoops = [];
    for (const loop of [disc, ...sinks]) {
      const off = offsetLoop(loop, c);
      chamfer(mb, loop, off, z1 - c, z1, true, 1);
      topLoops.push(off.pts);
      walls(mb, loop, z0, z1 - c, 2);
    }
    const cs = 0.10;
    const nOuter = 1 + u1.length;      // disc + sink outlines come first
    const mouths = top.map((h) => circleLoop(h.x, h.y, h.r + cs, 36, true));
    const islandCaps = topLoops.slice(nOuter);
    const onIsland = top.map((h) => islandCaps.findIndex((l) => ptIn([h.x, h.y], l)));
    cap(mb, [...topLoops.slice(0, nOuter), ...mouths.filter((m, i) => onIsland[i] < 0)], z1, true, 0);
    islandCaps.forEach((l, k) => cap(mb, [l, ...mouths.filter((m, i) => onIsland[i] === k)], z1, true, 0));
    for (const h of top) {
      mb.add(holeLiner({ x: h.x, y: h.y, r: h.r, top: z1, bottom: -h.depth, cs, pitch: Math.max(0.14, h.r * 0.8), threaded: h.threaded }));
      holes.push({ x: h.x, y: h.y, z0: -h.depth, z1: 0, r: h.r, kind: 'screw' });
    }
    solids.push(prism([disc, ...sinks, ...top.map((h) => circleLoop(h.x, h.y, h.r, 28, true))], z0, z1));
    // deep tapped holes continue into the layer below
    for (const h of top) if (-h.depth < z0) deepHoles.push(h);
  }
  // floor of the shallow sink (z = FLOOR1) with the deep pocket's anglage
  const recOf = (j) => cw(settings[PLATE_JEWELS.indexOf(j)].recess);
  const shallow = PLATE_JEWELS.filter((j) => j.z === L.FLOOR1);
  const deep = PLATE_JEWELS.filter((j) => j.z === L.FLOOR2);
  {
    const z1 = L.FLOOR1;
    const grown = u2Loops.map((l) => {
      const hole = asHole(l);
      const off = offsetLoop(hole, c);
      chamfer(mb, hole, off, z1 - c, z1, true, 1);
      walls(mb, hole, L.FLOOR2, z1 - c, 2);
      return off.pts;
    });
    // every deep-pocket mouth must open in some shallow floor, or it is roofed over
    for (const g of grown) if (!u1.some((region) => g.every((p) => ptIn(p, region[0])))) throw new Error('deep pocket mouth crosses the shallow sink outline');
    // region = U1 outlines minus U2 minus jewel recesses
    for (const region of u1) {
      const inner = [];
      for (const l of region.slice(1)) inner.push(l);
      const hs = [...inner, ...grown.filter((g) => ptIn(g[0], region[0])), ...shallow.filter((j) => ptIn([j.x, j.y], region[0])).map(recOf)];
      cap(mb, [region[0], ...hs], z1, true, 0);
    }
  }
  // floor of the deep pocket (z = FLOOR2)
  {
    for (const region of u2) {
      const hs = [...region.slice(1), ...deep.filter((j) => ptIn([j.x, j.y], region[0])).map(recOf)];
      cap(mb, [region[0], ...hs], L.FLOOR2, true, 0);
    }
  }
  // jewel recess walls, floors and through-bores
  for (const j of PLATE_JEWELS) {
    const st = settings[PLATE_JEWELS.indexOf(j)];
    const rec = cw(st.recess);
    const zt = j.z, zf = j.z - st.depth;
    walls(mb, rec, zf, zt - 0.05, 2);
    chamfer(mb, rec, offsetLoop(rec, 0.05), zt - 0.05, zt, true, 1);
    const boreR = j.rb + 0.16;
    cap(mb, [ccw(st.recess), circleLoop(j.x, j.y, boreR, 32, true)], zf, true, 3);
    const bz = Math.max(L.PLATE_Z0 + 0.02, zf - 0.55);
    revolve([[boreR, zf, 2], [boreR, bz, 2]], { cx: j.x, cy: j.y, mb });
    revolve([[boreR, bz, 6], [0, bz, 6]], { cx: j.x, cy: j.y, mb });   // 6: dark bore bottom
    holes.push({ x: j.x, y: j.y, z0: zf, z1: zt, r: j.rj, kind: 'jewel' });
    for (const s of st.screws) holes.push({ x: s.x, y: s.y, z0: zt - 0.6, z1: zt - st.screwDepth + 0.02, r: s.r, kind: 'screw' });
  }
  // underside (never seen, but the plate must close for shadows)
  cap(mb, [circleLoop(0, 0, R, 720)], L.PLATE_Z0, false, 3);
  walls(mb, circleLoop(0, 0, R, 720), L.PLATE_Z0, L.FLOOR1, 2);

  // collision solids for the layers below the top
  const u2Holes = u2Loops.map(asHole);
  const disc = circleLoop(0, 0, R, 360);
  const deepH = deepHoles.map((h) => circleLoop(h.x, h.y, h.r, 28, true));
  const shallowRec = shallow.map(recOf);
  const shallowBore = shallow.map((j) => circleLoop(j.x, j.y, j.rb + 0.16, 28, true));
  const deepRec = deep.map(recOf);
  const deepBore = deep.map((j) => circleLoop(j.x, j.y, j.rb + 0.16, 28, true));
  // chaton screw holes under each recess floor
  const csh = (list) => list.flatMap((j) => settings[PLATE_JEWELS.indexOf(j)].screws.map((s) => circleLoop(s.x, s.y, s.r, 16, true)));
  solids.push(
    prism([disc, ...u2Holes, ...shallowRec, ...deepH], L.FLOOR1 - 0.30, L.FLOOR1),
    prism([disc, ...u2Holes, ...shallowBore, ...csh(shallow), ...deepH], -1.40, L.FLOOR1 - 0.30),
    prism([disc, ...u2Holes, ...shallowBore], L.FLOOR2, -1.40),
    prism([disc, ...deepRec], L.FLOOR2 - 0.30, L.FLOOR2),
    prism([disc, ...deepBore, ...csh(deep)], L.PLATE_Z0, L.FLOOR2 - 0.30),
  );
  // raised, tapped bosses that carry the fixed fourth wheel
  for (const [x, y] of FW_POSTS) {
    const r = 0.50, hr = SCREW.mid.tr, h = L.Z.fixedWheel[0];
    revolve([[r, 0, 2], [r, h - 0.07, 2], [r - 0.07, h, 1], [hr + 0.06, h, 0], [hr, h - 0.06, 1]], { cx: x, cy: y, mb });
    mb.add(thread({ rMajor: hr, depth: 0.08, pitch: 0.16, z0: -0.6, z1: h - 0.06, internal: true, cx: x, cy: y, surf: 3 }));
    solids.push(ann(r, 0, h, hr, x, y));
    holes.push({ x, y, z0: -0.75, z1: h, r: hr, kind: 'screw' });
  }
  // the top layer also needs openings under the posts' screws
  solids[0].loops.push(...FW_POSTS.map(([x, y]) => circleLoop(x, y, SCREW.mid.tr, 20, true)));

  reg.add({
    id: 'plate', name: 'Main plate', material: 'rhodium-plated German silver', finish: 'perlage, polished anglage, tapped countersunk holes',
    meshes: [mesh(mb.build(), 'ger', 'perlage')], solids, holes, size: 18,
  });
  return { settings };
}
function ptIn(p, loop) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    if ((loop[i][1] > p[1]) !== (loop[j][1] > p[1]) && p[0] < (loop[j][0] - loop[i][0]) * (p[1] - loop[i][1]) / (loop[j][1] - loop[i][1]) + loop[i][0]) inside = !inside;
  }
  return inside;
}

// ---------------------------------------------------------------------------
// spiral of the mainspring for a winding state w (0 relaxed against the wall,
// 1 fully wound on the arbor).  The ribbon length is conserved.
export function mainspringPath(w, frac = 1) {
  const { r0, r1, t, len } = SPRING;
  const pitch = t * 1.9;
  // ribbon splits between coils packed on the arbor and against the wall
  const inner = len * (0.22 + 0.55 * w);
  const outer = len - inner - 0; // remaining length lives near the wall
  const rIn = Math.sqrt(r0 * r0 + inner * pitch / PI);       // outer radius of the inner pack
  const rOut = Math.sqrt(Math.max(rIn * rIn + 0.2, r1 * r1 - (outer * 0.9) * pitch / PI)); // inner radius of wall pack
  const pts = [];
  // parametrise by radius profile along the angle: inner pack, S-bend, wall pack
  let r = r0, a = 0, s = 0;
  const maxS = len * frac;
  while (s < maxS && pts.length < 9000) {
    pts.push([r * Math.cos(a), r * Math.sin(a), s]);
    const da = Math.min(0.09, 0.28 / r);
    let dr;
    if (r < rIn) dr = pitch / TAU2 * da;
    else if (r < rOut) dr = Math.min(rOut - r + 0.001, (rOut - rIn) / (1.25 * TAU2) * da + 1e-4);
    else dr = pitch / TAU2 * da;
    if (r >= r1) dr = 0;
    r = Math.min(r1, r + dr);
    a += da;
    s += r * da;
  }
  return { pts, turns: a / TAU2, endAngle: a };
}
export function mainspringGeometry(w, frac = 1, lift = 0) {
  const path = mainspringPath(w, 1);
  const total = path.pts.length;
  // the ribbon is laid from the outer hook inwards
  const keep = Math.max(2, Math.floor(total * frac));
  const pts = path.pts.slice(total - keep);
  const end = path.endAngle;
  const zc = (SPRING.z0 + SPRING.z1) / 2;
  const c = Math.cos(-end), s = Math.sin(-end);
  const P = pts.map(([x, y], i) => {
    const front = i / Math.max(1, pts.length - 1); // 0 at the free (inner) end
    const rise = frac < 1 ? lift * Math.pow(Math.max(0, 1 - front * 5), 2) : 0;
    return [c * x - s * y, s * x + c * y, zc + rise];
  });
  return ribbon(P, SPRING.t, SPRING.z1 - SPRING.z0, 0);
}

export function buildBarrel(reg) {
  const Zb = L.Z.barrelDrum, Zt = L.Z.barrelTeeth;
  // drum: toothed ring, floor and wall
  const teeth = cycloidGear({ m: L.M1, z: L.Z_BARREL, mate: L.Z_CPIN, kind: 'wheel' });
  const mb = new MeshBuilder();
  extrude([[ccw(teeth), circleLoop(0, 0, 7.75, 560, true)]], Zt[0], Zt[1], { ct: 0.025, cb: 0.025, faceSurf: 0, mb });
  revolve([[0.9, Zb[0], 3], [7.70, Zb[0], 3], [7.75, Zb[0] + 0.05, 1], [7.75, Zb[1] - 0.07, 2], [7.68, Zb[1], 1], [7.42, Zb[1], 0], [7.35, Zb[1] - 0.06, 1], [7.35, -2.18, 2], [0.96, -2.18, 0], [0.9, -2.24, 1], [0.9, Zb[0], 2]], { mb, seg: 360 });
  reg.add({
    id: 'barrel.drum', name: 'Barrel drum with 96 teeth', material: 'gilt brass', finish: 'circular graining',
    group: 'barrel', meshes: [mesh(mb.build(), 'gilt', 'circular')],
    solids: [prism([teeth, circleLoop(0, 0, 7.75, 240, true)], Zt[0], Zt[1]), ann(7.75, Zb[0], -2.18, 0.9), ann(7.75, -2.18, Zb[1], 7.35)],
    asm: asm(8.05, 8.75, [0, 0, 9]), sound: 'barrel', size: 8,
  });
  // arbor
  const segs = [[0.35, -2.80, -2.40], [0.88, -2.40, -2.165], [0.96, -2.165, -1.0], [0.80, -1.0, -0.80], [0.55, -0.80, 0.93]];
  const ag = new MeshBuilder();
  ag.add(arborGeometry(segs));
  const sq = 0.31;
  const sqLoop = [[-sq, -sq], [sq, -sq], [sq, sq], [-sq, sq]];
  extrude([[sqLoop, circleLoop(0, 0, 0.24, 24, true)]], 0.93, 1.22, { ct: 0.025, mb: ag });
  mb.surf; // (square for the ratchet)
  reg.add({
    id: 'barrel.arbor', name: 'Barrel arbor', material: 'hardened steel', finish: 'polished pivots, square for the ratchet',
    group: 'arbor', meshes: [mesh(ag.build(), 'steel', 'mirror')],
    solids: [...arborSolids(segs.slice(0, 4)), ann(0.55, -0.80, 0.65), ann(0.55, 0.65, 0.93, 0.24), prism([sqLoop, circleLoop(0, 0, 0.24, 24, true)], 0.93, 1.22)],
    holes: [{ x: L.BARREL[0], y: L.BARREL[1], z0: 0.65, z1: 1.22, r: 0.24, kind: 'screw' }],
    pivots: [{ x: L.BARREL[0], y: L.BARREL[1], z0: -2.80, z1: -2.60, r: 0.35 }, { x: L.BARREL[0], y: L.BARREL[1], z0: 0.62, z1: 0.88, r: 0.55 }],
    asm: asm(8.55, 9.15, [0, 0, 8]), sound: 'arbor', size: 1,
  });
  reg.add({
    id: 'barrel.spring', name: 'Mainspring', material: 'spring steel alloy', finish: 'polished ribbon',
    group: 'barrel', meshes: [mesh(mainspringGeometry(0), 'mspring', 'straight')], dynamic: 'mainspring',
    solids: [ann(7.33, SPRING.z0, SPRING.z1, 0.97)],
    asm: asm(9.15, 10.85, [0, 0, 0], { coil: true }), sound: 'spring', size: 5,
  });
  // slipping bridle: short reinforcing strip at the outer end
  const brid = [];
  for (let i = 0; i <= 80; i++) { const a = -1.9 * (i / 80); brid.push([7.265 * Math.cos(a), 7.265 * Math.sin(a), (SPRING.z0 + SPRING.z1) / 2]); }
  reg.add({
    id: 'barrel.bridle', name: 'Slipping bridle', material: 'spring steel', finish: 'straight grain', group: 'barrel',
    meshes: [mesh(ribbon(brid, 0.06, 0.95), 'steel', 'straight')],
    solids: [], asm: asm(10.75, 11.05, [0, 0, 3]), sound: 'tick', size: 1,
  });
  // lid with openworked crossings so the spring stays visible
  const holes = crossings({ n: 5, rIn: 2.15, rOut: 6.35, width: 0.75, widthOut: 0.55, curve: 0.34, fillet: 0.35, phase: 0.4 });
  const lidRegion = [circleLoop(0, 0, 7.34, 480), ...holes, circleLoop(0, 0, 0.82, 80, true)];
  reg.add({
    id: 'barrel.lid', name: 'Openworked barrel cover', material: 'gilt brass', finish: 'circular graining, polished anglage',
    group: 'barrel', meshes: [mesh(extrude([lidRegion], -0.98, -0.80, { ct: 0.07 }), 'gilt', 'circular')],
    solids: [prism(lidRegion, -0.98, -0.80)], asm: asm(11.05, 11.8, [0, 0, 7]), sound: 'lid', size: 7,
  });
}

// ---------------------------------------------------------------------------
export function buildBarrelBridge(reg) {
  const B = L.BARREL, z = L.Z.bridge;
  const F = BB_FEET;
  const body = sdSmoothUnion(0.9,
    sdCircle(B[0], B[1], 5.6),
    sdCapsule(B, F[0], 2.6, 1.35), sdCapsule(B, F[2], 2.8, 1.3), sdCapsule(B, F[3], 2.5, 1.15),
    sdCapsule(B, L.CROWNW, 2.4, 1.9), sdCapsule(L.CROWNW, F[1], 1.7, 1.05),
    sdCircle(CLICK_PIV[0], CLICK_PIV[1], 1.25), sdCircle(CLICK_SPRING_SCREW[0], CLICK_SPRING_SCREW[1], 1.0),
    sdCapsule(B, CLICK_PIV, 1.6, 1.1), sdCircle(L.INTW[0], L.INTW[1], 1.5),
    sdCapsule(F[0], F[2], 1.15), sdCircle(BB_PINS[0][0], BB_PINS[0][1], 0.7), sdCircle(BB_PINS[1][0], BB_PINS[1][1], 0.7),
    sdCapsule(F[3], [14.2, 8.6], 1.2),
    sdCircle(F[1][0], F[1][1], 1.18), sdCircle(F[3][0], F[3][1], 1.2),
  );
  const clip = sdSub(
    sdInter(body, sdCircle(0, 0, 17.95)),
    sdCircle(0, 0, 6.42),
    sdCapsule([15.55, 0], [20, 0], 1.12),
    sdPoly(ccw([[13.45, -1.55], [14.7, -1.05], [19, -0.9], [19, -6.5], [12.3, -6.5], [12.3, -3.65]])),
    sdCircle(L.SETW1[0], L.SETW1[1], 2.2),
  );
  const regions = contourSDF(clip, [-6, -6, 19, 19], 0.035, 0.0022);
  const jw = addJewelSetting(reg, 'bb.jewel', 'Barrel arbor upper', B[0], B[1], z[1], {
    rj: 0.92, Rc: 1.34, rb: 0.56, hc: 0.30, rot: 0.9, oil: true, oilAt: 13.2,
  });
  // chaton parts travel in with the bridge
  const ride = { from: [0, 0, 9] };
  const s = slab({
    regions, z0: z[0], z1: z[1], c: 0.16, cbDepth: 0.30,
    screws: F.map(([x, y]) => ({ x, y, head: SCREW.bridge.hr, thread: SCREW.bridge.tr })),
    jewels: [jw],
    holes: [
      { x: CLICK_PIV[0], y: CLICK_PIV[1], r: SCREW.small.tr },
      { x: CLICK_SPRING_SCREW[0], y: CLICK_SPRING_SCREW[1], r: SCREW.small.tr },
      { x: L.CROWNW[0], y: L.CROWNW[1], r: 0.25, kind: 'screw' },
      { x: L.INTW[0], y: L.INTW[1], r: 0.20, kind: 'screw' },
      ...BB_PINS.map(([x, y]) => ({ x, y, r: 0.24 })),
    ],
  });
  const t = [12.0, 12.95];
  reg.add({
    id: 'bridge.barrel', name: 'Barrel bridge', material: 'rhodium-plated German silver', finish: 'Cotes de Geneve, polished anglage',
    meshes: [mesh(s.geo, 'ger', 'cotes')], solids: s.solids, holes: s.holes,
    asm: asm(t[0], t[1], ride.from), sound: 'bridge', size: 9,
  });
  for (const id of ['bb.jewel.chaton', 'bb.jewel.jewel', 'bb.jewel.cscrew1', 'bb.jewel.cscrew2', 'bb.jewel.cscrew3']) {
    reg.get(id).asm = { t0: t[0], t1: t[1], from: ride.from, riding: true };
  }
  reg.extras.find((e) => e.id === 'bb.jewel.oil').ride = 'bridge.barrel';
  BB_PINS.forEach(([x, y], i) => addPin(reg, `bb.pin${i + 1}`, `Barrel bridge steady pin ${i + 1}`, x, y, -0.62, 0.72, 0.24, { asm: asm(11.65 + i * 0.08, 11.95 + i * 0.08, [0, 0, 4]) }));
  F.forEach(([x, y], i) => addScrew(reg, `bb.screw${i + 1}`, `Barrel bridge screw ${i + 1}`, 'bridge', x, y, z[1] - 0.30, { asm: asm(12.85 + i * 0.17, 13.75 + i * 0.17, [0, 0, 6]) }));
}

// ---------------------------------------------------------------------------
export function ratchetOutline() { return involuteGear({ m: L.M_RAT, z: L.Z_RATCHET, backlash: 0.12 }); }
export function crownOutline() { return involuteGear({ m: L.M_RAT, z: L.Z_CROWNW, backlash: 0.12 }); }
export function intermediateOutline() { return involuteGear({ m: L.M_RAT, z: L.Z_INTW, backlash: 0.12 }); }
// click: pawl geometry about its pivot (seated, engaged)
export function clickOutline() {
  const P = CLICK_PIV, B = L.BARREL, r = R_RAT;
  const nose = polar(r - 0.015, 113.0 * DEG, B);
  const p1 = polar(r + 0.92, 97 * DEG, B), p2 = polar(r + 0.50, 109 * DEG, B);
  const f = sdSmoothUnion(0.16,
    sdCircle(P[0], P[1], 0.55),
    sdCapsule(P, p1, 0.40, 0.28),
    sdCapsule(p1, p2, 0.28, 0.15),
    sdCapsule(p2, nose, 0.15, 0.03),
  );
  const g = sdSub(f, sdCircle(P[0], P[1], SCREW.small.tr), sdCircle(B[0], B[1], L.M_RAT * (L.Z_RATCHET / 2 - 1.2)));
  const regs = contourSDF(g, [P[0] - 4, P[1] - 3.2, P[0] + 2, P[1] + 2], 0.012, 0.001);
  return regs[0].map((l) => l.map(([x, y]) => [x - P[0], y - P[1]]));
}

export function windingFaceTeeth() {
  const out = [];
  for (let i = 0; i < L.Z_WINDPIN; i++) {
    const a = i * TAU2 / L.Z_WINDPIN;
    out.push(ccw([polar(0.46, a - 0.07), polar(0.68, a - 0.042), polar(0.68, a + 0.042), polar(0.46, a + 0.07)]));
  }
  return out;
}
export function buildWinding(reg) {
  const B = L.BARREL, C = L.CROWNW, z = L.Z.ratchet;
  const ro = ratchetOutline();
  const sq = 0.325;
  const sqHole = [[-sq, -sq], [-sq, sq], [sq, sq], [sq, -sq]];
  const rw = [ccw(ro), ...crossings({ n: 5, rIn: 1.22, rOut: 2.42, width: 0.46, widthOut: 0.38, curve: -0.38, fillet: 0.2 }), sqHole];
  reg.add({
    id: 'ratchet.wheel', name: 'Ratchet wheel (45 teeth)', material: 'steel', finish: 'sunray brushing, polished anglage',
    group: 'ratchet', meshes: [mesh(extrude([rw], z[0], z[1], { ct: 0.035 }), 'steel', 'sunray')],
    solids: [prism(rw, z[0], z[1])], asm: asm(13.55, 14.2, [0, 0, 7]), sound: 'wheel', size: 5,
  });
  addScrew(reg, 'ratchet.screw', 'Ratchet screw', { hr: 0.95, hh: 0.24, tr: 0.24, len: 0.55, pitch: 0.16 }, 0, 0, z[1], { group: 'ratchet', asm: asm(14.15, 14.75, [0, 0, 5]), mat: 'blued' });
  const cwr = [ccw(crownOutline()), ...crossings({ n: 6, rIn: 1.15, rOut: 1.90, width: 0.28, fillet: 0.13 }), circleLoop(0, 0, 0.9, 64, true)];
  reg.add({
    id: 'crown.wheel', name: 'Crown wheel (36 teeth)', material: 'steel', finish: 'sunray brushing, polished anglage',
    group: 'crown', meshes: [mesh(extrude([cwr], z[0], z[1], { ct: 0.035 }), 'steel', 'sunray')],
    solids: [prism(cwr, z[0], z[1])], asm: asm(14.0, 14.55, [0, 0, 7]), sound: 'wheel', size: 3,
  });
  const core = [circleLoop(0, 0, 0.875, 80), circleLoop(0, 0, 0.25, 24, true)];
  reg.add({
    id: 'crown.core', name: 'Crown wheel core', material: 'hardened steel', finish: 'mirror polished',
    place: M(C[0], C[1], 0), meshes: [mesh(extrude([core], z[0] - 0.05, z[1], { ct: 0.05 }), 'steel', 'mirror')],
    solids: [prism(core, z[0] - 0.05, z[1])], asm: asm(14.35, 14.8, [0, 0, 6]), sound: 'pin', size: 0.9,
  });
  addScrew(reg, 'crown.screw', 'Crown wheel screw (left-hand thread)', { hr: 1.10, hh: 0.24, tr: 0.25, len: 0.62, pitch: 0.17 }, C[0], C[1], z[1], { hand: -1, asm: asm(14.7, 15.3, [0, 0, 4.5]) });

  // intermediate winding wheel on its stud
  {
    const I = L.INTW;
    const iw = [ccw(intermediateOutline()), ...crossings({ n: 4, rIn: 0.74, rOut: 1.38, width: 0.26, fillet: 0.12, phase: 0.4 }), circleLoop(0, 0, 0.5, 48, true)];
    reg.add({
      id: 'intw.wheel', name: 'Intermediate winding wheel (28 teeth)', material: 'steel', finish: 'sunray brushing, polished anglage',
      group: 'intw', meshes: [mesh(extrude([iw], z[0], z[1], { ct: 0.035 }), 'steel', 'sunray')],
      solids: [prism(iw, z[0], z[1])], asm: asm(14.05, 14.6, [0, 0, 7]), sound: 'wheel', size: 2,
    });
    const boss = [circleLoop(0, 0, 0.485, 64), circleLoop(0, 0, 0.2, 24, true)];
    reg.add({
      id: 'intw.core', name: 'Intermediate wheel core', material: 'hardened steel', finish: 'mirror polished',
      place: M(I[0], I[1], 0), meshes: [mesh(extrude([boss], z[0] - 0.05, z[1], { ct: 0.05 }), 'steel', 'mirror')],
      solids: [prism(boss, z[0] - 0.05, z[1])], asm: asm(14.4, 14.85, [0, 0, 6]), sound: 'pin', size: 0.5,
    });
    addScrew(reg, 'intw.screw', 'Intermediate wheel screw', { hr: 0.66, hh: 0.22, tr: 0.20, len: 0.60, pitch: 0.15 }, I[0], I[1], z[1], { asm: asm(14.8, 15.35, [0, 0, 4.5]) });
  }

  // click and spring
  const P = CLICK_PIV;
  const cl = clickOutline();
  reg.add({
    id: 'click', name: 'Click (ratchet pawl)', material: 'steel', finish: 'black (mirror) polish',
    group: 'click', meshes: [mesh(extrude([cl], z[0] - 0.02, z[1] - 0.02, { ct: 0.06 }), 'steel', 'mirror')],
    solids: [prism(cl, z[0] - 0.02, z[1] - 0.02)], asm: asm(14.45, 14.95, [0, 0, 5]), sound: 'small', size: 1.2,
  });
  addScrew(reg, 'click.screw', 'Click screw', 'small', P[0], P[1], z[1] - 0.02, { asm: asm(14.9, 15.35, [0, 0, 4]), size: { len: 0.95 } });
  const S = CLICK_SPRING_SCREW;
  // blade from the spring screw curving round onto the back of the click
  const contact = CLICK_BACK;
  const ctrl = [S[0] + 1.25, S[1] - 1.05];
  const blade = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c2 = u * u;
    blade.push([a * (S[0] + 0.28) + b * ctrl[0] + c2 * contact[0], a * (S[1] - 0.28) + b * ctrl[1] + c2 * contact[1], (z[0] + z[1]) / 2 - 0.02]);
  }
  const eye = [circleLoop(S[0], S[1], 0.45, 48), circleLoop(S[0], S[1], SCREW.small.tr, 24, true)];
  const sp = new MeshBuilder();
  ribbon(blade, 0.11, 0.22, 0, sp);
  extrude([eye], z[0] - 0.02, z[1] - 0.06, { ct: 0.04, mb: sp });
  reg.add({
    id: 'click.spring', name: 'Click spring', material: 'tempered steel', finish: 'black polish',
    meshes: [mesh(sp.build(), 'steel', 'mirror')], solids: [prism(eye, z[0] - 0.02, z[1] - 0.06)], dynamicFlex: 'clickSpring',
    asm: asm(14.7, 15.15, [0, 0, 5]), sound: 'small', size: 1.2,
  });
  addScrew(reg, 'click.springscrew', 'Click spring screw', 'small', S[0], S[1], z[1] - 0.06, { asm: asm(15.1, 15.55, [0, 0, 4]), size: { len: 0.90 } });

  // ---- stem, winding and sliding pinions ----
  const rotY = new THREE.Matrix4().makeRotationY(PI / 2); // local z -> world x
  const along = (geo) => { const g = new MeshBuilder(); g.add(geo, rotY); return g.build(); };
  const stemSegs = [[0.22, 15.45, 15.95], [0.285, 15.95, 16.45], [0.27, 16.45, 17.42], [0.26, 17.42, 17.80], [0.40, 17.80, 18.50], [0.36, 18.50, 20.80]];
  const stemB = new MeshBuilder();
  stemB.add(arborGeometry(stemSegs));
  stemB.add(thread({ rMajor: 0.36, depth: 0.08, pitch: 0.17, z0: 20.8, z1: 22.9, tip: 0, surf: 5 }));
  const sq2 = 0.275;
  extrude([[[[-sq2, -sq2], [sq2, -sq2], [sq2, sq2], [-sq2, sq2]]]], 16.50, 17.38, { ct: 0.04, cb: 0.04, mb: stemB });
  const stemLocal = [...stemSegs.map(([r, a, b]) => ann(r, a, b)), ann(0.36, 20.8, 22.9)];
  reg.add({
    id: 'stem', name: 'Winding stem', material: 'hardened steel', finish: 'polished, threaded for the crown',
    group: 'stem', place: rotY.clone(), meshes: [mesh(stemB.build(), 'steel', 'mirror')], solids: stemLocal,
    asm: asm(15.25, 15.95, [9, 0, 0]), sound: 'stem', size: 1.5,
  });
  // winding pinion: face teeth towards the crown wheel, Breguet teeth outwards
  const wp = new MeshBuilder();
  const body = [circleLoop(0, 0, 0.88, 72), circleLoop(0, 0, 0.34, 32, true)];
  extrude([body], 15.95, 16.40, { ct: 0.04, cb: 0.04, mb: wp });
  const faceTeeth = windingFaceTeeth();
  for (const tl of faceTeeth) extrude([[tl]], 15.62, 15.96, { cb: 0.022, bottom: true, mb: wp });
  saw(wp, 16.40, 0.14, 0.36, 0.78, 14, 1);
  reg.add({
    id: 'winding.pinion', name: 'Winding pinion', material: 'hardened steel', finish: 'polished teeth',
    group: 'winding', place: rotY.clone(), meshes: [mesh(wp.build(), 'steel', 'straight')],
    solids: [ann(0.88, 15.95, 16.40, 0.34), ...faceTeeth.map((tl) => prism([tl], 15.62, 15.96))], asm: asm(13.25, 13.75, [0, 0, 5]), sound: 'small', size: 0.9,
  });
  const cl2 = new MeshBuilder();
  const sqh = [[-0.29, -0.29], [-0.29, 0.29], [0.29, 0.29], [0.29, -0.29]];
  extrude([[circleLoop(0, 0, 0.80, 72), sqh]], 16.56, 16.92, { ct: 0.04, cb: 0.04, mb: cl2 });
  extrude([[circleLoop(0, 0, 0.55, 56), sqh]], 16.92, 17.12, { mb: cl2 });
  extrude([[circleLoop(0, 0, 0.68, 72), sqh]], 17.12, 17.35, { ct: 0.04, cb: 0.04, mb: cl2 });
  saw(cl2, 16.56, 0.12, 0.40, 0.76, 14, -1);
  reg.add({
    id: 'clutch.pinion', name: 'Sliding (clutch) pinion', material: 'hardened steel', finish: 'polished, Breguet teeth',
    group: 'winding', place: rotY.clone(), meshes: [mesh(cl2.build(), 'steel', 'straight')],
    solids: [ann(0.80, 16.56, 16.92, 0.40), ann(0.55, 16.92, 17.12, 0.40), ann(0.68, 17.12, 17.35, 0.40)], asm: asm(13.40, 13.90, [0, 0, 5]), sound: 'small', size: 0.8,
  });
  // stem cock
  const cock = new MeshBuilder();
  const cockSolids = [];
  for (const s of [1, -1]) {
    const loop = ccw([[17.62, s * 0.52], [18.28, s * 0.52], [18.28, s * 1.39], [17.62, s * 1.39]]);
    extrude([[loop, circleLoop(17.94, s * 1.05, SCREW.small.tr, 20, true)]], 0.0, 0.86, { cb: 0.03, faceSurf: 0, mb: cock });
    cockSolids.push(prism([loop, circleLoop(17.94, s * 1.05, SCREW.small.tr, 20, true)], 0.0, 0.86));
  }
  const capLoop = [[17.62, -1.39], [18.28, -1.39], [18.28, 1.39], [17.62, 1.39]];
  const capHoles = [1, -1].map((s) => circleLoop(17.94, s * 1.05, SCREW.small.tr, 20, true));
  extrude([[capLoop, ...capHoles]], 0.86, 1.10, { ct: 0.08, mb: cock });
  cockSolids.push(prism([capLoop, ...capHoles], 0.86, 1.10));
  reg.add({
    id: 'stem.cock', name: 'Stem bearing cock', material: 'German silver', finish: 'straight grain, anglage',
    meshes: [mesh(cock.build(), 'ger', 'straight')], solids: cockSolids,
    holes: STEM_COCK_SCREWS.map(([x, y]) => ({ x, y, z0: 0, z1: 1.1, r: SCREW.small.tr, kind: 'screw' })),
    asm: asm(15.85, 16.25, [0, 0, 5]), sound: 'smallBridge', size: 1.5,
  });
  STEM_COCK_SCREWS.forEach(([x, y], i) => addScrew(reg, `stem.cockscrew${i + 1}`, `Stem cock screw ${i + 1}`, 'small', x, y, 1.10, { asm: asm(16.2 + i * 0.2, 16.7 + i * 0.2, [0, 0, 4]), size: { len: 1.45 } }));

  // ---- keyless works: setting lever, yoke, springs ----
  const flat = (id, name, sdf, box, z0, z1, t, extra = {}) => {
    const regs = contourSDF(sdf, box, 0.02, 0.0015);
    return reg.add({
      id, name, material: 'steel', finish: extra.finish || 'straight grain, polished anglage',
      meshes: [mesh(extrude(regs, z0, z1, { ct: 0.05 }), 'steel', extra.fin || 'straight')],
      solids: regs.map((r) => prism(r, z0, z1)), asm: t, sound: 'small', size: 1.5,
    });
  };
  const SL = SET_LEVER_PIV, YP = YOKE_PIV, YS = YOKE_SPRING_SCREW;
  flat('setting.lever', 'Setting lever', sdSub(
    sdSmoothUnion(0.18, sdCircle(SL[0], SL[1], 0.56), sdCapsule(SL, [17.50, -0.55], 0.30, 0.11), sdCapsule(SL, [16.25, -3.2], 0.32, 0.2)),
    sdCircle(SL[0], SL[1], SCREW.small.tr)), [14.5, -4.5, 19, 0.5], 0.21, 0.31, asm(13.20, 13.65, [0, 0, 5]));
  // pin of the setting lever riding in the stem groove
  addPin(reg, 'setting.lever.pin', 'Setting lever stud', 17.505, -0.44, 0.31, 0.50, 0.10, { asm: asm(13.20, 13.65, [0, 0, 5]) });
  flat('yoke', 'Yoke (clutch lever)', sdSub(
    sdSmoothUnion(0.35, sdCircle(YP[0], YP[1], 0.60), sdCapsule(YP, [16.0, -1.75], 0.30, 0.24), sdCapsule([16.0, -1.75], [17.02, -1.02], 0.24, 0.14)),
    sdCircle(YP[0], YP[1], SCREW.small.tr), sdCircle(SL[0], SL[1], 0.66)), [13, -4, 18.5, 0], 0.0, 0.20, asm(12.80, 13.30, [0, 0, 5]));
  addPin(reg, 'yoke.tongue', 'Yoke tongue (in clutch groove)', 17.02, -0.76, 0.20, 0.34, 0.07, { asm: asm(12.80, 13.30, [0, 0, 5]) });
  flat('yoke.spring', 'Yoke spring', sdSub(
    sdUnion(sdCircle(YS[0], YS[1], 0.5), sdArc3([13.05, -4.4], [13.9, -4.55], [14.75, -3.7], 0.11), sdCapsule([14.75, -3.7], [15.1, -2.95], 0.11, 0.09)),
    sdCircle(YS[0], YS[1], SCREW.small.tr)), [11.5, -6, 16.5, -2], 0.0, 0.16, asm(12.95, 13.45, [0, 0, 5]), { fin: 'mirror', finish: 'black polish' });
  const J = JUMPER_SCREWS;
  flat('setting.jumper', 'Setting lever jumper', sdSub(
    sdSmoothUnion(0.25, sdCircle(J[0][0], J[0][1], 0.48), sdCircle(J[1][0], J[1][1], 0.48), sdCapsule(J[0], J[1], 0.30), sdCapsule(J[0], [16.3, -3.55], 0.2, 0.1)),
    sdCircle(J[0][0], J[0][1], SCREW.small.tr), sdCircle(J[1][0], J[1][1], SCREW.small.tr)), [14, -6, 17.5, -2.8], 0.0, 0.20, asm(13.05, 13.55, [0, 0, 5]));
  addScrew(reg, 'setting.lever.screw', 'Setting lever screw', 'small', SL[0], SL[1], 0.31, { asm: asm(13.55, 14.0, [0, 0, 4]), size: { len: 0.96 } });
  addScrew(reg, 'yoke.screw', 'Yoke pivot screw', 'small', YP[0], YP[1], 0.20, { asm: asm(13.30, 13.75, [0, 0, 4]), size: { len: 0.85 } });
  addScrew(reg, 'yoke.spring.screw', 'Yoke spring screw', 'small', YS[0], YS[1], 0.16, { asm: asm(13.42, 13.87, [0, 0, 4]), size: { len: 0.8 } });
  J.forEach(([x, y], i) => addScrew(reg, `jumper.screw${i + 1}`, `Jumper screw ${i + 1}`, 'small', x, y, 0.20, { asm: asm(13.54 + i * 0.12, 14.0 + i * 0.12, [0, 0, 4]), size: { len: 0.80 } }));
}
function sdArc3(p0, p1, p2, w) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    pts.push([a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]]);
  }
  const caps = [];
  for (let i = 0; i < pts.length - 1; i++) caps.push(sdCapsule(pts[i], pts[i + 1], w));
  return sdUnion(...caps);
}
// Breguet saw teeth on a face (z = base, pointing along dir)
function saw(mb, base, h, r0, r1, n, dir) {
  for (let i = 0; i < n; i++) {
    const a0 = i * TAU2 / n, a1 = (i + 1) * TAU2 / n - 0.03;
    const P = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
    const tipZ = base + h * dir;
    const q = (p, nrm) => mb.v(p[0], p[1], p[2], nrm[0], nrm[1], nrm[2], 1);
    const am = (a0 + a1) / 2;
    const tang = [-Math.sin(am), Math.cos(am), 0];
    const slope = Math.atan2(h, (a1 - a0) * (r0 + r1) / 2);
    const ns = [-tang[0] * Math.sin(slope), -tang[1] * Math.sin(slope), dir * Math.cos(slope)];
    // inclined face
    const v0 = q(P(r0, a0, base), ns), v1 = q(P(r1, a0, base), ns), v2 = q(P(r1, a1, tipZ), ns), v3 = q(P(r0, a1, tipZ), ns);
    if (dir > 0) mb.quad(v0, v1, v2, v3); else mb.quad(v0, v3, v2, v1);
    // steep face
    const nf = [tang[0], tang[1], 0];
    const w0 = q(P(r0, a1, tipZ), nf), w1 = q(P(r1, a1, tipZ), nf), w2 = q(P(r1, a1, base), nf), w3 = q(P(r0, a1, base), nf);
    if (dir > 0) mb.quad(w0, w1, w2, w3); else mb.quad(w0, w3, w2, w1);
    // outer flank
    const no = [Math.cos(am), Math.sin(am), 0];
    const o0 = q(P(r1, a0, base), no), o1 = q(P(r1, a1, base), no), o2 = q(P(r1, a1, tipZ), no);
    if (dir > 0) mb.tri(o0, o1, o2); else mb.tri(o0, o2, o1);
  }
}
