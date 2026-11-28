// WP-E enemy ships: drone / fighter / gunship / cruiser. Same design language as the player (panelled hull, HDR strips, plasma),
// hostile palette (dark hull, red/orange accents, HDR glows that read at 100-800 m). Each kit is cached per (kind, variant) and shares geometry/materials.
// v2 (in-situ pass): steady HDR glows (eyes, muzzles), spark/vent hooks for damage states, cruiser detail (windows, antenna forest, blades, prongs, hull lights).
import * as THREE from 'three';
import { Rng } from '../core/rng.js';
import { loftRings, makeSampler, surfacePlate, ribbon, prep, place, mirrorX, lerp, sampleTableCR, superRing, tubeRings, airfoil } from './loft.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const ACC = [1.0, 0.2, 0.05];
const PLASMA = { hot: [1.0, 0.92, 0.7], mid: [1.0, 0.4, 0.08], edge: [0.7, 0.08, 0.04] };
const TINT = { hull: [1, 1, 1], dark: [0.55, 0.55, 0.6], steel: [0.8, 0.8, 0.85], red: [0.9, 0.4, 0.35] };

function mirrorXRibbon(g) {
  const m = g.clone();
  const p = m.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) p[i] = -p[i];
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  return m;
}

function makeCtx(kind, variant, L, tile) {
  const rng = new Rng(0xe0e0 + variant * 977 + kind.length * 131);
  const c = {
    kind, L, rng, tile, HULL: [], METAL: [], STRIPS: [], boxes: [], jets: [], nav: [], hardpoints: [], engines: [], vents: [], P: new V3(), N: new V3(), T: new V3(),
  };
  c.addH = (g, t) => { c.HULL.push(prep(g, t || TINT.hull)); return g; };
  c.addM = (g, t) => { c.METAL.push(prep(g, t || TINT.dark)); return g; };
  c.addS = (g) => { c.STRIPS.push(g); return g; };
  c.acc = (m = 12) => [ACC[0] * m, ACC[1] * m, ACC[2] * m];
  return c;
}

function fuselage(c, tbl, R, M, o = {}) {
  const rings = [];
  for (let i = 0; i < R; i++) {
    const t = i / (R - 1);
    const [hw, top, bot, cy, nT, nB] = sampleTableCR(tbl, t);
    rings.push(superRing(M, Math.max(hw, 0.015), Math.max(top, 0.015), Math.max(bot, 0.015), cy, Math.max(2, nT), Math.max(2, nB), (t - 0.5) * c.L));
  }
  const belly = [0.55, 0.55, 0.6];
  const g = loftRings(rings, { tint: TINT.hull, tile: c.tile, capEnd: true, ou: 0.2, ov: 0.1, shade: (rf, jf, p, tn) => (jf > 0.53 && jf < 0.97 ? [tn[0] * belly[0], tn[1] * belly[1], tn[2] * belly[2]] : tn) });
  c.addH(g);
  return { geo: g, sm: makeSampler(g), at: (t) => sampleTableCR(tbl, t), z: (t) => (t - 0.5) * c.L };
}

function blade(c, base, dir, len, c0, c1, sweep, th0, th1, o = {}) {
  const d = new V3(...dir).normalize(), zc = new V3(0, 0, 1), tn = new V3().crossVectors(zc, d).normalize();
  const NS = o.ns || 5, MB = o.mb || 14, rg = [];
  for (let i = 0; i < NS; i++) {
    const f = i / (NS - 1), s = f * len, ch = lerp(c0, c1, f), th = lerp(th0, th1, f);
    const ring = [];
    for (const [px, py] of airfoil(MB, th)) ring.push(new V3(...base).addScaledVector(d, s).addScaledVector(zc, sweep * f + px * ch).addScaledVector(tn, py * ch));
    rg.push(ring);
  }
  return loftRings(rg, { tint: o.tint || TINT.hull, capEnd: true, tile: c.tile, ou: o.ou ?? 0.3, ov: o.ov ?? 0.4 });
}

function wingFrom(c, stations, o = {}) {
  const wr = [], MW = o.mw || 14, NS = o.ns || 6;
  for (let i = 0; i < NS; i++) {
    const f = (i / (NS - 1)) * (stations.length - 1), a = Math.min(stations.length - 2, Math.floor(f)), u = f - a;
    const s0 = stations[a], s1 = stations[a + 1], L2 = (q) => lerp(s0[q], s1[q], u);
    const ring = [];
    for (const [px, py] of airfoil(MW, L2(4), 0, 0)) ring.push(new V3(L2(0), L2(1) + py * L2(3), L2(2) + px * L2(3)));
    wr.push(ring);
  }
  const belly = [0.55, 0.55, 0.6];
  return loftRings(wr, { tint: TINT.hull, capEnd: true, tile: c.tile, ou: o.ou ?? 0.4, ov: 0.1, shade: (rf, jf, p, tn) => (jf > 0.5 ? [tn[0] * belly[0], tn[1] * belly[1], tn[2] * belly[2]] : tn) });
}

