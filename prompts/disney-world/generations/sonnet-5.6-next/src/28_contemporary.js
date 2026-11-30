// ───────────────────────────── Contemporary Resort ─────────────────────────────
// local +x runs along the monorail; turned so the A-shaped end stays towards the camera through the whole orbit
const CR = { x: 88, z: 84, rot: THREE.MathUtils.degToRad(68) };

function buildContemporary() {
  const v = new Vox(0.5);
  const CONC = 0xf1ece2, CONC2 = 0xd9d1c4, FRAME = 0xb7ab9a, GLASS = 0x2f4a72, LIT = 0xffc86e, LIT2 = 0xffe2a6;
  const HL = 36;                 // half length (voxels)
  const FL = 4, FLOORS = 14;     // storey height and count
  const TOP = FL * FLOORS;       // 56
  const halfW = (y) => lerp(31, 11.5, clamp(y / TOP, 0, 1));
  const AY0 = 19, AY1 = 38, AW = 10; // atrium bore the monorail runs through

  for (let f = 0; f < FLOORS; f++) {
    const y0 = f * FL;
    const w = Math.round(halfW(y0));
    // projecting balcony slab
    v.box(-HL, y0, -w - 1, HL, y0 + 1, w + 1, J(CONC, 0.03));
    // recessed room wall
    v.box(-HL, y0 + 1, -w + 2, HL, y0 + FL, w - 2, J(CONC2, 0.04));
    for (const s of [-1, 1]) {
      const zf = s > 0 ? w - 2 : -w + 1;
      for (let x = -HL + 1; x < HL - 1; x++) {
        const bay = Math.floor((x + HL) / 3);
        const r = hash3(bay, f, s);
        const post = (x + HL) % 3 === 0;
        for (let y = y0 + 1; y < y0 + FL; y++) {
          if (post) v.set(x, y, zf, CONC);
          else if (r < 0.34) v.set(x, y, zf, r < 0.12 ? LIT2 : LIT, M.WINDOW);
          else v.set(x, y, zf, y === y0 + 3 ? 0x486a9a : GLASS, M.GLASS);
        }
        if (post) v.set(x, y0 + 1, s > 0 ? w : -w - 1, FRAME);
        v.set(x, y0 + 1, s > 0 ? w : -w - 1, (x + HL) % 3 === 0 ? FRAME : (x & 1 ? 0xc4d8e8 : null) ?? FRAME);
      }
    }
  }
  // white A-shaped end walls with a frame that stands proud of the slabs
  for (const s of [-1, 1]) {
    const xa = s > 0 ? HL - 2 : -HL, xb = xa + 2;
    for (let y = 0; y < TOP; y++) {
      const w = halfW(y);
      v.box(xa, y, -Math.round(w - 1), xb, y + 1, Math.round(w - 1), (x, yy, z) => {
        const edge = Math.abs(z + 0.5) > w - 5;
        if (edge) return jit(0xded4c4, 0.025, x, yy, z);
        // tiled geometric panel
        const mx = Math.floor((z + 40) / 3), my = Math.floor(yy / 3);
        const h = hash3(mx, my, 12);
        return jit(h < 0.5 ? 0xc9ac86 : h < 0.64 ? 0xbd6432 : h < 0.78 ? 0x2f8a82 : h < 0.9 ? 0xd1962a : 0x923c5c, 0.05, x, yy, z);
      });
      v.box(s > 0 ? HL : -HL - 2, y, Math.round(w - 2), s > 0 ? HL + 2 : -HL, y + 1, Math.round(w + 1), CONC);
      v.box(s > 0 ? HL : -HL - 2, y, -Math.round(w + 1), s > 0 ? HL + 2 : -HL, y + 1, -Math.round(w - 2), CONC);
    }
    // narrow window strips on the end walls
    for (let y = 4; y < 17; y += 4) for (let z = -18; z < 18; z += 4) v.box(s > 0 ? HL - 1 : -HL, y, z, s > 0 ? HL : -HL + 1, y + 2, z + 2, LIT, M.WINDOW);
    // lobby doors
    v.box(s > 0 ? HL : -HL - 1, 0, -9, s > 0 ? HL + 1 : -HL, 7, 9, 0xffca70, M.WINDOW);
    v.box(s > 0 ? HL : -HL - 5, 7, -12, s > 0 ? HL + 5 : -HL, 9, 12, CONC);
  }

  // ── the open atrium bored straight through ──
  const inBore = (y, z, gw, gh) => { const az = Math.abs(z + 0.5); return az < gw && y >= AY0 && y < AY1 + gh && (y < AY1 - 5 || (az / gw) ** 2 + ((y - (AY1 - 5)) / (5 + gh)) ** 2 < 1); };
  for (let y = AY0; y < AY1 + 3; y++)
    for (let z = -AW - 4; z < AW + 4; z++) {
      if (inBore(y, z, AW, 0)) for (let x = -HL - 3; x < HL + 3; x++) v.del(x, y, z);
      else if (inBore(y, z, AW + 2.6, 2.6)) for (const x of [-HL - 1, HL]) { v.set(x, y, z, CONC); if (inBore(y, z, AW + 1.3, 1.3)) v.set(x + (x < 0 ? -1 : 1), y, z, 0x3fc4d8, M.NEON); }
    }
  // concourse interior: glowing mural walls, floor and ceiling lamps
  for (let x = -HL; x < HL; x++) {
    for (let y = AY0; y < AY1 - 3; y++) for (const z of [-AW - 1, AW]) {
      const h = hash3(Math.floor(x / 3), Math.floor(y / 3), z);
      v.set(x, y, z, h < 0.3 ? 0xffb35a : h < 0.5 ? 0xf2dca8 : h < 0.65 ? 0x4cc3b0 : h < 0.78 ? 0xf06a58 : h < 0.9 ? 0x8f7ad8 : 0xffd84a, M.SOFT);
    }
    for (let z = -AW; z < AW; z++) v.set(x, AY0 - 1, z, jit((x + z) & 2 ? 0xd9b98c : 0xc9a578, 0.06, x, 0, z));
    if (x % 6 === 0) for (const z of [-5, 4]) { v.set(x, AY1, z, 0xffe6b0, M.LAMP); }
  }
  for (let x = -HL + 4; x < HL; x += 9) { v.box(x, AY0, -AW, x + 1, AY1 - 2, -AW + 1, CONC); v.box(x, AY0, AW - 1, x + 1, AY1 - 2, AW, CONC); }
  // window walls opening the concourse to the long sides
  for (const s of [-1, 1])
    for (let x = -20; x < 20; x++)
      for (let y = AY0 + 2; y < AY0 + 11; y++) {
        for (let z = AW + 1; z < 34; z++) {
          const zz = s > 0 ? z : -z - 1;
          if (!v.get(x, y, zz)) continue;
          if (z > halfW(y) - 6) v.del(x, y, zz);
        }
        const zc = s > 0 ? Math.round(halfW(y)) - 6 : -Math.round(halfW(y)) + 5;
        const mull = (x + 20) % 5 === 0;
        v.set(x, y, zc, mull ? CONC : y > AY0 + 8 ? LIT2 : LIT, mull ? 0 : M.WINDOW);
      }

  // roof deck with the rooftop restaurant
  v.box(-HL - 2, TOP, -13, HL + 2, TOP + 2, 13, CONC);
  for (let x = -HL - 2; x < HL + 2; x++) for (const z of [-13, 12]) v.set(x, TOP + 2, z, x % 4 === 0 ? FRAME : CONC2);
  v.box(-22, TOP + 2, -9, 22, TOP + 8, 9, J(CONC, 0.03));
  v.box(-23, TOP + 3, -10, 23, TOP + 7, 10, (x, y, z) => (x === -23 || x === 22 || z === -10 || z === 9 ? ((x + z + 60) % 4 === 0 ? CONC : (hash3(x >> 2, 3, z >> 2) < 0.75 ? LIT : GLASS)) : null), M.WINDOW);
  v.box(-25, TOP + 8, -12, 25, TOP + 9, 12, CONC);
  v.box(-12, TOP + 9, -6, 12, TOP + 12, 6, J(CONC2, 0.05));
  v.box(-13, TOP + 12, -7, 13, TOP + 13, 7, CONC);
  v.box(-1, TOP + 13, -1, 1, TOP + 22, 1, 0xdfe4ee, M.METAL);
  v.set(0, TOP + 22, 0, 0xff5a5a, M.HOT);
  for (const x of [-30, 29]) { v.box(x - 2, TOP + 2, -4, x + 3, TOP + 5, 4, 0x9aa0b0); v.box(x - 1, TOP + 5, -3, x + 2, TOP + 6, 3, 0x6a7080); }

  addStatic(v, [CR.x, 0, CR.z], CR.rot, { aoStrength: 0.9 });
  const rot = (lx, lz) => [CR.x + Math.cos(CR.rot) * lx + Math.sin(CR.rot) * lz, CR.z - Math.sin(CR.rot) * lx + Math.cos(CR.rot) * lz];
  for (let lx = -16; lx <= 16; lx += 8) { const [x, z] = rot(lx, 0); addLight(x, 16.5, z, 0xffb862, 10, 0.9); }
  for (const e of [-1, 1]) { const [x, z] = rot(e * 22.5, 0); addLight(x, 1.8, z, 0xffb860, 6.5, 0.55); }
  for (const sd of [-1, 1]) for (let lx = -16; lx <= 16; lx += 10.5) { const [x, z] = rot(lx, sd * 19); addLight(x, 2.5, z, 0xffb060, 9, 0.75); }

  // pool terrace on the lagoon side
  const t = new Vox(0.5);
  const [px, pz] = rot(-2, 24);
  const bx = Math.round(px * 2), bz = Math.round(pz * 2);
  if (isLandCell(Math.floor(px), Math.floor(pz)) && !isWaterCell(Math.floor(px), Math.floor(pz))) {
    t.ecyl(bx, bz, 0, 1, 13, 10, J(0xf0e4cc, 0.05));
    t.ecyl(bx, bz, 1, 2, 10, 7, (x, y, z) => jit((x + z) % 3 ? 0x2fd4e4 : 0x7cecf4, 0.08, x, y, z), M.SOFT);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.4, x = Math.round(bx + Math.cos(a) * 12), z = Math.round(bz + Math.sin(a) * 9), c = [0xff5a6e, 0xffc830, 0x35b4f0, 0x9a6ae8][k % 4];
      t.box(x, 1, z, x + 1, 6, z + 1, 0xf6f0e6);
      t.ellipsoid(x + 0.5, 6, z + 0.5, 3, 1.1, 3, (xx, y, zz) => (((xx + zz) & 2) ? c : 0xfff4e8));
    }
    addLight(px, 3, pz, 0x60e8ff, 9, 0.7);
  }
  addStatic(t);
  for (let lx = -20; lx <= 20; lx += 5) for (let lz = -17; lz <= 17; lz += 5) { const [x, z] = rot(lx, lz); maskCircle(x, z, 4, 3); }
  maskCircle(px, pz, 7, 3);
}
BUILDERS.push(['contemporary', buildContemporary]);
