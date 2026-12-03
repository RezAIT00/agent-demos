// Everything that moves by itself: utility drones, welding drones with live arcs,
// plate tugs, shuttles, suited workers and distant traffic. Positions are pure
// functions of t (or of the assembly progress, for the tugs).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeRng, clamp, smooth, easeInOut, trs, V } from './util.js';
import { point, normal, frame } from './loft.js';
import { CYAN, AMBER, RED, WHITE, WARM } from './materials.js';
import { buildHeroAstronaut } from './astronaut.js';

// ---------------------------------------------------------------- merged models
function part(geometry, matrix) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.applyMatrix4(matrix);
  return g;
}

class Model {
  constructor() {
    this.layers = new Map();
    this.xform = new THREE.Matrix4(); // applied to everything added afterwards
  }
  put(material, geometry, matrix) {
    if (!this.layers.has(material)) this.layers.set(material, []);
    this.layers.get(material).push(part(geometry, new THREE.Matrix4().multiplyMatrices(this.xform, matrix)));
    return this;
  }
  add(material, geometry, pos, size = null, rot = null) {
    return this.put(material, geometry, trs(pos, size, rot));
  }
  beam(material, a, b, radius, seg = 6) {
    const A = V(...a);
    const B = V(...b);
    const d = B.clone().sub(A);
    const len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, V(radius, len, radius));
    return this.put(material, new THREE.CylinderGeometry(1, 1, 1, seg), m);
  }
  // one InstancedMesh per material, all sharing instance transforms
  instance(parent, count, shadow = true) {
    const meshes = [];
    for (const [material, parts] of this.layers) {
      const g = mergeGeometries(parts);
      const m = new THREE.InstancedMesh(g, material, count);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.receiveShadow = shadow;
      parent.add(m);
      meshes.push(m);
    }
    return {
      meshes,
      set(i, matrix) {
        for (const m of meshes) m.setMatrixAt(i, matrix);
      },
      commit() {
        for (const m of meshes) m.instanceMatrix.needsUpdate = true;
      },
    };
  }
}

