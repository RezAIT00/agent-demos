// ---- parts_common.js : part registry and reusable component factories ----
import * as THREE from 'three';
import { PI, TAU2, DEG, mulberry32, clamp } from './math.js';
import { circleLoop, dedupe, contourSDF, sdCircle, sdUnion, sdPoly, ccw, cw, area, arcPoints } from './poly.js';
import { MeshBuilder, extrude, revolve, thread, holeLiner, cap, walls, merge, moved, transformed } from './geometry.js';

export const FIN = { plain: 0, perlage: 1, cotes: 2, circular: 3, sunray: 4, mirror: 5, straight: 6, frost: 7, dial: 8, leather: 9, wood: 10, tremblage: 11, satin: 12 };

export const rng = mulberry32(0x71c4);

export class Registry {
  constructor() { this.parts = []; this.ids = new Set(); this.extras = []; }
  add(def) {
    if (this.ids.has(def.id)) throw new Error('duplicate part id ' + def.id);
    this.ids.add(def.id);
    def.group = def.group || 'world';
    def.place = def.place || new THREE.Matrix4();
    def.meshes = def.meshes || [];
    def.solids = def.solids || [];
    def.holes = def.holes || [];
    def.threads = def.threads || [];
    def.pivots = def.pivots || [];
    def.bores = def.bores || [];
    def.asm = def.asm || null;
    this.parts.push(def);
    return def;
  }
  get(id) { return this.parts.find((p) => p.id === id); }
}

export const M = (x = 0, y = 0, z = 0, rz = 0) => {
  const m = new THREE.Matrix4().makeRotationZ(rz);
  m.setPosition(x, y, z);
  return m;
};
export const mesh = (geo, mat, fin = 'plain', fp = null) => ({ geo, mat, fin: FIN[fin], fp });
export const ann = (r1, z0, z1, r0 = 0, x = 0, y = 0) => ({ k: 'ann', x, y, r0, r1, z0, z1 });
export const prism = (loops, z0, z1) => ({ k: 'prism', loops, z0, z1 });

// install descriptor: moves from offset `from` to the seat between t0 and t1
export const asm = (t0, t1, from = [0, 0, 7], extra = {}) => ({ t0, t1, from, ...extra });

// ---------------------------------------------------------------------------
// slotted screw.  Local origin on the seating plane (head underside).
const screwCache = new Map();
export function screwGeometry({ hr, hh, tr, len, pitch, hand = 1 }) {
  const key = [hr, hh, tr, len, pitch, hand].join();
  if (screwCache.has(key)) return screwCache.get(key);
  const slotW = hr * 0.30, slotD = hh * 0.55, c = Math.min(hr * 0.16, 0.075);
  const mb = new MeshBuilder();
  // head base below the slot floor
  extrude([[circleLoop(0, 0, hr)]], 0, hh - slotD, { cb: Math.min(0.03, c * 0.5), faceSurf: 5, wallSurf: 0, mb });
  // two cheeks either side of the slot, bevelled all round
  const a = Math.asin(slotW / 2 / hr);
  const up = arcPoints(0, 0, hr, a, PI - a, 0.045);
  const dn = arcPoints(0, 0, hr, PI + a, TAU2 - a, 0.045);
  extrude([[up], [dn]], hh - slotD, hh, { ct: c, bottom: false, faceSurf: 0, wallSurf: 0, mb });
  // threaded shank with a chamfered point
  const g = thread({ rMajor: tr, depth: pitch * 0.5, pitch, z0: -len, z1: 0, tip: Math.min(len * 0.18, pitch), surf: 5, perPitch: 8 });
  if (hand < 0) mb.add(g, new THREE.Matrix4().makeScale(-1, 1, 1));
  else mb.add(g);
  revolve([[0, -len, 5], [tr * 0.55, -len, 5]], { mb, seg: 24 });
  const out = mb.build();
  screwCache.set(key, out);
  return out;
}
export const SCREW = {
  chaton: { hr: 0.17, hh: 0.14, tr: 0.085, len: 0.34, pitch: 0.09 },
  small: { hr: 0.30, hh: 0.20, tr: 0.15, len: 0.62, pitch: 0.14 },
  mid: { hr: 0.42, hh: 0.24, tr: 0.21, len: 1.10, pitch: 0.2 },
  bridge: { hr: 0.62, hh: 0.30, tr: 0.30, len: 1.45, pitch: 0.25 },
  tiny: { hr: 0.21, hh: 0.16, tr: 0.10, len: 0.40, pitch: 0.1 },
};
// seat position (x,y,z) = underside of the head
export function addScrew(reg, id, name, spec, x, y, z, opt = {}) {
  const s = { ...(typeof spec === 'string' ? SCREW[spec] : spec), ...(opt.size || {}) };
  const hand = opt.hand || 1;
  const rz = opt.rz ?? rng() * PI;
  return reg.add({
    id, name, material: opt.material || 'heat-blued steel', finish: 'mirror-polished blued head, polished chamfers, slotted',
    group: opt.group,
    place: M(x, y, z, rz),
    meshes: [mesh(screwGeometry({ ...s, hand }), opt.mat || 'blued', 'mirror')],
    solids: [ann(s.hr, 0.004, s.hh), ann(s.tr, -s.len, 0.004)],
    threads: [{ x, y, z0: z - s.len, z1: z, r: s.tr }],
    asm: opt.asm ? (opt.asm.riding ? { ...opt.asm } : { ...opt.asm, screw: { pitch: s.pitch, len: s.len, hand } }) : null,
    sound: opt.sound || 'screw', size: s.hr,
  });
}

