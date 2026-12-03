// ===================== BOATS =====================
{
  // sailboats: identical boats evenly spaced on one loop through the lagoon (each moves 1/N of the loop per 16 s)
  const sail = new GB();
  sail.box(0, 0.25, 0, 0.9, 0.5, 2.6, 0xf8f6f0); sail.box(0, 0.55, -0.2, 0.7, 0.15, 1.6, 0xc9a36a);
  sail.box(0, 2.0, 0.1, 0.08, 3.2, 0.08, 0xdddddd);
  sail.geo(new THREE.BufferGeometry().setFromPoints([vec(0, 0.8, 0.2), vec(0, 3.5, 0.15), vec(0, 0.8, -1.2)]).setIndex([0, 1, 2, 0, 2, 1]), new THREE.Matrix4(), 0xffffff);
  sail.geo(new THREE.BufferGeometry().setFromPoints([vec(0, 0.9, 0.35), vec(0, 2.9, 0.25), vec(0, 0.9, 1.25)]).setIndex([0, 1, 2, 0, 2, 1]), new THREE.Matrix4(), 0xff6b6b);
  const sailGeo = sail.build(); sailGeo.computeVertexNormals();
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const x = -14 + i * 2.1;
    let z = 0; for (let s = 0; s < 40; s += 0.5) { const c = cidx(Math.round(x), Math.round(-40 + s * 2)); if (ZONE[c] === Z.lagoon && COL_D[c] < 6.5 && WAT[c] === 4) { z = -40 + s * 2; break; } }
    if (z) pts.push([x, z]);
  }
  const fwd = pts.map(([x, z]) => vec(x, 4.84, z - 1.4)), back = pts.slice().reverse().map(([x, z]) => vec(x, 4.84, z + 1.2));
  const lagoonLoop = new THREE.CatmullRomCurve3(smoothPts([...fwd, ...back].map(v => [v.x, v.y, v.z]), 4, true).map(p => vec(...p)), true);
  const N = 5, boats = makeInst(sailGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), N);
  const p = new THREE.Vector3(), tg = new THREE.Vector3(), m = new THREE.Matrix4();
  onFrame(t => {
    for (let i = 0; i < N; i++) {
      const u = ((i + ph(t, 1)) / N) % 1;
      lagoonLoop.getPointAt(u, p); lagoonLoop.getTangentAt(u, tg);
      m.lookAt(vec(0, 0, 0), tg, vec(0, 1, 0)); m.multiply(new THREE.Matrix4().makeRotationZ(0.08 * Math.sin(TAU * t / LOOP * 3 + i)));
      m.setPosition(p.x, p.y - 0.15, p.z);
      boats.setMatrixAt(i, m);
    }
    boats.instanceMatrix.needsUpdate = true;
  });
  // electric ferries shuttling across / along the river, pausing at each bank
  const fer = new GB();
  fer.box(0, 0.25, 0, 1.6, 0.5, 3.4, 0xf6f6f2); fer.box(0, 0.6, 0, 1.4, 0.3, 2.2, 0x3aa0d8);
  fer.box(0, 1.25, 0, 1.7, 0.1, 2.8, 0x1f3e7a);
  for (const [a, b] of [[0.7, 1.2], [-0.7, 1.2], [0.7, -1.2], [-0.7, -1.2]]) fer.box(a, 0.9, b, 0.08, 0.7, 0.08, 0xdddddd);
  const ferGeo = fer.build();
  const ferries = makeInst(ferGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), 4);
  const runs = [];
  const riverPt = (P, f) => { const i = Math.floor(f * (P.length - 1)); return P[i]; };
  for (const [P, f0, f1, k] of [[RIVER_MAIN, 0.42, 0.62, 1], [RIVER_MAIN, 0.7, 0.92, 1], [RIVER_A, 0.1, 0.75, 2], [RIVER_B, 0.1, 0.75, 2]]) {
    const a = riverPt(P, f0), b = riverPt(P, f1);
    runs.push({ a, b, k, y: Math.round(a[2]) + 0.84 });
  }
  onFrame(t => {
    runs.forEach((r, i) => {
      const c = 0.5 - 0.5 * Math.cos(TAU * (t / LOOP * r.k + i * 0.3));
      const f = clamp((c - 0.08) / 0.84, 0, 1), fe = ease(f);
      const x = lerp(r.a[0], r.b[0], fe), z = lerp(r.a[1], r.b[1], fe);
      const dir = Math.sin(TAU * (t / LOOP * r.k + i * 0.3)) >= 0 ? 1 : -1;
      setInst(ferries, i, x, r.y - 0.2 + 0.05 * osc(t, 8, i * 0.2), z, Math.atan2((r.b[0] - r.a[0]) * dir, (r.b[1] - r.a[1]) * dir));
    });
    ferries.instanceMatrix.needsUpdate = true;
  });
}

