/* ===================== maglev, boats, drones, airship, flyers, swarm ===================== */
/* ------------------------------------------------------------------ maglev */
const MAGLEV = { path: null, L: 0 };
function buildMaglev() {
  const inset = 16, raw = [];
  const frame = u => { const sp = SPINE[clamp(Math.round((u + 1) / 2 * 220), 0, 220)], tx = 142, tz = 128 * sp.u, tl = Math.hypot(tx, tz); return { sp, nx: -tz / tl, nz: tx / tl, tx: tx / tl, tz: tz / tl }; };
  const place = (sp, nx, nz, side, r) => [sp.x + nx * side * r, sp.z + nz * side * r];
  const fixIn = (p, sp) => { let x = p[0], z = p[1]; for (let k = 0; k < 14; k++) { const gx = wx2g(x), gz = wz2g(z); if (!inGrid(gx, gz) || SD[ci(gx, gz)] > -inset + 2) { x += (sp.x - x) * 0.07; z += (sp.z - z) * 0.07; } else break; } return [x, z]; };
  for (let u = -0.9; u <= 0.9001; u += 0.06) { const f = frame(u); raw.push(fixIn(place(f.sp, f.nx, f.nz, -1, f.sp.r - inset), f.sp)); }
  { const f = frame(1), r = f.sp.r - inset + 2; raw.push(fixIn([f.sp.x + f.tx * r * 0.95 - f.nx * 0 , f.sp.z + f.tz * r * 0.95], f.sp)); }
  for (let u = 0.9; u >= -0.9001; u -= 0.06) { const f = frame(u); raw.push(fixIn(place(f.sp, f.nx, f.nz, 1, f.sp.r - inset), f.sp)); }
  { const f = frame(-1), r = f.sp.r - inset + 2; raw.push(fixIn([f.sp.x - f.tx * r * 0.95, f.sp.z - f.tz * r * 0.95], f.sp)); }
  const base = sampleCurve(raw.map(p => [p[0], 0, p[1]]), true, 1.0);
  const P = base.pts.slice(0, -1), n = P.length; MAGLEV.L = n;
  const th = P.map(p => { let m = -999; for (let dz = -3; dz <= 3; dz += 1.5) for (let dx = -3; dx <= 3; dx += 1.5) m = Math.max(m, groundY(p.x + dx, p.z + dz)); return m < -900 ? 6 : m; });
  const win = (arr, w, f) => arr.map((_, i) => { let r = -1e9, s = 0, c = 0; if (f === 'max') { for (let k = -w; k <= w; k++) r = Math.max(r, arr[mod(i + k, n)]); return r; } for (let k = -w; k <= w; k++) { s += arr[mod(i + k, n)]; c++; } return s / c; });
  let hy = win(th, 5, 'max'); hy = win(hy, 9, 'avg'); hy = win(hy, 9, 'avg'); hy = hy.map(h => h + 4.6);
  const pts = P.map((p, i) => ({ x: p.x, y: hy[i], z: p.z }));
  MAGLEV.pts = pts;
  const tang = i => { const a = pts[mod(i - 2, n)], b = pts[mod(i + 2, n)]; const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, dy: (b.y - a.y) / Math.max(1e-3, Math.hypot(b.x - a.x, b.z - a.z)) }; };
  /* ribbon */
  const pos = [], col = [], idx = []; let vn = 0;
  const strip = (rows) => { // rows: [[lat, dy, color]]
    for (let i = 0; i < n; i++) { const p = pts[i], t = tang(i), nx = -t.z, nz = t.x; for (const [lat, dy, c] of rows) { pos.push(p.x + nx * lat, p.y + dy, p.z + nz * lat); col.push(c[0], c[1], c[2]); } }
    const R = rows.length;
    for (let i = 0; i < n; i++) { const a = vn + i * R, b = vn + ((i + 1) % n) * R; for (let r = 0; r < R - 1; r++) idx.push(a + r, b + r, a + r + 1, a + r + 1, b + r, b + r + 1); }
    vn += n * R;
  };
  const W = HEX(0xdfe6ee), D = HEX(0xb7c2cf), Sd = HEX(0x8896a6);
  strip([[-3.3, -0.5, Sd], [-3.3, 0, W], [3.3, 0, W], [3.3, -0.5, Sd]]);
  strip([[-3.3, 0.0, D], [-3.0, 0.16, W], [3.0, 0.16, W], [3.3, 0.0, D]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const trackM = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide, flatShading: true })); trackM.castShadow = true; trackM.receiveShadow = true; trackM.frustumCulled = false; world.add(trackM);
  /* glowing rails */
  const gpos = [], gidx = []; let gv = 0;
  for (const lat of [-2.0, 2.0]) { for (let i = 0; i < n; i++) { const p = pts[i], t = tang(i), nx = -t.z, nz = t.x; for (const w of [-0.16, 0.16]) gpos.push(p.x + nx * (lat + w), p.y + 0.22, p.z + nz * (lat + w)); } for (let i = 0; i < n; i++) { const a = gv + i * 2, b = gv + ((i + 1) % n) * 2; gidx.push(a, b, a + 1, a + 1, b, b + 1); } gv += n * 2; }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gpos, 3)); gg.setIndex(gidx);
  const railM = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 3.2, 4), side: THREE.DoubleSide })); railM.frustumCulled = false; world.add(railM);
  /* levitation nodes */
  const nodeStep = 8, nodeN = Math.floor(n / nodeStep);
  const nodes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), nodeN * 2); nodes.frustumCulled = false; world.add(nodes);
  nodes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nodeN * 2 * 3), 3);
  const m4 = new THREE.Matrix4(), cc = new THREE.Color();
  for (let k = 0; k < nodeN; k++) for (let s = 0; s < 2; s++) { const i = k * nodeStep, p = pts[i], t = tang(i); m4.makeTranslation(p.x - t.z * (s ? 2 : -2), p.y - 1.9, p.z + t.x * (s ? 2 : -2)); nodes.setMatrixAt(k * 2 + s, m4); }
  onTime(t => { for (let k = 0; k < nodeN; k++) for (let s = 0; s < 2; s++) { const v = 0.5 + 0.5 * Math.sin(TAU * (k * 0.11 * (s ? 1 : -1) - 3 * t / LOOP)); cc.setRGB(0.6 + 1.6 * v, 1.6 + 2.6 * v, 2.0 + 3.0 * v); nodes.setColorAt(k * 2 + s, cc); } nodes.instanceColor.needsUpdate = true; });
  /* train cars */
  const carVB = (nose) => {
    const L = 38, vb = new VB(L + 4, 16, 16), cz = 8;
    for (let x = 0; x < L; x++) for (let y = 0; y < 13; y++) for (let z = 0; z < 13; z++) {
      let dxn = x < 6 && nose === 1 ? (6 - x) : (x > L - 7 && nose === 2 ? x - (L - 7) : 0);
      const dz = z + 0.5 - 6.5, yy = y + 0.5, ry = 6.2 - dxn * 0.65, rz = 6.4 - dxn * 0.75;
      if (ry <= 0.5 || rz <= 0.5) continue;
      const ey = Math.pow(Math.abs(yy - 6.5) / ry, 3), ez = Math.pow(Math.abs(dz) / rz, 3);
      if (ey + ez > 1) continue;
      let c = 0xf6f8fb;
      if (y >= 5 && y <= 9 && Math.abs(dz) > 4.0 && x > 2 && x < L - 3) { c = (x % 5 === 0) ? 0xe8edf3 : 0x3f6fa8; vb.set(x, y + 1, z + 1, V(c, c === 0x3f6fa8 ? 1 : 0)); continue; }
      if (y <= 2) c = 0xc9d2dc; if (y >= 11) c = 0xe4eaf0; if (y === 3 && Math.abs(dz) > 4) c = 0x4fd0ff;
      vb.set(x, y + 1, z + 1, V(c, y === 3 && Math.abs(dz) > 4 ? 3 : 0));
    }
    return meshVB(vb, { s: 0.26, px: L / 2, py: 1, pz: 7.5, jit: 0.015 }).solid;
  };
  const geos = { head: carVB(1), mid: carVB(0), tail: carVB(2) };
  const makeTrain = (dirn, lat) => {
    const cars = [geos.head, geos.mid, geos.mid, geos.mid, geos.mid, geos.tail].map(gg2 => { const m = new THREE.Mesh(gg2, MAT.ceramic); m.castShadow = true; m.receiveShadow = true; world.add(m); return m; });
    return { cars, dirn, lat };
  };
  const trains = [makeTrain(1, 2.0), makeTrain(-1, -2.0)];
  const sample = s => { s = mod(s, n); const i = Math.floor(s), f = s - i, a = pts[i], b = pts[(i + 1) % n]; return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: lerp(a.z, b.z, f) }; };
  onTime(t => {
    trains.forEach((tr, ti) => {
      const head = n * (tr.dirn * t / LOOP + (ti ? 0.5 : 0.1));
      tr.cars.forEach((m, i) => {
        const s = head - tr.dirn * i * 10.0, p = sample(s), q = sample(s + 2), r2 = sample(s - 2);
        const dx = q.x - r2.x, dz = q.z - r2.z, dy = q.y - r2.y, hl = Math.hypot(dx, dz) || 1;
        const lx = -dz / hl, lz = dx / hl;
        m.position.set(p.x + lx * tr.lat, p.y + 0.55, p.z + lz * tr.lat);
        m.rotation.order = 'YZX'; m.rotation.y = Math.atan2(-dz, dx) + (tr.dirn < 0 ? Math.PI : 0); m.rotation.z = Math.atan2(dy, hl) * tr.dirn; m.rotation.x = 0;
      });
    });
  });
}

