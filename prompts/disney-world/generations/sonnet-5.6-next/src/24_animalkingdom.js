// ───────────────────────────── the Tree of Life ─────────────────────────────
const TOL = { x: -77, z: -90 };

// wildlife reliefs carved into the bark.  # light wood, = mid wood, o deep cut
const CARVINGS = {
  elephant: [
    '..===....####....===..',
    '.=====..######..=====.',
    '=======########=======',
    '===o===########===o===',
    '===o==#oo####oo#==o===',
    '===o==##########==o===',
    '====o=##########=o====',
    '.===oo==######==oo===.',
    '..=====i=####=i=====..',
    '...===ii.#==#.ii===...',
    '.....ii..####..ii.....',
    '.....i...#==#...i.....',
    '....i....####....i....',
    '..........#==#........',
    '..........#####.......',
    '...........####.##....',
    '.............####.....',
  ],
  lion: [
    '.....=..==..=.....',
    '..=.==========.=..',
    '..==============..',
    '.===##======##===.',
    '====#o######o#====',
    '.===##########===.',
    '===#o=o####o=o#===',
    '===#ooo####ooo#===',
    '.===####==####===.',
    '===#####oo#####===',
    '.===##iioo ii##==.',
    '===##iii==iii##===',
    '.====ioooooo i===.',
    '..====iiiiii====..',
    '..=.==========.=..',
    '.....=..==..=.....',
  ],
  owl: [
    '##..........##',
    '###........###',
    '.############.',
    '#iiii####iiii#',
    'iiooii##iiooii',
    'iiooii==iiooii',
    '#iiii#==#iiii#',
    '.####.==.####.',
    '=############=',
    '==#o#o##o#o#==',
    '==##o#oo#o##==',
    '==#o#o##o#o#==',
    '.=##o####o##=.',
    '...########...',
    '...ii....ii...',
  ],
  turtle: [
    '......########......',
    '....##=o==o=##......',
    '...#==o====o==#.....',
    '..#oooooooooooo#.##.',
    '..#===o====o===####.',
    '.#====o====o====#o##',
    '.##################.',
    '..##..##....##..##..',
    '..##..##....##..##..',
  ],
  giraffe: [
    '......#.#...',
    '......####..',
    '.....##o###.',
    '.....#######',
    '....###.....',
    '....#o#.....',
    '....##=.....',
    '...#o#......',
    '...###......',
    '...#o#......',
    '..###=......',
    '.#o###......',
    '#####o##....',
    '#o###o###...',
    '##.....##...',
    '##.....##...',
    '##.....##...',
  ],
  eagle: [
    '##..................##',
    '###................###',
    '.####............####.',
    '..=####........####=..',
    '...==#####..#####==...',
    '....==#########==.....',
    '......=##o###=#.......',
    '........###==.........',
    '.......=###=..........',
    '......==.#.==.........',
  ],
};

