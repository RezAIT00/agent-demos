// The shipyard: lattice gantry walls, keel deck, arches, flight gates, cranes that
// carry the missing modules, docking clamps and umbilicals, work arms, habitats,
// tank farm, solar arrays. Nothing static intrudes into the launch corridor
// (|z| < 92, -70 < y < 110 forward of the ship) or onto the fly-through path.
import * as THREE from 'three';
import { Kit, G, mesh } from './kit.js';
import { trs, V, clamp, smooth, easeInOut, makeRng } from './util.js';
import { station } from './loft.js';
import { deckBlock, windowRow, roofDetail, dish } from './parts.js';
import { createDecals } from './hull.js';
import { WARM, COOL, AMBER, RED, WHITE, CYAN } from './materials.js';

export const BACK = -138;
export const FRONT = 138;
export const FLOOR = -92;
export const ROOF = 132;
const X0 = -338;
const X1 = 302;
const POSTS = [-338, -258, -178, -98, -18, 62, 142, 222, 302];
const ARCHES = [-338, -98, 302];

export function createYard({ materials: M, atlas, seed, uniforms }) {
  const group = new THREE.Group();
  group.name = 'yard';
  const kit = new Kit();
  const lights = new Kit();
  const decals = createDecals(atlas);
  const r = makeRng(seed, 'yard');
  const walkways = [];
  const floodlights = [];

  const lamp = (mat, pos, size, color, mode = 1, rot = null, random = null) =>
    lights.box(mat, pos, size, rot, { color: color.clone(), lamp: [pos[0], random === null ? r() : random, 0, mode] });
  const beacon = (pos, color, size = 0.8) =>
    lights.sphere(M.nav, pos, size, { color: color.clone(), lamp: [pos[0], r(), 0, 2] }, 10, 8);

  // deck plate with posts and two rails between two points (along X or Z)
  const catwalk = (a, b, width, rail = true) => {
    const A = V(...a);
    const B = V(...b);
    const d = B.clone().sub(A);
    const len = d.length();
    d.normalize();
    const side = V(-d.z, 0, d.x).normalize();
    kit.bar(M.steelDark, A, B, width, 0.35, V(0, 1, 0));
    for (const s of [-1, 1]) {
      const o = side.clone().multiplyScalar((s * width) / 2);
      kit.bar(M.ochre, A.clone().add(o).add(V(0, 0.05, 0)), B.clone().add(o).add(V(0, 0.05, 0)), 0.25, 0.5, V(0, 1, 0));
      if (!rail) continue;
      const n = Math.floor(len / 2.4);
      for (let i = 0; i <= n; i++) {
        const p = A.clone().addScaledVector(d, (i / n) * len).add(o);
        kit.beam(M.steel, p, p.clone().add(V(0, 1.15, 0)), 0.06, 4);
      }
      kit.beam(M.ochre, A.clone().add(o).add(V(0, 1.15, 0)), B.clone().add(o).add(V(0, 1.15, 0)), 0.075, 5);
      kit.beam(M.steel, A.clone().add(o).add(V(0, 0.62, 0)), B.clone().add(o).add(V(0, 0.62, 0)), 0.05, 4);
    }
    walkways.push({ a: A, b: B, width });
  };

  const floodlight = (pos, aim) => {
    const p = V(...pos);
    const d = aim.clone().sub(p).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d);
    const m = new THREE.Matrix4().compose(p, q, V(1, 1, 1));
    kit.push(m);
    lights.push(m);
    kit.chamfer(M.steelDark, [0, 0, -0.6], [5.4, 3.2, 1.3]);
    kit.beam(M.steel, [0, -1.6, -1], [0, -3.4, -1.8], 0.28, 6);
    for (let i = -1; i <= 1; i++)
      for (let j = 0; j < 2; j++) {
        lights.add(G.box(), M.work, trs([i * 1.6, -0.66 + j * 1.32, 0.12], [1.15, 0.9, 0.12]), {
          color: WHITE.clone(),
          lamp: [p.x, r(), 0, 1],
        });
        kit.box(M.rubber, [i * 1.6, -0.02 + j * 1.32, 0.35], [1.4, 0.1, 0.5]);
      }
    kit.pop();
    lights.pop();
    floodlights.push(p);
  };

  // ------------------------------------------------------------------ back wall
  for (const y of [FLOOR, -34, 44, ROOF]) {
    kit.truss(M.steel, [X0, y, BACK], [X1, y, BACK], 7, 9, 0.55, 0.24);
  }
  for (const x of POSTS) {
    kit.truss(M.steel, [x, FLOOR, BACK], [x, ROOF, BACK], 6, 8, 0.5, 0.2, V(1, 0, 0));
    for (const y of [FLOOR, -34, 44, ROOF]) {
      kit.chamfer(M.steelDark, [x, y, BACK], [9, 9, 9]);
      kit.chamfer(M.ochre, [x, y, BACK + 4.7], [6, 6, 0.8]);
    }
  }
  for (let i = 0; i < POSTS.length - 1; i++) {
    const a = POSTS[i];
    const b = POSTS[i + 1];
    for (const [lo, hi] of [
      [FLOOR, -34],
      [-34, 44],
      [44, ROOF],
    ]) {
      if (r() < 0.28) continue;
      kit.beam(M.steelDark, [a, lo, BACK - 3], [b, hi, BACK - 3], 0.55, 6);
      kit.beam(M.steelDark, [a, hi, BACK - 3], [b, lo, BACK - 3], 0.55, 6);
      kit.chamfer(M.steel, [(a + b) / 2, (lo + hi) / 2, BACK - 3], [3, 3, 1.4]);
    }
  }
  catwalk([X0, -29.5, BACK + 6], [X1, -29.5, BACK + 6], 3.2);
  catwalk([X0, 48.5, BACK + 6], [X1, 48.5, BACK + 6], 3.2);
  catwalk([X0, FLOOR + 4.5, BACK + 7], [X1, FLOOR + 4.5, BACK + 7], 4);

  // pipe bundles and cable trays
  for (const [y, z] of [
    [-40, BACK + 4.6],
    [38, BACK + 4.6],
    [ROOF - 6, BACK + 3],
    [FLOOR + 9, BACK - 5],
  ]) {
    for (let k = 0; k < 4; k++) {
      const rad = r.range(0.3, 0.85);
      const mat = r.pick([M.copper, M.steel, M.white, M.foil, M.red]);
      kit.beam(mat, [X0, y - k * 1.35, z], [X1, y - k * 1.35, z], rad, 8);
      for (let x = X0 + 7; x < X1; x += r.range(14, 26)) kit.beam(M.steelDark, [x, y - k * 1.35, z], [x + 1.2, y - k * 1.35, z], rad * 1.4, 8);
    }
    for (let x = X0 + 12; x < X1; x += 22) kit.box(M.steelDark, [x, y - 2, z - 0.8], [0.8, 6.2, 0.8]);
  }

  // floodlights on the back posts, aimed at the ship
  for (const x of POSTS.slice(1, -1)) {
    floodlight([x + 5, 56, BACK + 8], V(x * 0.9, 8, 0));
    if ((x + 18) % 160 === 0) floodlight([x - 5, -22, BACK + 9], V(x * 0.92, -6, 0));
  }

  // control cabins hung on the outer face
  for (const [x, y] of [
    [-218, 12],
    [-58, -8],
    [102, 20],
    [182, -62],
    [-298, -62],
    [22, 82],
  ]) {
    deckBlock(kit, lights, M, r, [x, y, BACK - 13], [r.range(30, 46), r.range(11, 17), 13], { mat: M.white, rows: 3, roofClutter: 14 });
    kit.beam(M.steelDark, [x - 12, y, BACK], [x - 12, y, BACK - 8], 1.2, 8);
    kit.beam(M.steelDark, [x + 12, y, BACK], [x + 12, y, BACK - 8], 1.2, 8);
    dish(kit, M, V(x + r.range(-9, 9), y + 13, BACK - 14), r.range(2.4, 4.4), V(r.range(-1, 1), 1, -r()));
  }

  // staging racks of waiting hull plates, and stacked containers
  const crateMats = [M.red, M.blue, M.ochre, M.white, M.steel, M.accent];
  for (let x = X0 + 14; x < X1 - 14; x += r.range(16, 30)) {
    if (r() < 0.5) {
      const y = r() < 0.5 ? -27.5 : 50.5;
      for (let k = 0; k < r.int(3, 7); k++) {
        const mat = r.pick([M.hullLight, M.hullTrim, M.primer, M.hullLight]);
        kit.chamfer(mat, [x + r.range(-0.6, 0.6), y + 0.5 + k * 0.75, BACK + 5], [r.range(9, 12), 0.55, 6.5]);
      }
      for (const dx of [-5, 5]) kit.box(M.ochre, [x + dx, y + 3, BACK + 1.7], [0.5, 6.4, 0.5]);
    } else {
      const cols = r.int(1, 3);
      for (let i = 0; i < cols; i++) {
        for (let k = 0; k < r.int(1, 4); k++) {
          const px = x + i * 8.2 - 6;
          const py = FLOOR + 7.4 + k * 4.1;
          const mat = r.pick(crateMats);
          kit.chamfer(mat, [px, py, BACK + 5], [7.8, 3.9, 4]);
          for (let s = -3; s <= 3; s += 1) kit.box(mat, [px + s, py, BACK + 7.08], [0.28, 3.3, 0.14]);
          kit.box(M.steelDark, [px - 3.6, py, BACK + 7.1], [0.3, 3.8, 0.16]);
          kit.box(M.steelDark, [px + 3.6, py, BACK + 7.1], [0.3, 3.8, 0.16]);
        }
      }
    }
  }

  // signs
  const sign = (name, x, y, w, rotY = 0, z = BACK + 4.2) => {
    const R = atlas.rects[name];
    kit.chamfer(M.steelDark, [x, y, z - 0.7], [w * 1.08, w / R.aspect + 2.5, 1]);
    decals.flat(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z), w, w / R.aspect, name);
    for (const s of [-1, 1]) lamp(M.work, [x + (s * w) / 2, y + w / R.aspect / 2 + 2, z], [2.6, 0.5, 0.5], AMBER);
  };
  sign('yardname', -138, 74, 66);
  sign('dock', 142, 74, 44);
  sign('num1', -258, 18, 14);
  sign('num3', 62, -58, 14);

  // ------------------------------------------------------------------ keel deck
  for (const z of [-86, -34, 34, 86, FRONT]) kit.truss(M.steel, [X0, FLOOR, z], [X1, FLOOR, z], z === FRONT ? 7 : 4.6, 8, 0.46, 0.2);
  for (const x of POSTS) {
    kit.truss(M.steel, [x, FLOOR, BACK], [x, FLOOR, FRONT], 5.4, 8, 0.5, 0.2);
    for (const z of [-86, -34, 34, 86]) kit.chamfer(M.steelDark, [x, FLOOR, z], [7, 6.6, 7]);
    kit.chamfer(M.steelDark, [x, FLOOR, FRONT], [9, 9, 9]);
    beacon([x, FLOOR + 6, FRONT], x % 160 === 0 ? WHITE : RED, 0.9);
  }
  // deck plating, with gaps to show the planet through
  const rd = makeRng(seed, 'keeldeck');
  for (let i = 0; i < POSTS.length - 1; i++) {
    const a = POSTS[i];
    const b = POSTS[i + 1];
    for (const [z0, z1, p] of [
      [-135, -86, 0.85],
      [-86, -34, 0.66],
      [-34, 34, 0.2],
      [34, 86, 0.55],
      [86, 135, 0.3],
    ]) {
      // the bays under the clamp close-up are always plated
      const roll = rd();
      if (roll > p && !(z0 === 34 && (i === 2 || i === 3))) continue;
      const nx = 3;
      for (let k = 0; k < nx; k++) {
        const w = (b - a - 8) / nx;
        const cx = a + 4 + w * (k + 0.5);
        const zm = (z0 + z1) / 2;
        const dz = z1 - z0 - 6;
        const top = FLOOR - 0.05;
        kit.chamfer(rd() < 0.8 ? M.steelDark : M.steel, [cx, FLOOR - 0.4, zm], [w - 0.5, 0.7, dz]);
        // plate joints, kerbs and a rail so the deck has a human scale
        for (let z = zm - dz / 2 + 4; z < zm + dz / 2 - 1; z += 4.5) kit.box(M.frame, [cx, top + 0.04, z], [w - 0.8, 0.08, 0.14]);
        for (let x = cx - w / 2 + 3; x < cx + w / 2 - 1; x += 5) kit.box(M.frame, [x, top + 0.035, zm], [0.12, 0.07, dz - 0.4]);
        for (const sx of [-1, 1]) kit.box(M.ochre, [cx + sx * (w / 2 - 0.5), top + 0.18, zm], [0.35, 0.36, dz]);
        for (let z = zm - dz / 2; z <= zm + dz / 2; z += 3) kit.beam(M.frame, [cx - w / 2 + 0.5, top, z], [cx - w / 2 + 0.5, top + 1.1, z], 0.07, 5);
        kit.beam(M.frame, [cx - w / 2 + 0.5, top + 1.1, zm - dz / 2], [cx - w / 2 + 0.5, top + 1.1, zm + dz / 2], 0.09, 5);
        for (let q = 0; q < rd.int(3, 8); q++) {
          const h = rd.range(0.8, 3.6);
          const sx = rd.range(1.4, 6);
          const sz = rd.range(1.4, 6);
          const px = cx + rd.range(-w / 2 + 3.5, w / 2 - 3.5);
          const pz = rd.range(z0 + 6, z1 - 6);
          const mat = rd.pick([M.steel, M.steelDark, M.ochre, M.white, M.hullTrim]);
          kit.chamfer(mat, [px, FLOOR + h / 2, pz], [sx, h, sz]);
          kit.chamfer(M.steelDark, [px, FLOOR + h + 0.12, pz], [sx * 0.7, 0.24, sz * 0.7]);
          for (let n = -1; n <= 1; n += 2) kit.box(M.steelDark, [px + n * sx * 0.28, FLOOR + h / 2, pz], [0.18, h + 0.08, sz + 0.08]);
        }
        for (let q = 0; q < 3; q++) {
          const pz = rd.range(zm - dz / 2 + 1, zm + dz / 2 - 1);
          kit.beam(rd() < 0.4 ? M.copper : M.hullTrim, [cx - w / 2 + 1, FLOOR + 0.45, pz], [cx + w / 2 - 1, FLOOR + 0.45, pz], rd.range(0.14, 0.34), 8);
        }
        for (let q = 0; q < 2; q++) {
          const px = cx + rd.range(-w / 2 + 3, w / 2 - 3);
          const pz = rd.range(zm - dz / 2 + 3, zm + dz / 2 - 3);
          const rad = rd.range(0.9, 2.1);
          kit.add(G.cyl(24), M.hullTrim, trs([px, FLOOR + 0.1, pz], [rad, 0.2, rad]));
          kit.torus(M.ochre, [px, FLOOR + 0.24, pz], rad * 0.75, 0.09, [Math.PI / 2, 0, 0], null, 28);
        }
      }
      if (rd() < 0.7) lamp(M.work, [(a + b) / 2, FLOOR + 0.5, (z0 + z1) / 2], [(b - a) * 0.4, 0.2, 0.6], rd() < 0.6 ? WARM : CYAN);
    }
  }
  // guide rails and lit lane markers beneath the ship
  for (const z of [-22, 22]) {
    kit.bar(M.ochre, [X0, FLOOR + 3.4, z], [X1, FLOOR + 3.4, z], 1.6, 0.8);
    for (let x = X0 + 4; x < X1; x += 12) lamp(M.work, [x, FLOOR + 4.1, z], [2.2, 0.25, 0.5], AMBER, 1, null, 0.5);
  }
  // fuel pipes along the floor
  for (let k = 0; k < 6; k++) {
    const z = -62 + k * 3;
    kit.beam(r.pick([M.copper, M.white, M.steel]), [X0, FLOOR + 3.2, z], [X1, FLOOR + 3.2, z], r.range(0.5, 1.1), 10);
    for (let x = X0 + 9; x < X1; x += r.range(18, 34)) kit.torus(M.steelDark, [x, FLOOR + 3.2, z], 1.25, 0.35, [0, Math.PI / 2, 0], null, 18);
  }

  // tank farm slung below the deck
  const rt = makeRng(seed, 'tanks');
  for (let i = 0; i < 13; i++) {
    const x = -300 + i * 47 + rt.range(-6, 6);
    for (const z of [-96, -48]) {
      if (rt() < 0.32) continue;
      const rad = rt.range(11, 17);
      const y = FLOOR - rad - 7;
      const mat = rt.pick([M.white, M.white, M.foil, M.hullLight]);
      if (rt() < 0.62) {
        kit.sphere(mat, [x, y, z], rad, null, 32, 20);
        kit.torus(M.steelDark, [x, y, z], rad * 1.005, 0.55, [Math.PI / 2, 0, 0], null, 40);
        kit.torus(M.ochre, [x, y + rad * 0.55, z], rad * 0.835, 0.35, [Math.PI / 2, 0, 0], null, 40);
      } else {
        const len = rad * 1.9;
        kit.beam(mat, [x - len / 2, y, z], [x + len / 2, y, z], rad * 0.72, 24);
        kit.sphere(mat, [x - len / 2, y, z], rad * 0.72, null, 24, 16);
        kit.sphere(mat, [x + len / 2, y, z], rad * 0.72, null, 24, 16);
        for (let q = -2; q <= 2; q++) kit.torus(M.steelDark, [x + (q * len) / 5, y, z], rad * 0.735, 0.4, [0, Math.PI / 2, 0], null, 32);
      }
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        kit.beam(M.steel, [x + dx * rad * 0.5, y + rad * 0.55, z + dz * rad * 0.5], [x + dx * rad * 0.8, FLOOR, z + dz * rad * 0.35], 0.6, 6);
      kit.beam(M.copper, [x, y + rad, z], [x, FLOOR, z], 0.9, 8);
      beacon([x, y - rad - 0.8, z], AMBER, 0.6);
    }
  }

  // ------------------------------------------------------------------ +Z side (kept low and open)
  for (const x of POSTS) {
    kit.truss(M.steel, [x, FLOOR, FRONT], [x, -44, FRONT], 5, 7, 0.45, 0.18, V(1, 0, 0));
    kit.chamfer(M.ochre, [x, -42, FRONT], [6.4, 3, 6.4]);
    beacon([x, -39.5, FRONT], AMBER, 0.7);
  }
  kit.truss(M.steel, [X0, -46, FRONT], [X1, -46, FRONT], 4.4, 8, 0.4, 0.17);
  catwalk([X0, -42.4, FRONT - 4], [X1, -42.4, FRONT - 4], 2.8);
  for (const x of [-258, -18, 222]) {
    floodlight([x, -34, FRONT - 3], V(x * 0.85, 0, 0));
  }

  // ------------------------------------------------------------------ roof and arches
  for (const x of ARCHES) {
    kit.truss(M.steel, [x, FLOOR, FRONT], [x, ROOF, FRONT], 5.6, 8, 0.5, 0.2, V(1, 0, 0));
    kit.truss(M.steel, [x, ROOF, BACK], [x, ROOF, FRONT], 7, 9, 0.52, 0.22);
    kit.chamfer(M.steelDark, [x, ROOF, FRONT], [9, 9, 9]);
    kit.chamfer(M.ochre, [x, ROOF, 0], [10, 3.4, 10]);
    for (const z of [-90, -45, 45, 90]) floodlight([x + (x > 0 ? -5 : 5), ROOF - 6, z], V(x * 0.7, 0, 0));
    beacon([x, ROOF + 6, FRONT], RED, 1.2);
    beacon([x, ROOF + 6, BACK], RED, 1.2);
    // knee braces
    for (const z of [BACK, FRONT]) {
      const s = Math.sign(z);
      kit.beam(M.steel, [x, ROOF - 24, z], [x, ROOF, z - s * 24], 0.9, 8);
    }
  }
  for (let x = X0 + 30; x < X1; x += 58) {
    beacon([x, ROOF + 5, BACK], WHITE, 0.7);
    if (r() < 0.7) dish(kit, M, V(x, ROOF + 10, BACK - 1), r.range(3, 6), V(r.range(-1, 1), 1, r.range(-1, 0.2)));
    const h = r.range(10, 30);
    kit.beam(M.steel, [x + 14, ROOF + 3, BACK], [x + 14, ROOF + 3 + h, BACK], 0.3, 6);
    beacon([x + 14, ROOF + 3.6 + h, BACK], RED, 0.5);
  }

  // ------------------------------------------------------------------ flight gates on the +Z corridor
  const gate = (x, cy, cz, key) => {
    const w = 15;
    const y0 = cy - w;
    const y1 = cy + w;
    const z0 = cz - w * 0.82;
    const z1 = cz + w;
    for (const [a, b] of [
      [
        [x, y0, z0],
        [x, y1, z0],
      ],
      [
        [x, y0, z1],
        [x, y1, z1],
      ],
    ])
      kit.truss(M.ochre, a, b, 2.4, 3, 0.24, 0.1, V(1, 0, 0));
    kit.truss(M.ochre, [x, y1, z0], [x, y1, z1], 2.4, 3, 0.24, 0.1);
    kit.truss(M.ochre, [x, y0, z0], [x, y0, z1], 2.4, 3, 0.24, 0.1);
    for (const y of [y0, y1]) for (const z of [z0, z1]) kit.chamfer(M.steelDark, [x, y, z], [3.6, 3.6, 3.6]);
    for (let i = 1; i < 6; i++) {
      const y = y0 + (i / 6) * (y1 - y0);
      lamp(M.work, [x - 1.5, y, z0 + 1.3], [0.3, 1.8, 0.3], WARM, 1, null, i / 7);
      lamp(M.work, [x - 1.5, y, z1 - 1.3], [0.3, 1.8, 0.3], WARM, 1, null, i / 7);
      const z = z0 + (i / 6) * (z1 - z0);
      lamp(M.work, [x - 1.5, y1 - 1.3, z], [0.3, 0.3, 1.6], WARM);
    }
    beacon([x, y1 + 2.8, cz], AMBER, 0.8);
    // the gate stands on a mast off the keel deck, braced to the outer rail
    kit.truss(M.steel, [x, FLOOR, z1], [x, y0, z1], 3.6, 5, 0.34, 0.14, V(1, 0, 0));
    kit.beam(M.steel, [x, FLOOR, FRONT], [x, y0 - 22, z1], 0.8, 8);
    const R = atlas.rects['num' + key];
    kit.chamfer(M.steelDark, [x, y1 + 0.2, z1 + 4.6], [1, 6, 8]);
    decals.flat(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x - 0.56, y1 + 0.2, z1 + 4.6), 7, 7 / R.aspect, 'num' + key);
  };
  gate(-196, 50, 92, 1);
  gate(-30, 49, 85, 2);
  gate(120, 38, 81, 3);

  // ------------------------------------------------------------------ end structures
  const tower = (x, z, top, key) => {
    const rr = makeRng(seed, 'tower' + key);
    kit.truss(M.steel, [x, FLOOR, z], [x, top, z], 10, 11, 0.8, 0.3, V(1, 0, 0));
    for (const y of [FLOOR + 40, -8, 52]) {
      if (y > top - 20) continue;
      kit.add(G.cyl(24), M.white, trs([x, y, z], [13, 11, 13]));
      kit.torus(M.ochre, [x, y + 5.6, z], 13.2, 0.8, [Math.PI / 2, 0, 0], null, 40);
      kit.torus(M.steelDark, [x, y - 5.6, z], 13.2, 0.8, [Math.PI / 2, 0, 0], null, 40);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        for (const dy of [-2.4, 1.8]) {
          if (rr() < 0.2) continue;
          lights.add(G.box(), M.window, trs([x + Math.cos(a) * 13.1, y + dy, z + Math.sin(a) * 13.1], [0.2, 1.5, 1.4], [0, -a, 0]), {
            color: (rr() < 0.75 ? WARM : COOL).clone().multiplyScalar(rr.range(0.4, 1)),
            lamp: [x, rr(), 0, 1],
          });
        }
      }
      roofDetail(kit, M, rr, [x, y + 5.5, z], [16, 16], 18);
    }
    // observation crown
    kit.add(G.cone(1.35, 28), M.hullTrim, trs([x, top + 3, z], [12, 7, 12]));
    kit.add(G.cyl(28), M.glass, trs([x, top + 9, z], [16, 5, 16]));
    kit.add(G.cyl(28), M.white, trs([x, top + 12.4, z], [17, 2, 17]));
    kit.dome(M.hullLight, [x, top + 13.4, z], 9);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      lights.add(G.box(), M.window, trs([x + Math.cos(a) * 16.1, top + 9, z + Math.sin(a) * 16.1], [0.16, 3, 1.4], [0, -a, 0]), {
        color: (i % 9 < 6 ? COOL : WARM).clone().multiplyScalar(rr.range(0.5, 1.1)),
        lamp: [x, rr(), 0, 1],
      });
      kit.box(M.steel, [x + Math.cos(a) * 16.2, top + 9, z + Math.sin(a) * 16.2], [0.2, 5, 0.2]);
    }
    kit.beam(M.steel, [x, top + 20, z], [x, top + 52, z], 0.5, 8);
    for (const h of [30, 40]) kit.beam(M.steel, [x - 5, top + h, z], [x + 5, top + h, z], 0.2, 5);
    beacon([x, top + 53, z], RED, 1.2);
    dish(kit, M, V(x + 8, top + 19, z - 4), 4.6, V(1, 0.8, -0.4));
  };
  tower(X0 - 30, BACK - 26, 122, 1);
  tower(X1 + 24, BACK - 34, 70, 2);
  for (const [x, y] of [
    [X0 - 30, FLOOR],
    [X0 - 30, 40],
    [X1 + 24, FLOOR],
    [X1 + 24, 40],
  ]) {
    kit.truss(M.steel, [x, y, BACK - 26], [x < 0 ? X0 : X1, y, BACK], 5, 7, 0.4, 0.18);
  }

  // habitat drum cluster under the stern end
  {
    const rr = makeRng(seed, 'habitat');
    const base = [X0 - 52, FLOOR - 14, -52];
    kit.beam(M.white, [base[0] - 30, base[1], base[2]], [base[0] + 34, base[1], base[2]], 15, 32);
    for (const dx of [-30, -8, 14, 34]) kit.torus(M.steelDark, [base[0] + dx, base[1], base[2]], 15.4, 1.3, [0, Math.PI / 2, 0], null, 48);
    kit.sphere(M.hullTrim, [base[0] - 30, base[1], base[2]], 15, null, 28, 18);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      for (let dx = -26; dx <= 30; dx += 3.4) {
        if (rr() < 0.55 || Math.sin(a * 5) < -0.2) continue;
        lights.add(G.box(), M.window, trs([base[0] + dx, base[1] + Math.cos(a) * 15.1, base[2] + Math.sin(a) * 15.1], [1.5, 0.9, 0.2], [a - Math.PI / 2, 0, 0]), {
          color: (rr() < 0.7 ? WARM : COOL).clone().multiplyScalar(rr.range(0.35, 1)),
          lamp: [base[0] + dx, rr(), 0, 1],
        });
      }
    }
    kit.truss(M.steel, [base[0] + 40, base[1], base[2]], [X0, FLOOR, -34], 6, 7, 0.45, 0.2);
  }

  // solar arrays on long booms behind the back wall
  const array = (x, y, z, rotX, w, h) => {
    const m = trs([x, y, z], null, [rotX, 0, 0]);
    kit.push(m);
    kit.box(M.solar, [0, 0, 0], [w, 0.5, h]);
    for (let i = 0; i <= 8; i++) kit.box(M.white, [-w / 2 + (i / 8) * w, 0.32, 0], [0.45, 0.18, h]);
    for (let j = 0; j <= 12; j++) kit.box(M.steel, [0, 0.32, -h / 2 + (j / 12) * h], [w, 0.14, 0.2]);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 12; j++) kit.box(M.steelDark, [-w / 2 + ((i + 0.5) / 8) * w, 0.29, -h / 2 + ((j + 0.5) / 12) * h], [0.1, 0.06, h / 12]);
    kit.beam(M.steel, [0, -1, -h / 2], [0, -1, h / 2], 0.8, 8);
    kit.pop();
  };
  for (const x of [-236, -150, 98, 184]) {
    for (const [y, tilt] of [
      [96, 0.5],
      [-74, -0.5],
    ]) {
      kit.truss(M.steel, [x, y > 0 ? 44 : -34, BACK - 4], [x, y, BACK - 62], 3, 5, 0.28, 0.12);
      array(x - 21, y, BACK - 92, tilt, 38, 66);
      array(x + 21, y, BACK - 92, tilt, 38, 66);
    }
  }
  // thermal radiators fanned below: three hinged leaves of tiles each, plumbed from
  // a pump header, no two hanging at quite the same angle
  const rad = makeRng(seed, 'radiatorBank');
  for (let i = 0; i < 6; i++) {
    const x = -150 + i * 62;
    kit.push(trs([x, FLOOR - 14, 74], null, [rad.range(-0.09, 0.09), rad.range(-0.22, 0.22), 0]));
    // pump header and hanger
    kit.chamfer(M.steelDark, [0, 0, 0], [37, 3.4, 3.2]);
    kit.beam(M.copper, [-17, 2.1, 0.8], [17, 2.1, 0.8], 0.55, 10);
    kit.beam(M.steel, [-17, 2.1, -0.8], [17, 2.1, -0.8], 0.4, 8);
    for (const px of [-13, 0, 13]) {
      kit.chamfer(M.hullTrim, [px, 0, 1.9], [4.2, 2.4, 1]);
      kit.beam(M.steel, [px, 1.6, 0], [px * 0.35, 14, -2], 0.5, 8);
    }
    for (let leaf = -1; leaf <= 1; leaf++) {
      kit.push(trs([leaf * 12.1, -2.4, leaf === 0 ? 0.35 : -0.35], null, [0, leaf * 0.12, 0]));
      kit.box(M.steelDark, [0, -19.4, 0], [11.4, 38.6, 0.35]);
      for (const face of [-1, 1]) {
        for (let row = 0; row < 7; row++) {
          const y = -3.1 - row * 5.45;
          for (const col of [-1, 1]) {
            const roll = rad();
            const skin = roll < 0.08 ? M.hullTrim : roll < 0.3 ? M.hullLight : M.white;
            kit.box(skin, [col * 2.72, y, face * 0.28], [5.0, 4.95, 0.22]);
            for (const s of [-1.5, 0, 1.5]) kit.box(M.steel, [col * 2.72 + s, y, face * 0.43], [0.16, 4.7, 0.1]);
          }
          kit.beam(M.copper, [-5.4, y + 2.72, face * 0.42], [5.4, y + 2.72, face * 0.42], 0.14, 6);
        }
        kit.beam(M.copper, [0, -0.4, face * 0.46], [0, -38.4, face * 0.46], 0.26, 8);
      }
      for (const ex of [-5.75, 5.75]) kit.beam(M.hullTrim, [ex, 0, 0], [ex, -38.8, 0], 0.34, 8);
      kit.beam(M.hullTrim, [-5.75, -38.8, 0], [5.75, -38.8, 0], 0.45, 8);
      // hinge knuckles to the header
      for (const hx of [-3.5, 3.5]) kit.beam(M.steel, [hx - 0.9, 0.35, 0], [hx + 0.9, 0.35, 0], 0.6, 10);
      kit.pop();
    }
    kit.pop();
    lamp(M.work, [x, FLOOR - 56, 74.9], [30, 0.4, 0.3], AMBER);
  }

  // slack cables strung between structures
  const rc = makeRng(seed, 'cables');
  for (let i = 0; i < 34; i++) {
    const x = rc.range(X0, X1 - 70);
    const len = rc.range(30, 90);
    const y = rc.pick([ROOF - 8, 40, -38]);
    const sag = rc.range(6, 18);
    let prev = [x, y, BACK + 5];
    for (let k = 1; k <= 12; k++) {
      const f = k / 12;
      const p = [x + len * f, y - sag * 4 * f * (1 - f), BACK + 5 + rc.range(-0.1, 0.1)];
      kit.beam(M.rubber, prev, p, 0.2, 4);
      prev = p;
    }
  }

  kit.build(group, { name: 'yardKit' });
  lights.build(group, { name: 'yardLights' });
  group.add(decals.build());

  return { group, walkways, floodlights };
}

