// ================================================================ DYNAMIC: everything that moves (pure functions of loop time t)
function setM(arr, i, px, py, pz, fx, fy, fz, sc = 1, roll = 0) {
  let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  let xx = fz, xz = -fx; const xl = Math.hypot(xx, xz) || 1; xx /= xl; xz /= xl;
  const yx = fy * xz, yy = fz * xx - fx * xz, yz = -fy * xx;
  let Xx = xx, Xy = 0, Xz = xz, Yx = yx, Yy = yy, Yz = yz;
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); Xx = xx * c + yx * s; Xy = yy * s; Xz = xz * c + yz * s; Yx = -xx * s + yx * c; Yy = yy * c; Yz = -xz * s + yz * c; }
  const o = i * 16;
  arr[o] = Xx * sc; arr[o + 1] = Xy * sc; arr[o + 2] = Xz * sc; arr[o + 3] = 0;
  arr[o + 4] = Yx * sc; arr[o + 5] = Yy * sc; arr[o + 6] = Yz * sc; arr[o + 7] = 0;
  arr[o + 8] = fx * sc; arr[o + 9] = fy * sc; arr[o + 10] = fz * sc; arr[o + 11] = 0;
  arr[o + 12] = px; arr[o + 13] = py; arr[o + 14] = pz; arr[o + 15] = 1;
}
function voxGeo(x0, y0, z0, nx, ny, nz, build) { const v = new Vox(x0, y0, z0, nx, ny, nz); build(v); return meshVox(v, { water: true }); }
function inst(geo, count, mat = matOpaque, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, count);
  im.castShadow = shadow; im.receiveShadow = shadow; im.frustumCulled = false;
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  scene.add(im);
  return im;
}
const col = (im, i, hex, k = 1) => { const c = new THREE.Color(hex); im.instanceColor.setXYZ(i, c.r * k, c.g * k, c.b * k); };
function mkGroup(m, parent = scene) { const g = new THREE.Group(); addVoxMeshes(g, m); parent.add(g); return g; }

// ---- monorail: three trains of five cars on the beam
function buildMonorailTrains() {
  const W = C.MONO_W, S = C.MONO_S, G = C.GLASS_D;
  const body = (v, z0, z1) => {
    v.box(-2, 0, z0, 1, 3, z1, W); v.box(-2, 1, z0, 1, 1, z1, S);
    for (let z = z0 + 1; z <= z1 - 1; z++) if (((z - z0) % 3) !== 0) { v.set(-2, 2, z, G); v.set(1, 2, z, G); }
    v.box(-2, 3, z0, 1, 3, z1, C.SM_SH); v.box(-1, 0, z0, 0, 0, z1, C.IRON);
  };
  const mid = voxGeo(-3, 0, -7, 6, 5, 13, (v) => body(v, -6, 5));
  const nose = (v) => { body(v, -6, 2); v.box(-2, 0, 3, 1, 2, 5, W); v.box(-2, 1, 3, 1, 1, 5, S); v.box(-1, 0, 6, 0, 2, 7, W); v.box(-1, 1, 6, 0, 1, 7, S); v.box(-1, 2, 4, 0, 2, 6, G); v.box(-1, 0, 8, 0, 1, 8, W); };
  const front = voxGeo(-3, 0, -7, 6, 5, 17, nose);
  const back = voxGeo(-3, 0, -10, 6, 5, 17, (v) => {
    const src = new Vox(-3, 0, -7, 6, 5, 17); nose(src);
    for (let z = -7; z <= 9; z++) for (let y = 0; y < 5; y++) for (let x = -3; x <= 2; x++) { const m = src.get(x, y, z); if (m) v.set(x, y, -z - 1, m); }
  });
  const NT = 3, NC = 5, midI = inst(mid.opaque, NT * 3), frI = inst(front.opaque, NT), bkI = inst(back.opaque, NT);
  const L = MONOPATH.len;
  UPDATERS.push((t) => {
    const a = midI.instanceMatrix.array, b = frI.instanceMatrix.array, c = bkI.instanceMatrix.array;
    let k = 0;
    for (let tr = 0; tr < NT; tr++) {
      const s0 = 120 + tr * (L / NT) + (L / NT) * (t / LOOP);
      for (let j = 0; j < NC; j++) {
        const o = MONOPATH.at(s0 - j * 12.7);
        if (j === 0) setM(b, tr, o.x, MONO_Y - 1, o.z, o.tx, o.ty, o.tz);
        else if (j === NC - 1) setM(c, tr, o.x, MONO_Y - 1, o.z, o.tx, o.ty, o.tz);
        else setM(a, k++, o.x, MONO_Y - 1, o.z, o.tx, o.ty, o.tz);
      }
    }
    midI.instanceMatrix.needsUpdate = frI.instanceMatrix.needsUpdate = bkI.instanceMatrix.needsUpdate = true;
  });
}

// ---- steam railroad: two red trains circling the castle park, with smoke
const SMOKE_N = 10;
// ---- smoke puffs: sources register a position function (tt) -> [x,y,z]
const SMOKE_SRC = [];
let smokeIM = null;
function buildSmoke(n) {
  smokeIM = inst(new THREE.BoxGeometry(1, 1, 1), n, new THREE.MeshStandardMaterial({ color: 0xd2d6da, roughness: 1 }), false);
  UPDATERS.push((t) => {
    const arr = smokeIM.instanceMatrix.array, life = 2.4;
    for (let k = 0; k < n; k++) {
      const src = SMOKE_SRC[Math.floor(k / SMOKE_N)], j = k % SMOKE_N;
      const age = (((t - (j / SMOKE_N) * LOOP - src.ph) % LOOP) + LOOP) % LOOP;
      if (age > life) { setM(arr, k, 0, -500, 0, 0, 0, 1, 0.001); continue; }
      const p = src.at(t - age), u = age / life, sc = (0.9 + 1.9 * u) * (1 - smooth(clamp((u - 0.55) / 0.45, 0, 1)));
      setM(arr, k, p[0] + 1.5 * u * Math.sin(j * 2.4), p[1] + 1.2 + age * 5.5, p[2] + 1.5 * u * Math.cos(j * 1.7), 0, 0, 1, Math.max(0.001, sc));
    }
    smokeIM.instanceMatrix.needsUpdate = true;
  });
}
function buildSteamTrain() {
  const R = C.LOCO_R, K = C.LOCO_K, G = C.GOLD, Y = C.CAR_Y, Cr = C.CAR_C, Wn = C.TRAIN_WIN;
  const loco = voxGeo(-4, 0, -8, 8, 9, 17, (v) => {
    for (const z of [-5, -2, 1, 4]) { v.box(-3, 0, z, -2, 1, z + 1, K); v.box(1, 0, z, 2, 1, z + 1, K); }
    v.box(-2, 1, -6, 1, 1, 6, R);
    v.box(-1, 2, -2, 0, 4, 5, R); v.box(-1, 2, 5, 0, 4, 6, K); v.box(-1, 3, 0, 0, 3, 0, G); v.box(-1, 3, 3, 0, 3, 3, G);
    v.box(-1, 5, 4, 0, 6, 5, K); v.box(-2, 7, 3, 1, 7, 6, K); v.box(0, 5, 1, 0, 6, 1, G); v.set(-1, 5, 1, G);
    v.box(-2, 2, -6, 1, 6, -3, R); v.box(-2, 4, -5, -2, 5, -4, Wn); v.box(1, 4, -5, 1, 5, -4, Wn); v.box(-2, 7, -7, 1, 7, -2, Y); v.box(-1, 8, -6, 0, 8, -3, Y);
    v.box(-1, 0, 7, 0, 1, 8, K); v.set(-1, 0, 8, K); v.set(0, 0, 8, K); v.set(-1, 4, 6, C.LAMP); v.set(0, 4, 6, C.LAMP);
  });
  const tender = voxGeo(-4, 0, -5, 8, 6, 10, (v) => {
    for (const z of [-3, 1]) { v.box(-3, 0, z, -2, 1, z + 1, K); v.box(1, 0, z, 2, 1, z + 1, K); }
    v.box(-2, 1, -4, 1, 3, 3, R); v.box(-2, 3, -4, 1, 3, 3, G); v.box(-1, 4, -3, 0, 4, 2, K);
  });
  const car = voxGeo(-4, 0, -7, 8, 7, 13, (v) => {
    for (const z of [-4, 2]) { v.box(-3, 0, z, -2, 1, z + 1, K); v.box(1, 0, z, 2, 1, z + 1, K); }
    v.box(-2, 1, -5, 1, 1, 4, R); v.box(-2, 2, -5, 1, 3, 4, Y);
    for (let z = -4; z <= 3; z++) if (z % 2 === 0) { v.set(-2, 3, z, Wn); v.set(1, 3, z, Wn); }
    v.box(-2, 4, -5, 1, 4, 4, R); v.box(-1, 5, -4, 0, 5, 3, Cr);
  });
  const NT = 2, locos = [mkGroup(loco), mkGroup(loco)], tI = inst(tender.opaque, NT), cI = inst(car.opaque, NT * 4);
  const L = RAILPATH.len;
  const trainS = (tr, tt) => 60 + tr * (L / NT) + (L / NT) * (tt / LOOP);
  const place = (obj, s) => { const o = RAILPATH.at(s); obj.position.set(o.x, 2, o.z); obj.rotation.y = Math.atan2(o.tx, o.tz); };
  UPDATERS.push((t) => {
    const a = tI.instanceMatrix.array, b = cI.instanceMatrix.array;
    for (let tr = 0; tr < NT; tr++) {
      const s0 = trainS(tr, t);
      place(locos[tr], s0);
      let o = RAILPATH.at(s0 - 12); setM(a, tr, o.x, 2, o.z, o.tx, o.ty, o.tz);
      for (let j = 0; j < 4; j++) { o = RAILPATH.at(s0 - 23.5 - j * 11.4); setM(b, tr * 4 + j, o.x, 2, o.z, o.tx, o.ty, o.tz); }
    }
    tI.instanceMatrix.needsUpdate = cI.instanceMatrix.needsUpdate = true;
  });
  // smoke puffs from both stacks
  for (let tr = 0; tr < NT; tr++) SMOKE_SRC.push({ ph: tr * 0.37, at: (tt) => { const o = RAILPATH.at(trainS(tr, tt)); return [o.x + o.tx * 4.5, 9.5, o.z + o.tz * 4.5]; } });
}

