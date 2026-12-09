// A 4 Hz Swiss lever movement in millimetres: balance (the orrery), fork, club tooth escape wheel,
// fourth, third and centre wheels, going barrel with its mainspring, and the staircase of arbors
// that carries the train out of the watch toward the tower.
import * as THREE from 'three';
import { G, makeMaterial, FRAG_METAL, FRAG_BLUED, FRAG_RUBY, FRAG_VELVET, FRAG_AVENTURINE, FRAG_PAINT, FRAG_GLASS } from './shaders.js';
import * as geo from './geo.js';
import { filmLUT } from './optics.js';
import { buildOrrery, BODIES } from './orrery.js';
import { AMP, BAL_PHASE, DEG } from './kinematics.js';

const { FIN, extrude, lathe, merge, xf, M, instanced, circle, smoothLoop, tube } = geo;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);

// ------------------------------------------------------------ layout (mm, x right, z toward the viewer)
const dir = (deg, r = 1) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const angleOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
export const POS = {};
POS.B = [0, 0];
export const PB = 4.95;
POS.P = dir(57, PB);
POS.E = add(POS.P, dir(57, 2.616));
POS.F = add(POS.E, dir(162, 4.68));
POS.T = add(POS.F, dir(140, 4.675));
POS.C = add(POS.T, dir(48, 5.4));
POS.BR = add(POS.C, dir(12, 7.65));
POS.L1 = add(POS.BR, dir(40, 7.875));
POS.L2 = add(POS.L1, dir(35, 24));
POS.L3 = add(POS.L2, dir(5, 96));
POS.L4 = add(POS.L3, dir(25, 384));
POS.HUB = add(POS.L4, dir(0, 1382.4));
const RE = 2.23;                       // escape wheel tip radius

// spin of a driven gear so that its teeth sit in the gaps of the driver
function meshSpin(c1, c2, s1, z1, z2) {
  const a = angleOf(c1, c2);
  return a + Math.PI - Math.PI / z2 + (a - s1) * (z1 / z2);
}
export const balanceAt0 = AMP * Math.cos(BAL_PHASE);

// ------------------------------------------------------------ materials
const film = filmLUT();
export const FILM_INFO = film;
const matSets = new Map();
export function watchMaterials(domain) {
  if (matSets.has(domain)) return matSets.get(domain);
  const metal = (color, rough, pat = 0, arg = V4(1, 0, 1, 1), wear = 0.0, side) =>
    makeMaterial(FRAG_METAL, { uColor: V3(...color), uRough: rough, uPat: pat, uPatArg: arg, uCoat: 0, uWear: wear }, { domain, side });
  const GOLD = [1.0, 0.665, 0.235], BRASS = [0.93, 0.70, 0.33], ROSE = [0.98, 0.64, 0.47], RHOD = [0.80, 0.775, 0.735], TEAL = [0.42, 0.80, 0.76], STEEL = [0.66, 0.65, 0.635];
  const m = {
    goldWheel: metal(GOLD, 0.27, 1, V4(1, 0, 1, 1), 0.5),
    goldWheelFine: metal(GOLD, 0.25, 4, V4(1.3, 0, 0.8, 1), 0.5),
    goldPolish: metal(GOLD, 0.085, 0, V4(1, 0, 1, 1), 0.7),
    goldTurned: metal(GOLD, 0.22, 7, V4(0.9, 0, 0.9, 1)),
    rose: metal(ROSE, 0.16),
    brass: metal(BRASS, 0.2, 4, V4(4, 0, 0.7, 1)),
    brassPolish: metal(BRASS, 0.12),
    geneva: metal(TEAL, 0.24, 2, V4(1.25, -34 * DEG, 1.2, 1), 0.8),
    genevaB: metal(TEAL, 0.27, 2, V4(1.35, 56 * DEG, 1, 1), 0.8),
    plate: metal(TEAL, 0.27, 3, V4(0.82, 0, 1, 1), 0.7),
    steel: metal(STEEL, 0.24, 5, V4(1, 0.4, 0.8, 1), 0.6),
    steelBlack: metal(STEEL, 0.028, 0, V4(1, 0, 1, 1), 0.9),
    forkSteel: metal(STEEL, 0.11, 5, V4(3.2, 0.9, 0.9, 1), 0.9),
    steelSnail: metal(STEEL, 0.2, 4, V4(2.2, 0, 1, 1), 0.6),
    steelSun: metal(STEEL, 0.24, 1, V4(1, 0, 0.9, 1), 0.5),
    spring: metal([0.52, 0.55, 0.66], 0.25, 0, V4(1, 0, 1, 1)),
    blued: makeMaterial(FRAG_BLUED, { uFilm: film.lut.map((c) => V3(...c)), uRough: 0.07 }, { domain }),
    ruby: makeMaterial(FRAG_RUBY, { uColor: V3(0.96, 0.018, 0.085), uDeep: V3(0.55, 0.25, 0.4), uGlow: 1.35 }, { domain }),
    emerald: makeMaterial(FRAG_RUBY, { uColor: V3(0.03, 0.80, 0.26), uDeep: V3(0.45, 0.80, 0.55), uGlow: 1.45 }, { domain }),
    amethyst: makeMaterial(FRAG_RUBY, { uColor: V3(0.60, 0.10, 0.98), uDeep: V3(0.60, 0.35, 0.90), uGlow: 1.55 }, { domain }),
    velvet: makeMaterial(FRAG_VELVET, { uColor: V3(0.085, 0.0015, 0.020), uSheen: V3(0.52, 0.025, 0.12), uScale: 1.0 }, { domain }),
    aventurine: makeMaterial(FRAG_AVENTURINE, { uScale: 1.0, uBright: 1.0 }, { domain }),
    dust: makeMaterial(FRAG_PAINT, { uColor: V3(0.45, 0.43, 0.40), uRough: 0.8, uCoat: 0, uMottle: 0.5, uScale: 9 }, { domain }),
    oil: makeMaterial(FRAG_GLASS, { uTint: V3(0.6, 0.28, 0.05), uOpacity: 0.12 }, { domain, transparent: true }),
  };
  // the hairspring: a blued spiral whose inner end follows the balance
  m.hair = makeMaterial(FRAG_BLUED, { uFilm: film.lut.map((c) => V3(c[0] + 0.02, c[1] * 1.35 + 0.03, c[2] * 1.5 + 0.06)), uRough: 0.16, uBalance: 0 }, {
    domain,
    vhook: /* glsl */ `
uniform float uBalance;
void vhook(inout vec3 pos, inout vec3 nrm){
  // pos.x = s along the spring, pos.y/z = cross section offsets; nrm = (radial, up, 0)
  float s = pos.x;
  const float N = 12.6, rin = 0.78, rout = 3.05;
  float total = 6.2831853*N;
  float ang = 1.9 + total*s + uBalance*(1.0 - s);
  float breathe = total/(total - uBalance) - 1.0;
  float r = (rin + (rout - rin)*s) * (1.0 + breathe*pow(max(sin(3.14159*s), 0.0), 0.6));
  float over = smoothstep(0.915, 0.965, s);
  r = mix(r, rout*0.66, smoothstep(0.94, 1.0, s));
  float y = over*0.20;
  vec2 rd = vec2(cos(ang), sin(ang));
  vec3 c = vec3(r*rd.x, y, r*rd.y);
  vec3 off = vec3(rd.x*pos.y, pos.z, rd.y*pos.y);
  nrm = normalize(vec3(rd.x*nrm.x, nrm.y, rd.y*nrm.x));
  pos = c + off;
}
`,
  });
  matSets.set(domain, m);
  return m;
}

