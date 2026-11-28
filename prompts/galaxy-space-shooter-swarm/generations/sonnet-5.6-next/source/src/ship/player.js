// WP-E player ship generator: 5 tiers from one parametric kit (lofted fuselage/wings/nacelles, canopy, plates, greebles, strips, plasma, gear, rings).
import * as THREE from 'three';
import { Rng } from '../core/rng.js';
import {
  loftRings, makeSampler, surfacePlate, ribbon, prep, place, mirrorX, lerp, sampleTableCR, superRing, tubeRings, airfoil,
} from './loft.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;

export const TIER_INFO = {
  1: { L: 26, name: 'Scout', accent: [0.06, 0.78, 1.0], plasma: { hot: [0.85, 0.95, 1.0], mid: [0.12, 0.55, 1.0], edge: [0.25, 0.1, 0.9] }, shield: [0.2, 0.85, 1.6] },
  2: { L: 29, name: 'Striker', accent: [0.1, 1.0, 0.85], plasma: { hot: [0.8, 1.0, 0.95], mid: [0.1, 0.8, 0.9], edge: [0.1, 0.3, 0.9] }, shield: [0.2, 1.0, 1.3] },
  3: { L: 32, name: 'Vanguard', accent: [0.28, 0.5, 1.0], plasma: { hot: [0.9, 0.9, 1.0], mid: [0.3, 0.45, 1.0], edge: [0.5, 0.1, 1.0] }, shield: [0.35, 0.6, 1.8] },
  4: { L: 36, name: 'Dreadwing', accent: [1.0, 0.62, 0.16], plasma: { hot: [1.0, 0.95, 0.8], mid: [1.0, 0.55, 0.12], edge: [0.8, 0.12, 0.05] }, shield: [1.4, 0.9, 0.4] },
  5: { L: 40, name: 'Ascendant', accent: [1.0, 0.82, 0.42], plasma: { hot: [1.0, 0.97, 0.9], mid: [0.95, 0.6, 1.0], edge: [0.5, 0.15, 1.0] }, shield: [1.0, 0.5, 1.6] },
};

function fuselageTable(tier) {
  const B = [
    [0.00, 0.03, 0.03, 0.03, 0.00, 2.4, 2.6],
    [0.03, 0.28, 0.24, 0.20, 0.02, 2.4, 2.8],
    [0.08, 0.70, 0.46, 0.34, 0.02, 2.5, 3.0],
    [0.15, 1.20, 0.64, 0.50, 0.02, 2.8, 3.3],
    [0.22, 1.55, 0.74, 0.60, 0.00, 4.5, 3.6],
    [0.30, 1.75, 0.76, 0.66, 0.00, 5.0, 3.6],
    [0.38, 1.95, 0.86, 0.72, 0.02, 4.2, 3.4],
    [0.50, 2.20, 1.15, 0.82, 0.04, 3.0, 3.2],
    [0.64, 2.35, 1.25, 0.88, 0.05, 2.8, 3.0],
    [0.78, 2.30, 1.20, 0.86, 0.05, 2.8, 3.0],
    [0.90, 2.00, 1.05, 0.78, 0.04, 2.8, 3.0],
    [1.00, 1.60, 0.90, 0.66, 0.03, 3.0, 3.2],
  ];
  const k = TIER_INFO[tier].L / 26;
  const wk = 1 + (tier - 1) * 0.07, hk = 1 + (tier - 1) * 0.05;
  const hwM = [1, 1, 1.22, 1.42, 1.5][tier - 1], hM = [1, 1, 0.92, 0.86, 0.82][tier - 1];
  if (tier === 3) { B[0] = [0.00, 0.8, 0.3, 0.26, 0, 4, 4]; B[1] = [0.03, 0.95, 0.42, 0.34, 0.02, 3.5, 3.5]; B[2] = [0.08, 1.15, 0.52, 0.4, 0.02, 3, 3.2]; }
  if (tier === 4) { B[0] = [0.00, 0.7, 0.28, 0.24, 0, 4, 4]; B[1] = [0.03, 0.95, 0.4, 0.33, 0.02, 3.5, 3.5]; B[2] = [0.08, 1.2, 0.52, 0.4, 0.02, 3, 3.2]; }
  return B.map(([t, hw, top, bot, cy, a, b]) => [t, hw * k * wk * 0.95 * hwM, top * k * hk * 1.3 * hM, bot * k * hk * 1.25 * hM, cy * k, a, b]);
}