// ---- parade floats looping down Main Street
function buildParade() {
  const pts = [[4, 30], [4, 45], [4, 60], [4, 75], [4, 90], [4, 96], [2.8, 98.8], [0, 100], [-2.8, 98.8], [-4, 96], [-4, 90], [-4, 75], [-4, 60], [-4, 45], [-4, 30], [-2.8, 27.2], [0, 26], [2.8, 27.2]].map((p) => [p[0], 1, p[1]]);
  const path = new Path(pts, true, 800), L = path.len;
  const skirt = (v, a, b) => { for (let z = -5; z <= 4; z++) for (let x = -3; x <= 2; x++) { v.set(x, 0, z, (x + z) % 2 ? C.GOLD : C.FL_WHITE); v.set(x, 1, z, a); v.set(x, 2, z, b); } };
  const A = voxGeo(-4, 0, -6, 8, 10, 11, (v) => {
    skirt(v, C.ROOF_B2, C.FL_WHITE);
    v.box(-2, 3, -3, 1, 5, 2, C.CASTLE_W); v.box(-1, 6, -2, 0, 7, 1, C.CASTLE_C);
    for (const [x, z] of [[-2, -3], [1, -3], [-2, 2], [1, 2]]) { v.box(x, 6, z, x, 7, z, C.CASTLE_W); v.set(x, 8, z, C.ROOF_B); }
    v.set(-1, 8, -1, C.ROOF_B); v.set(0, 8, 0, C.ROOF_B); v.set(-1, 9, -1, C.GOLD); v.set(0, 4, 2, C.WIN_G);
  });
  const B = voxGeo(-4, 0, -6, 8, 10, 11, (v) => {
    skirt(v, C.FL_PINK, C.FL_WHITE);
    for (const [x, z] of [[-3, -4], [2, -4], [-3, 3], [2, 3]]) v.box(x, 3, z, x, 6, z, C.GOLD);
    for (let z = -5; z <= 4; z++) for (let x = -3; x <= 2; x++) { const s = Math.floor((Math.atan2(z, x) + 3.2) / (TAU / 10)) % 2; v.set(x, 7, z, s ? C.FL_RED : C.FL_WHITE); if (Math.abs(x + 0.5) < 2 && Math.abs(z + 0.5) < 3) v.set(x, 8, z, s ? C.FL_RED : C.FL_WHITE); }
    v.box(-1, 3, -2, 0, 4, 0, C.FL_WHITE); v.set(-1, 5, 1, C.FL_WHITE); v.box(-1, 3, 1, 0, 4, 2, C.P_YEL); v.set(0, 5, 3, C.P_YEL);
    v.box(-1, 3, -1, 0, 6, -1, C.GOLD); v.set(-1, 9, -1, C.GOLD); v.set(0, 9, 0, C.GOLD);
  });
  const Cc = voxGeo(-4, 0, -6, 8, 10, 11, (v) => {
    skirt(v, C.FL_BLUE, C.FL_WHITE);
    v.box(-1, 3, -2, 0, 7, -1, C.FL_WHITE); v.box(-1, 5, -2, 0, 5, -1, C.FL_RED); v.box(-1, 8, -2, 0, 8, -1, C.FL_RED); v.set(-1, 9, -2, C.GOLD);
    v.box(-2, 3, -2, -2, 4, -1, C.FL_RED); v.box(1, 3, -2, 1, 4, -1, C.FL_RED); v.box(-1, 3, -3, 0, 4, -3, C.FL_ORG); v.set(-1, 3, -4, C.FL_YEL);
    v.set(-2, 3, 3, C.FL_YEL); v.set(1, 3, 3, C.FL_YEL); v.set(-1, 3, 2, C.FL_YEL); v.set(0, 4, 2, C.FL_YEL);
  });
  const ims = [inst(A.opaque, 2), inst(B.opaque, 2), inst(Cc.opaque, 2)];
  UPDATERS.push((t) => {
    for (let i = 0; i < 6; i++) {
      const o = path.at(i * (L / 6) + (L / 2) * (t / LOOP)), im = ims[i % 3], k = Math.floor(i / 3);
      setM(im.instanceMatrix.array, k, o.x, 1, o.z, o.tx, 0, o.tz, 1, 0.03 * Math.sin(TAU * 4 * t / LOOP + (i % 3)));
      im.instanceMatrix.needsUpdate = true;
    }
  });
}

// ---- runaway mine train on Big Thunder
function buildMineTrain() {
  const loco = voxGeo(-3, 0, -4, 6, 5, 8, (v) => {
    v.box(-1, 0, -3, 0, 0, 2, C.IRON); v.box(-1, 1, -3, 0, 2, 2, C.LOCO_R); v.box(-1, 3, -3, 0, 3, 0, C.WOOD_D); v.box(-1, 4, 1, 0, 4, 1, C.LOCO_K); v.set(-1, 3, 3, C.GOLD);
  });
  const ore = voxGeo(-3, 0, -4, 6, 4, 8, (v) => { v.box(-1, 0, -2, 0, 0, 1, C.IRON); v.box(-1, 1, -2, 0, 2, 1, C.WOOD); v.set(-1, 3, -1, C.SE_BASE); v.set(0, 3, 0, C.STR_ROCK1); });
  const lI = inst(loco.opaque, 1), oI = inst(ore.opaque, 4), L = MINEPATH.len;
  UPDATERS.push((t) => {
    const s0 = 20 + 2 * L * (t / LOOP);
    let o = MINEPATH.at(s0); setM(lI.instanceMatrix.array, 0, o.x, o.y, o.z, o.tx, o.ty, o.tz);
    for (let j = 0; j < 4; j++) { o = MINEPATH.at(s0 - 5.4 - j * 5.2); setM(oI.instanceMatrix.array, j, o.x, o.y, o.z, o.tx, o.ty, o.tz); }
    lI.instanceMatrix.needsUpdate = oI.instanceMatrix.needsUpdate = true;
  });
}

// ---- Hollywood Tower drop elevator
function buildElevator() {
  const g = voxGeo(-3, 0, -1, 6, 5, 3, (v) => {
    v.box(-2, 0, 0, 1, 0, 1, C.GOLD); v.box(-2, 1, 0, 1, 2, 1, C.TOL_ROSE2); v.box(-2, 3, 0, 1, 3, 1, C.GOLD);
    v.set(-2, 2, 1, C.FL_RED); v.set(-1, 2, 1, C.FL_YEL); v.set(0, 2, 1, C.FL_BLUE); v.set(1, 2, 1, C.FL_WHITE);
    v.set(-2, 3, 1, C.FL_PUR); v.set(0, 3, 1, C.FL_PINK);
  });
  const grp = mkGroup(g);
  const key = (tt) => { // piecewise: [time, height]
    const K = [[0, 14], [4, 50], [4.8, 50], [5.5, 14], [6.5, 14], [8.5, 38], [9, 38], [9.6, 14], [12, 14]];
    tt = ((tt % LOOP) + LOOP) % LOOP;
    for (let i = 0; i < K.length - 1; i++) if (tt >= K[i][0] && tt < K[i + 1][0]) { const u = (tt - K[i][0]) / (K[i + 1][0] - K[i][0]), a = K[i][1], b = K[i + 1][1]; return a + (b - a) * (b < a ? u * u : smooth(u)); }
    return 14;
  };
  UPDATERS.push((t) => { grp.position.set(TOWER.x - 3.5, key(t), TOWER.z + 10); });
}