function nacelle(c, cx, cy, rad, z0, z1, o = {}) {
  const Ln = z1 - z0, nz = o.nz || 10, M = o.M || 14;
  const prof = [[z0, rad * 0.1], [z0 + Ln * 0.08, rad * 0.7], [z0 + Ln * 0.2, rad], [z0 + Ln * 0.75, rad], [z0 + Ln * 0.9, rad * 0.85], [z1, rad * 1.05]];
  const zs = z0 + Ln * 0.78;
  c.addH(loftRings(tubeRings(prof, nz, M, cx, cy, z0, zs), { tint: TINT.hull, tile: c.tile, ou: cx * 0.1 }));
  c.addM(loftRings(tubeRings(prof, 5, M, cx, cy, zs, z1), { tint: TINT.steel, tile: c.tile }));
  const rIn = rad * 0.9;
  c.addM(loftRings(tubeRings([[z1, rIn], [z1 - Ln * 0.1, rIn * 0.6], [z1 - Ln * 0.14, rIn * 0.05]], 4, M, cx, cy), { tint: [0.15, 0.1, 0.1], inward: true, tile: c.tile }));
}

function addJet(c, x, y, z, radius, length) {
  c.jets.push({ pos: [x, y, z - 0.2], dir: [0, 0, 1], radius, length, idx: c.jets.length });
  c.engines.push({ pos: new V3(x, y, z), dir: new V3(0, 0, 1), size: radius * 2 });
}

function ring(c, x, y, z, r, w, col, o = {}) {
  const pts = [], nn = [];
  for (let q = 0; q <= 24; q++) { const a = (q / 24) * TAU; pts.push(new V3(x + Math.cos(a) * r, y + Math.sin(a) * r, z)); nn.push(new V3(0, 0, o.dir || -1)); }
  return c.addS(ribbon(pts, nn, w, col, { offset: 0, speed: o.speed || 0, phase: o.phase || 0 }));
}

function lineOn(c, sm, r0, r1, jf0, jf1, w, col, o = {}) {
  const pts = [], nrm = [], n = 40;
  for (let i = 0; i < n; i++) { const f = i / (n - 1); sm.point(lerp(r0, r1, f), lerp(jf0, jf1, f), c.P, c.N); pts.push(c.P.clone()); nrm.push(c.N.clone()); }
  return ribbon(pts, nrm, w, col, o);
}

function greebles(c, sm, n, rLo, rHi, jLo, jHi, scale) {
  const bx = new V3(), by = new V3(), bz = new V3(), bm = new THREE.Matrix4();
  const tn = [[0.7, 0.72, 0.78], [0.45, 0.47, 0.52], [0.85, 0.86, 0.9], [0.3, 0.32, 0.36]];
  for (let i = 0; i < n; i++) {
    sm.point(c.rng.range(rLo, rHi), c.rng.range(jLo, jHi), c.P, c.N, c.T);
    by.copy(c.N); bz.copy(c.T).addScaledVector(by, -c.T.dot(by)).normalize(); bx.crossVectors(by, bz);
    bm.makeBasis(bx, by, bz);
    const q = new THREE.Quaternion().setFromRotationMatrix(bm);
    const sx = c.rng.range(0.08, 0.4) * scale, sy = c.rng.range(0.03, 0.12) * scale, sz = c.rng.range(0.08, 0.36) * scale;
    c.boxes.push({ p: c.P.clone().addScaledVector(c.N, sy * 0.35), q, s: new V3(sx, sy, sz), c: tn[c.rng.int(0, tn.length - 1)] });
  }
}

