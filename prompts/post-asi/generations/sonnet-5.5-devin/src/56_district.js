/* ======= SELF-BUILDING DISTRICT, TERRACE FARM DETAILS, MASS DRIVER ======= */
/* ---- generic small drone ---- */
const droneVB = (() => { const vb = new VB(9, 5, 9); vb.box(3, 1, 3, 6, 3, 6, V(0xf4f6fa)); vb.box(0, 3, 0, 3, 4, 1, V(0x3a3f4a)); vb.box(6, 3, 0, 9, 4, 1, V(0x3a3f4a)); vb.box(0, 3, 8, 3, 4, 9, V(0x3a3f4a)); vb.box(6, 3, 8, 9, 4, 9, V(0x3a3f4a));
  vb.line(3, 2, 3, 0, 3, 0, V(0x3a3f4a)); vb.line(5, 2, 3, 8, 3, 0, V(0x3a3f4a)); vb.line(3, 2, 5, 0, 3, 8, V(0x3a3f4a)); vb.line(5, 2, 5, 8, 3, 8, V(0x3a3f4a)); vb.set(4, 0, 4, V(0x5fe9ff, 4)); vb.set(4, 2, 5, V(0xff5a3a, 3)); return vb; })();
const droneGeo = meshVB(droneVB, { s: 0.22, px: 4.5, py: 2, pz: 4.5, jit: 0.02 }).solid;
class DroneSet {
  constructor(n) { this.n = n; this.m = new THREE.InstancedMesh(droneGeo, MAT.ceramic, n); this.m.castShadow = true; this.m.frustumCulled = false; world.add(this.m); this.c = new THREE.Matrix4(); this.k = 0; }
  begin() { this.k = 0; }
  add(x, y, z, yaw, sc = 1) { if (this.k >= this.n) return; TMP.e.set(0, yaw, 0); TMP.q.setFromEuler(TMP.e); TMP.v.set(x, y, z); TMP.s.set(sc, sc, sc); this.c.compose(TMP.v, TMP.q, TMP.s); this.m.setMatrixAt(this.k++, this.c); }
  end() { this.m.count = this.k; this.m.instanceMatrix.needsUpdate = true; }
}