// ------------------------------------------------------------ shared geometry
let GEO = null;
function hairGeometry() {
  const mb = new geo.MB();
  const segs = 2600, sides = 8, w = 0.021, h = 0.062;
  const ring = (s, k) => {
    const a = (k / sides) * Math.PI * 2;
    const cx = Math.cos(a), cy = Math.sin(a);
    const px = Math.sign(cx) * Math.pow(Math.abs(cx), 0.7) * w, py = Math.sign(cy) * Math.pow(Math.abs(cy), 0.7) * h;
    return [[s, px, py], [cx, cy * 0.4, 0]];
  };
  for (let i = 0; i < segs; i++) {
    const s0 = i / segs, s1 = (i + 1) / segs;
    for (let k = 0; k < sides; k++) {
      const a = ring(s0, k), b = ring(s0, k + 1), c = ring(s1, k + 1), d = ring(s1, k);
      mb.tri(a[0], b[0], c[0], a[1], b[1], c[1], 0);
      mb.tri(a[0], c[0], d[0], a[1], c[1], d[1], 0);
    }
  }
  const g = mb.build();
  g.boundingSphere = new THREE.Sphere(V3(0, 0, 0), 4);
  return g;
}

function wheelGeo(z, m, h, { spokes = 5, hub = 0.55, rim = 0.42, curve = 0.0, width = 0.32, bevel = Math.min(0.045, m * 0.32), involute = false } = {}) {
  const r = (m * z) / 2;
  const outline = involute ? geo.involute(z, m) : geo.cycloidWheel(z, m, { steps: m > 0.3 ? 8 : 5 });
  const holes = spokes ? geo.crossings(spokes, hub, r - 1.55 * m - rim, width, { curve, steps: 28 }) : [];
  return extrude(outline, holes, { h, y: -h / 2, b: bevel, bk: m > 0.3 ? 3 : 2 });
}
const pinionGeo = (z, m, h) => extrude(geo.pinion(z, m, { steps: 8 }), [], { h, y: -h / 2, b: m * 0.14, bk: 3 });

