// ───────────────────────────── Main Street + railway station ─────────────────────────────
const MS_S = 0.5;

function buildMainStreet() {
  const v = new Vox(MS_S);
  const rng = makeRng(410);
  const TRIM = 0xfff7ea, DOOR = 0x6b3a28, GLASSD = 0x38476e, LIT = 0xffc56a, LIT2 = 0xffdc94, GOLD = 0xf2bd48;

  const building = (side, uz0, w, spec) => {
    const D = 21, F = 20; // facade voxel plane (distance from street centre)
    const X = (d) => (side > 0 ? F + d : -F - 1 - d);
    const P = (d, y, u, col, m = 0) => v.put(X(d), y, uz0 + u, col, m);
    const B = (d0, y0, u0, d1, y1, u1, col, m = 0) => { for (let d = d0; d < d1; d++) for (let y = y0; y < y1; y++) for (let u = u0; u < u1; u++) P(d, y, u, col, m); };
    const body = (x, y, z) => jit(y % 3 === 0 ? shade(spec.body, 0.93) : spec.body, 0.045, x, y, z);
    const dark = shade(spec.body, 0.78);
    const floors = spec.floors, H = 13 + floors * 10;
    B(0, 0, 0, D, H, w, body);
    // corner pilasters
    for (const u of [0, w - 1]) { B(-1, 0, u, 0, H, u + 1, TRIM); }
    // ── shop front ──
    B(0, 0, 1, 1, 2, w - 1, dark);
    const doorAt = Math.floor(w / 2) - 2;
    for (let u = 2; u < w - 2; u++) {
      if (u >= doorAt && u < doorAt + 4) {
        const post = u === doorAt || u === doorAt + 3;
        for (let y = 0; y < 9; y++) P(0, y, u, post ? TRIM : (y > 6 ? LIT2 : y > 2 && (u === doorAt + 1 || u === doorAt + 2) ? LIT : DOOR), post ? 0 : (y > 6 || (y > 2 && y < 7) ? M.WINDOW : 0));
      } else {
        const mull = u % 4 === 2;
        for (let y = 2; y < 9; y++) P(0, y, u, mull ? TRIM : (y === 8 ? LIT2 : (hash3(u, y, uz0) < 0.18 ? [0xff6f61, 0x7ad0ff, 0xffe066, 0x8fe388][(hash3(y, u, 3) * 4) | 0] : LIT)), mull ? 0 : M.WINDOW);
        P(-1, 1, u, TRIM);
      }
    }
    // striped, scalloped awning
    const [a1, a2] = spec.awn;
    for (let u = 1; u < w - 1; u++) {
      const c = (u >> 1) & 1 ? a1 : a2;
      P(-1, 11, u, c); P(-2, 10, u, c); P(-3, 10, u, c); P(-4, 9, u, c);
      if (u & 1) P(-4, 8, u, c);
    }
    B(-1, 12, 0, 0, 14, w, TRIM);
    for (let u = 1; u < w - 1; u += 2) P(-2, 13, u, GOLD, M.GOLD);
    // sign board without lettering
    B(-1, 11, doorAt - 2, 0, 12, doorAt + 6, spec.accent);
    // ── upper floors ──
    const nW = Math.max(2, Math.floor((w - 2) / 6));
    const gap = (w - nW * 3) / (nW + 1);
    for (let f = 0; f < floors; f++) {
      const y0 = 16 + f * 10;
      for (let i = 0; i < nW; i++) {
        const u0 = Math.round(gap * (i + 1) + i * 3);
        const lit = hash3(u0, y0, uz0 * side) < 0.5;
        for (let y = 0; y < 6; y++)
          for (let u = 0; u < 3; u++) P(0, y0 + y, u0 + u, (u === 1 && y === 2) ? TRIM : lit ? (y > 3 ? LIT2 : LIT) : GLASSD, (u === 1 && y === 2) ? 0 : lit ? M.WINDOW : M.GLASS);
        B(-1, y0 - 1, u0 - 1, 0, y0, u0 + 4, TRIM);
        B(-1, y0 + 6, u0, 0, y0 + 7, u0 + 3, TRIM);
        P(-1, y0 + 7, u0 + 1, spec.accent);
        if (spec.shutters) { B(-1, y0, u0 - 1, 0, y0 + 6, u0, spec.accent); B(-1, y0, u0 + 3, 0, y0 + 6, u0 + 4, spec.accent); }
        else { B(-1, y0, u0 - 1, 0, y0 + 6, u0, TRIM); B(-1, y0, u0 + 3, 0, y0 + 6, u0 + 4, TRIM); }
        if (f === 0 && spec.boxes) for (let u = -1; u < 4; u++) { P(-2, y0 - 1, u0 + u, 0x3c7a2e, M.FOLIAGE); if (hash3(u, uz0, i) < 0.7) P(-2, y0, u0 + u, [0xff4d6d, 0xffd23e, 0xff8ad0][(u + 9) % 3], M.FOLIAGE); }
      }
      B(-1, y0 + 8, 0, 0, y0 + 9, w, shade(TRIM, 0.95));
    }
    // balcony on some
    if (spec.balcony) {
      B(-3, 14, 3, 0, 15, w - 3, TRIM);
      for (let u = 3; u < w - 3; u++) { if (u % 2) { P(-3, 15, u, 0x2f4a3a); P(-3, 16, u, 0x2f4a3a); } P(-3, 17, u, 0x2f4a3a); }
    }
    // cornice with dentils
    B(-1, H - 2, -1 + 1, 0, H, w, TRIM);
    B(-2, H, 0, 1, H + 1, w, TRIM);
    for (let u = 0; u < w; u += 2) P(-2, H - 1, u, TRIM);
    // ── roofs ──
    const roof = (x, y, z) => jit(y % 2 ? shade(spec.roof, 0.88) : spec.roof, 0.09, x, y, z);
    if (spec.type === 'mansard' || spec.type === 'turret') {
      const rh = 9;
      for (let i = 0; i < rh; i++) {
        const ins = Math.round(i * 0.55);
        B(ins, H + 1 + i, ins >> 1, D - ins, H + 2 + i, w - (ins >> 1), roof);
      }
      B(4, H + rh + 1, 2, D - 4, H + rh + 2, w - 2, TRIM);
      for (let u = 3; u < w - 3; u += 2) P(4, H + rh + 2, u, GOLD, M.GOLD);
      const nd = w > 20 ? 2 : 1;
      for (let i = 0; i < nd; i++) {
        const uc = Math.round((w * (i + 1)) / (nd + 1)) - 2;
        B(0, H + 1, uc, 4, H + 7, uc + 5, TRIM);
        for (let u = 1; u < 4; u++) for (let y = H + 2; y < H + 6; y++) P(0, y, uc + u, LIT, M.WINDOW);
        for (let j = 0; j < 4; j++) B(-1, H + 7 + j, uc - 1 + j, 5, H + 8 + j, uc + 6 - j, spec.accent);
        P(0, H + 11, uc + 2, GOLD, M.GOLD); P(0, H + 12, uc + 2, GOLD, M.GOLD);
      }
    } else if (spec.type === 'gable') {
      const gh = Math.ceil(w / 2);
      for (let i = 0; i < gh; i++) {
        const a = i, b = w - i;
        if (b <= a) break;
        B(1, H + 1 + i, a, D, H + 2 + i, b, roof);
        B(0, H + 1 + i, a, 1, H + 2 + i, b, body);
        P(-1, H + 1 + i, a, TRIM); P(-1, H + 1 + i, b - 1, TRIM);
        P(-1, H + 2 + i, a, TRIM); P(-1, H + 2 + i, b - 1, TRIM);
      }
      const uc = w >> 1;
      for (let y = -3; y <= 3; y++) for (let u = -3; u <= 3; u++) { const d = Math.hypot(u + 0.5, y); if (d < 2.4) P(0, H + 5 + y, uc + u, LIT, M.WINDOW); else if (d < 3.4) P(-1, H + 5 + y, uc + u, TRIM); }
      B(0, H + gh + 1, uc - 1, 1, H + gh + 5, uc, GOLD, M.GOLD);
    } else {
      B(0, H + 1, 0, 2, H + 4, w, body);
      B(2, H + 1, 0, D, H + 2, w, (x, y, z) => jit(((x + z) & 3) === 0 ? shade(spec.roof, 0.9) : spec.roof, 0.08, x, y, z));
      B(D - 1, H + 2, 0, D, H + 4, w, TRIM);
      B(7, H + 2, 4, D - 5, H + 6, w - 4, spec.body);
      for (let u = 6; u < w - 6; u += 4) { P(6, H + 3, u, LIT, M.WINDOW); P(6, H + 4, u, LIT, M.WINDOW); }
      for (let i = 0; i < 4; i++) B(6 + i * 2, H + 6 + i, 3 + i, D - 4 - i * 2, H + 7 + i, w - 3 - i, (x, y, z) => jit(spec.accent, 0.1, x, y, z));
      B(-1, H + 4, 0, 2, H + 5, w, TRIM);
      const uc = w >> 1;
      for (let i = 0; i < 7; i++) { const hw = Math.round(7 * Math.cos((i / 7) * (Math.PI / 2))); B(0, H + 5 + i, uc - hw, 1, H + 6 + i, uc + hw, i % 2 ? body : TRIM); }
      P(0, H + 12, uc, GOLD, M.GOLD); P(0, H + 13, uc, GOLD, M.GOLD);
      for (const u of [1, w - 2]) { B(0, H + 5, u, 1, H + 8, u + 1, TRIM); P(0, H + 8, u, GOLD, M.GOLD); }
    }
    if (spec.type === 'turret') {
      const tu = spec.turretAt === 'near' ? w - 3 : 3;
      const cx = (side > 0 ? F + 2 : -F - 2), cz = uz0 + tu;
      v.cyl(cx, cz, 12, H + 14, 4.6, body);
      for (let i = 0; i < 5; i++) v.cyl(cx, cz, 8 + i, 9 + i, 1.2 + i * 0.75, TRIM);
      for (let y = 17; y < H + 12; y += 10) {
        for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.4; const px = Math.floor(cx + Math.cos(a) * 4.2), pz = Math.floor(cz + Math.sin(a) * 4.2); for (let j = 0; j < 5; j++) v.paint(px, y + j, pz, LIT, M.WINDOW); }
        v.cyl(cx, cz, y + 7, y + 8, 5.2, TRIM);
      }
      v.cyl(cx, cz, H + 14, H + 15, 5.8, TRIM);
      for (let i = 0; i < 14; i++) { const t = i / 13; v.cyl(cx, cz, H + 15 + i, H + 16 + i, Math.max(0.7, 5.4 * (1 - Math.pow(t, 1.35))), (x, y, z) => jit(spec.accent, 0.1, x, y, z)); }
      v.box(Math.floor(cx), H + 29, Math.floor(cz), Math.floor(cx) + 1, H + 34, Math.floor(cz) + 1, GOLD, M.GOLD);
    }
    // end walls that can be seen get windows too
    for (const [u, du] of [[w - 1, 1], [0, -1]]) {
      for (let f = -1; f < floors; f++) {
        const y0 = f < 0 ? 3 : 16 + f * 10;
        for (let d = 3; d < D - 4; d += 6) {
          for (let y = 0; y < 6; y++) for (let q = 0; q < 3; q++) if (v.get(X(d + q), y0 + y, uz0 + u)) P(d + q, y0 + y, u, LIT, M.WINDOW);
          for (let q = -1; q < 4; q++) { P(d + q, y0 - 1, u + du, TRIM); P(d + q, y0 + 6, u + du, TRIM); }
        }
      }
    }
    // rear elevations (seen during the orbit)
    B(D, H - 2, 0, D + 1, H, w, TRIM);
    B(D, 12, 0, D + 1, 13, w, TRIM);
    for (let f = -1; f < floors; f++) {
      const y0 = f < 0 ? 3 : 16 + f * 10;
      for (let u = 2; u < w - 4; u += 6) {
        const lit = hash3(u, y0, uz0 + 77) < 0.45;
        for (let y = 0; y < 6; y++) for (let q = 0; q < 3; q++) P(D - 1, y0 + y, u + q, lit ? LIT : GLASSD, lit ? M.WINDOW : M.GLASS);
        for (let q = -1; q < 4; q++) { P(D, y0 - 1, u + q, TRIM); P(D, y0 + 6, u + q, TRIM); }
        if (f < 0) for (let q = -1; q < 4; q++) { P(D, 10, u + q, (q & 1) ? spec.awn[0] : spec.awn[1]); P(D + 1, 9, u + q, (q & 1) ? spec.awn[0] : spec.awn[1]); }
      }
    }
    // chimneys
    if (rng.chance(0.7)) { const u = rng.int(3, w - 6); B(D - 7, H, u, D - 4, H + 14, u + 3, PAL([0xa5543f, 0x934735])); B(D - 8, H + 14, u - 1, D - 3, H + 15, u + 4, TRIM); }
    // warm spill from the shop windows
    for (let u = 5; u < w; u += 9) addLight(side * (F * MS_S - 1.8), 2.6, (uz0 + u) * MS_S, 0xffb561, 7.5, 0.85);
  };

  const east = [
    { body: 0xf7d977, accent: 0x2f7fae, roof: 0x4f6fb0, awn: [0xd93a45, 0xfff1dc], floors: 2, type: 'turret', turretAt: 'near', shutters: false },
    { body: 0xf59c86, accent: 0x2f7d6a, roof: 0xa8425a, awn: [0x2a8f6a, 0xfff1dc], floors: 1, type: 'gable', shutters: true, boxes: true },
    { body: 0xa8d8f0, accent: 0xb0452f, roof: 0x2f8a76, awn: [0xe8912d, 0xfff1dc], floors: 2, type: 'flat', balcony: true },
    { body: 0xd9b4ea, accent: 0x5a3f86, roof: 0x6a55a8, awn: [0x7a4fb5, 0xfff1dc], floors: 1, type: 'mansard', shutters: true, boxes: true },
  ];
  const west = [
    { body: 0xb4e0b8, accent: 0xb33d55, roof: 0xc25a3c, awn: [0x2f66bd, 0xfff1dc], floors: 2, type: 'turret', turretAt: 'near' },
    { body: 0xfff0d6, accent: 0x2b6f8f, roof: 0xc4553c, awn: [0xd93a45, 0xfff1dc], floors: 2, type: 'flat', shutters: true, boxes: true },
    { body: 0xd45a4c, accent: 0xf2e2bd, roof: 0x3a6c9e, awn: [0xf0b429, 0xfff1dc], floors: 1, type: 'mansard', balcony: true },
    { body: 0x93d0cc, accent: 0xd0567c, roof: 0x8a4f9a, awn: [0xd0567c, 0xfff1dc], floors: 1, type: 'gable', shutters: false, boxes: true },
  ];
  // z runs from the hub (small z) towards the station
  const widths = { e: [24, 21, 23, 22], w: [22, 23, 21, 24] };
  let uz = 77;
  east.forEach((s, i) => { building(1, uz, widths.e[i], s); uz += widths.e[i] + 1; });
  uz = 77;
  west.forEach((s, i) => { building(-1, uz, widths.w[i], s); uz += widths.w[i] + 1; });

  // ── gas lamps ──
  const lamp = (wx, wz) => {
    const x = Math.round(wx / MS_S), z = Math.round(wz / MS_S);
    v.box(x - 1, 0, z - 1, x + 1, 2, z + 1, 0x243a30);
    v.box(x, 2, z, x + 1, 9, z + 1, 0x2c4a3c);
    v.box(x - 1, 9, z - 1, x + 2, 10, z + 2, 0x243a30);
    v.box(x - 1, 10, z - 1, x + 2, 13, z + 2, 0xffd884, M.LAMP);
    v.box(x - 1, 13, z - 1, x + 2, 14, z + 2, 0x243a30);
    v.set(x, 14, z, GOLD, M.GOLD);
    addLight(wx + 0.25, 5.6, wz + 0.25, 0xffb04e, 9.5, 1.15);
  };
  for (let z = 40; z <= 82; z += 8.4) { lamp(7.7, z); lamp(-8.2, z); }
  for (const x of [-18.5, -11, 10.5, 18]) lamp(x, 89);

  // ── bunting across the street ──
  for (const wz of [46, 63, 79]) {
    const z = Math.round(wz / MS_S);
    for (let x = -20; x < 20; x++) {
      const sag = Math.round(4.5 * (1 - (x / 20) ** 2));
      const y = 25 - sag;
      v.set(x, y, z, 0x5a4a52);
      if (x % 3 === 0) { const c = [0xff4d5e, 0xffd23e, 0x38b6ff, 0x62d46a, 0xff86c8][((x + 40) / 3) % 5 | 0]; v.set(x, y - 1, z, c, M.SOFT); v.set(x, y - 2, z, c, M.SOFT); }
    }
  }

  // ── planters, benches and carts ──
  for (let z = 44; z <= 80; z += 8.4)
    for (const x of [-12.8, 12]) {
      const vx = x < 0 ? -18 : 16, vz = Math.round(z / MS_S) + 3;
      v.box(vx, 0, vz, vx + 2, 2, vz + 3, 0xb98a62);
      for (let i = 0; i < 6; i++) v.set(vx + (i & 1), 2, vz + (i >> 1), [0xff3d5e, 0xffd23e, 0xb35cff][(i + vz) % 3], M.FOLIAGE);
    }

  // ── town square: flag pole and floral gardens ──
  v.cyl(0, 172, 0, 2, 4.5, 0xe9dcc4);
  v.cyl(0, 172, 2, 3, 3.2, (x, y, z) => jit(hash3(x, y, z) < 0.5 ? 0xff3d57 : 0xffffff, 0.1, x, y, z), M.FOLIAGE);
  v.box(0, 2, 172, 1, 38, 173, 0xf2f2f6, M.METAL);
  v.set(0, 38, 172, GOLD, M.GOLD);
  for (const s of [-1, 1]) {
    const cx = s * 29, cz = 172;
    v.ecyl(cx, cz, 0, 1, 11, 6.4, 0xefe2c8);
    for (let z = cz - 7; z < cz + 7; z++)
      for (let x = cx - 12; x < cx + 12; x++) {
        const dx = (x + 0.5 - cx) / 10, dz = (z + 0.5 - cz) / 5.4, d = Math.hypot(dx, dz);
        if (d > 1) continue;
        const a = Math.atan2(dz, dx), star = 0.5 + 0.2 * Math.cos(a * 8);
        const c = d < 0.2 ? 0xffd22e : d < star ? 0xe8283f : d < 0.84 ? 0x3f9a34 : (hash3(x, 3, z) < 0.5 ? 0xffffff : 0xa84dd8);
        v.set(x, 1, z, jit(c, 0.12, x, 1, z), M.FOLIAGE);
        if (d < 0.2) v.set(x, 2, z, jit(c, 0.12, x, 2, z), M.FOLIAGE);
      }
  }
  addStatic(v);
  addFlag(0.5, 19.2, 86.25, 0xe83a52, 1.5);
}

BUILDERS.push(['mainstreet', buildMainStreet]);
