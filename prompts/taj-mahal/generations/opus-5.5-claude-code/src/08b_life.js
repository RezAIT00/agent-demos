// ============================================================================
//  Life II — procession, caravans, river traffic, birds, kites, smoke, fountains, flags, mist, waterfall
// ============================================================================
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function boxE(x, y, z, sx, sy, sz, ex, ey, ez, col) {   // arbitrary orientation (Euler YXZ)
  if (NB >= BOXCAP) return;
  _e.set(ex, ey, ez, 'YXZ'); _q.setFromEuler(_e);
  _m4.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
  BM.set(_m4.elements, NB * 16); boxC(NB, col); NB++;
}
const FLAG_COLS = ['#ec9a1c', '#2f8a4a', '#c8282c'].map(lin);

// ---------------------------------------------------------------- static additions made before meshing
function afterBuild() {
  // bridge of moored boats across the front river (x ~ 60)
  for (let z = 128; z < 166; z += 3) {
    const ri = riverInfo(60, z); if (!ri || ri.d > ri.hw + 1.5) continue;
    fillW(52, WATER_Y - 1.2, z, 68, WATER_Y + 1.0, z + 2, (x, y, zz) => {
      const ax = Math.abs(x - 60); if (ax > 7.5 - (y > WATER_Y + 0.3 ? 0 : 0.8)) return 0;
      if (y > WATER_Y + 0.3) return (ax > 6.6) ? C.woodD : 0;
      return (zz - z < 0.6 || zz - z > 1.4) ? C.woodD : C.wood;
    });
  }
  fillW(56.5, WATER_Y + 0.9, 124, 63.5, WATER_Y + 1.9, 168, (x, y, z) => {
    const ri = riverInfo(x, z); if (!ri || ri.d > ri.hw + 0.5) return 0;
    if (G.wget(x, y, z)) return 0;
    return (Math.abs(x - 56.5) < 0.6 || Math.abs(x - 63) < 0.6) ? C.woodD : (Math.floor(z) % 2 ? C.wood : C.bamboo);
  });
  // moored boats along the ghats
  for (const [gx, gz, nx, nz] of GHAT_SPOTS) {
    if (hash2(gx, gz) < 0.55) continue;
    const bx = gx + nx * -4, bz = gz + nz * -4;   // out in the water
    const tx = -nz, tz = nx;  // along the bank
    for (let a = -3; a <= 3; a++) for (let b = -1; b <= 1; b++) {
      const x = bx + tx * a + nx * b * 0.9, z = bz + tz * a + nz * b * 0.9;
      if (!isWater(x, z)) continue;
      const end = Math.abs(a) === 3;
      if (end && b !== 0) continue;
      G.wset(x, WATER_Y - 0.5, z, C.woodD);
      if (Math.abs(b) === 1 || end) G.wset(x, WATER_Y + 0.5, z, C.wood);
    }
  }
}

// ---------------------------------------------------------------- populate
const PROC = [];       // procession members
const CARAVANS = [];   // camels, carts
const BOATS = [];
const BIRDS = [];
const KITES = [];
const SMOKE = [];
let elephantMeshes = [], horseMeshes = [], camelMeshes = [], bullMeshes = [], boatMeshes = [];

function boatGeo(L, W, kind) {
  const NX = W + 4, NY = kind === 'royal' ? 30 : 10, NZ = L + 6, ox = NX / 2, oz = NZ / 2;
  const geo = buildModel(NX, NY, NZ, (g) => {
    for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const x = i + 0.5 - ox, y = j + 0.5, z = k + 0.5 - oz;
      const t = z / (L / 2);
      const hw = (W / 2) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 3)));
      const rise = Math.pow(Math.abs(t), 4) * (kind === 'royal' ? 6 : 2.5);
      let m = 0;
      if (Math.abs(t) <= 1 && Math.abs(x) < hw + 0.3 && y < 3.2 + rise) {
        const shell = Math.abs(x) > hw - 0.9 || y < 1;
        if (shell) m = (y > 2.2 + rise * 0.8) ? (kind === 'royal' ? C.gold : C.woodD) : (kind === 'royal' ? C.clothR : (kind === 'ferry' && y > 1.4 && y < 2.2 ? C.clothB : C.wood));
        else if (y < 1.5) m = C.wood;
      }
      if (kind === 'royal') {
        if (t > 0.92 && t < 1.15 && Math.abs(x) < 0.8 && y < 9 + (t - 0.92) * 10) m = (y > 7) ? C.clothG : C.gold;       // peacock prow
        const pz = z + 2, ax = Math.abs(x);
        if (Math.abs(pz) < 7 && ax < 5) {
          if (Math.abs(ax - 4) < 0.6 && Math.abs(Math.abs(pz) - 6) < 0.6 && y >= 2 && y < 11) m = C.gold;
          if (y >= 11 && y < 12 && ax < 5 && Math.abs(pz) < 7) m = C.gold;
          const dr = 5 * Math.sqrt(Math.max(0, 1 - ((y - 12) / 7) ** 2));
          if (y >= 12 && y < 19 && Math.hypot(x, pz * 0.75) < dr) m = (Math.floor(y) % 3 === 0) ? C.gold : C.clothR;
          if (y >= 19 && y < 22 && Math.hypot(x, pz) < 0.7) m = C.gold;
          if (y >= 2 && y < 3 && ax < 3.6 && Math.abs(pz) < 5) m = C.clothR;
        }
      }
      if (kind === 'cargo' && Math.abs(x) < hw - 1 && y >= 1.5 && y < 3.5 && Math.abs(t) < 0.5) m = (Math.floor(z) % 3) ? C.hayB : C.buff;
      if (m) g.set(i, j, k, m);
    }
  });
  geo.translate(-ox, 0, -oz);
  return geo;
}