// ---- in-situ helpers -----------------------------------------------------------------------------------------------------------------------
/** steady HDR glow billboard (eye / muzzle / bridge): always on, blooms into a readable point at long range */
function addGlow(c, pos, color, size) { c.nav.push({ pos, color, size, period: 0, phase: 0, duty: 1 }); }
/** damage spark: only drawn when the model is damaged / dying (flagged `spark`), short irregular flashes */
function addSpark(c, sm, rf, jf, size, phase) {
  sm.point(rf, jf, c.P, c.N);
  c.nav.push({ pos: [c.P.x + c.N.x * 0.05, c.P.y + c.N.y * 0.05, c.P.z + c.N.z * 0.05], color: [26, 14, 5], size, period: 0.12 + (phase % 7) * 0.041, phase: phase * 0.173, duty: 0.17, spark: true });
}
/** damage vent: a jet that fires out of the hull when the model is damaged (model.js drives its intensity) */
function addVent(c, sm, rf, jf, radius, length) {
  sm.point(rf, jf, c.P, c.N);
  c.vents.push({ pos: [c.P.x + c.N.x * 0.02, c.P.y + c.N.y * 0.02, c.P.z + c.N.z * 0.02], dir: [c.N.x, c.N.y, c.N.z], radius, length });
}
/** rows of tiny lit windows along a hull sampler (scale cue) */
function windows(c, sm, rf0, rf1, step, jfs, color, size, skip = 0.25) {
  const a = new V3(), b = new V3();
  for (const jf of jfs) {
    for (let rf = rf0; rf <= rf1; rf += step) {
      if (c.rng.next() < skip) continue;
      sm.point(rf, jf, c.P, c.N, c.T);
      a.copy(c.P).addScaledVector(c.N, 0.02).addScaledVector(c.T, -size * 0.5); b.copy(c.P).addScaledVector(c.N, 0.02).addScaledVector(c.T, size * 0.5);
      const col = c.rng.next() < 0.14 ? [10, 7, 4] : color;
      c.addS(ribbon([a.clone(), b.clone()], [c.N.clone(), c.N.clone()], size * 0.55, col, { offset: 0, speed: 0 }));
    }
  }
}
/** antenna / mast: thin 4-sided cone standing on the hull along `n` */
function spike(c, p, n, h, r, tint = TINT.dark) {
  const g = new THREE.CylinderGeometry(r * 0.12, r, h, 4, 1);
  g.applyMatrix4(new THREE.Matrix4().compose(p.clone().addScaledVector(n, h * 0.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), n), new V3(1, 1, 1)));
  c.HULL.push(prep(g, tint, [0.03, 0.12]));
}

const SIZE = { drone: 8, fighter: 16, gunship: 40, cruiser: 260 };
function scaleKit(kit, f) {
  if (f === 1) return;
  for (const g of kit.hull) g.scale(f, f, f);
  for (const g of kit.metal) g.scale(f, f, f);
  for (const g of kit.strips) { g.scale(f, f, f); const sa = g.attributes.aS; for (let i = 0; i < sa.count; i++) sa.array[i] *= f; }
  for (const b of kit.boxes) { b.p.multiplyScalar(f); b.s.multiplyScalar(f); }
  for (const j of kit.jets) { j.pos = j.pos.map((v) => v * f); j.radius *= f; j.length *= f; }
  for (const n of kit.nav) { n.pos = n.pos.map((v) => v * f); n.size *= f; }
  for (const v of kit.vents) { v.pos = v.pos.map((x) => x * f); v.radius *= f; v.length *= f; }
  for (const h of kit.hardpoints) h.pos.multiplyScalar(f);
  for (const e of kit.engines) { e.pos.multiplyScalar(f); e.size *= f; }
  kit.cockpitEye.multiplyScalar(f); kit.chaseOffset.multiplyScalar(f);
  kit.L *= f; kit.k *= f; kit.radius *= f; kit.wingTipX *= f; kit.gearHeight *= f;
}

function finish(c, extra = {}) {
  const wingTipX = extra.wingTipX || c.L * 0.3;
  // bake greeble boxes + metal parts into the hull geometry: 1 draw call fewer per enemy
  const bm = new THREE.Matrix4();
  for (const b of c.boxes) {
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.applyMatrix4(bm.compose(b.p, b.q, b.s));
    c.HULL.push(prep(g, b.c, [Math.max(0.05, b.s.x / c.tile), Math.max(0.05, b.s.z / c.tile)]));
  }
  c.boxes = [];
  for (const g of c.METAL) c.HULL.push(g);
  c.METAL = [];
  const kit = {
    tier: 0, kind: c.kind, L: c.L, k: c.L / 26, info: { plasma: PLASMA, shield: [1.6, 0.35, 0.2], name: c.kind }, hull: c.HULL, metal: c.METAL, cock: [], glass: [], strips: c.STRIPS,
    boxes: c.boxes, cyls: [], jets: c.jets, nav: c.nav, hardpoints: c.hardpoints, engines: c.engines, gear: [], rings: [], vents: c.vents,
    cockpitEye: new V3(0, c.L * 0.03, -c.L * 0.2), chaseOffset: new V3(0, c.L * 0.2, c.L * 0.9), gearHeight: c.L * 0.12, wingTipX,
    radius: Math.max(c.L * 0.55, wingTipX * 1.05), accent: ACC, jetCount: c.jets.length, hullColor: 0x6e6266, metalColor: 0x8e7e7a,
    plasmaSegs: extra.plasmaSegs || [8, 5], noRcs: true,
  };
  scaleKit(kit, (SIZE[c.kind] || c.L) / c.L);
  return kit;
}