// Lamp instances that ride along with a model.
function lampSet(parent, geometry, material, specs, count) {
  // specs: [{offset: Vector3, color, mode, size: [x,y,z]}]
  const total = count * specs.length;
  const g = geometry.clone();
  const attr = new Float32Array(total * 4);
  const mesh = new THREE.InstancedMesh(g, material, total);
  for (let i = 0; i < count; i++) {
    specs.forEach((s, k) => {
      const idx = i * specs.length + k;
      attr.set([0, ((i * 0.6180339887 + k * 0.37) % 1 + 1) % 1, 0, s.mode], idx * 4);
      mesh.setColorAt(idx, s.color);
    });
  }
  g.setAttribute('aLamp', new THREE.InstancedBufferAttribute(attr, 4));
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(mesh);
  const locals = specs.map((s) => trs(s.offset, s.size));
  const m = new THREE.Matrix4();
  return {
    set(i, matrix) {
      locals.forEach((l, k) => mesh.setMatrixAt(i * specs.length + k, m.multiplyMatrices(matrix, l)));
    },
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
const cone = new THREE.CylinderGeometry(0.6, 1, 1, 12);
const ball = new THREE.SphereGeometry(1, 14, 10);
const lampGeo = new THREE.OctahedronGeometry(1, 1);

function droneModel(M, shell) {
  const m = new Model();
  m.add(shell, new RoundedBoxGeometry(2.1, 0.85, 1.7, 2, 0.22), [0, 0, 0]);
  m.add(M.droneDark, new RoundedBoxGeometry(1.7, 0.4, 1.3, 1, 0.1), [0, -0.55, 0]);
  m.add(M.droneWhite, box, [0, 0.52, -0.1], [1.1, 0.2, 0.9]);
  m.add(M.droneDark, ball, [0, 0.05, 0.9], [0.38, 0.36, 0.3]);
  m.add(M.glass, ball, [0, 0.07, 1.14], [0.22, 0.22, 0.12]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      m.beam(M.droneDark, [sx * 0.8, 0.05, sz * 0.6], [sx * 1.6, 0.15, sz * 1.15], 0.09);
      m.add(shell, cyl, [sx * 1.6, 0.15, sz * 1.15], [0.34, 0.52, 0.34]);
      m.add(M.droneDark, cone, [sx * 1.6, -0.22, sz * 1.15], [0.3, 0.24, 0.3]);
      m.add(M.droneWhite, cyl, [sx * 1.6, 0.45, sz * 1.15], [0.24, 0.09, 0.24]);
    }
    // manipulator arm
    m.beam(M.droneWhite, [sx * 0.6, -0.55, 0.5], [sx * 1.05, -1.25, 0.9], 0.09);
    m.beam(M.droneDark, [sx * 1.05, -1.25, 0.9], [sx * 0.55, -1.7, 1.75], 0.07);
    m.add(M.droneDark, ball, [sx * 1.05, -1.25, 0.9], [0.15, 0.15, 0.15]);
    m.beam(M.droneWhite, [sx * 0.55, -1.7, 1.75], [sx * 0.42, -1.72, 2.05], 0.035);
    m.beam(M.droneWhite, [sx * 0.55, -1.7, 1.75], [sx * 0.7, -1.72, 2.05], 0.035);
    m.add(M.droneWhite, cyl, [sx * 0.55, 0.05, -0.98], [0.22, 0.7, 0.22]);
    for (let k = 0; k < 4; k++) m.add(M.droneDark, box, [sx * 1.06, 0.08, -0.45 + k * 0.28], [0.06, 0.45, 0.12]);
  }
  m.beam(M.droneDark, [-0.5, 0.6, -0.4], [-0.75, 1.55, -0.6], 0.025);
  m.add(M.droneDark, box, [0.35, 0.68, -0.25], [0.5, 0.16, 0.4]);
  return m;
}
const droneLamps = (M) => [
  { offset: V(0, 0.34, 0.9), color: CYAN.clone(), mode: 1, size: [0.12, 0.055, 0.08] },
  { offset: V(-0.78, 1.6, -0.61), color: RED.clone(), mode: 2, size: [0.12, 0.12, 0.12] },
  { offset: V(0.75, 0.46, 0.7), color: AMBER.clone(), mode: 2, size: [0.11, 0.08, 0.11] },
  ...[
    [-1.6, -1.15],
    [1.6, -1.15],
    [-1.6, 1.15],
    [1.6, 1.15],
  ].map(([x, z]) => ({ offset: V(x, -0.37, z), color: new THREE.Color(0.12, 0.4, 1).multiplyScalar(0.55), mode: 1, size: [0.17, 0.05, 0.17] })),
];

function tugModel(M) {
  const m = new Model();
  m.add(M.droneShell, new RoundedBoxGeometry(2.8, 1.3, 2.2, 1, 0.3), [0, 0.9, 0]);
  m.add(M.droneDark, box, [0, 1.7, 0], [1.6, 0.4, 1.3]);
  m.add(M.droneDark, cyl, [0, 0.15, 0], [0.5, 0.4, 0.5]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      m.beam(M.droneWhite, [sx * 1.0, 0.5, sz * 0.8], [sx * 2.1, -0.75, sz * 1.7], 0.13);
      m.add(M.droneDark, cyl, [sx * 2.1, -0.82, sz * 1.7], [0.36, 0.18, 0.36]);
      m.add(M.droneDark, cone, [sx * 1.55, 1.45, sz * 1.0], [0.34, 0.5, 0.34], [Math.PI, 0, 0]);
      m.beam(M.droneDark, [sx * 1.0, 1.1, sz * 0.7], [sx * 1.55, 1.2, sz * 1.0], 0.12);
    }
  }
  return m;
}