// ---------------------------------------------------------------------------
// Cranes on the roof girder. Each lowers one of the missing ship modules.
export function createCranes({ materials: M, seed, group, superstructure }) {
  const specs = [
    { module: 'mast', park: -172, top: 12 },
    { module: 'bridge', park: -132, top: 6 },
    { module: 'spineA', park: -70, top: 9 },
    { module: 'spineB', park: -20, top: 9 },
    { module: 'foreDish', park: 112, top: 5 },
    { module: null, park: 196, top: 0 },
    { module: null, park: -262, top: 0 },
  ];
  const BOOM_Y = 124;
  const cranes = specs.map((spec, index) => {
    const g = new THREE.Group();
    group.add(g);
    const body = new Kit();
    const lights = new Kit();
    // carriage riding the roof girder
    body.chamfer(M.ochre, [0, ROOF + 5.5, BACK], [15, 6, 11]);
    body.chamfer(M.steelDark, [0, ROOF + 9.4, BACK], [9, 2.2, 7]);
    for (const dx of [-6, 6]) body.add(G.cyl(16), M.rubber, trs([dx, ROOF + 3.4, BACK], [1.5, 12, 1.5], [Math.PI / 2, 0, 0]));
    body.chamfer(M.ochre, [0, BOOM_Y + 2, BACK + 6], [8, 12, 4]);
    body.chamfer(M.glass, [0, BOOM_Y - 5, BACK + 9], [5.4, 4.4, 4]);
    for (const dx of [-1.8, 0, 1.8])
      lights.box(M.window, [dx, BOOM_Y - 5, BACK + 11.1], [1.4, 2.2, 0.15], null, { color: WARM.clone(), lamp: [spec.park, 0.2 + dx * 0.1, 0, 1] });
    lights.sphere(M.nav, [0, ROOF + 12, BACK], 1, { color: AMBER.clone(), lamp: [spec.park, index / 7, 0, 2] }, 10, 8);
    body.build(g);
    lights.build(g);

    // boom (stretched to reach whatever it is working on)
    const boom = new THREE.Group();
    g.add(boom);
    const bk = new Kit();
    bk.truss(M.ochre, [0, 0, 0], [0, 0, 100], 4.4, 5, 0.36, 0.15);
    bk.chamfer(M.steelDark, [0, 0, 100], [6, 5.4, 3]);
    bk.build(boom);
    boom.position.set(0, BOOM_Y, BACK + 6);

    // trolley + spreader + cables
    const trolley = new THREE.Group();
    g.add(trolley);
    const tk = new Kit();
    tk.chamfer(M.steelDark, [0, -3.2, 0], [7.4, 2.4, 6]);
    tk.chamfer(M.ochre, [0, -4.8, 0], [4, 1.4, 4]);
    tk.build(trolley);
    const hook = new THREE.Group();
    g.add(hook);
    const hk = new Kit();
    const hl = new Kit();
    hk.chamfer(M.ochre, [0, 0, 0], [13, 1.4, 2.4]);
    hk.chamfer(M.ochre, [0, 0, 0], [2.4, 1.4, 8]);
    hk.chamfer(M.steelDark, [0, 1.4, 0], [3.4, 1.8, 3.4]);
    for (const [dx, dz] of [
      [-6, 0],
      [6, 0],
      [0, -3.5],
      [0, 3.5],
    ]) {
      hk.beam(M.steel, [dx, -0.5, dz], [dx, -3.4, dz], 0.3, 6);
      hk.chamfer(M.rubber, [dx, -3.8, dz], [1.6, 0.8, 1.6]);
    }
    hl.box(M.work, [0, -0.9, 0], [3, 0.3, 1.4], null, { color: WHITE.clone(), lamp: [spec.park, 0.5, 0, 1] });
    hk.build(hook);
    hl.build(hook);
    const cableGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 5);
    const cables = [-2.6, 2.6].map((dx) => {
      const c = new THREE.Mesh(cableGeo, M.rubber);
      c.userData.dx = dx;
      g.add(c);
      return c;
    });
    return { spec, g, boom, trolley, hook, cables, module: spec.module && superstructure.modules.find((m) => m.name === spec.module) };
  });

  const off = new THREE.Vector3();
  function setAssembly(p) {
    for (const c of cranes) {
      let x = c.spec.park;
      let z = -52;
      let hookY = 96;
      if (c.module) {
        const m = c.module;
        superstructure.offsetAt(m, p, off);
        const lock = m.start + m.dur;
        const release = smooth(lock + 0.005, lock + 0.09, p);
        x = m.centre.x + off.x;
        z = m.centre.z + off.z;
        const held = m.centre.y + off.y + c.spec.top + 3.8;
        hookY = held + (115 - held) * release;
      } else {
        z = c.spec.park > 0 ? -66 : -90;
        hookY = 106;
      }
      c.g.position.x = x;
      const reach = z - (BACK + 6) + 6;
      c.boom.scale.z = reach / 100;
      c.trolley.position.set(0, BOOM_Y, z);
      c.hook.position.set(0, hookY, z);
      const top = BOOM_Y - 5.4;
      const bottom = hookY + 2.2;
      for (const cable of c.cables) {
        const len = Math.max(0.1, top - bottom);
        cable.position.set(cable.userData.dx, bottom + len / 2, z);
        cable.scale.y = len;
      }
    }
  }
  return { cranes, setAssembly };
}