// ------------------------------------------------------------------------------------------------------------------------ drone (3.4 -> 8 m)
function drone(variant) {
  const L = 3.4, c = makeCtx('drone', variant, L, 1.6);
  const tbl = [[0, 0.02, 0.02, 0.02, 0, 2.4, 2.4], [0.1, 0.4, 0.34, 0.34, 0, 2.4, 2.4], [0.3, 0.62, 0.5, 0.5, 0, 2.4, 2.4], [0.65, 0.58, 0.46, 0.46, 0, 2.6, 2.6], [0.92, 0.36, 0.3, 0.3, 0, 2.6, 2.6], [1, 0.22, 0.2, 0.2, 0, 3, 3]];
  const f = fuselage(c, tbl, 14, 14);
  const nb = 3 + (variant % 2);
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + Math.PI / 2 + variant * 0.3;
    const bl = blade(c, [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.1], [Math.cos(a), Math.sin(a), 0], 1.9, 1.5, 0.5, 1.2, 0.09, 0.04, { ns: 4, mb: 12 });
    c.addH(bl, TINT.dark);
    const pts = [], nn = [];
    for (let q = 0; q <= 6; q++) { const s = 0.4 + (q / 6) * 1.45; pts.push(new V3(Math.cos(a) * s, Math.sin(a) * s, 0.1 + 1.2 * (s - 0.35) / 1.9 - 0.0)); nn.push(new V3(-Math.sin(a), Math.cos(a), 0)); }
    c.addS(ribbon(pts, nn, 0.09, c.acc(18), { offset: 0.06, speed: 1.3, phase: i * 0.3 }));
    addGlow(c, [Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0.1 + 1.2 * 1.85 / 1.9], [26, 6, 2], 0.2);        // blade-tip lamps: a drone reads as a red constellation
  }
  ring(c, 0, 0, -L * 0.5 + 0.35, 0.28, 0.12, c.acc(32), { dir: -1, speed: 0 });
  ring(c, 0, 0, -L * 0.5 + 0.36, 0.12, 0.1, [34, 16, 6], { dir: -1 });
  addGlow(c, [0, 0, -L * 0.5 + 0.12], [40, 8, 2.5], 0.5);                                              // the eye
  c.addS(lineOn(c, f.sm, 0.2, 0.85, 0.25, 0.25, 0.08, c.acc(14), { offset: 0.03, speed: 1 }));
  addJet(c, 0, 0, L * 0.5 + 0.05, 0.2, 2.0);
  c.hardpoints.push({ pos: new V3(0, -0.2, -L * 0.5), dir: new V3(0, 0, -1), type: 'gun' });
  c.nav.push({ pos: [0, 0.5, 0.4], color: [16, 2, 0.5], size: 0.26, period: 0.9, phase: variant * 0.2, duty: 0.2 });
  greebles(c, f.sm, 10, 0.25, 0.85, 0.05, 0.45, 0.35);
  addSpark(c, f.sm, 0.35, 0.3, 0.16, 1); addSpark(c, f.sm, 0.55, 0.7, 0.16, 2); addSpark(c, f.sm, 0.7, 0.1, 0.16, 3);
  addVent(c, f.sm, 0.4, 0.25, 0.11, 1.5); addVent(c, f.sm, 0.6, 0.78, 0.11, 1.5);
  return finish(c, { wingTipX: 1.9, plasmaSegs: [8, 5] });
}