// ===================== DELIVERY DRONE STREAMS between districts =====================
{
  const hubs = {
    elev: vec(ELEV.x, ELEV.top - 6, ELEV.z - 4), mus: vec(MUS.x, MUS.y + 14, MUS.z), fab: vec(SBD.fab.x, SBD.fab.y + 8, SBD.fab.z),
    plz: vec(PLZ.x + 14, PLZ.y + 6, PLZ.z + 6), fus: vec(FUS.x, FUS.y + 10, FUS.z), ago: vec(AGO.x, AGO.y + 12, AGO.z),
    lib: vec(LIB.x, LIB.y + 6, LIB.z), md: vec(MD.station.x, MD.station.y + 6, MD.station.z), farm: vec(32, 30, -86),
    sol: vec(SITE.solar.x, 14, SITE.solar.z), val: vec(-118, 16, -30), beach: vec(40, 10, 2),
    ...Object.fromEntries(ARCO_TOPS.map((a, i) => ['a' + i, vec(a.x, a.y - 12, a.z)])),
  };
  const pairs = [['elev', 'mus'], ['fab', 'a4'], ['fab', 'a2'], ['plz', 'fus'], ['ago', 'lib'], ['md', 'val'], ['farm', 'plz'], ['sol', 'val'], ['beach', 'a3'], ['a0', 'mus'], ['elev', 'fab'], ['fus', 'md'], ['a1', 'farm'], ['ago', 'beach']];
  const routes = [];
  for (const [a, b] of pairs) for (const rev of [0, 1]) {
    const A = hubs[rev ? b : a], B = hubs[rev ? a : b];
    const mid = A.clone().add(B).multiplyScalar(0.5); mid.y += 14 + A.distanceTo(B) * 0.12; mid.x += rev ? 3 : -3;
    routes.push({ A, B, mid, n: Math.max(5, Math.round(A.distanceTo(B) / 14)), k: 1 });
  }
  let total = 0; for (const r of routes) total += r.n;
  const g = new GB();
  g.box(0, 0, 0, 0.7, 0.22, 0.7, 0x2f343c); g.box(0, -0.25, 0, 0.45, 0.32, 0.45, 0xf0a640);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.box(a * 0.45, 0.1, b * 0.45, 0.45, 0.05, 0.45, 0xe6eaee);
  const drones = makeInst(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), total);
  const lights = makeInst(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 4, 4.5) }), total, { cast: false });
  STATS.drones = total;
  onFrame(t => {
    let k = 0;
    for (const r of routes) for (let i = 0; i < r.n; i++) {
      const u = ph(t, r.k, i / r.n), s = sstep(0, 0.06, u) * (1 - sstep(0.94, 1, u));
      const x = (1 - u) ** 2 * r.A.x + 2 * u * (1 - u) * r.mid.x + u * u * r.B.x;
      const y = (1 - u) ** 2 * r.A.y + 2 * u * (1 - u) * r.mid.y + u * u * r.B.y;
      const z = (1 - u) ** 2 * r.A.z + 2 * u * (1 - u) * r.mid.z + u * u * r.B.z;
      const a = Math.atan2(r.B.x - r.A.x, r.B.z - r.A.z);
      setInst(drones, k, x, y, z, a, s * 1.15); setInst(lights, k, x, y + 0.2, z, a, s);
      k++;
    }
    drones.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true;
  });
}

