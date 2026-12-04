// ===================================================================================
// 06 MECH — original 50 m digitigrade walker: skeleton, procedural parts, pistons
// ===================================================================================
const LEG = { L1: 10.5, L2: 11.0, L3: 7.8, ankleH: 2.0, hipW: 5.3, hipY: 24.0 };
const BONES = { names: [], idx: {} };
function boneId(name) { if (BONES.idx[name] === undefined) { BONES.idx[name] = BONES.names.length; BONES.names.push(name); } return BONES.idx[name]; }
boneId('world');
const MAT = {
  armor: mat([0.50, 0.49, 0.455], MT.PAINT, 0.5, 0, 1),
  armor2: mat([0.42, 0.415, 0.39], MT.PAINT, 0.5, 0, 2),
  dark: mat([0.085, 0.09, 0.098], MT.PAINT, 0.5, 0, 3),
  accent: mat([0.52, 0.12, 0.035], MT.PAINT, 0.5, 0, 4),
  steel: mat([0.36, 0.36, 0.37], MT.STEEL, 0.42, 1, 5),
  dsteel: mat([0.14, 0.14, 0.15], MT.STEEL, 0.55, 1, 6),
  chrome: mat([0.9, 0.9, 0.9], MT.CHROME, 0.06, 1, 7),
  rubber: mat([0.03, 0.03, 0.03], MT.RUBBER, 0.8, 0, 8),
  oily: mat([0.22, 0.21, 0.2], MT.OILY, 0.4, 1, 9),
  hazard: mat([1, 1, 1], MT.HAZARD, 0.5, 0, 10),
  visor: mat([0.55, 0.9, 1.0], MT.EMIT, 0, 0, 0),
  runRed: mat([1.0, 0.06, 0.03], MT.EMIT, 1, 0, 0),
  flood: mat([1.0, 0.95, 0.85], MT.EMIT, 2, 0, 0),
  ventGlow: mat([1.0, 0.35, 0.08], MT.EMIT, 5, 0, 0),
  status: mat([0.3, 1.0, 0.5], MT.EMIT, 4, 0, 0),
  amber: mat([1.0, 0.55, 0.1], MT.EMIT, 4, 0, 0),
  cabin: mat([0.6, 0.75, 1.0], MT.EMIT, 7, 0, 0),
  glass: mat([0.1, 0.1, 0.1], MT.GLASS, 0.05, 0, 0),
};
const DECAL_WHITE = [0.85, 0.84, 0.8], DECAL_BLACK = [0.03, 0.03, 0.03], DECAL_RED = [0.55, 0.08, 0.03], DECAL_YEL = [0.7, 0.5, 0.05];