// ------------------------------------------------------------------------------------------------------------------------ fighter (9.5 -> 16 m)
function fighter(variant) {
  const L = 9.5, c = makeCtx('fighter', variant, L, 3.2);
  const tbl = [[0, 0.02, 0.02, 0.02, 0, 2.4, 2.6], [0.06, 0.2, 0.17, 0.12, 0, 2.5, 3], [0.16, 0.42, 0.3, 0.22, 0, 2.8, 3.2], [0.34, 0.66, 0.46, 0.34, 0, 3.2, 3.2], [0.62, 0.9, 0.55, 0.4, 0.02, 3, 3], [0.88, 0.82, 0.5, 0.36, 0.02, 3, 3], [1, 0.6, 0.4, 0.3, 0, 3, 3]];
  const f = fuselage(c, tbl, 26, 18);
  // forward-swept wings
  const sw = 1 + 0.12 * (variant % 3);
  const ws = [[0.6, 0, 0.9, 3.8, 0.075], [2.6 * sw, -0.08, -0.4, 2.7, 0.06], [4.6 * sw, -0.18, -1.8, 1.3, 0.04]];
  const w = wingFrom(c, ws, { ns: 6, mw: 14 });
  c.addH(w); c.addH(mirrorX(w, [0.3, 0.2]));
  const wsm = makeSampler(w);
  const le = lineOn(c, wsm, 0.04, 0.96, 0.5, 0.5, 0.14, c.acc(18), { offset: 0.025, speed: 1.2, taper: 0.5 });
  c.addS(le); c.addS(mirrorXRibbon(le));
  // wing-tip cannons
  for (const s of [1, -1]) {
    const bar = loftRings(tubeRings([[-4.0, 0.05], [-2.2, 0.1], [-1.7, 0.2], [0.2, 0.2]], 6, 10, s * 4.6 * sw, -0.18), { tint: TINT.dark, tile: c.tile });
    c.addM(bar, TINT.dark);
    ring(c, s * 4.6 * sw, -0.18, -3.99, 0.1, 0.08, c.acc(28), { dir: -1 });
    addGlow(c, [s * 4.6 * sw, -0.18, -4.05], [30, 9, 3], 0.32);                                         // muzzle glow
    c.hardpoints.push({ pos: new V3(s * 4.6 * sw, -0.18, -4.0), dir: new V3(0, 0, -1), type: 'gun' });
  }
  // V-tail
  const fin = blade(c, [0.7, 0.3, 2.4], [0.75, 1, 0], 2.2, 2.6, 1.0, 1.4, 0.07, 0.04, { ns: 5, ou: 0.2 });
  c.addH(fin); c.addH(mirrorX(fin, [0.3, 0.3]));
  const fsm2 = makeSampler(fin);
  const fl = lineOn(c, fsm2, 0.03, 0.97, 0.5, 0.5, 0.1, c.acc(16), { offset: 0.03, speed: 1.4, taper: 0.4 });
  c.addS(fl); c.addS(mirrorXRibbon(fl));
  // engines
  for (const s of [1, -1]) {
    nacelle(c, s * 0.95, -0.05, 0.42, 0.9, L * 0.5 + 0.55, { nz: 8, M: 12 });
    addJet(c, s * 0.95, -0.05, L * 0.5 + 0.55, 0.36, 4.2);
  }
  // cockpit slit + glow
  const pts = [], nn = [];
  for (let q = 0; q <= 12; q++) { f.sm.point(0.2 + 0.14 * (q / 12), 0.25, c.P, c.N); pts.push(c.P.clone()); nn.push(c.N.clone()); }
  c.addS(ribbon(pts, nn, 0.2, [20, 4.5, 1.5], { offset: 0.03, speed: 0 }));
  f.sm.point(0.27, 0.25, c.P, c.N); addGlow(c, [c.P.x, c.P.y + 0.12, c.P.z], [24, 5, 1.8], 0.32);
  c.addS(lineOn(c, f.sm, 0.34, 0.92, 0.25, 0.25, 0.09, c.acc(15), { offset: 0.04, speed: 1.2 }));
  c.addS(lineOn(c, f.sm, 0.24, 0.9, 0.02, 0.02, 0.08, c.acc(16), { offset: 0.03, speed: 1 }));
  c.addS(lineOn(c, f.sm, 0.24, 0.9, 0.98, 0.98, 0.08, c.acc(16), { offset: 0.03, speed: 1 }));
  c.nav.push({ pos: [4.6 * sw, -0.1, -1.2], color: [16, 1.6, 0.4], size: 0.34, period: 1.2, phase: 0, duty: 0.2 }, { pos: [-4.6 * sw, -0.1, -1.2], color: [16, 1.6, 0.4], size: 0.34, period: 1.2, phase: 0.4, duty: 0.2 });
  greebles(c, f.sm, 36, 0.2, 0.95, 0.06, 0.45, 0.5);
  for (let i = 0; i < 5; i++) addSpark(c, f.sm, 0.3 + i * 0.13, i % 2 ? 0.2 : 0.75, 0.2, i + 4);
  addVent(c, f.sm, 0.45, 0.25, 0.18, 2.4); addVent(c, f.sm, 0.7, 0.75, 0.18, 2.4); addVent(c, f.sm, 0.6, 0.18, 0.16, 2.0);
  return finish(c, { wingTipX: 4.6 * sw });
}