// ===================== CARGO AIRSHIP + personal aircraft =====================
{
  const ship = new THREE.Group();
  const hull = new GB();
  hull.geo(new THREE.SphereGeometry(1, 32, 16), new THREE.Matrix4().makeScale(5.2, 5.2, 21), 0xf6f6f2);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) hull.box(Math.sin(a) * 4.2, Math.cos(a) * 4.2, -17, a % Math.PI ? 7 : 0.4, a % Math.PI ? 0.4 : 7, 5, 0xeeeee8);
  for (let i = -3; i <= 3; i++) hull.geo(new THREE.TorusGeometry(Math.sqrt(1 - (i * 5 / 21) ** 2) * 5.25, 0.12, 4, 40), M4(0, 0, i * 5), 0xd7d9dc);
  hull.box(0, -5.6, 2, 2.6, 1.8, 9, 0xf2f2ee); hull.box(0, -6.0, 2, 2.65, 0.6, 8.6, 0x3a5d8c);
  hull.box(0, -7.6, 1, 3.6, 2.4, 6, 0xe58e3a); hull.box(0, -7.6, 1, 3.7, 0.3, 6.1, 0x6e7a86);
  const hm = new THREE.Mesh(hull.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
  hm.castShadow = true; ship.add(hm);
  const winS = new GB();
  for (let i = 0; i < 7; i++) winS.box(1.34, -5.4, -1.5 + i * 1.1, 0.04, 0.5, 0.6, new THREE.Color(2.2, 1.8, 1.1));
  for (let i = 0; i < 7; i++) winS.box(-1.34, -5.4, -1.5 + i * 1.1, 0.04, 0.5, 0.6, new THREE.Color(2.2, 1.8, 1.1));
  ship.add(new THREE.Mesh(winS.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const props = [];
  for (const s of [-1, 1]) {
    const pr = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 0.2), new THREE.MeshStandardMaterial({ color: 0x5c6670 }));
    pr.position.set(s * 4.6, -2.5, -10); ship.add(pr); props.push(pr);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2, 10).rotateX(Math.PI / 2), hm.material); pod.position.set(s * 4.6, -2.5, -9); ship.add(pod);
  }
  scene.add(ship);
  const ac = new GB();
  ac.box(0, 0, 0, 1.0, 0.8, 3.0, 0xf7f7f7); ac.box(0, 0.25, 0.7, 0.8, 0.5, 1.0, new THREE.Color(0.25, 0.45, 0.7));
  ac.box(0, 0, -0.2, 6.2, 0.12, 0.9, 0xf2f2f2); ac.box(0, 0.6, -1.4, 0.12, 0.9, 0.7, 0xff6f61);
  for (const s of [-1, 1]) ac.geo(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 16), M4(s * 2.8, 0.25, -0.2), 0xcfd6de);
  const craft = makeInst(ac.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), 4);
  const orbits = [[-40, 112, -30, 150, 0.0, 1, 0.1], [40, 96, -50, 175, 0.5, -1, -0.08], [-90, 72, 20, 120, 0.25, 1, 0.12], [120, 82, -40, 95, 0.7, -1, 0.06]];
  onFrame(t => {
    const w = TAU * t / LOOP;
    ship.position.set(92 + 14 * Math.sin(w), 124 + 2.5 * Math.sin(2 * w), -168 + 6 * Math.cos(w));
    ship.rotation.set(0.02 * Math.sin(2 * w), -Math.PI / 2 + 0.25 + 0.12 * Math.cos(w), 0.015 * Math.sin(w));
    props.forEach(p => { p.rotation.z = w * 24; });
    orbits.forEach(([cx, cy, cz, r, off, dir, tilt], i) => {
      const a = dir * w + off * TAU;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.55, y = cy + 6 * Math.sin(a * 2);
      setInst(craft, i, x, y, z, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.55 * dir), 1, 0, -dir * 0.35);
    });
    craft.instanceMatrix.needsUpdate = true;
  });
}