function buildTreeOfLife() {
  const v = new Vox(0.5);
  const rng = makeRng(601);
  const BARK = [0x93673f, 0x82593a, 0xa5794c, 0x714c32];
  const trunkR = (y) => { // y in voxels
    const t = clamp(y / 80, 0, 1);
    return 15.5 + 9.5 * Math.pow(1 - clamp(y / 17, 0, 1), 2.1) - 3.5 * smooth(0.1, 0.6, t) + 3.6 * smooth(0.72, 1, t);
  };
  const radiusAt = (a, y) => {
    const ridge = Math.abs(Math.sin(a * 9 + vnoise2(a * 3, y * 0.07) * 5.2));
    return trunkR(y) * (1 + 0.095 * Math.pow(ridge, 0.6) - 0.03) * (1 + 0.1 * (vnoise3(Math.cos(a) * 2.2, y * 0.055, Math.sin(a) * 2.2) - 0.5));
  };
  const barkCol = (x, y, z) => {
    const a = Math.atan2(z + 0.5, x + 0.5);
    const ridge = Math.abs(Math.sin(a * 9 + vnoise2(a * 3, y * 0.07) * 5.2));
    let c = BARK[(vnoise3(x * 0.16, y * 0.06, z * 0.16) * 3.99) | 0];
    if (ridge < 0.3) c = shade(c, 0.68);
    else if (ridge > 0.93) c = shade(c, 1.18);
    if (y < 12 && hash3(x >> 1, y >> 1, z >> 1) < 0.2 * (1 - y / 12) + 0.03) c = 0x5f7a2c;
    return jit(c, 0.1, x, y, z);
  };
  for (let y = 0; y < 82; y++)
    for (let z = -30; z < 30; z++)
      for (let x = -30; x < 30; x++) {
        const d = Math.hypot(x + 0.5, z + 0.5), a = Math.atan2(z + 0.5, x + 0.5);
        if (d <= radiusAt(a, y)) v.set(x, y, z, barkCol(x, y, z));
      }
  // buttress roots snaking across the ground
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + rng.range(-0.18, 0.18);
    const front = Math.sin(a) > 0.75;
    const L = rng.range(28, front ? 31 : 38);
    const mid = [Math.cos(a + 0.12) * L * 0.74, rng.range(3, 6), Math.sin(a + 0.12) * L * 0.74];
    v.capsule([Math.cos(a) * 12, rng.range(10, 17), Math.sin(a) * 12], mid, rng.range(4.2, 5.4), 2.8, barkCol);
    v.capsule(mid, [Math.cos(a - 0.06) * L, -1, Math.sin(a - 0.06) * L], 2.8, 1.1, barkCol);
  }

  // carve the reliefs
  const carve = (name, ang, y0, sx = 1.18, sy = 1.18) => {
    const art = CARVINGS[name];
    const h = art.length, w = Math.max(...art.map((r) => r.length));
    const W = Math.ceil(w * sx), H = Math.ceil(h * sy);
    const at = (i, j) => { const r = art[Math.floor(j / sy)]; if (!r) return '.'; return r[Math.floor(i / sx)] || '.'; };
    for (let j = -2; j < H + 2; j++)
      for (let i = -2; i < W + 2; i++) {
        const ch = i < 0 || j < 0 || i >= W || j >= H ? '.' : at(i, j);
        const y = y0 + H - j;
        const a = ang - (i - W / 2) / trunkR(y);
        const R = radiusAt(a, y);
        const putR = (rr, col, m = 0) => v.set(Math.floor(Math.cos(a) * rr), y, Math.floor(Math.sin(a) * rr), col, m);
        if (ch === '.') {
          // shadowed channel around each animal makes the silhouette read
          let near = false;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
            const ii = i + di, jj = j + dj;
            if (ii >= 0 && jj >= 0 && ii < W && jj < H && at(ii, jj) !== '.') { near = true; break; }
          }
          if (near) for (let rr = R - 1.5; rr <= R + 0.7; rr += 0.5) putR(rr, jit(0x4a2d18, 0.12, i, j, 3));
          continue;
        }
        const depth = ch === '#' ? 3.4 : ch === '=' ? 2.1 : ch === 'i' ? 4.0 : ch === ' ' ? 2.1 : 1.1;
        const col = ch === '#' ? 0xc5925a : ch === '=' || ch === ' ' ? 0xa87342 : ch === 'i' ? 0xe6c796 : 0x2c180b;
        for (let rr = R - 1; rr <= R + depth; rr += 0.45) putR(rr, jit(col, 0.09, i, j, 5), M.MATTE);
      }
  };
  const FRONT = Math.PI / 2;
  carve('elephant', FRONT - 0.02, 13, 1.12, 1.22);
  carve('owl', FRONT - 0.06, 39, 1.15, 1.15);
  carve('lion', FRONT + 1.13, 22, 1.15, 1.2);
  carve('giraffe', FRONT - 1.15, 14, 1.2, 1.3);
  carve('turtle', FRONT + 0.9, 5, 1.1, 1.1);
  carve('eagle', FRONT - 0.95, 45, 1.0, 1.1);
  carve('lion', FRONT + 2.35, 30);
  carve('owl', FRONT - 2.3, 28);

  // great limbs
  const limbs = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const reach = rng.range(32, 46);
    const end = [Math.cos(a) * reach, rng.range(88, 104), Math.sin(a) * reach];
    const elbow = [Math.cos(a + 0.15) * reach * 0.46, rng.range(78, 86), Math.sin(a + 0.15) * reach * 0.46];
    v.capsule([Math.cos(a) * 8, 70, Math.sin(a) * 8], elbow, 6.4, 4.2, barkCol);
    v.capsule(elbow, end, 4.2, 2.0, barkCol);
    v.capsule(elbow, [Math.cos(a + 0.55) * reach * 0.72, rng.range(92, 108), Math.sin(a + 0.55) * reach * 0.72], 2.8, 1.2, barkCol);
    limbs.push(end);
  }
  v.capsule([0, 74, 0], [2, 106, -3], 8, 3, barkCol);
  addStatic(v, [TOL.x, 0, TOL.z]);

  // ── canopy: a vast dome built from many leaf clouds ──
  const leaves = new Vox(1);
  const CL = [0x2c7a2d, 0x3b8f2f, 0x50a233, 0x68b038, 0x276b33, 0x7dbb3b];
  const clump = (cx, cy, cz, r, base) => {
    leaves.ellipsoid(cx, cy, cz, r, r * 0.66, r, (x, y, z) => {
      const h = (y + 0.5 - cy) / (r * 0.66);
      let c = base;
      if (h > 0.45) c = mix(base, 0xc6df4e, clamp((h - 0.45) * 0.95 + (hash3(x, y, z) - 0.5) * 0.4, 0, 0.7));
      else if (h < -0.25) c = shade(base, 0.74);
      if (hash3(x * 3, y * 5, z * 7) < 0.012) c = 0xffd37a;
      return jit(c, 0.2, x, y, z);
    }, M.FOLIAGE, 0.95, 0.5);
  };
  const CY = 45, RX = 29.5, RY = 17.5;
  const N = 74;
  for (let i = 0; i < N; i++) {
    const k = (i + 0.5) / N;
    const el = Math.asin(clamp(k * 1.04 - 0.04, -0.05, 1)), az = i * 2.399963;
    const rr = rng.range(5.0, 7.4);
    clump(Math.cos(az) * Math.cos(el) * (RX - 3), CY + Math.sin(el) * (RY - 2) + rng.range(-1.2, 1.2), Math.sin(az) * Math.cos(el) * (RX - 3), rr, CL[(i * 7) % CL.length]);
  }
  for (const e of limbs) clump(e[0] * 0.5, e[1] * 0.5 + 1.5, e[2] * 0.5, rng.range(6, 8), CL[rng.int(0, 5)]);
  for (let i = 0; i < 16; i++) { const a = rng.range(0, TAU), r = rng.range(0, 17); clump(Math.cos(a) * r, rng.range(47, 55), Math.sin(a) * r, rng.range(6, 9), CL[rng.int(0, 5)]); }
  // trailing vines around the fringe
  for (let i = 0; i < 120; i++) {
    const a = rng.range(0, TAU), r = rng.range(19, 29);
    const x = Math.floor(Math.cos(a) * r), z = Math.floor(Math.sin(a) * r);
    let y = 38;
    while (y < 58 && !leaves.get(x, y, z)) y++;
    if (y >= 58) continue;
    if (Math.sin(a) > 0.55 && r > 20) continue;
    const len = rng.int(2, 7);
    for (let j = 1; j <= len; j++) leaves.set(x, y - j, z, jit(CL[rng.int(0, 5)], 0.2, x, j, z), M.FOLIAGE);
  }
  addStatic(leaves, [TOL.x, 0, TOL.z]);
  addLight(TOL.x, 4, TOL.z + 24, 0xffb25a, 21, 1.0);
  addLight(TOL.x - 6, 16, TOL.z + 21, 0xffc47a, 15, 0.55);
  addLight(TOL.x + 8, 24, TOL.z + 19, 0xffc47a, 13, 0.45);
  addLight(TOL.x - 17, 3, TOL.z + 15, 0xff8f48, 13, 0.7);
  addLight(TOL.x + 17, 3, TOL.z + 15, 0x7de0a0, 13, 0.55);
}

