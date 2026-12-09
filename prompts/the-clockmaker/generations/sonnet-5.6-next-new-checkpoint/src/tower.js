// The clock tower (metres, ground at y = 0): a slender glass-walled campanile of limestone and
// verdigris copper around a flatbed movement with a double three-legged gravity escapement and a
// four metre pendulum. Watch A rests on its cushion inside, and its staircase drives the hub.
import * as THREE from 'three';
import { makeMaterial, FRAG_METAL, FRAG_PAINT, FRAG_STONE, FRAG_COPPER, FRAG_WOOD, FRAG_GLASS, FRAG_EMIT } from './shaders.js';
import * as geo from './geo.js';
import { towerEscapement, DEG } from './kinematics.js';
import { REGULATORS } from './train.js';

const { extrude, lathe, merge, xf, M, instanced, circle, tube, cyl, box, sphere, torus, FIN } = geo;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
const TAU = Math.PI * 2;

// movement layout in the x-y plane (arbors run along z)
export const HUB_X = 1.859, HUB_Y = 26.68, HUB_Z = 0.206;
const C = [1.859, 26.05];
const T = [C[0] + 0.51 * Math.cos(140 * DEG), C[1] + 0.51 * Math.sin(140 * DEG)];
const E = [T[0] + 0.395 * Math.cos(100 * DEG), T[1] + 0.395 * Math.sin(100 * DEG)];
const Gr = [C[0] + 0.64 * Math.cos(-38 * DEG), C[1] + 0.64 * Math.sin(-38 * DEG)];
const L = REGULATORS.towerPendulum.length;           // 3.97 m
export const PEND = { x: E[0], y: E[1] + 0.80, z: 0.72, length: L, swing: 2.8 * DEG };
export const HALF = 3.4;                              // half width of the movement chamber
export const BELL = { x: 0, y: 36.0, z: 0 };