export function buildPlayerKit(tier, seed = 1, livery = {}) {
  const rng = new Rng((seed * 7919 + tier * 104729) >>> 0);
  const info = TIER_INFO[tier];
  const L = info.L, k = L / 26;
  const accent = livery.accent || info.accent;
  const HULL = [], METAL = [], COCK = [], GLASS = [], STRIPS = [], GEAR = [], STABS = [];
  const boxes = [], cyls = [];
  const hardpoints = [], engines = [], jets = [], nav = [];
  const A = (c, m = 9) => [c[0] * m, c[1] * m, c[2] * m];
  const tint = { white: [1, 1, 1], dark: [0.5, 0.52, 0.57], gun: [0.34, 0.36, 0.41], gold: [1.0, 0.74, 0.32], steel: [0.8, 0.82, 0.86], belly: [0.36, 0.38, 0.43] };
  const trim = tier >= 5 ? tint.gold : tint.gun;
  const P = new V3(), N = new V3(), T = new V3();
  const addH = (g, t = null) => { HULL.push(prep(g, t || tint.white)); return g; };
  const addM = (g, t = null) => { METAL.push(prep(g, t || tint.dark)); return g; };
  const addS = (g) => { STRIPS.push(g); return g; };
  const addHM = (g, mirror, t, uvs = [0.3, 0.3], metal = false) => { (metal ? addM : addH)(g, t); if (mirror) (metal ? addM : addH)(mirrorX(g, uvs), t); };

  // ---------------------------------------------------------------------------------------------------------------- fuselage
  const tbl = fuselageTable(tier);
  const rings = [];
  const R = 52, M = 40;
  for (let i = 0; i < R; i++) {
    const t = i / (R - 1);
    const [hw, top, bot, cy, nT, nB] = sampleTableCR(tbl, t);
    rings.push(superRing(M, Math.max(hw, 0.02), Math.max(top, 0.02), Math.max(bot, 0.02), cy, Math.max(2, nT), Math.max(2, nB), (t - 0.5) * L));
  }
  const BELLY = tint.belly;
  const BAND = [[0.3, 0.34, 0.42], [0.2, 0.38, 0.4], [0.22, 0.3, 0.56], [0.42, 0.3, 0.24], [0.26, 0.2, 0.5]][tier - 1];
  const shadeBody = (rf, jf, p, tn) => { if ((jf < 0.075 || jf > 0.925) && rf > 0.22 && rf < 0.96) return [tn[0] * BAND[0], tn[1] * BAND[1], tn[2] * BAND[2]]; const lower = jf > 0.53 && jf < 0.97; return lower ? [tn[0] * BELLY[0], tn[1] * BELLY[1], tn[2] * BELLY[2]] : tn; };
  const fus = loftRings(rings, { tint: tint.white, shade: shadeBody, capEnd: true, capStart: tier === 3 || tier === 4, capTint: [0.3, 0.32, 0.37], ou: 0.13, ov: 0.31 });
  addH(fus);
  const fsm = makeSampler(fus);
  const fusAt = (t) => sampleTableCR(tbl, t); // [hw, top, bot, cy, nT, nB]
  const zAt = (t) => (t - 0.5) * L;

  // ---------------------------------------------------------------------------------------------------------------- generic blade (fin / canard / winglet / pylon)
  // spine from base along dir; ring plane perpendicular to the spine; chord along +Z; thickness along cross(Z, dir)
  const blade = (base, dir, len, c0, c1, sweep, th0, th1, o = {}) => {
    const d = new V3(...dir).normalize(), zc = new V3(0, 0, 1), tn = new V3().crossVectors(zc, d).normalize();
    const NS = o.ns || 8, MB = 24, rg = [];
    for (let i = 0; i < NS; i++) {
      const f = i / (NS - 1), s = f * len, ch = o.chordFn ? o.chordFn(f) : lerp(c0, c1, Math.pow(f, o.pw || 1)), th = lerp(th0, th1, f);
      const prof = airfoil(MB, th);
      const ring = [];
      for (const [px, py] of prof) ring.push(new V3().copy(new V3(...base)).addScaledVector(d, s).addScaledVector(zc, (o.sweepFn ? o.sweepFn(f) : o.sweepCurve ? sweep * f * f : sweep * f) + px * ch).addScaledVector(tn, py * ch));
      rg.push(ring);
    }
    return loftRings(rg, { tint: o.tint || tint.white, capEnd: true, capStart: !!o.capStart, ou: o.ou ?? 0.3, ov: o.ov ?? 0.6, shade: o.shade });
  };

  // ---------------------------------------------------------------------------------------------------------------- wings
  const WS = {
    1: [[1.5, -0.12, -3.8, 12.0, 0.085], [3.6, -0.26, -0.8, 8.6, 0.066], [6.2, -0.48, 1.9, 5.8, 0.052], [8.4, -0.80, 3.8, 3.8, 0.040]],
    3: [[1.5, -0.12, -3.8, 12.0, 0.085], [3.8, -0.35, 0.4, 8.2, 0.062], [6.6, -0.9, 5.0, 5.2, 0.045], [9.4, -1.9, 10.2, 2.6, 0.035]],
    4: [[1.8, -0.1, -5.5, 14.5, 0.09], [4.8, -0.25, -2.0, 10.8, 0.07], [8.0, -0.7, 4.0, 6.8, 0.05], [11.0, -1.5, 10.5, 3.0, 0.035]],
    5: [[1.8, -0.1, -6.5, 16.5, 0.09], [4.8, -0.3, -2.5, 11.5, 0.07], [8.5, -1.0, 4.5, 6.8, 0.05], [12.6, -2.2, 14.5, 3.0, 0.035]],
  };
  const ws = WS[tier] || WS[1];
  const span = tier <= 2 ? 1 + (tier - 1) * 0.12 : 1;
  let finSm = null, hammerSm = null;
  const wing = (stations, o = {}) => {
    const wr = [];
    const MW = 30, NS = o.ns || 14;
    for (let i = 0; i < NS; i++) {
      const f = i / (NS - 1) * (stations.length - 1);
      const a = Math.min(stations.length - 2, Math.floor(f)), u = f - a;
      const s0 = stations[a], s1 = stations[a + 1];
      const L2 = (q) => lerp(s0[q], s1[q], u);
      const x = L2(0) * k * span, y = L2(1) * k, z0 = L2(2) * k, ch = L2(3) * k, th = L2(4);
      const prof = airfoil(MW, th, 0, 0);
      const ring = [];
      for (const [px, py] of prof) ring.push(new V3(x, y + py * ch, z0 + px * ch));
      wr.push(ring);
    }
    return loftRings(wr, { tint: tint.white, capEnd: true, ou: o.ou || 0.4, ov: o.ov || 0.1, shade: (rf, jf, p, tn) => { const lower = jf > 0.5; if (rf > 0.8) return [tn[0] * 0.3, tn[1] * 0.34, tn[2] * 0.42]; if (!lower && rf > 0.4 && rf < 0.49) return [tn[0] * BAND[0], tn[1] * BAND[1], tn[2] * BAND[2]]; return lower ? [tn[0] * BELLY[0], tn[1] * BELLY[1], tn[2] * BELLY[2]] : tn; } });
  };
  const wR = wing(ws);
  const wsm = makeSampler(wR);
  addH(wR); addH(mirrorX(wR, [0.37, 0.21]));
  const wingTipX = ws[3][0] * k * span;
  const wingAt = (x) => { // wing LE z / y / chord at a given |x| (metres)
    const xs = ws.map((s) => s[0] * k * span);
    let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++;
    const u = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])));
    return { y: lerp(ws[i][1], ws[i + 1][1], u) * k, zLE: lerp(ws[i][2], ws[i + 1][2], u) * k, ch: lerp(ws[i][3], ws[i + 1][3], u) * k };
  };

  // winglets (up-canted blades at the tips) - T1/T2 only; T3+ use drooping scythe tips
  if (tier <= 2) {
    const tipY = ws[3][1] * k, tipZ = ws[3][2] * k;
    const wl = blade([wingTipX - 0.1 * k, tipY + 0.05 * k, tipZ + 0.2 * k], [0.28, 1, 0], (1.3 + 0.3 * tier) * k, 3.4 * k, 1.5 * k, 1.8 * k, 0.05, 0.03, { tint: tint.white, ou: 0.7, ov: 0.2 });
    addHM(wl, true, tint.white, [0.2, 0.4]);
  }

  // ---------------------------------------------------------------------------------------------------------------- alien nose: prongs (T3) / hammerhead (T4) / floating lances (T5)
  if (tier === 3) {
    const z0 = zAt(0) + 0.3 * k, z1 = zAt(0) - 5.4 * k, pr = [];
    for (let i = 0; i < 14; i++) {
      const f = i / 13, z = lerp(z0, z1, f), x = (0.78 - 0.32 * f) * k;
      const hw = (0.46 * (1 - f) + 0.035) * k, h = (0.34 * (1 - 0.85 * f) + 0.03) * k;
      const ring = superRing(12, hw, h, h * 0.8, 0, 3, 3, z);
      for (const q of ring) q.x += x;
      pr.push(ring);
    }
    addHM(loftRings(pr, { tint: tint.white, capEnd: true, ou: 0.3, ov: 0.2 }), true, tint.white, [0.3, 0.2]);
    const tipX = (0.78 - 0.32) * k, arc = [], an = [];
    for (let q = 0; q <= 28; q++) { const f = q / 28; arc.push(new V3(lerp(-tipX, tipX, f), 0.02 * k, z1 + Math.sin(Math.PI * f) * 1.0 * k)); an.push(new V3(0, 1, 0)); }
    addS(ribbon(arc, an, 0.07 * k, A([1, 0.95, 0.9], 12), { offset: 0, speed: 2.0 }));
    const ip = [], ipn = [];
    for (let q = 0; q <= 16; q++) { const f = q / 16; ip.push(new V3((0.78 - 0.32 * f) * k - (0.46 * (1 - f) + 0.035) * k, 0.0, lerp(z0, z1, f))); ipn.push(new V3(-1, 0, 0)); }
    const ib = ribbon(ip, ipn, 0.06 * k, A(accent, 12), { offset: 0.01 * k, speed: 1.4 });
    addS(ib); addS(mirrorXRibbon(ib));
  }
  if (tier === 4) {
    const hz = zAt(0.035), hw2 = 3.9 * k;
    const ham = blade([-hw2, 0.0, hz], [1, 0, 0], hw2 * 2, 3.6 * k, 3.6 * k, 0, 0.055, 0.055, { ns: 15, capStart: true, sweepFn: (f) => 3.6 * k * Math.pow(2 * f - 1, 2), chordFn: (f) => (3.8 - 2.2 * Math.pow(2 * f - 1, 2)) * k, ou: 0.6, ov: 0.2, shade: (rf, jf, p, tn) => (Math.abs(rf - 0.5) > 0.38 ? [0.28, 0.3, 0.38] : tn) });
    addH(ham);
    hammerSm = makeSampler(ham);
  }
  if (tier === 5) {
    for (const [sx, len] of [[1, 10.5], [-1, 7.2]]) {
      const lx = sx * 3.3 * k, ly = 0.35 * k, zs = zAt(0.2), ze = zs - len * k;
      const prof = [[ze, 0.012 * k], [ze + 0.8 * k, 0.1 * k], [ze + 0.45 * len * k, 0.17 * k], [zs - 1.4 * k, 0.22 * k], [zs - 0.4 * k, 0.12 * k], [zs, 0.05 * k]];
      addH(loftRings(tubeRings(prof, 18, 12, lx, ly), { tint: tint.white, ou: 0.3, ov: 0.1 }), tint.white);
      for (const f of [0.35, 0.6, 0.8]) {
        const z = lerp(ze, zs, f), pts = [], nn = [];
        const rr = sampleTableCR(prof, z)[0] + 0.01 * k;
        for (let q = 0; q <= 24; q++) { const a = (q / 24) * TAU; pts.push(new V3(lx + Math.cos(a) * rr, ly + Math.sin(a) * rr, z)); nn.push(new V3(Math.cos(a), Math.sin(a), 0)); }
        addS(ribbon(pts, nn, 0.12 * k, A([0.85, 0.4, 1.0], 12), { offset: 0, speed: 1.2, phase: f }));
      }
      addS(ribbon([new V3(0, 0.05 * k, zAt(0) + 0.6 * k), new V3(lx, ly, ze + 0.6 * k)], [new V3(0, 1, 0), new V3(0, 1, 0)], 0.05 * k, A([1, 0.9, 1], 10), { offset: 0, speed: 1.8 }));
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- nacelles / engines
  const nacelle = (cx, cy, rad, z0, z1) => {
    const Ln = z1 - z0;
    const prof = [
      [z0, rad * 0.06], [z0 + Ln * 0.035, rad * 0.5], [z0 + Ln * 0.10, rad * 0.86], [z0 + Ln * 0.2, rad * 1.0], [z0 + Ln * 0.62, rad * 1.0],
      [z0 + Ln * 0.78, rad * 0.93], [z0 + Ln * 0.86, rad * 0.97], [z0 + Ln * 0.88, rad * 1.07], [z0 + Ln * 0.93, rad * 1.07], [z0 + Ln * 0.95, rad * 0.98], [z1, rad * 1.04],
    ];
    const zSplit = z0 + Ln * 0.79;
    const body = loftRings(tubeRings(prof, 22, 28, cx, cy, z0, zSplit), { tint: tint.white, ou: 0.2 + cx * 0.1, ov: 0.6, shade: (rf, jf, p, tn) => ((rf > 0.46 && rf < 0.56) || rf < 0.1 ? [tn[0] * BAND[0], tn[1] * BAND[1], tn[2] * BAND[2]] : (jf > 0.55 && jf < 0.95 ? [tn[0] * BELLY[0], tn[1] * BELLY[1], tn[2] * BELLY[2]] : tn)) });
    const noz = loftRings(tubeRings(prof, 8, 28, cx, cy, zSplit, z1), { tint: tint.dark, ou: 0.6, ov: 0.2 });
    const rIn = rad * 0.93;
    const inner = [[z1, rIn], [z1 - Ln * 0.04, rIn * 0.9], [z1 - Ln * 0.10, rIn * 0.66], [z1 - Ln * 0.14, rIn * 0.5], [z1 - Ln * 0.145, rIn * 0.04]];
    const liner = loftRings(tubeRings(inner, 6, 28, cx, cy), { tint: [0.16, 0.16, 0.18], inward: true, ou: 0.3, ov: 0.3 });
    return { body, noz, liner };
  };
  const engineRings = [];
  let jetIdx = 0;
  const addEngine = (cx, cy, rad, z0, z1, mir, len) => {
    const n = nacelle(cx, cy, rad, z0, z1);
    addH(n.body); addM(n.noz, tint.steel); addM(n.liner, [0.2, 0.2, 0.22]);
    if (mir) { addH(mirrorX(n.body, [0.3, 0.3])); addM(mirrorX(n.noz), tint.steel); addM(mirrorX(n.liner), [0.2, 0.2, 0.22]); }
    const sides = mir ? [1, -1] : [1];
    for (const s of sides) {
      jets.push({ pos: [s * cx, cy, z1 - 0.35 * k], dir: [0, 0, 1], radius: rad * 0.82, length: len, idx: jetIdx++ });
      engines.push({ pos: new V3(s * cx, cy, z1), dir: new V3(0, 0, 1), size: rad * 2 });
      engineRings.push({ cx: s * cx, cy, rad, z0, z1 });
    }
  };
  const mainR = [1.2, 1.25, 1.35, 1.45, 1.55][tier - 1] * k;
  const mainX = [3.1, 3.2, 4.1, 4.9, 5.4][tier - 1] * k;
  const nacLen = L * 0.46, nacZ1 = L * 0.5 + 0.9 * k;
  addEngine(mainX, -0.3 * k, mainR, nacZ1 - nacLen, nacZ1, true, 10 * k);
  { // centre engine
    const rc = (0.62 + 0.06 * tier) * k, cz1 = L * 0.5 + 0.55 * k, cLen = L * 0.2;
    const c = nacelle(0, 0.05 * k, rc, cz1 - cLen, cz1);
    addH(c.body); addM(c.noz, tint.steel); addM(c.liner, [0.2, 0.2, 0.22]);
    jets.push({ pos: [0, 0.05 * k, cz1 - 0.3 * k], dir: [0, 0, 1], radius: rc * 0.8, length: 8 * k, idx: jetIdx++ });
    engines.push({ pos: new V3(0, 0.05 * k, cz1), dir: new V3(0, 0, 1), size: rc * 2 });
    engineRings.push({ cx: 0, cy: 0.05 * k, rad: rc, z0: cz1 - cLen, z1: cz1, small: true });
  }
  if (tier >= 4) { // outboard wing engines
    const ox = 6.4 * k * span, wa = wingAt(ox), orad = (tier === 4 ? 0.62 : 0.7) * k, oz1 = wa.zLE + wa.ch + 0.8 * k;
    addEngine(ox, wa.y - 0.05 * k, orad, oz1 - 6.5 * k, oz1, true, 6.5 * k);
  }

  // ---------------------------------------------------------------------------------------------------------------- dorsal spine, fins, canards, pods, sponsons
  if (tier <= 3) {
    const sr = [];
    const nSp = 18;
    for (let i = 0; i < nSp; i++) {
      const t = lerp(0.36, 0.97, i / (nSp - 1)), f = i / (nSp - 1);
      const env = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.8)), 0.6);
      const [hw, top, , cy] = fusAt(t);
      const baseY = top + cy;
      const h = (0.14 + 0.7 * env * (0.7 + 0.3 * f)) * k;
      sr.push(superRing(20, Math.max(0.05, hw * 0.26 * (0.5 + 0.5 * env)), h, 0.5 * k, baseY - 0.2 * k, 2.6, 3, zAt(t)));
    }
    addH(loftRings(sr, { tint: [0.3, 0.32, 0.36], capEnd: true, ou: 0.5, ov: 0.5 }));
  }
  if (tier <= 2) { // twin tail fins (T1/T2 only)
    const fh = (2.3 + 0.55 * tier) * k;
    const fin = blade([1.3 * k, 1.1 * k, 5.4 * k], [0.2, 1, 0], fh, 6.6 * k, 2.6 * k, 3.4 * k, 0.07, 0.035, { ou: 0.2, ov: 0.7, ns: 9, shade: (rf, jf, p, tn) => (rf > 0.72 ? [0.3, 0.33, 0.4] : tn) });
    addHM(fin, true, tint.white, [0.27, 0.11]);
    // fin light blade
    const fp = [], fnn = [];
    for (let i = 0; i <= 12; i++) { const f = i / 12; const s = f * fh, ch = lerp(6.6, 2.6, f) * k; const d = new V3(0.2, 1, 0).normalize(); const q = new V3(1.3 * k, 1.1 * k, 5.4 * k).addScaledVector(d, s).add(new V3(0, 0, 3.4 * k * f - 0.0)); q.x += 0.0; fp.push(q); fnn.push(new V3(1, 0, 0)); }
    const fl = ribbon(fp.map((q) => q.clone().add(new V3(0.0, 0, -0.0))), fnn, 0.1 * k, A(accent, 8), { offset: 0.17 * k, speed: 1.3, phase: 0.1 });
    addS(fl); addS(mirrorXRibbon(fl));
  }
  if (tier >= 3) { // canted razor blades (T3) / swept stabilisers (T4, T5): no vertical tail fins
    const dirs = { 3: [1.7, 1, 0], 4: [1.0, 0.45, 0], 5: [1.0, 0.36, 0] }[tier];
    const flen = { 3: 4.4, 4: 6.4, 5: 8.4 }[tier] * k;
    const fbase = [(1.6 + (tier - 3) * 0.9) * k, (tier === 3 ? 0.55 : 0.35) * k, L * 0.5 - 8.8 * k];
    const fin = blade(fbase, dirs, flen, 7.2 * k, 1.8 * k, (5.2 + (tier - 3) * 1.6) * k, 0.05, 0.03, { ou: 0.2, ov: 0.7, ns: 10, shade: (rf, jf, p, tn) => (rf > 0.55 ? [0.28, 0.3, 0.38] : tn) });
    if (tier >= 4) { // magnetic stabilisers: separate pivoting blades that unfold on boost (model animates them)
      const g1 = fin.clone(); g1.translate(-fbase[0], -fbase[1], -fbase[2]);
      const g2 = mirrorX(fin, [0.27, 0.11]); g2.translate(fbase[0], -fbase[1], -fbase[2]);
      STABS.push({ pivot: [fbase[0], fbase[1], fbase[2]], side: 1, geo: g1 }, { pivot: [-fbase[0], fbase[1], fbase[2]], side: -1, geo: g2 });
    } else {
      addHM(fin, true, tint.white, [0.27, 0.11]);
      finSm = makeSampler(fin);
    }
  }
  if (false) { // (canards removed - prongs / hammerhead / lances define the nose instead)
    const cn = blade([1.25 * k, 0.05 * k, zAt(0.19)], [1, -0.08, 0], (2.4 + 0.35 * tier) * k, 3.4 * k, 1.2 * k, 1.8 * k, 0.055, 0.03, { ou: 0.8, ov: 0.2 });
    addHM(cn, true, tint.white, [0.2, 0.5]);
    const tp = [], tnn = [];
    for (let i = 0; i <= 10; i++) { const f = i / 10; tp.push(new V3(1.25 * k + f * (2.4 + 0.35 * tier) * k, 0.05 * k - 0.08 * f * (2.4 + 0.35 * tier) * k + 0.03 * k, zAt(0.19) + 1.8 * k * f)); tnn.push(new V3(0, 1, 0)); }
    const cl = ribbon(tp, tnn, 0.07 * k, A(accent, 10), { offset: 0.02 * k, speed: 1.1 });
    addS(cl); addS(mirrorXRibbon(cl));
  }
  if (tier >= 2) { // wing-mounted weapon pods with barrels
    const px = (tier === 2 ? 4.4 : 4.9) * k * span, wa = wingAt(px), pr = (0.3 + 0.03 * tier) * k;
    const pz0 = wa.zLE - 1.6 * k, pz1 = wa.zLE + 4.6 * k, py = wa.y - 0.35 * k;
    const prof = [[pz0, pr * 0.1], [pz0 + 0.4 * k, pr * 0.7], [pz0 + 1.2 * k, pr], [pz1 - 1.2 * k, pr], [pz1, pr * 0.55]];
    const pod = loftRings(tubeRings(prof, 20, 20, px, py), { tint: tint.dark, ou: 0.5, ov: 0.1 });
    addHM(pod, true, tint.dark, [0.2, 0.2], true);
    const bar = loftRings(tubeRings([[pz0 - 1.8 * k, pr * 0.16], [pz0 - 0.2 * k, pr * 0.2], [pz0 + 0.6 * k, pr * 0.34]], 8, 12, px, py), { tint: tint.steel });
    if (tier <= 2) addHM(bar, true, tint.steel, [0.1, 0.1], true);
    const mz = tier <= 2 ? pz0 - 1.78 * k : pz0 - 0.1 * k;
    hardpoints.push({ pos: new V3(px, py, mz), dir: new V3(0, 0, -1), type: 'gun' }, { pos: new V3(-px, py, mz), dir: new V3(0, 0, -1), type: 'gun' });
    const mp = [], mn = [];
    for (let q = 0; q <= 24; q++) { const a = (q / 24) * TAU; mp.push(new V3(px + Math.cos(a) * (pr * (tier <= 2 ? 0.42 : 0.5)), py + Math.sin(a) * (pr * (tier <= 2 ? 0.42 : 0.5)), mz - 0.02 * k)); mn.push(new V3(0, 0, -1)); }
    const mr = ribbon(mp, mn, 0.05 * k, A(accent, 14), { offset: 0, speed: 0 });
    addS(mr); addS(mirrorXRibbon(mr));
  }
  if (tier >= 4) { // armoured sponsons along the flanks
    const sr = [];
    for (let i = 0; i < 24; i++) {
      const f = i / 23, t = lerp(0.28, 0.62, f), env = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.85)), 0.7);
      const [hw, top, bot, cy] = fusAt(t);
      const ring = superRing(24, 0.34 * k * (0.2 + 0.8 * env), 0.42 * k * (0.2 + 0.8 * env), 0.5 * k * (0.2 + 0.8 * env), cy - 0.1 * k, 3, 3.2, zAt(t));
      for (const q of ring) q.x += hw + 0.05 * k;
      sr.push(ring);
    }
    const sp = loftRings(sr, { tint: tint.dark, capEnd: true, ou: 0.4, ov: 0.2 });
    addHM(sp, true, trim, [0.3, 0.2]);
  }

  // ---------------------------------------------------------------------------------------------------------------- canopy (glass) + frame + cockpit
  const cT0 = 0.15, cT1 = 0.40;
  {
    const cr = [];
    const NC = 26, MC = 26;
    for (let i = 0; i < NC; i++) {
      const f = i / (NC - 1);
      const t = lerp(cT0, cT1, f);
      const [hw, top, , cy] = fusAt(t);
      const env = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(f, 0.78))), 0.62);
      const base = (top + cy) * 0.8;
      const a = Math.min(hw * 0.8, (1.05 + 0.1 * tier) * k) * env + 0.02, b = (0.75 + 0.85 * env) * k;
      const ring = [];
      for (let j = 0; j < MC; j++) { const ph = (j / (MC - 1)) * Math.PI; ring.push(new V3(Math.cos(ph) * a, base + Math.sin(ph) * b, zAt(t))); }
      cr.push(ring);
    }
    const gl = loftRings(cr, { closed: false, tint: [1, 1, 1] });
    const nn = gl.attributes.normal.array, W = gl.userData.grid.W, mid = (Math.floor(NC / 2) * W + Math.floor(W / 2)) * 3;
    if (nn[mid + 1] < 0) { const ix = gl.index.array; for (let q = 0; q < ix.length; q += 3) { const tmp = ix[q + 1]; ix[q + 1] = ix[q + 2]; ix[q + 2] = tmp; } gl.index.needsUpdate = true; gl.computeVertexNormals(); }
    GLASS.push(prep(gl));
    const csm = makeSampler(gl);
    const rib = (rf) => {
      const pts = [];
      for (let q = 0; q <= 16; q++) { csm.point(rf, q / 16, P, N); pts.push(P.clone().addScaledVector(N, 0.018 * k)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045 * k, 6, false);
    };
    for (const rf of [0.12, 0.36, 0.62, 0.86]) addM(rib(rf), tint.gun);
    const spine = [];
    for (let q = 0; q <= 14; q++) { csm.point(q / 14, 0.5, P, N); spine.push(P.clone().addScaledVector(N, 0.018 * k)); }
    addM(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine), 30, 0.05 * k, 6, false), tint.gun);
    for (const jf of [0.0, 1.0]) { const pts = []; for (let q = 0; q <= 14; q++) { csm.point(q / 14, jf, P, N); pts.push(P.clone()); } addM(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.075 * k, 6, false), tint.steel); }
  }
  {
    const [, topS, , cyS] = fusAt(0.27);
    const deck = (topS + cyS) * 0.98;
    const zs = zAt(0.275);
    // rounded, organic interior (capsule pills instead of boxes): seat, back, headrest, consoles, dash, pilot with arms
    const CI = [0.09, 0.1, 0.13];
    const capsule = (r, len, pos, rot, scl, tn) => { const g = new THREE.CapsuleGeometry(r, len, 3, 8); place(g, pos, rot, scl); COCK.push(prep(g, tn, [0.3, 0.3])); return g; };
    const capsuleBetween = (r, a, b, tn) => {
      const d = new V3().subVectors(b, a), len = Math.max(0.01, d.length() - 2 * r), mid = new V3().addVectors(a, b).multiplyScalar(0.5);
      const g = new THREE.CapsuleGeometry(r, len, 3, 8);
      g.applyMatrix4(new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1)));
      COCK.push(prep(g, tn, [0.3, 0.3]));
    };
    capsule(0.15 * k, 0.5 * k, [0, deck + 0.14 * k, zs + 0.25 * k], [Math.PI / 2, 0, 0], [2.0, 1, 0.7], CI);
    capsule(0.1 * k, 0.55 * k, [0, deck + 0.52 * k, zs + 0.7 * k], [-0.2, 0, 0], [3.2, 1, 0.75], CI);
    capsule(0.06 * k, 0.1 * k, [0, deck + 1.0 * k, zs + 0.76 * k], [-0.2, 0, 0], [3.0, 1, 1], [0.14, 0.15, 0.18]);
    const [, topD, , cyD] = fusAt(0.185);
    capsule(0.08 * k, 1.5 * k, [0, (topD + cyD) * 0.98 + 0.16 * k, zAt(0.18)], [0.35, 0, Math.PI / 2], [1, 1, 3.4], [0.07, 0.08, 0.1]);
    for (const sx of [-1, 1]) capsule(0.13 * k, 1.2 * k, [sx * 0.95 * k, deck + 0.2 * k, zs + 0.1 * k], [Math.PI / 2, 0, sx * 0.15], [1.1, 1, 0.9], CI);
    const helm = new THREE.SphereGeometry(0.2 * k, 16, 12); place(helm, [0, deck + 0.8 * k, zs + 0.5 * k]); COCK.push(prep(helm, [0.7, 0.72, 0.78], [0.2, 0.2]));
    { // visor, shoulders, console lights, holographic arcs
      const vp = [], vnn = [];
      for (let q = 0; q <= 12; q++) { const a = -0.9 + (q / 12) * 1.8; vp.push(new V3(Math.sin(a) * 0.19 * k, deck + 0.82 * k, zs + 0.5 * k - Math.cos(a) * 0.19 * k)); vnn.push(new V3(Math.sin(a), 0, -Math.cos(a))); }
      addS(ribbon(vp, vnn, 0.07 * k, A(accent, 4), { offset: 0.01 * k, speed: 0 }));
      for (const sx of [-1, 1]) for (let q = 0; q < 6; q++) { const zc = zs - 0.55 * k + q * 0.22 * k; addS(ribbon([new V3(sx * 0.95 * k, deck + 0.35 * k, zc), new V3(sx * 0.95 * k, deck + 0.35 * k, zc + 0.12 * k)], [new V3(0, 1, 0), new V3(0, 1, 0)], 0.06 * k, A(q % 2 ? [0.2, 1, 0.8] : [1, 0.6, 0.2], 3.0), { offset: 0.005 * k, speed: 0 })); }
      for (const r of [0.55, 0.8]) { const hp = [], hn = []; for (let q = 0; q <= 20; q++) { const a = (q / 20) * Math.PI; hp.push(new V3(Math.cos(a) * r * k, deck + 0.72 * k + Math.sin(a) * r * 0.45 * k, zAt(0.2))); hn.push(new V3(0, 0, 1)); } addS(ribbon(hp, hn, 0.025 * k, A(accent, 5), { offset: 0, speed: 1.5, phase: r })); }
    }
    capsule(0.2 * k, 0.3 * k, [0, deck + 0.45 * k, zs + 0.58 * k], [-0.2, 0, 0], [1.25, 1, 0.8], [0.22, 0.24, 0.3]);
    for (const sx of [-1, 1]) { // pilot arms reaching for the console
      capsuleBetween(0.06 * k, new V3(sx * 0.3 * k, deck + 0.6 * k, zs + 0.55 * k), new V3(sx * 0.62 * k, deck + 0.36 * k, zs + 0.02 * k), [0.2, 0.22, 0.28]);
      const sp = new THREE.SphereGeometry(0.095 * k, 10, 8); place(sp, [sx * 0.3 * k, deck + 0.62 * k, zs + 0.55 * k]); COCK.push(prep(sp, [0.26, 0.28, 0.34], [0.3, 0.3]));
    }
    const sc = (cx, cy, cz, w, h, col, rx) => {
      const c = new V3(cx, cy, cz), nrm = new V3(0, Math.cos(rx), -Math.sin(rx)), up = new V3(0, Math.sin(rx), Math.cos(rx));
      addS(ribbon([c.clone().addScaledVector(up, -h / 2), c.clone().addScaledVector(up, h / 2)], [nrm, nrm], w, col, { offset: 0, speed: 0 }));
    };
    const dz = zAt(0.18), dy = (topD + cyD) * 0.98 + 0.16 * k + 0.07 * k;
    sc(0, dy, dz, 0.5 * k, 0.5 * k, A(accent, 3.2), 0.35);
    sc(-0.58 * k, dy, dz + 0.02, 0.4 * k, 0.36 * k, A([1.0, 0.55, 0.2], 2.4), 0.35);
    sc(0.58 * k, dy, dz + 0.02, 0.4 * k, 0.36 * k, A([0.6, 1.0, 0.7], 2.4), 0.35);
  }

  if (tier >= 4) { // translucent dorsal spine with an exposed, pulsing reactor core
    const gt0 = 0.5, gt1 = 0.86, gr = [];
    for (let i = 0; i < 20; i++) {
      const f = i / 19, t = lerp(gt0, gt1, f), [hw, top, , cy] = fusAt(t);
      const env = Math.pow(Math.max(0, Math.sin(Math.PI * f)), 0.7), base = (top + cy) * 0.93;
      const a = Math.min(hw * 0.4, 1.6 * k) * env + 0.02, b = (0.12 + 1.5 * env) * k, ring = [];
      for (let j = 0; j < 22; j++) { const ph = (j / 21) * Math.PI; ring.push(new V3(Math.cos(ph) * a, base + Math.sin(ph) * b, zAt(t))); }
      gr.push(ring);
    }
    const gs = loftRings(gr, { closed: false, tint: [1, 1, 1] });
    { const nn2 = gs.attributes.normal.array, W2 = gs.userData.grid.W, m2 = (10 * W2 + Math.floor(W2 / 2)) * 3; if (nn2[m2 + 1] < 0) { const ix = gs.index.array; for (let q = 0; q < ix.length; q += 3) { const tmp = ix[q + 1]; ix[q + 1] = ix[q + 2]; ix[q + 2] = tmp; } gs.index.needsUpdate = true; gs.computeVertexNormals(); } }
    GLASS.push(prep(gs));
    const gsm = makeSampler(gs);
    for (const rf of [0.18, 0.5, 0.82]) { const pts = []; for (let q = 0; q <= 14; q++) { gsm.point(rf, q / 14, P, N); pts.push(P.clone().addScaledVector(N, 0.015 * k)); } addM(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.04 * k, 6, false), trim); }
    const tc = lerp(gt0, gt1, 0.5), [, topc, , cyc] = fusAt(tc), yc = (topc + cyc) * 0.93 + 0.55 * k, zc = zAt(tc);
    const mkCore = (r, h, col, speed) => {
      const cg = new THREE.CylinderGeometry(r, r, h, 20, 12, true); cg.translate(0, yc, zc);
      const n = cg.attributes.position.count, cc = [], ss = [], ee = [], pp = [];
      for (let q = 0; q < n; q++) { cc.push(col[0], col[1], col[2]); ss.push(cg.attributes.position.getY(q)); ee.push(0); pp.push(speed, 0.2); }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', cg.attributes.position);
      g2.setAttribute('aCol', new THREE.Float32BufferAttribute(cc, 3)); g2.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1)); g2.setAttribute('aE', new THREE.Float32BufferAttribute(ee, 1)); g2.setAttribute('aP', new THREE.Float32BufferAttribute(pp, 2));
      g2.setIndex(cg.index); return g2;
    };
    const coreCol = tier === 5 ? [0.95, 0.35, 1.0] : accent;
    addS(mkCore(0.44 * k, 1.5 * k, A(coreCol, 10), 1.4));
    addS(mkCore(0.18 * k, 1.7 * k, A([1, 0.97, 0.9], 24), 0.6));
    for (const dy of [-0.55, 0, 0.55]) { const pts = [], nn = []; for (let q = 0; q <= 24; q++) { const a = (q / 24) * TAU; pts.push(new V3(Math.cos(a) * 0.6 * k, yc + dy * k, zc + Math.sin(a) * 0.6 * k)); nn.push(new V3(Math.cos(a), 0, Math.sin(a))); } addS(ribbon(pts, nn, 0.06 * k, A([1, 0.95, 0.9], 14), { offset: 0, speed: 1.6, phase: dy })); }
  }

  // ---------------------------------------------------------------------------------------------------------------- armour plates
  const plate = (sm, r0, r1, j0, j1, h, tn, o = {}) => addH(surfacePlate(sm, r0, r1, j0, j1, h * k, { tint: tn, nr: o.nr || 8, nj: o.nj || 6, ou: rng.next(), ov: rng.next(), bevel: 0.15 }));
  for (const jf of [0.2, 0.3]) { plate(fsm, 0.45, 0.62, jf - 0.045, jf + 0.045, 0.09, trim); plate(fsm, 0.64, 0.8, jf - 0.045, jf + 0.045, 0.09, tint.dark); }
  for (const jf of [0.04, 0.96]) { plate(fsm, 0.3, 0.5, jf - 0.05, jf + 0.05, 0.08, trim); plate(fsm, 0.55, 0.78, jf - 0.05, jf + 0.05, 0.08, trim); }
  plate(fsm, 0.04, 0.14, 0.16, 0.34, 0.07, trim, { nr: 5 });
  for (const [r0, r1, j0, j1] of [[0.08, 0.34, 0.12, 0.38], [0.4, 0.62, 0.15, 0.4], [0.1, 0.4, 0.62, 0.88]]) plate(wsm, r0, r1, j0, j1, 0.07, tint.dark);
  const bx = new V3(), by = new V3(), bz = new V3(), bm = new THREE.Matrix4();
  const cluster = (sm, nClusters, rLo, rHi, jLo, jHi, per, scale, tn) => {
    for (let c = 0; c < nClusters; c++) {
      const rc = rng.range(rLo, rHi), jc = rng.range(jLo, jHi);
      const n = rng.int(per[0], per[1]);
      for (let i = 0; i < n; i++) {
        sm.point(rc + rng.range(-0.014, 0.014), jc + rng.range(-0.012, 0.012), P, N, T);
        by.copy(N); bz.copy(T).addScaledVector(by, -T.dot(by)).normalize(); bx.crossVectors(by, bz);
        const sx = rng.range(0.06, 0.4) * scale * k, sy = rng.range(0.025, 0.1) * scale * k, sz = rng.range(0.06, 0.34) * scale * k;
        bm.makeBasis(bx, by, bz);
        const q = new THREE.Quaternion().setFromRotationMatrix(bm);
        boxes.push({ p: P.clone().addScaledVector(N, sy * 0.35), q, s: new V3(sx, sy, sz), c: tn[rng.int(0, tn.length - 1)] });
      }
    }
  };
  const gtint = [[0.82, 0.84, 0.88], [0.62, 0.64, 0.7], [0.92, 0.94, 0.96], [0.72, 0.74, 0.8], [0.45, 0.47, 0.52]];
  cluster(fsm, 18 + tier * 5, 0.2, 0.96, 0.07, 0.44, [4, 8], 1, gtint);
  cluster(fsm, 8 + tier * 3, 0.2, 0.96, 0.56, 0.93, [3, 6], 1, gtint);
  cluster(wsm, 14 + tier * 4, 0.05, 0.92, 0.06, 0.42, [4, 7], 1, gtint);

  // ---------------------------------------------------------------------------------------------------------------- emissive strips
  const acc = A(accent, 8.5);
  const lineS = (sm, r0, r1, jf0, jf1, width, col, o = {}) => {
    const pts = [], nrm = [], n = 48;
    for (let i = 0; i < n; i++) { const f = i / (n - 1); sm.point(lerp(r0, r1, f), lerp(jf0, jf1, f), P, N); pts.push(P.clone()); nrm.push(N.clone()); }
    return ribbon(pts, nrm, width, col, o);
  };
  for (const jf of [0.02, 0.98]) addS(lineS(fsm, 0.24, 0.93, jf, jf, 0.1 * k, acc, { speed: 1.0, phase: jf, offset: 0.03 * k, taper: 0.75 }));
  for (const jf of [0.02, 0.98]) addS(lineS(fsm, 0.07, 0.21, jf, jf, 0.07 * k, acc, { speed: 0.8, offset: 0.03 * k, taper: 0.7 }));
  addS(lineS(fsm, 0.45, 0.93, 0.25, 0.25, 0.05 * k, A(accent, 6), { speed: 1.4, offset: 0.1 * k }));
  const leG = lineS(wsm, 0.03, 0.97, 0.5, 0.5, 0.12 * k, A(accent, 9.5), { speed: 1.2, phase: 0.2, offset: 0.03 * k, taper: 0.55 });
  addS(leG); addS(mirrorXRibbon(leG));
  const wtG = lineS(wsm, 0.2, 0.95, 0.12, 0.12, 0.06 * k, A(accent, 5.5), { speed: -1, offset: 0.025 * k });
  addS(wtG); addS(mirrorXRibbon(wtG));
  if (finSm) { const fl = lineS(finSm, 0.03, 0.97, 0.5, 0.5, 0.1 * k, A(accent, 10), { offset: 0.03 * k, speed: 1.3, taper: 0.5 }); addS(fl); addS(mirrorXRibbon(fl)); }
  if (hammerSm) addS(lineS(hammerSm, 0.02, 0.98, 0.5, 0.5, 0.12 * k, A(accent, 13), { offset: 0.03 * k, speed: 1.6, taper: 0.4 }));
  { // energy conduits flowing through the hull (every tier; more + hotter on the top tiers)
    const nV = tier <= 3 ? 3 : tier === 4 ? 4 : 6;
    const vcols = tier === 5 ? [A([1.0, 0.3, 0.95], 11), A([1.0, 0.95, 0.85], 14), A(accent, 12)] : [A(accent, tier <= 2 ? 9 : 11), A([1, 0.95, 0.9], tier <= 2 ? 9 : 12)];
    for (let v = 0; v < nV; v++) {
      const base = 0.25 + (v % 2 ? 0.09 : -0.09) * (1 + (v >> 1) * 0.35), amp = 0.03 + 0.02 * (v % 3), ph = v * 1.7;
      const pts = [], nrm = [], r0 = 0.2 + 0.015 * v, r1 = 0.96, n = 56;
      for (let i = 0; i < n; i++) { const f = i / (n - 1); fsm.point(lerp(r0, r1, f), base + amp * Math.sin(f * 11 + ph), P, N); pts.push(P.clone()); nrm.push(N.clone()); }
      addS(ribbon(pts, nrm, 0.085 * k, vcols[v % vcols.length], { speed: 0.9 + 0.2 * v, phase: v * 0.3, offset: 0.03 * k, taper: 0.5 }));
    }
  }
  for (const e of engineRings) {
    const nl = e.z1 - e.z0;
    for (const [zf, wd] of [[0.2, 0.05], [0.53, 0.04], [0.905, 0.07]]) {
      if (e.small && zf < 0.9) continue;
      const z = e.z0 + nl * zf, rr = e.rad * (zf > 0.9 ? 1.075 : 1.0) + 0.012;
      const pts = [], nrm = [];
      for (let q = 0; q <= 40; q++) { const a = (q / 40) * TAU; pts.push(new V3(e.cx + Math.cos(a) * rr, e.cy + Math.sin(a) * rr, z)); nrm.push(new V3(Math.cos(a), Math.sin(a), 0)); }
      addS(ribbon(pts, nrm, wd * k * 1.2, A(accent, 9.5), { speed: zf > 0.9 ? 1.6 : 0.8, phase: zf, offset: 0.0 }));
    }
  }

  { // glowing heat vents across the aft deck (rear-view detail)
    for (let i = 0; i < 6; i++) {
      const rf = 0.885 + i * 0.017, pts = [], nrm = [];
      for (let q = 0; q <= 14; q++) { fsm.point(rf, lerp(0.14, 0.36, q / 14), P, N); pts.push(P.clone()); nrm.push(N.clone()); }
      addS(ribbon(pts, nrm, 0.07 * k, A([1.0, 0.62, 0.22], 6.5), { offset: 0.03 * k, speed: 0, taper: 0.3 }));
    }
  }
  // ---------------------------------------------------------------------------------------------------------------- extra signature detail
  { // flank intakes: dark mouths that swell into the wing roots, glowing vane slits
    const ir = [];
    for (let i = 0; i < 14; i++) {
      const f = i / 13, t = lerp(0.3, 0.5, f), [hw, , , cy] = fusAt(t);
      const w = (0.22 + 0.5 * Math.pow(f, 0.8)) * k, h = (0.3 + 0.32 * Math.pow(f, 0.8)) * k;
      const ring = superRing(18, w, h, h * 0.9, cy - 0.12 * k, 4, 4, zAt(t));
      for (const q of ring) q.x += hw * 0.93;
      ir.push(ring);
    }
    const intake = loftRings(ir, { tint: tint.dark, capEnd: true, ou: 0.2, ov: 0.6 });
    addHM(intake, true, tint.gun, [0.4, 0.2]);
    const t0 = 0.3, [hw0, , , cy0] = fusAt(t0);
    for (let v = 0; v < 3; v++) {
      const s0 = new V3(hw0 * 0.93 + 0.18 * k, cy0 - 0.1 * k + (v - 1) * 0.09 * k, zAt(t0) - 0.02 * k);
      const g1 = ribbon([s0.clone().add(new V3(0, 0, 0)), s0.clone().add(new V3(0.0, 0, 0.5 * k))], [new V3(1, 0, 0), new V3(1, 0, 0)], 0.04 * k, A(accent, 9), { offset: 0.1 * k, speed: 0 });
      addS(g1); addS(mirrorXRibbon(g1));
    }
  }
  { // portholes along the flanks (scale + life) and chin guns
    const wc = A([1.0, 0.86, 0.6], 5.5);
    for (const jf of [0.085, 0.915]) {
      for (let i = 0; i < 12; i++) {
        const rf = 0.5 + i * 0.034 + (i > 5 ? 0.012 : 0);
        fsm.point(rf, jf, P, N, T);
        const p0 = P.clone().addScaledVector(N, 0.012 * k).addScaledVector(T, -0.13 * k), p1 = P.clone().addScaledVector(N, 0.012 * k).addScaledVector(T, 0.13 * k);
        addS(ribbon([p0, p1], [N.clone(), N.clone()], 0.11 * k, wc, { offset: 0, speed: 0 }));
      }
    }
    const gz = zAt(0.22);
    for (const s of [1, -1]) {
      const gx = s * 1.15 * k, gy = -0.42 * k;
      const stub = tier > 2;
      addM(loftRings(tubeRings(stub ? [[gz - 0.9 * k, 0.12 * k], [gz - 0.7 * k, 0.2 * k], [gz + 0.5 * k, 0.2 * k]] : [[gz - 2.6 * k, 0.06 * k], [gz - 2.4 * k, 0.1 * k], [gz - 0.6 * k, 0.1 * k], [gz - 0.4 * k, 0.17 * k], [gz + 0.5 * k, 0.17 * k]], 8, 12, gx, gy), { tint: tint.steel }), tint.steel);
      const gp = [], gn = [];
      for (let q = 0; q <= 16; q++) { const a = (q / 16) * TAU; gp.push(new V3(gx + Math.cos(a) * (stub ? 0.15 : 0.11) * k, gy + Math.sin(a) * (stub ? 0.15 : 0.11) * k, gz - (stub ? 0.92 : 2.62) * k)); gn.push(new V3(0, 0, -1)); }
      addS(ribbon(gp, gn, 0.05 * k, A(accent, 16), { offset: 0, speed: 0 }));
    }
  }
  { // nose sensor lens + belly drive lines + nacelle intake glow rings
    const pts = [], nn = [];
    for (let q = 0; q <= 20; q++) { const a = (q / 20) * TAU; pts.push(new V3(Math.cos(a) * 0.1 * k, Math.sin(a) * 0.1 * k, -L * 0.5 + 0.9 * k)); nn.push(new V3(0, 0, -1)); }
    if (tier <= 2 || tier === 5) addS(ribbon(pts, nn, 0.07 * k, A([1, 1, 1], 9), { offset: 0, speed: 0 }));
    addS(lineS(fsm, 0.3, 0.92, 0.72, 0.72, 0.08 * k, A(accent, 8), { speed: -1.2, offset: 0.04 * k }));
    addS(lineS(fsm, 0.3, 0.92, 0.78, 0.78, 0.08 * k, A(accent, 8), { speed: -1.2, offset: 0.04 * k, phase: 0.5 }));
    for (const e of engineRings) {
      if (e.small) continue;
      const z = e.z0 + (e.z1 - e.z0) * 0.07, rr = e.rad * 0.78;
      const rp = [], rn = [];
      for (let q = 0; q <= 36; q++) { const a = (q / 36) * TAU; rp.push(new V3(e.cx + Math.cos(a) * rr, e.cy + Math.sin(a) * rr, z)); rn.push(new V3(Math.cos(a), Math.sin(a), 0)); }
      addS(ribbon(rp, rn, 0.12 * k, A(accent, 12), { offset: 0.01, speed: 1.5, phase: 0.3 }));
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- landing gear (animated by the model)
  {
    const leg = (len, r) => {
      const g = [];
      const strut = new THREE.CylinderGeometry(r, r * 1.2, len * 0.55, 12, 1); place(strut, [0, -len * 0.275, 0]); g.push(prep(strut, tint.steel, [0.3, 0.3]));
      const piston = new THREE.CylinderGeometry(r * 0.62, r * 0.62, len * 0.5, 12, 1); place(piston, [0, -len * 0.72, 0]); g.push(prep(piston, [0.9, 0.92, 0.96], [0.2, 0.2]));
      const pad = new THREE.CylinderGeometry(r * 3.0, r * 3.7, r * 0.9, 24, 1); place(pad, [0, -len - r * 0.2, 0]); g.push(prep(pad, [0.3, 0.31, 0.35], [0.4, 0.2]));
      const padTop = new THREE.CylinderGeometry(r * 1.4, r * 3.0, r * 0.7, 20, 1); place(padTop, [0, -len + r * 0.5, 0]); g.push(prep(padTop, tint.dark, [0.3, 0.2]));
      for (const s of [-1, 1]) { const br = new THREE.CylinderGeometry(r * 0.28, r * 0.28, len * 0.62, 8, 1); place(br, [s * r * 1.8, -len * 0.42, 0], [0, 0, -s * 0.5]); g.push(prep(br, tint.dark, [0.2, 0.2])); }
      return g;
    };
    const s = k, mx = mainX, gy = -0.65 * k, ln = 1.45 * k;
    GEAR.push({ name: 'main', pivot: [mx, -0.6 * k, 2.8 * k], geos: leg(ln, 0.17 * s), mirror: false, len: ln });
    GEAR.push({ name: 'main', pivot: [-mx, -0.6 * k, 2.8 * k], geos: leg(ln, 0.17 * s), mirror: true, len: ln });
    GEAR.push({ name: 'nose', pivot: [0, gy + 0.1 * k, zAt(0.13)], geos: leg(ln * 1.05, 0.14 * s), mirror: false, len: ln * 1.05 });
  }

  // ---------------------------------------------------------------------------------------------------------------- energy rings (tier 5) + hardpoints + nav
  const ringsOut = [];
  if (tier >= 5) {
    const ringAcc = { metal: [], strips: [], speed: 0.32 };
    const mk = (R0, z, tube, arcDeg, gapDeg, count, speed, col) => {
      const metal = ringAcc.metal, str = ringAcc.strips;
      const arc = THREE.MathUtils.degToRad(arcDeg), gap = THREE.MathUtils.degToRad(gapDeg);
      for (let i = 0; i < count; i++) {
        const a0 = i * (arc + gap);
        const tg = new THREE.TorusGeometry(R0, tube, 8, 26, arc); tg.rotateZ(a0);
        place(tg, [0, 0.05 * k, z]); metal.push(prep(tg, tint.gold, [0.6, 0.1]));
        const tg2 = new THREE.TorusGeometry(R0, tube * 1.9, 3, 26, arc * 0.96); tg2.rotateZ(a0 + arc * 0.02); place(tg2, [0, 0.05 * k, z]); metal.push(prep(tg2, tint.dark, [0.6, 0.1]));
        const pts = [], nn = [];
        for (let q = 0; q <= 36; q++) { const a = a0 + arc * 0.04 + (q / 36) * arc * 0.92; pts.push(new V3(Math.cos(a) * (R0 + tube * 0.2), Math.sin(a) * (R0 + tube * 0.2) + 0.05 * k, z + tube * 1.95)); nn.push(new V3(0, 0, 1)); }
        const rb = ribbon(pts, nn, tube * 0.9, col, { offset: 0, speed: 1.2, phase: i * 0.37 });
        const pts2 = pts.map((q) => q.clone().add(new V3(0, 0, -tube * 3.9)));
        str.push(rb, ribbon(pts2, nn.map((q) => q.clone().multiplyScalar(-1)), tube * 0.9, col, { offset: 0, speed: -1.2, phase: i * 0.37 }));
      }
    };
    mk(6.6 * k, L * 0.5 + 6.2 * k, 0.2 * k, 62, 58, 3, 0.35, A([0.62, 0.14, 1.0], 8));
    mk(5.5 * k, L * 0.5 + 10.4 * k, 0.17 * k, 50, 70, 3, -0.3, A([1.0, 0.62, 0.14], 8));
    mk(3.0 * k, -L * 0.44, 0.12 * k, 70, 50, 3, 0.5, A([0.12, 0.72, 1.0], 8)); // halo around the nose
    ringsOut.push(ringAcc);
  }

  // RCS thrusters sit on the skin (nozzle caps are tiny dark boxes)
  const rcs = [];
  const rcsAt = (sm, rf, jf, mir) => {
    sm.point(rf, jf, P, N, T);
    const sides = mir ? [1, -1] : [1];
    for (const s of sides) {
      const p = P.clone().addScaledVector(N, 0.035 * k), d = N.clone();
      if (s < 0) { p.x = -p.x; d.x = -d.x; }
      const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d);
      boxes.push({ p: p.clone().addScaledVector(d, -0.02 * k), q, s: new V3(0.2 * k, 0.07 * k, 0.2 * k), c: [0.2, 0.21, 0.24] });
      rcs.push({ pos: [p.x, p.y, p.z], dir: [d.x, d.y, d.z] });
    }
  };
  rcsAt(fsm, 0.19, 0.25, false); rcsAt(fsm, 0.19, 0.75, false); rcsAt(fsm, 0.19, 0.0, false); rcsAt(fsm, 0.19, 0.5, false);
  rcsAt(fsm, 0.95, 0.25, false); rcsAt(fsm, 0.95, 0.75, false); rcsAt(fsm, 0.9, 0.0, false); rcsAt(fsm, 0.9, 0.5, false);
  rcsAt(wsm, 0.96, 0.22, true); rcsAt(wsm, 0.96, 0.78, true);
  hardpoints.push({ pos: new V3(1.15 * k, -0.42 * k, zAt(0.22) - (tier <= 2 ? 2.62 : 0.92) * k), dir: new V3(0, 0, -1), type: 'gun' }, { pos: new V3(-1.15 * k, -0.42 * k, zAt(0.22) - (tier <= 2 ? 2.62 : 0.92) * k), dir: new V3(0, 0, -1), type: 'gun' });
  hardpoints.push({ pos: new V3(5.0 * k * span, -0.7 * k, -0.5 * k), dir: new V3(0, 0, -1), type: 'missile' }, { pos: new V3(-5.0 * k * span, -0.7 * k, -0.5 * k), dir: new V3(0, 0, -1), type: 'missile' });
  const tipY = ws[3][1] * k + (tier <= 2 ? (1.3 + 0.3 * tier) * k * 0.9 : 0.2 * k), tipX = wingTipX + (tier <= 2 ? (1.3 + 0.3 * tier) * k * 0.25 : 0);
  nav.push({ pos: [tipX, tipY, ws[3][2] * k + 1.8 * k], color: [9, 0.3, 0.2], size: 0.38 * k, period: 1.6, phase: 0, duty: 0.2 });
  nav.push({ pos: [-tipX, tipY, ws[3][2] * k + 1.8 * k], color: [0.3, 9, 1.2], size: 0.38 * k, period: 1.6, phase: 0.5, duty: 0.2 });
  nav.push({ pos: [0, (fusAt(0.9)[1] + fusAt(0.9)[3]) + 0.45 * k, L * 0.4], color: [9, 9, 10], size: 0.28 * k, period: 1.1, phase: 0.25, duty: 0.1 });
  nav.push({ pos: [0, fusAt(0.4)[3] - fusAt(0.4)[2] - 0.05 * k, -L * 0.1], color: [9, 2, 0.4], size: 0.25 * k, period: 2.2, phase: 0.7, duty: 0.1 });

  const vents = [];
  for (const [rf, jf] of [[0.62, 0.12], [0.62, 0.88], [0.82, 0.2], [0.82, 0.8]]) { fsm.point(rf, jf, P, N); vents.push({ pos: [P.x + N.x * 0.03 * k, P.y + N.y * 0.03 * k, P.z + N.z * 0.03 * k], dir: [N.x, N.y, N.z], radius: 0.14 * k, length: 2.4 * k }); }
  for (let i = 0; i < 6; i++) { fsm.point(0.25 + i * 0.12, i % 2 ? 0.2 : 0.8, P, N); nav.push({ pos: [P.x + N.x * 0.06 * k, P.y + N.y * 0.06 * k, P.z + N.z * 0.06 * k], color: [26, 14, 5], size: 0.2 * k, period: 0.13 + i * 0.04, phase: i * 0.17, duty: 0.17, spark: true }); }
  const eyeTop = fusAt(0.27);
  return {
    tier, L, k, info, hull: HULL, metal: METAL, cock: COCK, glass: GLASS, strips: STRIPS, boxes, cyls, jets, nav, hardpoints, engines, gear: GEAR, rings: ringsOut, rcs, stabs: STABS, vents,
    cockpitEye: new V3(0, (eyeTop[1] + eyeTop[3]) * 0.98 + 1.0 * k, zAt(0.275) - 0.12 * k),
    chaseOffset: new V3(0, 0.5 * L, 2.0 * L),
    gearHeight: 2.15 * k, wingTipX,
    radius: Math.max(L * 0.52, wingTipX * 1.05),
    accent, jetCount: jets.length,
  };
}

function mirrorXRibbon(g) {
  const m = g.clone();
  const p = m.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) p[i] = -p[i];
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  return m;
}