// ---------------------------------------------------------------------------
// pierced ruby jewel with a cupped oil sink.  Local z: 0 .. h
export function jewelGeometry(rj, h, rb) {
  const sinkR = rj * 0.70, sinkD = h * 0.52;
  const prof = [
    [rb, 0.0, 0], [rj - 0.035, 0, 0], [rj, 0.035, 1], [rj, h - 0.045, 2], [rj - 0.045, h, 1],
    [sinkR, h, 0],
  ];
  const N = 8;
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const r = sinkR + (rb * 1.18 - sinkR) * u;
    const z = h - sinkD * Math.sin(u * PI / 2);
    prof.push([r, z, 1]);
  }
  prof.push([rb, h - sinkD - 0.025, 1], [rb, 0.0, 2]);
  return revolve(prof, { sharp: 40 * DEG, seg: clamp(Math.ceil(rj * 130), 40, 96) });
}
// cap (end) stone : domed disc
export function capJewelGeometry(r, h) {
  return revolve([[0, 0, 0], [r - 0.02, 0, 0], [r, 0.02, 1], [r, h * 0.55, 2], [r * 0.82, h * 0.86, 0], [r * 0.45, h, 0], [0, h * 1.03, 0]], { seg: 64 });
}
export function dropletGeometry(r, h) {
  const prof = [];
  const N = 10;
  prof.push([r, 0, 0]);
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    prof.push([r * Math.cos(u * PI / 2), h * Math.sin(u * PI / 2), 0]);
  }
  return revolve(prof, { seg: 48, sharp: 60 * DEG });
}