// ------------------------------------------------------------------------------------------------------------------------ gunship (20 -> 40 m)
function gunship(variant) {
  const L = 20, c = makeCtx('gunship', variant, L, 6);
  const tbl = [[0, 0.04, 0.04, 0.04, 0, 2.6, 2.8], [0.07, 0.9, 0.5, 0.4, 0, 3, 3.2], [0.22, 2.1, 0.95, 0.7, 0, 3.4, 3.4], [0.5, 3.1, 1.25, 0.9, 0.05, 3.2, 3.2], [0.8, 3.3, 1.3, 0.95, 0.05, 3, 3], [1, 2.7, 1.1, 0.85, 0, 3, 3]];
  const f = fuselage(c, tbl, 24, 18);
  // armour plates
  const pl = (r0, r1, j0, j1, h, t) => c.addH(surfacePlate(f.sm, r0, r1, j0, j1, h, { tint: t, nr: 6, nj: 6, ou: c.rng.next(), ov: c.rng.next(), tile: c.tile }));
  for (const jf of [0.2, 0.3]) { pl(0.3, 0.55, jf - 0.05, jf + 0.05, 0.16, TINT.dark); pl(0.58, 0.85, jf - 0.05, jf + 0.05, 0.16, TINT.dark); }
  // side cannon pods
  for (const s of [1, -1]) {
    const px = s * 3.6;
    const pod = loftRings(tubeRings([[-7.5, 0.1], [-6.9, 0.62], [-5.5, 0.8], [2.5, 0.8], [3.2, 0.55]], 12, 14, px, -0.15), { tint: TINT.dark, tile: c.tile });
    c.addH(pod, TINT.dark);
    const bar = loftRings(tubeRings([[-11.6, 0.14], [-10.8, 0.2], [-7.4, 0.26], [-6.8, 0.46]], 8, 10, px, -0.15), { tint: TINT.steel, tile: c.tile });
    c.addM(bar, TINT.steel);
    ring(c, px, -0.15, -11.55, 0.15, 0.1, c.acc(30), { dir: -1 });
    addGlow(c, [px, -0.15, -11.65], [34, 10, 3.5], 0.5);                                                 // cannon muzzle glow
    c.hardpoints.push({ pos: new V3(px, -0.15, -11.6), dir: new V3(0, 0, -1), type: 'gun' });
    const lp = [], ln = [];
    for (let q = 0; q <= 14; q++) { const z = -6.5 + q * 0.6; lp.push(new V3(px + s * 0.0, -0.15 + 0.81, z)); ln.push(new V3(0, 1, 0)); }
    c.addS(ribbon(lp, ln, 0.12, c.acc(18), { offset: 0, speed: 1.3, phase: s * 0.2 }));
  }
  // bridge dome
  const dome = new THREE.SphereGeometry(0.9, 14, 8, 0, TAU, 0, Math.PI / 2); place(dome, [0, 1.3, -2.5], [0, 0, 0], [1.3, 0.8, 1.6]); c.addH(dome, TINT.dark);
  ring(c, 0, 1.55, -3.35, 0.34, 0.14, [26, 5, 1.8], { dir: -1 });
  addGlow(c, [0, 1.7, -3.5], [28, 6, 2], 0.6);
  // engines
  for (const x of [-2.7, -0.95, 0.95, 2.7]) { nacelle(c, x, -0.05, 0.78, L * 0.5 - 4.2, L * 0.5 + 0.7, { nz: 6, M: 12 }); addJet(c, x, -0.05, L * 0.5 + 0.7, 0.66, 7.5); }
  c.addS(lineOn(c, f.sm, 0.16, 0.94, 0.02, 0.02, 0.14, c.acc(18), { offset: 0.04, speed: 1 }));
  c.addS(lineOn(c, f.sm, 0.16, 0.94, 0.98, 0.98, 0.14, c.acc(18), { offset: 0.04, speed: 1 }));
  for (const jf of [0.18, 0.25, 0.32]) c.addS(lineOn(c, f.sm, 0.2, 0.93, jf, jf, jf === 0.25 ? 0.1 : 0.16, c.acc(jf === 0.25 ? 12 : 18), { offset: 0.05, speed: 1.1, phase: jf * 3 }));
  windows(c, f.sm, 0.18, 0.92, 0.02, [0.07, 0.93], [8, 5.5, 3], 0.22, 0.3);                           // scale cue: crew windows
  c.nav.push({ pos: [3.4, 1.0, 5], color: [16, 1.6, 0.4], size: 0.5, period: 1.4, phase: 0, duty: 0.2 }, { pos: [-3.4, 1.0, 5], color: [16, 1.6, 0.4], size: 0.5, period: 1.4, phase: 0.5, duty: 0.2 });
  for (let i = 0; i < 6; i++) { f.sm.point(0.3 + i * 0.1, 0.25, c.P, c.N); const a = c.P.clone(); spike(c, a, c.N.clone(), 0.8 + (i % 3) * 0.5, 0.04); }
  greebles(c, f.sm, 36, 0.15, 0.97, 0.06, 0.46, 0.9);
  for (let i = 0; i < 7; i++) addSpark(c, f.sm, 0.2 + i * 0.1, i % 2 ? 0.22 : 0.7, 0.34, i + 9);
  for (let i = 0; i < 5; i++) addVent(c, f.sm, 0.3 + i * 0.12, i % 2 ? 0.22 : 0.72, 0.36, 4.6);
  return finish(c, { wingTipX: 4.6 });
}

