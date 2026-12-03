// The opening macro: seam groove and hardware on the hull, and WLD-07, the welding
// drone whose torch ends exactly at anchors.weld. Local frame: +X along the seam,
// +Y out of the hull, +Z down-slope (toward the lens). The arc, sparks and bead are
// Film's; nothing here glows at the torch tip.
import * as THREE from 'three';
import { Kit, G, mesh } from './kit.js';
import { trs, V, clamp, smooth, easeInOut, makeRng, basis } from './util.js';
import { frame } from './loft.js';
import { WELD, createDecals } from './hull.js';
import { WARM, COOL, CYAN } from './materials.js';

const X = V(1, 0, 0);
const Y = V(0, 1, 0);

export const weldFrame = () => frame(WELD.x, WELD.k, WELD.u, WELD.side, WELD.h);

// torch position along the seam, metres from the anchor's home
export const torchTravel = (t) => -0.12 + 0.036 * clamp(t, 0, 7);

function tube(parent, points, radius, material, segments = 48, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (Array.isArray(p) ? V(...p) : p)));
  return mesh(new THREE.TubeGeometry(curve, segments, radius, radial), material, parent);
}

// Hex-head fastener with washer.
function bolt(kit, M, x, z, s = 1, turn = 0) {
  kit.add(G.cyl(24), M.chrome, trs([x, 0.004 * s, z], [0.043 * s, 0.008 * s, 0.043 * s]));
  kit.add(G.cyl(6), M.bolt, trs([x, 0.022 * s, z], [0.03 * s, 0.03 * s, 0.03 * s], [0, turn, 0]));
  kit.add(G.cyl(12), M.black, trs([x, 0.038 * s, z], [0.011 * s, 0.004 * s, 0.011 * s]));
}