// outline of the recess for a screwed gold chaton (circle + screw head scallops)
export function chatonScrews(x, y, Rc, n, rot) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = rot + i * TAU2 / n; out.push([x + Rc * Math.cos(a), y + Rc * Math.sin(a), a]); }
  return out;
}
export function chatonRecessLoop(x, y, Rc, scr, headR) {
  const f = sdUnion(sdCircle(x, y, Rc), ...scr.map(([sx, sy]) => sdCircle(sx, sy, headR)));
  const e = Rc + headR + 0.05;
  return contourSDF(f, [x - e, y - e, x + e, y + e], 0.012, 0.0012)[0][0];
}
function chatonRing(Rc, rj, scr, headR) {
  const f0 = sdCircle(0, 0, Rc);
  const notches = scr.map(([sx, sy]) => sdCircle(sx, sy, headR + 0.004));
  const f = (x, y) => { let d = f0(x, y); for (const n of notches) d = Math.max(d, -n(x, y)); return d; };
  const outer = contourSDF(f, [-Rc - 0.1, -Rc - 0.1, Rc + 0.1, Rc + 0.1], 0.01, 0.001)[0][0];
  return [outer, circleLoop(0, 0, rj, 0, true)];
}
// A complete jewel setting whose chaton top is at zTop.
// returns {recess, boreHole, parts added}
export function addJewelSetting(reg, key, label, x, y, zTop, opt = {}) {
  const rj = opt.rj ?? 0.45, Rc = opt.Rc ?? 0.78, hc = opt.hc ?? 0.34, rb = opt.rb ?? 0.12;
  const n = opt.screws ?? 3, rot = opt.rot ?? rng() * TAU2;
  const sc = { ...SCREW.chaton, ...(opt.screwSize || {}) };
  const scr = chatonScrews(x, y, Rc, n, rot);
  const group = opt.group;
  const z0 = zTop - hc;
  const jh = hc - 0.02;
  const loopL = chatonRing(Rc, rj, scr.map(([sx, sy]) => [sx - x, sy - y]), sc.hr);
  const gc = extrude([loopL], 0, hc, { ct: Math.min(0.075, (Rc - rj) * 0.34, (Rc - sc.hr - rj) * 0.4), cb: 0.012 });
  reg.add({
    id: key + '.chaton', name: label + ' gold chaton', material: '18k gold', finish: 'polished bevels, circular-grained face',
    group, place: M(x, y, z0), meshes: [mesh(gc, 'gold', 'circular')],
    solids: [prism(loopL, 0, hc)],
    holes: [{ x, y, z0, z1: zTop, r: rj, kind: 'jewel' }],
    asm: opt.asmChaton, sound: 'jewel', size: Rc,
  });
  const jewel = reg.add({
    id: key + '.jewel', name: label + ' ruby hole jewel', material: 'synthetic ruby', finish: 'polished, cupped oil sink',
    group, place: M(x, y, z0 + 0.004), meshes: [mesh(jewelGeometry(rj, jh, rb), 'ruby', 'mirror')],
    solids: [ann(rj, 0, jh, rb)],
    bores: [{ x, y, z0, z1: zTop, r: rb }],
    asm: opt.asmJewel, sound: 'jewel', size: rj,
  });
  scr.forEach(([sx, sy], i) => addScrew(reg, `${key}.cscrew${i + 1}`, `${label} chaton screw ${i + 1}`, sc, sx, sy, zTop - sc.hh + 0.015, {
    group, asm: opt.asmScrew ? { ...opt.asmScrew, t0: opt.asmScrew.t0 + i * 0.07, t1: opt.asmScrew.t1 + i * 0.07 } : null, sound: 'screwTiny',
  }));
  if (opt.oil !== false) {
    const rd = rj * 0.50;
    reg.extras.push({
      kind: 'oil', id: key + '.oil', group: group || 'world', x, y, z: zTop - 0.02 - jh * 0.40, r: rd, h: rd * 0.62,
      geo: dropletGeometry(rd, rd * 0.55), t0: opt.oilAt ?? -1,
    });
  }
  return {
    recess: chatonRecessLoop(x, y, Rc, scr, sc.hr),
    screws: scr.map(([sx, sy]) => ({ x: sx, y: sy, r: sc.tr })),
    depth: hc, screwDepth: sc.hh, jewel, Rc, rb,
  };
}

