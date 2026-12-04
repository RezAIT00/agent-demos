// ---- parts_dial.js : dial furniture, hands, case, crystal, crown and strap ----
import * as THREE from 'three';
import { PI, TAU2, DEG, polar, clamp, smooth, mulberry32 } from './math.js';
import * as L from './layout.js';
import { circleLoop, contourSDF, sdCircle, sdCapsule, sdSub, ccw, cw, dedupe } from './poly.js';
import { MeshBuilder, extrude, revolve, tube, cap, thread } from './geometry.js';
import { M, mesh, ann, prism, asm, screwGeometry } from './parts_common.js';

const STRAP_Y = 24.2, STRAP_Z = -0.4;

// flat-shaded triangle helper
function face(mb, pts, surf) {
  const [a, b, c] = pts;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
  const ids = pts.map((p) => mb.v(p[0], p[1], p[2], n[0], n[1], n[2], surf));
  for (let i = 1; i + 1 < ids.length; i++) mb.tri(ids[0], ids[i], ids[i + 1]);
}

// faceted applied hour marker, long axis along +Y, seated on z = 0
export function indexGeometry(len, w, h) {
  const mb = new MeshBuilder();
  const hl = len / 2, hw = w / 2, z1 = h * 0.52, k = w * 0.5;
  const B = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]];
  for (let i = 0; i < 4; i++) {
    const a = B[i], b = B[(i + 1) % 4];
    face(mb, [[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], z1], [a[0], a[1], z1]], 1);
  }
  const r0 = [0, -hl + k, h], r1 = [0, hl - k, h];
  face(mb, [[hw, -hl, z1], [hw, hl, z1], r1, r0], 1);
  face(mb, [[-hw, hl, z1], [-hw, -hl, z1], r0, r1], 0);
  face(mb, [[-hw, -hl, z1], [hw, -hl, z1], r0], 1);
  face(mb, [[hw, hl, z1], [-hw, hl, z1], r1], 1);
  return mb.build();
}

// two-facet (ridged) hand pointing to +Y; z from 0 to h
export function handGeometry({ length, tail, width, hubR, boreR, h }) {
  const mb = new MeshBuilder();
  const z0 = 0, ze = h * 0.45, zr = h;
  const prof = [[hubR * 0.8, width], [length * 0.16, width * 1.04], [length * 0.62, width * 0.72], [length * 0.93, width * 0.34], [length, 0.015]];
  const side = (list, dir) => {
    for (let i = 0; i + 1 < list.length; i++) {
      const [y0, w0] = list[i], [y1, w1] = list[i + 1];
      const a = [-w0 / 2, y0 * dir], b = [w0 / 2, y0 * dir], c = [w1 / 2, y1 * dir], d = [-w1 / 2, y1 * dir];
      const m0 = [0, y0 * dir, zr], m1 = [0, y1 * dir, zr];
      const P = (p, z) => [p[0], p[1], z];
      const flip = (pts) => (dir > 0 ? pts : pts.slice().reverse());
      face(mb, flip([P(b, ze), P(c, ze), m1, m0]), 1);
      face(mb, flip([m0, m1, P(d, ze), P(a, ze)]), 0);
      face(mb, flip([P(b, z0), P(c, z0), P(c, ze), P(b, ze)]), 2);
      face(mb, flip([P(d, z0), P(a, z0), P(a, ze), P(d, ze)]), 2);
      face(mb, flip([P(a, z0), P(d, z0), P(c, z0), P(b, z0)]), 3);
    }
  };
  side(prof, 1);
  side([[hubR * 0.8, width * 0.8], [tail * 0.66, width * 0.95], [tail * 0.86, width * 1.9], [tail, width * 1.5]], -1);
  face(mb, [[-width * 0.75, -tail, ze], [width * 0.75, -tail, ze], [0, -tail, zr]], 1);
  face(mb, [[-width * 0.75, -tail, 0], [width * 0.75, -tail, 0], [width * 0.75, -tail, ze], [-width * 0.75, -tail, ze]], 2);
  extrude([[circleLoop(0, 0, hubR, 96), circleLoop(0, 0, boreR, 48, true)]], 0, h, { ct: Math.min(0.09, h * 0.6), mb });
  return mb.build();
}