/* ------------------------------------------------------ self-building site */
const BUILD = { vox: [], flying: null, placed: null };
function buildSelfBuild() {
  const B = LAY.build, gy = groundY(B.x, B.z);
  const g = new THREE.Group(); g.position.set(B.x, gy, B.z); world.add(g);
  /* ground pad + hazard stripes + containers */
  const vs = 0.5, n = 64, c = 32, vb = new VB(n, 60, n);
  vb.cylY(c, c, 0, 2, 30, V(0xd7d3c8), (x, y, z) => { const d = Math.hypot(x - c, z - c); return d > 28 ? (((x + z) >> 1) % 2 ? V(0xff8a1e) : V(0xf4f0e6)) : V(pickp([0xd7d3c8, 0xcfcabd, 0xdcd8cd], x, y, z)); });
  const colors = [0xe8602e, 0x2e8ee8, 0xf0c030, 0x35b060, 0xf0f0f0];
  for (let k = 0; k < 7; k++) { const a = 2.2 + k * 0.35, x = Math.round(c + Math.cos(a) * 22), z = Math.round(c + Math.sin(a) * 22); vb.box(x - 3, 2, z - 2, x + 3, 5, z + 2, V(colors[k % 5])); if (k % 3 === 0) vb.box(x - 3, 5, z - 2, x + 3, 8, z + 2, V(colors[(k + 2) % 5])); }
  /* gantry towers (lattice) */
  const gantry = (gx, gz, h) => {
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) vb.box(gx + dx, 2, gz + dz, gx + dx + 1, h, gz + dz + 1, V(0xff7a2e));
    for (let y = 6; y < h; y += 6) { for (const [x0, z0, x1, z1] of [[-3, -3, 4, -3], [-3, 3, 4, 3], [-3, -3, -3, 4], [3, -3, 3, 4]]) vb.box(gx + Math.min(x0, x1), y, gz + Math.min(z0, z1), gx + Math.max(x0, x1) + (x0 === x1 ? 1 : 0), y + 1, gz + Math.max(z0, z1) + (z0 === z1 ? 1 : 0), V(0xf6f2e8)); }
    for (let y = 2; y < h - 6; y += 6) { vb.line(gx - 3, y, gz - 3, gx + 3, y + 6, gz - 3, V(0xf6f2e8)); vb.line(gx + 3, y, gz - 3, gx - 3, y + 6, gz - 3, V(0xf6f2e8)); vb.line(gx - 3, y, gz + 3, gx + 3, y + 6, gz + 3, V(0xf6f2e8)); vb.line(gx + 3, y, gz + 3, gx - 3, y + 6, gz + 3, V(0xf6f2e8)); }
    vb.box(gx - 3, h, gz - 3, gx + 4, h + 3, gz + 4, V(0xf6f2e8)); vb.box(gx - 1, h + 3, gz - 1, gx + 2, h + 5, gz + 2, V(0xff7a2e));
  };
  const GT = [[10, 14, 46], [54, 14, 40], [32, 56, 44]];
  GT.forEach(([x, z, h]) => gantry(x, z, h));
  /* fabricator dome */
  const dome = new VB(n, 40, n), dg = new VB(n, 40, n), dx0 = 12, dz0 = 44, R = 11;
  for (let z = 0; z < n; z++) for (let y = 0; y < 30; y++) for (let x = 0; x < n; x++) { const dd = Math.hypot(x + 0.5 - dx0, y + 0.5, z + 0.5 - dz0); if (dd > R || dd <= R - 1.3) continue; const rib = fract(Math.atan2(z - dz0, x - dx0) / (TAU / 12)) < 0.1; if (rib) dome.set(x, y, z, V(0xf6f2e8)); else dg.set(x, y, z, GL(0xdff4ff)); }
  vb.cylY(dx0, dz0, 2, 4, 12.5, V(0xf6f2e8)); vb.ringY(dx0, dz0, 4, 5, 12, 1.2, V(0xff8a1e));
  const o = { s: vs, px: c, py: 0, pz: c, jit: 0.04 };
  g.add(build(vb, Object.assign({ mat: MAT.vox }, o)));
  const dm = build(dome, Object.assign({ mat: MAT.ceramic }, o)); dm.position.y = 2 * vs; g.add(dm);
  const dgm = build(dg, Object.assign({ mat: MAT.glass, glassMat: MAT.glass }, o)); dgm.position.y = 2 * vs; g.add(dgm);
  const domeW = { x: B.x + (dx0 - c) * vs, z: B.z + (dz0 - c) * vs, y: gy + 2 * vs };
  /* glowing printer core inside dome */
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 4, 5) })); core.position.set(domeW.x, domeW.y + 3.2, domeW.z); world.add(core);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) })); arm.position.copy(core.position); world.add(arm);
  const lightB = new THREE.PointLight(0x55ddff, 260, 30, 2); lightB.position.set(domeW.x, domeW.y + 4, domeW.z); world.add(lightB);
  /* the arcology block that builds itself: voxel list */
  const U = 0.8, TX = B.x + (32 - c) * vs * 0 + 3, TZ = B.z - 3;
  const vox = [];
  const add = (i, j, k, col, perm = false) => vox.push({ i, j, k, col, perm });
  const trunkR = j => 2.6 + 1.6 * Math.exp(-j / 4);
  for (let j = 0; j < 44; j++) { const rr = trunkR(j); for (let k = -4; k <= 4; k++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, k); if (d <= rr && (d > rr - 1.6 || j < 3)) add(i, j, k, j % 9 === 8 ? 0xe8b84a : pickp([0xf6f2e8, 0xefe9dc, 0xf3eee3], i, j, k), j < 3); } }
  [[13, 7.2], [23, 6.2], [32, 5.2], [40, 3.6]].forEach(([j0, R0], pi) => {
    for (let k = -8; k <= 8; k++) for (let i = -8; i <= 8; i++) {
      const d = Math.hypot(i, k); if (d > R0 || d < 2.2) continue;
      add(i, j0, k, d > R0 - 1 ? 0xe8b84a : 0xf6f2e8);
      const h = hash3(i, j0, k, 3), col = h < 0.1 ? pickp(BLOSSOM, i, j0, k) : pickp(GARDEN_GREENS, i, j0, k);
      add(i, j0 + 1, k, d > R0 - 0.9 ? 0xffffff : col);
      if (h > 0.9 && d < R0 - 1.5) { add(i, j0 + 2, k, 0x3fae44); if (h > 0.95) add(i, j0 + 3, k, 0x62cc4c); }
    }
  });
  vox.forEach(v => { const jr = v.j / 44; v.ta = v.perm ? -1 : 0.9 + jr * 10.4 + hash3(v.i, v.j, v.k, 1) * 0.7; v.td = 12.9 + (1 - jr) * 1.7 + hash3(v.i, v.j, v.k, 2) * 0.35; v.sp = [domeW.x + (hash3(v.i, v.j, v.k, 3) - 0.5) * 5, domeW.y + 5 + hash3(v.i, v.j, v.k, 4) * 3, domeW.z + (hash3(v.i, v.j, v.k, 5) - 0.5) * 5]; v.lat = (hash3(v.i, v.j, v.k, 6) - 0.5) * 14; v.up = 7 + hash3(v.i, v.j, v.k, 7) * 10; });
  const box = new THREE.BoxGeometry(U * 0.98, U * 0.98, U * 0.98);
  const cap = vox.length;
  const placed = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 }), cap); placed.castShadow = true; placed.receiveShadow = true; placed.frustumCulled = false;
  const fly = new THREE.InstancedMesh(new THREE.BoxGeometry(U * 0.6, U * 0.6, U * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }), cap); fly.frustumCulled = false;
  placed.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); fly.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  world.add(placed); world.add(fly);
  vox.forEach((v, idx) => { const c3 = new THREE.Color(v.col); placed.setColorAt(idx, c3); v.c3 = c3; });
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(), tmpC = new THREE.Color();
  const F = 1.35, F2 = 1.0, flyCols = [new THREE.Color(2.2, 4.5, 5.5), new THREE.Color(5, 3.5, 1.5), new THREE.Color(4, 4, 4)];
  const gwy = gy;
  onTime(t => {
    let np = 0, nf = 0;
    for (const v of vox) {
      const wx = TX + v.i * U, wy = gwy + 0.9 + v.j * U + U / 2, wz = TZ + v.k * U;
      if (v.perm) { P.set(wx, wy, wz); S1.set(1, 1, 1); m4.compose(P, q0, S1); placed.setMatrixAt(np, m4); placed.setColorAt(np, v.c3); np++; continue; }
      const dwell = mod(v.td - v.ta, LOOP);
      const u = mod(t - (v.ta - F), LOOP);
      if (u < F) {   // fly in
        const p = u / F, e = p * p * (3 - 2 * p), ip = 1 - e;
        const mx = (v.sp[0] + wx) / 2 + v.lat, my = Math.max(v.sp[1], wy) + v.up, mz = (v.sp[2] + wz) / 2 - v.lat * 0.3;
        P.set(ip * ip * v.sp[0] + 2 * ip * e * mx + e * e * wx, ip * ip * v.sp[1] + 2 * ip * e * my + e * e * wy, ip * ip * v.sp[2] + 2 * ip * e * mz + e * e * wz);
        const sc = 0.35 + 0.65 * p; S1.set(sc, sc, sc); m4.compose(P, q0, S1); fly.setMatrixAt(nf, m4); fly.setColorAt(nf, flyCols[(v.i + v.j + v.k + 99) % 3]); nf++;
      } else if (u < F + dwell) {  // placed
        const since = u - F, pop = since < 0.22 ? 1 + 0.22 * Math.sin(Math.PI * since / 0.22) : 1;
        P.set(wx, wy, wz); S1.set(pop, pop, pop); m4.compose(P, q0, S1); placed.setMatrixAt(np, m4); placed.setColorAt(np, v.c3); np++;
      } else if (u < F + dwell + F2) { // fly out
        const p = (u - F - dwell) / F2, e = p * p * (3 - 2 * p), ip = 1 - e;
        const mx = (v.sp[0] + wx) / 2 - v.lat, my = Math.max(v.sp[1], wy) + v.up * 0.8, mz = (v.sp[2] + wz) / 2 + v.lat * 0.3;
        P.set(ip * ip * wx + 2 * ip * e * mx + e * e * v.sp[0], ip * ip * wy + 2 * ip * e * my + e * e * v.sp[1], ip * ip * wz + 2 * ip * e * mz + e * e * v.sp[2]);
        const sc = 1 - 0.6 * p; S1.set(sc, sc, sc); m4.compose(P, q0, S1); fly.setMatrixAt(nf, m4); fly.setColorAt(nf, flyCols[(v.i + v.j + v.k + 99) % 3]); nf++;
      }
    }
    placed.count = np; fly.count = nf; placed.instanceMatrix.needsUpdate = fly.instanceMatrix.needsUpdate = true; placed.instanceColor.needsUpdate = fly.instanceColor.needsUpdate = true;
    core.rotation.y = TAU * 2 * ph(t); core.rotation.x = 0.5; core.scale.setScalar(1 + 0.12 * sinT(t, 4));
    arm.rotation.y = TAU * 3 * ph(t); lightB.intensity = 220 + 70 * sinT(t, 4);
  });
  /* gantry booms with dangling blocks */
  const booms = [];
  GT.forEach(([x, z, h], gi) => {
    const grp = new THREE.Group(); grp.position.set(B.x + (x + 0.5 - c) * vs, gy + (h + 4) * vs, B.z + (z + 0.5 - c) * vs); world.add(grp);
    const bv = new VB(40, 4, 6); bv.box(0, 0, 1, 40, 2, 5, V(0xff7a2e)); bv.box(0, 2, 2, 40, 3, 4, V(0xf6f2e8)); bv.box(0, 0, 0, 9, 3, 6, V(0x8a8f98));
    const bm = build(bv, { s: vs, px: 10, py: 0, pz: 3, mat: MAT.vox, jit: 0.03 }); grp.add(bm);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 4), new THREE.MeshBasicMaterial({ color: 0x222222 })); world.add(cab);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 2.2), new THREE.MeshStandardMaterial({ color: gi === 1 ? 0x35b060 : 0xf6f2e8, roughness: 0.5 })); blk.castShadow = true; world.add(blk);
    booms.push({ grp, cab, blk, gi, h, bm });
  });
  onTime(t => {
    for (const b of booms) {
      const a = 0.9 * sinT(t, 1, b.gi * 0.27) + b.gi * 1.7 + 0.6; b.grp.rotation.y = a;
      const L = 13, tipx = b.grp.position.x + Math.cos(a) * L, tipz = b.grp.position.z - Math.sin(a) * L;
      const drop = 7 + 4 * sinT(t, 2, b.gi * 0.33), ty = b.grp.position.y + 0.8;
      b.cab.scale.set(1, drop, 1); b.cab.position.set(tipx, ty - drop / 2, tipz); b.blk.position.set(tipx, ty - drop - 0.7, tipz); b.blk.rotation.y = a;
    }
  });
  /* drones shuttling cubes dome <-> tower */
  const drones = new DroneSet(18);
  const cubeM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 4, 5) }), 18); cubeM.frustumCulled = false; world.add(cubeM);
  onTime(t => {
    drones.begin(); let nc = 0;
    for (let k = 0; k < 18; k++) {
      const p = fract(2 * t / LOOP + k / 18), out = p < 0.5, e = out ? p * 2 : (p - 0.5) * 2;
      const a = out ? [domeW.x, domeW.y + 6, domeW.z] : [TX + 3 * Math.cos(k), gy + 6 + (k % 6) * 4.5, TZ + 3 * Math.sin(k)], b2 = out ? [TX + 3 * Math.cos(k), gy + 6 + (k % 6) * 4.5, TZ + 3 * Math.sin(k)] : [domeW.x, domeW.y + 6, domeW.z];
      const s = e * e * (3 - 2 * e);
      const x = lerp(a[0], b2[0], s), z = lerp(a[2], b2[2], s), y = lerp(a[1], b2[1], s) + 3.5 * Math.sin(Math.PI * s) + 1.2 * Math.sin(TAU * (3 * t / LOOP + k * 0.1));
      drones.add(x, y, z, Math.atan2(b2[0] - a[0], b2[2] - a[2]));
      if (out) { TMP.v.set(x, y - 0.75, z); TMP.m.makeTranslation(x, y - 0.75, z); cubeM.setMatrixAt(nc++, TMP.m); }
    }
    cubeM.count = nc; cubeM.instanceMatrix.needsUpdate = true; drones.end();
  });
  /* workers */
  for (let k = 0; k < 9; k++) { const a = k * 0.7, x = B.x + Math.cos(a) * 10, z = B.z + Math.sin(a) * 10 + 2; addAgent(stroll([[x, z], [x + 4 * Math.cos(a + 2), z + 4 * Math.sin(a + 2)]], k * 0.19, gy + 1.0, 1, true, k % 3 === 0)); }
  for (let k = 0; k < 4; k++) addAgent(still(B.x - 9 + k * 2.2, B.z + 10, Math.PI * 0.8, k % 2 ? 2 : 0, gy + 1.0, 0, k * 0.3), false, [lin3(0xffd21a), lin3(0x2c3a5a), lin3(pick(pr, SKINS))]);
  BEAM_TARGETS.push({ x: TX, y: gy + 16, z: TZ });
}