function forkGeometry() {
  const half = [
    [0.30, 0.15], [2.75, 0.13], [3.00, 0.42], [3.40, 0.47], [3.47, 0.32], [3.15, 0.115],
  ];
  const pts = [];
  // lever: lower side out to the horns, notch, upper side back
  const x = (u) => u + (PB - 4.2);   // lever length follows the pivot distance
  pts.push([0.30, -0.17], [1.8, -0.13], [x(2.75), -0.135], [x(3.00), -0.42], [x(3.40), -0.47], [x(3.47), -0.32], [x(3.15), -0.115], [x(3.12), 0.0], [x(3.15), 0.115], [x(3.47), 0.32], [x(3.40), 0.47], [x(3.00), 0.42], [x(2.75), 0.135], [1.8, 0.13], [0.30, 0.17]);
  // upper arm, tail, lower arm
  pts.push([0.20, 0.36], [-0.16, 0.74], [-0.48, 1.22], [-0.86, 1.46], [-1.07, 1.26], [-0.80, 0.98], [-0.56, 0.62], [-0.36, 0.28], [-0.42, 0.0], [-0.36, -0.28], [-0.56, -0.62], [-0.80, -0.98], [-1.07, -1.26], [-0.86, -1.46], [-0.48, -1.22], [-0.16, -0.74], [0.20, -0.36]);
  return extrude(pts, [circle(0.12, 24, 1.75, 0)].slice(0, 0), { h: 0.17, y: -0.085, b: 0.045, bk: 3, sharp: 50 });
}
function palletStone(side) {
  // ruby prism from the arm end toward the escape wheel, in fork coordinates
  const q = [-0.715, 1.165 * side], toE = [-0.852, -0.523 * side];
  const tip = [q[0] + toE[0] * 0.035, q[1] + toE[1] * 0.035];
  const back = [-0.96, 1.37 * side];
  const d = [back[0] - tip[0], back[1] - tip[1]], L = Math.hypot(...d), u = [d[0] / L, d[1] / L], v = [-u[1], u[0]];
  const P = (a, b) => [tip[0] + u[0] * a + v[0] * b, tip[1] + u[1] * a + v[1] * b];
  const w = 0.14;
  const pts = [P(0.0, -w * 0.55), P(0.12, -w), P(L + 0.3, -w), P(L + 0.3, w), P(0.02, w)];
  return extrude(pts, [], { h: 0.32, y: -0.12, b: 0.04, bk: 2, sharp: 30 });
}

function balanceRim() {
  return lathe([
    [4.56, -0.17, FIN.BEVEL], [4.66, -0.23, FIN.SIDE], [4.90, -0.23, FIN.BEVEL], [5.00, -0.15, FIN.SIDE], [5.00, 0.15, FIN.BEVEL],
    [4.90, 0.23, FIN.TOP], [4.66, 0.23, FIN.BEVEL], [4.56, 0.17, FIN.SIDE], [4.56, -0.17],
  ], 240, { sharp: 55 });
}

function geometries() {
  if (GEO) return GEO;
  GEO = {};
  GEO.screw = geo.screwHead(0.55, 0.24);
  GEO.sink = lathe([[1.0, 0.0], [1.34, 0.0], [1.34, 0.02, FIN.BEVEL], [1.06, 0.14], [1.0, 0.14]], 40, { sharp: 20 });
  GEO.jewel = geo.jewelRing(0.2);
  GEO.pivot = geo.pivotEnd();
  GEO.oil = geo.oilMeniscus(0.2);
  GEO.chaton = geo.chatonRing(1 / 1.62);
  GEO.hair = hairGeometry();
  GEO.fork = forkGeometry();
  GEO.stones = merge([palletStone(1), palletStone(-1)]);
  // escape wheel with five curved arms
  const eo = geo.escapeOutline(RE);
  GEO.escape = extrude(eo, geo.crossings(5, 0.52, RE * 0.60, 0.22, { curve: 0.22 }), { h: 0.14, y: -0.07, b: 0.028, bk: 2, sharp: 32 });
  GEO.escapeHub = lathe([[0, 0.07], [0.46, 0.07], [0.44, 0.13], [0.2, 0.17], [0, 0.17]], 48);
  // balance
  GEO.rim = balanceRim();
  const bs = [];
  const screwAngles = [];
  for (let i = 0; i < 18; i++) screwAngles.push((i / 18) * Math.PI * 2 + 0.10);
  for (let i = 0; i < screwAngles.length; i++) {
    const a = screwAngles[i];
    const heavy = i % 6 === 0;
    const len = heavy ? 0.52 : 0.38, r = heavy ? 0.34 : 0.28;
    const head = merge([
      xf(GEO.screw, { s: [r, len, r], p: [0, 0, 0] }),
      xf(lathe([[0, -0.1], [r * 0.55, -0.1], [r * 0.55, 0], [0, 0]], 20), {}),
    ]);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(Math.cos(a), 0, Math.sin(a)));
    const spin = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (i * 2.39) % Math.PI);
    bs.push(xf(head, { p: [5.06 * Math.cos(a), 0, 5.06 * Math.sin(a)], q: q.multiply(spin) }));
  }
  GEO.balanceScrews = merge(bs);
  const spokes = [];
  const spokeScreen = [102, 222, 342];
  for (const sd of spokeScreen) {
    const a = sd * DEG - balanceAt0;
    const o = [[0.55, -0.24], [1.6, -0.17], [3.4, -0.165], [4.2, -0.23], [4.62, -0.42], [4.62, 0.42], [4.2, 0.23], [3.4, 0.165], [1.6, 0.17], [0.55, 0.24]];
    const s = extrude(o, [], { h: 0.20, y: -0.07, b: 0.055, bk: 3, sharp: 50 });
    spokes.push(xf(s, { r: [0, -a, 0] }));
  }
  spokes.push(lathe([[0, -0.16], [0.86, -0.16], [0.94, -0.08], [0.94, 0.10], [0.82, 0.17], [0.3, 0.17], [0, 0.17]], 80));
  GEO.spokes = merge(spokes);
  GEO.roller = merge([
    lathe([[0, -1.28], [1.08, -1.28], [1.13, -1.24], [1.13, -1.19], [1.08, -1.15], [0.45, -1.15], [0.36, -0.96], [0.3, -0.9], [0, -0.9]], 80),
  ]);
  GEO.staff = merge([
    lathe([[0, -2.45], [0.09, -2.45], [0.1, -2.1], [0.24, -2.0], [0.24, -1.3], [0.2, -1.2], [0.28, -0.9], [0.42, -0.72], [0.42, -0.56], [0.24, -0.5], [0.3, -0.16], [0, -0.16]], 40),
  ]);
  return GEO;
}