export function buildDialCase(reg) {
  const T = L.TOURB, zd = L.Z.dial;
  const dialAsm = [52.0, 53.05];
  const fromD = [0, 0, 12];
  const rideD = () => ({ t0: dialAsm[0], t1: dialAsm[1], from: fromD, riding: true });

  // ---- dial -----------------------------------------------------------------
  const dialRegion = [circleLoop(0, 0, L.DIAL_R, 720), circleLoop(T[0], T[1], L.APERTURE_R, 420, true), circleLoop(0, 0, 0.95, 96, true)];
  {
    const mb = new MeshBuilder();
    extrude([dialRegion], zd[0], zd[1], { ct: 0.10, cb: 0.04, mb });
    reg.add({
      id: 'dial', name: 'Dial with tourbillon aperture', material: 'silvered German silver', finish: 'fine sunray, polished aperture bevel',
      meshes: [mesh(mb.build(), 'dial', 'dial')], solids: [prism(dialRegion, zd[0], zd[1])],
      asm: asm(dialAsm[0], dialAsm[1], fromD), sound: 'dial', size: 17,
    });
  }
  const DIAL_FEET = [[-8.25, 14.3], [-15.5, -5.6], [15.5, -5.6]];
  DIAL_FEET.forEach(([x, y], i) => {
    reg.add({
      id: `dial.foot${i + 1}`, name: `Dial foot ${i + 1}`, material: 'copper alloy', finish: 'turned',
      place: M(x, y, 0), meshes: [mesh(revolve([[0, -0.98, 0], [0.28, -0.98, 0], [0.34, -0.9, 1], [0.34, zd[0], 5], [0, zd[0], 0]], { seg: 32 }), 'gilt', 'mirror')],
      solids: [ann(0.34, -0.98, zd[0])], asm: rideD(), sound: 'none', size: 0.3,
    });
    // radial clamp screw in the edge of the main plate
    const a = Math.atan2(y, x), r = Math.hypot(x, y);
    const len = L.PLATE_R - 0.16 - r - 0.36;
    const g = screwGeometry({ hr: 0.30, hh: 0.14, tr: 0.18, len, pitch: 0.12, hand: 1 });
    const zax = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), xax = new THREE.Vector3(0, 0, 1);
    const yax = new THREE.Vector3().crossVectors(zax, xax);
    const place = new THREE.Matrix4().makeBasis(xax, yax, zax);
    place.setPosition(Math.cos(a) * (L.PLATE_R - 0.16), Math.sin(a) * (L.PLATE_R - 0.16), -0.5);
    reg.add({
      id: `dial.footscrew${i + 1}`, name: `Dial foot screw ${i + 1}`, material: 'steel', finish: 'slotted', place,
      meshes: [mesh(g, 'steel', 'mirror')], solids: [], radialHole: { into: 'plate', len, r: 0.18 },
      asm: { t0: dialAsm[1] + 0.02 + i * 0.08, t1: dialAsm[1] + 0.34 + i * 0.08, from: [0, 0, 2.4], local: true, screw: { pitch: 0.12, len, hand: 1 } },
      sound: 'screwTiny', size: 0.3,
    });
  });

  // ---- aperture ring with the seconds scale ---------------------------------
  reg.add({
    id: 'dial.aperturering', name: 'Aperture seconds ring', material: '18k gold', finish: 'satin face, polished bevels',
    meshes: [mesh(revolve([[8.05, zd[1], 2], [8.05, 5.07, 2], [7.98, 5.12, 1], [7.45, 5.12, 0], [7.38, 5.07, 1], [7.38, zd[1], 2]], { cx: T[0], cy: T[1], seg: 360, sharp: 30 * DEG }), 'gold', 'circular')],
    solids: [ann(8.05, zd[1], 5.12, 7.38, T[0], T[1])], asm: rideD(), sound: 'none', size: 8,
  });
  for (let s = 0; s < 60; s++) {
    const five = s % 5 === 0;
    const a = PI / 2 - s * 6 * DEG;
    const r0 = five ? 7.52 : 7.62, r1 = five ? 7.93 : 7.88, w = five ? 0.11 : 0.055;
    const g = extrude([[[[-w / 2, r0], [w / 2, r0], [w / 2, r1], [-w / 2, r1]]]], 0, 0.05, { ct: 0.022, bottom: false });
    reg.add({
      id: `dial.sec${s}`, name: `Applied seconds marker ${s}`, material: five ? 'heat-blued steel' : 'rhodium-plated steel', finish: 'polished',
      place: M(T[0], T[1], 5.12, a - PI / 2), meshes: [mesh(g, five ? 'blued' : 'steel', 'mirror')],
      solids: [], asm: rideD(), sound: 'none', size: 0.1,
    });
  }
  // ---- applied hour indices ---------------------------------------------------
  const hourAt = (h) => PI / 2 - h * 30 * DEG;
  const ig = indexGeometry(2.6, 0.55, 0.28);
  const igS = indexGeometry(2.6, 0.40, 0.26);
  for (const h of [12, 1, 2, 3, 4, 8, 9, 10, 11]) {
    const a = hourAt(h % 12);
    const offs = h === 12 ? [-0.34, 0.34] : [0];
    offs.forEach((o, k) => {
      const x = 14.9 * Math.cos(a) - Math.sin(a) * o, y = 14.9 * Math.sin(a) + Math.cos(a) * o;
      reg.add({
        id: `dial.index${h}${offs.length > 1 ? (k ? 'b' : 'a') : ''}`, name: `Applied index ${h} o'clock`, material: '18k gold', finish: 'diamond-cut facets',
        place: M(x, y, zd[1], a - PI / 2), meshes: [mesh(h === 12 ? igS : ig, 'gold', 'mirror')],
        solids: [], asm: rideD(), sound: 'none', size: 1,
      });
    });
  }
  // ---- minute track (applied beads) ---------------------------------------------
  const bead = revolve([[0.13, 0, 0], [0.115, 0.045, 1], [0.07, 0.078, 0], [0, 0.09, 0]], { seg: 24, sharp: 60 * DEG });
  for (let m = 0; m < 60; m++) {
    const a = PI / 2 - m * 6 * DEG;
    const [x, y] = polar(17.05, a);
    if (Math.hypot(x - T[0], y - T[1]) < 8.25) continue;
    reg.add({
      id: `dial.min${m}`, name: `Minute track bead ${m}`, material: 'rhodium-plated steel', finish: 'polished',
      place: M(x, y, zd[1]), meshes: [mesh(bead, 'steel', 'mirror')], solids: [], asm: rideD(), sound: 'none', size: 0.1,
    });
  }

  // ---- hands ------------------------------------------------------------------
  const zh = L.Z.hourHand, zm = L.Z.minuteHand;
  reg.add({
    id: 'hand.hour', name: 'Hour hand', material: 'heat-blued steel', finish: 'two-facet, mirror polish', group: 'hour',
    place: M(0, 0, zh[0]), meshes: [mesh(handGeometry({ length: 8.9, tail: 2.1, width: 0.78, hubR: 0.95, boreR: 0.40, h: zh[1] - zh[0] }), 'blued', 'mirror')],
    solids: [ann(0.95, 0, zh[1] - zh[0], 0.40)], asm: asm(53.30, 53.80, [0, 0, 8]), sound: 'hand', size: 2,
  });
  reg.add({
    id: 'hand.minute', name: 'Minute hand', material: 'heat-blued steel', finish: 'two-facet, mirror polish', group: 'cannon',
    place: M(0, 0, zm[0]), meshes: [mesh(handGeometry({ length: 13.2, tail: 2.7, width: 0.60, hubR: 0.72, boreR: 0.25, h: zm[1] - zm[0] }), 'blued', 'mirror')],
    solids: [ann(0.72, 0, zm[1] - zm[0], 0.25)], asm: asm(53.70, 54.25, [0, 0, 8]), sound: 'hand', size: 3,
  });
  reg.add({
    id: 'hand.cap', name: 'Cannon tube cap', material: '18k gold', finish: 'polished dome', group: 'cannon',
    meshes: [mesh(revolve([[0.25, 6.01, 0], [0.38, 6.01, 0], [0.37, 6.07, 1], [0.27, 6.13, 5], [0, 6.16, 5]], { seg: 48, sharp: 50 * DEG }), 'gold', 'mirror')],
    solids: [ann(0.38, 6.01, 6.16)], asm: asm(54.05, 54.4, [0, 0, 6]), sound: 'tick', size: 0.4,
  });

  // ---- case -----------------------------------------------------------------
  reg.add({
    id: 'case.back', name: 'Case back', material: 'rose gold', finish: 'brushed, polished bevel',
    meshes: [mesh(revolve([[0, -5.4, 3], [19.9, -5.4, 3], [20.6, -4.9, 1], [20.9, -3.1, 0], [20.8, -3.0, 1], [18.65, -3.0, 2], [18.55, -3.12, 1], [18.55, -3.9, 2], [17.7, -4.4, 3], [0, -4.4, 3]], { seg: 420, sharp: 30 * DEG }), 'casegold', 'straight')],
    solids: [ann(20.9, -5.4, -4.4), ann(20.9, -4.4, -3.0, 18.55)], size: 20,
  });
  reg.add({
    id: 'case.casingring', name: 'Casing ring', material: 'brass', finish: 'circular graining',
    meshes: [mesh(revolve([[18.59, -3.0, 2], [18.59, -0.04, 2], [18.55, 0.0, 1], [18.45, 0.0, 0], [18.41, -0.04, 1], [18.41, -3.0, 2], [18.59, -3.0, 3]], { seg: 480 }), 'gilt', 'circular')],
    solids: [ann(18.59, -3.0, 0.0, 18.41)], asm: asm(54.05, 54.7, [0, 0, 13]), sound: 'smallBridge', size: 18,
  });
  const caseT = [54.45, 55.60], caseFrom = [0, 0, 22];
  const rideCase = () => ({ t0: caseT[0], t1: caseT[1], from: caseFrom, riding: true });
  {
    const mb = new MeshBuilder();
    revolve([[18.62, -3.0, 2], [20.75, -3.0, 3], [20.95, -2.8, 1], [21.40, -0.6, 0], [21.45, 1.6, 0], [21.30, 4.3, 0], [21.10, 5.3, 1], [20.95, 5.9, 1], [18.9, 5.9, 3], [18.62, 5.75, 1], [18.62, -3.0, 2]], { mb, seg: 480, sharp: 24 * DEG });
    // four lugs: side profile in (y,z), thickness along x
    const prof = [[15.2, -2.7], [21.5, -2.75], [24.6, -2.45], [26.2, -1.95], [26.75, -1.15], [26.5, -0.1], [25.4, 1.05], [23.4, 2.45], [20.8, 3.7], [17.8, 4.55], [15.2, 4.9]];
    const smoothLoop = [];
    for (let i = 0; i < prof.length; i++) {
      const a = prof[i], b = prof[(i + 1) % prof.length];
      const steps = i === prof.length - 1 ? 1 : 6;
      for (let k = 0; k < steps; k++) smoothLoop.push([a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps]);
    }
    for (const sy of [1, -1]) {
      for (const sx of [1, -1]) {
        const loop = ccw(smoothLoop.map(([y, z]) => [y * sy, z]));
        const lug = new MeshBuilder();
        extrude([[loop]], 11.35, 13.75, { ct: 0.55, cb: 0.28, faceSurf: 1, wallSurf: 0, bevelSurf: 1, bottomSurf: 0, mb: lug });
        const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
        if (sx < 0) {
          const mir = new THREE.Matrix4().makeScale(-1, 1, 1);
          mb.add(lug.build(), mir.multiply(basis));
        } else mb.add(lug.build(), basis);
      }
    }
    reg.add({
      id: 'case.middle', name: 'Case middle with lugs', material: 'rose gold', finish: 'brushed flanks, polished chamfers',
      meshes: [mesh(mb.build(), 'casegold', 'straight')],
      solids: [{ ...ann(21.45, -3.0, 5.9, 18.62), cutX: { y: 0, z: L.STEM_Z, r: 1.05 } }],
      asm: asm(caseT[0], caseT[1], caseFrom), sound: 'case', size: 21,
    });
  }
  reg.add({
    id: 'case.bezel', name: 'Bezel', material: 'rose gold', finish: 'mirror polished',
    meshes: [mesh(revolve([[18.85, 5.9, 3], [21.0, 5.9, 3], [21.15, 6.08, 1], [21.0, 6.45, 5], [20.55, 6.95, 5], [19.95, 7.30, 5], [19.35, 7.40, 5], [19.14, 7.30, 1], [19.12, 6.4, 2], [18.85, 6.4, 3], [18.85, 5.9, 2]], { seg: 480, sharp: 26 * DEG }), 'casegold', 'mirror')],
    solids: [ann(21.15, 5.9, 6.4, 18.85), ann(21.15, 6.4, 7.40, 19.12)], asm: rideCase(), sound: 'none', size: 20,
  });
  reg.add({
    id: 'case.gasket', name: 'Crystal gasket', material: 'polymer', finish: 'matte',
    meshes: [mesh(revolve([[19.01, 6.4, 3], [19.115, 6.4, 3], [19.115, 7.02, 2], [19.07, 7.06, 0], [19.01, 7.02, 0], [19.01, 6.4, 2]], { seg: 480 }), 'gasket', 'frost')],
    solids: [ann(19.115, 6.4, 7.0, 19.01)], asm: asm(55.35, 55.7, [0, 0, 8]), sound: 'tick', size: 19,
  });
  {
    const prof = [[0, 6.98, 0], [9.0, 6.88, 0], [15.0, 6.66, 0], [18.2, 6.4, 0], [18.85, 6.4, 1], [19.0, 6.55, 1], [19.0, 7.0, 2], [18.7, 7.22, 1], [16.5, 7.5, 0], [12.5, 7.78, 0], [7.0, 7.96, 0], [0, 8.04, 0]];
    reg.add({
      id: 'case.crystal', name: 'Domed sapphire crystal', material: 'synthetic sapphire', finish: 'polished, anti-reflective',
      meshes: [mesh(revolve(prof, { seg: 360, sharp: 24 * DEG }), 'sapphire', 'mirror')], glass: true,
      solids: [ann(19.0, 6.4, 7.0, 18.2), ann(18.2, 7.0, 8.04)], asm: asm(55.62, 56.25, [0, 0, 10]), sound: 'crystal', size: 19,
    });
  }
  const rotY = new THREE.Matrix4().makeRotationY(PI / 2);
  {
    const mb = new MeshBuilder();
    revolve([[0.44, 18.62, 3], [1.0, 18.62, 3], [1.0, 21.45, 2], [1.12, 21.52, 1], [1.12, 21.9, 5], [1.0, 22.0, 1], [0.46, 22.0, 0], [0.44, 21.9, 1], [0.44, 18.62, 2]], { mb, seg: 64 });
    const p = new MeshBuilder(); p.add(mb.build(), rotY);
    reg.add({
      id: 'case.crowntube', name: 'Crown tube', material: 'steel', finish: 'polished', place: M(0, 0, L.STEM_Z),
      meshes: [mesh(p.build(), 'steel', 'mirror')], solids: [], asm: rideCase(), sound: 'none', size: 1,
    });
  }
  {
    // knurled winding crown, screwed on the stem
    const flutes = 30, outline = [];
    for (let i = 0; i < flutes * 12; i++) {
      const a = i / (flutes * 12) * TAU2;
      const u = (i % 12) / 12;
      const r = 2.85 - 0.30 * Math.pow(Math.max(0, Math.cos((u - 0.5) * TAU2)), 1.5);
      outline.push(polar(r, a));
    }
    const mb = new MeshBuilder();
    extrude([[outline, circleLoop(0, 0, 1.2, 48, true)]], 22.15, 24.2, { ct: 0.16, cb: 0.16, wallSurf: 1, mb });
    revolve([[2.45, 24.2, 3], [2.45, 24.45, 2], [2.2, 24.75, 1], [1.5, 24.95, 5], [0.7, 25.04, 5], [0, 25.07, 5]], { mb, seg: 96, sharp: 40 * DEG });
    revolve([[0.36, 22.15, 3], [1.2, 22.15, 2], [1.2, 22.15, 2]], { mb, seg: 48 });
    revolve([[1.2, 23.1, 3], [0.36, 23.1, 3]], { mb, seg: 48 });
    reg.add({
      id: 'case.crown', name: 'Knurled winding crown', material: 'rose gold', finish: 'fluted, polished cabochon face', group: 'stem',
      place: rotY.clone(), meshes: [mesh(mb.build(), 'casegold', 'mirror')], solids: [ann(2.85, 23.1, 25.0)],
      asm: { t0: 56.15, t1: 56.85, from: [11, 0, 0] }, sound: 'crown', size: 3,
    });
  }
  // ---- strap, spring bars, keepers, buckle ----------------------------------------
  const strapT = [56.45, 57.75];
  const sFrom = (k) => [0, 0, 16 + k];
  const strap = makeStrapPaths();
  for (const [key, dir, label] of [['a', 1, '12 o\'clock'], ['b', -1, '6 o\'clock']]) {
    const P = strap[key];
    const tIn = [strapT[0] + (key === 'a' ? 0 : 0.18), strapT[1] - (key === 'a' ? 0.18 : 0)];
    const ride = () => ({ t0: tIn[0], t1: tIn[1], from: sFrom(0), riding: true });
    const leather = strapGeometry(P, key === 'b');
    const stitches = stitchGeometry(P, key === 'b');
    reg.add({
      id: `strap.${key}`, name: `Leather strap, ${label} half`, material: 'alligator-grain calf leather, linen stitching', finish: 'pebbled grain, saddle stitch',
      meshes: [mesh(leather, 'leather', 'leather'), mesh(stitches, 'thread', 'plain')], solids: [], asm: asm(tIn[0], tIn[1], sFrom(0)), sound: 'strap', size: 12,
    });
    const bar = revolve([[0, -11.65, 0], [0.35, -11.65, 0], [0.42, -11.55, 1], [0.42, -11.0, 5], [0.72, -10.9, 1], [0.72, 10.9, 5], [0.42, 11.0, 1], [0.42, 11.55, 5], [0.35, 11.65, 1], [0, 11.65, 0]], { seg: 24 });
    const bm = new MeshBuilder(); bm.add(bar, rotY);
    reg.add({
      id: `strap.springbar.${key}`, name: `Spring bar, ${label}`, material: 'steel', finish: 'polished', place: M(0, dir * STRAP_Y, STRAP_Z),
      meshes: [mesh(bm.build(), 'steel', 'mirror')], solids: [], asm: ride(), sound: 'none', size: 1,
    });
  }
  // keepers on the 12 o'clock half
  const A = strap.a;
  [0.62, 0.78].forEach((u, i) => {
    const s = A.at(u);
    const g = keeperGeometry(s.w + 1.0, s.t + 1.3, 3.2);
    const place = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, s.tan[0], s.tan[1]), new THREE.Vector3(0, -s.tan[1], s.tan[0]));
    place.setPosition(0, s.y, s.z);
    reg.add({
      id: `strap.keeper${i + 1}`, name: `Strap keeper ${i + 1}`, material: 'calf leather', finish: 'pebbled grain', place,
      meshes: [mesh(g, 'leather', 'leather')], solids: [], asm: { t0: strapT[0], t1: strapT[1] - 0.18, from: sFrom(0), riding: true }, sound: 'none', size: 3,
    });
  });
  const end = A.at(1);
  const ey = end.y, ez = end.z;
  const bRide = () => ({ t0: strapT[0], t1: strapT[1] - 0.18, from: sFrom(0), riding: true });
  {
    // buckle frame
    const pts = [];
    const W = 12.2, y0 = ey + 0.4, y1 = ey + 8.6, r = 2.4;
    const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 14; i++) { const a = a0 + (a1 - a0) * i / 14; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), ez + 0.4]); } };
    pts.push([-W, y0, ez + 0.4]);
    arc(-W + r, y1 - r, PI, PI / 2);
    arc(W - r, y1 - r, PI / 2, 0);
    pts.push([W, y0, ez + 0.4]);
    reg.add({
      id: 'strap.buckle', name: 'Pin buckle frame', material: 'rose gold', finish: 'polished',
      meshes: [mesh(tube(pts, 1.05, 20, 5), 'casegold', 'mirror')], solids: [], asm: bRide(), sound: 'none', size: 8,
    });
    const bar = revolve([[0, -12.6, 0], [0.5, -12.6, 0], [0.7, -12.4, 1], [0.7, 12.4, 5], [0.5, 12.6, 1], [0, 12.6, 0]], { seg: 24 });
    const bm = new MeshBuilder(); bm.add(bar, rotY);
    reg.add({
      id: 'strap.buckle.bar', name: 'Buckle bar', material: 'steel', finish: 'polished', place: M(0, y0 + 0.2, ez + 0.4),
      meshes: [mesh(bm.build(), 'steel', 'mirror')], solids: [], asm: bRide(), sound: 'none', size: 1,
    });
    const tp = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; tp.push([0, y0 + 0.2 + u * 9.2, ez + 0.4 + 1.5 * Math.sin(u * PI) + 0.9 * u]); }
    reg.add({
      id: 'strap.buckle.tongue', name: 'Buckle tongue', material: 'rose gold', finish: 'polished',
      meshes: [mesh(tube(tp, (u) => 0.72 - 0.2 * u, 16, 5), 'casegold', 'mirror')], solids: [], asm: bRide(), sound: 'none', size: 4,
    });
  }
}