// ───────────────────────────── savanna ─────────────────────────────
function giraffeModel() {
  const COAT = 0xf0bd5c, SPOT = 0x93521f;
  const coat = (x, y, z) => {
    const c = hash3(Math.floor((x + (y & 3 ? 0 : 1)) / 2), Math.floor(y / 2), Math.floor(z / 2)) < 0.46 ? SPOT : COAT;
    return jit(c, 0.08, x, y, z);
  };
  const root = new THREE.Group();
  const body = prop(0.46, (v) => {
    v.ellipsoid(0, 15, 0, 6.8, 3.9, 3.4, coat);
    for (const [x, z] of [[-4.5, -2.2], [-4.5, 1.2], [3, -2.2], [3, 1.2]]) {
      v.box(x, 1, z, x + 2, 14, z + 1.6, (xx, y, zz) => (y < 7 ? jit(0xf5d9a0, 0.06, xx, y, zz) : coat(xx, y, zz)));
      v.box(x, 0, z, x + 2, 1, z + 1.6, 0x4a3222);
    }
    v.capsule([-6.5, 16, 0], [-9, 9, 0], 0.8, 0.6, COAT); v.box(-10, 7, -1, -8, 10, 1, 0x4a2c18);
  });
  const neck = new THREE.Group();
  neck.position.set(4.6 * 0.46, 16 * 0.46, 0);
  neck.add(prop(0.46, (v) => {
    v.capsule([0, 0, 0], [7.5, 14, 0], 2.4, 1.35, coat);
    v.line([-1.5, 1.5, 0], [6, 15, 0], 0x7a4318);
    v.ellipsoid(9, 15, 0, 3.4, 1.9, 1.7, coat);
    v.box(11, 13, -1, 13, 15, 1, 0xe8c890);
    v.box(9, 15, 1, 10, 16, 2, 0x20140c); v.box(9, 15, -2, 10, 16, -1, 0x20140c);
    for (const z of [-1, 0.5]) { v.box(7, 16, z, 8, 19, z + 0.8, 0xc9903f); v.box(7, 19, z, 8, 20, z + 0.8, 0x4a2c18); }
    v.box(6, 15, 2, 8, 16, 3, COAT); v.box(6, 15, -3, 8, 16, -2, COAT);
  }));
  root.add(body, neck);
  return { root, neck };
}
function elephantModel(s = 1) {
  const GREY = 0xa7a09c, G2 = 0x928a8a;
  const skin = J(GREY, 0.11);
  const root = new THREE.Group();
  const SC = 0.46 * s;
  const body = prop(SC, (v) => {
    v.ellipsoid(-1, 9.5, 0, 7.8, 5.6, 5, skin);
    for (const [x, z] of [[-6.5, -4], [-6.5, 1.4], [2, -4], [2, 1.4]]) { v.box(x, 0, z, x + 3, 8, z + 2.8, J(G2, 0.1)); v.box(x, 0, z, x + 3, 1, z + 2.8, 0xd6d0c4); }
    v.capsule([-8.5, 11, 0], [-10, 5, 0], 0.7, 0.5, G2);
  });
  const head = new THREE.Group();
  head.position.set(6.2 * SC, 11.5 * SC, 0);
  head.add(prop(SC, (v) => {
    v.ellipsoid(2, 0, 0, 4, 4.2, 3.6, skin);
    v.box(4, 0, 2, 5, 1, 4, 0x1c1418); v.box(4, 0, -4, 5, 1, -2, 0x1c1418);
    for (const z of [-2.6, 1.8]) v.capsule([4, -2.4, z], [8.5, -4.2, z * 1.2], 0.65, 0.4, 0xfaf3dc);
  }));
  const trunk = new THREE.Group();
  trunk.position.set(5.2 * SC, -1.2 * SC, 0);
  trunk.add(prop(SC, (v) => { v.capsule([0, 0, 0], [2.6, -6, 0], 1.7, 1.15, skin); v.capsule([2.6, -6, 0], [2.4, -9.6, 0], 1.15, 0.8, skin); v.capsule([2.4, -9.6, 0], [4.6, -10.4, 0], 0.8, 0.7, skin); }));
  head.add(trunk);
  const ears = [];
  for (const sd of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(1.2 * SC, 1.2 * SC, sd * 3.2 * SC);
    ear.add(prop(SC, (v) => { v.ellipsoid(-1.5, -0.8, sd * 2.2, 2.2, 4.6, 2.8, J(G2, 0.1)); v.ellipsoid(-0.2, -0.8, sd * 2.2, 0.9, 3.1, 1.9, J(0xbf9aa0, 0.08)); }));
    head.add(ear);
    ears.push([ear, sd]);
  }
  root.add(body, head);
  return { root, head, trunk, ears };
}
function zebraModel() {
  const stripe = (x, y, z) => (((x + (y >> 2)) & 1) ? 0x1e1c24 : 0xf6f3ee);
  const root = new THREE.Group();
  root.add(prop(0.42, (v) => {
    v.ellipsoid(0, 8, 0, 5.6, 3, 2.6, stripe);
    for (const [x, z] of [[-4, -2], [-4, 1], [2.5, -2], [2.5, 1]]) { v.box(x, 0, z, x + 1.6, 7, z + 1.2, (xx, y) => (y % 2 ? 0x1e1c24 : 0xf2efe8)); }
    v.capsule([-5.5, 9, 0], [-7.5, 5, 0], 0.6, 0.5, 0x2a2830);
  }));
  const neck = new THREE.Group();
  neck.position.set(4 * 0.42, 9 * 0.42, 0);
  neck.add(prop(0.42, (v) => {
    v.capsule([0, 0, 0], [3.5, 5, 0], 1.8, 1.3, stripe);
    v.ellipsoid(5, 5, 0, 2.8, 1.5, 1.3, stripe);
    v.box(7, 3, -1, 8, 5, 1, 0x2a2630);
    v.line([-1, 2, 0], [3, 8, 0], 0x1e1c24);
    v.box(3, 6, 0, 4, 8, 1, 0xf2efe8); v.box(3, 6, -1, 4, 8, 0, 0x2a2830);
  }));
  root.add(neck);
  return { root, neck };
}