// ===================== DRONE LIGHT-SWARM morphing heart -> spiral -> ring =====================
{
  const N = 640, C0 = vec(-118, 128, -110), S = 22;
  const heart = i => { const a = i / N * TAU; const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); const k = (i % 4) / 4; return [x / 17 * (1 - k * 0.5), y / 17 * (1 - k * 0.5) + 0.15, (hash2(i, 1) - 0.5) * 0.12]; };
  const spiral = i => { const u = i / N, a = u * TAU * 4.2; const r = 0.08 + u * 1.0; return [Math.cos(a) * r, Math.sin(a) * r, (u - 0.5) * 0.4]; };
  const ring = i => { const a = i / N * TAU * 3; const r = 1.0 + ((i % 3) - 1) * 0.09; return [Math.cos(a / 3) * r, Math.sin(a / 3) * r * 0.98, Math.sin(a) * 0.08]; };
  const shapes = [heart, spiral, ring];
  const cols = [new THREE.Color(5, 1.2, 2.6), new THREE.Color(1.2, 3.8, 5.2), new THREE.Color(5, 3.6, 1.2)];
  const im = makeInst(new THREE.BoxGeometry(0.75, 0.75, 0.75), new THREE.MeshBasicMaterial({ color: 0xffffff }), N, { cast: false, noAO: true });
  for (let i = 0; i < N; i++) im.setColorAt(i, cols[0]);
  const ci = new THREE.Color();
  const seg = LOOP / 3;
  onFrame(t => {
    const sI = Math.floor(t / seg) % 3, f = (t - sI * seg) / seg;
    const m = sstep(0.62, 1.0, f);
    const A = shapes[sI], B = shapes[(sI + 1) % 3];
    const rot = 0.35 * Math.sin(TAU * t / LOOP);
    for (let i = 0; i < N; i++) {
      const delay = hash2(i, 7) * 0.25, mm = clamp((m - delay) / 0.75, 0, 1), e = ease(mm);
      const a = A(i), b = B(i);
      let x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e), z = lerp(a[2], b[2], e) + Math.sin(e * Math.PI) * (hash2(i, 3) - 0.5) * 0.6;
      const xr = x * Math.cos(rot) - z * Math.sin(rot), zr = x * Math.sin(rot) + z * Math.cos(rot);
      setInst(im, i, C0.x + xr * S, C0.y + y * S, C0.z + zr * S, 0, 0.8 + 0.25 * Math.sin(TAU * t / LOOP * 8 + i));
      ci.copy(cols[sI]).lerp(cols[(sI + 1) % 3], e);
      im.setColorAt(i, ci);
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  });
}

// ===================== WINGSUIT GLIDERS + BUBBLE PODS =====================
{
  const ws = new GB();
  ws.geo(new THREE.BufferGeometry().setFromPoints([vec(0, 0, 1.0), vec(-1.6, 0, -0.7), vec(1.6, 0, -0.7)]).setIndex([0, 1, 2, 0, 2, 1]), new THREE.Matrix4(), 0xffffff);
  ws.box(0, 0.12, 0.1, 0.32, 0.25, 1.5, 0x333333); ws.box(0, 0.15, 0.95, 0.26, 0.26, 0.26, 0xf1c27d);
  const wg = ws.build(); wg.computeVertexNormals();
  const gl = makeInst(wg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }), 5);
  ['#ff5a5a', '#ffd23f', '#3ec1ff', '#b56bff', '#5cff9d'].forEach((c, i) => gl.setColorAt(i, new THREE.Color(c)));
  const trailPts = 24;
  const tr = makeInst(new THREE.BoxGeometry(0.18, 0.18, 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), 5 * trailPts, { cast: false, noAO: true });
  const glidePos = (i, tt) => { const a = TAU * (tt / LOOP) * (i % 2 ? -1 : 1) + i * 1.3; const cx = [-40, 30, -100, 80, 0][i], cz = [-95, -100, -60, -70, -40][i]; return [cx + Math.cos(a) * (58 + i * 6), 92 + i * 6 + 8 * Math.sin(2 * a + i), cz + Math.sin(a) * (34 + i * 3)]; };
  onFrame(t => {
    for (let i = 0; i < 5; i++) {
      const [x, y, z] = glidePos(i, t), [x2, y2, z2] = glidePos(i, t + 0.05);
      const yaw = Math.atan2(x2 - x, z2 - z);
      setInst(gl, i, x, y, z, yaw, 1.1, Math.atan2(y - y2, Math.hypot(x2 - x, z2 - z)) * 0.5, -0.4 * (i % 2 ? -1 : 1));
      for (let k = 0; k < trailPts; k++) {
        const [a, b, c] = glidePos(i, t - (k + 1) * 0.07), [a2, b2, c2] = glidePos(i, t - k * 0.07);
        const s = 1 - k / trailPts;
        setInst(tr, i * trailPts + k, a, b, c, Math.atan2(a2 - a, c2 - c), s);
      }
    }
    gl.instanceMatrix.needsUpdate = tr.instanceMatrix.needsUpdate = true;
  });
  // bubble pods drifting between the arcology decks
  const bub = makeInst(new THREE.SphereGeometry(1.5, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false }), 8, { cast: false, noAO: true });
  const rider = makeInst(humanBody, humanMat, 8);
  for (let i = 0; i < 8; i++) rider.setColorAt(i, C(SHIRTS[i * 3 % SHIRTS.length]));
  const ringBub = makeInst(new THREE.TorusGeometry(1.5, 0.08, 4, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 3.5, 4) }), 8, { cast: false });
  onFrame(t => {
    for (let i = 0; i < 8; i++) {
      const a = TAU * (t / LOOP + i / 8);
      const x = 84 + Math.cos(a) * 36 + 6 * Math.sin(3 * a), y = 34 + 9 * Math.sin(2 * a + i), z = -46 + Math.sin(a) * 18;
      setInst(bub, i, x, y, z); setInst(ringBub, i, x, y - 0.2, z);
      setInst(rider, i, x, y - 1.1, z, a + Math.PI / 2, 0.8);
    }
    bub.instanceMatrix.needsUpdate = rider.instanceMatrix.needsUpdate = ringBub.instanceMatrix.needsUpdate = true;
  });
}

