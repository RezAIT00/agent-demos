// ───────────────────────────── monorail ─────────────────────────────
function monorailCar(kind, stripe) { // kind: 1 nose, 0 middle, -1 tail
  return prop(0.27, (v) => {
    const L = 13;
    for (let x = -L; x < L; x++) {
      // nose taper on the end cars
      let u = 0;
      if (kind === 1 && x > L - 12) u = (x - (L - 12)) / 12;
      if (kind === -1 && x < -L + 12) u = (-L + 12 - x) / 12;
      const top = Math.round(14 - 8.5 * Math.pow(u, 1.8));
      const hw = Math.round(7 - 3.4 * Math.pow(u, 2.2));
      for (let y = -4; y < top; y++) {
        const w = y >= top - 2 ? hw - (y - (top - 2)) - 1 : y < -2 ? hw - 1 : hw;
        for (let z = -w; z < w; z++) {
          if (y < 0 && z >= -2 && z < 2) continue; // saddle over the beam
          const side = z === -w || z === w - 1;
          let c = 0xf7f8fc, m = M.GLOSS;
          if (y < 0) { c = 0x8f96ac; m = 0; }
          if (y >= 2 && y < 5) { c = stripe; }
          const winBand = y >= 6 && y < 10;
          const screen = u > 0.18 && u < 0.85 && y >= top - 4 && y < top;
          if (winBand && side && u < 0.2 && ((x + 40) % 6) !== 0) { c = ((x + 40) % 12) < 6 ? 0xffd488 : 0x2c3e66; m = ((x + 40) % 12) < 6 ? M.WINDOW : M.GLASS; }
          if (screen || (winBand && u >= 0.2 && u < 0.72)) { c = 0x1c2c4e; m = M.GLASS; }
          if (y === 5 && side) c = shade(stripe, 0.8);
          v.set(x, y, z, c, m);
        }
      }
      if (u === 0 && x % 4 === 0) v.box(x, 14, -2, x + 2, 15, 2, 0xc9cede, M.METAL);
    }
    if (kind !== 0) {
      const x = kind === 1 ? L - 1 : -L;
      for (const z of [-3, 2]) v.set(x, 2, z, kind === 1 ? 0xfff6c8 : 0xff4a3a, M.HOT);
    }
  });
}

function buildMonorail() {
  // beam and pylons
  const boxes = [];
  const N = Math.round(MONO.length / 2.2);
  let prev = MONO.at(0);
  for (let i = 1; i <= N; i++) {
    const cur = MONO.at((i / N) * MONO.length);
    boxes.push(beamBox(V3(prev.x, prev.y - 0.62, prev.z), V3(cur.x, cur.y - 0.62, cur.z), 1.0, 1.2, i % 7 === 0 ? 0xd9dae6 : 0xeceaf2, 0.18));
    boxes.push(beamBox(V3(prev.x, prev.y - 1.34, prev.z), V3(cur.x, cur.y - 1.34, cur.z), 0.5, 0.3, 0x9a9db4, 0.12));
    prev = cur;
  }
  const NP = Math.round(MONO.length / 17);
  const railPts = RAIL.samples(1);
  const onRail = (p) => railPts.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 11);
  for (let i = 0; i < NP; i++) {
    let d = ((i + 0.4) / NP) * MONO.length;
    for (const off of [0, 3.5, -3.5, 6.5, -6.5]) if (!onRail(MONO.at(d + off))) { d += off; break; }
    const p = MONO.at(d), t = MONO.tan(d);
    if (onRail(p)) continue;
    if (Math.hypot(p.x - CR.x, p.z - CR.z) < 23) continue;
    const wet = isWaterCell(Math.floor(p.x), Math.floor(p.z));
    const gy = wet ? -3.4 : groundY(p.x, p.z) - 0.3;
    if (!isLandCell(Math.floor(p.x), Math.floor(p.z))) continue;
    const l = Math.hypot(t.x, t.z), nx = -t.z / l, nz = t.x / l;
    const top = p.y - 1.5;
    boxes.push(beamBox(V3(p.x, gy, p.z), V3(p.x, gy + (top - gy) * 0.55, p.z), 1.35, 1.35, 0xe4e2ec));
    boxes.push(beamBox(V3(p.x, gy + (top - gy) * 0.52, p.z), V3(p.x, top, p.z), 1.05, 1.05, 0xf0eef6));
    boxes.push(beamBox(V3(p.x - nx * 1.5, top + 0.05, p.z - nz * 1.5), V3(p.x + nx * 1.5, top + 0.05, p.z + nz * 1.5), 1.5, 0.55, 0xd6d6e4));
    boxes.push(beamBox(V3(p.x, gy, p.z), V3(p.x, gy + 0.7, p.z), 2.0, 2.0, 0xbfbdca));
  }
  scene.add(boxMesh(boxes, { roughness: 0.55, metalness: 0.05 }));

  const stripes = [0xe0303c, 0x2f72e0, 0xe0303c, 0x2f72e0];
  const spacing = 7.15;
  const trains = stripes.map((s) => {
    const cars = [monorailCar(1, s), monorailCar(0, s), monorailCar(0, s), monorailCar(0, s), monorailCar(-1, s)];
    cars.forEach((c) => scene.add(c));
    return cars;
  });
  onFrame((t) => {
    trains.forEach((cars, i) => {
      // four trains, two liveries: half a lap per loop lands each on its twin
      const d = (i / 4) * MONO.length + (t / T_LOOP) * (MONO.length / 2) + 22;
      followPath(cars, MONO, d, spacing, 0.12);
    });
  });
}