function buildSavanna() {
  const rng = makeRng(602);
  const v = new Vox(1);
  // flat-topped acacias
  const acacia = (x, z, h, r) => {
    const gy = 0;
    v.capsule([x, gy, z], [x + 1.4, gy + h * 0.55, z], 1.1, 0.8, J(0x6e4a2c, 0.14));
    for (const [dx, dz] of [[-r * 0.55, 0.5], [r * 0.5, -1], [0.5, r * 0.45]]) v.capsule([x + 1.4, gy + h * 0.55, z], [x + dx, gy + h - 0.5, z + dz], 0.75, 0.6, J(0x7a5432, 0.14));
    v.ellipsoid(x, gy + h + 0.6, z, r, 1.5, r * 0.85, (a, y, c) => jit(y > gy + h ? [0x7f9a2c, 0x93aa30, 0x6d8c2a][(hash3(a, 2, c) * 3) | 0] : 0x55742a, 0.16, a, y, c), M.FOLIAGE, 0.6, 0.6);
    maskCircle(x, z, 3.5, 3);
  };
  for (const [x, z, h, r] of [[-123, -104, 11, 7.5], [-134, -64, 9, 6], [-104, -108, 12, 8], [-124, -52, 10, 6.5], [-84, -40, 7, 4.5], [-126, -90, 8, 5.5], [-62, -121, 10, 6.5], [-116, -48, 7, 4.5], [-76, -123, 8, 5], [-94, -80, 9, 5]])
    acacia(x, z, h, r);
  // kopje rocks
  for (const [x, z, s] of [[-112, -90, 1.3], [-98, -57, 1], [-130, -76, 0.9], [-90, -116, 1.2], [-57, -58, 1]]) {
    for (let i = 0; i < 5; i++) v.ellipsoid(x + rng.range(-3.5, 3.5) * s, rng.range(0, 1.6) * s, z + rng.range(-3, 3) * s, rng.range(1.6, 3.6) * s, rng.range(1.2, 3) * s, rng.range(1.6, 3.4) * s, PAL([0xb99a72, 0xa98862, 0xcaac84], 0.14), 0, 0.5, 0.6);
    maskCircle(x, z, 5 * s, 3);
  }
  // tall dry grass
  for (let i = 0; i < 520; i++) {
    const x = rng.range(-142, -50), z = rng.range(-124, -40);
    if (((x + 94) / 52) ** 2 + ((z + 94) / 36) ** 2 > 1.15 || !isFree(x, z, 1, [1, 2, 3, 4])) continue;
    const gx = Math.floor(x), gz = Math.floor(z);
    const c = rng.pick([0xe0bf55, 0xd0ab42, 0xc49c3c, 0xa8a038]);
    v.set(gx, 0, gz, c, M.FOLIAGE);
    if (rng.chance(0.35)) v.set(gx, 1, gz, shade(c, 1.12), M.FOLIAGE);
  }
  addStatic(v);

  // ── animals ──
  const giraffes = [[-115, -84, 0.5, 1.15], [-122, -96, -0.5, 1.0], [-91, -47, 2.7, 1.08], [-106, -42, 0.35, 0.86]];
  giraffes.forEach(([x, z, ry, s], i) => {
    const g = giraffeModel();
    g.root.scale.setScalar(s * 1.08);
    scene.add(g.root);
    onFrame((t) => {
      g.root.position.set(x + Math.cos(ry) * 1.6 * cyc(t, 1, i * 0.27), 0, z - Math.sin(ry) * 1.6 * cyc(t, 1, i * 0.27));
      g.root.rotation.y = ry + 0.1 * cyc(t, 1, i * 0.4);
      g.neck.rotation.z = -0.5 * Math.pow(0.5 + 0.5 * cyc(t, 1, i * 0.31), 3) + 0.07 * cyc(t, 3, i * 0.2);
    });
    maskCircle(x, z, 4, 3);
  });
  const elephants = [[-101, -55, 0.15, 1.28], [-107, -65.5, -0.35, 1.08], [-96.5, -63.5, 3.35, 0.7]];
  elephants.forEach(([x, z, ry, s], i) => {
    const e = elephantModel(s * 1.08);
    scene.add(e.root);
    onFrame((t) => {
      const step = 1.7 * cyc(t, 1, i * 0.33 + 0.1);
      e.root.position.set(x + Math.cos(ry) * step, Math.max(0, cyc(t, 12, i * 0.2)) * 0.12, z - Math.sin(ry) * step);
      e.root.rotation.y = ry + 0.12 * cyc(t, 1, i * 0.5);
      e.head.rotation.z = 0.09 * cyc(t, 3, i * 0.2);
      e.trunk.rotation.z = 0.32 * cyc(t, 4, i * 0.37) + 0.14;
      for (const [ear, sd] of e.ears) ear.rotation.y = sd * (0.12 + 0.34 * Math.max(0, cyc(t, 6, i * 0.3)));
    });
    maskCircle(x, z, 5, 3);
  });
  const zebras = [[-84, -52, 0.2], [-77, -49, -0.3], [-101, -97, 1.2], [-96, -40, 3.4], [-129, -57, -0.9]];
  zebras.forEach(([x, z, ry], i) => {
    const m = zebraModel();
    scene.add(m.root);
    onFrame((t) => {
      const step = 2.2 * cyc(t, 1, i * 0.21);
      m.root.position.set(x + Math.cos(ry) * step, Math.abs(cyc(t, 9, i * 0.1)) * 0.14, z - Math.sin(ry) * step);
      m.root.rotation.y = ry;
      m.neck.rotation.z = -1.05 * Math.pow(0.5 + 0.5 * cyc(t, 2, i * 0.43), 4);
    });
    maskCircle(x, z, 3, 3);
  });
}
BUILDERS.push(['treeOfLife', buildTreeOfLife], ['savanna', buildSavanna]);