export function createWeld({ materials: M0, atlas, seed, root, ship, uniforms }) {
  const r = makeRng(seed, 'weld');
  const S = M0.surface;
  const M = {
    ...M0,
    chrome: S({ color: 0xc9ccd0, metalness: 1, roughness: 0.22, tile: 1.6, micro: 0.34, local: true, grime: 0.35, bump: 0.1, microBump: 0.3 }),
    bolt: S({ color: 0x8e9196, metalness: 0.95, roughness: 0.34, tile: 1.4, micro: 0.3, local: true, bump: 0.15 }),
    black: S({ color: 0x14161a, metalness: 0.6, roughness: 0.5, tile: 1.4, micro: 0.4, local: true }),
    ground: S({ color: 0x7e7c78, metalness: 0.8, roughness: 0.62, tile: 90, micro: 0.45, grime: 0.7, albedo: 0.7, bump: 0.05, microBump: 0.3, roughVar: 0.15 }),
    groove: S({ color: 0x1c1612, metalness: 0.7, roughness: 0.6, tile: 60, micro: 0.4, grime: 1.1, bump: 0.05 }),
    ceramic: S({ color: 0xd9cbb0, metalness: 0.05, roughness: 0.52, tile: 1.2, micro: 0.22, local: true, grime: 0.7, bump: 0.1, microBump: 0.25 }),
    brass: S({ color: 0xc8963f, metalness: 1, roughness: 0.3, tile: 1.2, micro: 0.25, local: true }),
    scorched: S({ color: 0x5a4334, metalness: 0.9, roughness: 0.38, tile: 1, micro: 0.2, local: true, grime: 1.2 }),
    shell: S({ color: 0xd99d22, metalness: 0.38, roughness: 0.38, tile: 3, micro: 0.55, local: true, grime: 1 }),
    body: S({ color: 0x33383f, metalness: 0.8, roughness: 0.4, tile: 2.4, micro: 0.45, local: true }),
    plate: S({ color: 0x9298a0, metalness: 0.55, roughness: 0.42, tile: 5, micro: 0.8 }),
    dog: S({ color: 0xa95a24, metalness: 0.55, roughness: 0.42, tile: 1.3, micro: 0.28, grime: 1.5, bump: 0.35, microBump: 0.6, roughVar: 0.5 }),
    dogDark: S({ color: 0x5d3a22, metalness: 0.8, roughness: 0.36, tile: 1.1, micro: 0.25, grime: 1.2 }),
  };

  const base = weldFrame();
  const patch = new THREE.Group();
  patch.name = 'weldBay';
  base.decompose(patch.position, patch.quaternion, patch.scale);
  ship.add(patch);

  const kit = new Kit();
  const lights = new Kit();
  const decals = createDecals(atlas);

  // ------------------------------------------------------------- seam groove
  const L0 = -5.9;
  const L1 = 5.9;
  const quadStrip = (a, b, mat) => {
    // a, b: [z, y] across the seam
    const g = new THREE.BufferGeometry();
    const p = [L0, a[1], a[0], L0, b[1], b[0], L1, b[1], b[0], L0, a[1], a[0], L1, b[1], b[0], L1, a[1], a[0]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    mesh(g, mat, patch);
  };
  // V preparation: bright ground bevels down to a dark root
  quadStrip([-0.06, 0.0008], [-0.009, -0.032], M.ground);
  quadStrip([-0.009, -0.032], [0.009, -0.032], M.groove);
  quadStrip([0.009, -0.032], [0.06, 0.0008], M.ground);
  // ground land strips either side, with the mill scale taken off
  for (const s of [-1, 1]) kit.box(M.ground, [0, 0.0012, s * 0.083], [L1 - L0, 0.0024, 0.044]);
  // cold tack welds ahead of the torch
  for (let x = 0.62; x < 5.4; x += 0.74) {
    for (let i = 0; i < 6; i++) {
      kit.add(G.sphere(14, 8), M.scorched, trs([x + i * 0.012, -0.022 + r.range(-0.002, 0.002), r.range(-0.003, 0.003)], [0.012, 0.01, 0.027 - i * 0.001]));
    }
  }
  // strongbacks ("dogs") holding the joint true: forged bridge, feet, jack screw
  for (const x of [0.92, 2.55, -1.75, -3.6, 4.1]) {
    // bridge with a raised web and lightening holes
    kit.add(G.rounded(0.1, 0.045, 0.62, 0.014), M.dog, trs([x, 0.094, 0]));
    kit.add(G.rounded(0.034, 0.05, 0.54, 0.012), M.dog, trs([x, 0.132, 0]));
    for (const z of [-0.19, -0.11, 0.11, 0.19]) {
      for (const s of [-1, 1]) {
        kit.add(G.torus(0.28, 8, 20), M.dogDark, trs([x + s * 0.019, 0.133, z], [0.016, 0.016, 0.016], [0, Math.PI / 2, 0]));
        kit.add(G.cyl(14), M.black, trs([x + s * 0.0175, 0.133, z], [0.011, 0.001, 0.011], [0, 0, Math.PI / 2]));
      }
    }
    for (const s of [-1, 1]) {
      // sloped shoulder down to a bolted foot
      kit.add(G.rounded(0.092, 0.05, 0.11, 0.014), M.dog, trs([x, 0.068, s * 0.325], null, [s * 0.62, 0, 0]));
      kit.add(G.rounded(0.17, 0.034, 0.14, 0.012), M.dog, trs([x, 0.02, s * 0.375]));
      for (const dx of [-0.055, 0.055]) bolt(kit, M, x + dx, s * 0.39, 0.66, x * 3 + dx * 40);
      // weld tacks holding the foot to the plate
      for (let i = 0; i < 4; i++) kit.add(G.sphere(10, 6), M.scorched, trs([x - 0.05 + i * 0.033, 0.006, s * 0.448 + r.range(-0.003, 0.003)], [0.022, 0.007, 0.009]));
      // lifting pins
      kit.add(G.cyl(16), M.chrome, trs([x, 0.095, s * 0.265], [0.013, 0.14, 0.013], [0, 0, Math.PI / 2]));
    }
    // jack screw bearing on the joint
    kit.add(G.cyl(24), M.dogDark, trs([x, 0.164, 0], [0.04, 0.018, 0.04]));
    for (let i = 0; i < 9; i++) kit.add(G.torus(0.16, 6, 24), M.chrome, trs([x, 0.176 + i * 0.0085, 0], [0.021, 0.021, 0.021], [Math.PI / 2, 0, 0]));
    kit.add(G.cyl(16), M.chrome, trs([x, 0.215, 0], [0.018, 0.09, 0.018]));
    kit.add(G.cyl(6), M.bolt, trs([x, 0.268, 0], [0.032, 0.028, 0.032], [0, x, 0]));
    kit.beam(M.chrome, [x - 0.062, 0.252, 0.026], [x + 0.062, 0.252, -0.026], 0.0065, 10);
    kit.add(G.cyl(16), M.chrome, trs([x, 0.045, 0], [0.018, 0.056, 0.018]));
    kit.add(G.cyl(20), M.dogDark, trs([x, 0.012, 0], [0.034, 0.016, 0.034]));
  }

  // ------------------------------------------------------------- fasteners and panels
  for (const z of [-0.43, 0.43]) {
    for (let x = -5.6; x <= 5.6; x += 0.215) {
      if (Math.abs((x % 2.15) + 0) < 0.09) continue;
      bolt(kit, M, x, z, 0.78, r.range(0, 1));
    }
  }
  for (const z of [-0.54, 0.54]) kit.box(M.plate, [0, 0.003, z], [11.4, 0.006, 0.018]);

  const hatch = (cx, cz, w, d, screws = true) => {
    kit.add(G.rounded(w, 0.045, d, 0.02), M.plate, trs([cx, 0.012, cz]));
    kit.add(G.rounded(w - 0.12, 0.02, d - 0.12, 0.009), M.hullTrim, trs([cx, 0.034, cz]));
    if (screws) {
      for (let x = -w / 2 + 0.045; x <= w / 2 - 0.04; x += (w - 0.09) / Math.round(w / 0.17)) {
        bolt(kit, M, cx + x, cz - d / 2 + 0.035, 0.5, x * 9);
        bolt(kit, M, cx + x, cz + d / 2 - 0.035, 0.5, x * 7);
      }
    }
    // handle and hinges
    for (const s of [-1, 1]) kit.add(G.cyl(14), M.chrome, trs([cx + s * 0.09, 0.065, cz + d * 0.22], [0.012, 0.045, 0.012]));
    kit.beam(M.chrome, [cx - 0.1, 0.087, cz + d * 0.22], [cx + 0.1, 0.087, cz + d * 0.22], 0.013, 16);
    for (const s of [-1, 1]) kit.beam(M.black, [cx + s * w * 0.28 - 0.06, 0.05, cz - d * 0.38], [cx + s * w * 0.28 + 0.06, 0.05, cz - d * 0.38], 0.019, 16);
  };
  hatch(1.45, 1.18, 0.9, 0.66);
  hatch(-1.35, 1.35, 0.62, 0.5);
  hatch(-2.5, -1.3, 1.2, 0.8);
  hatch(3.2, -1.15, 0.7, 0.7);

  // vent grilles
  for (const [cx, cz] of [
    [-0.25, 1.62],
    [2.45, -1.9],
  ]) {
    kit.add(G.rounded(0.62, 0.03, 0.42, 0.012), M.black, trs([cx, 0.008, cz]));
    for (let i = 0; i < 8; i++) kit.box(M.hullTrim, [cx - 0.25 + i * 0.071, 0.03, cz], [0.03, 0.022, 0.34], [0, 0, -0.5]);
    for (const [dx, dz] of [
      [-0.27, -0.17],
      [0.27, -0.17],
      [-0.27, 0.17],
      [0.27, 0.17],
    ])
      bolt(kit, M, cx + dx, cz + dz, 0.45, dx * 11);
  }

  // stiffener ribs
  for (const z of [-2.35, 2.35]) {
    kit.chamfer(M.hullTrim, [0, 0.045, z], [11.2, 0.09, 0.16]);
    for (let x = -5.4; x <= 5.4; x += 0.45) bolt(kit, M, x, z + Math.sign(z) * 0.13, 0.62, x);
  }

  // service lines along the plating, held by P-clips
  const cablePts = [];
  for (let x = -5.8; x <= 5.8; x += 0.72) cablePts.push([x, 0.055 + r.range(0, 0.02), -0.82 + r.range(-0.035, 0.035)]);
  tube(patch, cablePts, 0.036, M.rubber, 120, 12);
  tube(patch, cablePts.map(([x, y, z]) => [x, y - 0.012, z - 0.085]), 0.022, M.copper, 120, 10);
  for (let i = 0; i < cablePts.length; i += 2) {
    const [x, y, z] = cablePts[i];
    kit.add(G.torus(0.2, 10, 24), M.chrome, trs([x, y - 0.008, z - 0.01], [0.05, 0.05, 0.05], [0, Math.PI / 2, 0]));
    kit.chamfer(M.bolt, [x, 0.012, z + 0.07], [0.07, 0.022, 0.06]);
    bolt(kit, M, x, z + 0.075, 0.4, x);
  }
  tube(
    patch,
    [
      [-5.8, 0.05, 1.98],
      [-2.2, 0.05, 1.95],
      [-1.4, 0.05, 2.05],
      [0.9, 0.05, 2.02],
      [1.5, 0.05, 1.86],
      [5.8, 0.05, 1.9],
    ],
    0.028,
    M.copper,
    160
  );

  // tether eyes
  for (const [x, z] of [
    [0.55, -1.35],
    [-3.1, 0.95],
    [2.2, 0.82],
  ]) {
    kit.add(G.cyl(24), M.plate, trs([x, 0.018, z], [0.075, 0.036, 0.075]));
    kit.add(G.torus(0.24, 12, 28), M.chrome, trs([x, 0.075, z], [0.055, 0.055, 0.055]));
  }
  // small junction boxes with status lamps
  for (const [x, z, c] of [
    [-0.85, -1.15, CYAN],
    [1.9, -0.72, WARM],
    [-2.6, 0.75, COOL],
    [3.7, 0.9, CYAN],
  ]) {
    kit.add(G.rounded(0.24, 0.1, 0.17, 0.02), M.body, trs([x, 0.05, z]));
    kit.add(G.rounded(0.2, 0.02, 0.13, 0.008), M.plate, trs([x, 0.105, z]));
    for (const dx of [-0.07, 0.07]) bolt(kit, M, x + dx, z - 0.04, 0.35, 1);
    lights.add(G.sphere(10, 8), M.nav, trs([x + 0.06, 0.117, z + 0.035], [0.012, 0.009, 0.012]), { color: c.clone().multiplyScalar(0.55), lamp: [x + WELD.x, r(), 0, 1] });
    tube(patch, [[x - 0.12, 0.05, z], [x - 0.34, 0.035, z - 0.05], [x - 0.46, 0.04, -0.88]].map((p) => p), 0.012, M.rubber, 30, 8);
  }
  // stray hardware and chips
  for (let i = 0; i < 150; i++) {
    const x = r.range(-5, 5);
    const z = r.range(0.62, 2.2) * r.sign();
    if (r() < 0.5) bolt(kit, M, x, z, r.range(0.22, 0.42), r() * 3);
    else kit.chamfer(r() < 0.6 ? M.hullTrim : M.black, [x, 0.006, z], [r.range(0.02, 0.14), 0.012, r.range(0.012, 0.06)], [0, r() < 0.7 ? 0 : r() * 3, 0]);
  }

  // ------------------------------------------------------------- stencils and scorching
  const flat = (name, x, z, w, y = 0.0045, turn = 0) => {
    const R = atlas.rects[name];
    const m = basis(V(Math.cos(turn), 0, -Math.sin(turn)), V(-Math.sin(turn), 0, -Math.cos(turn)), V(x, y, z));
    decals.flat(m, w, w / R.aspect, name);
  };
  flat('seam', 0.22, 0.73, 1.02);
  flat('chalkOk', -0.52, 0.27, 0.27, 0.0046, 0.08);
  flat('chalkRing', 0.86, -0.27, 0.15, 0.0046, -0.2);
  flat('chalkTicks', -0.02, -0.2, 0.34, 0.0046);
  flat('chalkRing', -1.15, 0.23, 0.13, 0.0046, 0.5);
  // flush countersunk rivets, in the dense double rows an aircraft skin has
  for (const z of [0.585, 0.63, -0.615, -0.66, 1.72, -1.5]) {
    for (let x = -4.6 + (z % 0.09); x <= 4.6; x += 0.062) {
      if (z > 0.55 && z < 0.9 && x > -0.35 && x < 0.8) continue;
      kit.add(G.cyl(10), M.bolt, trs([x, 0.0016, z], [0.0085, 0.0032, 0.0085]));
    }
  }
  // scribed lay-out lines
  for (const z of [-0.24, 0.235]) kit.box(M.body, [0.2, 0.0004, z], [7.4, 0.0008, 0.0007]);
  for (let x = -2.4; x <= 3; x += 0.6) kit.box(M.body, [x, 0.0004, 0.42], [0.0007, 0.0008, 0.36]);
  flat('arrow', 0.5, 0.27, 0.2);
  flat('arrow', 2.0, 0.27, 0.2);
  flat('nostep', -0.78, 0.88, 0.46);
  flat('wldSmall', 1.45, 0.72, 0.5);
  flat('caution', -2.3, 1.45, 0.62);
  flat('lines', -0.5, -0.64, 0.3);
  flat('lines', 1.45, 1.1, 0.26, 0.047);
  flat('bolt-ring', 1.15, -0.66, 0.16);
  flat('bolt-ring', -1.9, 0.72, 0.16);
  flat('hazard', 0.4, 2.6, 3.4);
  flat('hazard', -2.4, -2.62, 3.4);
  flat('chevrons', -3.7, 1.2, 0.9);

  // The camera side of the seam fills the lower third of the opening frame, so the
  // 40 cm next to the joint carries its own small marks (all under 1 cm high).
  {
    const near = makeRng(seed, 'weldNear');
    for (const z of [0.128, 0.292, 0.31]) {
      for (let x = -0.9; x <= 1.5; x += 0.031) {
        kit.add(G.cyl(10), M.bolt, trs([x, 0.0012, z], [0.0042, 0.0024, 0.0042]));
        kit.add(G.cyl(8), M.black, trs([x, 0.0025, z], [0.0014, 0.0004, 0.0014]));
      }
    }
    // scribed measuring ticks
    for (let i = -20; i <= 40; i++) kit.box(M.body, [i * 0.02, 0.0004, 0.153 + (i % 5 === 0 ? 0.005 : 0)], [0.0012, 0.0008, i % 5 === 0 ? 0.022 : 0.012]);
    // flush inspection ports with their screw circles
    for (const [px, pz, pr] of [
      [0.07, 0.232, 0.042],
      [0.285, 0.205, 0.024],
      [-0.2, 0.215, 0.03],
    ]) {
      kit.add(G.cyl(32), M.black, trs([px, 0.0012, pz], [pr * 1.13, 0.0024, pr * 1.13]));
      kit.add(G.cyl(32), M.plate, trs([px, 0.0024, pz], [pr, 0.0036, pr]));
      kit.add(G.torus(0.09, 6, 32), M.chrome, trs([px, 0.0043, pz], [pr * 0.58, pr * 0.58, pr * 0.58], [Math.PI / 2, 0, 0]));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + px * 7;
        kit.add(G.cyl(6), M.bolt, trs([px + Math.cos(a) * pr * 0.8, 0.0048, pz + Math.sin(a) * pr * 0.8], [pr * 0.1, 0.0024, pr * 0.1], [0, a, 0]));
      }
      kit.box(M.black, [px, 0.0052, pz], [pr * 0.5, 0.0012, pr * 0.11], [0, 0.6 + px * 3, 0]);
    }
    // frozen spatter from earlier passes, thickest next to the joint
    for (let i = 0; i < 90; i++) {
      const sx = near.range(-0.55, 0.45);
      const sz = 0.108 + Math.pow(near(), 2.2) * 0.17;
      const d = near.range(0.0012, 0.0036) * (1 - (sz - 0.108) * 2.5);
      kit.add(G.sphere(8, 5), near() < 0.7 ? M.scorched : M.brass, trs([sx, d * 0.35, sz], [d, d * 0.7, d * near.range(0.8, 1.5)]));
    }
    flat('chalkTicks', 0.19, 0.262, 0.12, 0.0046, -0.06);
    flat('chalkRing', -0.08, 0.25, 0.07, 0.0047, 0.4);
    flat('wldSmall', 0.17, 0.352, 0.2);
    flat('lines', -0.1, 0.35, 0.1);
  }
  for (let i = 0; i < 9; i++) flat('scorch', -0.12 - i * 0.55 + r.range(-0.1, 0.1), r.range(-0.07, 0.07), r.range(0.34, 0.55), 0.0022 + i * 0.0001, r() * 6);

  kit.build(patch, { name: 'weldHardware' });
  lights.build(patch, { name: 'weldLamps' });
  patch.add(decals.build());

  // ------------------------------------------------------------- WLD-07
  // lives in world space so it can undock and leave before launch
  const rig = new THREE.Group();
  rig.name = 'weldDrone';
  base.decompose(rig.position, rig.quaternion, rig.scale);
  root.add(rig);
  const home = rig.position.clone();
  const along = V().setFromMatrixColumn(base, 0);
  const up = V().setFromMatrixColumn(base, 1);
  const across = V().setFromMatrixColumn(base, 2);

  const D = V(-0.36, 0.87, -0.33).normalize(); // torch axis, tip toward wrist
  const at = (d) => D.clone().multiplyScalar(d);
  const sideA = new THREE.Vector3().crossVectors(D, V(0, 0, 1)).normalize(); // roughly +X-ish
  const sideB = new THREE.Vector3().crossVectors(sideA, D).normalize();
  const tk = new Kit();
  const tl = new Kit();
  const axisQ = new THREE.Quaternion().setFromUnitVectors(Y, D);
  const ringAt = (d, rad, tubeR, mat) => {
    const m = new THREE.Matrix4().compose(at(d), axisQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2)), V(rad, rad, rad));
    tk.add(G.torus(Math.round((tubeR / rad) * 1000) / 1000, 10, 40), mat, m);
  };

  // contact tip, gas nozzle, collar, torch barrel
  tk.beam(M.brass, at(0.004), at(0.03), 0.0042, 20);
  tk.beam(M.brass, at(0.018), at(0.04), 0.0075, 24);
  const nozzle = new THREE.LatheGeometry(
    [
      [0.0105, 0.016],
      [0.0155, 0.017],
      [0.019, 0.03],
      [0.0235, 0.082],
      [0.0235, 0.09],
      [0.017, 0.09],
    ].map(([a, b]) => new THREE.Vector2(a, b)),
    48
  );
  const noz = mesh(nozzle, M.ceramic, rig);
  noz.quaternion.copy(axisQ);
  noz.material.side = THREE.DoubleSide;
  ringAt(0.018, 0.0166, 0.0017, M.scorched);
  for (let i = 0; i < 5; i++) ringAt(0.094 + i * 0.008, 0.0265, 0.0032, M.brass);
  tk.beam(M.black, at(0.09), at(0.285), 0.027, 40);
  for (let i = 0; i < 9; i++) ringAt(0.15 + i * 0.012, 0.027, 0.0028, M.rubber);
  tk.beam(M.chrome, at(0.27), at(0.3), 0.041, 6);
  tk.beam(M.brass, at(0.3), at(0.345), 0.035, 40);
  ringAt(0.345, 0.046, 0.006, M.chrome);
  tk.beam(M.body, at(0.345), at(0.5), 0.062, 40);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const off = sideA.clone().multiplyScalar(Math.cos(a) * 0.064).addScaledVector(sideB, Math.sin(a) * 0.064);
    tk.beam(M.chrome, at(0.365).add(off), at(0.375).add(off), 0.008, 6);
    tk.beam(M.black, at(0.4).add(off), at(0.475).add(off), 0.006, 8);
  }
  ringAt(0.5, 0.066, 0.009, M.shell);
  // status ring: thin and dim so it never competes with the arc
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const p = at(0.515).addScaledVector(sideA, Math.cos(a) * 0.058).addScaledVector(sideB, Math.sin(a) * 0.058);
    tl.sphere(M.nav, p, 0.0045, { color: CYAN.clone().multiplyScalar(0.35), lamp: [WELD.x, 0.5, 0, 1] }, 8, 6);
  }

  // wire guide and filler wire feeding the pool from ahead
  const guideTip = V(0.052, 0.034, 0.004);
  const guideBack = V(0.1, 0.11, -0.004);
  tk.beam(M.brass, guideTip, guideTip.clone().lerp(guideBack, 0.28), 0.0042, 16);
  tk.beam(M.chrome, guideTip.clone().lerp(guideBack, 0.28), guideBack, 0.0072, 20);
  tk.beam(M.chrome, V(0.003, 0.004, 0), guideTip, 0.0013, 8);
  tk.beam(M.black, guideBack.clone().lerp(guideTip, 0.25), at(0.2), 0.007, 12);
  tube(rig, [guideBack, [0.13, 0.22, -0.04], [0.02, 0.45, -0.12], [-0.22, 0.66, -0.3], [-0.55, 0.9, -0.5], [-0.82, 1.05, -0.52]], 0.0085, M.rubber, 80, 8);

  // wrist camera and lamp
  const camPos = at(0.4).addScaledVector(sideA, 0.14).add(V(0, 0.02, 0.01));
  const camQ = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(0, 0, 0).sub(camPos).normalize());
  tk.push(new THREE.Matrix4().compose(camPos, camQ, V(1, 1, 1)));
  tl.push(tk.top);
  tk.add(G.rounded(0.085, 0.07, 0.12, 0.014), M.shell, trs([0, 0, -0.03]));
  tk.add(G.cyl(32), M.black, trs([0, 0, 0.045], [0.027, 0.032, 0.027], [Math.PI / 2, 0, 0]));
  tk.add(G.torus(0.16, 10, 36), M.chrome, trs([0, 0, 0.062], [0.025, 0.025, 0.025]));
  tk.add(G.sphere(24, 16), M.glass, trs([0, 0, 0.056], [0.019, 0.019, 0.012]));
  tl.sphere(M.nav, V(0.03, 0.028, 0.034), 0.0048, { color: new THREE.Color(0.7, 0.04, 0.02), lamp: [WELD.x, 0.1, 0, 2] }, 8, 6);
  tk.add(G.cyl(6), M.bolt, trs([-0.03, 0.037, -0.04], [0.006, 0.006, 0.006]));
  tk.add(G.cyl(6), M.bolt, trs([0.03, 0.037, -0.04], [0.006, 0.006, 0.006]));
  tk.pop();
  tl.pop();
  tk.beam(M.chrome, at(0.4), camPos, 0.011, 16);

  // joints and arm links
  const W = at(0.55);
  const E = V(-0.72, 0.8, -0.46);
  const SH = V(-0.98, 1.36, -0.78);
  const joint = (p, rad, axis = X) => {
    const q = new THREE.Quaternion().setFromUnitVectors(Y, axis.clone().normalize());
    tk.add(G.cyl(40), M.body, new THREE.Matrix4().compose(p, q, V(rad, rad * 1.9, rad)));
    tk.add(G.cyl(40), M.shell, new THREE.Matrix4().compose(p, q, V(rad * 0.82, rad * 2.12, rad * 0.82)));
    tk.add(G.cyl(24), M.chrome, new THREE.Matrix4().compose(p, q, V(rad * 0.4, rad * 2.35, rad * 0.4)));
    const ax = axis.clone().normalize();
    const u = new THREE.Vector3().crossVectors(ax, V(0, 0.3, 1)).normalize();
    const v = new THREE.Vector3().crossVectors(ax, u);
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const c = p.clone().addScaledVector(ax, s * rad * 1.08).addScaledVector(u, Math.cos(a) * rad * 0.62).addScaledVector(v, Math.sin(a) * rad * 0.62);
        tk.add(G.cyl(6), M.bolt, new THREE.Matrix4().compose(c, q, V(rad * 0.085, rad * 0.1, rad * 0.085)));
      }
  };
  const jointAxis = new THREE.Vector3().crossVectors(W.clone().sub(E), SH.clone().sub(E)).normalize();
  joint(W, 0.072, jointAxis);
  joint(E, 0.105, jointAxis);
  joint(SH, 0.13, jointAxis);

  const link = (a, b, width) => {
    const d = b.clone().sub(a);
    const len = d.length();
    d.normalize();
    const side = jointAxis.clone();
    const upv = new THREE.Vector3().crossVectors(side, d).normalize();
    const m = new THREE.Matrix4().makeBasis(d, upv, side);
    m.setPosition(a);
    tk.push(m);
    // twin side plates with lightening holes and a central spine
    for (const s of [-1, 1]) {
      tk.add(G.chamfer(), M.shell, trs([len / 2, 0, s * width * 0.55], [len * 0.82, width * 0.95, width * 0.18]));
      for (let i = 0; i < 3; i++) {
        const x = len * (0.28 + i * 0.22);
        tk.add(G.cyl(28), M.black, trs([x, 0, s * width * 0.655], [width * 0.22, width * 0.03, width * 0.22], [Math.PI / 2, 0, 0]));
        tk.add(G.torus(0.16, 8, 28), M.chrome, trs([x, 0, s * width * 0.665], [width * 0.23, width * 0.23, width * 0.23]));
      }
      for (let i = 0; i <= 7; i++) {
        tk.add(G.cyl(6), M.bolt, trs([len * (0.12 + i * 0.108), width * 0.36, s * width * 0.66], [width * 0.05, width * 0.04, width * 0.05], [Math.PI / 2, 0, 0]));
      }
    }
    tk.add(G.chamfer(), M.body, trs([len / 2, 0, 0], [len * 0.76, width * 0.5, width * 0.9]));
    // hydraulic ram riding on top
    tk.beam(M.body, [len * 0.14, width * 0.82, 0], [len * 0.56, width * 0.76, 0], width * 0.19, 24);
    tk.beam(M.chrome, [len * 0.56, width * 0.76, 0], [len * 0.87, width * 0.62, 0], width * 0.095, 24);
    for (const x of [0.12, 0.57, 0.88]) tk.add(G.chamfer(), M.chrome, trs([len * x, width * 0.62, 0], [width * 0.3, width * 0.5, width * 0.34]));
    tk.pop();
  };
  link(W, E, 0.095);
  link(E, SH, 0.13);

  // hose bundle draped along the arm
  const hose = (off, rad, mat) =>
    tube(
      rig,
      [
        at(0.46).add(V(...off).multiplyScalar(0.5)),
        W.clone().add(V(-0.06, 0.14, 0.02)).add(V(...off)),
        W.clone().lerp(E, 0.55).add(V(-0.02, 0.19, 0.05)).add(V(...off)),
        E.clone().add(V(-0.1, 0.18, 0.03)).add(V(...off)),
        E.clone().lerp(SH, 0.55).add(V(-0.18, 0.1, 0)).add(V(...off)),
        SH.clone().add(V(-0.2, 0.12, -0.05)).add(V(...off)),
      ],
      rad,
      mat,
      72,
      10
    );
  hose([0.035, 0, 0.03], 0.016, M.rubber);
  hose([-0.03, 0.025, -0.01], 0.012, M.copper);
  hose([0, -0.015, -0.045], 0.019, M.rubber);

  // filler spool on the upper arm
  const spool = V(-0.86, 1.1, -0.45);
  const sq = new THREE.Quaternion().setFromUnitVectors(Y, jointAxis);
  tk.add(G.cyl(40), M.body, new THREE.Matrix4().compose(spool, sq, V(0.05, 0.13, 0.05)));
  for (let i = -3; i <= 3; i++) {
    const p = spool.clone().addScaledVector(jointAxis, i * 0.011);
    tk.add(G.torus(0.07, 8, 48), M.copper, new THREE.Matrix4().compose(p, sq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2)), V(0.098, 0.098, 0.098)));
  }
  for (const s of [-1, 1]) {
    const p = spool.clone().addScaledVector(jointAxis, s * 0.055);
    tk.add(G.torus(0.09, 8, 48), M.chrome, new THREE.Matrix4().compose(p, sq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2)), V(0.13, 0.13, 0.13)));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const rim = V(Math.cos(a) * 0.128, 0, Math.sin(a) * 0.128).applyQuaternion(sq).add(p);
      tk.beam(M.chrome, p, rim, 0.008, 8);
    }
  }

  // ---- body
  const C = V(-1.34, 1.62, -1.02);
  const bodyQ = new THREE.Quaternion().setFromRotationMatrix(
    basis(V(0.78, -0.42, 0.46).normalize(), V(0.3, 0.9, 0.1), null)
  );
  const bm = new THREE.Matrix4().compose(C, bodyQ, V(1, 1, 1));
  const bk = new Kit();
  const bl = new Kit();
  bk.push(bm);
  bl.push(bm);
  const bdecals = createDecals(atlas);
  bk.add(G.rounded(0.92, 0.34, 0.7, 0.09, 4), M.shell, trs([0, 0.05, 0]));
  bk.add(G.rounded(0.84, 0.18, 0.62, 0.05, 3), M.body, trs([0, -0.17, 0]));
  bk.add(G.rounded(0.56, 0.1, 0.46, 0.035, 3), M.body, trs([-0.08, 0.25, 0]));
  bk.add(G.rounded(0.28, 0.07, 0.34, 0.025, 3), M.droneWhite, trs([-0.14, 0.32, 0]));
  // panel seams and screws
  for (const x of [-0.24, 0.12]) bk.box(M.black, [x, 0.05, 0], [0.008, 0.343, 0.704]);
  for (const s of [-1, 1]) {
    for (let x = -0.36; x <= 0.37; x += 0.09) bk.add(G.cyl(6), M.bolt, trs([x, 0.16, s * 0.351], [0.012, 0.008, 0.012], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 7; i++) bk.box(M.black, [-0.15 + i * 0.045, -0.02, s * 0.352], [0.018, 0.13, 0.008], [0, 0, -0.35]);
    bk.box(M.chrome, [0.05, -0.13, s * 0.325], [0.7, 0.014, 0.012]);
  }
  // sensor face
  bk.add(G.rounded(0.12, 0.24, 0.5, 0.035, 3), M.body, trs([0.47, 0.02, 0]));
  for (const [z, rad] of [
    [-0.13, 0.082],
    [0.11, 0.058],
  ]) {
    bk.add(G.cyl(40), M.black, trs([0.545, 0.03, z], [rad, 0.07, rad], [0, 0, Math.PI / 2]));
    bk.add(G.torus(0.14, 12, 48), M.chrome, trs([0.583, 0.03, z], [rad * 0.9, rad * 0.9, rad * 0.9], [0, Math.PI / 2, 0]));
    bk.add(G.sphere(28, 18), M.glass, trs([0.568, 0.03, z], [rad * 0.35, rad * 0.72, rad * 0.72]));
    bl.add(G.torus(0.05, 8, 40), M.nav, trs([0.588, 0.03, z], [rad * 0.55, rad * 0.55, rad * 0.55], [0, Math.PI / 2, 0]), { color: CYAN.clone().multiplyScalar(0.22), lamp: [WELD.x, 0.5, 0, 1] });
  }
  bk.add(G.rounded(0.05, 0.05, 0.13, 0.012), M.black, trs([0.54, -0.09, 0.14]));
  bl.box(M.work, [0.567, -0.09, 0.14], [0.006, 0.03, 0.1], null, { color: new THREE.Color(0.9, 0.95, 1).multiplyScalar(0.5), lamp: [WELD.x, 0.5, 0, 1] });
  // status lights
  for (let i = 0; i < 3; i++) {
    bl.sphere(M.nav, V(-0.06 + i * 0.05, 0.31, 0.2), 0.012, { color: [new THREE.Color(0.05, 0.8, 0.2), new THREE.Color(0.9, 0.5, 0.03), new THREE.Color(0.9, 0.05, 0.03)][i], lamp: [WELD.x, i * 0.31, 0, i === 2 ? 2 : 1] }, 10, 8);
  }
  // thruster pods on outriggers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = [sx * 0.52, 0.02, sz * 0.5];
      bk.beam(M.body, [sx * 0.3, 0, sz * 0.28], p, 0.036, 16);
      bk.beam(M.rubber, [sx * 0.32, 0.06, sz * 0.26], [p[0], p[1] + 0.07, p[2]], 0.01, 10);
      bk.add(G.cyl(32), M.shell, trs(p, [0.115, 0.17, 0.115]));
      bk.add(G.torus(0.14, 10, 40), M.body, trs([p[0], p[1] + 0.09, p[2]], [0.098, 0.098, 0.098], [Math.PI / 2, 0, 0]));
      bk.add(G.cone(0.62, 28), M.scorched, trs([p[0], p[1] - 0.13, p[2]], [0.092, 0.1, 0.092]));
      bk.add(G.torus(0.1, 8, 36), M.black, trs([p[0], p[1] + 0.02, p[2]], [0.118, 0.118, 0.118], [Math.PI / 2, 0, 0]));
      bk.add(G.cyl(20), M.black, trs([p[0], p[1] + 0.095, p[2]], [0.06, 0.012, 0.06]));
      for (let k = 0; k < 3; k++) bk.box(M.chrome, [p[0], p[1] + 0.104, p[2]], [0.17, 0.007, 0.014], [0, (k / 3) * Math.PI, 0]);
      bl.add(G.disc(24), M.work, trs([p[0], p[1] - 0.182, p[2]], [0.05, 0.05, 0.05], [Math.PI / 2, 0, 0]), { color: new THREE.Color(0.1, 0.35, 0.9).multiplyScalar(0.6), lamp: [WELD.x, 0.5, 0, 1] });
    }
  }
  // gas bottles strapped to the tail
  for (const [z, mat] of [
    [-0.15, M.red],
    [0.15, M.droneWhite],
  ]) {
    bk.beam(mat, [-0.62, 0.0, z], [-0.62, 0.34, z], 0.095, 32);
    bk.sphere(mat, [-0.62, 0.34, z], 0.095, null, 24, 14);
    bk.sphere(mat, [-0.62, 0.0, z], 0.095, null, 24, 14);
    bk.beam(M.brass, [-0.62, 0.43, z], [-0.62, 0.49, z], 0.025, 16);
    bk.add(G.torus(0.2, 8, 24), M.black, trs([-0.62, 0.5, z], [0.035, 0.035, 0.035], [Math.PI / 2, 0, 0]));
    for (const y of [0.07, 0.27]) bk.add(G.torus(0.08, 8, 32), M.chrome, trs([-0.62, y, z], [0.099, 0.099, 0.099], [Math.PI / 2, 0, 0]));
  }
  bk.box(M.body, [-0.51, 0.17, 0], [0.12, 0.08, 0.5]);
  // antennae and a folded radiator
  bk.beam(M.chrome, [-0.3, 0.28, -0.2], [-0.48, 0.82, -0.3], 0.007, 8);
  bk.beam(M.chrome, [-0.24, 0.28, 0.2], [-0.3, 0.6, 0.27], 0.005, 8);
  bl.sphere(M.nav, V(-0.481, 0.835, -0.301), 0.017, { color: new THREE.Color(1, 0.15, 0.05), lamp: [WELD.x, 0.7, 0, 2] }, 10, 8);
  for (let i = 0; i < 9; i++) bk.box(M.chrome, [0.18 + i * 0.022, 0.25, 0], [0.006, 0.07, 0.34]);
  // labels
  const labelM = (px, py, pz, ry) => bm.clone().multiply(trs([px, py, pz], null, [0, ry, 0]));
  bdecals.flat(labelM(0.2, 0.09, 0.3525, 0), 0.3, 0.3 / atlas.rects.wld.aspect, 'wld');
  bdecals.flat(labelM(-0.2, 0.09, -0.3525, Math.PI), 0.3, 0.3 / atlas.rects.wld.aspect, 'wld');
  bdecals.flat(labelM(0.02, -0.17, 0.3115, 0), 0.8, 0.055, 'hazard');
  bdecals.flat(labelM(0.02, -0.17, -0.3115, Math.PI), 0.8, 0.055, 'hazard');
  bdecals.flat(labelM(-0.33, -0.01, 0.3525, 0), 0.14, 0.035, 'wldSmall');

  // shoulder yoke joining arm to body
  tk.beam(M.body, SH, C.clone().add(V(0.14, -0.14, 0.1)), 0.085, 24);
  tk.beam(M.chrome, SH.clone().add(V(-0.02, 0.1, 0)), C.clone().add(V(-0.02, 0.0, 0.02)), 0.035, 16);

  // three magnetic feet gripping the plating behind the work
  const leg = (hip, knee, foot) => {
    const h = V(...hip);
    const k = V(...knee);
    const f = V(...foot);
    tk.beam(M.shell, h, k, 0.042, 20);
    tk.beam(M.body, k, f.clone().add(V(0, 0.09, 0)), 0.03, 20);
    tk.beam(M.chrome, h.clone().lerp(k, 0.3).add(V(0, -0.07, 0)), k.clone().lerp(f, 0.45), 0.012, 12);
    tk.sphere(M.chrome, k, 0.056, null, 24, 16);
    tk.sphere(M.body, h, 0.062, null, 24, 16);
    tk.sphere(M.chrome, f.clone().add(V(0, 0.085, 0)), 0.034, null, 20, 14);
    tk.add(G.cyl(32), M.body, trs([f.x, f.y + 0.04, f.z], [0.115, 0.05, 0.115]));
    tk.add(G.cyl(32), M.rubber, trs([f.x, f.y + 0.012, f.z], [0.135, 0.024, 0.135]));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      tk.add(G.cyl(6), M.bolt, trs([f.x + Math.cos(a) * 0.085, f.y + 0.07, f.z + Math.sin(a) * 0.085], [0.013, 0.012, 0.013]));
    }
  };
  leg([C.x - 0.15, C.y - 0.2, C.z + 0.2], [-2.05, 1.05, -0.45], [-1.78, 0, -0.28]);
  leg([C.x + 0.2, C.y - 0.22, C.z - 0.2], [-0.75, 1.18, -1.75], [-0.38, 0, -1.55]);
  leg([C.x - 0.3, C.y - 0.15, C.z - 0.18], [-2.35, 1.12, -1.62], [-2.08, 0, -1.78]);

  tk.build(rig, { name: 'torchArm' });
  tl.build(rig, { name: 'torchLamps' });
  bk.build(rig, { name: 'droneBody' });
  bl.build(rig, { name: 'droneLamps' });
  rig.add(bdecals.build());

  const torchTip = new THREE.Object3D();
  torchTip.name = 'torchTip';
  rig.add(torchTip);

  // ------------------------------------------------------------- motion
  function update(t, weldAnchor) {
    const s = torchTravel(t);
    // the drone undocks as power-up begins and climbs away behind the yard
    const leave = easeInOut(clamp((t - 22.4) / 5.6));
    rig.position.copy(home).addScaledVector(along, s - 34 * leave).addScaledVector(up, 70 * leave * leave + 4 * leave).addScaledVector(across, -48 * leave * leave);
    // a torch shivers very slightly while it welds
    const live = 1 - smooth(6.5, 7.5, t);
    rig.position.addScaledVector(up, 0.0009 * live * Math.sin(t * 61) * Math.sin(t * 23.7));
    rig.position.addScaledVector(along, 0.0008 * live * Math.sin(t * 47.3));
    if (weldAnchor) {
      weldAnchor.position.copy(home).addScaledVector(along, s);
    }
  }

  return { update, rig, torchTip };
}