/* ------------------------------------------------------------------- boats */
function sailVB(kind) {
  const vb = new VB(40, 30, 12), c = 6;
  const hull = (L, h, col, wc) => { for (let x = 0; x < L; x++) { const f = x < 4 ? x / 4 : x > L - 5 ? (L - x) / 5 : 1, w = Math.max(1, Math.round(5 * f)); for (let y = 0; y < h; y++) for (let z = c - w; z < c + w; z++) vb.set(x + 2, y, z, V(y === h - 1 ? 0xf0e0c0 : (y < 1 ? 0xd8402e : col))); } };
  if (kind === 'sail') {
    hull(24, 3, 0xf4f6fa); vb.box(8, 3, c - 1, 16, 4, c + 1, V(0xe8b84a));
    vb.box(12, 3, c, 13, 28, c + 1, V(0xf0e0c0));
    for (let y = 4; y < 27; y++) { const w = Math.round((27 - y) * 0.4); for (let x = 0; x < w; x++) vb.set(11 - x, y, c, V(0xffffff)); }
    for (let y = 4; y < 22; y++) { const w = Math.round((22 - y) * 0.33); for (let x = 0; x < w; x++) vb.set(14 + x, y, c + 1, V(y > 12 ? 0xff7a5a : 0xfff4e0)); }
  } else {
    hull(36, 4, 0xf6f8fb); vb.box(10, 4, c - 4, 30, 8, c + 4, V(0xf6f8fb)); vb.box(10, 5, c - 4, 30, 7, c + 4, GL(0x9fd8ff)); vb.box(9, 8, c - 5, 31, 9, c + 5, V(0x35b9a8)); vb.box(18, 9, c - 1, 22, 11, c + 1, V(0xe8b84a));
    for (let x = 12; x < 30; x += 3) vb.set(x, 6, c - 4, V(0xffd890, 2));
  }
  return meshVB(vb, { s: 0.24, px: kind === 'sail' ? 14 : 20, py: 0, pz: c, jit: 0.03 });
}
function waterAt(x, z) { return LAGOON_Y; }
function setupBoats() {
  const sail = sailVB('sail'), ferry = sailVB('ferry');
  const mk = (res, mat = MAT.ceramic) => { const g = new THREE.Group(); if (res.solid) { const m = new THREE.Mesh(res.solid, mat); m.castShadow = true; g.add(m); } if (res.glass) { const m = new THREE.Mesh(res.glass, MAT.glass); m.renderOrder = 5; g.add(m); } world.add(g); return g; };
  const boats = [];
  [[-42, 22, 3.4, 0.0], [4, 26, 3.4, 0.35], [46, 20, 3.0, 0.7]].forEach(([cx, rx, rz, ph0]) => { const g = mk(sail), z0 = 33.2; boats.push({ g, fn: t => { const a = TAU * (t / LOOP + ph0), x = cx + Math.cos(a) * rx, z = z0 + Math.sin(a) * rz; return [x, LAGOON_Y + 0.12, z, Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx), 0.12 * Math.sin(a)]; } }); });
  [[0, 33.5, 26, 0.0], [10, 37, 24, 0.5]].forEach(([cx, z0, A, ph0], k) => { const g = mk(ferry); boats.push({ g, fn: t => { const a = TAU * (t / LOOP + ph0), x = cx + A * Math.sin(a), v = Math.cos(a), dirn = smoothTurn(v, 6); return [x, LAGOON_Y + 0.1, z0 + 0.6 * Math.sin(a * 2), Math.PI * dirn, 0.02 * Math.sin(TAU * (3 * t / LOOP))]; } }); });
  /* river craft following the river paths */
  const riverBoat = (rid, i0, A, ph0, kind) => {
    const R = RIVERS[rid].path, g = mk(kind === 'f' ? ferry : sail), c0 = i0;
    boats.push({ g, fn: t => { const a = TAU * (t / LOOP + ph0), i = Math.round(clamp(c0 + A * Math.sin(a), 4, R.length - 5)), p = R[i], q = R[i + 3], r = R[i - 3], v = Math.cos(a), dirn = smoothTurn(v, 6); const dx = q.x - r.x, dz = q.z - r.z; return [p.x, p.yw + 0.1, p.z, Math.atan2(-dz, dx) + Math.PI * dirn, 0.05 * Math.sin(a * 3)]; } });
  };
  riverBoat(3, 150, 70, 0.0, 's'); riverBoat(3, 300, 80, 0.4, 'f'); riverBoat(1, 120, 60, 0.7, 's'); riverBoat(0, 300, 120, 0.2, 's');
  onTime(t => { for (const b of boats) { const r = b.fn(t); b.g.position.set(r[0], r[1], r[2]); b.g.rotation.set(0, r[3], r[4] || 0, 'YXZ'); } });
  /* a few people at the beach with umbrellas + swimmers */
  for (let k = 0; k < 16; k++) { const x = -52 + k * 7 + hash3(k, 1, 1, 1) * 3, z = 27 + hash3(k, 2, 2, 2) * 2.4; const y = gY(x, z); if (y > 0) addAgent(still(x, z, 0.4 + k, k % 2 ? 2 : 0, y + 0.05, 0.05, k * 0.3)); }
  for (let k = 0; k < 14; k++) { const x = -50 + k * 7.2 + hash3(k, 4, 4, 4) * 4, z = 31 + hash3(k, 5, 5, 5) * 5; addAgent(t => { const b = Math.abs(Math.sin(TAU * (2 * t / LOOP + k * 0.19))); return [x + 0.6 * Math.sin(TAU * (t / LOOP + k * 0.1)), LAGOON_Y - 1.9 + 0.35 * b, z, k, k % 3 === 0 ? 2 : 0, 1]; }); }
  /* umbrellas */
  const uv = new VB(12, 12, 12); uv.cylY(6, 6, 0, 10, 0.5, V(0xf4f1ea));   uv.cylY(6, 6, 9, 11, 5.5, V(0xffffff), (x, y, z) => V(Math.floor(Math.atan2(z - 6, x - 6) / (TAU / 8) + 8) % 2 ? 0xff5a5a : 0xffffff));
  const ug = meshVB(uv, { s: 0.28, px: 6, py: 0, pz: 6, jit: 0.02 }).solid;
  const um = new THREE.InstancedMesh(ug, MAT.vox, 10); um.castShadow = true; um.frustumCulled = false; world.add(um);
  for (let k = 0; k < 10; k++) { const x = -48 + k * 11 + hash3(k, 7, 7, 7) * 3, z = 25.2 + hash3(k, 8, 8, 8); const m4 = new THREE.Matrix4(); m4.makeTranslation(x, Math.max(gY(x, z), 1) + 0.05, z); um.setMatrixAt(k, m4); }
}