// ---------------------------------------------------------------------------
// Docking clamps and umbilicals. 0 = gripping the ship, 1 = fully withdrawn.
export function createClamps({ materials: M, seed, group }) {
  const clamps = [];
  const anchors = [];
  const stations = [-104, -34, 68, 168];

  // collars, bolted flanges, side lines and service panels break up the plain box
  const dress = (k, w, h, lengthZ, step) => {
    for (let z = 1.2; z < lengthZ - 1; z += step) {
      for (const s of [-1, 1]) {
        k.box(M.steelDark, [0, s * (h / 2 + 0.06), z], [w + 0.36, 0.22, 0.42]);
        k.box(M.steelDark, [s * (w / 2 + 0.06), 0, z], [0.22, h + 0.36, 0.42]);
        for (let t = -0.36; t <= 0.37; t += 0.24) {
          k.add(G.cyl(6), M.steel, trs([t * w, s * (h / 2 + 0.22), z], [0.13, 0.14, 0.13]));
          k.add(G.cyl(6), M.steel, trs([s * (w / 2 + 0.22), t * h, z], [0.13, 0.14, 0.13], [0, 0, Math.PI / 2]));
        }
      }
      if (z + step < lengthZ) {
        for (const s of [-1, 1]) {
          // lightening recess and a diagonal stiffener on each flank
          k.box(M.rubber, [s * (w / 2 + 0.01), 0, z + step / 2], [0.05, h * 0.5, step * 0.62]);
          k.beam(M.steelDark, [s * (w / 2 + 0.14), -h * 0.28, z + 0.3], [s * (w / 2 + 0.14), h * 0.28, z + step - 0.3], 0.13, 6);
          k.chamfer(M.hullLight, [s * w * 0.18, s * (h / 2 + 0.18), z + step / 2], [w * 0.2, 0.34, step * 0.4]);
        }
      }
    }
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) k.beam(M.steel, [sx * w * 0.5, sy * h * 0.5, 0.3], [sx * w * 0.5, sy * h * 0.5, lengthZ - 0.3], 0.24, 6);
    for (const off of [-1.1, -0.4, 0.4, 1.1]) k.beam(off > 0 ? M.copper : M.rubber, [off, -h / 2 - 0.35, 0.6], [off, -h / 2 - 0.35, lengthZ - 0.6], 0.17, 6);
  };

  const segment = (parent, mat, w, h, lengthZ, detail) => {
    const g = new THREE.Group();
    const k = new Kit();
    k.chamfer(mat, [0, 0, lengthZ / 2], [w, h, lengthZ]);
    dress(k, w, h, lengthZ, w * 0.62);
    detail(k);
    k.build(g);
    parent.add(g);
    return g;
  };

  for (const x of stations) {
    for (const side of [1, -1]) {
      const W = station(x).W;
      const contact = V(x, -0.4, side * (W + 0.9));
      const shoulder = side < 0 ? V(x, -30, BACK + 5) : V(x, -48, 112);
      const dir = contact.clone().sub(shoulder);
      const length = dir.length();
      dir.normalize();

      // fixed base
      const base = new Kit();
      const bl = new Kit();
      if (side > 0) {
        base.truss(M.steel, [x, FLOOR, 112], [x, -53, 112], 9, 8, 0.7, 0.28, V(1, 0, 0));
        base.beam(M.steel, [x, FLOOR, FRONT], [x, -56, 114], 1.4, 8);
        base.beam(M.steel, [x, FLOOR, 78], [x, -56, 110], 1.4, 8);
        base.chamfer(M.steelDark, [x, -51, 112], [14, 6, 14]);
      } else {
        base.chamfer(M.steelDark, [x, -30, BACK + 4], [16, 14, 8]);
        base.beam(M.steel, [x, -56, BACK], [x, -35, BACK + 14], 1.4, 8);
      }
      base.add(G.cyl(24), M.ochre, trs([shoulder.x, shoulder.y, shoulder.z], [4.4, 15, 4.4], [0, 0, Math.PI / 2]));
      base.add(G.cyl(18), M.steelDark, trs([shoulder.x, shoulder.y, shoulder.z], [2.2, 17, 2.2], [0, 0, Math.PI / 2]));
      for (const dx of [-8, 8])
        bl.sphere(M.nav, [shoulder.x + dx, shoulder.y + 5.6, shoulder.z], 0.9, { color: AMBER.clone(), lamp: [x, (dx > 0 ? 0.5 : 0) + side * 0.2, 0, 3] }, 10, 8);
      base.build(group);
      bl.build(group);

      // swinging arm: local +Z runs from the shoulder to the contact point
      const pivot = new THREE.Group();
      pivot.position.copy(shoulder);
      const rest = new THREE.Quaternion();
      {
        const z = dir.clone();
        const xx = V(1, 0, 0);
        const y = new THREE.Vector3().crossVectors(z, xx).normalize();
        if (y.y < 0) {
          y.negate();
          xx.negate();
        }
        rest.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, y, z));
      }
      pivot.quaternion.copy(rest);
      group.add(pivot);

      const reach = length - 5.5; // arm tip, pads add the rest
      const l1 = reach * 0.36;
      const s1 = segment(pivot, M.ochre, 8.4, 8.4, l1, (k) => {
        k.chamfer(M.steelDark, [0, 0, l1 - 1], [9.6, 9.6, 2.4]);
        k.chamfer(M.steelDark, [0, 0, 5], [9.2, 9.2, 1.6]);
        for (let z = 9; z < l1 - 4; z += 6) {
          k.box(M.rubber, [4.25, 0, z], [0.2, 5.4, 3]);
          k.box(M.rubber, [-4.25, 0, z], [0.2, 5.4, 3]);
        }
        k.beam(M.white, [0, -6.6, 3], [0, -6.6, l1 * 0.55], 1.4, 12);
        k.beam(M.hullLight, [0, -6.6, l1 * 0.55], [0, -5.4, l1 - 1.5], 0.8, 10);
        k.beam(M.copper, [3, 4.8, 2], [3, 4.8, l1 - 2], 0.4, 8);
        k.beam(M.rubber, [-3, 4.8, 2], [-3, 4.8, l1 - 2], 0.55, 8);
      });
      const l2 = reach * 0.36;
      const s2 = segment(pivot, M.steel, 6.4, 6.4, l2, (k) => {
        k.chamfer(M.ochre, [0, 0, l2 - 1], [7.4, 7.4, 2]);
        for (let z = 3; z < l2 - 3; z += 4) k.box(M.ochre, [0, 3.3, z], [5.6, 0.25, 1.4]);
        k.beam(M.white, [2.2, 3.9, 1], [2.2, 3.9, l2 - 2], 0.35, 8);
      });
      const l3 = reach * 0.36;
      const s3 = segment(pivot, M.hullTrim, 4.8, 4.8, l3, (k) => {
        k.chamfer(M.steelDark, [0, 0, l3 - 1], [6, 6, 2.2]);
        for (let z = 2; z < l3 - 3; z += 2.6) k.box(M.rubber, [0, 2.5, z], [3.6, 0.18, 0.7]);
      });

      // jaw head: counter-rotated so the pad lies flat on the hull
      const head = new THREE.Group();
      pivot.add(head);
      const hk = new Kit();
      const hl = new Kit();
      hk.add(G.cyl(18), M.steelDark, trs([0, 0, 1.2], [2.4, 7.6, 2.4], [0, 0, Math.PI / 2]));
      hk.chamfer(M.ochre, [0, 0, 3.2], [16, 4.6, 2.2]);
      hk.chamfer(M.steelDark, [0, 0, 4.4], [15, 5.6, 0.7]);
      for (let px = -6; px <= 6; px += 3) hk.chamfer(M.rubber, [px, 0, 5.05], [2.4, 4.6, 0.7]);
      for (const sx of [-8.4, 8.4]) {
        hk.chamfer(M.ochre, [sx, 0, 3.4], [1.2, 6.4, 3]);
        hl.sphere(M.nav, [sx, 3.8, 3.4], 0.6, { color: AMBER.clone(), lamp: [x, sx > 0 ? 0.3 : 0.8, 0, 3] }, 8, 6);
      }
      for (let px = -7.2; px <= 7.3; px += 0.9) {
        for (const py of [-1.9, 1.9]) hk.add(G.cyl(6), M.steel, trs([px, py, 2.0], [0.17, 0.2, 0.17], [Math.PI / 2, 0, 0]));
      }
      for (const sx of [-1, 1]) {
        // hydraulic rams and their feed lines
        hk.beam(M.steelDark, [sx * 5.6, 2.9, 0.4], [sx * 5.6, 2.9, 3.0], 0.62, 12);
        hk.beam(M.white, [sx * 5.6, 2.9, 3.0], [sx * 5.6, 2.9, 4.4], 0.34, 12);
        hk.beam(M.copper, [sx * 5.6, 3.5, 0.8], [sx * 2.2, 2.6, 0.2], 0.16, 6);
        hk.beam(M.rubber, [sx * 5.6, 2.3, 0.8], [sx * 2.8, -2.6, 0.2], 0.2, 6);
        hk.chamfer(M.steelDark, [sx * 3.4, -3, 3.1], [3, 1.4, 1.6]);
        hk.box(M.hullLight, [sx * 3.4, -3.75, 3.1], [2.2, 0.12, 1]);
        for (let i = 0; i < 4; i++) hk.box(M.rubber, [sx * (6.4 + i * 0.45), -2.38, 3.2], [0.2, 0.1, 2], [0, 0.5 * sx, 0]);
      }
      hk.build(head);
      hl.build(head);
      const jaws = [1, -1].map((s) => {
        const j = new THREE.Group();
        j.position.set(0, s * 3, 3.4);
        const k = new Kit();
        k.chamfer(M.steel, [0, s * 0.9, 1.3], [11, 1.2, 3.4]);
        k.chamfer(M.rubber, [0, s * 0.55, 2.8], [10, 0.7, 1.2]);
        for (const px of [-4, 4]) k.beam(M.white, [px, s * 0.5, -0.8], [px, s * 1.1, 1.4], 0.35, 8);
        k.build(j);
        head.add(j);
        j.userData.s = s;
        return j;
      });

      const anchor = new THREE.Object3D();
      anchor.position.set(0, 0, 5.4);
      head.add(anchor);
      anchors.push(anchor);
      clamps.push({ pivot, rest, s1, s2, s3, head, jaws, l1, l2, l3, reach, length, side, dir, x });
    }
  }

  // umbilical booms from the back wall to ship couplings
  const hoses = [];
  for (const x of [-132, -66, 22, 112]) {
    const W = station(x).W;
    const from = V(x, 24, BACK + 6);
    const to = V(x, 7.6, -W * 0.86);
    const pivot = new THREE.Group();
    pivot.position.copy(from);
    group.add(pivot);
    const d = to.clone().sub(from);
    const k = new Kit();
    const l = new Kit();
    for (let h = 0; h < 3; h++) {
      const curve = new THREE.CatmullRomCurve3([
        V((h - 1) * 2.2, 0, 0),
        d.clone().multiplyScalar(0.3).add(V((h - 1) * 2.6, -9 - h * 1.5, 0)),
        d.clone().multiplyScalar(0.72).add(V((h - 1) * 1.8, -6 - h, 0)),
        d.clone().add(V((h - 1) * 1.4, 0, 0)),
      ]);
      const geo = new THREE.TubeGeometry(curve, 60, 0.75 - h * 0.1, 8);
      mesh(geo, [M.rubber, M.copper, M.hullTrim][h], pivot);
      for (let i = 1; i < 14; i++) {
        const p = curve.getPoint(i / 14);
        const t = curve.getTangent(i / 14);
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), t);
        k.add(G.cyl(10), M.steelDark, new THREE.Matrix4().compose(p, q, V(1.05 - h * 0.12, 0.6, 1.05 - h * 0.12)));
      }
    }
    k.chamfer(M.ochre, [d.x, d.y, d.z], [7, 3.6, 3]);
    k.chamfer(M.steelDark, [d.x, d.y, d.z + 1.8], [5.6, 2.8, 0.9]);
    l.box(M.nav, [d.x, d.y + 2.2, d.z], [1.2, 0.5, 0.5], null, { color: AMBER.clone(), lamp: [x, 0.4, 0, 3] });
    k.chamfer(M.steelDark, [0, 0, -2], [9, 7, 4]);
    k.build(pivot);
    l.build(pivot);
    hoses.push({ pivot, d });
  }

  const q = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0);
  function setClamps(p) {
    clamps.forEach((c, i) => {
      const lag = (i % 4) * 0.045;
      const open = easeInOut(clamp((p - lag) / 0.26)); // jaws unlatch, head backs off
      const pull = easeInOut(clamp((p - 0.18 - lag) / 0.6)); // arm telescopes home
      const swing = easeInOut(clamp((p - 0.45 - lag) / 0.4)); // and tips away
      const minReach = c.side < 0 ? c.reach * 0.4 : c.reach * 0.27;
      const reach = c.reach - 4 * open - (c.reach - 4 - minReach) * pull;
      const tip = reach;
      // nested segments slide inside one another
      const f = clamp((c.reach - reach) / (c.reach - minReach));
      c.s1.position.z = 0;
      c.s2.position.z = (c.l1 - 3) * (1 - f) + 2 * f;
      c.s3.position.z = Math.max(2, tip - c.l3);
      // swing down (away from the hull) about the shoulder's X axis
      q.setFromAxisAngle(AX, (c.side < 0 ? 1 : -1) * swing * 0.22);
      c.pivot.quaternion.copy(q).multiply(c.rest);
      c.head.position.set(0, 0, tip);
      // keep the pad vertical against the hull while the arm is angled
      c.head.rotation.x = Math.asin(clamp(c.dir.y, -1, 1));
      for (const j of c.jaws) j.rotation.x = -j.userData.s * open * 0.9;
    });
    hoses.forEach((h, i) => {
      const k = easeInOut(clamp((p - 0.08 - i * 0.05) / 0.62));
      h.pivot.rotation.x = k * 1.32;
    });
  }
  return { setClamps, anchors };
}