// ───────────────────────────── steam railroad ─────────────────────────────
function steamLoco() {
  const RED = 0xcc2430, DRED = 0x8e1622, BLACK = 0x252229, GOLD = 0xf4c04a;
  return prop(0.27, (v) => {
    v.box(-14, 2, -5, 15, 4, 5, BLACK);
    // boiler with brass bands
    for (let x = -3; x < 12; x++) for (let y = 4; y < 13; y++) for (let z = -5; z < 5; z++) {
      const d = Math.hypot(y + 0.5 - 8.4, z + 0.5);
      if (d < 4.6) v.set(x, y, z, x % 5 === 0 ? GOLD : x > 8 ? BLACK : RED, x % 5 === 0 ? M.GOLD : M.GLOSS);
    }
    v.cyl(8.5, 0, 12, 18, 1.7, BLACK, M.GLOSS); v.cone(8.5, 0, 18, 22, 1.8, 3.6, BLACK, M.GLOSS); v.cyl(8.5, 0, 22, 23, 3.8, GOLD, M.GOLD);
    v.ellipsoid(3, 13.2, 0, 2.2, 2.4, 2.2, GOLD, M.GOLD);
    v.ellipsoid(-1, 13, 0, 1.4, 1.6, 1.4, GOLD, M.GOLD);
    v.box(11, 12, -2, 14, 15, 2, BLACK); v.box(14, 12, -1, 15, 14, 1, 0xfff2b8, M.HOT);
    // cab
    v.box(-13, 4, -6, -3, 16, 6, RED, M.GLOSS);
    for (const z of [-6, 5]) { v.box(-11, 10, z, -5, 14, z + 1, 0xffd488, M.WINDOW); v.box(-13, 8, z, -3, 9, z + 1, GOLD, M.GOLD); }
    v.box(-15, 16, -7, -2, 17, 7, DRED); v.box(-14, 17, -5, -3, 18, 5, GOLD, M.GOLD);
    // cowcatcher
    for (let i = 0; i < 6; i++) v.box(14 + i, 1, -5 + i, 15 + i, 5 - (i >> 1), 5 - i, i % 2 ? GOLD : RED, i % 2 ? M.GOLD : 0);
    // wheels
    for (const [x, r] of [[-9, 3.4], [-1, 3.4], [7, 2.4], [12, 2.4]])
      for (const z of [-7, 6]) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const d = Math.hypot(a, b); if (d <= r) v.set(x + a, Math.round(r - 1.6) + b, z, d > r - 1.1 ? BLACK : d < 1.1 ? GOLD : RED, d < 1.1 ? M.GOLD : 0); }
    v.box(-9, 2, -8, 0, 3, -7, GOLD, M.GOLD); v.box(-9, 2, 7, 0, 3, 8, GOLD, M.GOLD);
  });
}
function steamTender() {
  return prop(0.27, (v) => {
    v.box(-9, 2, -5, 9, 4, 5, 0x252229);
    v.box(-8, 4, -6, 8, 11, 6, 0xb81e2c, M.GLOSS);
    v.box(-8, 11, -6, 8, 12, 6, 0xf4c04a, M.GOLD);
    v.carve(-6, 10, -4, 6, 13, 4);
    for (let x = -6; x < 6; x++) for (let z = -4; z < 4; z++) { const h = 10 + ((hash2(x, z) * 3) | 0); v.box(x, 9, z, x + 1, h, z + 1, J(0x9a6636, 0.3)); }
    for (const x of [-6, 4]) for (const z of [-7, 6]) v.box(x, 0, z, x + 4, 3, z + 1, 0x252229);
  });
}
function steamCoach(i) {
  const roof = [0xf4e6c8, 0xe8b842, 0xf4e6c8, 0xe8b842][i % 4];
  return prop(0.27, (v) => {
    v.box(-13, 2, -5, 13, 4, 5, 0x252229);
    v.box(-13, 4, -6, 13, 7, 6, 0xc42432, M.GLOSS);
    v.box(-13, 7, -6, 13, 8, 6, 0xf4c04a, M.GOLD);
    v.box(-12, 7, -5, 12, 8, 5, 0x8a5a3a);
    for (let x = -13; x <= 12; x += 5) for (const z of [-6, 5]) v.box(x, 8, z, x + 1, 14, z + 1, 0xb01c2a);
    for (let x = -10; x < 11; x += 5) for (const z of [-4, 1]) {
      if (hash3(x, z, i) < 0.2) continue;
      const shirt = [0xff4a5a, 0x35a8ff, 0xffd23e, 0x58d06a, 0xff86cc, 0xffffff, 0x9a6ae8][(hash3(z, x, i * 7) * 7) | 0];
      v.box(x, 8, z, x + 2, 11, z + 3, shirt); v.box(x, 11, z + 1, x + 2, 13, z + 3, [0xf1c09a, 0xc98a60, 0x8a5a3c][(i + x + 20) % 3]);
    }
    for (const z of [-4, 3]) v.box(-9, 13, z, 9, 14, z + 1, 0xffd890, M.LAMP);
    v.box(-14, 14, -7, 14, 15, 7, (x) => (((x + 14) >> 2) & 1 ? 0xc42432 : roof));
    v.box(-13, 15, -5, 13, 16, 5, roof);
    v.box(-12, 16, -2, 12, 17, 2, 0xc42432);
    for (const x of [-10, -6, 4, 8]) for (const z of [-7, 6]) v.box(x, 0, z, x + 3, 3, z + 1, 0x252229);
  });
}
function buildRailroad() {
  scene.add(railTrack(RAIL, { gauge: 1.9, tie: 1.25, tieColor: 0x6a4630, railColor: 0xa9adbb, ballast: 0xa89683, y: 0.06 }));
  // stone piers wherever the line crosses water
  const piers = [];
  for (let d = 0; d < RAIL.length; d += 2.4) {
    const p = RAIL.at(d);
    if (isWaterCell(Math.floor(p.x), Math.floor(p.z))) {
      piers.push(beamBox(V3(p.x, -3.6, p.z), V3(p.x, -0.1, p.z), 1.7, 1.7, 0xb7a690));
      piers.push(beamBox(V3(p.x - 1.2, -0.2, p.z), V3(p.x + 1.2, -0.2, p.z), 2.9, 0.4, 0x8c6a4a));
    }
  }
  if (piers.length) scene.add(boxMesh(piers, { roughness: 0.9 }));
  const cars = [steamLoco(), steamTender(), steamCoach(0), steamCoach(1), steamCoach(2), steamCoach(3)];
  const offs = [0, 6.9, 14.1, 21.9, 29.7, 37.5];
  cars.forEach((c) => scene.add(c));
  const head = (t) => (t / T_LOOP) * RAIL.length + 12;
  onFrame((t) => { cars.forEach((c, i) => RAIL.place(c, head(t) - offs[i], 0.72)); });
  addSmoker({
    rate: 62, life: 2.1, rise: 3.6, size: 1.35, tone: 0.98,
    at: (t, out) => { const d = head(t); const p = RAIL.at(d), tg = RAIL.tan(d); out.set(p.x + tg.x * 2.3, p.y + 7, p.z + tg.z * 2.3); },
  });
}