// ---------------------------------------------------------------------------
// bevelled bridge / plate slab with counterbored screw holes and jewel seats.
//   screws: [{x,y,head,thread}]  jewels: [setting returned by addJewelSetting]
//   holes: [{x,y,r}] through holes
export function slab({ regions, z0, z1, c = 0.13, cbDepth = 0.30, screws = [], jewels = [], holes = [], extraTopLoops = [], faceSurf = 0 }) {
  const mb = new MeshBuilder();
  const solids = [], holeList = [], liners = [];
  // top layer carries counterbores and chaton recesses
  const zm = z1 - cbDepth;
  const withHoles = (loopsFor) => regions.map((reg) => {
    const out = [reg[0], ...reg.slice(1)];
    for (const l of loopsFor) {
      const p = l.at || l.loop[0];
      if (insideRegion(p, reg)) out.push(l.loop);
    }
    return out;
  });
  const top = [], bot = [];
  for (const s of screws) {
    const hr = s.head + 0.035;
    top.push({ loop: circleLoop(s.x, s.y, hr, 40, true), at: [s.x, s.y] });
    bot.push({ loop: circleLoop(s.x, s.y, s.thread, 32, true), at: [s.x, s.y] });
    holeList.push({ x: s.x, y: s.y, z0, z1, r: s.thread, kind: 'screw' });
  }
  for (const j of jewels) {
    const [x, y] = [j.jewel.bores[0].x, j.jewel.bores[0].y];
    const rec = cw(j.recess);
    // the recess is as deep as the chaton; only its through-bore continues down
    top.push({ loop: rec, at: [x, y] });
    const boreR = j.rb + 0.16;
    bot.push({ loop: circleLoop(x, y, boreR, 32, true), at: [x, y] });
    holeList.push({ x, y, z0, z1, r: boreR, kind: 'bore' });
    for (const s of j.screws) holeList.push({ x: s.x, y: s.y, z0, z1: z1 - j.screwDepth + 0.02, r: s.r, kind: 'screw' });
  }
  for (const h of holes) {
    top.push({ loop: circleLoop(h.x, h.y, h.r, 40, true), at: [h.x, h.y] });
    bot.push({ loop: circleLoop(h.x, h.y, h.r, 40, true), at: [h.x, h.y] });
    holeList.push({ x: h.x, y: h.y, z0, z1, r: h.r, kind: h.kind || 'hole' });
  }
  for (const l of extraTopLoops) top.push(l);
  const topRegions = withHoles(top), botRegions = withHoles(bot);
  extrude(topRegions, zm, z1, { ct: c, bottom: false, faceSurf, mb });
  extrude(botRegions, z0, zm, { cb: Math.min(c, 0.06), top: false, mb });
  // counterbore floors (frosted)
  for (const s of screws) {
    cap(mb, [circleLoop(s.x, s.y, s.head + 0.035, 40), circleLoop(s.x, s.y, s.thread, 32, true)], zm, true, 3);
  }
  for (const j of jewels) {
    const [x, y] = [j.jewel.bores[0].x, j.jewel.bores[0].y];
    cap(mb, [ccw(j.recess), circleLoop(x, y, j.rb + 0.16, 32, true)], zm, true, 3);
  }
  // exposed undersides of the top layer are never seen; solids for the checks
  const jewelSolidTop = topRegions.map((r) => prism(r, zm, z1));
  const tapped = jewels.flatMap((j) => j.screws);
  const jewelSolidBot = botRegions.map((r) => prism([...r, ...tapped.filter((s) => ptIn([s.x, s.y], r[0])).map((s) => circleLoop(s.x, s.y, s.r, 20, true))], z0, zm));
  solids.push(...jewelSolidTop, ...jewelSolidBot);
  return { geo: mb.build(), solids, holes: holeList };
}
function insideRegion(p, region) {
  let inside = ptIn(p, region[0]);
  return inside;
}
function ptIn(p, loop) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    if ((loop[i][1] > p[1]) !== (loop[j][1] > p[1]) && p[0] < (loop[j][0] - loop[i][0]) * (p[1] - loop[i][1]) / (loop[j][1] - loop[i][1]) + loop[i][0]) inside = !inside;
  }
  return inside;
}

// steady (locating) pin
export function addPin(reg, id, name, x, y, z0, z1, r, opt = {}) {
  const g = revolve([[0, z0, 0], [r - 0.05, z0, 0], [r, z0 + 0.05, 1], [r, z1 - 0.05, 2], [r - 0.05, z1, 1], [0, z1, 0]], { seg: 32 });
  return reg.add({
    id, name, material: opt.material || 'hardened steel', finish: 'polished', group: opt.group,
    place: M(x, y, 0), meshes: [mesh(g, opt.mat || 'steel', 'mirror')],
    solids: [ann(r, z0, z1)], asm: opt.asm, sound: 'pin', size: r,
  });
}

// turned arbor from a list of [r, z0, z1] cylinders, with chamfers
export function arborGeometry(segs, { cham = 0.03, surf = 5 } = {}) {
  const prof = [[0, segs[0][1], 0]];
  for (const [r, z0, z1] of segs) {
    const c = Math.min(cham, r * 0.35, (z1 - z0) * 0.3);
    prof.push([r - c, z0, 0], [r, z0 + c, 1], [r, z1 - c, surf], [r - c, z1, 1]);
  }
  prof.push([0, segs[segs.length - 1][2], 0]);
  return revolve(prof, { sharp: 35 * DEG });
}
export const arborSolids = (segs) => segs.map(([r, z0, z1]) => ann(r, z0, z1));

// wheel or pinion: gear outline + windows + bore
export function wheelRegion(outline, holes = [], bore = 0) {
  const out = [ccw(outline), ...holes];
  if (bore > 0) out.push(circleLoop(0, 0, bore, 0, true));
  return out;
}