function astronautModel(M) {
  const m = new Model();
  const suit = M.suit;
  const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8);
  m.add(suit, new RoundedBoxGeometry(0.58, 0.66, 0.36, 1, 0.13), [0, 1.16, 0]);
  m.add(suit, new RoundedBoxGeometry(0.46, 0.62, 0.26, 1, 0.06), [0, 1.22, -0.28]);
  m.add(M.droneDark, box, [0, 0.83, 0], [0.52, 0.09, 0.34]);
  m.add(suit, ball, [0, 1.7, 0], [0.23, 0.23, 0.23]);
  for (const s of [-1, 1]) {
    m.add(suit, capsule(0.12, 0.56), [s * 0.15, 0.45, 0], null, [0, 0, s * 0.04]);
    m.add(M.droneDark, box, [s * 0.16, 0.06, 0.05], [0.2, 0.13, 0.32]);
    m.add(suit, capsule(0.09, 0.28), [s * 0.37, 1.25, 0.02], null, [0, 0, s * 0.45]);
    m.add(suit, capsule(0.08, 0.28), [s * 0.45, 0.94, 0.14], null, [-0.7, 0, s * 0.05]);
    m.add(M.droneDark, ball, [s * 0.46, 0.8, 0.27], [0.085, 0.085, 0.085]);
    m.add(M.droneDark, cyl, [s * 0.13, 1.22, -0.42], [0.08, 0.5, 0.08]);
  }
  m.add(M.visor, ball, [0, 1.71, 0.09], [0.17, 0.145, 0.17]);
  m.add(M.suitOrange, box, [0, 1.3, 0.19], [0.28, 0.2, 0.04]);
  return m;
}

function shuttleModel(M) {
  const m = new Model();
  m.add(M.droneWhite, new RoundedBoxGeometry(17, 4.6, 6, 2, 1.7), [0, 0, 0]);
  m.add(M.glass, new RoundedBoxGeometry(3.4, 2, 4.8, 2, 0.8), [7.6, 0.9, 0]);
  m.add(M.droneDark, box, [-2, 2.5, 0], [8, 0.8, 3.4]);
  m.add(M.droneShell, new RoundedBoxGeometry(9, 3.4, 5.2, 1, 0.4), [-1.5, -3.6, 0]);
  for (let i = 0; i < 6; i++) m.add(M.droneDark, box, [-5.2 + i * 1.5, -3.6, 0], [0.22, 3.55, 5.35]);
  for (const s of [-1, 1]) {
    m.add(M.droneWhite, box, [-4.5, 0, s * 5.2], [5, 0.35, 5]);
    m.add(M.droneDark, cyl, [-6, 0, s * 8], [1.25, 7.5, 1.25], [0, 0, Math.PI / 2]);
    m.add(M.droneShell, cyl, [-3.4, 0, s * 8], [1.36, 1.1, 1.36], [0, 0, Math.PI / 2]);
    m.add(M.droneDark, cone, [-10.5, 0, s * 8], [1.1, 1.5, 1.1], [0, 0, Math.PI / 2]);
    m.add(M.droneShell, box, [1, 0, s * 3.05], [9, 0.7, 0.12]);
    for (let i = 0; i < 9; i++) m.add(M.glass, box, [-3 + i * 0.95, 0.9, s * 3.02], [0.55, 0.45, 0.1]);
    m.beam(M.droneDark, [-7, 2.2, s * 1.4], [-9.5, 5, s * 2.2], 0.2);
  }
  m.add(M.droneDark, cyl, [-9, 0, 0], [1.6, 1.6, 1.6], [0, 0, Math.PI / 2]);
  return m;
}