// ---- guests: instanced voxel people, many with balloons, some with strollers
function buildGuests() {
  const N_WALK = 320, N_STAND = 230, N_STREAM = 48;
  const N = N_WALK + N_STAND + N_STREAM;
  const legG = boxGeo([[-0.5, 0, -0.35, 0.5, 1.3, 0.35, '#ffffff']]);
  const torG = boxGeo([[-0.62, 1.3, -0.42, 0.62, 2.8, 0.42, '#ffffff']]);
  const headG = boxGeo([[-0.5, 2.8, -0.5, 0.5, 3.8, 0.5, '#ffffff']]);
  const balG = boxGeo([[-0.75, 5.0, -0.35, 0.75, 6.5, 1.15, '#ffffff'], [-0.5, 6.5, -0.1, 0.5, 6.9, 0.9, '#ffffff']]);
  const strG = boxGeo([[-0.05, 3.8, 0.35, 0.05, 5.0, 0.45, '#ffffff']]);
  const stG = boxGeo([[-0.6, 0.25, 0.95, 0.6, 1.35, 2.4, '#ffffff'], [-0.1, 1.35, 0.95, 0.1, 2.3, 1.1, '#ffffff']]);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const legs = inst(legG, N, m), tors = inst(torG, N, m), heads = inst(headG, N, m);
  const shirt = ['#e23a2e', '#f8d32c', '#2f7fe0', '#3cc24a', '#f26ba8', '#f58c20', '#9a4fd0', '#fafafa', '#18a0c8', '#d42a8a', '#ff6f61', '#7ad0ff'];
  const pants = ['#2a3550', '#3a3a44', '#c8b28a', '#f0f0f0', '#5a6a8a', '#7a4a3a'];
  const skin = ['#f6d2b0', '#e8b88a', '#c98a5a', '#8a5a3a', '#f2c8a0'];
  const bal = ['#e23a2e', '#f8d32c', '#2f7fe0', '#3cc24a', '#f26ba8', '#9a4fd0', '#f58c20'];
  const looks = [];
  for (let k = 0; k < 12; k++) looks.push({ p: pick(pants), s: pick(shirt), h: pick(skin), b: pick(bal), sc: rnd() < 0.2 ? 0.72 : 1, bal: rnd() < 0.55, ph: rnd(TAU) });
  const G = [];
  const mk = (type, extra) => { const g = Object.assign({ type, sc: rnd() < 0.18 ? 0.72 : 1, balloon: rnd() < 0.42, stroller: rnd() < 0.08, ph: rnd(TAU), seed: rnd() }, extra); G.push(g); return G.length - 1; };
  // strollers along the paths
  let cnt = 0;
  for (const w of WALKPATHS) for (let s = 3; s < w.p.len - 3 && cnt < N_WALK; s += 4.6) {
    if (rnd() < 0.3) continue;
    const o = w.p.at(s), side = rnd(-0.36, 0.36) * w.w, len = rnd(12, 18), dir = rnd() < 0.5 ? -1 : 1;
    mk('walk', { path: w.p, s0: clamp(s + rnd(-2, 2), len / 2 + 1, w.p.len - len / 2 - 1), len, dir, lat: side });
    cnt++;
  }
  while (cnt < N_WALK) { const w = pick(WALKPATHS), len = rnd(12, 18); mk('walk', { path: w.p, s0: rnd(len / 2 + 1, w.p.len - len / 2 - 1), len, dir: rnd() < 0.5 ? -1 : 1, lat: rnd(-0.36, 0.36) * w.w }); cnt++; }
  // main street stream: closed loop, 4 looks repeating, each guest advances one pattern length per loop
  const sp = new Path([[-8, 1, 38], [-8, 1, 82], [-12, 1, 92], [-18, 1, 99], [-8, 1, 101], [0, 1, 101], [8, 1, 101], [18, 1, 99], [12, 1, 92], [8, 1, 82], [8, 1, 38], [13, 1, 30], [14, 1, 24], [13, 1, 17], [8, 1, 9], [0, 1, 6], [-8, 1, 9], [-13, 1, 17], [-14, 1, 24], [-13, 1, 30]], true, 600);
  for (let i = 0; i < N_STREAM; i++) { const L = looks[i % 12]; mk('stream', { path: sp, s0: (Math.floor(i / 12) / 4) * sp.len + (i % 12) * (sp.len / 48), lat: ((i % 3) - 1) * 0.7, look: i % 12, sc: L.sc, balloon: L.bal, stroller: false, ph: L.ph }); }
  // standing clusters at the busy spots
  const spots = [[0, 24, 12, 34], [0, 99, 22, 5, 26], [0, 6, 5, 5, 12], [0, -8, 26, 20, 26], [-160, -225, 34, 30], [-50, -280, 80, 46, 40], [140, -212, 18, 8, 16], [245, -14, 26, 6, 12], [-25, 212, 13, 13, 10], [195, 110, 14, 8, 8], [-85, -78, 16, 5, 10], [84, -72, 16, 5, 10], [-140, 44, 30, 30, 24], [0, -112, 40, 5, 14], [228, 104, 8, 6, 6]];
  for (let k = 0; k < N_STAND; k++) {
    const s = spots[k % spots.length];
    for (let tries = 0; tries < 20; tries++) {
      const a = rnd(TAU), r = Math.sqrt(rnd()) * s[2], x = Math.round(s[0] + Math.cos(a) * r), z = Math.round(s[1] + Math.sin(a) * r);
      if (!inMap(x, z)) continue;
      const kd = kind[mi(x, z)];
      if (kd === 2 || kd === K_VOID || kd === 9 || kd === 10 || kd === 11 || dmap[mi(x, z)] < 3) continue;
      if (vox.get(x, 1, z) !== 0 && vox.get(x, 2, z) !== 0) continue;
      mk('stand', { x, z, face: Math.atan2(s[0] - x, s[1] - z) + rnd(-0.9, 0.9) });
      break;
    }
  }
  const N2 = G.length;
  let nb = 0, ns = 0;
  for (let i = 0; i < N2; i++) { if (G[i].balloon) { G[i].bi = nb++; } if (G[i].stroller) { G[i].si = ns++; } }
  const bals = inst(balG, Math.max(1, nb), m), strs = inst(strG, Math.max(1, nb), m), sts = inst(stG, Math.max(1, ns), m);
  for (let i = 0; i < N2; i++) {
    const g = G[i], L = g.look !== undefined ? looks[g.look] : null;
    col(legs, i, L ? L.p : pick(pants), 0.85); col(tors, i, L ? L.s : pick(shirt), 0.85); col(heads, i, L ? L.h : pick(skin), 0.85);
    if (g.balloon) { col(bals, g.bi, L ? L.b : pick(bal), 0.9); col(strs, g.bi, '#cccccc'); }
    if (g.stroller) col(sts, g.si, pick(['#3a3a44', '#2a3550', '#7a4a3a']), 0.85);
  }
  const ground = (x, z) => { const X = Math.round(x), Z = Math.round(z); return inMap(X, Z) ? Math.max(0, topH[mi(X, Z)]) : 1; };
  UPDATERS.push((t) => {
    const la = legs.instanceMatrix.array, ta = tors.instanceMatrix.array, ha = heads.instanceMatrix.array, ba = bals.instanceMatrix.array, sa = strs.instanceMatrix.array, st = sts.instanceMatrix.array;
    const ph = TAU * t / LOOP;
    for (let i = 0; i < N2; i++) {
      const g = G[i];
      let x, z, fx, fz, bob = 0;
      if (g.type === 'walk') {
        const u = 0.5 - 0.5 * Math.cos(ph + g.ph), s = g.s0 + g.dir * g.len * (u - 0.5), o = g.path.at(s);
        x = o.x - o.tz * g.lat; z = o.z + o.tx * g.lat;
        const d = Math.sin(ph + g.ph) * g.dir; fx = o.tx * d; fz = o.tz * d;
        bob = 0.14 * Math.abs(Math.sin(ph * 9 + g.ph * 3));
      } else if (g.type === 'stream') {
        const o = g.path.at(g.s0 + (g.path.len / 4) * (t / LOOP));
        x = o.x - o.tz * g.lat; z = o.z + o.tx * g.lat; fx = o.tx; fz = o.tz;
        bob = 0.14 * Math.abs(Math.sin(ph * 9 + g.look));
      } else { x = g.x; z = g.z; fx = Math.sin(g.face); fz = Math.cos(g.face); bob = 0.05 * Math.max(0, Math.sin(ph * 3 + g.ph * 5)); }
      const y = ground(x, z) + bob;
      setM(la, i, x, y, z, fx, 0, fz, g.sc); setM(ta, i, x, y, z, fx, 0, fz, g.sc); setM(ha, i, x, y, z, fx, 0, fz, g.sc);
      if (g.balloon) {
        const sw = 0.22 * Math.sin(ph * 2 + g.ph * 7);
        setM(ba, g.bi, x, y, z, fx + sw * fz, 0, fz - sw * fx, g.sc); setM(sa, g.bi, x, y, z, fx + sw * fz, 0, fz - sw * fx, g.sc);
      }
      if (g.stroller) setM(st, g.si, x, y, z, fx, 0, fz, g.sc);
    }
    for (const im of [legs, tors, heads, bals, strs, sts]) im.instanceMatrix.needsUpdate = true;
  });
}