function riverPos(s, lat) { const r = riverAt(s); return { x: r.x - r.tz * lat, z: r.z + r.tx * lat, tx: r.tx, tz: r.tz }; }
function nearestS(x, z) { let best = 0, bd = 1e9; for (const r of RIV) { const d = Math.hypot(r.x - x, r.z - z); if (d < bd) { bd = d; best = r.s; } } return best; }

function setupLife() {
  rng = mulberry32(777);
  // ---------- elephants & procession (east gate of the forecourt -> great gate)
  const procPath = [[124, 81], [84, 81], [6, 81], [2, 79.5], [0, 76], [0, 52]];
  const cloths = [[C.clothR, C.gold], [C.clothB, C.gold], [C.clothG, C.goldDull], [C.clothV, C.gold], [C.clothR, C.goldDull]];
  for (let n = 0; n < 5; n++) {
    const g = elephantGeo(cloths[n][0], cloths[n][1], n === 0); g.translate(-8, 0, -13);
    const mesh = animalMesh(g);
    PROC.push({ type: 'elephant', mesh, s0: 96 - n * 14, lat: 0, sp: 1.35 });
  }
  const pPath = { pts: procPath, L: polyLen(procPath) };
  // mounted guards
  const hg = quadrupedGeo('horse'); hg.translate(-5, 0, -10);
  const hgw = quadrupedGeo('horseW'); hgw.translate(-5, 0, -10);
  for (let n = 0; n < 8; n++) {
    const mesh = animalMesh(n % 3 === 0 ? hgw : hg);
    const s0 = n < 2 ? 104 + n * 0 : 92 - (n - 2) * 9;
    PROC.push({ type: 'horse', mesh, s0: n < 2 ? 106 : s0, lat: n < 2 ? (n ? 2.4 : -2.4) : ((n % 2) ? 5.2 : -5.2), sp: 1.35, st: mkStyle('soldier'), banner: n < 2 });
  }
  // foot soldiers, drummers, banner bearers
  for (let n = 0; n < 26; n++) {
    const st = n < 6 ? mkStyle('court') : mkStyle('soldier');
    st.banner = FLAG_COLS[n % 3];
    const s0 = n < 6 ? 112 + (n % 3) * 1.6 : 100 - (n - 6) * 3.1;
    const lat = n < 6 ? (n < 3 ? -1.6 : 1.6) * (1 + (n % 3) * 0.6) : ((n % 2) ? 7.5 : -7.5) + R(-0.4, 0.4);
    PROC.push({ type: 'foot', s0, lat, sp: 1.35, st, extra: (n % 5 === 0 || n < 3) ? 'banner' : undefined });
  }
  PROC.forEach((p) => { p.path = pPath; p.rider = p.type === 'elephant' ? [mkStyle('worker'), mkStyle('court'), mkStyle('court')] : null; });

  // ---------- camel caravan over the boat bridge, bullock carts on the roads
  const camelPath = [[60, 176], [60, 160], [60, 132], [60, 112], [58, 104], [30, 101], [-60, 101]];
  const cg = quadrupedGeo('camel'); cg.translate(-5, 0, -10);
  for (let n = 0; n < 7; n++) CARAVANS.push({ type: 'camel', mesh: animalMesh(cg), path: { pts: camelPath, L: polyLen(camelPath) }, s0: 34 - n * 5.2, sp: 1.1, st: mkStyle('man'), ridden: n % 2 === 0 });
  const bg = quadrupedGeo('bull'); bg.translate(-5, 0, -10);
  const cartPaths = [[[96, -118], [96, 100]], [[-92, -40], [-92, 98]], [[-150, 96], [-150, 36]], [[100, 12], [160, 12]]];
  cartPaths.forEach((pts, n) => {
    CARAVANS.push({ type: 'cart', meshes: [animalMesh(bg), animalMesh(bg)], path: { pts, L: polyLen(pts) }, s0: R(10, polyLen(pts) - 30), sp: R(0.8, 1.0), st: mkStyle('worker'), load: n % 2 ? C_POT : lin('#d8be72') });
  });
  // pedestrians around the camels
  for (let n = 0; n < 6; n++) addWalker(camelPath, { s0: 30 - n * 6 + R(-2, 2), speed: 1.1, lat: (n % 2 ? 2.6 : -2.6), loop: true, style: mkStyle('man') });

  // ---------- city walkers
  rng = mulberry32(4242);
  for (const lane of LANES) {
    const L = polyLen(lane), n = Math.max(1, Math.round(L / 22));
    for (let i = 0; i < n; i++) addWalker(lane, { lat: R(-0.4, 0.4), extra: rng() < 0.1 ? 'brass' : undefined, pose: rng() < 0.1 ? 8 : 0 });
  }
  // bazaar crowd
  for (let n = 0; n < 230; n++) {
    const x0 = R(-148, 150), len = R(10, 40);
    addWalker([[x0, R(99.2, 102.8)], [x0 + len, R(99.2, 102.8)]], { lat: R(-0.5, 0.5), speed: R(0.6, 1.3) });
  }
  for (const [sx, sz, f] of STALLS) {
    addIdler(sx + R(-1.2, 1.2), sz - f * 1.6, { h: f > 0 ? 0 : Math.PI, pose: 1 });                       // shopkeeper
    if (rng() < 0.8) addIdler(sx + R(-1.5, 1.5), sz + f * 0.8, { h: f > 0 ? Math.PI : 0, pose: 1 });    // customer
  }
  // roads
  for (const r of ROADS) {
    const horiz = (r[2] - r[0]) > (r[3] - r[1]);
    const n = Math.round(Math.max(r[2] - r[0], r[3] - r[1]) / 14);
    for (let i = 0; i < n; i++) {
      const c = horiz ? (r[1] + r[3]) / 2 + R(-1.5, 1.5) : (r[0] + r[2]) / 2 + R(-1.5, 1.5);
      const pts = horiz ? [[r[0] + 2, c], [r[2] - 2, c]] : [[c, r[1] + 2], [c, r[3] - 2]];
      addWalker(pts, { lat: R(-1, 1) });
    }
  }
  // ghats: washermen beating cloth, bathers, water carriers
  const clothC = ['#c8302c', '#f2efe6', '#2e4f9e', '#eba424', '#f2efe6', '#d64f8c'].map(lin);
  for (const [gx, gz, nx, nz] of GHAT_SPOTS) {
    const sx = gx + 1 + nx * 1.2, sz = gz + 1 + nz * 1.2;
    addIdler(sx, sz, { h: Math.atan2(-nx, -nz), pose: 2, style: mkStyle('worker'), rate: R(1.4, 1.9), extra: pick(clothC), ceil: 1 });
    if (rng() < 0.6) { const bx = gx + 1 - nx * 3 + R(-2, 2), bz = gz + 1 - nz * 3 + R(-2, 2); if (isWater(bx, bz)) addIdler(bx, bz, { y: WATER_Y - 1.6, pose: 1, style: randomStyle() }); }
    if (rng() < 0.5) addWalker([[gx + nx * 2, gz + nz * 2], [gx + nx * 10, gz + nz * 10]], { pose: 8, extra: 'brass', speed: 0.7, style: mkStyle('woman') });
  }
  // ---------- the Taj complex: visitors, courtiers, gardeners, masons, craftsmen
  const W = (lx, lz) => [toWX(lx), toWZ(lz)];
  const gardenPaths = [
    [W(-10, 98), W(-10, 262)], [W(10, 98), W(10, 262)], [W(-160, 180 - 9), W(-16, 180 - 9)], [W(16, 180 + 9), W(160, 180 + 9)],
    [W(-160, 88), W(160, 88)], [W(-160, 272), W(160, 272)], [W(-161, 90), W(-161, 270)], [W(161, 90), W(161, 270)],
    [W(-86, 98), W(-86, 262)], [W(86, 98), W(86, 262)], [W(-150, 131), W(-20, 131)], [W(20, 229), W(150, 229)], [W(20, 131), W(150, 131)], [W(-150, 229), W(-20, 229)],
  ];
  for (const p of gardenPaths) for (let i = 0; i < 6; i++) addWalker(p, { ceil: 3, speed: R(0.5, 0.9), style: rng() < 0.4 ? mkStyle('court') : randomStyle(), lat: R(-0.6, 0.6) });
  // terrace promenade around the plinth, and on the plinth itself
  const terr = [W(-80, 78), W(80, 78), W(80, -82), W(-80, -82), W(-80, 78)];
  for (let i = 0; i < 26; i++) addWalker(terr, { ceil: 6.5, loop: true, speed: R(0.5, 0.8), style: rng() < 0.5 ? mkStyle('court') : randomStyle() });
  const plin = [W(-62, 62), W(62, 62), W(62, -62), W(-62, -62), W(-62, 62)];
  for (let i = 0; i < 18; i++) addWalker(plin, { ceil: 12, loop: true, speed: R(0.4, 0.7), style: rng() < 0.6 ? mkStyle('court') : randomStyle(), s0: R(0, 500) });
  // masons polishing the last marble on the plinth and terrace steps
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; const r = 58 + R(0, 10); const [x, z] = W(Math.cos(a) * r, Math.sin(a) * r); addIdler(x, z, { ceil: 12, pose: 7, style: mkStyle('worker'), rate: R(1.5, 2.4) }); }
  for (let i = 0; i < 10; i++) { const [x, z] = W(R(-12, 12), R(81, 93)); addIdler(x, z, { ceil: 6, pose: 7, style: mkStyle('worker') }); }
  // gardeners in the beds
  for (let i = 0; i < 18; i++) { const [x, z] = W(pick([-1, 1]) * R(24, 150), 180 + pick([-1, 1]) * R(20, 80)); addIdler(x, z, { ceil: 2, pose: 4, style: mkStyle('worker'), rate: R(0.8, 1.4) }); }
  // water carriers (bhishti) along the channel walks
  for (let i = 0; i < 8; i++) addWalker(gardenPaths[i % 2], { ceil: 3, speed: 0.7, extra: 'skin', style: mkStyle('worker') });
  // craftsmen on the gate scaffolding
  for (const [x, y, z] of SCAFFOLD_DECKS) addIdler(x + R(-0.5, 0.5), z - 0.6, { y, h: Math.PI, pose: rng() < 0.6 ? 3 : 7, style: mkStyle('worker'), rate: R(1.6, 2.4) });
  // forecourt crowd watching the procession
  for (let i = 0; i < 40; i++) { const x = R(-70, 70), z = pick([R(72, 75.5), R(86.5, 90)]); if (Math.abs(x) < 6 && z < 76) continue; addIdler(x, z, { h: z < 80 ? 0 : Math.PI, pose: 1, ceil: 3, style: rng() < 0.3 ? mkStyle('court') : randomStyle() }); }
  // fort guards on the walls
  for (let i = 0; i < 14; i++) {
    const a0 = (150 - i * 9) * Math.PI / 180, a1 = a0 - 0.12;
    const p0 = [FORT_C[0] + Math.cos(a0) * (FORT_R - 1.5), FORT_C[1] + Math.sin(a0) * (FORT_R - 1.5)], p1 = [FORT_C[0] + Math.cos(a1) * (FORT_R - 1.5), FORT_C[1] + Math.sin(a1) * (FORT_R - 1.5)];
    if (!inIsland(...p0) || !inIsland(...p1)) continue;
    addWalker([p0, p1], { ceil: 17, speed: 0.5, style: mkStyle('soldier'), lat: 0 });
  }
  // rooftop life: kite flyers and others
  rng = mulberry32(99);
  ROOF_SPOTS.forEach(([x, y, z], n) => {
    const r = rng();
    if (r < 0.32) {
      const st = rng() < 0.3 ? mkStyle('woman') : mkStyle('man');
      const kx = x - R(12, 24), ky = y + R(18, 34), kz = z + R(-8, 8);
      addIdler(x, z, { y, h: Math.atan2(kx - x, kz - z), pose: 5, style: st, rate: R(0.8, 1.4) });
      KITES.push({ ax: x, ay: y + 2.9, az: z, kx, ky, kz, ph: R(0, TAU), col: pick(['#e8302c', '#f0d040', '#2e8a58', '#e8558c', '#2e5fbe', '#f2efe6', '#ef8a1e', '#7a3a9a'].map(lin)), col2: pick(['#f2efe6', '#2a2420', '#e8302c', '#f0d040'].map(lin)) });
    } else if (r < 0.6) addIdler(x + R(-1, 1), z + R(-1, 1), { y, pose: rng() < 0.5 ? 1 : 6, style: rng() < 0.6 ? mkStyle('woman') : mkStyle('man') });
  });
  // a few extra kites flown from the ghats and the far bank
  for (let i = 0; i < 8; i++) { const x = R(-100, 120), z = R(108, 126), y = groundY(x, z, 3); addIdler(x, z, { y, pose: 5, h: -Math.PI / 2 }); KITES.push({ ax: x, ay: y + 2.9, az: z, kx: x - R(14, 24), ky: y + R(18, 30), kz: z + R(-6, 6), ph: R(0, TAU), col: pick(['#e8302c', '#f0d040', '#2e8a58', '#e8558c'].map(lin)), col2: lin('#f2efe6') }); }

  // ---------- river traffic
  const sRoyal = nearestS(40, 147);
  BOATS.push({ kind: 'royal', geo: boatGeo(52, 14, 'royal'), s0: sRoyal, v: -1.1, lat: -2, oars: 7 });
  const fronts = [[-60, 145, 1.6, 4], [110, 132, -1.8, -4], [160, 80, 1.2, 3], [10, 148, 2.2, -5], [-100, 144, -1.4, 3], [172, -10, -1.6, -3], [150, -110, 1.4, 4], [-20, -142, -1.2, 2], [60, -141, 1.0, -4]];
  const kinds = ['ferry', 'cargo', 'fish', 'fish', 'ferry', 'fish', 'cargo', 'fish', 'ferry'];
  fronts.forEach(([x, z, v, lat], n) => BOATS.push({ kind: kinds[n], geo: null, s0: nearestS(x, z), v: kinds[n] === 'fish' ? v * 0.25 : v, lat }));
  for (let i = 0; i < 6; i++) BOATS.push({ kind: 'fish', geo: null, s0: R(150, RIV_LEN - 80), v: R(-0.4, 0.4), lat: R(-6, 6) });
  const gFerry = boatGeo(26, 9, 'ferry'), gCargo = boatGeo(26, 9, 'cargo'), gFish = boatGeo(14, 5, 'fish');
  for (const b of BOATS) {
    b.geo = b.geo || (b.kind === 'ferry' ? gFerry : b.kind === 'cargo' ? gCargo : gFish);
    b.mesh = new THREE.Mesh(b.geo, modelMat); b.mesh.scale.setScalar(0.5); b.mesh.castShadow = b.mesh.receiveShadow = true; scene.add(b.mesh);
    b.crew = [];
    const nc = b.kind === 'ferry' ? 7 : b.kind === 'cargo' ? 2 : b.kind === 'fish' ? 1 : 3;
    for (let i = 0; i < nc; i++) b.crew.push({ st: b.kind === 'royal' && i === 0 ? mkStyle('court') : randomStyle(), lz: b.kind === 'ferry' ? -4 + i * 1.3 : 0, lx: b.kind === 'ferry' ? (i % 2 ? 0.8 : -0.8) : 0 });
    b.rowers = []; if (b.kind === 'royal') for (let i = 0; i < 14; i++) b.rowers.push(mkStyle('worker'));
  }

  // ---------- birds
  for (let i = 0; i < 46; i++) BIRDS.push({ fl: 0, r: R(-7, 7), y: R(-4, 4), th: R(-0.5, 0.5), ph: R(0, TAU), col: rng() < 0.85 ? lin('#3cae3c') : lin('#7ac83a') });
  for (let i = 0; i < 70; i++) BIRDS.push({ fl: 1, r: R(-9, 9), y: R(-5, 5), th: R(-0.6, 0.6), ph: R(0, TAU), col: rng() < 0.75 ? lin('#8a8e9c') : lin('#e8e6e0') });
  for (let i = 0; i < 26; i++) BIRDS.push({ fl: 2, r: R(-8, 8), y: R(-4, 4), th: R(-0.5, 0.5), ph: R(0, TAU), col: rng() < 0.8 ? lin('#8a8e9c') : lin('#d8d6d0') });
  for (let i = 0; i < 5; i++) BIRDS.push({ fl: 3, r: R(60, 110), y: R(85, 105), th: R(0, TAU), ph: R(0, TAU), col: lin('#3a302a') });

  // ---------- smoke
  rng = mulberry32(31);
  const smokeSrc = SMOKE_SRC.filter(() => rng() < 0.75).slice(0, 60);
  for (const s of smokeSrc) for (let i = 0; i < 12; i++) SMOKE.push({ x: s[0], y: s[1], z: s[2], i, n: 12, T: R(7, 10), ph: R(0, 1), sz: R(0.8, 1.3) });
}