/* ---------------------------------------------------- delivery drones + craft */
function setupDrones() {
  const routes = [
    [[54, 5], [76, -6], [100, 0], [118, 22], [96, 18], [70, 14]],
    [[-72, -10], [-96, 0], [-122, 18], [-110, 34], [-80, 25], [-60, 8]],
    [[-27, -5], [0, 8], [24, 1], [54, 5], [30, 22], [-10, 20]],
    [[-100, 20], [-60, 30], [-20, 30], [20, 30], [60, 28], [100, 30], [60, 42], [-20, 42]],
  ];
  const curves = routes.map(r => sampleCurve(r.map(p => [p[0], 0, p[1]]), true, 2));
  const drones = new DroneSet(60), pk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 60); pk.frustumCulled = false; pk.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(60 * 3), 3); world.add(pk);
  const cols = [0xff5a5a, 0xffb22e, 0x2fb5ff, 0x55d36b, 0xb06bff]; const cc = new THREE.Color();
  curves.forEach((c, ci2) => c.hy = c.pts.map(p => Math.max(groundMax(p.x, p.z, 2), 4) + 9 + 2.5 * ci2));
  curves.forEach(c => { const n = c.pts.length; c.hys = c.hy.map((_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += c.hy[mod(i + k, n)]; return s / 13; }); });
  const per = 9; let kk = 0;
  onTime(t => {
    drones.begin(); let ip = 0;
    curves.forEach((c, ci2) => {
      const n = c.pts.length - 1;
      for (let k = 0; k < per; k++) {
        const u = fract(k / per + (ci2 % 2 ? -1 : 1) * t / LOOP * 1 + ci2 * 0.13) , f = u * n, i = Math.floor(f), fr = f - i, a = c.pts[i % n], b = c.pts[(i + 1) % n];
        const x = lerp(a.x, b.x, fr), z = lerp(a.z, b.z, fr), y = lerp(c.hys[i % n], c.hys[(i + 1) % n], fr) + 0.5 * Math.sin(TAU * (4 * t / LOOP + k));
        const sgn = ci2 % 2 ? -1 : 1; drones.add(x, y, z, Math.atan2((b.x - a.x) * sgn, (b.z - a.z) * sgn));
        if (k % 2 === 0) { TMP.m.makeTranslation(x, y - 0.85, z); pk.setMatrixAt(ip, TMP.m); cc.setHex(cols[(k + ci2) % 5]); pk.setColorAt(ip, cc); ip++; }
      }
    });
    pk.count = ip; pk.instanceMatrix.needsUpdate = true; pk.instanceColor.needsUpdate = true; drones.end();
  });
}
function airshipVB() {
  const vb = new VB(110, 40, 40), cx = 55, cy = 20, cz = 20, L = 52, R = 14;
  vb.fill((x, y, z) => { const dx = (x - cx) / L, dy = (y - cy) / R, dz = (z - cz) / R; const d = dx * dx + dy * dy + dz * dz; if (d > 1) return 0; const s = (x - cx) / L; let c = 0xf7f6f2; if (Math.abs(dy) < 0.12 && true) c = 0xe8b84a; if (Math.abs(Math.abs(s) - 0.55) < 0.025) c = 0xe8b84a; if (dy < -0.62) c = 0xd9dee6; return V(c); });
  vb.box(cx - 15, cy - R - 3, cz - 3, cx + 12, cy - R + 1, cz + 3, V(0xf2f2f2)); vb.box(cx - 13, cy - R - 2, cz - 3, cx + 10, cy - R - 1, cz - 2, V(0x4aa8e8, 2)); vb.box(cx - 13, cy - R - 2, cz + 2, cx + 10, cy - R - 1, cz + 3, V(0x4aa8e8, 2));
  [[0xff7a4a, -4], [0x2e9ad8, 4], [0xf0c030, 12]].forEach(([col, dx]) => vb.box(cx - 8 + dx, cy - R - 8, cz - 3, cx - 2 + dx, cy - R - 3, cz + 3, V(col)));
  for (const sg of [-1, 1]) { vb.box(cx - L - 2, cy - 1, cz + sg * 14 - 1 + (sg > 0 ? 0 : 0), cx - L + 12, cy + 1, cz + sg * 14 + 1, V(0xf7f6f2)); vb.box(cx - L, cy + 8, cz - 1, cx - L + 10, cy + 18, cz + 1, V(0xe8b84a)); vb.box(cx - L, cy - 18, cz - 1, cx - L + 10, cy - 8, cz + 1, V(0xe8b84a)); vb.box(cx - L, cy - 1, cz + 8, cx - L + 10, cy + 1, cz + 20, V(0xe8b84a)); vb.box(cx - L, cy - 1, cz - 20, cx - L + 10, cy + 1, cz - 8, V(0xe8b84a)); }
  for (const sg of [-1, 1]) { vb.box(cx + 5, cy - 4, cz + sg * 17, cx + 12, cy + 4, cz + sg * 19, V(0xdfe3ea)); vb.line(cx + 8, cy, cz + sg * 15, cx + 8, cy - 2, cz + sg * 18, V(0xdfe3ea), 0.5); }
  return meshVB(vb, { s: 0.5, px: cx, py: cy, pz: cz, jit: 0.025 }).solid;
}
function setupAir() {
  const ag = airshipVB(), ship = new THREE.Mesh(ag, MAT.ceramic); ship.castShadow = true; ship.receiveShadow = true; world.add(ship);
  const props = []; const pv = new VB(3, 14, 14); pv.box(1, 0, 6, 2, 14, 8, V(0x2a2f3a)); pv.box(1, 6, 0, 2, 8, 14, V(0x2a2f3a)); const pg = meshVB(pv, { s: 0.3, px: 1.5, py: 7, pz: 7, jit: 0 }).solid;
  [-1, 1].forEach(sg => { const m = new THREE.Mesh(pg, MAT.vox); m.position.set(6.4, 0, sg * 9.0); ship.add(m); props.push(m); });
  const AIR = { cx: 196, cy: 66, cz: -40, rx: 34, rz: 26 };
  /* small personal aircraft */
  const pa = new VB(16, 8, 16); pa.cylY(8, 8, 2, 5, 3.5, V(0xffffff)); pa.ell(8, 4, 8, 3, 2.2, 3, V(0xe8b84a)); pa.box(7, 4, 7, 9, 6, 9, GL(0xcfe9ff)); for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { pa.line(8, 3, 8, 8 + dx, 3, 8 + dz, V(0xdfe3ea)); pa.cylY(8 + dx, 8 + dz, 3, 4, 2.2, V(0x2a2f3a)); }
  const pr = meshVB(pa, { s: 0.3, px: 8, py: 2, pz: 8, jit: 0.02 }); const crafts = [];
  [[-130, 62, 60, 26, 0.0, 1], [-30, 120, -50, 20, 0.4, -1], [60, 18, 90, 32, 0.7, 1], [130, 50, 70, 22, 0.2, -1]].forEach(([cx, cy, cz, r, ph0, dir]) => { const g = new THREE.Group(); const m = new THREE.Mesh(pr.solid, MAT.ceramic); m.castShadow = true; g.add(m); if (pr.glass) { const gm = new THREE.Mesh(pr.glass, MAT.glass); g.add(gm); } world.add(g); crafts.push({ g, cx, cy, cz, r, ph0, dir }); });
  onTime(t => {
    const a = TAU * (t / LOOP) , x = AIR.cx + Math.cos(a) * AIR.rx, z = AIR.cz + Math.sin(a) * AIR.rz, y = AIR.cy + 2.0 * Math.sin(a * 2);
    ship.position.set(x, y, z); ship.rotation.set(0, Math.atan2(-AIR.rz * Math.cos(a), -AIR.rx * Math.sin(a)), 0.05 * Math.sin(a), 'YXZ');
    props.forEach(p => p.rotation.x = TAU * 12 * t / LOOP);
    for (const c of crafts) { const aa = TAU * (c.dir * t / LOOP + c.ph0); c.g.position.set(c.cx + Math.cos(aa) * c.r, c.cy + 2 * Math.sin(aa * 3), c.cz + Math.sin(aa) * c.r * 0.7); c.g.rotation.set(0.1 * Math.sin(aa), Math.atan2(-Math.cos(aa) * c.dir * 0.7, -Math.sin(aa) * c.dir) , 0.12 * c.dir, 'YXZ'); }
  });
  /* wingsuiters + bubble pods */
  const wsv = new VB(20, 4, 14); wsv.box(8, 0, 5, 12, 2, 9, TN(0xffffff, 3)); wsv.box(8, 0, 7, 12, 3, 9, TN(0xffffff, 3));
  for (let z = 0; z < 14; z++) { const w = Math.round(2 + 7 * (1 - Math.abs(z - 5) / 9)); for (let x = 10 - w; x < 10 + w; x++) wsv.set(x, 0, z, TN(0xffffff, 1)); }
  wsv.box(8, 1, 9, 12, 3, 12, V(0x3a2a20)); wsv.box(9, 0, 3, 11, 2, 5, TN(0xffffff, 2));
  const flyers = new Crowd([wsv], 20, 0.26, crowdMat, [10, 0, 7]); const fcols = [SHIRTS[0], SHIRTS[2], SHIRTS[1], SHIRTS[8], SHIRTS[6], SHIRTS[3], SHIRTS[4], SHIRTS[10]].map(h => [lin3(h), lin3(0x2c3a5a), lin3(0xf1c8a0)]);
  const FL = [[-20, 50, 40, 100, 0.0, 1], [40, 70, 20, 130, 0.12, -1], [-60, 40, -20, 80, 0.3, 1], [20, 85, -30, 110, 0.5, -1], [0, 30, 70, 60, 0.7, 1], [-100, 75, 10, 70, 0.85, -1], [90, 55, 60, 70, 0.6, 1], [0, 100, 20, 90, 0.9, 1]];
  onTime(t => {
    flyers.begin();
    FL.forEach(([cx, cy, cz, r, ph0, dir], i) => { const a = TAU * (dir * t / LOOP + ph0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.55, y = cy + 6 * Math.sin(a * 2 + i); flyers.add(0, x, y, z, Math.atan2(-Math.sin(a) * dir * r, Math.cos(a) * dir * r * 0.55), 1, 0.2, fcols[i % 8][0], fcols[i % 8][1], fcols[i % 8][2], -0.35 * dir); });
    flyers.end();
  });
  const bubM = new THREE.InstancedMesh(new THREE.SphereGeometry(1.7, 20, 14), new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.22, roughness: 0.03, metalness: 0, envMapIntensity: 3.2, depthWrite: false }), 6); bubM.frustumCulled = false; bubM.renderOrder = 6; world.add(bubM);
  const BP = [[-70, 30, 30, 36, 0.0, 1], [60, 24, 50, 40, 0.3, -1], [10, 52, 60, 44, 0.55, 1], [-120, 20, 40, 22, 0.8, -1], [100, 36, 10, 30, 0.1, 1], [-30, 18, 90, 40, 0.65, -1]];
  BP.forEach(([cx, cy, cz, r, ph0, dir], i) => addAgent(t => { const a = TAU * (dir * t / LOOP + ph0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.6, y = cy + 2 * Math.sin(a * 3 + i); return [x, y - 1.3, z, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.6 * dir), 0, 0.75]; }));
  onTime(t => { BP.forEach(([cx, cy, cz, r, ph0, dir], i) => { const a = TAU * (dir * t / LOOP + ph0); TMP.m.makeTranslation(cx + Math.cos(a) * r, cy + 2 * Math.sin(a * 3 + i), cz + Math.sin(a) * r * 0.6); bubM.setMatrixAt(i, TMP.m); }); bubM.instanceMatrix.needsUpdate = true; });
}