// ---- birds: egrets and pelicans
function buildBirds() {
  const N = 30;
  const body = boxGeo([[-0.4, -0.3, -1.0, 0.4, 0.3, 0.9, '#d6d6cf'], [-0.18, -0.3, 0.9, 0.18, 0.05, 2.0, '#f2a030'], [-0.25, -0.3, -1.8, 0.25, 0.1, -1.0, '#d6d6cf']]);
  const wing = boxGeo([[-2.8, -0.08, -0.6, -0.3, 0.08, 0.45, '#dcdcd6'], [0.3, -0.08, -0.6, 2.8, 0.08, 0.45, '#dcdcd6']]);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const bI = inst(body, N, m), wI = inst(wing, N, m);
  const B = [];
  const flocks = [[0, 200, 120, 60, 8, 14, 22], [-190, -10, 90, 80, 6, 20, 30], [195, 55, 70, 60, 5, 12, 20], [0, -40, 150, 120, 5, 60, 80], [-60, -260, 90, 50, 6, 30, 40]];
  for (const [cx, cz, rx, rz, n, y0, y1] of flocks) for (let k = 0; k < n; k++) B.push({ cx: cx + rnd(-18, 18), cz: cz + rnd(-18, 18), rx: rx * rnd(0.75, 1.1), rz: rz * rnd(0.75, 1.1), y: rnd(y0, y1), ph: rnd(TAU), dir: rnd() < 0.5 ? -1 : 1, sc: rnd() < 0.35 ? 1.5 : 1.0 });
  UPDATERS.push((t) => {
    const ph = TAU * t / LOOP, a = bI.instanceMatrix.array, w = wI.instanceMatrix.array;
    for (let i = 0; i < B.length; i++) {
      const b = B[i], u = (ph * b.dir + b.ph) % TAU;
      const x = b.cx + Math.cos(u) * b.rx, z = b.cz + Math.sin(u) * b.rz, y = b.y + 2.5 * Math.sin(ph * 2 + b.ph);
      const fx = -Math.sin(u) * b.rx * b.dir, fz = Math.cos(u) * b.rz * b.dir;
      setM(a, i, x, y, z, fx, 0, fz, b.sc);
      setM(w, i, x, y, z, fx, 0, fz, b.sc, 0.75 * Math.sin(ph * 30 + b.ph * 3));
    }
    bI.instanceMatrix.needsUpdate = wI.instanceMatrix.needsUpdate = true;
  });
}

// ---- boats: riverboat, ferries, motorboats, wakes
function buildBoats() {
  const W = C.MONO_W, K = C.LOCO_K;
  const river = voxGeo(-5, 0, -12, 10, 14, 24, (v) => {
    v.box(-3, 0, -9, 2, 1, 9, W); v.box(-2, 0, 10, 1, 1, 10, W); v.box(-1, 0, 11, 0, 1, 11, W);
    v.box(-3, 1, -9, 2, 1, 9, C.AWN_BLUE);
    v.box(-3, 2, -9, 2, 2, 9, C.WOOD_L); v.box(-2, 3, -7, 1, 4, 7, W);
    for (let z = -6; z <= 6; z += 2) { v.set(-2, 4, z, C.GLASS_D); v.set(1, 4, z, C.GLASS_D); }
    v.box(-3, 5, -8, 2, 5, 8, C.WOOD_L); v.box(-2, 6, -5, 1, 7, 5, W);
    for (let z = -4; z <= 4; z += 2) { v.set(-2, 7, z, C.GLASS_D); v.set(1, 7, z, C.GLASS_D); }
    v.box(-2, 8, -5, 1, 8, 5, C.WOOD_L); v.box(-1, 9, 2, 0, 10, 4, W); v.set(-1, 10, 4, C.GLASS_D); v.set(0, 10, 4, C.GLASS_D); v.box(-1, 11, 2, 0, 11, 4, C.R_RED);
    v.box(-1, 9, -3, 0, 12, -2, K); v.box(-2, 13, -4, 1, 13, -1, C.GOLD);
    v.box(-3, 3, -10, 2, 3, -10, C.WOOD_D); v.box(-3, 5, -10, 2, 5, -10, C.WOOD_D);
    for (const z of [-8, 8]) { v.box(-3, 6, z, -3, 6, z, C.FL_RED); v.box(2, 6, z, 2, 6, z, C.FL_RED); }
  });
  const wheel = voxGeo(-4, -4, -4, 8, 9, 9, (v) => {
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; v.box(-3, Math.round(Math.sin(a) * 3.4), Math.round(Math.cos(a) * 3.4), 2, Math.round(Math.sin(a) * 3.4), Math.round(Math.cos(a) * 3.4), C.AWN_RED); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.4; v.box(-2, 0, 0, 1, Math.round(Math.sin(a) * 3.2), Math.round(Math.cos(a) * 3.2), C.WOOD_D); }
    v.box(-3, 0, 0, 2, 0, 0, C.GOLD);
  });
  const ferry = voxGeo(-4, 0, -9, 8, 7, 18, (v) => {
    v.box(-2, 0, -7, 1, 1, 6, W); v.box(-1, 0, 7, 0, 1, 7, W); v.box(-1, 0, -8, 0, 1, -8, W); v.box(-2, 1, -7, 1, 1, 6, C.AWN_GRN);
    v.box(-2, 2, -6, 1, 3, 5, W); for (let z = -5; z <= 4; z += 2) { v.set(-2, 3, z, C.GLASS_D); v.set(1, 3, z, C.GLASS_D); }
    v.box(-2, 4, -6, 1, 4, 5, C.AWN_GRN); v.box(-1, 5, 1, 0, 5, 3, W); v.set(-1, 5, 3, C.GLASS_D);
  });
  const motor = voxGeo(-2, 0, -4, 4, 3, 8, (v) => { v.box(-1, 0, -3, 0, 0, 2, W); v.box(-1, 0, 3, 0, 0, 3, W); v.box(-1, 1, -3, 0, 1, 0, C.FL_RED); v.set(-1, 1, -3, K); v.set(0, 1, 1, C.GLASS_D); });
  const rb = mkGroup(river), wh = mkGroup(wheel);
  const fI = inst(ferry.opaque, 2), mI = inst(motor.opaque, 6);
  const wakes = inst(new THREE.BoxGeometry(1, 0.16, 1), 64, new THREE.MeshStandardMaterial({ color: 0xdbe3e8, roughness: 1 }), false);
  const lake = new Path(Array.from({ length: 24 }, (_, k) => { const a = k / 24 * TAU; return [195 + Math.cos(a) * 37, 0.1, 52 + Math.sin(a) * 31]; }), true, 400);
  const motorP = [[-80, 190, 34, 16], [70, 205, 30, 18], [10, 165, 46, 12], [140, 200, 22, 14], [-140, 205, 20, 12], [-20, 245, 30, 9]];
  const ferries = [{ a: [12, 134], b: [66, 244], ph: 0.6 }, { a: [-34, 134], b: [-74, 238], ph: 3.4 }];
  const pos = (tt) => {
    const o = lake.at(lake.len * (tt / LOOP));
    return [o.x, o.z, o.tx, o.tz];
  };
  UPDATERS.push((t) => {
    const o = lake.at(lake.len * (t / LOOP));
    rb.position.set(o.x, 0.1 + 0.12 * Math.sin(TAU * 3 * t / LOOP), o.z); rb.rotation.y = Math.atan2(o.tx, o.tz);
    wh.position.set(o.x - o.tx * 10.4, 3.3, o.z - o.tz * 10.4); wh.rotation.set(0, Math.atan2(o.tx, o.tz), 0); wh.rotateX(-TAU * 4 * t / LOOP);
    let wi = 0; const wa = wakes.instanceMatrix.array;
    const wake = (x, z, fx, fz, sp, w0) => { for (let k = 1; k <= 7; k++) { const d = k * 2.6, s = (1.6 - k * 0.17) * w0 * Math.min(1, sp); setM(wa, wi++, x - fx * (d + 3) + fz * (k % 2 ? 1 : -1) * k * 0.55, 0.12, z - fz * (d + 3) - fx * (k % 2 ? 1 : -1) * k * 0.55, fx, 0, fz, Math.max(0.01, s)); } };
    for (let i = 0; i < 2; i++) {
      const f = ferries[i], u = 0.5 - 0.5 * Math.cos(TAU * t / LOOP + f.ph), sp = Math.abs(Math.sin(TAU * t / LOOP + f.ph));
      const dx = f.b[0] - f.a[0], dz = f.b[1] - f.a[1], l = Math.hypot(dx, dz), x = f.a[0] + dx * u, z = f.a[1] + dz * u;
      setM(fI.instanceMatrix.array, i, x, 0.1, z, dx / l, 0, dz / l); wake(x, z, dx / l, dz / l, sp * 2, 1.5);
    }
    for (let i = 0; i < 6; i++) {
      const [cx, cz, rx, rz] = motorP[i], u = TAU * (t / LOOP) + i * 1.3, x = cx + Math.cos(u) * rx, z = cz + Math.sin(u) * rz;
      const fx = -Math.sin(u) * rx, fz = Math.cos(u) * rz;
      setM(mI.instanceMatrix.array, i, x, 0.15, z, fx, 0, fz); wake(x, z, fx, fz, 2, 1);
    }
    const p = pos(t), p2 = pos(t - 0.05), sp = Math.hypot(p[0] - p2[0], p[1] - p2[1]) / 0.05;
    wake(p[0], p[1], p[2], p[3], Math.min(2, sp / 10), 1.4);
    for (; wi < 64; wi++) setM(wa, wi, 0, -500, 0, 0, 0, 1, 0.001);
    fI.instanceMatrix.needsUpdate = mI.instanceMatrix.needsUpdate = wakes.instanceMatrix.needsUpdate = true;
  });
  SMOKE_SRC.push({ ph: 0.21, at: (tt) => { const q = lake.at(lake.len * (tt / LOOP)); return [q.x - q.tx * 2.5, 13.5, q.z - q.tz * 2.5]; } });
  buildSmoke(SMOKE_SRC.length * SMOKE_N);
}