// ───────────────────────────── boats ─────────────────────────────
const WAKES = [];
function buildWakes() {
  const SEG = 26;
  const count = WAKES.length;
  const pos = new Float32Array(count * (SEG + 1) * 2 * 3), info = new Float32Array(count * (SEG + 1) * 2 * 2);
  const idx = [];
  for (let w = 0; w < count; w++) for (let i = 0; i < SEG; i++) { const a = w * (SEG + 1) * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));
  g.setIndex(idx);
  for (let w = 0; w < count; w++) for (let i = 0; i <= SEG; i++) for (let s = 0; s < 2; s++) { const k = (w * (SEG + 1) * 2 + i * 2 + s) * 2; info[k] = i / SEG; info[k + 1] = s * 2 - 1; }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime },
    vertexShader: `attribute vec2 aInfo; varying vec2 vI; varying vec3 vW; void main() { vI = aInfo; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vI; varying vec3 vW;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.7, 311.7))) * 43758.545); }
      void main() {
        float age = vI.x, s = abs(vI.y);
        float arms = smoothstep(0.42, 0.8, s) * (1.0 - smoothstep(0.86, 1.0, s));
        float churn = (1.0 - smoothstep(0.0, 0.42, s)) * (1.0 - smoothstep(0.0, 0.45, age));
        vec2 cell = floor(vW.xz * 2.2);
        float speck = step(0.28 + age * 0.45, h(cell + floor(uTime * 15.0)));
        float a = (arms * 0.8 + churn) * pow(1.0 - age, 1.3) * (0.45 + 0.55 * speck);
        gl_FragColor = vec4(vec3(1.05, 1.1, 1.12), a * 0.85);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  fxScene.add(mesh);
  const p = new THREE.Vector3(), tg = new THREE.Vector3();
  onFrame((t) => {
    WAKES.forEach((wk, w) => {
      for (let i = 0; i <= SEG; i++) {
        const age = i / SEG;
        const d = wk.dist(t) - wk.stern - age * wk.len;
        wk.path.at(d, p); wk.path.tan(d, tg);
        const l = Math.hypot(tg.x, tg.z) || 1;
        const hw = wk.w0 + age * wk.spread;
        for (let s = 0; s < 2; s++) {
          const side = (s * 2 - 1) * hw;
          const k = (w * (SEG + 1) * 2 + i * 2 + s) * 3;
          pos[k] = p.x - (tg.z / l) * side; pos[k + 1] = WATER_Y + 0.09; pos[k + 2] = p.z + (tg.x / l) * side;
        }
      }
    });
    g.attributes.position.needsUpdate = true;
  });
}
const ellipsePath = (cx, cz, rx, rz, y = WATER_Y, n = 16, dir = 1, wob = 0) =>
  new Path(Array.from({ length: n }, (_, i) => { const a = dir * (i / n) * TAU; const w = 1 + wob * Math.sin(a * 3 + cx); return [cx + Math.cos(a) * rx * w, y, cz + Math.sin(a) * rz * w]; }), true);

function ferryModel(trim) {
  return prop(0.3, (v) => {
    for (let x = -17; x < 18; x++) {
      const taper = x > 9 ? Math.round(((x - 9) / 9) ** 2 * 7) : x < -12 ? Math.round(((-12 - x) / 5) * 3) : 0;
      const w = 8 - taper;
      if (w < 1) continue;
      v.box(x, -1, -w, x + 1, 2, w, trim);
      v.box(x, 2, -w, x + 1, 3, w, 0xf8f8fa);
      v.box(x, 0, -w, x + 1, 1, w, 0xf8f8fa);
    }
    v.box(-13, 3, -6, 9, 8, 6, 0xf8f8fa);
    for (let x = -12; x < 8; x += 3) for (const z of [-6, 5]) v.box(x, 4, z, x + 2, 7, z + 1, 0xffd488, M.WINDOW);
    v.box(-15, 8, -7, 11, 9, 7, trim);
    for (let x = -13; x < 10; x += 3) for (const z of [-6, 5]) v.box(x, 9, z, x + 1, 13, z + 1, 0xf8f8fa);
    for (let x = -11; x < 7; x += 3) for (const z of [-4, 2]) if (hash2(x, z) < 0.75) { v.box(x, 9, z, x + 2, 11, z + 2, [0xff4a5a, 0x35a8ff, 0xffd23e, 0x58d06a, 0xff86cc][(hash2(z, x) * 5) | 0]); v.box(x, 11, z, x + 2, 13, z + 2, 0xf1c09a); }
    v.box(-15, 13, -7, 10, 14, 7, 0xf8f8fa);
    v.box(-15, 13, -7, 10, 14, -6, trim); v.box(-15, 13, 6, 10, 14, 7, trim);
    v.box(0, 14, -3, 7, 19, 3, 0xf8f8fa);
    v.box(1, 15, -3, 6, 18, -2, 0x2c3e66, M.GLASS); v.box(1, 15, 2, 6, 18, 3, 0x2c3e66, M.GLASS); v.box(6, 15, -2, 7, 18, 2, 0xffd488, M.WINDOW);
    v.box(-1, 19, -4, 8, 20, 4, trim);
    v.cyl(-8, 0, 14, 20, 2, trim); v.cyl(-8, 0, 20, 21, 2.2, 0x2a2630);
    v.box(3, 20, 0, 4, 26, 1, 0xe8e8f0, M.METAL); v.set(3, 26, 0, 0xfff0c0, M.LAMP);
  });
}
function speedboat(hull) {
  return prop(0.27, (v) => {
    for (let x = -8; x < 10; x++) { const w = x > 3 ? Math.max(1, Math.round(4 - (x - 3) * 0.55)) : 4; v.box(x, 0, -w, x + 1, 2, w, 0xf7f7fa, M.GLOSS); v.box(x, 2, -w, x + 1, 3, w, hull, M.GLOSS); }
    v.carve(-6, 2, -2, 1, 4, 2);
    v.box(1, 3, -3, 2, 5, 3, 0x8fd8f0, M.GLASS);
    v.box(-4, 2, -2, -2, 5, 0, 0xffd23e); v.box(-4, 5, -2, -2, 7, 0, 0xf1c09a);
    v.box(-2, 2, 0, 0, 5, 2, 0x35a8ff); v.box(-2, 5, 0, 0, 7, 2, 0xc98a60);
    v.box(-10, 0, -1, -8, 3, 1, 0x30303a);
  });
}
function buildBoats() {
  const bob = (t, ph) => WATER_Y + 0.12 + 0.09 * cyc(t, 7, ph);
  // two ferries on opposite sides of the palm island
  const fp = ellipsePath(PALMISLE.x, PALMISLE.z + 0.2, 33, 13.2, WATER_Y, 20);
  [0, 1].forEach((i) => {
    const f = ferryModel(0x1f8f86);
    scene.add(f);
    const dist = (t) => (i / 2 + t / T_LOOP / 2) * fp.length + 8;
    onFrame((t) => { fp.place(f, dist(t)); f.position.y = bob(t, i / 2) + 0.15; });
    WAKES.push({ path: fp, dist, stern: 4.6, len: 17, w0: 1.8, spread: 3.2 });
  });
  const boats = [
    { path: ellipsePath(34, 133.5, 13, 8.5, WATER_Y, 14, -1, 0.07), c: 0xe03848, laps: 2, ph: 0.1 },
    { path: ellipsePath(-66, 134, 11, 9, WATER_Y, 14, 1, 0.08), c: 0x2f72e0, laps: 2, ph: 0.55 },
    { path: ellipsePath(130, 46, 17, 15, WATER_Y, 16, 1, 0.08), c: 0xf0a820, laps: 1, ph: 0.0 },
    { path: ellipsePath(130, 46, 17, 15, WATER_Y, 16, 1, 0.08), c: 0x7a4fd0, laps: 1, ph: 0.5 },
  ];
  boats.forEach((b, i) => {
    const m = speedboat(b.c);
    scene.add(m);
    const dist = (t) => (b.ph + (t / T_LOOP) * b.laps) * b.path.length;
    onFrame((t) => { b.path.place(m, dist(t)); m.position.y = bob(t, i * 0.27) + 0.05; m.rotation.x = 0.07 * cyc(t, 9, i * 0.4); });
    WAKES.push({ path: b.path, dist, stern: 2.2, len: 15, w0: 0.7, spread: 2.6 });
  });
  // friendship launch on the World Showcase lagoon
  const wp = ellipsePath(WSL.x - 2, WSL.z + 1, 11.5, 9.5, WATER_Y, 14);
  const fl = ferryModel(0xc2403a);
  fl.scale.setScalar(0.5);
  scene.add(fl);
  const wd = (t) => (t / T_LOOP) * wp.length;
  onFrame((t) => { wp.place(fl, wd(t)); fl.position.y = bob(t, 0.3) + 0.05; });
  WAKES.push({ path: wp, dist: wd, stern: 2.4, len: 10, w0: 0.9, spread: 1.6 });
  buildRiverboat();
}

function buildRiverboat() {
  const path = ellipsePath(RIVER.x + 0.2, RIVER.z, 18.4, 12.9, WATER_Y, 20, -1);
  const S = 0.27;
  const boat = new THREE.Group();
  boat.add(prop(S, (v) => {
    const WHITE = 0xfaf8f4, RED = 0xc82a34, GOLD = 0xf4c04a;
    for (let x = -18; x < 22; x++) {
      const w = x > 12 ? Math.max(1, Math.round(8 - ((x - 12) / 10) ** 1.6 * 7)) : 8;
      v.box(x, -1, -w, x + 1, 1, w, RED); v.box(x, 1, -w, x + 1, 3, w, WHITE);
    }
    const deck = (x0, x1, y, hw) => {
      v.box(x0 + 2, y, -hw + 2, x1 - 2, y + 6, hw - 2, WHITE);
      for (let x = x0 + 4; x < x1 - 4; x += 3) for (const z of [-hw + 2, hw - 3]) v.box(x, y + 1, z, x + 2, y + 5, z + 1, 0xffd488, M.WINDOW);
      for (let x = x0; x < x1; x += 3) for (const z of [-hw, hw - 1]) v.box(x, y, z, x + 1, y + 6, z + 1, WHITE);
      for (let x = x0; x < x1; x++) for (const z of [-hw, hw - 1]) v.set(x, y + 2, z, WHITE);
      v.box(x0 - 1, y + 6, -hw - 1, x1 + 1, y + 7, hw + 1, WHITE);
      for (let x = x0 - 1; x < x1 + 1; x += 2) for (const z of [-hw - 1, hw]) v.set(x, y + 5, z, GOLD, M.GOLD);
    };
    deck(-15, 15, 3, 8);
    deck(-12, 11, 10, 7);
    v.box(-3, 17, -4, 6, 22, 4, WHITE);
    for (const z of [-4, 3]) v.box(-2, 18, z, 5, 21, z + 1, 0xffd488, M.WINDOW);
    v.box(5, 18, -3, 6, 21, 3, 0x2c3e66, M.GLASS);
    v.box(-4, 22, -5, 7, 23, 5, RED); v.box(-2, 23, -3, 5, 24, 3, GOLD, M.GOLD);
    for (const z of [-3.5, 3.5]) { v.cyl(10, z, 17, 31, 1.7, 0x25222a, M.GLOSS); v.cyl(10, z, 31, 32, 2.6, GOLD, M.GOLD); v.cyl(10, z, 27, 28, 2.1, RED); }
    v.box(19, 3, 0, 20, 15, 1, WHITE); v.box(16, 14, 0, 20, 17, 1, RED);
    for (const z of [-8, 7]) v.box(-23, 1, z, -18, 5, z + 1, RED);
  }));
  const wheel = prop(S, (v) => {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      v.line([0, 0, -6], [Math.cos(a) * 7, Math.sin(a) * 7, -6], 0xc82a34);
      v.line([0, 0, 5], [Math.cos(a) * 7, Math.sin(a) * 7, 5], 0xc82a34);
      v.line([Math.cos(a) * 7, Math.sin(a) * 7, -6], [Math.cos(a) * 7, Math.sin(a) * 7, 5], 0xe8443c);
      for (let z = -5; z < 5; z++) v.dot(Math.cos(a) * 6, Math.sin(a) * 6, z, 0xe8443c);
    }
    v.box(-1, -1, -7, 1, 1, 7, 0xf4c04a, M.GOLD);
  });
  wheel.position.set(-23.5 * S, 3.2 * S, 0);
  boat.add(wheel);
  scene.add(boat);
  const dist = (t) => (t / T_LOOP) * path.length + 6;
  onFrame((t) => {
    path.place(boat, dist(t));
    boat.position.y = WATER_Y + 0.22 + 0.06 * cyc(t, 5);
    wheel.rotation.z = TAU * (t / T_LOOP) * 9;
  });
  WAKES.push({ path, dist, stern: 6.8, len: 14, w0: 1.5, spread: 1.7 });
  for (const z of [-0.95, 0.95])
    addSmoker({
      rate: 40, life: 1.7, rise: 2.8, size: 0.9, tone: 0.86,
      at: (t, out) => { const d = dist(t); const p = path.at(d), g = path.tan(d); out.set(p.x + g.x * 2.7 - g.z * z, WATER_Y + 9, p.z + g.z * 2.7 + g.x * z); },
    });
}

// ───────────────────────────── Skyliner gondolas ─────────────────────────────
function buildSkyliner() {
  const lines = [
    { pts: [[-116, 22], [-123, 48], [-117, 78], [-86, 100], [-50, 110]], h: 22 },
    { pts: [[141, -7], [146, 20], [142, 50], [125, 82]], h: 23 },
  ];
  const BODY = [0xe8343f, 0x2f7fe8, 0xf7bf1f, 0x34b35a, 0xf57c1f, 0x9150d8];
  const cabin = (c) => prop(0.27, (v) => {
    v.box(-5, -15, -4, 5, -13, 4, c, M.GLOSS);
    v.box(-5, -13, -4, 5, -8, 4, 0x25365a, M.GLASS);
    for (const x of [-5, -1, 4]) for (const z of [-4, 3]) v.box(x, -13, z, x + 1, -8, z + 1, c, M.GLOSS);
    v.box(-3, -13, -3, 3, -10, 3, 0xffd488, M.WINDOW);
    v.box(-5, -8, -4, 5, -6, 4, c, M.GLOSS); v.box(-4, -6, -3, 4, -5, 3, 0xf6f7fb, M.GLOSS);
    v.box(0, -5, 0, 1, 1, 1, 0xc9cede, M.METAL); v.box(-2, 0, 0, 3, 1, 1, 0x50566a, M.METAL);
  });
  const solid = [], cables = [];
  lines.forEach((line, li) => {
    // two parallel cables joined by turnarounds form one closed loop
    const OFF = 2.1;
    const side = (s) => line.pts.map((p, i) => {
      const a = line.pts[Math.max(0, i - 1)], b = line.pts[Math.min(line.pts.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      return [p[0] - (dz / l) * OFF * s, line.h, p[1] + (dx / l) * OFF * s];
    });
    const go = side(1), back = side(-1).reverse();
    const loop = [];
    const withMid = (arr) => arr.forEach((p, i) => { loop.push(p); if (i + 1 < arr.length) { const q = arr[i + 1]; loop.push([(p[0] + q[0]) / 2, line.h - 1.1, (p[2] + q[2]) / 2]); } });
    withMid(go); withMid(back);
    const path = new Path(loop, true, 0.4);
    const pts = path.samples(2.5);
    for (let i = 0; i + 1 < pts.length; i++) cables.push(beamBox(pts[i], pts[i + 1], 0.2, 0.2, 0x4c4660, 0.05));
    line.pts.forEach((p, i) => {
      const end = i === 0 || i === line.pts.length - 1;
      const a = line.pts[Math.max(0, i - 1)], b = line.pts[Math.min(line.pts.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      const gy = isWaterCell(Math.floor(p[0]), Math.floor(p[1])) ? -3.4 : groundY(p[0], p[1]);
      solid.push(beamBox(V3(p[0], gy, p[1]), V3(p[0], line.h + 1.6, p[1]), 1.0, 1.0, 0xdfe2ee));
      solid.push(beamBox(V3(p[0] - nx * 2.8, line.h + 1.5, p[1] - nz * 2.8), V3(p[0] + nx * 2.8, line.h + 1.5, p[1] + nz * 2.8), 0.8, 0.5, 0x4a9fd8));
      for (const s of [-OFF, OFF]) solid.push(beamBox(V3(p[0] + nx * s, line.h + 0.2, p[1] + nz * s), V3(p[0] + nx * s, line.h + 1.5, p[1] + nz * s), 0.45, 0.45, 0x8b92ac));
      if (end) {
        solid.push(beamBox(V3(p[0] - 3.4, line.h + 2.6, p[1]), V3(p[0] + 3.4, line.h + 2.6, p[1]), 6.4, 1.1, 0xf2efe8));
        solid.push(beamBox(V3(p[0] - 2.4, line.h + 3.5, p[1]), V3(p[0] + 2.4, line.h + 3.5, p[1]), 4.4, 0.7, 0xe8505a));
      }
      maskCircle(p[0], p[1], 2.5, 3);
      addLight(p[0], 3, p[1], 0x80c8ff, 7, 0.7);
    });
    const n = 6 * Math.max(2, Math.round(path.length / (6 * 15)));
    const spacing = path.length / n;
    const cabins = Array.from({ length: n }, (_, i) => { const c = cabin(BODY[(i + li * 2) % 6]); scene.add(c); return c; });
    const travel = spacing * 6; // one full colour cycle per loop, so t=12 matches t=0
    onFrame((t) => {
      cabins.forEach((c, i) => {
        const d = i * spacing + (t / T_LOOP) * travel;
        const p = path.at(d), g = path.tan(d);
        c.position.set(p.x, p.y, p.z);
        // phase repeats every six cabins, the same period as the colours, so the seam is invisible
        c.rotation.set(0.05 * cyc(t, 4, (i % 6) * 0.17), Math.atan2(-g.z, g.x), 0.045 * cyc(t, 5, (i % 6) * 0.29), 'YXZ');
      });
    });
  });
  scene.add(boxMesh(solid, { roughness: 0.5, metalness: 0.2 }));
  scene.add(boxMesh(cables, { roughness: 0.5, metalness: 0.4 }));
}
BUILDERS.push(['monorail', buildMonorail], ['railroad', buildRailroad], ['boats', buildBoats], ['skyliner', buildSkyliner], ['wakes', buildWakes], ['smoke', buildSmoke]);