// a shape drawn in (x, y), extruded toward -z by `th` starting at z = 0
function slab(outer, holes, th, bevel = 0.015, opts = {}) {
  const g = extrude(outer, holes, { h: th, y: 0, b: bevel, bk: 2, ...opts });
  g.rotateX(-Math.PI / 2);
  return g;
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function arch(cx, y0, w, ys, n = 24) {
  const out = [[cx - w / 2, y0], [cx + w / 2, y0]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; out.push([cx + (w / 2) * Math.cos(a), ys + (w / 2) * Math.sin(a)]); }
  return out;
}
// the stone band around an arched opening, open at the foot
function archBand(cx, y0, wo, wi, ys, n = 32) {
  const out = [[cx + wi / 2, y0], [cx + wo / 2, y0]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; out.push([cx + (wo / 2) * Math.cos(a), ys + (wo / 2) * Math.sin(a)]); }
  out.push([cx - wo / 2, y0], [cx - wi / 2, y0]);
  for (let i = n; i >= 0; i--) { const a = (i / n) * Math.PI; out.push([cx + (wi / 2) * Math.cos(a), ys + (wi / 2) * Math.sin(a)]); }
  return out;
}
const boxAt = (x0, y0, z0, x1, y1, z1, b = 0.02) => xf(box(x1 - x0, y1 - y0, z1 - z0, b), { p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
const rod = (a, b, r, seg = 10) => {
  const va = V3(...a), vb = V3(...b), d = vb.clone().sub(va), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
  return xf(cyl(r, len, seg, r * 0.25), { p: va.clone().add(vb).multiplyScalar(0.5).toArray(), q });
};

function meshSpin(c1, c2, s1, z1, z2) {
  const a = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  return a + Math.PI - Math.PI / z2 + (a - s1) * (z1 / z2);
}

export function towerMaterials(domain) {
  const metal = (color, rough, pat = 0, arg = V4(1, 0, 1, 1), wear = 0) =>
    makeMaterial(FRAG_METAL, { uColor: V3(...color), uRough: rough, uPat: pat, uPatArg: arg, uCoat: 0, uWear: wear }, { domain });
  const paint = (color, rough, coat = 0, mottle = 0.2, scale = 1.5) =>
    makeMaterial(FRAG_PAINT, { uColor: V3(...color), uRough: rough, uCoat: coat, uMottle: mottle, uScale: scale }, { domain });
  const stone = (color, ch, bl, w = 0.012, weather = 0.7) =>
    makeMaterial(FRAG_STONE, { uColor: V3(...color), uCourse: V4(ch, bl, w, weather) }, { domain });
  return {
    stone: stone([0.62, 0.53, 0.40], 0.46, 1.05),
    stoneTrim: stone([0.74, 0.66, 0.52], 0.30, 1.7, 0.006, 0.4),
    stoneDark: stone([0.38, 0.32, 0.26], 0.5, 1.3, 0.014, 0.8),
    brass: metal([0.93, 0.70, 0.33], 0.22, 7, V4(0.045, 0, 0.8, 1), 0.5),
    brassPolish: metal([0.95, 0.73, 0.36], 0.12),
    gild: metal([1.0, 0.70, 0.26], 0.16),
    gildSatin: metal([1.0, 0.68, 0.25], 0.36),
    steel: metal([0.62, 0.61, 0.6], 0.2),
    steelDark: metal([0.28, 0.27, 0.27], 0.34),
    copper: metal([0.9, 0.48, 0.30], 0.26),
    bronze: metal([0.72, 0.46, 0.21], 0.30, 6, V4(1, 0, 1, 1), 0.3),
    roof: makeMaterial(FRAG_COPPER, { uArg: V4(64, 0.62, 0.85, 0) }, { domain }),
    verd: makeMaterial(FRAG_COPPER, { uArg: V4(24, 0.80, 0.5, 0) }, { domain }),
    mullion: makeMaterial(FRAG_COPPER, { uArg: V4(1, 0.36, 3.0, 0) }, { domain }),
    iron: paint([0.012, 0.085, 0.075], 0.42, 0.7, 0.25, 3),
    ironRed: paint([0.22, 0.012, 0.010], 0.38, 0.7, 0.2, 3),
    floor: makeMaterial(FRAG_WOOD, { uColor: V3(0.23, 0.095, 0.032), uArg: V4(0.24, 0.35, 0.5, 0) }, { domain }),
    beam: makeMaterial(FRAG_WOOD, { uColor: V3(0.13, 0.055, 0.022), uArg: V4(0.5, 0.1, 0.6, 0) }, { domain }),
    rope: paint([0.45, 0.34, 0.20], 0.9, 0, 0.8, 40),
    glass: makeMaterial(FRAG_GLASS, { uTint: V3(0.20, 0.30, 0.36), uOpacity: 0.035 }, { domain, transparent: true, side: THREE.DoubleSide }),
    lamp: makeMaterial(FRAG_EMIT, { uColor: V3(2.6, 1.35, 0.45) }, { domain }),
    pane: makeMaterial(FRAG_EMIT, { uColor: V3(0.10, 0.12, 0.17) }, { domain }),
    dial: paint([0.010, 0.30, 0.26], 0.22, 1.0, 0.06, 2),
    bird: paint([0.19, 0.20, 0.25], 0.6, 0.15, 0.5, 30),
    birdNeck: metal([0.25, 0.45, 0.40], 0.4),
  };
}

function birdGeometry() {
  const body = xf(sphere(0.09, 20, 14), { s: [1.6, 0.95, 0.9], r: [0, 0, 0.25] });
  const head = xf(sphere(0.045, 14, 10), { p: [0.135, 0.085, 0] });
  const beak = xf(new THREE.ConeGeometry(0.014, 0.05, 8), { p: [0.19, 0.082, 0], r: [0, 0, -Math.PI / 2] });
  const tail = xf(extrude([[-0.12, -0.03], [-0.28, -0.06], [-0.29, 0.06], [-0.12, 0.03]], [], { h: 0.012, y: 0, b: 0.003 }), { p: [0, -0.015, 0], r: [0, 0, 0.12] });
  const legs = [-0.03, 0.03].map((z) => rod([0.01, -0.07, z], [0.0, -0.125, z], 0.007, 6));
  return merge([body, head, beak, tail, ...legs]);
}
// one wing, hinged at the origin, extending toward +z
const wingGeometry = () => extrude([[0.08, 0], [0.05, 0.14], [-0.04, 0.27], [-0.13, 0.31], [-0.11, 0.18], [-0.10, 0.02]], [], { h: 0.01, y: -0.005, b: 0.002 });

export function buildTower(domain) {
  const m = towerMaterials(domain);
  const root = new THREE.Group();
  const shell = new THREE.Group(), inside = new THREE.Group();
  root.add(shell, inside);
  const add = (g, mat, parent = shell) => { const o = new THREE.Mesh(g, mat); parent.add(o); return o; };
  const group = (x, y, z, parent = inside) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const bins = new Map();   // merge static parts by material to keep draw calls low
  const put = (g, mat, where = shell) => {
    const key = where === shell ? 's' : 'i';
    if (!bins.has(mat)) bins.set(mat, { s: [], i: [] });
    bins.get(mat)[key].push(g);
  };
  const sides = (fn) => { for (let k = 0; k < 4; k++) fn(k, (g) => xf(g, { r: [0, (k * Math.PI) / 2, 0] })); };

  // ------------------------------------------------------------ the shaft
  const H0 = 3.55;
  sides((k, rot) => {
    const holes = [];
    for (const y of [3.6, 9.4, 15.4]) holes.push(arch(0, y, 1.15, y + 2.1));
    if (k === 0) holes.push(arch(0, 0.35, 1.8, 1.9));
    put(rot(xf(slab(rect(-H0, 0, H0, 22.2), holes, 0.55, 0.01), { p: [0, 0, H0] })), m.stone);
    // window surrounds, mullions and panes
    for (const y of [3.6, 9.4, 15.4]) {
      put(rot(xf(slab(arch(0, y - 0.18, 1.5, y + 2.1), [arch(0, y, 1.15, y + 2.1)], 0.16, 0.025), { p: [0, 0, H0 + 0.1] })), m.stoneTrim);
      put(rot(boxAt(-0.035, y, H0 - 0.3, 0.035, y + 2.65, H0 - 0.24, 0.008)), m.mullion);
      put(rot(boxAt(-0.57, y + 1.3, H0 - 0.3, 0.57, y + 1.36, H0 - 0.24, 0.008)), m.mullion);
      put(rot(xf(slab(arch(0, y, 1.15, y + 2.1), [], 0.02, 0.003), { p: [0, 0, H0 - 0.34] })), m.pane);
      put(rot(boxAt(-0.82, y - 0.3, H0, 0.82, y - 0.16, H0 + 0.2, 0.03)), m.stoneTrim);
    }
    // corner buttresses, stepped
    put(rot(boxAt(H0 - 0.55, 0, H0 - 0.55, H0 + 0.34, 8.4, H0 + 0.34, 0.05)), m.stoneTrim);
    put(rot(boxAt(H0 - 0.5, 8.4, H0 - 0.5, H0 + 0.24, 15.0, H0 + 0.24, 0.05)), m.stoneTrim);
    put(rot(boxAt(H0 - 0.45, 15.0, H0 - 0.45, H0 + 0.14, 22.2, H0 + 0.14, 0.05)), m.stoneTrim);
    // string courses
    for (const [y, d] of [[0.0, 0.5], [8.2, 0.34], [14.8, 0.26], [21.9, 0.42]]) {
      put(rot(boxAt(-H0 - d, y, H0 - 0.2, H0 + d, y + 0.32, H0 + d, 0.07)), m.stoneTrim);
    }
    // dentils under the chamber
    for (let x = -H0; x <= H0; x += 0.36) put(rot(boxAt(x - 0.08, 21.66, H0, x + 0.08, 21.9, H0 + 0.2, 0.02)), m.stoneTrim);
  });
  put(xf(slab(arch(0, 0.35, 1.7, 1.9), [], 0.1, 0.02), { p: [0, 0, H0 - 0.2] }), m.beam);

  // ------------------------------------------------------------ the glazed movement chamber
  put(boxAt(-HALF - 0.45, 22.22, -HALF - 0.45, HALF + 0.45, 22.62, HALF + 0.45, 0.1), m.stoneTrim);
  add(boxAt(-HALF, 22.6, -HALF, HALF, 22.8, HALF, 0.01), m.floor, inside);
  const OPEN = { x0: 0.35, x1: 2.85, y0: 25.35, y1: 28.95 };
  sides((k, rot) => {
    put(rot(boxAt(HALF - 0.22, 22.6, HALF - 0.22, HALF + 0.26, 31.3, HALF + 0.26, 0.05)), m.stoneTrim);
    put(rot(boxAt(-HALF, 22.8, HALF - 0.07, HALF, 23.15, HALF + 0.07, 0.02)), m.mullion);
    put(rot(boxAt(-HALF, 30.85, HALF - 0.07, HALF, 31.2, HALF + 0.07, 0.02)), m.mullion);
    const xs = [-3.4, -2.275, -1.15, 0.35, 2.85];
    if (k !== 0) xs.splice(3, 2, -0.025, 1.1, 2.225);
    xs.push(3.4);
    for (const x of xs) {
      put(rot(boxAt(x - 0.032, 23.1, HALF - 0.045, x + 0.032, 30.9, HALF + 0.045, 0.012)), m.mullion);
      put(rot(boxAt(x - 0.012, 23.1, HALF + 0.045, x + 0.012, 30.9, HALF + 0.062, 0.004)), m.gildSatin);
    }
    for (const y of [25.32, 28.95]) {
      if (k === 0) {
        put(boxAt(-HALF, y - 0.03, HALF - 0.045, OPEN.x0, y + 0.03, HALF + 0.045, 0.012), m.mullion);
        put(boxAt(OPEN.x1, y - 0.03, HALF - 0.045, HALF, y + 0.03, HALF + 0.045, 0.012), m.mullion);
      } else put(rot(boxAt(-HALF, y - 0.03, HALF - 0.045, HALF, y + 0.03, HALF + 0.045, 0.012)), m.mullion);
    }
    // panes
    const pane = (x0, y0, x1, y1) => {
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
      const o = add(rot(xf(g, { p: [(x0 + x1) / 2, (y0 + y1) / 2, HALF] })), m.glass);
      o.renderOrder = 120; o.userData.noShadow = true;
    };
    if (k === 0) {
      pane(-HALF, 23.15, OPEN.x0, 30.85); pane(OPEN.x1, 23.15, HALF, 30.85);
      pane(OPEN.x0, 23.15, OPEN.x1, OPEN.y0); pane(OPEN.x0, OPEN.y1, OPEN.x1, 30.85);
    } else pane(-HALF, 23.15, HALF, 30.85);
  });
  // the open casement: a frame and two leaves swung outward
  for (const [x0, y0, x1, y1] of [[OPEN.x0 - 0.06, OPEN.y0 - 0.06, OPEN.x1 + 0.06, OPEN.y0 + 0.02], [OPEN.x0 - 0.06, OPEN.y1 - 0.02, OPEN.x1 + 0.06, OPEN.y1 + 0.06]]) put(boxAt(x0, y0, HALF - 0.06, x1, y1, HALF + 0.08, 0.015), m.gildSatin);
  for (const [hx, dir] of [[OPEN.x0, 1], [OPEN.x1, -1]]) {
    const leaf = group(hx, 0, HALF + 0.05, shell);
    const w = (OPEN.x1 - OPEN.x0) / 2;
    const frame = merge([
      boxAt(0, OPEN.y0, -0.025, 0.055, OPEN.y1, 0.025, 0.01), boxAt(w - 0.055, OPEN.y0, -0.025, w, OPEN.y1, 0.025, 0.01),
      boxAt(0, OPEN.y0, -0.025, w, OPEN.y0 + 0.055, 0.025, 0.01), boxAt(0, OPEN.y1 - 0.055, -0.025, w, OPEN.y1, 0.025, 0.01),
      boxAt(0, 27.1, -0.015, w, 27.135, 0.015, 0.006),
    ]);
    if (dir < 0) frame.applyMatrix4(new THREE.Matrix4().makeTranslation(-w, 0, 0));
    add(frame, m.mullion, leaf);
    const gl = add(xf(new THREE.PlaneGeometry(w - 0.1, OPEN.y1 - OPEN.y0 - 0.1), { p: [(dir * w) / 2, (OPEN.y0 + OPEN.y1) / 2, 0] }), m.glass, leaf);
    gl.renderOrder = 121; gl.userData.noShadow = true;
    leaf.rotation.y = -dir * 104 * DEG;
  }
  // ceiling beams and the lamp
  put(boxAt(-HALF - 0.45, 31.2, -HALF - 0.45, HALF + 0.45, 31.75, HALF + 0.45, 0.14), m.stoneTrim);
  for (let x = -2.7; x <= 2.7; x += 1.35) put(boxAt(x - 0.11, 30.92, -HALF, x + 0.11, 31.2, HALF, 0.02), m.beam, inside);
  for (const [lx, lz] of [[-2.5, -2.4], [2.8, -2.2]]) {
    put(rod([lx, 31.0, lz], [lx, 29.5, lz], 0.012), m.steelDark, inside);
    add(xf(sphere(0.1, 20, 14), { p: [lx, 29.34, lz], s: [1, 1.35, 1] }), m.lamp, inside);
    put(xf(lathe([[0, 0], [0.24, 0], [0.1, 0.14], [0.03, 0.17], [0, 0.17]], 24), { p: [lx, 29.44, lz] }), m.brassPolish, inside);
  }

  // ------------------------------------------------------------ flatbed movement
  for (const z of [-0.62, 0.30]) {
    put(boxAt(-0.95, 24.99, z - 0.055, 3.15, 25.03, z + 0.055, 0.008), m.iron, inside);
    put(boxAt(-0.95, 24.86, z - 0.022, 3.15, 24.99, z + 0.022, 0.006), m.iron, inside);
    put(boxAt(-0.95, 24.82, z - 0.055, 3.15, 24.86, z + 0.055, 0.008), m.iron, inside);
    put(boxAt(-0.95, 25.035, z - 0.008, 3.15, 25.045, z + 0.008, 0.002), m.gild, inside);
    for (let x = -0.8; x <= 3.0; x += 0.38) put(xf(sphere(0.016, 10, 8), { p: [x, 24.925, z + (z > 0 ? 0.026 : -0.026)] }), m.brassPolish, inside);
  }
  for (const x of [-0.9, 0.25, 3.08]) put(boxAt(x - 0.05, 24.84, -0.62, x + 0.05, 25.01, 0.3, 0.012), m.iron, inside);
  for (const x of [-0.82, 2.98]) for (const z of [-0.62, 0.30]) {
    put(boxAt(x - 0.16, 22.8, z - 0.16, x + 0.16, 24.82, z + 0.16, 0.03), m.stoneDark, inside);
    put(boxAt(x - 0.2, 24.66, z - 0.2, x + 0.2, 24.82, z + 0.2, 0.03), m.stoneTrim, inside);
  }
  const bearing = (x, y, z, r = 0.05) => {
    put(xf(lathe([[r * 0.35, -0.03], [r, -0.03], [r, 0.02], [r * 0.75, 0.04], [r * 0.35, 0.04]], 28), { p: [x, y, z], r: [Math.PI / 2, 0, 0] }), m.brassPolish, inside);
    for (let k = 0; k < 3; k++) { const a = k * 2.09 + 0.5; put(xf(cyl(r * 0.13, 0.02, 10), { p: [x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, z + 0.03], r: [Math.PI / 2, 0, 0] }), m.steel, inside); }
  };
  const cock = (x, y, z) => {
    put(slab([[x - 0.09, 25.02], [x + 0.09, 25.02], [x + 0.045, y - 0.05], [x + 0.07, y], [x + 0.05, y + 0.06], [x - 0.05, y + 0.06], [x - 0.07, y], [x - 0.045, y - 0.05]], [], 0.035, 0.007).translate(0, 0, z), m.iron, inside);
    bearing(x, y, z + 0.01);
  };
  cock(C[0], C[1], -0.62); cock(C[0], C[1], 0.30 - 0.1); cock(T[0], T[1], -0.62); cock(T[0], T[1], 0.16);
  cock(E[0], E[1], -0.62); cock(Gr[0], Gr[1], -0.64); cock(Gr[0], Gr[1], 0.30);
  const arbor = (c, z0, z1, r = 0.022) => put(rod([c[0], c[1], z0], [c[0], c[1], z1], r, 16), m.steel, inside);
  arbor(C, -0.68, 0.24, 0.028); arbor(T, -0.68, 0.18); arbor(E, -0.68, 0.64, 0.016); arbor(Gr, -0.70, 0.34, 0.03);

  const wheel = (c, z, teeth, mod, th, mat, spokes = 5, kind = 'cyc') => {
    const r = (teeth * mod) / 2;
    const outline = kind === 'pin' ? geo.pinion(teeth, mod, { steps: 6 }) : geo.cycloidWheel(teeth, mod, { steps: 4 });
    const holes = spokes ? geo.crossings(spokes, r * 0.2, r - 1.55 * mod - r * 0.08, r * 0.1, { curve: 0.18, steps: 26 }) : [];
    const g = slab(outline, holes, th, Math.min(th * 0.12, mod * 0.2));
    g.translate(0, 0, th / 2);
    const grp = group(c[0], c[1], z);
    add(g, mat, grp);
    if (spokes) {
      add(xf(lathe([[0, -th], [r * 0.14, -th], [r * 0.14, th * 0.7], [r * 0.09, th * 1.1], [0, th * 1.1]], 32), { r: [Math.PI / 2, 0, 0] }), m.brassPolish, grp);
      add(torus(r - 1.55 * mod - r * 0.04, mod * 0.22, 128, 8).rotateX(Math.PI / 2).translate(0, 0, th * 0.55), m.brassPolish, grp);
    }
    return grp;
  };
  const centreW = wheel(C, -0.25, 160, 0.006, 0.026, m.brass, 6);
  const thirdP = wheel(T, -0.25, 10, 0.006, 0.06, m.steel, 0, 'pin');
  const thirdW = wheel(T, -0.06, 150, 0.005, 0.022, m.brass, 5);
  const escP = wheel(E, -0.06, 8, 0.005, 0.055, m.steel, 0, 'pin');
  const centreP = wheel(C, -0.44, 32, 0.01, 0.07, m.steel, 0, 'pin');
  const greatW = wheel(Gr, -0.44, 96, 0.01, 0.045, m.brass, 6);
  // winding drum, ratchet, rope and weight on the great arbor
  const drum = group(Gr[0], Gr[1], -0.14);
  add(xf(lathe([[0, -0.24], [0.2, -0.24], [0.2, -0.21], [0.15, -0.2], [0.15, 0.2], [0.2, 0.21], [0.2, 0.24], [0, 0.24]], 40), { r: [Math.PI / 2, 0, 0] }), m.brass, drum);
  for (let i = 0; i < 26; i++) add(torus(0.158, 0.0085, 48, 6).rotateX(Math.PI / 2).translate(0, 0, -0.19 + i * 0.0152), m.rope, drum);
  put(rod([Gr[0] + 0.16, Gr[1], -0.2], [Gr[0] + 0.16, 23.6, -0.2], 0.009, 8), m.rope, inside);
  put(xf(lathe([[0, 0], [0.19, 0], [0.2, 0.04], [0.2, 0.72], [0.17, 0.78], [0.05, 0.82], [0, 0.82]], 36), { p: [Gr[0] + 0.16, 22.84, -0.2] }), m.steelDark, inside);
  for (const y of [22.94, 23.5]) put(torus(0.205, 0.012, 48, 6).translate(Gr[0] + 0.16, y, -0.2), m.brassPolish, inside);
  // drive shaft down to the town
  put(rod([Gr[0] + 0.0, Gr[1], -0.68], [Gr[0], 22.8, -0.68], 0.035), m.steel, inside);

  // bevel pair carrying the watch's staircase into the centre arbor
  const bevel = (r, th, teeth) => {
    const mod = (2 * r) / teeth;
    const g = extrude(geo.cycloidWheel(teeth, mod, { steps: 3 }), [], { h: th, y: -th / 2, b: mod * 0.15, bk: 1 });
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.28 * ((p.getY(i) + th / 2) / th); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
    return g;
  };
  const bevA = group(HUB_X, C[1] + 0.15, HUB_Z);
  add(bevel(0.15, 0.06, 40).rotateX(Math.PI), m.brass, bevA);
  const bevB = group(C[0], C[1], HUB_Z - 0.15);
  add(bevel(0.15, 0.06, 40).rotateX(Math.PI / 2), m.brass, bevB);
  put(rod([HUB_X, C[1] + 0.12, HUB_Z], [HUB_X, HUB_Y + 0.04, HUB_Z], 0.022, 16), m.steel, inside);
  put(boxAt(HUB_X - 0.05, 26.38, HUB_Z - 0.05, HUB_X + 0.05, 26.46, HUB_Z + 0.05, 0.012), m.iron, inside);
  put(boxAt(HUB_X - 0.025, 26.4, -0.64, HUB_X + 0.025, 26.44, HUB_Z, 0.008), m.iron, inside);

  // ---- double three-legged gravity escapement
  const escape = group(E[0], E[1], 0);
  const legs = (z, phase) => {
    const pts = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + phase;
      const P = (r, da) => pts.push([r * Math.cos(a + da), r * Math.sin(a + da)]);
      P(0.06, -0.9); P(0.09, -0.35); P(0.255, -0.07); P(0.285, 0.035); P(0.262, 0.07); P(0.10, 0.18); P(0.06, 0.85);
    }
    add(slab(pts, [], 0.012, 0.003).translate(0, 0, z + 0.006), m.steel, escape);
  };
  legs(0.50, 0.0); legs(0.575, Math.PI / 3);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.55; add(xf(cyl(0.012, 0.075, 12), { p: [0.062 * Math.cos(a), 0.062 * Math.sin(a), 0.538], r: [Math.PI / 2, 0, 0] }), m.brassPolish, escape); }
  add(xf(cyl(0.045, 0.12, 24), { p: [0, 0, 0.537], r: [Math.PI / 2, 0, 0] }), m.brassPolish, escape);
  const fly = group(E[0], E[1], 0.40);
  for (const s of [1, -1]) {
    add(slab([[0.03, -0.014], [0.17, -0.07], [0.43, -0.085], [0.46, 0.0], [0.43, 0.085], [0.17, 0.07], [0.03, 0.014]].map(([x, y]) => [s * x, s * y]), [[[0.2, -0.04], [0.4, -0.05], [0.4, 0.05], [0.2, 0.04]].map(([x, y]) => [s * x, s * y])], 0.006, 0.0015), m.brassPolish, fly);
    add(slab(rect(Math.min(s * 0.2, s * 0.4), -0.045, Math.max(s * 0.2, s * 0.4), 0.045), [], 0.004, 0.001).translate(0, 0, -0.002), m.gildSatin, fly);
  }
  add(torus(0.03, 0.008, 32, 8).rotateX(Math.PI / 2), m.steel, fly);
  const gArm = (side) => {
    const g = group(PEND.x + side * 0.035, PEND.y, 0.665);
    const dy = E[1] - PEND.y;
    const path = [[0, 0], [side * 0.02, -0.18], [side * 0.14, dy + 0.34], [side * 0.30, dy + 0.08], [side * 0.30, dy - 0.10], [side * 0.17, dy - 0.29], [side * 0.03, dy - 0.36], [0, dy - 0.44]];
    add(tube(path.map(([x, y]) => [x, y, 0]), 0.012, 10, { ry: 0.009 }), m.steel, g);
    add(boxAt(side * 0.26 - 0.022, dy + side * 0.02 - 0.015, -0.13, side * 0.26 + 0.022, dy + side * 0.02 + 0.015, 0.0, 0.006), m.steelDark, g);
    add(rod([0, dy - 0.44, -0.01], [0, dy - 0.44, 0.075], 0.011), m.brassPolish, g);
    add(xf(lathe([[0, -0.016], [0.03, -0.016], [0.03, 0.012], [0.018, 0.022], [0, 0.022]], 24), { r: [Math.PI / 2, 0, 0] }), m.brassPolish, g);
    return g;
  };
  const armL = gArm(-1), armR = gArm(1);
  // suspension cock
  put(boxAt(PEND.x - 0.14, PEND.y + 0.02, -0.64, PEND.x + 0.14, PEND.y + 0.12, PEND.z + 0.03, 0.02), m.iron, inside);
  put(boxAt(PEND.x - 0.05, 25.02, -0.66, PEND.x + 0.05, PEND.y + 0.1, -0.6, 0.012), m.iron, inside);
  put(boxAt(PEND.x - 0.06, PEND.y - 0.02, PEND.z - 0.03, PEND.x + 0.06, PEND.y + 0.04, PEND.z + 0.03, 0.01), m.brassPolish, inside);
  // ---- the four metre pendulum
  const pend = group(PEND.x, PEND.y, PEND.z);
  add(boxAt(-0.016, -0.14, -0.003, 0.016, 0.0, 0.003, 0.001), m.steel, pend);
  add(rod([0, -0.13, 0], [0, -L - 0.42, 0], 0.017, 16), m.steel, pend);
  for (const y of [-0.9, -1.9, -2.9]) add(xf(cyl(0.028, 0.05, 20), { p: [0, y, 0] }), m.brassPolish, pend);
  const lens = [[0, -0.075], [0.09, -0.07], [0.18, -0.056], [0.255, -0.034], [0.292, -0.012], [0.30, 0.0], [0.292, 0.012], [0.255, 0.034], [0.18, 0.056], [0.09, 0.07], [0, 0.075]];
  add(xf(lathe(lens, 72, { sharp: 60 }), { p: [0, -L, 0], r: [Math.PI / 2, 0, 0] }), m.gild, pend);
  add(torus(0.296, 0.012, 96, 8).rotateX(Math.PI / 2).translate(0, -L, 0), m.brassPolish, pend);
  add(torus(0.17, 0.006, 96, 8).rotateX(Math.PI / 2).translate(0, -L, 0.058), m.brassPolish, pend);
  add(xf(lathe([[0, 0], [0.045, 0.0], [0.06, 0.025], [0.06, 0.06], [0.045, 0.085], [0, 0.085]], 24), { p: [0, -L - 0.43, 0] }), m.brass, pend);

  // gilt bracket that carries the watch cushion
  put(torus(0.0368, 0.0018, 96, 8).translate(0.001, 26.9895, 0.008), m.gild, inside);
  put(tube([[-0.032, 26.988, 0.0], [-0.12, 26.975, -0.02], [-0.30, 26.93, -0.08], [-0.44, 26.80, -0.2], [-0.48, 26.4, -0.38], [-0.46, 25.6, -0.55], [-0.45, 25.03, -0.62]], (u) => 0.007 + 0.022 * u, 14), m.gild, inside);
  put(xf(lathe([[0, 0], [0.09, 0], [0.09, 0.015], [0.045, 0.04], [0, 0.04]], 32), { p: [-0.45, 25.025, -0.62] }), m.brassPolish, inside);

  // ------------------------------------------------------------ cornice, belfry, dial stage, spire
  const HB = 3.25;
  sides((k, rot) => {
    for (let x = -HALF; x <= HALF; x += 0.42) put(rot(boxAt(x - 0.09, 31.0 + 0.72, HALF + 0.4, x + 0.09, 31.98, HALF + 0.62, 0.025)), m.stoneTrim);
    put(rot(boxAt(-HALF - 0.75, 31.95, HB - 0.4, HALF + 0.75, 32.3, HALF + 0.75, 0.1)), m.stoneTrim);
    put(rot(xf(slab(rect(-HB, 32.2, HB, 36.9), [arch(0, 32.25, 3.7, 34.5, 36)], 0.55, 0.012), { p: [0, 0, HB] })), m.stone);
    put(rot(xf(slab(archBand(0, 32.25, 4.15, 3.7, 34.5), [], 0.14, 0.03), { p: [0, 0, HB + 0.1] })), m.stoneTrim);
    put(rot(boxAt(-0.2, 36.3, HB, 0.2, 36.85, HB + 0.2, 0.04)), m.stoneTrim);
    for (const x of [-2.55, 2.55]) {
      put(rot(xf(lathe([[0, 0], [0.24, 0], [0.24, 0.18], [0.17, 0.26], [0.15, 3.0], [0.19, 3.1], [0.26, 3.22], [0.26, 3.35], [0, 3.35]], 24), { p: [x, 32.3, HB + 0.18] })), m.stoneTrim);
    }
    // balustrade
    put(rot(boxAt(-1.9, 33.15, HB - 0.05, 1.9, 33.27, HB + 0.12, 0.025)), m.stoneTrim);
    for (let x = -1.65; x <= 1.66; x += 0.3) put(rot(xf(lathe([[0, 0], [0.07, 0], [0.045, 0.12], [0.085, 0.3], [0.045, 0.52], [0.035, 0.7], [0.06, 0.82], [0, 0.82]], 14), { p: [x, 32.33, HB + 0.02] })), m.stoneTrim);
    // dial stage with a skeleton dial
    put(rot(boxAt(-HB - 0.4, 36.85, HB - 0.4, HB + 0.4, 37.2, HB + 0.4, 0.1)), m.stoneTrim);
    put(rot(xf(slab(rect(-3.0, 37.15, 3.0, 40.3), [circle(1.38, 48, 0, 38.75)], 0.4, 0.015), { p: [0, 0, 3.0] })), m.stone);
    put(rot(xf(slab(circle(1.62, 96, 0, 38.75), [circle(1.36, 96, 0, 38.75)], 0.16, 0.035), { p: [0, 0, 3.12] })), m.gildSatin);
    put(rot(xf(torus(1.12, 0.035, 128, 10).rotateX(Math.PI / 2), { p: [0, 38.75, 3.1] })), m.gild);
    put(rot(xf(torus(0.42, 0.028, 64, 8).rotateX(Math.PI / 2), { p: [0, 38.75, 3.08] })), m.gild);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * TAU;
      put(rot(xf(box(0.085, h % 3 === 0 ? 0.34 : 0.24, 0.05, 0.015), { p: [Math.sin(a) * (h % 3 === 0 ? 1.17 : 1.22), 38.75 + Math.cos(a) * (h % 3 === 0 ? 1.17 : 1.22), 3.12], r: [0, 0, -a] })), m.gild);
      put(rot(rod([Math.sin(a + 0.26) * 0.43, 38.75 + Math.cos(a + 0.26) * 0.43, 3.07], [Math.sin(a + 0.26) * 1.12, 38.75 + Math.cos(a + 0.26) * 1.12, 3.07], 0.014, 6)), m.gildSatin);
    }
    put(rot(xf(slab(circle(1.38, 64, 0, 38.75), [], 0.02, 0.003), { p: [0, 0, 2.72] })), m.dial);
    for (const x of [-3.0, 3.0]) put(rot(boxAt(x - 0.24, 37.15, 2.78, x + 0.24, 40.3, 3.24, 0.05)), m.stoneTrim);
    put(rot(boxAt(-3.6, 40.3, 2.6, 3.6, 40.62, 3.55, 0.1)), m.stoneTrim);
    // corner pinnacles
    put(rot(xf(lathe([[0, 0], [0.3, 0], [0.3, 0.5], [0.4, 0.62], [0.2, 0.8], [0.04, 1.9], [0, 1.9]], 8, { sharp: 20 }), { p: [3.25, 40.62, 3.25] })), m.verd);
    put(rot(xf(sphere(0.12, 16, 12), { p: [3.25, 42.62, 3.25] })), m.gild);
  });
  // dial hands, driven by the world's clock
  const hands = [];
  sides((k) => {
    const g = new THREE.Group();
    g.rotation.y = (k * Math.PI) / 2;
    shell.add(g);
    const mk = (len, w, z) => {
      const h = new THREE.Group();
      h.position.set(0, 38.75, z);
      g.add(h);
      add(slab([[-w, -0.28], [w, -0.28], [w * 0.55, len * 0.55], [w * 1.7, len * 0.7], [0, len], [-w * 1.7, len * 0.7], [-w * 0.55, len * 0.55]], [], 0.03, 0.006), m.gild, h);
      add(slab(circle(w * 2.4, 24), [circle(w, 16)], 0.032, 0.006).translate(0, -0.34, 0), m.gild, h);
      return h;
    };
    const hour = mk(0.74, 0.07, 3.17), minute = mk(1.1, 0.05, 3.22);
    add(xf(cyl(0.1, 0.1, 24), { p: [0, 38.75, 3.22], r: [Math.PI / 2, 0, 0] }), m.brassPolish, g);
    hands.push([hour, minute]);
  });
  // the spire: flared verdigris copper, gilded finial and a vane with a sun and a crescent
  const spire = lathe([[4.55, 40.62], [4.5, 40.75], [3.7, 41.15], [2.85, 42.1], [2.05, 43.8], [1.35, 46.2], [0.72, 48.8], [0.3, 50.9], [0.12, 52.0], [0, 52.0]], 8, { sharp: 30, a0: Math.PI / 8 });
  add(spire, m.roof);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8;
    const prof = [[4.5, 40.75], [3.7, 41.15], [2.85, 42.1], [2.05, 43.8], [1.35, 46.2], [0.72, 48.8], [0.3, 50.9], [0.14, 52.0]];
    put(tube(prof.map(([r, y]) => [r * Math.cos(a), y, r * Math.sin(a)]), 0.055, 8), m.gildSatin);
  }
  put(xf(lathe([[0, 0], [0.26, 0], [0.16, 0.2], [0.34, 0.45], [0.38, 0.6], [0.30, 0.78], [0.08, 0.9], [0.14, 1.05], [0.05, 1.2], [0.035, 2.3], [0, 2.3]], 32), { p: [0, 51.9, 0] }), m.gild);
  const vane = group(0, 54.0, 0, shell);
  add(rod([-0.9, 0, 0], [1.0, 0, 0], 0.03), m.gild, vane);
  add(slab(circle(0.26, 40, 1.12, 0), [], 0.05, 0.012), m.gild, vane);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; add(rod([1.12 + Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.02], [1.12 + Math.cos(a) * 0.44, Math.sin(a) * 0.44, -0.02], 0.018, 6), m.gild, vane); }
  const crescent = [];
  for (let i = 0; i <= 24; i++) { const a = (0.35 + (i / 24) * 1.3) * Math.PI; crescent.push([-1.05 + Math.cos(a) * 0.42, Math.sin(a) * 0.42]); }
  for (let i = 24; i >= 0; i--) { const a = (0.46 + (i / 24) * 1.08) * Math.PI; crescent.push([-0.93 + Math.cos(a) * 0.40, Math.sin(a) * 0.40]); }
  add(slab(crescent, [], 0.045, 0.01), m.gild, vane);

  // ---- bells in the open belfry
  put(boxAt(-HB + 0.5, 36.5, -0.18, HB - 0.5, 36.84, 0.18, 0.03), m.beam);
  for (const x of [-1.55, 1.55]) put(boxAt(x - 0.14, 36.2, -HB + 0.5, x + 0.14, 36.55, HB - 0.5, 0.03), m.beam);
  const bellShape = (R) => lathe([[R * 0.9, -R * 1.5], [R, -R * 1.5], [R * 0.99, -R * 1.4], [R * 0.82, -R * 1.18], [R * 0.66, -R * 0.82], [R * 0.58, -R * 0.4], [R * 0.52, -R * 0.14], [R * 0.36, -R * 0.02], [0.0, 0.02 * R]], 64, { sharp: 50 });
  const bellInner = (R) => lathe([[0, -R * 0.1], [R * 0.44, -R * 0.2], [R * 0.52, -R * 0.8], [R * 0.72, -R * 1.25], [R * 0.9, -R * 1.5]], 48, { sharp: 50 });
  const bells = [];
  for (const [x, z, R, y] of [[0, 0, 1.05, 36.2], [-2.0, 0.9, 0.55, 36.1], [2.0, -0.7, 0.62, 36.1], [-1.7, -1.7, 0.42, 36.0], [1.8, 1.8, 0.46, 36.0]]) {
    const b = group(x, y, z, shell);
    add(bellShape(R), m.bronze, b);
    add(bellInner(R), m.bronze, b);
    for (const k of [0.16, 1.38]) add(torus(R * (k > 1 ? 0.945 : 0.53), R * 0.022, 64, 8).translate(0, -R * k, 0), m.gildSatin, b);
    add(boxAt(-R * 0.55, 0, -0.09, R * 0.55, 0.22, 0.09, 0.03), m.beam, b);
    add(rod([0, -R * 0.2, 0], [0, -R * 1.35, 0], R * 0.025), m.steelDark, b);
    add(xf(sphere(R * 0.1, 16, 12), { p: [0, -R * 1.38, 0] }), m.steelDark, b);
    bells.push({ b, R });
  }
  const hammer = group(-1.62, 35.15, 0.1, shell);
  add(rod([0, 0, 0], [0.5, -0.12, 0], 0.045), m.steelDark, hammer);
  add(xf(sphere(0.14, 20, 14), { p: [0.52, -0.13, 0], s: [1, 1.1, 1] }), m.steelDark, hammer);
  put(rod([-1.62, 35.15, 0.1], [-1.62, 32.0, 0.1], 0.012, 6), m.steelDark);

  // ---- pigeons on the ledges; a few take wing when the bell strikes
  const birdG = birdGeometry(), wingG = wingGeometry();
  const rnd = geo.mulberry(91);
  const perch = [];
  const flyers = [];
  for (let i = 0; i < 22; i++) {
    const side = i % 4;
    const along = (rnd() - 0.5) * 6.6;
    const y = i % 3 === 0 ? 40.62 + 0.125 : 32.3 + 0.125;
    const off = y > 38 ? 3.4 : HALF + 0.55;
    const p = new THREE.Vector3(along, y, off).applyAxisAngle(V3(0, 1, 0), (side * Math.PI) / 2);
    const yaw = rnd() * TAU;
    if (i % 3 === 1 && flyers.length < 7) {
      const b = group(p.x, p.y, p.z, shell);
      add(birdG, m.bird, b);
      const w1 = group(0.02, 0.03, 0.05, b), w2 = group(0.02, 0.03, -0.05, b);
      add(wingG, m.bird, w1);
      add(wingG, m.bird, w2).scale.z = -1;
      flyers.push({ b, w1, w2, p, yaw, seed: rnd() });
    } else perch.push(M(p.toArray(), [0, yaw, 0], 0.9 + rnd() * 0.25));
  }
  shell.add(instanced(birdG, m.bird, perch));
  shell.add(instanced(merge([xf(sphere(0.034, 12, 8), { p: [0.105, 0.052, 0], s: [1, 1.3, 1] })]), m.birdNeck, perch));

  // merge the static bins
  for (const [mat, lists] of bins) {
    if (lists.s.length) add(merge(lists.s), mat, shell);
    if (lists.i.length) add(merge(lists.i), mat, inside);
  }
  root.traverse((o) => { if (o.isMesh && !o.userData.gear) o.userData.tier = 'tower'; });

  const gearTag = (g, name) => g.traverse((o) => { if (o.isMesh) { o.userData.gear = name; o.userData.focus = g; } });
  gearTag(centreW, 'towerCentre'); gearTag(centreP, 'towerCentre'); gearTag(bevB, 'towerCentre'); gearTag(bevA, 'towerCentre');
  gearTag(thirdW, 'towerThird'); gearTag(thirdP, 'towerThird'); gearTag(escape, 'towerEscape'); gearTag(escP, 'towerEscape'); gearTag(fly, 'towerEscape');
  gearTag(greatW, 'towerGreat'); gearTag(drum, 'towerGreat');

  // ------------------------------------------------------------ animation
  const STRIKE = 10.0;      // the great bell speaks as the camera reaches the belfry
  function update(s) {
    const tau = s.tauA;
    const esc = towerEscapement(tau);
    const sE = esc.angle + 0.2;
    // locked train: everything follows the escape arbor
    const sT = meshSpin(E, T, sE, 8, 150);
    const sC = meshSpin(T, C, sT, 10, 160);
    escape.rotation.z = sE; escP.rotation.z = sE; fly.rotation.z = sE + 0.35 * Math.sin(esc.f * 9) * Math.exp(-esc.f * 2.4);
    thirdW.rotation.z = sT; thirdP.rotation.z = sT;
    centreW.rotation.z = sC; centreP.rotation.z = sC; bevB.rotation.z = sC;
    const sG = meshSpin(C, Gr, sC, 32, 96);
    greatW.rotation.z = sG; drum.rotation.z = sG;
    bevA.rotation.y = -sC;
    const th = PEND.swing * esc.pend;
    pend.rotation.z = th;
    const lock = 0.9 * DEG;
    armL.rotation.z = Math.min(-lock, th);
    armR.rotation.z = Math.max(lock, th);
    // dial hands run on the world's clock; ten past ten at the first frame
    const w = s.tau;
    for (const [hour, minute] of hands) {
      hour.rotation.z = -TAU * (10.17 / 12 + w / 43200);
      minute.rotation.z = -TAU * (10 / 60 + w / 3600);
    }
    vane.rotation.y = 0.6 + 0.22 * Math.sin(tau * 0.7) + 0.08 * Math.sin(tau * 1.9);
    const dt = s.t - STRIKE;
    const ring = dt > 0 && s.t < 20 ? Math.exp(-dt / 1.6) : 0;
    bells[0].b.rotation.z = 0.05 * ring * Math.sin(dt * 7.4);
    bells[0].b.rotation.x = 0.012 * ring * Math.sin(dt * 31);
    // hammer: draws back, then falls on the strike
    const pre = s.t - (STRIKE - 0.9);
    const draw = pre > 0 && pre < 0.9 ? (pre < 0.75 ? pre / 0.75 : 1 - (pre - 0.75) / 0.15) : 0;
    hammer.rotation.z = -0.62 * draw + 0.05 * (dt > 0 ? Math.exp(-dt * 5) * Math.abs(Math.sin(dt * 22)) : 0) + 0.02;
    for (const f of flyers) {
      const u = Math.max(0, s.t - (STRIKE + 0.06 + f.seed * 0.35));
      if (u <= 0 || s.t > 20) {
        f.b.position.copy(f.p); f.b.rotation.set(0, f.yaw, 0);
        f.w1.rotation.x = 1.25; f.w1.scale.set(0.8, 1, 0.45);
        f.w2.rotation.x = -1.25; f.w2.scale.set(0.8, 1, 0.45);
        continue;
      }
      const out = V3(f.p.x, 0, f.p.z).normalize();
      const tan = V3(-out.z, 0, out.x).multiplyScalar(f.seed > 0.5 ? 1 : -1);
      const pos = f.p.clone().addScaledVector(out, 3.2 * u - 0.25 * u * u).addScaledVector(tan, 1.7 * u * u * 0.5 + u).add(V3(0, 1.1 * u + 0.25 * Math.sin(u * 3 + f.seed * 6), 0));
      f.b.position.copy(pos);
      const v = out.clone().multiplyScalar(3.2 - 0.5 * u).addScaledVector(tan, 1.7 * u + 1);
      f.b.rotation.set(0, Math.atan2(-v.z, v.x), 0.18);
      const flap = Math.sin(u * 26 + f.seed * 9);
      f.w1.scale.set(1, 1, 1); f.w2.scale.set(1, 1, 1);
      f.w1.rotation.x = -0.15 - 0.85 * flap; f.w2.rotation.x = 0.15 + 0.85 * flap;
    }
  }
  return { root, shell, inside, update };
}