class MechModel {
  constructor() {
    this.B = new MeshBuilder(); this.glassB = new MeshBuilder();
    this.pistons = []; this.lights = []; this.cableDefs = []; this.rattle = []; this.antennas = [];
    this.groups = {}; // assembly group -> [bone ids]
    this.rng = new RNG(7177);
    this.build();
  }
  grp(g, b) { (this.groups[g] = this.groups[g] || []).push(b); return b; }
  // helpers
  box(b, p, s, m, r = [0, 0, 0], bev = 0.12) { this.B.box(b, { p, q: Q.euler(r[0], r[1], r[2]) }, s, m, bev); }
  prism(b, p, r, pts, d, m, bev = 0.12) { this.B.prism(b, { p, q: Q.euler(r[0], r[1], r[2]) }, pts, d, m, bev); }
  cyl(b, p0, p1, r0, r1, m, segs = 16, o = {}) { this.B.cyl(b, p0, p1, r0, r1, segs, m, o); }
  boltRing(b, c, axis, R, n, rb, m = MAT.dsteel) {
    const d = V.norm(axis); let t1 = V.norm(V.cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); const t2 = V.cross(d, t1);
    for (let i = 0; i < n; i++) { const a = i / n * TAU; const p = V.add(c, V.add(V.mul(t1, Math.cos(a) * R), V.mul(t2, Math.sin(a) * R))); this.cyl(b, p, V.madd(p, d, rb * 0.8), rb, rb * 0.8, m, 6); }
  }
  boltRow(b, p0, p1, n, nrm, rb = 0.09) { for (let i = 0; i < n; i++) { const p = V.lerp(p0, p1, (i + 0.5) / n); this.cyl(b, p, V.madd(p, nrm, rb * 0.9), rb, rb * 0.75, MAT.dsteel, 6); } }
  vents(b, c, right, up, nrm, w, h, n, glow) { // louvred cooling vent
    const B = this.B; const r = V.norm(right), u = V.norm(up), nn = V.norm(nrm);
    const q = Q.fromBasis(r, u, nn);
    B.box(b, { p: V.madd(c, nn, -0.2), q }, [w + 0.3, h + 0.3, 0.3], MAT.dsteel, 0.05);
    if (glow) B.box(b, { p: V.madd(c, nn, -0.28), q }, [w * 0.95, h * 0.95, 0.2], MAT.ventGlow, 0.01);
    for (let i = 0; i < n; i++) { const y = -h / 2 + (i + 0.5) * h / n; const ql = Q.mul(q, Q.axis([1, 0, 0], deg(-35))); B.box(b, { p: V.add(V.madd(c, u, y), V.mul(nn, 0.02)), q: ql }, [w, h / n * 0.9, 0.06], MAT.steel, 0.02); }
  }
  hatch(b, c, right, up, nrm, w, h, decalCell) {
    const q = Q.fromBasis(V.norm(right), V.norm(up), V.norm(nrm));
    this.B.box(b, { p: V.madd(c, nrm, 0.03), q }, [w, h, 0.12], MAT.armor2, 0.04);
    this.B.box(b, { p: V.add(V.madd(c, nrm, 0.1), V.mul(V.norm(right), w * 0.36)), q }, [0.12, h * 0.3, 0.08], MAT.dsteel, 0.02);
    if (decalCell !== undefined) this.B.decal(b, V.add(c, V.mul(V.norm(up), h * 0.18)), V.norm(nrm), right, w * 0.7, w * 0.7, decalCell, DECAL_BLACK, 0.11);
  }
  rail(b, p0, p1, up, h = 1.1) { // human-scale handrail (sells scale)
    const n = Math.max(2, Math.round(V.dist(p0, p1) / 1.5) + 1);
    this.cyl(b, V.madd(p0, up, h), V.madd(p1, up, h), 0.035, 0.035, MAT.accent, 6, {});
    this.cyl(b, V.madd(p0, up, h * 0.5), V.madd(p1, up, h * 0.5), 0.03, 0.03, MAT.accent, 6, {});
    for (let i = 0; i < n; i++) { const p = V.lerp(p0, p1, i / (n - 1)); this.cyl(b, p, V.madd(p, up, h), 0.04, 0.04, MAT.accent, 6); }
  }
  ladder(b, p0, up, len, side) {
    const s = V.mul(side, 0.25); for (const k of [-1, 1]) this.cyl(b, V.madd(p0, s, k), V.add(V.madd(p0, s, k), V.mul(up, len)), 0.04, 0.04, MAT.steel, 6);
    for (let y = 0.3; y < len; y += 0.35) { const p = V.madd(p0, up, y); this.cyl(b, V.madd(p, s, -1), V.madd(p, s, 1), 0.025, 0.025, MAT.steel, 5); }
  }
  piston(name, boneA, anchorA, boneB, anchorB, rBarrel, group, opts = {}) {
    const bar = this.grp(group, boneId(name + '_bar')), rod = this.grp(group, boneId(name + '_rod'));
    const lb = opts.lb || 4.0, lr = opts.lr || 4.2;
    // barrel along +Y from anchor A
    this.cyl(bar, [0, -0.2, 0], [0, lb, 0], rBarrel, rBarrel, MAT.dark, 14, { cap0: true, cap1: true });
    this.cyl(bar, [0, lb - 0.05, 0], [0, lb + 0.25, 0], rBarrel * 1.12, rBarrel * 1.05, MAT.dsteel, 14);
    this.cyl(bar, [0, -0.3, 0], [0, 0.4, 0], rBarrel * 1.15, rBarrel * 1.15, MAT.oily, 14);
    this.B.box(bar, { p: [rBarrel * 0.9, lb * 0.5, 0], q: Q.id() }, [0.25, lb * 0.7, 0.3], MAT.hazard, 0.04);
    this.cyl(bar, [0, 0, -rBarrel * 1.3], [0, 0, rBarrel * 1.3], rBarrel * 0.55, rBarrel * 0.55, MAT.oily, 10); // clevis pin
    // rod along +Y from anchor B (pointing to A)
    this.cyl(rod, [0, 0.2, 0], [0, lr, 0], rBarrel * 0.55, rBarrel * 0.55, MAT.chrome, 14);
    this.cyl(rod, [0, -0.3, 0], [0, 0.5, 0], rBarrel * 0.85, rBarrel * 0.85, MAT.oily, 12);
    this.cyl(rod, [0, 0, -rBarrel * 1.1], [0, 0, rBarrel * 1.1], rBarrel * 0.5, rBarrel * 0.5, MAT.oily, 10);
    this.pistons.push({ bar, rod, boneA: boneId(boneA), anchorA, boneB: boneId(boneB), anchorB, hint: opts.hint || [0, 0, 1] });
  }
  build() {
    this.buildPelvis(); this.buildTorso(); this.buildHead();
    for (const s of [-1, 1]) { this.buildLeg(s); this.buildArm(s); }
    this.mesh = this.B.build(); this.glassMesh = this.glassB.build();
  }
  buildPelvis() {
    const b = this.grp('pelvis', boneId('pelvis'));
    this.box(b, [0, 0.4, 0], [6.4, 4.4, 7.4], MAT.dark, [0, 0, 0], 0.4);
    this.box(b, [0.3, 1.9, 0], [5.6, 1.2, 9.0], MAT.dsteel, [0, 0, 0], 0.2);
    for (const s of [-1, 1]) {
      this.cyl(b, [0, 0, s * 2.6], [0, 0, s * 5.0], 2.5, 2.5, MAT.dsteel, 24, { capEdge: true });
      this.cyl(b, [0, 0, s * 4.9], [0, 0, s * 5.3], 2.7, 2.6, MAT.oily, 24);
      this.boltRing(b, [0, 0, s * 5.3], [0, 0, s], 2.2, 16, 0.12);
      this.box(b, [0, 0, s * 3.9], [5.4, 0.5, 0.8], MAT.hazard, [0, 0, 0], 0.08);
      // hip armour flare
      this.prism(b, [0.4, 1.0, s * 4.2], [0, 0, 0], [[-3.2, -1.2], [3.0, -1.6], [3.4, 1.4], [-2.6, 2.4]], 1.2, MAT.armor, 0.2);
      this.B.decal(b, [1.6, 1.3, s * 4.85], [0, 0, s], [s, 0, 0], 2.2, 2.2, 16 + (s > 0 ? 1 : 0), DECAL_BLACK);
    }
    // front codpiece wedge & rear block
    this.prism(b, [3.2, -0.8, 0], [0, PI / 2, 0], [[-2.6, -2.4], [2.6, -2.4], [3.0, 1.8], [-3.0, 1.8]], 1.6, MAT.armor, 0.25);
    this.box(b, [3.9, -0.5, 0], [0.3, 2.4, 3.6], MAT.accent, [0, 0, 0.15], 0.06);
    this.B.decal(b, [4.08, -0.4, 0], [1, 0, 0.0], [0, 0, -1], 3.0, 3.0, 36, DECAL_BLACK, 0.05);
    this.box(b, [-3.5, 0.2, 0], [1.4, 3.6, 5.6], MAT.armor2, [0, 0, -0.1], 0.3);
    this.vents(b, [-4.25, 0.3, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 4.0, 2.2, 7, false);
    // waist ring
    this.cyl(b, [0, 2.4, 0], [0, 3.3, 0], 3.3, 3.1, MAT.oily, 32, { capEdge: true });
    this.boltRing(b, [0, 3.3, 0], [0, 1, 0], 2.9, 24, 0.1);
    // waist clamp jaws (animated bones)
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * TAU; const cb = this.grp('pelvis', boneId('wclamp' + i));
      this.box(cb, [0, 0.9, 0.0], [1.1, 2.0, 0.9], MAT.dsteel, [0, 0, 0], 0.15);
      this.box(cb, [-0.45, 1.8, 0], [0.7, 0.4, 0.8], MAT.hazard, [0, 0, 0], 0.08);
      this.cyl(cb, [0, 0, -0.5], [0, 0, 0.5], 0.35, 0.35, MAT.oily, 10);
      this.waistClamps = this.waistClamps || []; this.waistClamps.push({ bone: cb, angle: a });
    }
    // skirt plates (rattle)
    const sk = [['skFL', [2.6, -1.4, 3.0], 0.35], ['skFR', [2.6, -1.4, -3.0], -0.35], ['skBL', [-2.8, -1.2, 3.0], PI - 0.35], ['skBR', [-2.8, -1.2, -3.0], PI + 0.35]];
    for (const [nm, p, yaw] of sk) {
      const rb = this.grp('pelvis', boneId(nm));
      this.prism(rb, [0.25, -1.9, 0], [0, PI / 2, 0], [[-1.6, -1.8], [1.6, -1.8], [1.9, 1.6], [-1.9, 1.6]], 0.35, MAT.armor2, 0.1);
      this.box(rb, [0.0, 0, 0], [0.6, 0.6, 3.4], MAT.dsteel, [0, 0, 0], 0.1);
      this.box(rb, [0.45, -3.3, 0], [0.12, 0.35, 3.4], MAT.hazard, [0, 0, 0], 0.03);
      this.rattle.push({ bone: rb, parent: b, pos: p, yaw, axis: [0, 0, 1], k: 3.2, d: 0.12, amp: 1.0 });
    }
    this.lights.push({ type: 'run', bone: b, p: [3.9, 1.4, 1.6] }, { type: 'run', bone: b, p: [3.9, 1.4, -1.6] });
    this.cyl(b, [3.8, 1.4, 1.6], [4.05, 1.4, 1.6], 0.18, 0.12, MAT.runRed, 8); this.cyl(b, [3.8, 1.4, -1.6], [4.05, 1.4, -1.6], 0.18, 0.12, MAT.runRed, 8);
  }
  buildTorso() {
    const b = this.grp('torso', boneId('torso'));
    // inner frame / spine
    this.cyl(b, [0, 0, 0], [0, 1.4, 0], 3.0, 3.0, MAT.dsteel, 28);
    this.box(b, [0, 3.6, 0], [6.5, 4.4, 7.2], MAT.dark, [0, 0, 0], 0.35); // abdomen core
    // abdomen armour bands (layered)
    for (let i = 0; i < 3; i++) {
      const y = 1.9 + i * 1.45; const w = 8.0 + i * 0.6;
      this.prism(b, [3.4 + i * 0.25, y, 0], [0, PI / 2, deg(-8 - i * 3)], [[-w / 2, -0.75], [w / 2, -0.75], [w / 2 + 0.3, 0.75], [-w / 2 - 0.3, 0.75]], 0.6, i === 1 ? MAT.armor2 : MAT.armor, 0.12);
      this.prism(b, [-3.3 - i * 0.15, y, 0], [0, PI / 2, deg(6)], [[-w / 2, -0.75], [w / 2, -0.75], [w / 2 + 0.2, 0.75], [-w / 2 - 0.2, 0.75]], 0.5, MAT.dark, 0.1);
    }
    // chest block
    this.box(b, [0.2, 10.0, 0], [8.8, 8.0, 12.5], MAT.dark, [0, 0, 0], 0.5);
    // front chest armour: two big plates with a centre keel
    for (const s of [-1, 1]) {
      this.prism(b, [4.6, 10.3, s * 3.2], [0, PI / 2 + s * 0.12, deg(-10)], [[-3.6, -3.4], [3.0, -3.8], [3.4, 2.6], [1.0, 4.0], [-3.8, 3.2]].map(p => [p[0] * s, p[1]]), 1.0, MAT.armor, 0.28);
      this.B.decal(b, [5.35, 9.0, s * 3.6], [0.97, -0.1, s * 0.15], [-s * 0.15, 0, s], 2.4, 2.4, s > 0 ? 18 : 19, DECAL_BLACK, 0.06);
      this.B.decal(b, [5.2, 11.6, s * 2.6], [0.97, 0.1, s * 0.12], [-s * 0.12, 0, s], 3.2, 0.8, 0 + (s > 0 ? 3 : 6), DECAL_BLACK, 0.08);
      // side armour slabs
      this.prism(b, [0.4, 9.6, s * 6.6], [0, 0, 0], [[-4.4, -3.6], [3.6, -3.9], [4.2, 3.0], [-3.8, 3.8]], 0.9, MAT.armor2, 0.22);
      this.box(b, [0.0, 7.4, s * 7.1], [6.0, 0.35, 0.3], MAT.hazard, [0, 0, 0], 0.05);
      this.hatch(b, [-1.4, 10.5, s * 7.08], [1, 0, 0], [0, 1, 0], [0, 0, s], 1.8, 2.2, 40 + (s > 0 ? 1 : 2));
      this.B.decal(b, [1.8, 11.5, s * 7.08], [0, 0, s], [-s, 0, 0], 3.0, 0.75, 9, DECAL_BLACK, 0.06);
      // shoulder housing
      this.cyl(b, [0.5, 10.6, s * 6.4], [0.5, 10.6, s * 8.4], 2.6, 2.6, MAT.dsteel, 24, { capEdge: true });
      this.cyl(b, [0.5, 10.6, s * 8.3], [0.5, 10.6, s * 8.7], 2.75, 2.7, MAT.oily, 24);
      this.boltRing(b, [0.5, 10.6, s * 8.7], [0, 0, s], 2.35, 18, 0.11);
      // floodlight pods on upper chest corners
      this.box(b, [4.9, 13.2, s * 5.2], [1.4, 1.2, 2.0], MAT.dsteel, [0, 0, 0], 0.15);
      this.cyl(b, [5.5, 13.2, s * 5.2], [5.65, 13.15, s * 5.2], 0.55, 0.55, MAT.flood, 18, { cap1: true });
      this.cyl(b, [5.4, 13.2, s * 5.2], [5.9, 13.2, s * 5.2], 0.68, 0.7, MAT.dsteel, 18, { cap1: false, cap0: false });
      this.lights.push({ type: 'flood', bone: b, p: [5.9, 13.15, s * 5.2], dir: V.norm([1, -0.28, s * 0.08]) });
      // running lights on shoulders
      this.cyl(b, [0.5, 13.3, s * 8.0], [0.5, 13.6, s * 8.0], 0.2, 0.15, MAT.runRed, 8);
      this.lights.push({ type: 'run', bone: b, p: [0.5, 13.7, s * 8.0] });
      // handrails on shoulder top (human scale)
      this.rail(b, [-2.5, 14.05, s * 4.0], [2.8, 14.05, s * 4.0], [0, 1, 0]);
      this.ladder(b, [-4.6, 6.5, s * 6.1], [0, 1, 0], 7.4, [0, 0, 1]);
    }
    // centre keel and collar
    this.box(b, [5.1, 9.6, 0], [1.3, 6.4, 1.6], MAT.accent, [0, 0, deg(-10)], 0.2);
    this.box(b, [5.65, 10.0, 0], [0.12, 4.0, 1.7], MAT.hazard, [0, 0, deg(-10)], 0.03);
    this.box(b, [0.4, 14.1, 0], [8.6, 0.8, 12.0], MAT.armor2, [0, 0, 0], 0.25); // top deck
    this.box(b, [2.6, 13.4, 0], [3.6, 1.8, 6.4], MAT.dsteel, [0, 0, 0], 0.3); // neck socket
    this.cyl(b, [3.2, 13.2, 0], [3.2, 14.8, 0], 1.9, 1.7, MAT.oily, 20);
    this.boltRing(b, [3.2, 14.8, 0], [0, 1, 0], 1.55, 14, 0.09);
    // back: reactor housing & vents & stacks
    this.box(b, [-5.0, 9.8, 0], [3.6, 9.4, 9.6], MAT.armor2, [0, 0, 0], 0.4);
    this.box(b, [-6.9, 9.2, 0], [0.4, 6.0, 5.6], MAT.dark, [0, 0, 0], 0.1);
    for (const s of [-1, 1]) {
      this.vents(b, [-6.85, 10.0, s * 3.1], [0, 0, -s], [0, 1, 0], [-1, 0, 0], 2.3, 5.0, 12, true);
      this.vents(b, [-3.0, 12.4, s * 7.1], [1, 0, 0], [0, 1, 0], [0, 0, s], 2.6, 1.6, 6, true);
      // exhaust stacks
      const base = [-5.4, 14.2, s * 3.0], top = [-6.2, 20.6, s * 3.3];
      this.cyl(b, base, top, 1.15, 1.0, MAT.dsteel, 20, { cap1: false });
      this.cyl(b, V.add(top, [0, -0.2, 0]), V.add(top, [0, 0.35, 0]), 1.2, 1.25, MAT.dark, 20, { cap1: false, cap0: false });
      this.cyl(b, V.add(top, [0, -0.6, 0]), V.add(top, [0, 0.3, 0]), 0.85, 0.85, MAT.ventGlow, 16, { cap0: true, cap1: false });
      for (let k = 0; k < 4; k++) { const p = V.lerp(base, top, 0.18 + k * 0.2); this.cyl(b, V.add(p, [0, -0.15, 0]), V.add(p, [0, 0.15, 0]), 1.25, 1.25, MAT.oily, 20); }
      this.box(b, V.lerp(base, top, 0.5).map((v, i) => v + [0.9, 0, s * 0.9][i]), [0.15, 5.0, 0.35], MAT.hazard, [0, 0, deg(5)], 0.03);
      this.lights.push({ type: 'run', bone: b, p: V.add(top, [0.0, 0.55, s * 1.1]) });
      this.cyl(b, V.add(top, [0, 0.3, s * 1.1]), V.add(top, [0, 0.6, s * 1.1]), 0.16, 0.12, MAT.runRed, 8);
      this.lights.push({ type: 'vent', bone: b, p: V.add(top, [0, 0.4, 0]) });
      // antenna on stack
      const ab = this.grp('torso', boneId('antStack' + (s > 0 ? 'L' : 'R')));
      this.cyl(ab, [0, 0, 0], [0, 5.0, 0], 0.07, 0.025, MAT.dsteel, 6); this.cyl(ab, [0, 0, 0], [0, 0.6, 0], 0.16, 0.12, MAT.dark, 8);
      this.antennas.push({ bone: ab, parent: b, pos: V.add(top, [0.6, 0.2, -s * 0.8]), k: 1.6, d: 0.08 });
      // hoses from back to stacks
      this.B.tube(b, [[-6.7, 8.0, s * 2.0], [-7.6, 11.0, s * 2.6], [-7.2, 14.0, s * 3.2], [-6.2, 15.5, s * 3.0]], 0.28, 8, MAT.rubber);
    }
    this.B.decal(b, [-6.82, 13.2, 0], [-1, 0, 0], [0, 0, 1], 4.0, 1.0, 12, DECAL_WHITE, 0.32);
    this.B.decal(b, [-6.83, 6.6, 0], [-1, 0, 0], [0, 0, 1], 2.0, 2.0, 25, DECAL_YEL, 0.32);
    // chest bolts
    for (const s of [-1, 1]) this.boltRow(b, [4.4, 6.6, s * 1.2], [4.4, 6.6, s * 5.6], 8, [0.95, -0.2, 0]);
    // lifting eyes (crane attachment)
    for (const s of [-1, 1]) for (const f of [-1, 1]) this.cyl(b, [f * 2.6, 14.5, s * 4.5], [f * 2.6, 15.5, s * 4.5], 0.35, 0.3, MAT.hazard, 8);
    // neck pistons
    for (const s of [-1, 1]) this.piston('neckP' + s, 'torso', [1.2, 13.2, s * 2.4], 'head', [-1.6, 0.6, s * 2.2], 0.32, 'torso', { lb: 1.6, lr: 1.8 });
  }
  buildHead() {
    const b = this.grp('head', boneId('head'));
    // neck pivot at origin; head body forward
    this.cyl(b, [0, -0.6, 0], [0, 0.6, 0], 1.6, 1.6, MAT.dsteel, 20);
    // main shell (hollow-ish: build walls so cockpit fits). Interior volume: x[0.6,4.2], y[0.4,3.2], z[-1.6,1.6]
    this.box(b, [0.2, 0.25, 0], [6.0, 0.5, 6.6], MAT.dark, [0, 0, 0], 0.15); // floor slab
    this.box(b, [-1.4, 2.0, 0], [2.6, 3.8, 6.6], MAT.armor2, [0, 0, 0], 0.35); // rear block
    this.box(b, [1.6, 3.85, 0], [6.4, 0.55, 6.6], MAT.armor, [0, 0, deg(-4)], 0.25); // roof
    for (const s of [-1, 1]) {
      this.box(b, [1.6, 2.05, s * 3.0], [5.6, 3.6, 0.6], MAT.armor, [0, 0, 0], 0.2); // side walls
      // sensor pods
      this.cyl(b, [2.2, 2.6, s * 3.3], [2.2, 2.6, s * 4.4], 0.9, 0.85, MAT.dsteel, 18);
      this.cyl(b, [2.2, 2.6, s * 4.4], [2.2, 2.6, s * 4.6], 0.7, 0.6, MAT.dark, 18);
      this.cyl(b, [2.9, 2.6, s * 4.0], [3.35, 2.6, s * 4.0], 0.42, 0.42, MAT.dsteel, 14, { cap1: false });
      this.cyl(b, [3.3, 2.6, s * 4.0], [3.32, 2.6, s * 4.0], 0.36, 0.36, MAT.visor, 14);
      this.lights.push({ type: 'run', bone: b, p: [2.2, 3.6, s * 4.0] }); this.cyl(b, [2.2, 3.45, s * 4.0], [2.2, 3.75, s * 4.0], 0.14, 0.1, MAT.runRed, 8);
      // cheek armour
      this.prism(b, [3.3, 1.5, s * 3.05], [0, 0, 0], [[-1.6, -1.2], [1.8, -0.9], [1.4, 1.0], [-1.6, 1.3]], 0.7, MAT.accent, 0.12);
      // head floodlights
      this.box(b, [3.9, 0.7, s * 2.4], [0.8, 0.7, 1.1], MAT.dsteel, [0, 0, 0], 0.1);
      this.cyl(b, [4.25, 0.7, s * 2.4], [4.35, 0.7, s * 2.4], 0.3, 0.3, MAT.flood, 12);
      this.lights.push({ type: 'hflood', bone: b, p: [4.4, 0.7, s * 2.4], dir: V.norm([1, -0.12, s * 0.05]) });
      // antennas
      const ab = this.grp('head', boneId('antHead' + (s > 0 ? 'L' : 'R')));
      this.cyl(ab, [0, 0, 0], [0, 4.5, 0], 0.05, 0.02, MAT.dsteel, 6); this.cyl(ab, [0, 0, 0], [0, 0.4, 0], 0.12, 0.1, MAT.dark, 8);
      this.cyl(ab, [0, 4.4, 0], [0, 4.6, 0], 0.07, 0.07, MAT.runRed, 6);
      this.antennas.push({ bone: ab, parent: b, pos: [-1.8, 4.1, s * 2.6], k: 2.2, d: 0.06 });
    }
    // canopy frame (thick bezel) — front opening x ~ 4.4, y 0.7..3.5, z -2.7..2.7
    this.box(b, [4.35, 3.45, 0], [0.9, 0.55, 6.2], MAT.armor, [0, 0, deg(-25)], 0.12);
    this.box(b, [4.6, 0.6, 0], [1.2, 0.7, 6.2], MAT.armor, [0, 0, deg(20)], 0.15);
    for (const s of [-1, 1]) this.box(b, [4.5, 2.0, s * 2.95], [1.0, 3.2, 0.6], MAT.armor, [0, s * deg(12), 0], 0.12);
    this.box(b, [4.62, 2.05, 0], [0.35, 3.0, 0.32], MAT.dark, [0, 0, deg(-18)], 0.06); // centre strut
    // visor strip above canopy
    this.box(b, [4.62, 3.85, 0], [0.4, 0.22, 5.4], MAT.visor, [0, 0, deg(-25)], 0.04);
    this.box(b, [4.5, 4.05, 0], [0.8, 0.25, 6.0], MAT.dsteel, [0, 0, deg(-25)], 0.06);
    // canopy glass (two panes) — forward pass mesh
    const G = this.glassB; const gb = b;
    for (const s of [-1, 1]) {
      const pts = [[4.3, 0.95, s * 0.15], [4.3, 0.95, s * 2.65], [4.95, 3.15, s * 2.55], [4.95, 3.15, s * 0.15]];
      // slightly curved: subdivide
      const nU = 8, nV = 8; const base = G.vc;
      for (let j = 0; j <= nV; j++) for (let i = 0; i <= nU; i++) {
        const u = i / nU, v = j / nV; const p0 = V.lerp(pts[0], pts[1], u), p1 = V.lerp(pts[3], pts[2], u); let p = V.lerp(p0, p1, v);
        const bulge = Math.sin(u * PI) * Math.sin(v * PI) * 0.12; p = V.add(p, [bulge * 0.9, -bulge * 0.3, 0]);
        G.vert(p, V.norm([0.95, -0.3, s * 0.05]), [u * 2.5 + (s > 0 ? 3 : 0), v * 2.4], MAT.glass, gb, 0);
      }
      for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const a = base + j * (nU + 1) + i; G.quad(a, a + 1, a + nU + 2, a + nU + 1); }
    }
    // top armour & details
    this.prism(b, [0.6, 4.35, 0], [PI / 2, 0, 0], [[-3.2, -2.6], [3.6, -2.2], [3.6, 2.2], [-3.2, 2.6]], 0.45, MAT.armor2, 0.12);
    this.box(b, [-0.8, 4.75, 0], [1.6, 0.5, 2.0], MAT.dsteel, [0, 0, 0], 0.1);
    this.B.decal(b, [1.6, 4.6, 1.6], [0, 1, 0], [1, 0, 0], 1.6, 1.6, 20, DECAL_BLACK, 0.03);
    for (const s of [-1, 1]) this.B.decal(b, [1.0, 2.6, s * 3.31], [0, 0, s], [s, 0, 0], 2.6, 0.65, 4, DECAL_BLACK, 0.02);
    // ===== cockpit interior =====
    const ci = mat([0.05, 0.052, 0.055], MT.PAINT, 0.6, 0, 31);
    this.box(b, [1.0, 0.95, 0], [1.2, 1.1, 1.3], ci, [0, 0, 0], 0.1); // seat base
    this.box(b, [0.55, 1.95, 0], [0.35, 1.6, 1.2], mat([0.07, 0.06, 0.05], MT.RUBBER, 0.7, 0, 0), [0, 0, deg(10)], 0.12); // seat back
    // main console in front of pilot (angled)
    this.box(b, [3.2, 1.05, 0], [1.3, 0.55, 4.6], ci, [0, 0, deg(-18)], 0.08);
    this.box(b, [3.45, 0.7, 0], [0.9, 0.6, 4.8], ci, [0, 0, 0], 0.08);
    // screens on console (instrument cells 0..5)
    const scr = (p, r, w, h, cell) => { this.B.box(b, { p, q: Q.euler(r[0], r[1], r[2]) }, [0.05, h + 0.08, w + 0.08], MAT.dsteel, 0.02); const q = Q.euler(r[0], r[1], r[2]); const n = Q.rot(q, [1, 0, 0]); const rt = Q.rot(q, [0, 0, 1]);
      const m = mat([1, 1, 1], MT.SCREEN, 0.2, 0, cell); const up = Q.rot(q, [0, 1, 0]); const c = V.madd(p, n, -0.035);
      const q4 = [V.add(V.madd(c, rt, w / 2), V.mul(up, -h / 2)), V.add(V.madd(c, rt, -w / 2), V.mul(up, -h / 2)), V.add(V.madd(c, rt, -w / 2), V.mul(up, h / 2)), V.add(V.madd(c, rt, w / 2), V.mul(up, h / 2))];
      const nn = V.neg(n); const base = this.B.vc; const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let i = 0; i < 4; i++) this.B.vert(q4[i], nn, uv[i], m, b, 0); this.B.quad(base, base + 2, base + 1, base); this.B.quad(base, base + 3, base + 2, base);
    };
    // screens face the pilot (normal -x): console top surface tilted toward pilot
    scr([2.75, 1.42, -1.15], [0, 0, deg(-58)], 0.95, 0.62, 0);
    scr([2.75, 1.42, 0.0], [0, 0, deg(-58)], 0.95, 0.62, 1);
    scr([2.75, 1.42, 1.15], [0, 0, deg(-58)], 0.95, 0.62, 2);
    scr([2.2, 1.7, -2.05], [0, deg(-40), deg(-30)], 0.8, 0.6, 3);
    scr([2.2, 1.7, 2.05], [0, deg(40), deg(-30)], 0.8, 0.6, 4);
    scr([2.0, 3.2, 0.0], [0, 0, deg(-125)], 1.3, 0.38, 5);
    // side consoles
    for (const s of [-1, 1]) {
      this.box(b, [1.8, 1.0, s * 2.05], [2.4, 1.2, 0.7], ci, [0, 0, 0], 0.08);
      this.box(b, [1.3, 1.65, s * 1.0], [0.6, 0.1, 0.35], ci, [0, 0, 0], 0.03); // armrest
      this.cyl(b, [1.45, 1.65, s * 1.0], [1.55, 2.05, s * 1.0], 0.06, 0.06, MAT.dsteel, 8); // stick
      this.cyl(b, [1.55, 2.0, s * 1.0], [1.58, 2.22, s * 1.0], 0.085, 0.07, mat([0.03, 0.03, 0.03], MT.RUBBER, 0.6, 0, 0), 10);
      // inner frame struts & cabling
      this.box(b, [2.4, 2.4, s * 2.6], [3.4, 0.12, 0.12], MAT.dsteel, [0, 0, deg(-6)], 0.02);
      this.B.tube(b, [[0.3, 3.4, s * 2.4], [1.6, 3.45, s * 2.5], [3.0, 3.3, s * 2.55]], 0.06, 6, MAT.rubber);
      // button rows (status lights)
      for (let k = 0; k < 6; k++) this.box(b, [1.2 + k * 0.28, 1.62, s * 2.0], [0.1, 0.04, 0.1], k % 3 === 0 ? MAT.amber : MAT.status, [0, 0, 0], 0.01);
      for (let k = 0; k < 4; k++) this.box(b, [3.3, 1.38 + k * 0.0, s * (0.6 + k * 0.42)], [0.08, 0.05, 0.08], k === 1 ? MAT.amber : MAT.status, [0, 0, deg(-18)], 0.01);
    }
    this.box(b, [1.6, 3.45, 0], [2.6, 0.18, 2.4], ci, [0, 0, 0], 0.05); // overhead panel
    for (let k = 0; k < 5; k++) this.box(b, [1.0 + k * 0.4, 3.35, 0.6], [0.12, 0.05, 0.12], k == 2 ? mat([1, 0.1, 0.05], MT.EMIT, 8, 0, 0) : MAT.status, [0, 0, 0], 0.01);
    this.box(b, [1.4, 3.36, -0.7], [1.2, 0.03, 0.06], MAT.cabin, [0, 0, 0], 0.01);
    // interior lining: dark painted panels with ribs over the armour shell
    const lin = mat([0.085, 0.09, 0.095], MT.PAINT, 0.55, 0, 32);
    this.box(b, [1.7, 3.5, 0], [5.0, 0.06, 5.3], lin, [0, 0, deg(-4)], 0.01);
    for (const s of [-1, 1]) { this.box(b, [1.6, 2.05, s * 2.67], [4.4, 3.0, 0.05], lin, [0, 0, 0], 0.01); for (let k = 0; k < 4; k++) this.box(b, [0.2 + k * 1.15, 2.05, s * 2.62], [0.12, 2.9, 0.08], MAT.dsteel, [0, 0, 0], 0.02); }
    for (let k = 0; k < 4; k++) this.box(b, [0.2 + k * 1.15, 3.45, 0], [0.14, 0.1, 5.2], MAT.dsteel, [0, 0, deg(-4)], 0.02);
    this.cockpitEye = [1.25, 2.55, 0];
  }
  buildLeg(s) {
    const side = s > 0 ? 'R' : 'L'; const g = 'leg' + side;
    const th = this.grp(g, boneId('thigh' + side)), sh = this.grp(g, boneId('shin' + side)), mt = this.grp(g, boneId('meta' + side));
    const ft = this.grp('foot' + side, boneId('foot' + side));
    const { L1, L2, L3 } = LEG;
    // ---- thigh (origin hip, -Y to knee, +Z hinge axis to mech right) ----
    this.cyl(th, [0, 0, -1.6], [0, 0, 1.6], 2.1, 2.1, MAT.oily, 22);
    this.box(th, [0.2, -L1 * 0.5, 0], [3.2, L1 - 1.6, 2.8], MAT.dark, [0, 0, 0], 0.35);
    this.prism(th, [0.9, -L1 * 0.48, s * 1.55], [0, 0, 0], [[-1.8, -4.4], [2.0, -4.0], [2.4, 3.6], [-1.0, 4.6], [-2.2, 2.0]], 0.7, MAT.armor, 0.2);
    this.prism(th, [0.9, -L1 * 0.48, -s * 1.5], [0, 0, 0], [[-1.6, -4.0], [1.8, -3.6], [2.0, 3.2], [-1.6, 3.8]], 0.5, MAT.armor2, 0.15);
    this.box(th, [1.9, -L1 * 0.5, 0], [0.6, L1 * 0.6, 2.2], MAT.armor, [0, 0, 0], 0.2);
    this.box(th, [2.25, -L1 * 0.62, 0], [0.12, 2.4, 2.2], MAT.hazard, [0, 0, 0], 0.03);
    this.B.decal(th, [1.2, -L1 * 0.36, s * 1.92], [0, 0, s], [s, 0, 0], 2.6, 0.65, 1 + (s > 0 ? 0 : 7), DECAL_BLACK, 0.04);
    this.B.decal(th, [0.9, -L1 * 0.62, s * 1.92], [0, 0, s], [s, 0, 0], 1.6, 1.6, 24, DECAL_BLACK, 0.04);
    this.boltRow(th, [-1.2, -1.8, s * 1.92], [-1.2, -L1 + 2.2, s * 1.92], 10, [0, 0, s]);
    this.hatch(th, [-1.45, -L1 * 0.55, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 1.5, 2.0, 44);
    // ---- knee joint ----
    this.cyl(sh, [0, 0, -1.9], [0, 0, 1.9], 2.0, 2.0, MAT.dsteel, 24, { capEdge: true });
    this.cyl(sh, [0, 0, -2.05], [0, 0, -1.85], 2.15, 2.15, MAT.oily, 24); this.cyl(sh, [0, 0, 1.85], [0, 0, 2.05], 2.15, 2.15, MAT.oily, 24);
    this.boltRing(sh, [0, 0, s * 2.05], [0, 0, s], 1.7, 12, 0.1);
    this.prism(sh, [1.3, 0.4, 0], [0, PI / 2, 0], [[-1.9, -1.4], [1.9, -1.4], [1.6, 1.6], [-1.6, 1.6]], 1.4, MAT.accent, 0.25); // knee cap
    this.lights.push({ type: 'run', bone: sh, p: [2.1, 0.4, s * 1.2] }); this.cyl(sh, [1.95, 0.4, s * 1.2], [2.2, 0.4, s * 1.2], 0.14, 0.1, MAT.runRed, 8);
    // ---- shin (origin knee, -Y to hock) ----
    this.box(sh, [-0.3, -L2 * 0.5, 0], [2.4, L2 - 1.5, 2.6], MAT.dark, [0, 0, 0], 0.3);
    this.prism(sh, [0.6, -L2 * 0.45, 0], [0, PI / 2, 0], [[-1.5, -4.6], [1.5, -4.6], [1.8, 4.0], [0, 4.8], [-1.8, 4.0]], 0.8, MAT.armor, 0.22);
    for (const k of [-1, 1]) this.box(sh, [-0.4, -L2 * 0.5, k * 1.45], [1.6, L2 * 0.6, 0.35], MAT.armor2, [0, 0, 0], 0.1);
    this.box(sh, [1.1, -L2 * 0.78, 0], [0.12, 1.8, 1.9], MAT.hazard, [0, 0, 0], 0.03);
    this.B.decal(sh, [1.08, -L2 * 0.3, 0], [1, 0, 0], [0, 0, -1], 1.4, 1.4, 16 + (s > 0 ? 6 : 7), DECAL_BLACK, 0.06);
    this.boltRow(sh, [-1.5, -2.0, 0.8], [-1.5, -L2 + 2.0, 0.8], 9, [-1, 0, 0]);
    this.boltRow(sh, [-1.5, -2.0, -0.8], [-1.5, -L2 + 2.0, -0.8], 9, [-1, 0, 0]);
    this.vents(sh, [-1.55, -L2 * 0.3, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], 1.4, 1.8, 6, false);
    // ---- hock ----
    this.cyl(mt, [0, 0, -1.5], [0, 0, 1.5], 1.55, 1.55, MAT.dsteel, 22, { capEdge: true });
    this.cyl(mt, [0, 0, -1.65], [0, 0, 1.65], 1.1, 1.1, MAT.oily, 16);
    this.box(mt, [-1.4, 0.2, 0], [1.4, 1.6, 2.4], MAT.accent, [0, 0, 0.3], 0.2); // hock spur cap
    // ---- meta (origin hock, -Y to ankle) ----
    this.box(mt, [0, -L3 * 0.5, 0], [1.9, L3 - 1.4, 2.1], MAT.dark, [0, 0, 0], 0.25);
    this.prism(mt, [-0.75, -L3 * 0.5, 0], [0, PI / 2, 0], [[-1.3, -3.0], [1.3, -3.0], [1.5, 3.0], [-1.5, 3.0]], 0.6, MAT.armor, 0.18);
    this.box(mt, [0.95, -L3 * 0.45, 0], [0.4, L3 * 0.6, 1.4], MAT.armor2, [0, 0, 0], 0.1);
    this.B.decal(mt, [-1.08, -L3 * 0.5, 0], [-1, 0, 0], [0, 0, 1], 1.2, 1.2, 29, DECAL_YEL, 0.04);
    // ---- foot (origin sole centre under ankle, x fwd) ----
    const aH = LEG.ankleH;
    this.cyl(ft, [0, aH, -1.3], [0, aH, 1.3], 1.25, 1.25, MAT.oily, 18); // ankle
    this.box(ft, [-0.8, 0.85, 0], [6.2, 1.7, 3.6], MAT.dark, [0, 0, 0], 0.4); // heel pad body
    this.box(ft, [-0.8, 0.22, 0], [6.5, 0.44, 3.9], MAT.dsteel, [0, 0, 0], 0.15); // sole plate
    this.prism(ft, [-0.5, 1.85, 0], [PI / 2, 0, 0], [[-3.6, -1.6], [2.6, -1.9], [3.0, 1.9], [-3.6, 1.6]], 0.5, MAT.armor, 0.15);
    for (const k of [-1, 1]) { this.box(ft, [-0.8, 1.0, k * 2.0], [5.6, 0.9, 0.18], MAT.hazard, [0, 0, 0], 0.03); }
    this.B.decal(ft, [-1.5, 2.12, 0], [0, 1, 0], [1, 0, 0], 2.2, 0.55, 10 + (s > 0 ? 0 : 1), DECAL_BLACK, 0.03);
    this.lights.push({ type: 'run', bone: ft, p: [-3.9, 1.2, s * 1.0] }); this.cyl(ft, [-3.85, 1.2, s * 1.0], [-4.1, 1.2, s * 1.0], 0.15, 0.12, MAT.runRed, 8);
    // toes: hinge positions & directions (match crater footprint)
    const toes = [[1.0, -2.55, 'T0'], [1.1, 0, 'T1'], [1.0, 2.55, 'T2']];
    this.toes = this.toes || {}; this.toes[side] = [];
    for (const [hx, endZ, nm] of toes) {
      const tb = this.grp('foot' + side, boneId('toe' + nm + side));
      const dir = V.norm([4.6, 0, endZ]); const len = Math.hypot(4.6, endZ) + 0.2;
      // toe built along +X in its frame
      this.cyl(tb, [0, 0, -0.75], [0, 0, 0.75], 0.85, 0.85, MAT.oily, 14);
      this.box(tb, [len * 0.45, -0.35, 0], [len * 0.9, 1.1, 1.5], MAT.dark, [0, 0, 0], 0.25);
      this.prism(tb, [len * 0.45, 0.25, 0], [PI / 2, 0, 0], [[-len * 0.45, -0.75], [len * 0.38, -0.6], [len * 0.52, 0], [len * 0.38, 0.6], [-len * 0.45, 0.75]], 0.4, MAT.armor, 0.12);
      this.prism(tb, [len * 0.95, -0.55, 0], [0, 0, deg(-15)], [[-0.6, -0.4], [0.9, -0.75], [0.6, 0.5], [-0.6, 0.55]], 1.1, MAT.dsteel, 0.15); // claw
      this.toes[side].push({ bone: tb, hinge: [hx, 0.85, endZ === 0 ? 0 : Math.sign(endZ) * 0.6], dir, len });
    }
    const sp = this.grp('foot' + side, boneId('spur' + side));
    this.cyl(sp, [0, 0, -0.6], [0, 0, 0.6], 0.7, 0.7, MAT.oily, 12);
    this.box(sp, [1.0, -0.2, 0], [2.2, 0.9, 1.1], MAT.dark, [0, 0, 0], 0.2);
    this.prism(sp, [2.0, -0.4, 0], [0, 0, deg(-10)], [[-0.4, -0.3], [0.8, -0.6], [0.4, 0.4], [-0.4, 0.5]], 0.9, MAT.dsteel, 0.12);
    this.toes[side].push({ bone: sp, hinge: [-3.6, 0.75, 0], dir: [-1, 0, 0], len: 2.4, spur: true });
    // pistons: knee extensor (thigh front -> shin front), hock (shin back -> meta back), ankle (meta front -> foot top), hip (pelvis -> thigh back)
    for (const k of [-1, 1]) {
      this.piston('pKnee' + side + k, 'thigh' + side, [1.4, -2.2, k * 0.9], 'shin' + side, [0.9, -2.6, k * 0.9], 0.45, g, { lb: 4.6, lr: 5.2 });
      this.piston('pHock' + side + k, 'shin' + side, [-1.3, -3.2, k * 1.0], 'meta' + side, [-0.9, -2.2, k * 0.95], 0.42, g, { lb: 4.4, lr: 4.6 });
    }
    this.piston('pAnk' + side, 'meta' + side, [0.9, -3.2, 0], 'foot' + side, [1.6, 1.9, 0], 0.38, 'foot' + side, { lb: 2.6, lr: 2.8 });
    this.piston('pHip' + side, 'pelvis', [-2.4, -1.2, s * 3.6], 'thigh' + side, [-1.4, -3.8, 0], 0.5, g, { lb: 3.4, lr: 4.0 });
    // cables (verlet) hip -> shin, meta -> foot
    this.cableDefs.push({ a: 'pelvis', pa: [-1.6, -0.8, s * 4.6], b: 'shin' + side, pb: [-1.3, -1.5, s * 1.4], n: 14, r: 0.16, slack: 1.12 });
    this.cableDefs.push({ a: 'thigh' + side, pa: [-1.4, -6.5, -s * 1.3], b: 'meta' + side, pb: [-0.9, -1.0, -s * 1.0], n: 14, r: 0.12, slack: 1.15 });
    // thigh rattle plate
    const tp = this.grp(g, boneId('thPlate' + side));
    this.prism(tp, [0, -1.6, 0.25], [0, 0, 0], [[-1.4, -1.6], [1.4, -1.6], [1.6, 1.4], [-1.6, 1.4]], 0.3, MAT.accent, 0.08);
    this.rattle.push({ bone: tp, parent: th, pos: [0.4, -2.0, s * 2.1], yaw: 0, axis: [1, 0, 0], k: 4.0, d: 0.1, amp: 0.6, side: s });
  }
  buildArm(s) {
    const side = s > 0 ? 'R' : 'L'; const g = 'arm' + side;
    const ua = this.grp(g, boneId('uarm' + side)), fa = this.grp(g, boneId('farm' + side)), hd = this.grp(g, boneId('hand' + side));
    // upper arm: origin shoulder, -Y to elbow (len 9)
    this.cyl(ua, [0, 0, -s * 1.6], [0, 0, s * 1.8], 2.1, 2.1, MAT.oily, 22);
    this.box(ua, [0, -4.6, 0], [2.6, 7.4, 2.8], MAT.dark, [0, 0, 0], 0.3);
    this.prism(ua, [0.2, -4.2, s * 1.5], [0, 0, 0], [[-1.6, -3.4], [1.6, -3.4], [1.9, 3.0], [-1.9, 3.4]], 0.6, MAT.armor2, 0.15);
    this.box(ua, [1.45, -4.5, 0], [0.3, 4.4, 1.6], MAT.armor, [0, 0, 0], 0.1);
    this.B.decal(ua, [0.3, -5.0, s * 1.82], [0, 0, s], [s, 0, 0], 1.6, 1.6, 30, DECAL_BLACK, 0.03);
    // pauldron (rattle)
    const pd = this.grp(g, boneId('pauld' + side));
    this.prism(pd, [0, 0, 0], [PI / 2, 0, 0], [[-3.6, -2.6], [3.4, -2.8], [3.8, 2.6], [-3.2, 2.4]], 0.9, MAT.armor, 0.3);
    this.prism(pd, [0.2, -1.2, s * 2.7], [0, 0, 0], [[-3.4, -1.8], [3.2, -2.0], [3.6, 1.5], [-3.4, 1.6]], 0.6, MAT.armor, 0.25);
    this.box(pd, [0.2, 0.5, 0], [6.0, 0.2, 0.5], MAT.hazard, [0, 0, 0], 0.04);
    this.B.decal(pd, [0.4, -1.1, s * 3.04], [0, 0, s], [s, 0, 0], 3.2, 0.8, 2 + (s > 0 ? 0 : 3), DECAL_BLACK, 0.03);
    this.B.decal(pd, [0.4, 0.47, 0], [0, 1, 0], [1, 0, 0], 1.8, 1.8, 37, DECAL_RED, 0.03);
    this.rattle.push({ bone: pd, parent: boneId('torso'), pos: [0.4, 13.6, s * 9.2], yaw: 0, axis: [1, 0, 0], k: 2.6, d: 0.12, amp: 0.8, side: s });
    // elbow
    this.cyl(fa, [0, 0, -1.6], [0, 0, 1.6], 1.7, 1.7, MAT.dsteel, 20, { capEdge: true });
    this.boltRing(fa, [0, 0, s * 1.6], [0, 0, s], 1.35, 10, 0.09);
    // forearm (origin elbow, -Y to wrist, len 8.5) heavy
    this.box(fa, [0, -4.4, 0], [3.0, 7.0, 3.2], MAT.dark, [0, 0, 0], 0.35);
    this.prism(fa, [0.3, -4.6, 0], [0, PI / 2, 0], [[-1.9, -3.6], [1.9, -3.6], [2.2, 3.0], [-2.2, 3.0]], 3.9, MAT.armor, 0.3);
    this.box(fa, [1.95, -5.0, 0], [0.4, 3.4, 2.0], MAT.accent, [0, 0, 0], 0.1);
    this.vents(fa, [0.0, -4.0, s * 1.65], [1, 0, 0], [0, 1, 0], [0, 0, s], 2.0, 2.4, 7, false);
    this.box(fa, [2.2, -5.0, 0], [0.12, 2.4, 1.5], MAT.hazard, [0, 0, 0], 0.03);
    this.lights.push({ type: 'run', bone: fa, p: [2.2, -2.4, s * 1.0] }); this.cyl(fa, [2.0, -2.4, s * 1.0], [2.3, -2.4, s * 1.0], 0.14, 0.1, MAT.runRed, 8);
    // hand: palm + 3 fingers
    this.box(hd, [0, -0.9, 0], [2.0, 1.9, 2.6], MAT.dark, [0, 0, 0], 0.25);
    this.cyl(hd, [0, 0, -1.0], [0, 0, 1.0], 1.0, 1.0, MAT.oily, 14);
    for (let k = 0; k < 3; k++) {
      const z = (k - 1) * 0.85; const f1 = this.grp(g, boneId('fing' + side + k + 'a')), f2 = this.grp(g, boneId('fing' + side + k + 'b'));
      this.cyl(f1, [0, 0, -0.3], [0, 0, 0.3], 0.38, 0.38, MAT.oily, 10); this.box(f1, [0, -0.85, 0], [0.62, 1.7, 0.6], MAT.dsteel, [0, 0, 0], 0.12);
      this.cyl(f2, [0, 0, -0.28], [0, 0, 0.28], 0.33, 0.33, MAT.oily, 10); this.box(f2, [0, -0.7, 0], [0.55, 1.4, 0.55], MAT.dark, [0, 0, 0], 0.12);
      this.prism(f2, [0.05, -1.55, 0], [0, 0, 0], [[-0.25, 0.3], [0.3, 0.3], [0.1, -0.5]], 0.5, MAT.dsteel, 0.06);
      this.fingers = this.fingers || []; this.fingers.push({ side, k, a: f1, b: f2, z });
    }
    const th = this.grp(g, boneId('thumb' + side)); this.box(th, [0, -0.8, 0], [0.7, 1.6, 0.7], MAT.dsteel, [0, 0, 0], 0.12);
    this.thumbs = this.thumbs || {}; this.thumbs[side] = th;
    // arm pistons
    this.piston('pElb' + side, 'uarm' + side, [-1.5, -1.6, 0], 'farm' + side, [-1.6, -2.4, 0], 0.42, g, { lb: 4.2, lr: 4.6 });
    this.piston('pSh' + side, 'torso', [2.6, 8.2, s * 6.9], 'uarm' + side, [1.2, -2.8, 0], 0.38, g, { lb: 3.0, lr: 3.6 });
    this.cableDefs.push({ a: 'torso', pa: [-2.5, 12.6, s * 7.0], b: 'uarm' + side, pb: [-1.4, -3.2, s * 0.8], n: 12, r: 0.13, slack: 1.12 });
    this.cableDefs.push({ a: 'uarm' + side, pa: [-1.4, -6.0, -s * 0.6], b: 'farm' + side, pb: [-1.6, -4.5, -s * 0.8], n: 10, r: 0.1, slack: 1.15 });
  }
}