// ---------------------------------------------------------------- per-frame drawing
function legSet(x, y, z, h, pts, len, th, ph, amp, col) {
  pts.forEach(([lx, lz, o], n) => limb(x, y, z, h, lx, len, lz, th, len, th, Math.sin(ph + o) * amp, col));
}
const C_ELE = lin('#968e88'), C_HORSE = lin('#5a3a26'), C_HORSEW = lin('#e2dcd2'), C_CAMEL = lin('#c49a62'), C_BULL = lin('#e2dcd0');
function drawProcession(t) {
  for (const p of PROC) {
    const s = p.s0 + p.sp * t;
    const [x0, z0, h] = polyAt(p.path.pts, clamp(s, 0, p.path.L));
    const x = x0 + Math.cos(h) * p.lat, z = z0 - Math.sin(h) * p.lat;
    const y = groundY(x, z, 3);
    const ph = s * 2.4;
    if (p.type === 'elephant') {
      const bob = Math.abs(Math.sin(ph)) * 0.12;
      placeModel(p.mesh, x, y + 0.35 + bob, z, h, 0, Math.sin(ph) * 0.02);
      legSet(x, y, z, h, [[1.15, 2.5, 0], [-1.15, 2.5, Math.PI], [1.15, -2.4, Math.PI], [-1.15, -2.4, 0]], 3.0, 1.45, ph, 0.32, C_ELE);
      person(lwx(x, h, 0, 3.4), y + 6.4 + bob, lwz(z, h, 0, 3.4), h, p.rider[0], 6, ph);
      person(lwx(x, h, 0.6, -0.5), y + 7.2 + bob, lwz(z, h, 0.6, -0.5), h, p.rider[1], 6, ph);
      if (p !== PROC[0]) person(lwx(x, h, -0.6, -0.5), y + 7.2 + bob, lwz(z, h, -0.6, -0.5), h, p.rider[2], 6, ph);
      else { box(lwx(x, h, 0, -4.6), y + 9.5, lwz(z, h, 0, -4.6), 0.12, 6, 0.12, h, C_WOOD); boxR(lwx(x, h, 0, -4.6), y + 12.2, lwz(z, h, 0, -4.6), 0.08, 1.4, 2.4, h, Math.sin(t * 3) * 0.15, lin('#2f8a4a')); }
    } else if (p.type === 'horse') {
      const bob = Math.abs(Math.sin(ph * 1.2)) * 0.1;
      placeModel(p.mesh, x, y + 0.2 + bob, z, h);
      legSet(x, y, z, h, [[0.55, 1.7, 0], [-0.55, 1.7, Math.PI], [0.55, -1.6, Math.PI], [-0.55, -1.6, 0]], 2.7, 0.5, ph * 1.2, 0.4, p.mesh.geometry === undefined ? C_HORSE : C_HORSE);
      person(x, y + 4.5 + bob, z, h, p.st, 6, ph, p.banner ? 'banner' : undefined);
    } else {
      person(x, y, z, h, p.st, 0, ph * 1.4, p.extra);
    }
  }
}
function drawCaravans(t) {
  for (const c of CARAVANS) {
    let s = c.s0 + c.sp * t;
    s = ((s % c.path.L) + c.path.L) % c.path.L;
    if (c.type === 'cart') { s = c.s0 + c.sp * t; s = ((s % (2 * c.path.L)) + 2 * c.path.L) % (2 * c.path.L); }
    let back = false; if (c.type === 'cart' && s > c.path.L) { s = 2 * c.path.L - s; back = true; }
    const [x, z, hh] = polyAt(c.path.pts, s);
    const h = back ? hh + Math.PI : hh;
    const y = groundY(x, z, 3);
    const ph = s * 2.2;
    if (c.type === 'camel') {
      placeModel(c.mesh, x, y + 0.3 + Math.abs(Math.sin(ph)) * 0.1, z, h);
      legSet(x, y, z, h, [[0.6, 2.0, 0], [-0.6, 2.0, Math.PI], [0.6, -1.9, Math.PI], [-0.6, -1.9, 0]], 3.9, 0.5, ph, 0.38, C_CAMEL);
      if (c.ridden) person(x, y + 7.0, z, h, c.st, 6, ph);
      else { box(x - Math.cos(h) * 1.4, y + 5.6, z + Math.sin(h) * 1.4, 0.9, 1.0, 1.6, h, lin('#d8be72')); box(x + Math.cos(h) * 1.4, y + 5.6, z - Math.sin(h) * 1.4, 0.9, 1.0, 1.6, h, lin('#b8643c')); }
    } else {
      for (let k = 0; k < 2; k++) {
        const lx = k ? 0.95 : -0.95;
        placeModel(c.meshes[k], lwx(x, h, lx, 3.4), y + 0.35, lwz(z, h, lx, 3.4), h);
        legSet(lwx(x, h, lx, 3.4), y, lwz(z, h, lx, 3.4), h, [[0.5, 1.6, k * 1.2], [-0.5, 1.6, Math.PI + k * 1.2], [0.5, -1.6, Math.PI + k * 1.2], [-0.5, -1.6, k * 1.2]], 2.4, 0.45, ph, 0.35, C_BULL);
      }
      box(lwx(x, h, 0, 1.2), y + 1.6, lwz(z, h, 0, 1.2), 0.25, 0.25, 4.2, h, C_WOOD);
      box(lwx(x, h, 0, -1.4), y + 1.7, lwz(z, h, 0, -1.4), 2.6, 0.3, 3.4, h, C_WOOD);
      box(lwx(x, h, 0, -1.6), y + 2.5, lwz(z, h, 0, -1.6), 2.2, 1.2, 2.6, h, c.load);
      for (const sd of [-1, 1]) for (let q = 0; q < 2; q++) boxE(lwx(x, h, sd * 1.45, -1.4), y + 1.2, lwz(z, h, sd * 1.45, -1.4), 0.2, 2.3, 0.35, ph * 0.9 + q * Math.PI / 2, h, 0, C_WOOD);
      person(lwx(x, h, 0, 0.3), y + 1.6, lwz(z, h, 0, 0.3), h, c.st, 6, ph);
    }
  }
}
function drawBoats(t) {
  const U = riverMat.uniforms.boats.value; let nb = 0;
  for (const b of BOATS) {
    let s = b.s0 + b.v * t;
    const p = riverPos(s, b.lat);
    const fwd = b.v >= 0 ? 1 : -1;
    const fx = p.tx * fwd, fz = p.tz * fwd;
    const h = Math.atan2(fx, fz);
    const vis = inIsland(p.x, p.z) && islandQ(p.x, p.z) < 0.985;
    b.mesh.visible = vis;
    if (!vis) continue;
    const bob = Math.sin(t * 1.7 + b.s0) * 0.07;
    const y = WATER_Y - 0.55 + bob;
    placeModel(b.mesh, p.x, y, p.z, h, Math.sin(t * 1.3 + b.s0) * 0.015, Math.sin(t * 1.1 + b.s0 * 2) * 0.025);
    if (nb < MAX_BOATS) U[nb++].set(p.x, p.z, Math.atan2(fz, fx), b.kind === 'fish' ? 0.35 : Math.min(1.4, Math.abs(b.v) * 0.7));
    const dy = y + 1.0;
    if (b.kind === 'royal') {
      const row = t * 2.2 + b.s0;
      person(lwx(p.x, h, 0, -1), dy, lwz(p.z, h, 0, -1), h, b.crew[0].st, 6, t);
      person(lwx(p.x, h, 1.2, -2.2), dy, lwz(p.z, h, 1.2, -2.2), h, b.crew[1].st, 1, t * 2);
      person(lwx(p.x, h, 0, -11), dy + 1.2, lwz(p.z, h, 0, -11), h, b.crew[2].st, 0, t * 2);   // helmsman
      b.rowers.forEach((st, i) => {
        const sd = i % 2 ? 1 : -1, lz = 6 - Math.floor(i / 2) * 1.6 + (i < 4 ? 4 : 0) * 0;
        const lzz = (Math.floor(i / 2) < 2) ? 9 - Math.floor(i / 2) * 1.6 : -5.5 - (Math.floor(i / 2) - 2) * 1.5;
        person(lwx(p.x, h, sd * 2.1, lzz), dy - 0.2, lwz(p.z, h, sd * 2.1, lzz), h, st, 9, row * TAU * 0.25 * 4);
        const sweep = Math.sin(row * TAU * 0.25 * 4) * 0.5;
        boxE(lwx(p.x, h, sd * 4.2, lzz + sweep * 1.4), WATER_Y + 0.2, lwz(p.z, h, sd * 4.2, lzz + sweep * 1.4), 4.6, 0.14, 0.14, 0, h + sweep * sd * 0.5, sd * (0.32 + 0.15 * Math.cos(row * TAU)), C_WOOD);
      });
    } else if (b.kind === 'ferry') {
      b.crew.forEach((c, i) => person(lwx(p.x, h, c.lx, c.lz), dy - 0.3, lwz(p.z, h, c.lx, c.lz), h, c.st, i === 0 ? 1 : 6, t * 2 + i));
      const pp = Math.sin(t * 1.4 + b.s0);
      person(lwx(p.x, h, 0, -5.6), dy - 0.3, lwz(p.z, h, 0, -5.6), h, b.crew[0].st, 9, t * 1.4);
      boxP(lwx(p.x, h, 0.6, -6.2), dy + 0.6, lwz(p.z, h, 0.6, -6.2), 0.12, 8, 0.12, h, -0.35 + pp * 0.15, C_BAMBOO);
    } else if (b.kind === 'cargo') {
      person(lwx(p.x, h, 0, -5.4), dy - 0.3, lwz(p.z, h, 0, -5.4), h, b.crew[0].st, 9, t * 1.6);
      boxP(lwx(p.x, h, 0.6, -6.0), dy + 0.6, lwz(p.z, h, 0.6, -6.0), 0.12, 8, 0.12, h, -0.3 + Math.sin(t * 1.6) * 0.18, C_BAMBOO);
      person(lwx(p.x, h, 0, 4), dy - 0.3, lwz(p.z, h, 0, 4), h, b.crew[1].st, 6, t);
    } else {
      const pp = Math.sin(t * 1.1 + b.s0 * 3);
      person(lwx(p.x, h, 0, -1.6), dy - 0.4, lwz(p.z, h, 0, -1.6), h, b.crew[0].st, pp > 0 ? 3 : 1, t * 1.1 + b.s0);
      boxP(lwx(p.x, h, 0.7, -1.2 + pp * 0.6), dy + 1.2, lwz(p.z, h, 0.7, -1.2 + pp * 0.6), 0.1, 7, 0.1, h, -0.5 + pp * 0.25, C_BAMBOO);
    }
  }
  for (let i = nb; i < MAX_BOATS; i++) U[i].set(0, 0, 0, 0);
}
function drawBirds(t) {
  const domeC = [0, -84];
  for (const b of BIRDS) {
    let x, y, z, h, flap;
    if (b.fl === 3) {   // soaring black kites
      const th = b.th + t * 0.12;
      x = domeC[0] + Math.cos(th) * b.r; z = domeC[1] + Math.sin(th) * b.r; y = b.y + Math.sin(t * 0.3 + b.ph) * 3;
      h = Math.atan2(-Math.sin(th), Math.cos(th)); flap = 0.15 + Math.sin(t * 0.8 + b.ph) * 0.05;
      box(x, y, z, 0.5, 0.35, 1.2, h, b.col);
      boxR(lwx(x, h, 1.2, 0), y + Math.sin(flap) * 0.6, lwz(z, h, 1.2, 0), 2.2, 0.08, 0.7, h, flap, b.col);
      boxR(lwx(x, h, -1.2, 0), y + Math.sin(flap) * 0.6, lwz(z, h, -1.2, 0), 2.2, 0.08, 0.7, h, -flap, b.col);
      continue;
    }
    const F = [{ R: 40, Y: 66, w: 0.42 }, { R: 54, Y: 50, w: -0.3 }, { R: 30, Y: 80, w: 0.55 }][b.fl];
    const th = F.w * t + b.th + Math.sin(t * 0.7 + b.ph) * 0.05;
    const rr = F.R + b.r + Math.sin(t * 0.9 + b.ph) * 1.5;
    x = domeC[0] + Math.cos(th) * rr * 1.1; z = domeC[1] + Math.sin(th) * rr;
    y = F.Y + b.y + Math.sin(t * 1.3 + b.ph + th * 2) * 2.2;
    const dx = -Math.sin(th) * Math.sign(F.w), dz = Math.cos(th) * Math.sign(F.w);
    h = Math.atan2(dx, dz);
    flap = Math.sin(t * (b.fl === 0 ? 16 : 12) + b.ph * 5) * 0.75;
    const sc = b.fl === 0 ? 1.0 : 1.15;
    box(x, y, z, 0.42 * sc, 0.38 * sc, 1.0 * sc, h, b.col);
    boxR(lwx(x, h, 0.62 * sc, 0), y + Math.sin(flap) * 0.35, lwz(z, h, 0.62 * sc, 0), 1.0 * sc, 0.08, 0.5 * sc, h, flap, b.col);
    boxR(lwx(x, h, -0.62 * sc, 0), y + Math.sin(flap) * 0.35, lwz(z, h, -0.62 * sc, 0), 1.0 * sc, 0.08, 0.5 * sc, h, -flap, b.col);
    if (b.fl === 0) box(lwx(x, h, 0, 0.62), y, lwz(z, h, 0, 0.62), 0.22, 0.2, 0.25, h, lin('#d8402a'));
  }
}
const kiteLinePos = new Float32Array(200 * 12 * 6);
const kiteLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x3a2e28, transparent: true, opacity: 0.45 }));
kiteLines.geometry.setAttribute('position', new THREE.BufferAttribute(kiteLinePos, 3));
kiteLines.frustumCulled = false;
scene.add(kiteLines);
function drawKites(t) {
  let nl = 0;
  for (const k of KITES) {
    const sx = Math.sin(t * 0.9 + k.ph) * 2.6 + Math.sin(t * 2.3 + k.ph * 2) * 0.8;
    const sy = Math.sin(t * 1.3 + k.ph * 1.7) * 1.6;
    const sz = Math.cos(t * 0.7 + k.ph) * 2.4;
    const x = k.kx + sx, y = k.ky + sy, z = k.kz + sz;
    const h = Math.atan2(k.ax - x, k.az - z);
    const roll = Math.PI / 4 + Math.sin(t * 2.1 + k.ph) * 0.25;
    boxE(x, y, z, 2.3, 2.3, 0.1, -0.5, h, roll, k.col);
    boxE(x + Math.sin(h) * 0.06, y, z + Math.cos(h) * 0.06, 1.1, 1.1, 0.11, -0.5, h, roll, k.col2);
    for (let q = 1; q <= 3; q++) box(x - Math.sin(h) * 0.2 * q + Math.sin(t * 3 + q + k.ph) * 0.25 * q, y - 1.5 - q * 0.7, z - Math.cos(h) * 0.2 * q, 0.35, 0.55, 0.08, h, k.col2);
    // string with sag
    const N = 12;
    let px = k.ax, py = k.ay + 0.4, pz = k.az;
    for (let i = 1; i <= N; i++) {
      const u = i / N;
      const qx = lerp(k.ax, x, u), qz = lerp(k.az, z, u), qy = lerp(k.ay + 0.4, y, u) - Math.sin(u * Math.PI) * 2.5;
      kiteLinePos.set([px, py, pz, qx, qy, qz], nl * 6); nl++;
      px = qx; py = qy; pz = qz;
    }
  }
  kiteLines.geometry.setDrawRange(0, nl * 2);
  kiteLines.geometry.attributes.position.needsUpdate = true;
}
const C_DROP = [1.6, 1.75, 1.9];
function drawFountains(t) {
  FOUNTAINS.forEach(([x, y, z, s], n) => {
    const H = 2.2 * s, N = 16;
    for (let i = 0; i < N; i++) {
      const a = fract(t * 0.9 + i / N + n * 0.137);
      const ang = (i * 2.399 + n) % TAU, spread = 0.35 * s;
      const yy = y + 4 * H * a * (1 - a);
      const r = spread * a * 1.6;
      box(x + Math.cos(ang) * r, yy, z + Math.sin(ang) * r, 0.16, 0.26, 0.16, 0, C_DROP);
    }
    box(x, y + H * 0.5, z, 0.09, H, 0.09, 0, [1.3, 1.45, 1.6]);
  });
}