// ---- strap geometry -------------------------------------------------------------
export function makeStrapPaths() {
  const floor = L.SURFACE_Z;
  const make = (dir, length) => {
    const at = (u) => {
      const d = u * length;
      const t = 3.6 - 1.3 * smooth(clamp(d / 30, 0, 1));
      const w = 21.6 - 2.6 * u;
      const zFloor = floor + t / 2 + 0.05;
      const k = smooth(clamp(d / 15, 0, 1));
      const z = STRAP_Z + (zFloor - STRAP_Z) * k;
      const y = dir * (STRAP_Y + d);
      const e = 0.02;
      const zz = (dd) => STRAP_Z + (floor + (3.6 - 1.3 * smooth(clamp(dd / 30, 0, 1))) / 2 + 0.05 - STRAP_Z) * smooth(clamp(dd / 15, 0, 1));
      const slope = (zz(d + e) - zz(Math.max(0, d - e))) / (d > e ? 2 * e : e + d);
      const l = Math.hypot(1, slope);
      return { y, z, w, t, d, tan: [dir / l, slope / l] };
    };
    return { dir, length, at };
  };
  return { a: make(1, 40), b: make(-1, 58) };
}
function section(w, t, n = 56) {
  // closed rounded section: padded top, flatter underside
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU2;
    const c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.42) * w / 2;
    const z = Math.sign(s) * Math.pow(Math.abs(s), s > 0 ? 0.75 : 0.35) * t / 2;
    pts.push([x, z]);
  }
  return pts;
}
function strapGeometry(P, pointed) {
  const mb = new MeshBuilder();
  const N = 150, n = 72;
  const rows = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const s = P.at(u);
    let w = s.w, t = s.t;
    if (pointed) { const k = clamp((u - 0.91) / 0.09, 0, 1); w *= 1 - 0.82 * k * k; t *= 1 - 0.3 * k * k; }
    const sec = section(w, t, n);
    const ny = -s.tan[1] * P.dir, nz = s.tan[0] * P.dir;
    rows.push(sec.map(([x, h]) => [x, s.y + ny * h, s.z + nz * h]));
  }
  const nrm = rows.map((row, i) => row.map((p, j) => {
    const a = rows[Math.min(N, i + 1)][j], b = rows[Math.max(0, i - 1)][j];
    const c = row[(j + 1) % n], d = row[(j + n - 1) % n];
    const U = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], V = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let m = [V[1] * U[2] - V[2] * U[1], V[2] * U[0] - V[0] * U[2], V[0] * U[1] - V[1] * U[0]];
    if (P.dir < 0) m = m.map((q) => -q);
    const l = Math.hypot(...m) || 1;
    return m.map((q) => q / l);
  }));
  const ids = rows.map((row, i) => row.map((p, j) => mb.v(p[0], p[1], p[2], nrm[i][j][0], nrm[i][j][1], nrm[i][j][2], 0)));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < n; j++) {
      const a = ids[i][j], b = ids[i][(j + 1) % n], c = ids[i + 1][(j + 1) % n], d = ids[i + 1][j];
      if (P.dir > 0) mb.quad(a, d, c, b); else mb.quad(a, b, c, d);
    }
  }
  for (const i of [0, N]) {
    const row = rows[i];
    const outward = (i === N ? 1 : -1) * P.dir;
    const cx = row.reduce((a, p) => a + p[0], 0) / n, cy = row.reduce((a, p) => a + p[1], 0) / n, cz = row.reduce((a, p) => a + p[2], 0) / n;
    const c = mb.v(cx, cy, cz, 0, outward, 0, 2);
    const ring = row.map((p) => mb.v(p[0], p[1], p[2], 0, outward, 0, 2));
    for (let j = 0; j < n; j++) mb.tri(c, ring[j], ring[(j + 1) % n]);
  }
  // adjustment holes (shown as dark eyelets) on the tail half
  if (pointed) {
    for (let k = 0; k < 7; k++) {
      const s = P.at(0.50 + k * 0.058);
      revolve([[1.15, s.z + s.t / 2 - 0.05, 2], [1.05, s.z + s.t / 2 + 0.09, 1], [0.8, s.z + s.t / 2 + 0.06, 3], [0, s.z + s.t / 2 - 0.02, 3]], { cx: 0, cy: s.y, mb, seg: 24 });
    }
  }
  return mb.build();
}
function stitchGeometry(P, pointed) {
  const mb = new MeshBuilder();
  const rnd = mulberry32(pointed ? 91 : 17);
  const step = 2.0;
  for (const side of [-1, 1]) {
    for (let d = 2.2; d < P.length - (pointed ? 6 : 1.5); d += step) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const u = (d + (k / 6) * step * 0.68) / P.length;
        const s = P.at(u);
        let w = s.w;
        if (pointed) { const q = clamp((u - 0.91) / 0.09, 0, 1); w *= 1 - 0.82 * q * q; }
        const x = side * (w / 2 - 1.55) + (k / 6 - 0.5) * 0.28 + (rnd() - 0.5) * 0.02;
        const frac = Math.min(1, Math.abs(x) / (w / 2));
        const top = Math.pow(Math.max(0, 1 - Math.pow(frac, 1 / 0.42 * 1)), 0.375) * s.t / 2;
        const h = Math.max(top, s.t * 0.36) - 0.02 + 0.13 * Math.sin(PI * k / 6);
        const ny = -s.tan[1] * P.dir, nz = s.tan[0] * P.dir;
        pts.push([x, s.y + ny * h, s.z + nz * h]);
      }
      mb.add(tube(pts, (u) => 0.17 * (0.55 + 0.45 * Math.sin(PI * clamp(u, 0.06, 0.94))), 8, 0));
    }
  }
  return mb.build();
}
function keeperGeometry(w, t, len) {
  const mb = new MeshBuilder();
  const loopR = (hw, ht, r) => {
    const out = [];
    const c = [[hw - r, ht - r, 0], [-hw + r, ht - r, PI / 2], [-hw + r, -ht + r, PI], [hw - r, -ht + r, PI * 1.5]];
    for (const [x, y, a0] of c) for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * PI / 2; out.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
    return out;
  };
  const outer = loopR(w / 2 + 0.55, t / 2 + 0.55, 1.4);
  const inner = cw(loopR(w / 2 - 0.35, t / 2 - 0.15, 0.9));
  extrude([[ccw(outer), inner]], -len / 2, len / 2, { ct: 0.24, cb: 0.24, faceSurf: 0, wallSurf: 0, bevelSurf: 0, bottomSurf: 0, mb });
  // extrude axis (local z) -> strap direction (local y), section height -> z
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0));
  const out = new MeshBuilder(); out.add(mb.build(), basis);
  return out.build();
}
