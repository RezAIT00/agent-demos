// ===================================================================================
// 07 DOCK — floodlit concrete-and-steel assembly hall: walls, cranes, doors, rails, lights
// ===================================================================================
const DOCK = { x0: -52, x1: 24, z0: -34, z1: 34, H: 70, doorW: 26, doorH: 62, railY: 62 };
const DM = {
  conc: mat([0.42, 0.41, 0.39], MT.CONCRETE, 0.85, 0, 0.2),
  floor: mat([0.36, 0.355, 0.34], MT.CONCRETE, 0.8, 0, 1.0),
  rust: mat([0.28, 0.27, 0.26], MT.RUST, 0.5, 0.8, 11),
  yellow: mat([0.62, 0.42, 0.05], MT.PAINT, 0.5, 0, 21),
  blue: mat([0.08, 0.14, 0.2], MT.PAINT, 0.5, 0, 22),
  grate: mat([0.3, 0.3, 0.3], MT.GRATE, 0.5, 1, 23),
  sodium: mat([1.0, 0.62, 0.22], MT.LAMP, 3, 0, 0),
  beacon: mat([1.0, 0.45, 0.05], MT.EMIT, 9, 0, 0),
  weld: mat([0.7, 0.85, 1.0], MT.EMIT, 10, 0, 0),
  ext: mat([1.0, 0.7, 0.35], MT.LAMP, 11, 0, 0),
};
class DockModel {
  constructor() {
    this.B = new MeshBuilder(); this.lights = []; this.rng = new RNG(99);
    this.build(); this.mesh = this.B.build();
  }
  box(b, p, s, m, r = [0, 0, 0], bev = 0.15) { this.B.box(b, { p, q: Q.euler(r[0], r[1], r[2]) }, s, m, bev); }
  cyl(b, p0, p1, r0, r1, m, segs = 12, o = {}) { this.B.cyl(b, p0, p1, r0, r1, segs, m, o); }
  ibeam(b, p0, p1, h, w, m = DM.rust) { // I-beam between points (approx with 3 boxes)
    const d = V.sub(p1, p0), L = V.len(d), c = V.lerp(p0, p1, 0.5); const q = basisY(d, Math.abs(d[1]) / L > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    this.B.box(b, { p: c, q }, [w * 0.25, L, h], m, 0.03);
    this.B.box(b, { p: V.add(c, Q.rot(q, [0, 0, h / 2])), q }, [w, L, w * 0.12], m, 0.02);
    this.B.box(b, { p: V.add(c, Q.rot(q, [0, 0, -h / 2])), q }, [w, L, w * 0.12], m, 0.02);
  }
  rail(b, p0, p1, h = 1.1) { const n = Math.max(2, Math.round(V.dist(p0, p1) / 2) + 1);
    this.cyl(b, V.add(p0, [0, h, 0]), V.add(p1, [0, h, 0]), 0.03, 0.03, DM.yellow, 6); this.cyl(b, V.add(p0, [0, h / 2, 0]), V.add(p1, [0, h / 2, 0]), 0.025, 0.025, DM.yellow, 5);
    for (let i = 0; i < n; i++) { const p = V.lerp(p0, p1, i / (n - 1)); this.cyl(b, p, V.add(p, [0, h, 0]), 0.035, 0.035, DM.yellow, 5); } }
  worker(b, p, yaw, rng) {
    const q = Q.axis([0, 1, 0], yaw); const P = v => V.add(p, Q.rot(q, v)); const vest = rng.f() < 0.6 ? mat([0.55, 0.6, 0.05], MT.PAINT, 0.6, 0, 50) : mat([0.6, 0.25, 0.04], MT.PAINT, 0.6, 0, 51);
    const dark = mat([0.05, 0.055, 0.06], MT.PAINT, 0.8, 0, 52);
    for (const s of [-1, 1]) this.B.box(b, { p: P([0, 0.42, s * 0.11]), q }, [0.17, 0.84, 0.15], dark, 0.04);
    this.B.box(b, { p: P([0, 1.15, 0]), q }, [0.26, 0.62, 0.42], vest, 0.06);
    for (const s of [-1, 1]) this.B.box(b, { p: P([0.05, 1.12, s * 0.27]), q: Q.mul(q, Q.axis([0, 0, 1], rng.range(-0.3, 0.2))) }, [0.12, 0.6, 0.12], dark, 0.04);
    this.B.sphere(b, P([0, 1.6, 0]), 0.12, mat([0.35, 0.25, 0.2], MT.PAINT, 0.7, 0, 53), 8, 6);
    this.B.sphere(b, P([0, 1.66, 0]), 0.14, mat([0.95, 0.95, 0.9], MT.PAINT, 0.4, 0, 54), 8, 4, 0.7);
  }
  build() {
    const b = boneId('world'); const { x0, x1, z0, z1, H } = DOCK; const B = this.B; const rng = this.rng;
    // floor slab
    this.box(b, [(x0 + x1) / 2, -1.0, 0], [x1 - x0 + 6, 2.0, z1 - z0 + 6], DM.floor, [0, 0, 0], 0.05);
    // apron outside door (short concrete lip)
    this.box(b, [x1 + 3.0, -0.75, 0], [6.0, 1.5, 60], DM.floor, [0, 0, 0], 0.3);
    // floor features: pits, drain grates, rails embedded
    for (const z of [-14, 14]) this.box(b, [(x0 + x1) / 2, 0.02, z], [x1 - x0 - 4, 0.06, 0.5], DM.rust, [0, 0, 0], 0.02);
    for (let x = -46; x < 20; x += 8) this.box(b, [x, 0.03, 0], [1.2, 0.05, 3.0], DM.grate, [0, 0, 0], 0.01);
    // side walls with buttress columns
    for (const s of [-1, 1]) {
      const zw = s > 0 ? z1 : z0;
      this.box(b, [(x0 + x1) / 2, H / 2, zw + s * 1.5], [x1 - x0, H, 3.0], DM.conc, [0, 0, 0], 0.2);
      for (let x = x0 + 4; x <= x1 - 2; x += 12) {
        this.box(b, [x, H / 2, zw - s * 0.8], [2.2, H, 1.6], DM.conc, [0, 0, 0], 0.15);
        // steel column face
        this.ibeam(b, [x, 0, zw - s * 2.0], [x, H - 4, zw - s * 2.0], 1.2, 1.0);
        // sodium lamps at two levels
        for (const ly of [16, 40]) {
          const lp = [x, ly, zw - s * 3.2]; this.box(b, V.add(lp, [0, 0.4, s * 0.6]), [0.6, 0.3, 1.4], DM.rust, [0, 0, 0], 0.05);
          this.box(b, lp, [1.2, 0.5, 0.9], mat([0.1, 0.1, 0.1], MT.STEEL, 0.5, 1, 30), [0, 0, 0], 0.08);
          this.box(b, V.add(lp, [0, -0.28, 0]), [1.0, 0.08, 0.7], DM.sodium, [0, 0, 0], 0.02);
          this.lights.push({ type: 'sodium', p: V.add(lp, [0, -1.0, -s * 0.5]), level: ly });
        }
      }
      // catwalks along walls at 3 levels
      for (const cy of [14, 30, 46]) {
        this.box(b, [(x0 + x1) / 2, cy, zw - s * 4.0], [x1 - x0 - 2, 0.12, 3.2], DM.grate, [0, 0, 0], 0.01);
        this.ibeam(b, [x0 + 1, cy - 0.4, zw - s * 5.5], [x1 - 1, cy - 0.4, zw - s * 5.5], 0.6, 0.3);
        this.rail(b, [x0 + 1, cy, zw - s * 5.55], [x1 - 1, cy, zw - s * 5.55]);
        for (let x = x0 + 6; x < x1; x += 12) this.box(b, [x, cy - 0.9, zw - s * 4.0], [0.25, 1.6, 3.0], DM.rust, [0, s * 0.0, 0], 0.03);
      }
      // big pipes along walls with flanges & valves
      for (const [py, pr] of [[6, 0.7], [8, 0.45], [24, 0.9]]) {
        const pz = zw - s * 2.9 - pr; this.cyl(b, [x0 + 1, py, pz], [x1 - 1, py, pz], pr, pr, py === 24 ? DM.blue : DM.rust, 16, { cap0: false, cap1: false });
        for (let x = x0 + 5; x < x1; x += 7.5) this.cyl(b, [x - 0.15, py, pz], [x + 0.15, py, pz], pr * 1.25, pr * 1.25, DM.rust, 16);
      }
      // cable trays
      this.box(b, [(x0 + x1) / 2, 52, zw - s * 2.8], [x1 - x0 - 2, 0.25, 1.2], DM.rust, [0, 0, 0], 0.02);
      // crane rail beams on corbels
      this.box(b, [(x0 + x1) / 2, DOCK.railY - 1.2, zw - s * 2.6], [x1 - x0, 2.4, 2.2], DM.rust, [0, 0, 0], 0.08);
      this.box(b, [(x0 + x1) / 2, DOCK.railY + 0.15, zw - s * 2.6], [x1 - x0, 0.3, 0.4], mat([0.3, 0.3, 0.32], MT.STEEL, 0.35, 1, 31), [0, 0, 0], 0.02);
      // big wall markings (decals)
      for (let i = 0; i < 4; i++) { const x = x0 + 10 + i * 17; B.decal(b, [x, 20, zw - s * 0.01 * 0 - s * 0.05], [0, 0, -s], [s, 0, 0], 7, 7, 16 + ((i + (s > 0 ? 2 : 0)) % 8), [0.55, 0.42, 0.08], 0.02); }
      B.decal(b, [-30, 34, zw - s * 0.05], [0, 0, -s], [s, 0, 0], 24, 6, 6 + (s > 0 ? 1 : 0), [0.7, 0.68, 0.62], 0.02);
      // hazard band at floor
      this.box(b, [(x0 + x1) / 2, 0.6, zw - s * 0.05], [x1 - x0, 1.2, 0.12], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 60), [0, 0, 0], 0.02);
      // scaffold towers for arm rails
      const tz = s * 26; for (const tx of [3, 13]) { for (const dz of [-2.5, 2.5]) this.cyl(b, [tx, 0, tz + dz], [tx, 56, tz + dz], 0.35, 0.35, DM.yellow, 8); }
      for (let y = 6; y < 56; y += 6) { this.ibeam(b, [3, y, tz - 2.5], [13, y, tz - 2.5], 0.4, 0.2, DM.yellow); this.ibeam(b, [3, y, tz + 2.5], [13, y, tz + 2.5], 0.4, 0.2, DM.yellow); this.ibeam(b, [3, y, tz - 2.5], [3, y, tz + 2.5], 0.4, 0.2, DM.yellow); this.ibeam(b, [13, y, tz - 2.5], [13, y, tz + 2.5], 0.4, 0.2, DM.yellow); }
      // overhead arm monorail (from wall to near shoulder)
      this.box(b, [8.5, 55.5, s * 21], [1.2, 2.0, 26], DM.rust, [0, 0, 0], 0.08);
      this.box(b, [8.5, 54.4, s * 21], [0.5, 0.3, 26], mat([0.3, 0.3, 0.32], MT.STEEL, 0.35, 1, 31), [0, 0, 0], 0.02);
    }
    // back wall
    this.box(b, [x0 - 1.5, H / 2, 0], [3, H, z1 - z0 + 6], DM.conc, [0, 0, 0], 0.2);
    for (let z = -28; z <= 28; z += 14) this.ibeam(b, [x0 + 1, 0, z], [x0 + 1, H - 4, z], 1.2, 1.0);
    B.decal(b, [x0 + 0.05, 36, 0], [1, 0, 0], [0, 0, -1], 30, 30, 36, [0.5, 0.12, 0.04], 0.02);
    // back-wall control booth with lit windows
    this.box(b, [x0 + 3.5, 22, -14], [5, 6, 12], DM.conc, [0, 0, 0], 0.2);
    this.box(b, [x0 + 6.05, 22.5, -14], [0.1, 2.0, 10], mat([0.9, 0.75, 0.5], MT.EMIT, 7, 0, 0), [0, 0, 0], 0.02);
    // roof: truss girders spanning z with skylight gaps
    for (let x = x0 + 2; x <= x1; x += 9.5) {
      this.ibeam(b, [x, H - 2, z0], [x, H - 2, z1], 2.4, 1.0);
      this.ibeam(b, [x, H - 6.5, z0 + 3], [x, H - 6.5, z1 - 3], 1.0, 0.6);
      for (let z = z0 + 4; z < z1 - 3; z += 6) this.ibeam(b, [x, H - 6.5, z], [x, H - 2, z + 3], 0.4, 0.3);
    }
    for (let x = x0 + 6.75; x < x1; x += 19) this.box(b, [x, H + 0.5, 0], [9.0, 1.0, z1 - z0 + 4], DM.conc, [0, 0, 0], 0.1);
    for (let x = x0 + 16.25; x < x1; x += 19) for (const s of [-1, 1]) this.box(b, [x, H + 0.5, s * 22], [9.5, 1.0, 26], DM.conc, [0, 0, 0], 0.1);
    // front facade (with door opening) — extends past side walls to hold door pockets
    const fw = 62, dw = DOCK.doorW, dh = DOCK.doorH;
    for (const s of [-1, 1]) this.box(b, [x1 + 1.5, H / 2, s * (dw + (fw - dw) / 2)], [3, H, fw - dw], DM.conc, [0, 0, 0], 0.3);
    this.box(b, [x1 + 1.5, (H + dh) / 2, 0], [3, H - dh, dw * 2 + 0.2], DM.conc, [0, 0, 0], 0.3);
    // facade pilasters, door track, lintel stripes
    for (const s of [-1, 1]) for (const z of [30, 44, 58]) this.box(b, [x1 + 3.4, H / 2, s * z], [1.8, H, 2.6], DM.conc, [0, 0, 0], 0.2);
    this.box(b, [x1 + 4.6, dh + 1.2, 0], [1.6, 1.6, fw * 2], DM.rust, [0, 0, 0], 0.05); // top door track
    this.box(b, [x1 + 3.2, dh + 3.2, 0], [0.12, 2.2, dw * 2], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 61), [0, 0, 0], 0.02);
    for (const s of [-1, 1]) this.box(b, [x1 + 3.2, dh / 2, s * (dw + 0.2)], [0.12, dh, 1.2], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 62), [0, 0, 0], 0.02);
    B.decal(b, [x1 + 3.08, 66.0, -12], [1, 0, 0], [0, 0, -1], 16, 4, 6, [0.75, 0.72, 0.66], 0.01);
    B.decal(b, [x1 + 3.08, 66.0, 12], [1, 0, 0], [0, 0, -1], 6, 6, 21, [0.75, 0.72, 0.66], 0.01);
    // exterior facade floodlights
    for (const s of [-1, 1]) for (const z of [34, 52]) {
      const lp = [x1 + 5.2, 50, s * z]; this.box(b, lp, [1.4, 1.0, 1.8], DM.rust, [0, 0, 0], 0.1); this.box(b, V.add(lp, [0.72, -0.2, 0]), [0.08, 0.6, 1.4], DM.ext, [0, 0, 0], 0.01);
      this.lights.push({ type: 'ext', p: V.add(lp, [1.5, -1, 0]), dir: V.norm([0.5, -0.8, -s * 0.15]) });
    }
    // exterior side walls (thick, seen from outside) & roof edge
    for (const s of [-1, 1]) this.box(b, [(x0 + x1) / 2 - 2, H / 2, s * 63], [x1 - x0 + 2, H, 2], DM.conc, [0, 0, 0], 0.3);
    for (const s of [-1, 1]) { this.box(b, [(x0 + x1) / 2, H + 1.5, s * 49.5], [x1 - x0 + 6, 3, 30], DM.conc, [0, 0, 0], 0.4); this.box(b, [x0 - 1.5, H / 2, s * 49.5], [3, H, 30], DM.conc, [0, 0, 0], 0.3); }
    // props on floor: crates, barrels, tool carts, cable reels
    for (let i = 0; i < 40; i++) {
      const x = rng.range(x0 + 4, x1 - 6), z = rng.sign() * rng.range(17, 30); const k = rng.f();
      if (k < 0.45) { const s = rng.range(1.2, 2.6); this.box(b, [x, s / 2, z], [s * rng.range(1, 1.6), s, s], k < 0.2 ? DM.blue : mat([0.25, 0.22, 0.16], MT.PAINT, 0.7, 0, 40 + i), [0, rng.range(-0.3, 0.3), 0], 0.06); }
      else if (k < 0.75) { for (let j = 0; j < 4; j++) this.cyl(b, [x + (j % 2) * 0.7, 0, z + (j >> 1) * 0.7], [x + (j % 2) * 0.7, 0.95, z + (j >> 1) * 0.7], 0.3, 0.3, j % 2 ? DM.yellow : DM.blue, 10); }
      else { this.cyl(b, [x, 1.2, z - 0.5], [x, 1.2, z + 0.5], 1.2, 1.2, DM.rust, 14); }
    }
    // workers (human scale)
    const wr = new RNG(31);
    const spots = [[14, 0, -20, 2.4], [16, 0, -18.5, 2.9], [-6, 0, 20, -1.2], [-20, 0, -22, 0.4], [12, 14.0, 29.5, -1.6], [-4, 14, 29.5, -1.5], [6, 30, -29.5, 1.6], [18, 0, 12, -2.8], [20, 0, 13.5, -2.2], [-14, 30, 29.5, -1.7], [2, 46, -29.5, 1.5], [-36, 0, 8, 0.2]];
    for (const [x, y, z, yaw] of spots) this.worker(b, [x, y, z], yaw, wr);
    // ---- animated bones ----
    // doors
    for (const s of [-1, 1]) {
      const db = boneId(s < 0 ? 'doorL' : 'doorR'); const w = dw + 0.6;
      this.box(db, [0, dh / 2, s * w / 2], [2.4, dh + 1.0, w], DM.rust, [0, 0, 0], 0.15);
      for (let y = 4; y < dh; y += 6) this.box(db, [1.3, y, s * w / 2], [0.4, 0.6, w - 1], DM.rust, [0, 0, 0], 0.05);
      for (let z = 3; z < w; z += 6) this.box(db, [1.35, dh / 2, s * z], [0.5, dh, 0.5], DM.rust, [0, 0, 0], 0.05);
      this.box(db, [1.45, dh / 2, s * 0.4], [0.2, dh, 0.8], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 63), [0, 0, 0], 0.02);
      B.decal(db, [1.66, 30, s * w * 0.55], [1, 0, 0], [0, 0, -1], 14, 14, s < 0 ? 22 : 23, [0.7, 0.68, 0.6], 0.02);
      B.decal(db, [1.66, 12, s * w * 0.5], [1, 0, 0], [0, 0, -1], 8, 8, 26, [0.65, 0.48, 0.06], 0.02);
      this.box(db, [-1.3, dh / 2, s * w / 2], [0.3, dh, w], DM.rust, [0, 0, 0], 0.05);
    }
    // crane bridges (3) with dedicated trolleys/hooks (7)
    this.bridges = []; this.hooks = [];
    for (const [bi, bx] of [[0, -1.5], [1, 7.5], [2, 16]]) {
      const br = boneId('bridge' + bi);
      this.ibeam(br, [-1.6, 0, z0 + 2.6], [-1.6, 0, z1 - 2.6], 3.0, 1.2, DM.yellow); this.ibeam(br, [1.6, 0, z0 + 2.6], [1.6, 0, z1 - 2.6], 3.0, 1.2, DM.yellow);
      for (const s of [-1, 1]) this.box(br, [0, 0.4, s * (z1 - 3)], [6.0, 2.2, 2.4], DM.yellow, [0, 0, 0], 0.15);
      for (let z = z0 + 6; z < z1 - 4; z += 6) this.box(br, [0, -1.2, z], [3.4, 0.3, 0.3], DM.yellow, [0, 0, 0], 0.03);
      this.box(br, [0, 1.6, 0], [0.4, 0.3, z1 - z0 - 6], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 64), [0, 0, 0], 0.03);
      this.bridges.push({ bone: br, x: bx });
    }
    const hookBridge = [1, 1, 0, 0, 0, 1, 2];
    for (let i = 0; i < 7; i++) {
      const tr = boneId('trolley' + i), hk = boneId('hook' + i);
      this.box(tr, [0, 1.0, 0], [4.6, 2.2, 3.0], DM.yellow, [0, 0, 0], 0.15);
      this.cyl(tr, [-1.2, 0.4, -1.1], [-1.2, 0.4, 1.1], 0.9, 0.9, DM.rust, 14); this.cyl(tr, [1.2, 0.4, -1.1], [1.2, 0.4, 1.1], 0.9, 0.9, DM.rust, 14);
      this.cyl(tr, [0, 2.1, 0], [0, 2.4, 0], 0.25, 0.2, DM.beacon, 8);
      this.box(hk, [0, 0, 0], [1.8, 1.6, 1.0], DM.yellow, [0, 0, 0], 0.15); this.cyl(hk, [0, -0.8, 0], [0, -1.6, 0], 0.25, 0.25, DM.rust, 8);
      this.box(hk, [0, -0.3, 0.51], [1.6, 0.8, 0.05], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 65), [0, 0, 0], 0.01);
      const cab = [boneId('cable' + i + 'a'), boneId('cable' + i + 'b')];
      for (const c of cab) this.cyl(c, [0, 0, 0], [0, 1, 0], 0.07, 0.07, mat([0.08, 0.08, 0.08], MT.STEEL, 0.4, 1, 66), 6, { cap0: false, cap1: false });
      const sl = [0, 1, 2, 3].map(k => boneId('sling' + i + k)); for (const c of sl) this.cyl(c, [0, 0, 0], [0, 1, 0], 0.05, 0.05, mat([0.1, 0.1, 0.1], MT.STEEL, 0.4, 1, 67), 5, { cap0: false, cap1: false });
      this.hooks.push({ tr, hk, cab, sl, bridge: hookBridge[i] });
    }
    // arm rail carts with drop cables
    this.armCarts = {};
    for (const s of [-1, 1]) { const c = boneId('armCart' + (s < 0 ? 'L' : 'R')); this.box(c, [0, 0, 0], [3.0, 2.0, 3.6], DM.yellow, [0, 0, 0], 0.15); this.cyl(c, [0, -1, 0], [0, -1.6, 0], 0.4, 0.4, DM.beacon, 8);
      const ca = boneId('armCab' + (s < 0 ? 'L' : 'R')); this.cyl(ca, [0, 0, 0], [0, 1, 0], 0.08, 0.08, mat([0.08, 0.08, 0.08], MT.STEEL, 0.4, 1, 66), 6, { cap0: false, cap1: false });
      this.armCarts[s] = { cart: c, cab: ca }; }
    // deck clamps around feet (4 per foot)
    this.deckClamps = [];
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const cb = boneId('dclamp' + s + k); this.box(cb, [0, 1.0, 0], [1.2, 2.2, 1.4], DM.yellow, [0, 0, 0], 0.15); this.box(cb, [0.5, 1.9, 0], [1.4, 0.6, 1.2], DM.rust, [0, 0, 0], 0.1);
      this.box(cb, [-0.55, 0.6, 0], [0.12, 1.0, 1.3], mat([1, 1, 1], MT.HAZARD, 0.5, 0, 66), [0, 0, 0], 0.02);
      this.deckClamps.push({ bone: cb, side: s, k });
    }
    // welding robots (static base + arm bones) near legs
    this.welders = [];
    for (const [x, z, yaw] of [[15.5, -11, 2.3], [0.5, -10.5, 0.9], [15, 10.5, -2.2], [1.5, 11, -0.8]]) {
      const wb = boneId('welder' + this.welders.length);
      this.cyl(b, [x, 0, z], [x, 1.2, z], 0.9, 0.8, DM.yellow, 14); this.cyl(b, [x, 1.2, z], [x, 1.6, z], 0.6, 0.6, DM.rust, 12);
      this.box(wb, [0, 1.8, 0], [0.6, 3.6, 0.6], DM.yellow, [0, 0, 0], 0.1); this.box(wb, [1.2, 3.6, 0], [2.6, 0.45, 0.45], DM.yellow, [0, 0, 0], 0.08);
      this.cyl(wb, [2.4, 3.6, 0], [2.9, 3.0, 0], 0.12, 0.08, DM.rust, 6); this.cyl(wb, [2.88, 3.02, 0], [2.92, 2.98, 0], 0.09, 0.09, DM.weld, 6);
      this.welders.push({ bone: wb, base: [x, 1.6, z], yaw });
    }
    // rotating beacons on walls
    this.beacons = [];
    for (const [x, y, z] of [[20, 15, -31.5], [20, 15, 31.5], [-40, 31, -31.5], [-40, 31, 31.5], [22, 63, -20], [22, 63, 20]]) {
      const bb = boneId('beacon' + this.beacons.length); this.cyl(b, [x, y - 0.4, z], [x, y, z], 0.35, 0.35, DM.rust, 10);
      this.box(bb, [0.15, 0.25, 0], [0.3, 0.45, 0.5], DM.beacon, [0, 0, 0], 0.05); this.cyl(bb, [0, 0, 0], [0, 0.5, 0], 0.22, 0.22, mat([0.4, 0.2, 0.05], MT.EMIT, 9, 0, 0), 10);
      this.beacons.push({ bone: bb, p: [x, y, z] });
    }
  }
}