/* ------------------------------------------------------- terrace farm details */
function buildFarms() {
  const F = LAY.farms;
  const cells = [];
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) { const i = ci(gx, gz); if (SURF[i] !== S.FARM) continue; const h = HT[i]; let ok = true; for (let k = 1; k < 7 && ok; k++) if (!inGrid(gx + k, gz) || HT[ci(gx + k, gz)] !== h || SURF[ci(gx + k, gz)] !== S.FARM) ok = false; if (ok) cells.push([gx - OX, gz - OZ, h]); }
  console.log('farm cells', cells.length);
  if (!cells.length) { BEAM_TARGETS.push({ x: F.x, y: groundY(F.x, F.z) + 4, z: F.z }); return; }
  const r = rng(404); const used = [];
  for (let k = 0; k < 14; k++) {
    const [x, z, h] = cells[Math.floor(r() * cells.length)];
    addAgent(stroll([[x + 0.5, z + 0.5], [x + 6, z + 0.5]], r(), h + 0.05, 1, true));
  }
  /* greenhouses */
  let placedG = 0;
  for (let tries = 0; tries < 400 && placedG < 4; tries++) {
    const [x, z, h] = cells[Math.floor(r() * cells.length)]; if (used.some(u => Math.hypot(u[0] - x, u[1] - z) < 14)) continue;
    let flat = true; for (let dz = -2; dz <= 3 && flat; dz++) for (let dx = 0; dx <= 7 && flat; dx++) { const gx = wx2g(x + dx), gz = wz2g(z + dz); if (!inGrid(gx, gz) || HT[ci(gx, gz)] !== h) flat = false; }
    if (!flat) continue; used.push([x, z]);
    const vb = new VB(20, 12, 14); vb.box(0, 0, 0, 20, 1, 14, V(0xe8e2d2)); vb.box(1, 1, 1, 19, 9, 13, GL(0xdcf2ff)); vb.shellBox(1, 1, 1, 19, 9, 13, V(0xffffff));
    for (let i = 3; i < 17; i += 2) for (let j = 3; j < 12; j += 3) vb.box(i, 1, j, i + 1, 3, j + 1, V(pickp([0x4fc050, 0x68d24c, 0xe8e030, 0xff6a8a], i, j, 1)));
    const gr = build(vb, { s: 0.5, px: 0, py: 0, pz: 0, mat: MAT.ceramic, jit: 0.03 }); gr.position.set(x + 0.5, h, z - 0.5); world.add(gr); placedG++;
  }
  BEAM_TARGETS.push({ x: F.x, y: groundY(F.x, F.z) + 4, z: F.z });
}