// ---- Skyliner gondolas on cables
function buildGondolas() {
  const cab = boxGeo([[-1, -2.6, -1, 1, -0.6, 1, '#e8e8e8'], [-1.1, -1.5, -1.1, 1.1, -1.2, 1.1, '#e8e8e8'], [-0.9, -0.6, -0.9, 0.9, 0, 0.9, '#e8e8e8'], [-0.15, 0, -0.15, 0.15, 1.6, 0.15, '#b8b8b8']]);
  const cols = ['#e23a2e', '#f8d32c', '#2f7fe0', '#3cc24a', '#9a4fd0', '#f58c20'];
  const NC = 6, N = SKYLINES.length * 2 * NC;
  const im = inst(cab, N, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  const cabM = new THREE.MeshStandardMaterial({ color: 0x3a3c44, roughness: 0.8 });
  for (const L of SKYLINES) {
    const dx = L.b[0] - L.a[0], dz = L.b[1] - L.a[1], len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, len), cabM); c.position.set((L.a[0] + L.b[0]) / 2 + nx * 2.6 * s, L.y + 1.5, (L.a[1] + L.b[1]) / 2 + nz * 2.6 * s); c.rotation.y = Math.atan2(dx, dz); scene.add(c); }
  }
  let k = 0;
  for (const L of SKYLINES) for (const s of [-1, 1]) for (let i = 0; i < NC; i++) { col(im, k, cols[i % 3], 0.9); k++; }
  UPDATERS.push((t) => {
    const a = im.instanceMatrix.array; let q = 0;
    for (const L of SKYLINES) {
      const dx = L.b[0] - L.a[0], dz = L.b[1] - L.a[1], len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
      for (const s of [-1, 1]) for (let i = 0; i < NC; i++) {
        const u = (((i / NC) + (3 / NC) * (t / LOOP) * s) % 1 + 1) % 1, d = u * len;
        const fade = Math.min(1, Math.min(d, len - d) / 5);
        const sway = 0.16 * Math.sin(TAU * 2 * t / LOOP + i * 1.7 + s);
        setM(a, q, L.a[0] + dx * u + nx * 2.6 * s, L.y, L.a[1] + dz * u + nz * 2.6 * s, dx / len + sway * nx, 0, dz / len + sway * nz, Math.max(0.01, fade));
        q++;
      }
    }
    im.instanceMatrix.needsUpdate = true;
  });
}