// ===================== BIRDS & BUTTERFLIES =====================
{
  const body = new THREE.BoxGeometry(0.3, 0.25, 0.9);
  const wing = new THREE.BoxGeometry(1.3, 0.06, 0.5).translate(0.65, 0, 0);
  const NB = 42;
  const bm = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.7 });
  const B = makeInst(body, bm, NB), WL = makeInst(wing, bm, NB), WR = makeInst(wing, bm, NB);
  const flocks = [[-60, 70, -10, 70, 1], [90, 80, -90, 55, -1], [-150, 55, -70, 40, 1]];
  const base = new THREE.Matrix4(), wm = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  onFrame(t => {
    for (let i = 0; i < NB; i++) {
      const f = flocks[i % 3], j = Math.floor(i / 3);
      const a = f[4] * TAU * (t / LOOP) + j * 0.06 + (i % 3);
      const r = f[3] + (j % 4) * 2.5;
      const x = f[0] + Math.cos(a) * r, z = f[2] + Math.sin(a) * r * 0.6, y = f[1] + (j % 3) * 1.6 + 3 * Math.sin(a * 2 + j);
      const yaw = Math.atan2(-Math.sin(a) * f[4], Math.cos(a) * 0.6 * f[4]);
      base.compose(vec(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, -0.25 * f[4])), vec(1, 1, 1));
      B.setMatrixAt(i, base);
      const flap = 0.6 * Math.sin(TAU * t / LOOP * 40 + j * 1.7);
      wm.makeRotationZ(flap).setPosition(0.15, 0, 0); tmp.multiplyMatrices(base, wm); WR.setMatrixAt(i, tmp);
      wm.makeRotationZ(Math.PI - flap).setPosition(-0.15, 0, 0); tmp.multiplyMatrices(base, wm); WL.setMatrixAt(i, tmp);
    }
    B.instanceMatrix.needsUpdate = WL.instanceMatrix.needsUpdate = WR.instanceMatrix.needsUpdate = true;
  });
  const NF = 90, fw = new THREE.PlaneGeometry(0.55, 0.45).translate(0.27, 0, 0).rotateX(-Math.PI / 2);
  const fmat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const FL1 = makeInst(fw, fmat, NF, { cast: false }), FL2 = makeInst(fw, fmat, NF, { cast: false });
  const BF = [];
  const bcol = [0xffd23f, 0xff7ab8, 0x7fd6ff, 0xffffff, 0xff9f43, 0xb98cff];
  for (let i = 0, n = 0; i < 4000 && n < NF; i++) {
    const x = R(-170, 130), z = R(-90, 30), c = cidx(Math.round(x), Math.round(z));
    if (!(COL_D[c] > 5) || TOP[c] > 20 || (ZONE[c] !== Z.valley && ZONE[c] !== Z.meadow)) continue;
    BF.push({ x, z, y: TOP[c] + 2.2, ph: rng(), r: R(0.8, 2.2) });
    const cc = C(bcol[n % bcol.length]); FL1.setColorAt(n, cc); FL2.setColorAt(n, cc); n++;
  }
  onFrame(t => {
    BF.forEach((b, i) => {
      const w = TAU * (t / LOOP * 2 + b.ph);
      const x = b.x + Math.cos(w) * b.r + 0.4 * Math.sin(3 * w), z = b.z + Math.sin(2 * w) * b.r * 0.6, y = b.y + 0.6 * Math.sin(5 * w);
      const yaw = w * 1.0, flap = 1.1 * Math.abs(Math.sin(TAU * t / LOOP * 64 + i));
      base.compose(vec(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), vec(1.4, 1.4, 1.4));
      wm.makeRotationZ(flap); tmp.multiplyMatrices(base, wm); FL1.setMatrixAt(i, tmp);
      wm.makeRotationZ(Math.PI - flap); tmp.multiplyMatrices(base, wm); FL2.setMatrixAt(i, tmp);
    });
    for (let i = BF.length; i < NF; i++) { FL1.setMatrixAt(i, HIDE); FL2.setMatrixAt(i, HIDE); }
    FL1.instanceMatrix.needsUpdate = FL2.instanceMatrix.needsUpdate = true;
  });
}