/* ----------------------------------------------------------- drone swarm */
function setupSwarm() {
  const N = 640, shapes = [[], [], []], r = rng(515);
  for (let i = 0; i < N; i++) {
    /* ring (two concentric + spokes) */
    { const k = i % 3, a = (i / N) * TAU * (k === 2 ? 3 : 1) + k, rr = [20, 20, 12][k] + (k < 2 ? (i % 2) * 3 : 0); shapes[0].push([Math.cos(a) * rr, Math.sin(a) * rr, (k < 2 ? 0 : 0) + (r() - 0.5) * 1.5]); }
    /* heart: outline + fill */
    { const th = (i / N) * TAU * 7.0, sc = i % 3 === 0 ? 1.0 : (0.35 + 0.6 * ((i * 0.61803) % 1)); const x = 16 * Math.pow(Math.sin(th), 3), y = 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th); shapes[1].push([x * 1.12 * sc, (y + 1) * 1.12 * sc, (r() - 0.5) * 1.5]); }
    /* spiral galaxy */
    { const arm = i % 3, f = (i / N), t2 = f * 3.2 * TAU / 1.0 * 0.5 + arm * TAU / 3, rr = 3 + 21 * Math.pow(((i * 0.381966) % 1), 0.8); const a = t2 * 0 + Math.log(rr / 2.5) * 2.4 + arm * TAU / 3; shapes[2].push([Math.cos(a) * rr, Math.sin(a) * rr, (r() - 0.5) * 2.5]); }
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0xffffff }), N); m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); world.add(m);
  const C0 = { x: -106, y: 112, z: -34 }, cc = new THREE.Color();
  const delay = Array.from({ length: N }, () => r() * 0.55), jit = Array.from({ length: N }, () => [r() * TAU, r() * TAU]);
  const m4 = new THREE.Matrix4(), seg = LOOP / 3;
  onTime(t => {
    const sI = Math.floor(t / seg) % 3, loc = (t - Math.floor(t / seg) * seg) / seg;   // 0..1 within segment
    const A = shapes[sI], B = shapes[(sI + 1) % 3];
    const rot = 0.5 * Math.sin(TAU * t / LOOP);
    for (let i = 0; i < N; i++) {
      const hold = 0.5, k = clamp((loc - hold) / (1 - hold) * (1 + 0.55) - delay[i], 0, 1), e = k * k * (3 - 2 * k);
      const a = A[i], b = B[i]; let x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e), z = lerp(a[2], b[2], e);
      const mv = Math.sin(Math.PI * e) * 5;
      x += mv * Math.sin(jit[i][0] + t * 0.3 * 0); y += mv * Math.cos(jit[i][1]); z += mv * Math.sin(jit[i][1] * 2);
      const c = Math.cos(rot), s = Math.sin(rot); const xr = x * c - z * s, zr = x * s + z * c;
      m4.makeTranslation(C0.x + xr, C0.y + y + 0.35 * Math.sin(TAU * (2 * t / LOOP + i * 0.07)), C0.z + zr); m.setMatrixAt(i, m4);
      const h = (i / N + 0.1 * t / LOOP * 0 + sI * 0.0), tw = 0.6 + 0.4 * Math.sin(TAU * (3 * t / LOOP + i * 0.37));
      const col = i % 5 === 0 ? [3.2, 1.3, 2.6] : i % 5 === 1 ? [1.1, 2.8, 3.6] : i % 5 === 2 ? [3.4, 2.6, 1.2] : [2.6, 2.8, 3.4];
      cc.setRGB(col[0] * tw, col[1] * tw, col[2] * tw); m.setColorAt(i, cc);
    }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  });
}