// ------------------------------------------------------------ the watch
export function buildWatch(domain, planetDomain, { dust = true, pickable = null } = {}) {
  const g = geometries();
  const m = watchMaterials(domain);
  const root = new THREE.Group();
  const gears = [];                  // for explore mode: {name, obj, centre, r, period, drives}
  const mesh = (geom, mat, parent = root) => { const o = new THREE.Mesh(geom, mat); parent.add(o); return o; };
  const group = (x, y, z, parent = root) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
  const tag = (obj, name) => { obj.traverse((o) => { if (o.isMesh && !o.userData.gear) { o.userData.gear = name; o.userData.focus = obj; } }); };

  // ---- balance: rim, timing screws, spokes, roller, impulse jewel, and the orrery it carries
  const balance = group(0, 0, 0);
  mesh(g.rim, m.goldTurned, balance);
  mesh(g.balanceScrews, m.goldPolish, balance);
  mesh(g.spokes, m.goldWheelFine, balance);
  mesh(g.staff, m.steelBlack, balance);
  mesh(g.roller, m.steelSnail, balance);
  const aBP = angleOf(POS.B, POS.P);
  const pin = geo.cyl(0.095, 0.36, 24, 0.02);
  const impulse = mesh(pin, m.ruby, balance);
  impulse.position.set(0.94 * Math.cos(aBP), -1.02, 0.94 * Math.sin(aBP));
  const orrery = buildOrrery(domain, planetDomain, balanceAt0, m.ruby);
  balance.add(orrery.group);
  tag(balance, 'balance');

  // ---- hairspring beneath the balance, with its collet, stud and stud arm
  const hair = mesh(g.hair, m.hair);
  hair.position.y = -0.62;
  hair.frustumCulled = false;
  const studA = 1.9 + Math.PI * 2 * 12.6, studR = 3.05 * 0.66;
  const stud = [studR * Math.cos(studA), studR * Math.sin(studA)];
  mesh(merge([
    xf(geo.box(0.42, 0.34, 0.42, 0.07), { p: [stud[0], -0.42, stud[1]] }),
    tube([[stud[0], -0.42, stud[1]], [stud[0] * 2.2, -0.5, stud[1] * 2.2], [stud[0] * 3.1, -0.9, stud[1] * 3.1]], 0.13, 12),
  ]), m.steelBlack);

  // ---- pallet fork
  const fork = group(POS.P[0], -1.07, POS.P[1]);
  mesh(g.fork, m.forkSteel, fork);
  mesh(g.stones, m.ruby, fork);
  mesh(lathe([[0, -0.5], [0.12, -0.5], [0.12, -0.09], [0.3, -0.085], [0.3, 0.1], [0.24, 0.14], [0.12, 0.15], [0.12, 0.3], [0, 0.3]], 32), m.steelBlack, fork);
  const guard = mesh(geo.cyl(0.045, 0.3, 12, 0.012), m.goldPolish, fork);
  guard.position.set(2.92 + PB - 4.2, -0.14, 0);
  tag(fork, 'fork');
  // banking pins
  const aPB = angleOf(POS.P, POS.B);
  for (const s of [-1, 1]) {
    const a = aPB + s * 0.155;
    const p = mesh(geo.cyl(0.11, 0.9, 20, 0.03), m.brassPolish);
    p.position.set(POS.P[0] + 2.6 * Math.cos(a), -1.5, POS.P[1] + 2.6 * Math.sin(a));
  }

  // ---- escape wheel and the going train
  const arbor = (c, y0, y1, r = 0.17) => { const a = mesh(geo.cyl(r, y1 - y0, 24, 0.05), m.steelBlack); a.position.set(c[0], (y0 + y1) / 2, c[1]); return a; };
  const escape = group(POS.E[0], -1.10, POS.E[1]);
  mesh(g.escape, m.goldWheelFine, escape);
  mesh(g.escapeHub, m.steelSnail, escape);
  const escP = mesh(pinionGeo(8, 0.09, 0.34), m.steelBlack, escape);
  escP.position.y = -0.65;
  arbor(POS.E, -2.2, -0.75, 0.11);

  const fourth = group(POS.F[0], -1.75, POS.F[1]);
  mesh(wheelGeo(96, 0.09, 0.15, { spokes: 5, hub: 0.7, curve: 0.18, width: 0.34 }), m.goldWheel, fourth);
  mesh(pinionGeo(10, 0.11, 0.3), m.steelBlack, fourth).position.y = 0.30;
  arbor(POS.F, -2.2, -0.8);

  const third = group(POS.T[0], -1.45, POS.T[1]);
  mesh(wheelGeo(75, 0.11, 0.16, { spokes: 4, hub: 0.75, width: 0.4 }), m.goldWheel, third);
  mesh(pinionGeo(10, 0.12, 0.34), m.steelBlack, third).position.y = -0.30;
  arbor(POS.T, -2.2, -0.8);

  const centre = group(POS.C[0], -1.75, POS.C[1]);
  mesh(wheelGeo(80, 0.12, 0.18, { spokes: 5, hub: 0.9, curve: -0.2, width: 0.46 }), m.goldWheel, centre);
  mesh(pinionGeo(12, 0.15, 0.4), m.steelBlack, centre).position.y = 0.30;
  arbor(POS.C, -2.2, -0.8, 0.22);

  // ---- barrel with its mainspring showing through the open lid
  const barrel = group(POS.BR[0], -1.45, POS.BR[1]);
  mesh(extrude(geo.cycloidWheel(90, 0.15, { steps: 6 }), [circle(6.15, 160)], { h: 0.34, y: -0.17, b: 0.045, bk: 2 }), m.goldWheelFine, barrel);
  mesh(lathe([[0, -0.72], [6.2, -0.72], [6.45, -0.62], [6.45, 0.34, FIN.BEVEL], [6.34, 0.46], [6.08, 0.46, FIN.BEVEL], [5.98, 0.36], [5.98, -0.5], [0, -0.5]], 180), m.goldTurned, barrel);
  const lid = extrude(circle(5.98, 160), geo.crossings(6, 1.55, 5.35, 0.42, { curve: 0.42, steps: 30 }), { h: 0.13, y: 0.30, b: 0.04, bk: 2 });
  mesh(lid, m.goldWheel, barrel);
  const springPts = [];
  const turns = 11.5;
  for (let i = 0; i <= 1700; i++) {
    const s = i / 1700;
    // coils hug the arbor, open out, then pack against the drum wall
    const r = s < 0.36 ? 1.2 + s * 3.6 : s < 0.58 ? 2.5 + (s - 0.36) * 11.0 : 4.92 + (s - 0.58) * 2.38;
    const a = s * turns * Math.PI * 2;
    springPts.push([r * Math.cos(a), -0.06, r * Math.sin(a)]);
  }
  const spring = mesh(tube(springPts, 0.055, 8, { ry: 0.31 }), m.spring, barrel);
  const bArbor = mesh(lathe([[0, -0.5], [1.15, -0.5], [1.15, 0.45], [1.0, 0.55], [0.5, 0.6], [0, 0.6]], 64), m.steelSnail, barrel);
  tag(escape, 'escape'); tag(fourth, 'fourth'); tag(third, 'third'); tag(centre, 'centre'); tag(barrel, 'barrel');

  // ---- staircase of compound arbors: the same speed, four times bigger at every step
  const stair = new THREE.Group();
  root.add(stair);
  const stairMat = (r) => makeMaterial(FRAG_METAL, { uColor: V3(1.0, 0.70, 0.27), uRough: 0.22, uPat: 4, uPatArg: V4(r / 3.2, 0, 0.75, 1), uCoat: 0, uWear: 0 }, { domain });
  const link = (name, pos, parts) => {
    const grp = group(pos[0], 0, pos[1]);
    stair.add(grp);
    for (const [z, mod, y, h, spokes] of parts) {
      const r = (z * mod) / 2;
      const snailed = spokes ? stairMat(r) : m.steelSun;
      const w = mesh(wheelGeo(z, mod, h, { spokes, hub: r * 0.24, rim: r * 0.09, width: r * 0.13, curve: spokes ? 0.16 : 0, bevel: mod * 0.14 }), snailed, grp);
      w.position.y = y;
      if (!spokes) continue;
      const top = y + h / 2;
      mesh(geo.torus(r - 1.55 * mod - r * 0.045, r * 0.009, 200, 10), m.goldPolish, grp).position.y = top;
      mesh(geo.torus(r * 0.205, r * 0.008, 96, 8), m.goldPolish, grp).position.y = top;
      mesh(lathe([[0, 0], [r * 0.15, 0], [r * 0.152, r * 0.012], [r * 0.135, r * 0.028], [r * 0.075, r * 0.03], [r * 0.07, r * 0.018], [0, r * 0.018]], 64), m.steelSnail, grp).position.y = top;
      mesh(geo.jewelRing(0.2), m.ruby, grp).position.y = top + r * 0.036;
      const jw = grp.children[grp.children.length - 1];
      jw.scale.setScalar(r * 0.06);
      mesh(g.pivot, m.steelBlack, grp).position.y = top + r * 0.036;
      grp.children[grp.children.length - 1].scale.set(r * 0.012, r * 0.022, r * 0.012);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const sw = mesh(g.screw, m.blued, grp);
        sw.position.set(Math.cos(a) * r * 0.112, top + r * 0.024, Math.sin(a) * r * 0.112);
        sw.scale.setScalar(r * 0.019);
        sw.rotation.y = a * 2.7;
      }
    }
    tag(grp, name);
    return grp;
  };
  const link1 = link('link1', POS.L1, [[15, 0.15, -1.45, 0.36, 0], [40, 0.6, -12, 1.0, 5]]);
  const link2 = link('link2', POS.L2, [[40, 0.6, -12, 1.05, 5], [40, 2.4, -30, 3.6, 5]]);
  const link3 = link('link3', POS.L3, [[40, 2.4, -30, 3.8, 5], [40, 9.6, -90, 14, 6]]);
  const link4 = link('link4', POS.L4, [[40, 9.6, -90, 15, 6], [40, 38.4, -320, 46, 6]]);
  const hub = link('towerCentre', POS.HUB, [[32, 38.4, -320, 50, 6]]);
  const shaft = (c, y0, y1, r) => { const a = mesh(lathe([[0, y0], [r * 1.5, y0], [r * 1.5, y0 + r], [r, y0 + r * 1.2], [r, y1 - r * 1.2], [r * 1.5, y1 - r], [r * 1.5, y1], [r * 0.4, y1 + r * 0.5], [0, y1 + r * 0.5]], 40), m.steelBlack); a.position.set(c[0], 0, c[1]); stair.add(a); };
  shaft(POS.L1, -14, -1.4, 0.55);
  shaft(POS.L2, -34, -11, 2.2);
  shaft(POS.L3, -100, -28, 8.5);
  shaft(POS.L4, -350, -82, 30);
  // bushings where the first arbor passes the velvet
  mesh(xf(lathe([[0.9, -2.9], [2.0, -2.9], [2.0, -2.4], [1.7, -2.2], [1.0, -2.25], [0.9, -2.9]], 48), { p: [POS.L1[0], 0, POS.L1[1]] }), m.goldPolish);

  // ---- main plate, balance well and aventurine
  const plateC = [1.0, 8.0];
  const well = circle(6.05, 160, 0, 0);
  mesh(extrude(circle(15.8, 220, plateC[0], plateC[1]), [well], { h: 1.0, y: -3.2, b: 0.28, bk: 3 }), m.plate);
  mesh(lathe([[6.1, -2.56], [0, -2.56]], 160), m.aventurine);
  // posts that carry the orbit rings above the spokes
  const posts = [];
  for (const sd of [102, 222, 342]) {
    const a = sd * DEG - balanceAt0;
    for (const k in BODIES) posts.push(xf(geo.cyl(0.045, 0.1, 10, 0.012), { p: [BODIES[k].orbit * Math.cos(a), 0.165, BODIES[k].orbit * Math.sin(a)] }));
  }
  mesh(merge(posts), m.goldPolish, balance);
  mesh(lathe([[5.62, -2.56], [5.7, -2.42], [5.86, -2.12], [6.06, -2.04], [6.34, -2.06], [6.42, -2.2], [6.2, -2.2], [5.62, -2.56]], 220, { sharp: 50 }), m.rose);

  // ---- bridges: Geneva stripes, polished bevels
  const bridge = (ctrl, top, thick, mat, holes = []) => {
    const o = smoothLoop(ctrl, 14);
    const b = mesh(extrude(o, holes, { h: thick, y: top - thick, b: 0.17, bk: 4, sharp: 60 }), mat);
    return b;
  };
  // upper left crescent and right crescent around the well
  const crescent = (a0, a1, r0, r1) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const a = (a0 + (a1 - a0) * (i / 8)) * DEG; pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]); }
    for (let i = 0; i <= 6; i++) { const a = (a1 - (a1 - a0) * (i / 6)) * DEG; const rr = r1 * (0.94 + 0.06 * Math.sin((i / 6) * Math.PI)); pts.push([rr * Math.cos(a), rr * Math.sin(a)]); }
    return pts;
  };
  bridge(crescent(154, 262, 6.65, 9.4), -1.25, 0.95, m.geneva);
  bridge(crescent(286, 372, 6.65, 8.9), -1.35, 0.85, m.genevaB);
  // escape cock, pallet cock
  const E = POS.E, P = POS.P;
  const rel = (c, list) => list.map(([x, z]) => [c[0] + x, c[1] + z]);
  bridge(rel(E, [[-0.55, -0.05], [-0.1, -0.55], [1.0, -0.62], [3.0, -1.75], [4.8, -2.15], [5.35, -1.05], [3.8, -0.45], [1.5, 0.45], [0.2, 0.62], [-0.5, 0.4]]), -0.52, 0.42, m.geneva);
  bridge(rel(P, [[-0.36, 0.02], [-0.12, -0.34], [0.22, -1.0], [0.55, -2.2], [0.75, -3.05], [1.35, -3.05], [1.28, -2.1], [0.80, -0.85], [0.42, 0.05], [0.05, 0.36]]), -0.66, 0.2, m.geneva);
  // train bridge over fourth and third, centre bridge, barrel bridge
  bridge([[-11.8, 3.6], [-7.4, 5.4], [-3.8, 7.6], [-1.6, 6.0], [0.4, 6.0], [1.1, 7.0], [0.4, 7.9], [-1.4, 8.1], [-2.6, 9.0], [-2.8, 10.4], [-3.8, 11.0], [-5.2, 10.5], [-7.4, 8.8], [-10.6, 8.4], [-13.2, 7.2]], -0.62, 0.55, m.geneva);
  bridge([[-12.2, 12.6], [-7.0, 13.4], [-2.4, 13.0], [-0.4, 12.6], [1.0, 13.4], [1.0, 14.6], [-0.4, 15.2], [-3.6, 15.2], [-7.6, 16.4], [-11.4, 17.0]], -0.60, 0.55, m.genevaB);
  bridge([[15.2, 9.2], [11.2, 12.4], [8.4, 14.0], [6.4, 14.2], [5.9, 15.6], [6.6, 16.8], [8.2, 17.0], [10.6, 15.9], [13.0, 15.4], [16.2, 13.2]], -0.42, 0.45, m.geneva);

  // ratchet and crown wheels on the barrel bridge
  const saw = [];
  for (let i = 0; i < 52; i++) {
    const a = (i / 52) * Math.PI * 2, da = (Math.PI * 2) / 52;
    saw.push([2.25 * Math.cos(a), 2.25 * Math.sin(a)], [2.55 * Math.cos(a + da * 0.55), 2.55 * Math.sin(a + da * 0.55)], [2.5 * Math.cos(a + da * 0.68), 2.5 * Math.sin(a + da * 0.68)]);
  }
  const ratchet = mesh(extrude(saw, [circle(0.9, 40)], { h: 0.24, y: -0.12, b: 0.03, bk: 2, sharp: 20 }), m.steelSnail);
  ratchet.position.set(POS.BR[0], -0.28, POS.BR[1]);
  const crown = mesh(extrude(geo.cycloidWheel(30, 0.12), [circle(0.45, 24)], { h: 0.2, y: -0.1, b: 0.03, bk: 2 }), m.steelSun);
  crown.position.set(10.2, -0.30, 14.0);

  // ---- jewels in gold chatons held by blued screws; screws on the bridges
  const jewels = [], jewelsE = [], jewelsA = [], chatons = [], pivots = [], oils = [], screws = [], sinks = [];
  const rnd = geo.mulberry(77);
  const screw = (x, y, z, r) => {
    const a = rnd() * Math.PI;
    screws.push(M([x, y - r * 0.12, z], [0, a, 0], r));
    sinks.push(M([x, y - r * 0.02, z], [0, 0, 0], r));
  };
  const jewel = (x, y, z, r, chaton = true, list = jewels) => {
    list.push(M([x, y + r * 0.04, z], [0, rnd() * 6, 0], r));
    pivots.push(M([x, y + r * 0.02, z], [0, 0, 0], [r * 0.19, r * 0.34, r * 0.19]));
    oils.push(M([x, y + r * 0.04, z], [0, 0, 0], r));
    if (chaton) {
      chatons.push(M([x, y, z], [0, 0, 0], r * 1.72));
      const off = rnd() * 2;
      for (let i = 0; i < 3; i++) {
        const a = off + (i / 3) * Math.PI * 2;
        screw(x + Math.cos(a) * r * 1.72, y + 0.10, z + Math.sin(a) * r * 1.72, r * 0.40);
      }
    }
  };
  jewel(POS.F[0], -0.62, POS.F[1], 0.50, true, jewelsE);
  jewel(POS.T[0], -0.62, POS.T[1], 0.50, true, jewelsA);
  jewel(POS.C[0], -0.60, POS.C[1], 0.64);
  jewel(POS.E[0], -0.52, POS.E[1], 0.40);
  jewel(POS.P[0], -0.66, POS.P[1], 0.30, false);
  jewel(0, -2.50, 0, 0.62);                                   // lower balance jewel in the aventurine
  const polar = (a, r) => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  for (const [a, r, jr, l] of [[184, 7.9, 0.52, jewelsE], [238, 7.8, 0.44, jewelsA], [312, 7.7, 0.46, jewels]]) { const p = polar(a, r); jewel(p[0], -1.25 - (a > 280 ? 0.10 : 0), p[1], jr, true, l); }
  for (const [a, r] of [[162, 7.9], [212, 8.0], [256, 7.9]]) { const p = polar(a, r); screw(p[0], -1.22, p[1], 0.58); }
  for (const [a, r] of [[294, 7.7], [336, 7.8], [362, 7.7]]) { const p = polar(a, r); screw(p[0], -1.32, p[1], 0.52); }
  screw(POS.E[0] + 4.4, -0.52, POS.E[1] - 1.45, 0.55); screw(POS.P[0] + 1.02, -0.66, POS.P[1] - 2.65, 0.30);
  screw(-10.4, -0.62, 5.4, 0.62); screw(-6.0, -0.62, 7.9, 0.46);
  screw(-10.0, -0.60, 14.8, 0.62); screw(-4.4, -0.60, 14.2, 0.45);
  screw(13.6, -0.42, 12.4, 0.62); screw(9.0, -0.42, 15.6, 0.36);
  screw(POS.BR[0], -0.16, POS.BR[1], 0.80); screw(10.2, -0.2, 14.0, 0.40);
  for (const [a, r] of [[14, 12.6], [152, 13.3], [210, 12.8]]) { const p = [plateC[0] + r * Math.cos(a * DEG), plateC[1] + r * Math.sin(a * DEG)]; screw(p[0], -2.2, p[1], 0.60); }
  // feet under the raised bridges
  for (const [x, z, top, r] of [[POS.E[0] + 4.4, POS.E[1] - 1.45, -0.9, 0.7], [-10.4, 5.4, -1.15, 0.85], [-6.0, 7.9, -1.15, 0.6], [-10.0, 14.8, -1.13, 0.85], [13.6, 12.4, -0.85, 0.85], [POS.P[0] + 1.02, POS.P[1] - 2.65, -0.84, 0.35]]) {
    const f = mesh(geo.cyl(r, top + 2.2, 28, 0.08), m.steelSnail);
    f.position.set(x, (top - 2.2) / 2, z);
  }
  const inst = (gg, mat, list) => { const o = instanced(gg, mat, list); root.add(o); return o; };
  inst(g.jewel, m.ruby, jewels);
  inst(g.jewel, m.emerald, jewelsE);
  inst(g.jewel, m.amethyst, jewelsA);
  inst(g.pivot, m.steelBlack, pivots);
  inst(g.oil, m.oil, oils).renderOrder = 130;
  inst(g.chaton, m.goldPolish, chatons);
  inst(g.screw, m.blued, screws);
  inst(g.sink, m.steelBlack, sinks);

  // ---- a few specks of dust and fibres on the polish
  if (dust) {
    const r2 = geo.mulberry(311);
    const fib = [];
    for (let k = 0; k < 5; k++) {
      const pts = [];
      let x = 0, z = 0, a = r2() * 6;
      for (let i = 0; i < 9; i++) { pts.push([x, 0.004 * Math.sin(i), z]); a += (r2() - 0.5) * 1.1; x += Math.cos(a) * 0.04; z += Math.sin(a) * 0.04; }
      fib.push(tube(pts, 0.0042, 5));
    }
    const spots = [];
    const top = (x, z) => {
      // rough height lookup of the visible tops
      const inB = (cx, cz, rx, y) => Math.hypot(x - cx, z - cz) < rx ? y : null;
      return inB(-4.5, 7.8, 2.2, -0.62) ?? inB(7.0, 4.2, 1.2, -0.52) ?? inB(-7.5, -2.6, 1.2, -1.25) ?? null;
    };
    for (let i = 0; i < 520 && spots.length < 70; i++) {
      const x = (r2() - 0.5) * 22, z = r2() * 18 - 6;
      const y = top(x, z);
      if (y !== null) spots.push(M([x, y + 0.006, z], [0, r2() * 6, 0], 0.4 + r2() * 0.9));
    }
    for (let i = 0; i < 90; i++) {
      const a = r2() * 6.28, r = Math.sqrt(r2()) * 5.4;
      spots.push(M([r * Math.cos(a), -2.55, r * Math.sin(a)], [0, r2() * 6, 0], 0.2 + r2() * 0.35));
    }
    for (let k = 0; k < 5; k++) inst(fib[k], m.dust, spots.filter((_, i) => i % 5 === k));
  }

  // ---- velvet cushion
  mesh(xf(lathe([
    [16.1, -9.0], [26.0, -9.0], [28.6, -7.2], [28.8, -5.0], [27.2, -3.4], [24.4, -2.65], [20.5, -2.75], [18.4, -2.55], [17.1, -2.85], [16.15, -3.7], [16.1, -9.0],
  ], 220, { sharp: 60, a0: 70 * DEG, arc: 300 * DEG }), { p: [plateC[0], 0, plateC[1]] }), m.velvet);

  // ------------------------------------------------------------ animation
  // s: { balance, fork, escape (radians), orbit:{...}, earthSpin, earthBlur, moon }
  const rotY = (o, a) => { o.rotation.y = -a; };
  const escape0 = angleOf(POS.E, POS.P) - 31.5 * DEG - 3.9 * DEG + 0.25 * DEG;
  const angles = {};
  function update(s) {
    rotY(balance, s.balance);
    m.hair.uniforms.uBalance.value = s.balance;
    rotY(fork, aPB + s.fork);
    const sE = escape0 + s.escape;
    const s4 = meshSpin(POS.E, POS.F, sE, 8, 96);
    const s3 = meshSpin(POS.F, POS.T, s4, 10, 75);
    const sC = meshSpin(POS.T, POS.C, s3, 10, 80);
    const sB = meshSpin(POS.C, POS.BR, sC, 12, 90);
    const l1 = meshSpin(POS.BR, POS.L1, sB, 90, 15);
    const l2 = meshSpin(POS.L1, POS.L2, l1, 40, 40);
    const l3 = meshSpin(POS.L2, POS.L3, l2, 40, 40);
    const l4 = meshSpin(POS.L3, POS.L4, l3, 40, 40);
    const hb = meshSpin(POS.L4, POS.HUB, l4, 40, 32);
    rotY(escape, sE); rotY(fourth, s4); rotY(third, s3); rotY(centre, sC); rotY(barrel, sB);
    rotY(link1, l1); rotY(link2, l2); rotY(link3, l3); rotY(link4, l4); rotY(hub, hb);
    // ratchet and crown move only with winding
    Object.assign(angles, { sE, s4, s3, sC, sB, l1, l2, l3, l4, hb });
    orrery.update(s);
  }
  return { root, update, orrery, balance, fork, angles, mats: m, stair };
}