// ---- waterfalls off the rim + mist
const fallMat = new THREE.ShaderMaterial({
  transparent: true, side: THREE.DoubleSide, depthWrite: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `attribute float aLen; varying vec2 vUv; varying float vLen; void main(){ vUv = uv; vLen = aLen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float uTime; varying vec2 vUv; varying float vLen;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float layer(vec2 c, float per){ vec2 id = floor(c), f = fract(c); float h = h21(vec2(id.x, mod(id.y, per)));
      return smoothstep(0.5, 0.05, abs(f.x - (0.2 + 0.6 * h))) * smoothstep(0.0, 0.12, f.y) * smoothstep(1.0, 0.35 + 0.5 * h, f.y); }
    void main(){
      float cyc = uTime / 12.0;
      float a = layer(vec2(vUv.x * 0.8, vUv.y * 0.085 - cyc * 9.0), 9.0);
      float b = layer(vec2(vUv.x * 1.9 + 3.3, vUv.y * 0.16 - cyc * 17.0), 17.0);
      float c = layer(vec2(vUv.x * 3.7 + 7.1, vUv.y * 0.31 - cyc * 31.0), 31.0);
      float d = vUv.y / vLen;
      vec3 col = mix(vec3(0.25, 0.80, 0.82), vec3(0.96, 0.99, 1.0), clamp(0.25 + d * 0.9 + a * 0.4, 0.0, 1.0));
      float alpha = (0.50 + 0.5 * max(a, b * 0.8)) * (1.0 - smoothstep(0.62, 1.0, d)) + c * 0.25 * (1.0 - d);
      gl_FragColor = vec4(col * 1.5, clamp(alpha, 0.0, 1.0) * smoothstep(0.0, 0.02, d));
    }`,
});
// cols: [x, z, yTop]; the face runs from (x+ax, z+az) to (x+bx, z+bz); (ox, oz) is the outward direction
function fallStrip(cols, pos, idx, uv, len, ax, az, bx, bz, ox, oz, H, seg = 10) {
  for (const [x, z, yTop] of cols) {
    const b = pos.length / 3;
    for (let s = 0; s <= seg; s++) {
      const d = (s / seg) * H, off = 0.35 + 3.6 * (1 - Math.exp(-d / 24));
      pos.push(x + ax + ox * off, yTop - d, z + az + oz * off, x + bx + ox * off, yTop - d, z + bz + oz * off);
      const u0 = (ax === 0 && bx === 0) ? z + az : x + ax;
      uv.push(u0, d, u0 + 1, d); len.push(H, H);
    }
    for (let s = 0; s < seg; s++) { const q = b + s * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
}
function buildWaterfalls() {
  const pos = [], uv = [], len = [], idx = [], mist = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const cols = [];
  for (let z = Z0 + 2; z < Z0 + NZ - 2; z++) for (let x = X0 + 2; x < X0 + NX - 2; x++) {
    const i = mi(x, z);
    if (kind[i] !== 2 || dmap[i] > 2.6) continue;
    for (const [dx, dz] of dirs) {
      const j = mi(x + dx, z + dz);
      if (dmap[j] > 0.5 || kind[j] === 2) continue;
      const big = wtype[i] === 1, H = big ? 96 : 74;
      cols.push([x, z, 0, dx, dz, H]);
      if (dx === 1) fallStrip([[x, z, 0]], pos, idx, uv, len, 1, 0, 1, 1, 1, 0, H);
      else if (dx === -1) fallStrip([[x, z, 0]], pos, idx, uv, len, 0, 0, 0, 1, -1, 0, H);
      else if (dz === 1) fallStrip([[x, z, 0]], pos, idx, uv, len, 0, 1, 1, 1, 0, 1, H);
      else fallStrip([[x, z, 0]], pos, idx, uv, len, 0, 0, 1, 0, 0, -1, H);
      if ((x + z) % 2 === 0) for (let k = 0; k < 3; k++) mist.push([x + 0.5 + dx * 4.5 + rnd(-1, 1) - dz * rnd(-0.5, 0.5), -H + rnd(4, 16), z + 0.5 + dz * 4.5 + rnd(-1, 1) + dx * rnd(-0.5, 0.5), dx, dz, rnd(TAU), big ? 1 : 0.6]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aLen', new THREE.BufferAttribute(new Float32Array(len), 1));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, fallMat); mesh.renderOrder = 3; mesh.frustumCulled = false; scene.add(mesh);
  const mI = inst(new THREE.BoxGeometry(1, 1, 1), mist.length, new THREE.MeshStandardMaterial({ color: 0xd6dee6, roughness: 1, emissive: 0x9fb4c8, emissiveIntensity: 0.18 }), false);
  UPDATERS.push((t) => {
    fallMat.uniforms.uTime.value = t;
    const a = mI.instanceMatrix.array, ph = TAU * t / LOOP;
    for (let k = 0; k < mist.length; k++) {
      const m = mist[k], u = ((ph * 3 + m[5]) / TAU) % 1;
      const sc = (2.2 + 5.5 * u) * (1 - smooth(clamp((u - 0.5) / 0.5, 0, 1))) * m[6];
      setM(a, k, m[0] + m[3] * u * 9, m[1] + u * 16, m[2] + m[4] * u * 9, 0, 0, 1, Math.max(0.01, sc), u * 2 + m[5]);
    }
    mI.instanceMatrix.needsUpdate = true;
  });
  return cols.length;
}

// ---- floating islets with their tiny props
const ISLETS = [];
function isletTerrain(v, R, topFn, seed) {
  const sp = [];
  for (let k = 0; k < 5; k++) { const a = rnd(TAU), r = rnd(0, R * 0.55); sp.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: rnd(4, 9), L: rnd(9, 22) }); }
  for (let z = -R - 4; z <= R + 4; z++) for (let x = -R - 4; x <= R + 4; x++) {
    const a = Math.atan2(z, x);
    const rr = R * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2)) + 1.8 * (vnoise(x * 0.3 + seed, z * 0.3) - 0.5);
    const d = rr - Math.hypot(x, z);
    if (d <= 0) continue;
    const u = clamp(d / R, 0, 1);
    let D = 7 + 20 * Math.pow(u, 0.6) + 3 * (vnoise(x * 0.2 + seed, z * 0.2 + 3) - 0.5);
    for (const s of sp) { const q = Math.hypot(x - s.x, z - s.z) / s.r; if (q < 1) D += s.L * Math.pow(1 - q, 1.3); }
    for (let y = -Math.round(D); y < 1; y++) v.set(x, y, z, y === 0 ? topFn(x, z, d) : strata(y + 3 * (vnoise(x * 0.1 + seed, z * 0.1) - 0.5)));
    if (d < 1.6 && hash2(x + seed * 31, z) < 0.3) v.set(x, -1 - Math.floor(hash2(x, z + seed) * 4), z, hash2(z, x) < 0.5 ? C.FL_PINK : C.LEAF_L);
    if (d < 1.2 && hash2(x * 3, z + seed) < 0.2) v.set(x, -2 - Math.floor(hash2(x, z) * 7), z, C.MOSSG);
  }
}
function isletVox(R, topFn, seed, build) {
  const v = new Vox(-R - 6, -46, -R - 6, 2 * R + 12, 82, 2 * R + 12);
  isletTerrain(v, R, topFn, seed);
  if (build) build(v);
  return v;
}
function addIslet(v, x, y, z, ph, extra) {
  const m = meshVox(v, { water: true });
  const g = new THREE.Group(); addVoxMeshes(g, m);
  if (m.water) { const w = new THREE.Mesh(m.water, waterMat); w.receiveShadow = true; w.renderOrder = 2; g.add(w); }
  g.position.set(x, y, z); scene.add(g);
  ISLETS.push({ g, x, y, z, ph });
  if (extra) extra(g, m);
  return g;
}
function buildIslets() {
  const grass = (x, z, d) => (hash2(x, z) < 0.5 ? C.GRASS : C.GRASS_L);
  const sand = (x, z, d) => (hash2(x, z) < 0.35 ? C.SAND_D : C.SAND);
  // 1. carousel
  {
    const v = isletVox(24, grass, 1.7);
    const stat = new Vox(-14, 0, -14, 28, 20, 28), hA = new Vox(-12, 0, -12, 24, 10, 24), hB = new Vox(-12, 0, -12, 24, 10, 24);
    for (let z = -11; z <= 11; z++) for (let x = -11; x <= 11; x++) {
      const d = Math.hypot(x + 0.5, z + 0.5), s = Math.floor(((Math.atan2(z + 0.5, x + 0.5) + TAU) % TAU) / (TAU / 16)) % 2;
      if (d <= 10.6) stat.set(x, 1, z, s ? C.FL_RED : C.FL_WHITE);
      if (d <= 8.6) stat.set(x, 11, z, s ? C.GOLD : C.FL_RED);
      for (let y = 12; y <= 15; y++) if (d <= 8.6 * (1 - (y - 11) / 5.5)) stat.set(x, y, z, s ? C.FL_RED : C.FL_WHITE);
    }
    stat.cyl(0, 0, 1, 11, 2.2, C.GOLD); stat.cyl(0, 0, 4, 5, 2.8, C.FL_WHITE); stat.box(0, 16, 0, 0, 18, 0, C.GOLD); stat.box(-1, 17, -1, 1, 17, 1, C.GOLD);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU, x = Math.floor(Math.cos(a) * 8), z = Math.floor(Math.sin(a) * 8);
      stat.box(x, 2, z, x, 10, z, C.GOLD);
      const h = k % 2 ? hA : hB, c = [C.FL_WHITE, C.P_PINK, C.P_BLUE, C.P_YEL][k % 4];
      h.box(x, 3, z - 1, x, 4, z + 1, c); h.set(x, 5, z + 1, c); h.set(x, 5, z + 2, c); h.set(x, 3, z - 2, c);
    }
    const g = addIslet(v, -225, -95, 255, 0.3);
    const rot = new THREE.Group(); g.add(rot);
    addVoxMeshes(rot, meshVox(stat));
    const a = addVoxMeshes(rot, meshVox(hA)), b = addVoxMeshes(rot, meshVox(hB));
    UPDATERS.push((t) => { rot.rotation.y = TAU * 2 * t / LOOP; const o = 0.9 * Math.sin(TAU * 4 * t / LOOP); a.forEach((m) => (m.position.y = o)); b.forEach((m) => (m.position.y = -o)); });
  }
  // 2. teacups
  {
    const v = isletVox(24, grass, 4.2);
    const plat = new Vox(-14, 0, -14, 28, 6, 28);
    for (let z = -11; z <= 11; z++) for (let x = -11; x <= 11; x++) { const d = Math.hypot(x, z); if (d <= 10.6) plat.set(x, 1, z, (Math.floor((Math.atan2(z, x) + 3.2) / (TAU / 12)) % 2) ? C.P_MINT : C.P_PINK); }
    plat.cyl(0, 0, 2, 5, 3, C.P_CREAM); plat.cyl(0, 0, 4, 4, 3.2, C.FL_RED); plat.cyl(0, 0, 6, 6, 2, C.P_CREAM); plat.set(0, 7, 0, C.GOLD);
    plat.box(3, 3, 0, 5, 4, 0, C.P_CREAM); plat.box(-5, 3, 0, -3, 5, 0, C.P_CREAM);
    const g = addIslet(v, 225, -95, 255, 2.1);
    const rot = new THREE.Group(); g.add(rot);
    addVoxMeshes(rot, meshVox(plat));
    const cups = [];
    for (let k = 0; k < 6; k++) {
      const cv = new Vox(-5, 0, -5, 10, 8, 10), c = [C.P_PINK, C.P_BLUE, C.P_YEL, C.P_LAV, C.P_MINT, C.P_PEACH][k];
      cv.ring(0, 0, 2, 4, 1.5, 2.7, c); cv.ring(0, 0, 5, 5, 1.5, 2.9, C.FL_WHITE); cv.box(-1, 2, -1, 0, 2, 0, C.GOLD); cv.box(3, 3, 0, 3, 4, 0, c);
      const cg = new THREE.Group(); addVoxMeshes(cg, meshVox(cv)); rot.add(cg);
      const a = k / 6 * TAU; cg.position.set(Math.cos(a) * 6.6, 0, Math.sin(a) * 6.6); cups.push(cg);
    }
    UPDATERS.push((t) => { rot.rotation.y = TAU * t / LOOP; cups.forEach((c, k) => (c.rotation.y = TAU * 3 * t / LOOP * (k % 2 ? 1 : -1))); });
  }
  // 3. balloon vendor cart
  {
    const v = isletVox(22, grass, 6.1, (vv) => {
      vv.box(-3, 1, -2, 2, 3, 1, C.FL_WHITE); for (let x = -3; x <= 2; x += 2) vv.box(x, 1, -2, x, 3, 1, C.FL_RED);
      vv.box(-4, 0, -1, -4, 1, 0, C.LOCO_K); vv.box(3, 0, -1, 3, 1, 0, C.LOCO_K);
      for (const [x, z] of [[-3, -2], [2, -2], [-3, 1], [2, 1]]) vv.box(x, 4, z, x, 7, z, C.GOLD);
      for (let z = -3; z <= 2; z++) for (let x = -4; x <= 3; x++) vv.set(x, 8, z, (x + z) % 2 ? C.FL_RED : C.FL_WHITE);
      vv.box(-1, 1, 3, 0, 1, 3, C.IRON); vv.box(-1, 2, 3, 0, 3, 3, C.FL_BLUE); vv.box(-1, 4, 3, 0, 4, 3, '#e8b88a'); vv.box(-1, 5, 3, 0, 5, 3, C.FL_YEL);
    });
    const bv = new Vox(-12, 0, -12, 24, 24, 24);
    const bc = [C.FL_RED, C.FL_YEL, C.FL_BLUE, C.FL_GRN, C.FL_PUR, C.FL_ORG, C.FL_PINK, C.FL_WHITE];
    for (let k = 0; k < 15; k++) {
      const a = k * 2.4, r = k < 5 ? 0.8 : 3.6, bx = Math.round(Math.cos(a) * r), bz = Math.round(Math.sin(a) * r), by = 10 + (k % 5) * 1.6 + (k < 5 ? 4 : 0);
      bv.ell(bx + 0.5, by + 1.5, bz + 0.5, 2.1, 2.5, 2.1, bc[k % bc.length]);
      bv.line(0, 8, 0, bx, by, bz, C.STRING);
    }
    const g = addIslet(v, -150, -55, 350, 4.0);
    const bg = new THREE.Group(); bg.position.set(0, 8, 0); g.add(bg);
    const bm = meshVox(bv); addVoxMeshes(bg, bm).forEach((m) => m.position.set(0, -8, 0));
    UPDATERS.push((t) => { bg.rotation.z = 0.09 * Math.sin(TAU * 2 * t / LOOP); bg.rotation.x = 0.07 * Math.sin(TAU * 3 * t / LOOP + 1); });
  }
  // 4. flamingo pond with its own little waterfall
  {
    let edge = null;
    const v = isletVox(23, grass, 8.3, (vv) => {
      for (let z = -9; z <= 9; z++) for (let x = -14; x <= 10; x++) { const d = Math.hypot((x + 2) / 11, z / 8); if (d < 1) { vv.set(x, 0, z, WATER); vv.set(x, -1, z, C.LAKEBED); } }
      for (let z = -2; z <= 1; z++) for (let x = 9; x <= 30; x++) { if (vv.get(x, 0, z) === WATER || vv.get(x, 0, z) === C.GRASS || vv.get(x, 0, z) === C.GRASS_L) { vv.set(x, 0, z, WATER); vv.set(x, -1, z, C.LAKEBED); } else break; }
      const fl = (x, z, q, down) => {
        vv.box(x, 1, z, x, 2, z, C.FL_PINK); vv.box(x - 1, 3, z, x + 1, 4, z, C.FL_PINK); vv.set(x, 5, z, C.FL_PINK);
        if (down) { vv.set(x + 1, 5, z, C.FL_PINK); vv.set(x + 2, 4, z, C.FL_PINK); vv.set(x + 2, 3, z, C.FL_PINK); vv.set(x + 3, 2, z, C.IRON); }
        else { vv.set(x + 1, 6, z, C.FL_PINK); vv.set(x + 2, 6, z, C.FL_PINK); vv.set(x + 3, 5, z, C.IRON); }
        if (q) { vv.set(x, 5, z, C.FL_PINK); vv.set(x - 1, 6, z, C.FL_PINK); vv.set(x - 2, 6, z, C.FL_PINK); vv.set(x - 3, 5, z, C.IRON); }
      };
      fl(-8, -4, 0, 1); fl(-2, 3, 1, 0); fl(3, -3, 0, 0); fl(-5, 6, 0, 0); fl(6, 4, 1, 1);
      for (const [x, z] of [[-15, -7], [-12, 9], [8, -10]]) vv.box(x, 1, z, x, 3, z, C.PALM_T2);
    });
    const g = addIslet(v, 150, -60, 345, 5.2);
    // mini waterfall from the pond channel over the edge
    const cols = [];
    for (let z = -2; z <= 1; z++) for (let x = 10; x <= 32; x++) if (v.get(x, 0, z) === 0) { cols.push([x, z, 1]); break; }
    if (cols.length) {
      const pos = [], uv = [], len = [], idx = [];
      fallStrip(cols, pos, idx, uv, len, 1, 0, 1, 1, 1, 0, 44, 8);
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); gg.setAttribute('aLen', new THREE.BufferAttribute(new Float32Array(len), 1)); gg.setIndex(idx);
      const wm = new THREE.Mesh(gg, fallMat); wm.renderOrder = 3; g.add(wm);
      const mI = inst(new THREE.BoxGeometry(1, 1, 1), 12, new THREE.MeshStandardMaterial({ color: 0xd6dee6, roughness: 1, emissive: 0x9fb4c8, emissiveIntensity: 0.18 }), false);
      g.add(mI);
      const cs = cols.map((c) => [c[0] + 5, -40, c[1] + 0.5, rnd(TAU)]);
      UPDATERS.push((t) => { const a = mI.instanceMatrix.array; for (let k = 0; k < 12; k++) { const m = cs[k % cs.length], u = ((TAU * 3 * t / LOOP + m[3]) / TAU) % 1; setM(a, k, m[0] + u * 7, m[1] + u * 12, m[2], 0, 0, 1, Math.max(0.01, (1.8 + 4 * u) * (1 - smooth(clamp((u - 0.5) / 0.5, 0, 1))))); } mI.instanceMatrix.needsUpdate = true; });
    }
  }
  // 5. lighthouse on a sandbar
  {
    const v = isletVox(20, sand, 9.9, (vv) => {
      for (let y = 1; y <= 20; y++) vv.cyl(0, 0, y, y, 4.7 - 0.1 * y, (y >= 5 && y <= 8) || (y >= 13 && y <= 16) ? C.LIGHTHOUSE_R : C.LIGHTHOUSE);
      vv.cyl(0, 0, 21, 21, 4.2, C.LOCO_K); vv.cyl(0, 0, 22, 24, 2.3, C.LAMP); vv.cone(0, 0, 25, 27, 3.2, 0.6, C.LIGHTHOUSE_R); vv.box(0, 28, 0, 0, 29, 0, C.GOLD);
      vv.box(-1, 1, 4, 0, 3, 4, C.WOOD_D); vv.set(0, 10, 3, C.WIN_D); vv.set(0, 17, 2, C.WIN_D);
      vv.box(7, 1, -3, 12, 5, 2, C.LIGHTHOUSE); for (let k = 0; k < 3; k++) vv.box(6 + k, 6 + k, -4 + k, 13 - k, 6 + k, 3 - k, C.LIGHTHOUSE_R);
      vv.box(9, 1, 2, 10, 3, 2, C.WOOD_D);
    });
    addIslet(v, -120, 50, -400, 1.2);
  }
  // 6. lifeguard tower on a little palm beach
  {
    const v = isletVox(22, sand, 11.4, (vv) => {
      for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) vv.box(x, 1, z, x, 5, z, C.WOOD);
      vv.box(-3, 6, -3, 3, 6, 3, C.WOOD_L);
      for (let y = 7; y <= 10; y++) vv.box(-2, y, -2, 2, y, 2, y % 2 ? C.FL_RED : C.FL_WHITE);
      vv.box(-1, 8, 2, 1, 9, 2, C.GLASS_D); vv.box(-3, 11, -3, 3, 11, 3, C.FL_RED); vv.box(-2, 12, -2, 2, 12, 2, C.FL_RED); vv.box(-1, 13, -1, 1, 13, 1, C.FL_RED);
      vv.line(0, 6, 4, 0, 1, 9, C.WOOD_L); vv.line(1, 6, 4, 1, 1, 9, C.WOOD_L);
      vv.box(3, 7, -3, 3, 16, -3, C.WOOD_D); vv.box(4, 15, -3, 6, 16, -3, C.FL_YEL);
      for (const [x, z, h] of [[-12, -8, 9], [10, -10, 11], [-13, 9, 8]]) { vv.box(x, 1, z, x, h, z, C.PALM_T); for (let f = 0; f < 6; f++) { const a = f / 6 * TAU; let fx = x + 0.5, fy = h + 1.4, fz = z + 0.5; for (let s = 0; s < 5; s++) { fx += Math.cos(a) * 0.95; fz += Math.sin(a) * 0.95; fy -= s < 1 ? 0 : 0.6; vv.setIf(Math.floor(fx), Math.round(fy), Math.floor(fz), f % 2 ? C.PALM_F : C.PALM_F2); } } }
      vv.box(8, 1, 8, 8, 4, 8, C.TRIM); for (let x = 6; x <= 10; x++) for (let z = 6; z <= 10; z++) vv.set(x, 5, z, (x + z) % 2 ? C.FL_BLUE : C.FL_WHITE);
      vv.box(-8, 0, 6, -5, 0, 8, C.FL_YEL);
    });
    addIslet(v, 125, 42, -395, 3.3);
  }
  UPDATERS.push((t) => {
    for (const I of ISLETS) { const u = TAU * t / LOOP + I.ph; I.g.position.y = I.y + 2.6 * Math.sin(u); I.g.rotation.z = 0.022 * Math.sin(u * 2 + 1); I.g.rotation.x = 0.018 * Math.sin(u * 2); }
  });
}