// ------------------------------------------------------------------------------------------------------------------------ cruiser (72 -> 260 m): the hero capital ship
function cruiser(variant) {
  const L = 72, c = makeCtx('cruiser', variant, L, 16);
  const tbl = [[0, 0.08, 0.08, 0.08, 0, 2.6, 2.8], [0.05, 1.4, 0.9, 0.7, 0, 3, 3.2], [0.2, 4.4, 1.9, 1.4, 0, 3.4, 3.4], [0.5, 7.2, 2.9, 1.9, 0, 3.4, 3.4], [0.8, 8.2, 3.2, 2.2, 0.1, 3.2, 3.2], [1, 7.0, 2.9, 2.2, 0.1, 3, 3]];
  const f = fuselage(c, tbl, 30, 20);
  const pl = (r0, r1, j0, j1, h, t) => c.addH(surfacePlate(f.sm, r0, r1, j0, j1, h, { tint: t, nr: 6, nj: 5, ou: c.rng.next(), ov: c.rng.next(), tile: c.tile }));
  for (const jf of [0.17, 0.33]) for (const [r0, r1] of [[0.12, 0.3], [0.32, 0.5], [0.52, 0.72], [0.74, 0.92]]) pl(r0, r1, jf - 0.06, jf + 0.06, 0.4, TINT.dark);
  // stepped bridge tower
  const tower = [];
  for (let i = 0; i < 10; i++) {
    const f2 = i / 9, y = 2.6 + f2 * 8.0, w = lerp(3.0, 1.5, f2), l = lerp(6.0, 3.0, f2), ring2 = [];
    for (let j = 0; j < 14; j++) { const a = (j / 14) * TAU, cx = Math.cos(a), sx = Math.sin(a); ring2.push(new V3(Math.sign(cx) * Math.pow(Math.abs(cx), 0.45) * w, y, 15 + Math.sign(sx) * Math.pow(Math.abs(sx), 0.45) * l)); }
    tower.push(ring2);
  }
  c.addH(loftRings(tower, { tint: TINT.dark, capEnd: true, tile: c.tile, ou: 0.3 }), TINT.dark);
  for (const yy of [8.9, 9.6]) c.addS(ribbon([new V3(-1.1, yy, 12.0), new V3(1.1, yy, 12.0)], [new V3(0, 0, -1), new V3(0, 0, -1)], 0.6, [28, 7, 2.2], { offset: 0, speed: 0 }));
  // tower windows (scale cue): lit slits on both flanks of the bridge
  for (let y = 3.3; y < 10.3; y += 0.62) {
    const f2 = (y - 2.6) / 8.0, w = lerp(3.0, 1.5, f2) + 0.03, l = lerp(6.0, 3.0, f2) * 0.9;
    for (const sx of [-1, 1]) for (let z = 15 - l; z <= 15 + l; z += 0.7) { if (c.rng.next() < 0.32) continue; c.addS(ribbon([new V3(sx * w, y, z - 0.2), new V3(sx * w, y, z + 0.2)], [new V3(sx, 0, 0), new V3(sx, 0, 0)], 0.2, c.rng.next() < 0.15 ? [10, 7, 4] : [8, 5.6, 3.2], { offset: 0, speed: 0 })); }
  }
  // engine bank (huge plumes)
  for (const x of [-9, -3, 3, 9]) { nacelle(c, x, -0.4, 2.1, L * 0.5 - 7.5, L * 0.5 + 1.2, { nz: 4, M: 10 }); addJet(c, x, -0.4, L * 0.5 + 1.2, 1.9, 22); }
  // radiator blades (aft, canted) + side sponson blades: break the dagger silhouette
  for (const [base, dir, len, c0, c1, sw, th0, th1] of [[[3.6, 2.4, 20.5], [0.38, 1, 0], 11.5, 13, 5, 6, 0.05, 0.025], [[7.2, -1.0, 2.5], [1, -0.22, 0], 8.5, 15, 5, 8, 0.05, 0.03]]) {
    const b = blade(c, base, dir, len, c0, c1, sw, th0, th1, { ns: 6, tint: TINT.dark });
    c.addH(b, TINT.dark); c.addH(mirrorX(b, [0.3, 0.2]), TINT.dark);
    const bs = makeSampler(b), e1 = lineOn(c, bs, 0.03, 0.97, 0.5, 0.5, 0.4, c.acc(16), { offset: 0.05, speed: 1, taper: 0.4 });
    c.addS(e1); c.addS(mirrorXRibbon(e1));
  }
  // bow prongs with lamps
  for (const sx of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.08, 0.6, 17, 6, 1); g.rotateX(-Math.PI / 2); g.translate(sx * 2.1, -0.35, -L * 0.5 - 5.5);
    c.HULL.push(prep(g, TINT.dark, [0.05, 0.2]));
    addGlow(c, [sx * 2.1, -0.35, -L * 0.5 - 14], [34, 7, 2.2], 0.7);
  }
  // turret clusters (8): base + body + twin barrels; muzzle rings + glow
  const tp = [[-6, 2.9, -18], [6, 2.9, -18], [-9, 2.5, -4], [9, 2.5, -4], [-7, 3.1, 9], [7, 3.1, 9], [-10, 2.2, 24], [10, 2.2, 24]];
  tp.forEach(([x, y, z]) => {
    c.boxes.push({ p: new V3(x, y, z), q: new THREE.Quaternion(), s: new V3(2.6, 0.9, 2.6), c: [0.4, 0.4, 0.45] });
    c.boxes.push({ p: new V3(x, y + 0.7, z), q: new THREE.Quaternion(), s: new V3(1.6, 0.8, 1.9), c: [0.55, 0.55, 0.6] });
    for (const bxo of [-0.45, 0.45]) c.boxes.push({ p: new V3(x + bxo, y + 0.75, z - 2.2), q: new THREE.Quaternion(), s: new V3(0.24, 0.24, 3.2), c: [0.3, 0.3, 0.35] });
    c.hardpoints.push({ pos: new V3(x, y + 0.75, z - 3.7), dir: new V3(0, 0, -1), type: 'gun' });
    ring(c, x - 0.45, y + 0.75, z - 3.82, 0.22, 0.12, c.acc(22), { dir: -1 });
    ring(c, x + 0.45, y + 0.75, z - 3.82, 0.22, 0.12, c.acc(22), { dir: -1 });
    addGlow(c, [x, y + 0.75, z - 3.95], [30, 8, 3], 0.55);
  });
  // hull light lines, hangar bays and windows
  c.addS(lineOn(c, f.sm, 0.1, 0.96, 0.02, 0.02, 0.5, c.acc(18), { offset: 0.1, speed: 1 }));
  c.addS(lineOn(c, f.sm, 0.1, 0.96, 0.98, 0.98, 0.5, c.acc(18), { offset: 0.1, speed: 1 }));
  c.addS(lineOn(c, f.sm, 0.1, 0.96, 0.08, 0.08, 0.3, c.acc(12), { offset: 0.1, speed: 0.8, phase: 0.3 }));
  c.addS(lineOn(c, f.sm, 0.1, 0.96, 0.92, 0.92, 0.3, c.acc(12), { offset: 0.1, speed: 0.8, phase: 0.3 }));
  for (const jf of [0.0, 1.0]) for (const r of [0.45, 0.58, 0.7]) c.addS(lineOn(c, f.sm, r, r + 0.04, jf, jf, 0.8, [26, 11, 3.2], { offset: 0.12 }));
  for (const jf of [0.13, 0.87]) c.addS(lineOn(c, f.sm, 0.34, 0.44, jf, jf, 2.2, [22, 9, 2.6], { offset: 0.06 }));       // big dorsal hangar glow panels
  windows(c, f.sm, 0.13, 0.94, 0.011, [0.045, 0.062, 0.079, 0.921, 0.938, 0.955], [8, 5.6, 3.2], 0.36, 0.25);
  // antenna forest: ~90 masts along the spine and tower, the tallest ones carry blinking tips
  const tall = [];
  for (let i = 0; i < 80; i++) {
    f.sm.point(c.rng.range(0.1, 0.96), c.rng.range(0.16, 0.36), c.P, c.N);
    const h = c.rng.range(1.0, 5.0) * (i % 9 === 0 ? 1.8 : 1), r = c.rng.range(0.04, 0.09);
    spike(c, c.P.clone(), c.N.clone(), h, r);
    if (h > 5.5) tall.push(c.P.clone().addScaledVector(c.N, h));
  }
  for (let i = 0; i < 10; i++) { const x = c.rng.range(-1.2, 1.2), z = c.rng.range(13.2, 16.8), h = c.rng.range(3, 9); spike(c, new V3(x, 10.5, z), new V3(0, 1, 0), h, 0.07); if (i % 2 === 0) tall.push(new V3(x, 10.5 + h, z)); }
  tall.slice(0, 16).forEach((p, i) => c.nav.push({ pos: [p.x, p.y, p.z], color: [18, 2, 0.6], size: 0.55, period: 1.5 + (i % 5) * 0.25, phase: i * 0.31, duty: 0.14 }));
  // hull blink lights
  for (let i = 0; i < 22; i++) for (const jf of [0.015, 0.985]) { f.sm.point(0.12 + i * 0.04, jf, c.P, c.N); c.nav.push({ pos: [c.P.x + c.N.x * 0.1, c.P.y + c.N.y * 0.1, c.P.z + c.N.z * 0.1], color: i % 3 ? [16, 1.6, 0.5] : [14, 12, 10], size: 0.4, period: 1.7 + (i % 4) * 0.3, phase: (i * 0.13 + (jf > 0.5 ? 0.5 : 0)) % 1, duty: 0.18 }); }
  c.nav.push({ pos: [0, 11.0, 15], color: [24, 3, 1], size: 0.9, period: 1.1, phase: 0.2, duty: 0.12 });
  greebles(c, f.sm, 70, 0.08, 0.98, 0.05, 0.46, 2.6);
  for (let i = 0; i < 14; i++) addSpark(c, f.sm, 0.15 + i * 0.058, i % 2 ? 0.2 : 0.8, 0.8, i + 3);
  for (let i = 0; i < 8; i++) addVent(c, f.sm, 0.2 + i * 0.09, i % 2 ? 0.22 : 0.78, 1.0, 12);
  return finish(c, { wingTipX: 14 });
}

export function buildEnemyKit(kind, variant) {
  switch (kind) {
    case 'drone': return drone(variant);
    case 'gunship': return gunship(variant);
    case 'cruiser': return cruiser(variant);
    default: return fighter(variant);
  }
}