export function createCrew({ materials: M, seed, root, hull, yard, superstructure }) {
  const group = new THREE.Group();
  group.name = 'crew';
  root.add(group);
  const lampMat = M.nav;

  const flight = [
    [-372, 62, 150],
    [-278, 54, 106],
    [-170, 48, 92],
    [-60, 52, 86],
    [45, 44, 82],
    [150, 36, 80],
    [240, 40, 90],
    [335, 62, 138],
  ].map((p) => V(...p));
  const path = new THREE.CatmullRomCurve3(flight).getPoints(160);
  const clearOfPath = (p, d) => path.every((q) => q.distanceTo(p) > d);
  const weldPos = V(36, 23.1, 21.6);

  // ------------------------------------------------------------- utility drones
  const rd = makeRng(seed, 'drones');
  const drones = [];
  const pushDrone = (home, look, spread) => {
    if (!clearOfPath(home, 9) || home.distanceTo(weldPos) < 34) return;
    const s = home.z >= 0 ? 1 : -1;
    // where it waits out the launch: against the yard walls or the keel deck
    const safe = home.y < -30 ? V(home.x - 10, -74 - rd() * 8, home.z * 0.8) : V(home.x - 25, rd.range(-20, 85), s * rd.range(112, 130));
    if (s < 0 && home.y >= -30) safe.z = -rd.range(112, 124);
    drones.push({
      home,
      safe,
      look,
      amp: V(rd.range(0.6, spread), rd.range(0.4, spread * 0.6), rd.range(0.4, spread * 0.6)),
      w: V(rd.range(0.25, 0.8), rd.range(0.3, 0.9), rd.range(0.2, 0.7)),
      ph: V(rd() * 6.28, rd() * 6.28, rd() * 6.28),
      scale: rd.range(0.75, 1.2),
      drift: rd.range(-0.7, 0.7),
      leave: rd.range(22.2, 24.6),
    });
  };
  // working close to the unfinished hull
  const pending = hull.pendingCells;
  for (let i = 0; i < 90 && drones.length < 62; i++) {
    const c = pending[rd.int(0, pending.length - 1)];
    const um = (c.u0 + c.u1) / 2;
    const surface = point(c.xc, c.k, um, c.side);
    const n = normal(c.xc, c.k, c.side, um, new THREE.Vector3());
    pushDrone(surface.clone().addScaledVector(n, rd.range(4, 13)).add(V(rd.range(-5, 5), rd.range(-2, 3), 0)), surface, 2.6);
  }
  // shuttling between ship and yard
  for (let i = 0; i < 60; i++) {
    const home = V(rd.range(-300, 280), rd.range(-70, 100), rd.range(62, 122) * rd.sign());
    pushDrone(home, V(home.x + rd.range(-30, 30), home.y * 0.5, 0), 9);
  }
  const droneA = droneModel(M, M.droneShell).instance(group, drones.length);
  const droneL = lampSet(group, lampGeo, lampMat, droneLamps(M), drones.length);

  // ------------------------------------------------------------- welders with arcs
  const rw = makeRng(seed, 'welders');
  const welders = [];
  const boundary = hull.cells.filter((c) => {
    if (c.pending || c.weld || c.x1 > 250 || c.k === 3 || c.k === 5 || c.k > 6) return false;
    const next = hull.cellAt(c.side, c.k, c.x1 + 1, (c.u0 + c.u1) / 2);
    const prev = hull.cellAt(c.side, c.k, c.x0 - 1, (c.u0 + c.u1) / 2);
    return next.pending || prev.pending;
  });
  for (let i = 0; i < 200 && welders.length < 26; i++) {
    const c = boundary[rw.int(0, boundary.length - 1)];
    const next = hull.cellAt(c.side, c.k, c.x1 + 1, (c.u0 + c.u1) / 2);
    const x = next.pending ? c.x1 - 0.4 : c.x0 + 0.4;
    const u = rw.range(c.u0 + 0.05, c.u1 - 0.05);
    const fm = frame(x, c.k, u, c.side, c.h);
    const p = V().setFromMatrixPosition(fm);
    if (p.distanceTo(weldPos) < 30 || welders.some((w) => w.p.distanceTo(p) < 12)) continue;
    welders.push({ p, fm, c, ph: rw() * 6.28, yaw: rw.range(-0.8, 0.8) });
  }
  const welderModel = droneModel(M, M.droneWhite).instance(group, welders.length);
  const welderLamps = lampSet(group, lampGeo, lampMat, droneLamps(M), welders.length);
  const arcs = lampSet(
    group,
    lampGeo,
    M.arc,
    [{ offset: V(0, 0.25, 0), color: new THREE.Color(0.62, 0.82, 1), mode: 4, size: [0.42, 0.42, 0.42] }],
    welders.length
  );

  // ------------------------------------------------------------- plate tugs
  const tugCount = hull.tugSlots.length;
  const tugs = tugModel(M).instance(group, tugCount);
  const tugLamps = lampSet(
    group,
    lampGeo,
    lampMat,
    [
      { offset: V(0, 1.98, 0), color: AMBER.clone(), mode: 2, size: [0.2, 0.14, 0.2] },
      ...[
        [-1.55, -1],
        [1.55, -1],
        [-1.55, 1],
        [1.55, 1],
      ].map(([x, z]) => ({ offset: V(x, 1.75, z), color: new THREE.Color(0.15, 0.5, 1).multiplyScalar(0.8), mode: 1, size: [0.2, 0.07, 0.2] })),
    ],
    tugCount
  );

  // ------------------------------------------------------------- heavy tugs
  // the big pieces no crane is holding are walked in by four tugs apiece. Each
  // tug's feet are set on real surface (found by raycast), not on the bounding box.
  const escorts = [];
  const ray = new THREE.Raycaster();
  const FEET = 0.9 * 2.1; // tug foot depth below its origin, at escort scale
  for (const name of ['keel', 'nacelle', 'finUpStarboard', 'finUpPort', 'prong']) {
    const mod = superstructure.modules.find((x) => x.name === name);
    if (!mod) continue;
    // measure the module in its seated pose, in ship space
    const pose = { p: mod.group.position.clone(), q: mod.group.quaternion.clone() };
    mod.group.position.set(0, 0, 0);
    mod.group.quaternion.identity();
    mod.group.updateMatrix();
    mod.group.matrixWorld.copy(mod.group.matrix);
    for (const child of mod.group.children) child.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(mod.group);
    const centre = bb.getCenter(V());
    const half = bb.getSize(V()).multiplyScalar(0.5);
    const out = mod.off.clone().normalize();
    const side1 = V().crossVectors(out, Math.abs(out.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
    const side2 = V().crossVectors(out, side1).normalize();
    const reach = (d) => Math.abs(d.x) * half.x + Math.abs(d.y) * half.y + Math.abs(d.z) * half.z;
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        let local = null;
        for (let k = 1; k >= 0 && !local; k -= 0.1) {
          const from = centre
            .clone()
            .addScaledVector(out, 400)
            .addScaledVector(side1, a * k * Math.min(reach(side1) * 0.7, 26))
            .addScaledVector(side2, b * k * Math.min(reach(side2) * 0.5, 14));
          ray.set(from, out.clone().negate());
          const hit = ray.intersectObject(mod.group, true).find((h) => h.object.isMesh);
          if (hit) local = hit.point.clone().addScaledVector(out, FEET);
        }
        if (!local) local = centre.clone().addScaledVector(out, reach(out) + FEET);
        escorts.push({ mod, local, out });
      }
    }
    mod.group.position.copy(pose.p);
    mod.group.quaternion.copy(pose.q);
    mod.group.updateMatrix();
  }
  const heavy = tugModel(M).instance(group, escorts.length);
  const heavyLamps = lampSet(
    group,
    lampGeo,
    lampMat,
    [
      { offset: V(0, 1.98, 0), color: AMBER.clone(), mode: 2, size: [0.26, 0.18, 0.26] },
      ...[
        [-1.55, -1],
        [1.55, -1],
        [-1.55, 1],
        [1.55, 1],
      ].map(([x, z]) => ({ offset: V(x, 1.75, z), color: new THREE.Color(0.15, 0.5, 1), mode: 1, size: [0.28, 0.1, 0.28] })),
    ],
    escorts.length
  );

  // ------------------------------------------------------------- shuttles
  const rs = makeRng(seed, 'shuttles');
  const lanes = [
    { c: [-40, 196, -40], a: 330, b: 120, w: 0.085, ph: 0.4 },
    { c: [60, 214, -90], a: 420, b: 170, w: -0.06, ph: 2.2 },
    { c: [-20, 40, -236], a: 360, b: 34, w: 0.105, ph: 4.1 },
    { c: [40, -34, -262], a: 300, b: 44, w: -0.09, ph: 1.3 },
    { c: [-80, -176, 20], a: 380, b: 130, w: 0.07, ph: 5.2 },
    { c: [120, -158, -80], a: 260, b: 150, w: -0.082, ph: 3.2 },
    { c: [0, 250, -160], a: 520, b: 220, w: 0.045, ph: 0 },
    { c: [-150, 188, 60], a: 240, b: 90, w: -0.1, ph: 2.9 },
  ];
  const shuttles = shuttleModel(M).instance(group, lanes.length);
  const shuttleLamps = lampSet(
    group,
    lampGeo,
    lampMat,
    [
      { offset: V(-11.4, 0, 8), color: new THREE.Color(0.2, 0.6, 1), mode: 1, size: [0.5, 0.85, 0.85] },
      { offset: V(-11.4, 0, -8), color: new THREE.Color(0.2, 0.6, 1), mode: 1, size: [0.5, 0.85, 0.85] },
      { offset: V(-4, 0, 9.5), color: new THREE.Color(0.05, 1, 0.25), mode: 1, size: [0.35, 0.35, 0.35] },
      { offset: V(-4, 0, -9.5), color: new THREE.Color(1, 0.05, 0.03), mode: 1, size: [0.35, 0.35, 0.35] },
      { offset: V(-9.6, 5.2, 2.3), color: WHITE.clone(), mode: 2, size: [0.45, 0.45, 0.45] },
    ],
    lanes.length
  );

  // ------------------------------------------------------------- workers
  const rc = makeRng(seed, 'workers');
  const workers = [];
  const walk = yard.walkways;
  for (let i = 0; i < 190; i++) {
    const w = walk[rc.int(0, walk.length - 1)];
    const f = rc();
    const p = w.a.clone().lerp(w.b, f);
    p.y += 0.18;
    p.x += rc.range(-0.6, 0.6);
    p.z += rc.range(-0.8, 0.8);
    workers.push({ p, up: V(0, 1, 0), yaw: rc() * 6.28, ph: rc() * 6.28, rove: rc() < 0.3 ? rc.range(1, 4) : 0 });
  }
  // on the hull, giving the ship its scale; they jet clear before launch
  const onHull = (x, k, u, side, yaw = null) => {
    const c = hull.cellAt(side, k, x, u);
    if (c.pending) return;
    const fm = frame(x, k, u, side, c.h + (k === 0 ? 0.05 : 0.02));
    const p = V().setFromMatrixPosition(fm);
    const up = V().setFromMatrixColumn(fm, 1);
    workers.push({
      p,
      up,
      yaw: yaw === null ? rc() * 6.28 : yaw,
      ph: rc() * 6.28,
      rove: 0,
      leave: V(p.x - 20, p.y + rc.range(20, 60), (p.z >= 0 ? 1 : -1) * rc.range(112, 134)),
    });
  };
  // two beside the weld bay, in frame as the opening shot pulls back
  const heroStart = workers.length;
  onHull(41.6, 1, 0.29, 1, 5.9);
  onHull(43.4, 1, 0.73, 1, 1.5);
  onHull(27.6, 1, 0.27, 1, 1.0);
  onHull(31.8, 1, 0.76, 1, 2.2);
  const heroCount = workers.length;
  for (let i = 0; i < 90; i++) {
    const x = rc.range(-250, 240);
    const k = rc() < 0.65 ? 0 : rc.int(1, 2);
    const u = rc.range(k === 0 ? 0.72 : 0.15, 0.95);
    if (x > 15 && x < 130 && k < 3) continue;
    onHull(x, k, u, rc.sign());
  }
  const astro = astronautModel(M).instance(group, workers.length);
  const heroes = ['stand', 'crouch', 'crouch', 'stand'].slice(0, heroCount - heroStart).map((pose, n) => {
    const model = new Model();
    const info = buildHeroAstronaut(model, M, pose);
    const mesh = model.instance(group, 1);
    const lamp = lampSet(
      group,
      lampGeo,
      lampMat,
      [
        { offset: info.lamps[0], color: WARM.clone().multiplyScalar(0.7), mode: 1, size: [0.022, 0.022, 0.012] },
        { offset: info.lamps[1], color: WARM.clone().multiplyScalar(0.7), mode: 1, size: [0.022, 0.022, 0.012] },
        { offset: info.lamps[2], color: RED.clone(), mode: 2, size: [0.035, 0.025, 0.035] },
      ],
      1
    );
    return { index: heroStart + n, mesh, lamp };
  });
  const astroLamps = lampSet(
    group,
    lampGeo,
    lampMat,
    [
      { offset: V(0.19, 1.84, 0.12), color: WARM.clone().multiplyScalar(0.9), mode: 1, size: [0.045, 0.045, 0.045] },
      { offset: V(0, 1.45, -0.43), color: RED.clone(), mode: 2, size: [0.05, 0.05, 0.05] },
    ],
    workers.length
  );

  // ------------------------------------------------------------- distant traffic
  const rt = makeRng(seed, 'traffic');
  const TRAFFIC = 150;
  const traffic = Array.from({ length: TRAFFIC }, (_, i) => {
    const lane = i % 5;
    const base = [
      [250, -200, -380],
      [-420, 160, -300],
      [200, 300, -420],
      [-120, -260, -220],
      [480, 40, -240],
    ][lane];
    return {
      origin: V(...base),
      dir: [V(1, 0.02, -0.1), V(1, -0.05, 0.2), V(-1, 0, 0.12), V(1, 0.04, -0.3), V(-0.3, 0.05, 1)][lane].clone().normalize(),
      offset: rt.range(0, 900),
      speed: rt.range(14, 30),
      jitter: V(rt.range(-5, 5), rt.range(-5, 5), rt.range(-5, 5)),
      color: [WARM, CYAN, WHITE, AMBER, WHITE][lane],
      size: rt.range(0.35, 0.85),
    };
  });
  const trafficMesh = (() => {
    const g = lampGeo.clone();
    const attr = new Float32Array(TRAFFIC * 4);
    traffic.forEach((t, i) => attr.set([0, rt(), 0, i % 11 === 0 ? 2 : 1], i * 4));
    g.setAttribute('aLamp', new THREE.InstancedBufferAttribute(attr, 4));
    const m = new THREE.InstancedMesh(g, M.work, TRAFFIC);
    traffic.forEach((t, i) => m.setColorAt(i, t.color));
    m.frustumCulled = false;
    group.add(m);
    return m;
  })();

  // ------------------------------------------------------------- animation
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const Y = V(0, 1, 0);
  const lookM = new THREE.Matrix4();

  // orient +Z of the model toward `target`, staying roughly upright
  const face = (from, target) => {
    lookM.lookAt(target, from, Y);
    return q.setFromRotationMatrix(lookM);
  };

  function update(t) {
    drones.forEach((d, i) => {
      const k = easeInOut(clamp((t - d.leave) / 4.2));
      const calm = 1 - k * 0.8;
      p.copy(d.home);
      p.x += Math.sin(t * d.w.x + d.ph.x) * d.amp.x * calm + d.drift * (t - 14) * calm;
      p.y += Math.sin(t * d.w.y + d.ph.y) * d.amp.y * calm;
      p.z += Math.sin(t * d.w.z + d.ph.z) * d.amp.z * calm;
      p.lerp(d.safe, k);
      face(p, d.look);
      m.compose(p, q, s.setScalar(d.scale));
      droneA.set(i, m);
      droneL.set(i, m);
    });
    droneA.commit();
    droneL.commit();

    welders.forEach((w, i) => {
      const k = easeInOut(clamp((t - 22 - (i % 7) * 0.25) / 4.5));
      const up = tmp.setFromMatrixColumn(w.fm, 1);
      // drone hovers beside its arc
      p.copy(w.p).addScaledVector(up, 3.1 + 0.18 * Math.sin(t * 1.7 + w.ph) + 40 * k);
      p.x += Math.sin(w.yaw) * 1.6;
      p.z += (w.c.side > 0 ? 1 : -1) * (Math.cos(w.yaw) * 1.1 + 85 * k);
      face(p, w.p);
      m.compose(p, q, s.setScalar(0.8));
      welderModel.set(i, m);
      welderLamps.set(i, m);
      q2.setFromUnitVectors(Y, up);
      m.compose(w.p, q2, s.setScalar(1));
      arcs.set(i, m);
    });
    welderModel.commit();
    welderLamps.commit();
    arcs.commit();

    lanes.forEach((l, i) => {
      const a = l.ph + t * l.w;
      p.set(l.c[0] + Math.cos(a) * l.a, l.c[1] + Math.sin(a * 2) * 6, l.c[2] + Math.sin(a) * l.b);
      const vx = -Math.sin(a) * l.a * Math.sign(l.w);
      const vz = Math.cos(a) * l.b * Math.sign(l.w);
      q.setFromAxisAngle(Y, Math.atan2(-vz, vx));
      m.compose(p, q, s.setScalar(i % 3 === 0 ? 1.35 : 0.9));
      shuttles.set(i, m);
      shuttleLamps.set(i, m);
    });
    shuttles.commit();
    shuttleLamps.commit();

    workers.forEach((w, i) => {
      p.copy(w.p);
      let tumble = 0;
      if (w.leave) {
        const k = easeInOut(clamp((t - 23.2 - (i % 9) * 0.2) / 5));
        p.lerp(w.leave, k);
        tumble = k;
      } else if (w.rove) {
        p.x += Math.sin(t * 0.22 + w.ph) * w.rove;
      }
      q.setFromUnitVectors(Y, w.up);
      q2.setFromAxisAngle(Y, w.yaw + Math.sin(t * 0.5 + w.ph) * 0.45);
      q.multiply(q2);
      if (tumble) q.multiply(q2.setFromAxisAngle(V(1, 0, 0), 0.9 * tumble));
      m.compose(p, q, s.setScalar(1));
      const hero = heroes.find((h) => h.index === i);
      if (hero) {
        hero.mesh.set(0, m);
        hero.lamp.set(0, m);
        hero.mesh.commit();
        hero.lamp.commit();
        m.makeScale(0, 0, 0); // the simple stand-in is hidden
      }
      astro.set(i, m);
      astroLamps.set(i, m);
    });
    astro.commit();
    astroLamps.commit();

    traffic.forEach((c, i) => {
      const d = ((c.offset + t * c.speed) % 900) - 450;
      p.copy(c.origin).addScaledVector(c.dir, d).add(c.jitter);
      m.compose(p, q.identity(), s.setScalar(c.size));
      trafficMesh.setMatrixAt(i, m);
    });
    trafficMesh.instanceMatrix.needsUpdate = true;
  }

  // tugs ride their plates in and peel away once the plate is home
  const off = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  function setAssembly(pr) {
    hull.tugSlots.forEach(([c], i) => {
      const t = hull.plateOffset(c, pr, off, pq);
      // every tug has peeled away by p = 1, however late its plate locks
      const after = clamp((pr - c.lock) / Math.min(0.1, 0.995 - c.lock));
      const visible = (c.staged || t > 0) && after < 1;
      q.setFromUnitVectors(Y, c.n);
      q.premultiply(pq);
      p.copy(c.n).multiplyScalar(1.05).applyQuaternion(pq).add(c.center).add(off);
      // departure: straight out and aft
      p.addScaledVector(c.n, 46 * after * after);
      p.x -= 22 * after * after;
      const sc = visible ? (c.staged ? 1 : smooth(0, 0.16, t)) * (1 - smooth(0.6, 1, after)) : 0;
      m.compose(p, q, s.setScalar(Math.max(sc, 1e-4)));
      tugs.set(i, m);
      tugLamps.set(i, m);
    });
    tugs.commit();
    tugLamps.commit();
    escorts.forEach((e, i) => {
      const lock = e.mod.start + e.mod.dur;
      const after = clamp((pr - lock) / 0.12);
      e.mod.group.updateMatrix();
      p.copy(e.local).applyMatrix4(e.mod.group.matrix).addScaledVector(e.out, 55 * after * after);
      q.setFromUnitVectors(Y, e.out).premultiply(e.mod.group.quaternion);
      m.compose(p, q, s.setScalar(Math.max(2.1 * (1 - smooth(0.65, 1, after)), 1e-4)));
      heavy.set(i, m);
      heavyLamps.set(i, m);
    });
    heavy.commit();
    heavyLamps.commit();
  }

  return { group, update, setAssembly, counts: { drones: drones.length, welders: welders.length, tugs: tugCount, workers: workers.length } };
}