// ===================== CLOUD GARDENS: floating gardens hanging under white balloons =====================
{
  const spots = [[-168, 64, 52, 0], [204, 70, -12, 0.33], [-95, 150, -280, 0.66]];
  for (const [cx, cy, cz, ph0] of spots) {
    const grp = new THREE.Group();
    const g = new GB(), r0 = mulberry32(Math.round(cx * 7 + cz));
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.hypot(dx, dz); if (d > 4.3) continue;
      g.box(dx, 0, dz, 1, 1, 1, d > 3.5 ? 0xd8b98a : 0x8b5b36);
      g.box(dx, 1, dz, 1, 1, 1, r0() < 0.12 ? pick([0xffc93a, 0xa66cf2, 0xfdfcf6, 0xf0506e]) : r0() < 0.5 ? 0x5fb13a : 0x86c94a);
      if (d > 3.2 && r0() < 0.45) for (let k = 1; k <= 1 + Math.floor(r0() * 4); k++) g.box(dx, -k, dz, 0.7, 1, 0.7, r0() < 0.2 ? 0xffffff : 0x3d8f35);
    }
    for (let k = 0; k < 3; k++) { g.box(0, 1.5 + k, 0, 0.5, 1, 0.5, 0x6e4a2f); }
    for (let i = 0; i < 24; i++) g.box(Math.round((r0() - 0.5) * 4), 4.5 + Math.round(r0() * 2), Math.round((r0() - 0.5) * 4), 1, 1, 1, r0() < 0.25 ? 0xf5a5c8 : 0x58b043);
    for (const [a, b] of [[3.5, 0], [-3.5, 0], [0, 3.5], [0, -3.5]]) g.box(a * 0.6, 7.5, b * 0.6, 0.06, 13, 0.06, 0xdddddd);
    const balloons = [[0, 17, 0, 4.2], [3.5, 15, 1.5, 3.0], [-3.2, 15.5, -1.4, 3.1], [1, 15, -3.6, 2.6], [-1.5, 14.6, 3.4, 2.5]];
    for (const [bx, by, bz, br] of balloons) g.geo(new THREE.SphereGeometry(br, 18, 12), M4(bx, by, bz), 0xfcfcfa);
    const mesh = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    mesh.castShadow = true; mesh.receiveShadow = true;
    grp.add(mesh); scene.add(grp);
    onFrame(t => { const w = TAU * (t / LOOP + ph0); grp.position.set(cx + 6 * Math.sin(w), cy + 2.5 * Math.sin(2 * w), cz + 3 * Math.cos(w)); grp.rotation.y = 0.2 * Math.sin(w); });
  }
}