// ---- hot-air balloons, clouds
function buildBalloons() {
  const defs = [[-250, 122, -180, [C.FL_RED, C.FL_WHITE], C.FL_BLUE, 0.4], [240, 106, -200, [C.FL_BLUE, C.FL_WHITE], C.FL_RED, 2.6], [40, 150, -330, [C.FL_RED, C.FL_BLUE], C.FL_YEL, 4.4]];
  for (const [cx, cy, cz, [a, b], band, ph] of defs) {
    const v = new Vox(-13, 0, -13, 26, 32, 26);
    for (let y = 6; y <= 29; y++) {
      const t = (y - 6) / 23, r = t < 0.45 ? 3 + 8.4 * Math.pow(t / 0.45, 0.62) : 11.4 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.45) / 0.55, 2)));
      for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        if (d > r || d < r - 1.6) continue;
        const s = Math.floor((Math.atan2(z + 0.5, x + 0.5) + TAU) / (TAU / 10)) % 2;
        v.set(x, y, z, (t > 0.4 && t < 0.5) ? band : (s ? a : b));
      }
    }
    v.box(-2, 0, -2, 1, 2, 1, C.BASKET); v.box(-2, 2, -2, 1, 2, 1, C.WOOD_D);
    for (const [x, z] of [[-2, -2], [1, -2], [-2, 1], [1, 1]]) v.line(x, 3, z, x * 1.5, 6, z * 1.5, C.STRING);
    v.box(-1, 4, -1, 0, 5, 0, C.GLOW);
    const g = mkGroup(meshVox(v));
    UPDATERS.push((t) => { const u = TAU * t / LOOP + ph; g.position.set(cx + Math.cos(u) * 26, cy + 5 * Math.sin(u * 2 + ph), cz + Math.sin(u) * 20); g.rotation.y = 0.5 * Math.sin(u); });
  }
}
function buildClouds() {
  const spots = [[-330, 190, -470], [-140, 235, -560], [90, 215, -520], [300, 180, -450], [430, 120, -260], [-440, 105, -230], [470, 40, -60], [-470, 60, -40], [-380, -150, 260], [390, -165, 240], [-150, -190, 420], [170, -200, 430], [0, 260, -640], [-520, 170, -420], [520, 160, -400], [250, 40, -560]];
  spots.forEach(([x, y, z], k) => {
    const w = rnd(16, 26), v = new Vox(-Math.ceil(w * 1.6), -8, -Math.ceil(w * 0.9), Math.ceil(w * 3.2), 22, Math.ceil(w * 1.8));
    const nb = rndi(4, 6);
    for (let b = 0; b < nb; b++) {
      const bx = rnd(-w * 0.7, w * 0.7), bz = rnd(-w * 0.3, w * 0.3), rx = rnd(w * 0.35, w * 0.6), ry = rnd(3.5, 6.5), rz = rnd(w * 0.3, w * 0.5), by = rnd(0, 2.5);
      for (let yy = -Math.ceil(ry); yy <= Math.ceil(ry); yy++) for (let zz = -Math.ceil(rz); zz <= Math.ceil(rz); zz++) for (let xx = -Math.ceil(rx); xx <= Math.ceil(rx); xx++) {
        const q = (xx / rx) ** 2 + (yy / ry) ** 2 + (zz / rz) ** 2;
        if (q <= 1) v.set(Math.round(bx + xx), Math.round(by + yy), Math.round(bz + zz), yy < -ry * 0.35 ? C.CLOUD_S : C.CLOUD);
      }
    }
    const g = mkGroup(meshVox(v)); g.traverse((o) => { o.castShadow = false; });
    const ph = k * 1.9, r = rnd(7, 13);
    UPDATERS.push((t) => { const u = TAU * t / LOOP + ph; g.position.set(x + Math.cos(u) * r, y + 2.2 * Math.sin(u * 2), z + Math.sin(u) * r * 0.7); });
  });
}