/* ------------------------------------------------------------ mass driver */
const DRIVER = { path: null, Lr: 0, v1: 0, tau1: 3.0 };
function buildDriver() {
  /* rail follows the east rim of the arm, then lifts off the tip */
  const pts = [];
  const rimX = z => { for (let x = 175; x > 100; x -= 0.5) if (isLand(x, z) && SD[ci(wx2g(x), wz2g(z))] < -5) return x; return 140; };
  for (const z of [22, 30, 38, 46]) pts.push([rimX(z) - 2, 0, z]);
  const last = pts[pts.length - 1];
  pts.forEach(p => { p[1] = Math.max(groundMax(p[0], p[2], 1), 6) + 3.5; });
  const dirOut = new THREE.Vector3(0.62, 0, 0.78).normalize();
  const tip = [last[0] + dirOut.x * 14, pts[pts.length - 1][1] + 5, last[2] + dirOut.z * 14];
  const a1 = [tip[0] + dirOut.x * 18, tip[1] + 11, tip[2] + dirOut.z * 18], a2 = [a1[0] + dirOut.x * 20, a1[1] + 17, a1[2] + dirOut.z * 20];
  const ctrl = [...pts, tip, a1, a2];
  const c = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const len = c.getLength(); DRIVER.curve = c; DRIVER.len = len; DRIVER.Lr = len;
  DRIVER.v1 = 2 * len / DRIVER.tau1;
  const N = Math.round(len / 0.5), sp = c.getSpacedPoints(N);
  /* voxel rail */
  const mn = new THREE.Vector3(1e9, 1e9, 1e9), mx = new THREE.Vector3(-1e9, -1e9, -1e9); sp.forEach(p => { mn.min(p); mx.max(p); });
  const vs = 0.5, pad = 12, ox = mn.x - pad, oy = Math.min(mn.y, 0) - 12, oz = mn.z - pad;
  const sx = Math.ceil((mx.x - ox + pad) / vs), sy = Math.ceil((mx.y - oy + pad) / vs), sz = Math.ceil((mx.z - oz + pad) / vs);
  const vb = new VB(sx, sy, sz), gl = new VB(sx, sy, sz);
  const vx = p => [(p.x - ox) / vs, (p.y - oy) / vs, (p.z - oz) / vs];
  for (let i = 0; i <= N; i++) {
    const p = sp[i], q = sp[Math.min(N, i + 1)], pp = sp[Math.max(0, i - 1)]; const tx = q.x - pp.x, tz = q.z - pp.z, tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    const [x, y, z] = vx(p);
    for (let w = -4; w <= 4; w++) { const X = x + nx * w, Z = z + nz * w; vb.set(X, y - 1, Z, V(0xf4f6fa)); vb.set(X, y, Z, V(Math.abs(w) >= 3 ? 0x2a2f3a : 0xe4e8ee)); }
    for (const w of [-2, 2]) gl.set(x + nx * w, y + 1, z + nz * w, V(0x4fd0ff));
    for (const w of [-4, 4]) vb.set(x + nx * w, y + 1, z + nz * w, V(0xf4f6fa));
    if (i % 16 === 0 && p.y > 8) { /* support pylon down to ground */
      const gyy = groundMax(p.x, p.z, 1); const bottom = gyy;
      if (gyy > -900 && p.y - bottom < 60) for (let yy = (bottom - oy) / vs; yy < y - 1; yy++) { vb.set(x, yy, z, V(0xf4f6fa)); vb.set(x + 1, yy, z, V(0xf4f6fa)); vb.set(x, yy, z + 1, V(0xf4f6fa)); vb.set(x + 1, yy, z + 1, V(0xe8b84a)); }
    }
  }
  const o = { s: vs, px: 0, py: 0, pz: 0, jit: 0.03 };
  const rg = build(vb, Object.assign({ mat: MAT.ceramic }, o)); rg.position.set(ox, oy, oz); world.add(rg);
  const gm = meshVB(gl, Object.assign({}, o, { ao: false, jit: 0 })).solid; const glm = new THREE.Mesh(gm, glowBasic(3.5)); glm.position.copy(rg.position); world.add(glm);
  /* big stay pylon + cables at the tip */
  const pylon = new VB(14, 70, 14); pylon.cylY(7, 7, 0, 60, 2.2, V(0xf4f6fa)); pylon.cylY(7, 7, 58, 66, 1.2, V(0xe8b84a)); pylon.cylY(7, 7, 0, 5, 5, V(0xe8e4d8));
  const pg = build(pylon, { s: 0.5, px: 7, py: 0, pz: 7, mat: MAT.ceramic }); pg.position.set(last[0] - 2, groundMax(last[0] - 2, last[2], 2) - 1, last[2]); world.add(pg);
  const cabP = []; const top = new THREE.Vector3(pg.position.x + 2, pg.position.y + 30, pg.position.z);
  for (let k = 0; k < 7; k++) { const p = c.getPointAt(0.60 + k * 0.055); cabP.push(top.x, top.y, top.z, p.x, p.y, p.z); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cabP, 3)); world.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0xf4f6fa })));
  /* coils */
  const coilN = 28, coils = new THREE.InstancedMesh(new THREE.TorusGeometry(2.3, 0.28, 6, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }), coilN); coils.frustumCulled = false; world.add(coils);
  coils.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(coilN * 3), 3);
  const coilS = [], up = new THREE.Vector3(0, 0, 1);
  for (let k = 0; k < coilN; k++) { const u = 0.03 + 0.62 * k / (coilN - 1), p = c.getPointAt(u), tg = c.getTangentAt(u); const m = new THREE.Matrix4(); const qq = new THREE.Quaternion().setFromUnitVectors(up, tg); m.compose(new THREE.Vector3(p.x, p.y + 1.2, p.z), qq, new THREE.Vector3(1, 1, 1)); coils.setMatrixAt(k, m); coilS.push(u * len); }
  /* capsules */
  const cv = new VB(10, 6, 6); cv.ell(4.5, 2.5, 2.5, 4.5, 2.4, 2.4, V(0xffffff)); cv.set(9, 2, 2, V(0x7fe9ff, 5)); cv.box(3, 4, 2, 6, 5, 3, V(0xe8b84a));
  const capGeo = meshVB(cv, { s: 0.34, px: 4.5, py: 2.5, pz: 2.5, jit: 0.02 }).solid;
  const capM = new THREE.InstancedMesh(capGeo, MAT.ceramic, 4); capM.castShadow = true; capM.frustumCulled = false; world.add(capM);
  const trail = new Soft(4 * 40, { add: true, order: 8 }), flash = new Soft(2, { add: true, order: 8 });
  const dirEnd = c.getTangentAt(1).clone(), endP = c.getPointAt(1);
  const posAt = tau => {                // distance along rail / free flight
    const tau1 = DRIVER.tau1, a = 2 * len / (tau1 * tau1);
    if (tau <= tau1) { const s = 0.5 * a * tau * tau; const u = clamp(s / len, 0, 1); return { p: c.getPointAt(u), tg: c.getTangentAt(u), s }; }
    const dt = tau - tau1, v = DRIVER.v1; const p = endP.clone().addScaledVector(dirEnd, v * dt); p.y += 4 * dt * dt * 0.3; return { p, tg: dirEnd, s: len + v * dt };
  };
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0);
  const coilCol = new THREE.Color();
  onTime(t => {
    let nCap = 0, tn = 0; const caps = [];
    for (let k = 0; k < 4; k++) {
      const age = mod(t, 2) + 2 * k - 0 + (k === 3 ? 0 : 0); if (age > 7.2) continue;
      const { p, tg } = posAt(age); const fade = 1 - smooth(5.8, 7.2, age);
      qq.setFromUnitVectors(ax, tg); m4.compose(p, qq, new THREE.Vector3(fade, fade, fade)); capM.setMatrixAt(nCap++, m4); caps.push(age);
      for (let j = 0; j < 40; j++) {
        const a2 = age - j * 0.012; if (a2 < 0) { trail.set(tn++, 0, -999, 0, 0, 0); continue; }
        const q2 = posAt(a2).p, f = 1 - j / 40; trail.set(tn++, q2.x, q2.y, q2.z, (2.8 * f + 0.4) * fade, 0.9 * Math.pow(f, 1.1) * fade, 0.7, 0.95, 1.0);
      }
    }
    for (; tn < 160; tn++) trail.set(tn, 0, -999, 0, 0, 0);
    capM.count = nCap; capM.instanceMatrix.needsUpdate = true; trail.upload();
    const fa = mod(t, 2) / 2; flash.set(0, endP.x, endP.y, endP.z, 12 * Math.pow(Math.max(0, 1 - Math.abs(mod(t - DRIVER.tau1, 2) - 0.0) * 4), 2) + 0.01, 0.9, 0.7, 0.95, 1); flash.set(1, 0, -999, 0, 0, 0); flash.upload();
    for (let k = 0; k < coilN; k++) {
      let gl2 = 0.35 + 0.1 * Math.sin(TAU * (k * 0.5 - t * 2));
      for (const ag of caps) { const s = 0.5 * (2 * len / (DRIVER.tau1 ** 2)) * ag * ag; if (ag < DRIVER.tau1) gl2 += 3.5 * Math.exp(-Math.pow((s - coilS[k]) / 5.5, 2)); }
      coilCol.setRGB(0.7 * gl2 * 2, 0.9 * gl2 * 2, 1.0 * gl2 * 2); coils.setColorAt(k, coilCol);
    }
    coils.instanceColor.needsUpdate = true;
  });
  BEAM_TARGETS.push({ x: pts[1][0], y: pts[1][1], z: pts[1][2] });
}
