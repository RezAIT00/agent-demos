// ───────────────────────────── hot-air balloons ─────────────────────────────
function hotAirBalloon(style) {
  const RED = 0xe22534, WHITE = 0xfbf7f0, BLUE = 0x2350c8, GOLD = 0xf4c04a;
  const v = new Vox(0.8);
  const R = 13.5, H = 33;
  const radius = (y) => { // teardrop envelope
    const u = y / H;
    if (u < 0.62) return lerp(3.4, R, Math.pow(Math.sin((u / 0.62) * (Math.PI / 2)), 0.9));
    return R * Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2));
  };
  for (let y = 0; y < H; y++) {
    const r = Math.max(1.2, radius(y + 0.5));
    v.cyl(0, 0, y, y + 1, r, (x, yy, z) => {
      const a = (Math.atan2(z + 0.5, x + 0.5) / TAU + 1) % 1;
      let c;
      if (style === 0) c = [RED, WHITE, BLUE, WHITE][Math.floor(a * 16) % 4];
      else if (style === 1) { const zig = yy + Math.abs(fract(a * 10) - 0.5) * 9; c = [BLUE, WHITE, RED, WHITE, RED, WHITE, BLUE, WHITE][Math.floor(zig / 4.4) % 8]; }
      else { const sw = a * 12 + yy * 0.16; c = [RED, WHITE, BLUE][Math.floor(sw) % 3]; }
      if (yy === 13 || yy === 14) c = style === 1 ? c : GOLD;
      if (yy > H - 4) c = style === 2 ? RED : BLUE;
      return jit(c, 0.04, x, yy, z);
    }, M.MATTE, y > 2 && y < H - 3 ? r - 2.2 : -1);
  }
  v.cyl(0, 0, -1, 0, 4, GOLD, M.GOLD, 2.6);
  for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) v.line([x * 1.15, 0, z * 1.15], [x * 0.7, -8, z * 0.7], 0x8a6a50);
  v.box(-3, -13, -3, 3, -8, 3, (x, y, z) => jit(((x + y + z) & 1) ? 0xa86e3c : 0x8a552c, 0.12, x, y, z));
  v.box(-4, -8, -4, 4, -7, 4, 0x6a4020);
  v.carve(-3, -9, -3, 3, -7, 3);
  for (const [x, z, c] of [[-2, -1, RED], [1, 1, BLUE], [0, -2, 0xffd23e]]) { v.box(x, -9, z, x + 1, -7, z + 1, c); v.set(x, -7, z, 0xf1bd96); }
  v.box(-2, -3, -2, 2, -2, 2, 0x4a4a52, M.METAL);
  const g = new THREE.Group();
  g.add(voxMesh(v, { dynamic: true, aoStrength: 0.7 }));
  const flame = prop(0.8, (f) => { f.cone(0, 0, -2, 3, 1.5, 0.4, 0xff9a24, M.HOT); f.box(-1, -2, -1, 1, 0, 1, 0xffe890, M.HOT); }, { cast: false });
  g.add(flame);
  scene.add(g);
  return { g, flame };
}
function buildHotAirBalloons() {
  const list = [
    { style: 0, p: [-139, 121, -16], s: 1.0, ph: 0.0, r: 7 },
    { style: 1, p: [134, 119, 6], s: 0.9, ph: 0.37, r: 8 },
    { style: 2, p: [-62, -137, 138], s: 0.72, ph: 0.68, r: 9 },
  ];
  list.forEach((b, i) => {
    const m = hotAirBalloon(b.style);
    m.g.scale.setScalar(b.s);
    onFrame((t) => {
      const a = TAU * (t / T_LOOP + b.ph);
      m.g.position.set(b.p[0] + Math.cos(a) * b.r, b.p[1] + 3.4 * cyc(t, 1, b.ph + 0.2) + 0.7 * cyc(t, 3, i * 0.3), b.p[2] + Math.sin(a) * b.r * 0.7);
      m.g.rotation.set(0.02 * cyc(t, 2, i * 0.4), (t / T_LOOP) * TAU * 0.0 + 0.35 * cyc(t, 1, i * 0.21), 0.03 * cyc(t, 2, i * 0.7));
      const burn = Math.max(0, cyc(t, 4, i * 0.33));
      m.flame.scale.set(0.5 + burn * 0.7, 0.35 + burn * (1.0 + 0.25 * cyc(t, 53, i)), 0.5 + burn * 0.7);
    });
  });
}

// ───────────────────────────── voxel clouds ─────────────────────────────
function buildClouds() {
  const rng = makeRng(1500);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, emissive: 0xcfc8ff, emissiveIntensity: 0.13 });
  const make = (sx, seed) => {
    const v = new Vox(1.55);
    const r = makeRng(seed);
    const wide = sx * 1.35;
    // a billowing heap: one tall heart, shoulders either side and small puffs trailing off
    const heap = [[0, 3.2, 0, sx * 0.42]];
    for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; heap.push([s * wide * r.range(0.22, 0.5), r.range(1.2, 2.8), r.range(-2.4, 2.4), sx * r.range(0.24, 0.36)]); }
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1; heap.push([s * wide * r.range(0.35, 0.92), r.range(0.2, 1.4), r.range(-3, 3), sx * r.range(0.11, 0.2)]); }
    for (let i = 0; i < 4; i++) heap.push([r.range(-wide, wide) * 0.28, r.range(3.8, 6.2) * (sx / 10), r.range(-2, 2), sx * r.range(0.17, 0.27)]);
    for (const [x, y, z, rr] of heap) v.ellipsoid(x, y, z, rr * 1.12, rr * 0.94, rr * 0.98, 0xfff4ef, M.MATTE, 0.5, 0.42);
    v.carve(-90, -30, -60, 90, 0, 60);
    const geo = voxGeometry(v, { aoStrength: 0.9 });
    // bake the colour ramp: sunlit cream crowns, rose flanks, violet bellies
    const colors = new Float32Array(geo.attributes.position.count * 3);
    const top = new THREE.Color(0xffffff), mid = new THREE.Color(0xeee2f2), belly = new THREE.Color(0xa7a2d8), c = new THREE.Color();
    const hi = sx * 0.62 * 1.55;
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const k = clamp(geo.attributes.position.getY(i) / hi - geo.attributes.position.getX(i) / (wide * 7), 0, 1);
      if (k < 0.45) c.copy(belly).lerp(mid, k / 0.45); else c.copy(mid).lerp(top, (k - 0.45) / 0.55);
      c.multiplyScalar(0.42 + 0.58 * geo.attributes.aCol.getW(i));
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false; m.receiveShadow = false;
    return m;
  };
  const spots = [
    [-196, -112, 24, 11], [168, -134, 30, 10], [-112, -158, 28, 9], [84, -166, -30, 12], [196, -96, -96, 9], [-210, -60, -74, 8],
    [216, 86, -120, 9], [-132, 142, -150, 10], [118, 156, -168, 8], [-206, 34, -150, 7], [190, -14, -150, 8], [24, -186, 70, 8], [-40, 166, -190, 7],
  ];
  spots.forEach(([x, y, z, sx], i) => {
    const c = make(sx, 1600 + i);
    c.scale.setScalar(rng.range(0.8, 1.05));
    scene.add(c);
    const ph = rng(), amp = rng.range(4, 9);
    onFrame((t) => c.position.set(x + amp * cyc(t, 1, ph), y + 1.2 * cyc(t, 2, ph * 2), z + amp * 0.3 * cyc(t, 1, ph + 0.25)));
  });
}
BUILDERS.push(['hotAirBalloons', buildHotAirBalloons], ['clouds', buildClouds]);