// ---- fireworks above the castle
function buildFireworks() {
  const N_B = 18, N_P = 200, N_T = 8, N = N_B * (N_P + N_T);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false });
  const im = inst(new THREE.BoxGeometry(1, 1, 1), N, mat, false);
  const palette = [[1.0, 0.62, 0.12], [1.0, 0.16, 0.48], [0.12, 0.72, 1.0], [0.62, 0.26, 1.0], [1.0, 0.18, 0.10], [1.0, 0.80, 0.10], [0.20, 1.0, 0.38], [1.0, 0.42, 0.06]];
  const F = [];
  for (let b = 0; b < N_B; b++) {
    const type = b % 4, colr = palette[(b * 3 + 1) % palette.length], col2 = palette[(b * 5 + 2) % palette.length];
    const x = rnd(-90, 90), y = rnd(200, 270), z = rnd(-90, -40), t0 = b * (LOOP / N_B) + rnd(0, 0.4);
    const dirs = [];
    const tilt = rnd(TAU), ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let p = 0; p < N_P; p++) {
      let dx, dy, dz;
      if (type === 1) { const a = p / N_P * TAU; dx = Math.cos(a); dy = 0; dz = Math.sin(a); const y2 = dy * ct - dz * st, z2 = dy * st + dz * ct; dy = y2; dz = z2; }
      else { const u = rnd(-1, 1), a = rnd(TAU), s = Math.sqrt(1 - u * u); dx = s * Math.cos(a); dy = u; dz = s * Math.sin(a); }
      dirs.push([dx, dy, dz, rnd(0.72, 1), rnd(TAU), rnd() < 0.3 ? col2 : colr]);
    }
    F.push({ x, y, z, t0, type, dirs, R: type === 2 ? 40 : rnd(34, 48), g: type === 2 ? 20 : 8, life: type === 2 ? 2.3 : 1.8 });
  }
  const a = im.instanceMatrix.array;
  UPDATERS.push((t) => {
    let k = 0;
    for (const f of F) {
      const age = (((t - f.t0) % LOOP) + LOOP) % LOOP, rise = 0.75, bx = f.x * 0.55, by = 100, bz = -50;
      for (let j = 0; j < N_T; j++) {
        const u = clamp((age - j * 0.035) / rise, 0, 1), e = 1 - Math.pow(1 - u, 2.2);
        const sc = age < rise ? (1.5 - j * 0.14) * (1 - j / N_T) : 0.001;
        setM(a, k, lerp(bx, f.x, e), lerp(by, f.y, e), lerp(bz, f.z, e), 0, 0, 1, Math.max(0.001, sc));
        im.instanceColor.setXYZ(k, 1.6, 1.2, 0.7); k++;
      }
      const ba = age - rise;
      for (const d of f.dirs) {
        if (ba < 0 || ba > f.life) { setM(a, k, 0, -900, 0, 0, 0, 1, 0.001); im.instanceColor.setXYZ(k, 0, 0, 0); k++; continue; }
        const u = ba / f.life, rr = f.R * (1 - Math.exp(-3.4 * ba)) * d[3];
        const tw = 0.78 + 0.22 * Math.sin(ba * 34 + d[4]);
        const br = (1.0 + 1.8 * Math.pow(1 - u, 5)) * tw;
        const sc = 2.4 * (0.35 + 0.65 * (1 - u)) * (u > 0.82 ? Math.max(0.001, (1 - u) / 0.18) : 1);
        setM(a, k, f.x + d[0] * rr, f.y + d[1] * rr - 0.5 * f.g * ba * ba, f.z + d[2] * rr, 0, 0, 1, sc);
        im.instanceColor.setXYZ(k, d[5][0] * br, d[5][1] * br, d[5][2] * br); k++;
      }
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  });
}

STEPS.push({ name: 'waking the park', fn: () => { buildMonorailTrains(); buildSteamTrain(); buildParade(); buildMineTrain(); buildElevator(); buildGuests(); buildBirds(); buildBoats(); buildGondolas(); buildWaterfalls(); buildIslets(); buildBalloons(); buildClouds(); buildFireworks(); } });
