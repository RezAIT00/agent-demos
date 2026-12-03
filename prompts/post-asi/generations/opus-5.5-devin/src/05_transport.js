// ===================== spine frames (for paths that follow the island outline) =====================
function spineAt(u) {
  const s = clamp(u, 0, 1) * SPINE_TOTAL;
  let i = 0;
  while (i < SPINE_LEN.length - 2 && SPINE_LEN[i + 1] < s) i++;
  const f = (s - SPINE_LEN[i]) / (SPINE_LEN[i + 1] - SPINE_LEN[i]);
  const a = SPINE[i], b = SPINE[i + 1];
  const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz);
  return { x: lerp(a[0], b[0], f), z: lerp(a[1], b[1], f), w: lerp(a[2], b[2], f), tx: tx / tl, tz: tz / tl, nx: -tz / tl, nz: tx / tl };
}
// march from (x,z) along (dx,dz) until the coast-distance field drops below `target`
function marchTo(x, z, dx, dz, target, maxD = 160) {
  for (let s = 0; s < maxD; s += 0.5) { const d = colD(x + dx * s, z + dz * s); if (!(d >= target)) return [x + dx * s, z + dz * s]; }
  return [x + dx * maxD, z + dz * maxD];
}
function smoothPts(P, n, closed) {
  let A = P;
  for (let it = 0; it < n; it++) {
    A = A.map((p, i) => {
      const a = A[closed ? (i - 1 + A.length) % A.length : Math.max(0, i - 1)], b = A[closed ? (i + 1) % A.length : Math.min(A.length - 1, i + 1)];
      return p.map((v, k) => (a[k] + 2 * v + b[k]) / 4);
    });
  }
  return A;
}

// ===================== MAGLEV: levitating loop track held up by glowing nodes =====================
const MAG = {};
{
  const pts = [];
  const N = 90;
  for (let i = 0; i <= N; i++) { const f = spineAt(0.02 + 0.96 * i / N); pts.push([f.x + f.nx * (f.w - 9), f.z + f.nz * (f.w - 9)]); }
  { const f = spineAt(1); for (let k = 1; k < 12; k++) { const a = k / 12 * Math.PI; const dx = f.nx * Math.cos(a) + f.tx * Math.sin(a), dz = f.nz * Math.cos(a) + f.tz * Math.sin(a); pts.push([f.x + dx * (f.w - 2), f.z + dz * (f.w - 2)]); } }
  for (let i = N; i >= 0; i--) { const f = spineAt(0.02 + 0.96 * i / N); pts.push([f.x - f.nx * (f.w + 5), f.z - f.nz * (f.w + 5)]); }
  { const f = spineAt(0); for (let k = 1; k < 12; k++) { const a = k / 12 * Math.PI; const dx = -f.nx * Math.cos(a) - f.tx * Math.sin(a), dz = -f.nz * Math.cos(a) - f.tz * Math.sin(a); pts.push([f.x + dx * (f.w + 1), f.z + dz * (f.w + 1)]); } }
  let P3 = smoothPts(pts, 6, true).map(([x, z]) => {
    let h = 8;
    for (let dz = -3; dz <= 3; dz += 3) for (let dx = -3; dx <= 3; dx += 3) { const c = cidx(Math.round(x + dx), Math.round(z + dz)); if (COL_D[c] > 0) h = Math.max(h, TOP[c], WAT[c]); }
    return [x, Math.min(h, 26) + 6, z];
  });
  for (let it = 0; it < 3; it++) P3 = P3.map((p, i) => { let m = p[1]; for (let k = -4; k <= 4; k++) m = Math.max(m, P3[(i + k + P3.length) % P3.length][1]); return [p[0], m, p[2]]; });
  P3 = smoothPts(P3, 10, true);
  MAG.curve = new THREE.CatmullRomCurve3(P3.map(p => vec(p[0], p[1], p[2])), true, 'centripetal');
  MAG.len = MAG.curve.getLength();
  const NS = 900, g = SB.gloss, ge = SB.emit;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < NS; i++) {
    MAG.curve.getPointAt(i / NS, p); MAG.curve.getPointAt((i + 1) / NS, q);
    const d = q.clone().sub(p), L = d.length();
    const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(d.y / L);
    const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), vec(1, 1, 1));
    g.boxM(m, 2.0, 0.42, L + 0.05, 0xf4f2ec);
    for (const sx of [-1, 1]) ge.boxM(m.clone().multiply(new THREE.Matrix4().makeTranslation(sx * 1.02, 0.05, 0)), 0.08, 0.12, L + 0.05, new THREE.Color(0.9, 2.6, 3.2));
    if (i % 9 === 0) {
      ge.boxM(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -1.25, 0)), 0.75, 0.75, 0.75, new THREE.Color(1.8, 4.2, 5.0));
      g.boxM(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.42, 0)), 1.1, 0.4, 0.9, 0xd8dde4);
    }
  }
  // two identical trains, each running half the loop per 16 s, so the loop is seamless
  const car = new GB(), win = new GB();
  car.box(0, 0, 0, 1.6, 1.45, 5.0, 0xf8f8f6);
  car.box(0, 0.62, 0, 1.3, 0.25, 4.6, 0xeef1f4);
  win.box(0, 0.18, 0, 1.64, 0.5, 4.3, new THREE.Color(0.6, 1.5, 2.4));
  win.box(0, -0.62, 0, 1.64, 0.1, 4.6, new THREE.Color(1.2, 3.2, 4.0));
  const nose = new GB();
  nose.box(0, 0, -0.6, 1.6, 1.45, 3.8, 0xf8f8f6);
  nose.geo(new THREE.SphereGeometry(0.8, 12, 8, 0, TAU, 0, Math.PI / 2), M4(0, 0, 1.3, 0, Math.PI / 2, 0).multiply(new THREE.Matrix4().makeScale(1, 1.6, 0.9)), 0xf8f8f6);
  win.box(0, 0.25, 1.7, 1.2, 0.42, 0.6, new THREE.Color(0.6, 1.5, 2.4));
  const NC = 6;
  MAG.cars = makeInst(car.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), 2 * (NC - 1));
  MAG.noses = makeInst(nose.build(), MAG.cars.material, 4);
  MAG.wins = makeInst(win.build(), new THREE.MeshBasicMaterial({ vertexColors: true }), 2 * NC, { cast: false });
  MAG.NC = NC;
}
{
  const p = new THREE.Vector3(), tg = new THREE.Vector3(), m = new THREE.Matrix4(), up = vec(0, 1, 0);
  const place = (im, idx, s, flip) => {
    const u = ((s / MAG.len) % 1 + 1) % 1;
    MAG.curve.getPointAt(u, p); MAG.curve.getTangentAt(u, tg);
    if (flip) tg.negate();
    m.lookAt(vec(0, 0, 0), tg, up); m.setPosition(p.x, p.y + 1.55, p.z);
    im.setMatrixAt(idx, m);
  };
  onFrame(t => {
    let ci = 0, ni = 0, wi = 0;
    for (let tr = 0; tr < 2; tr++) {
      const head = MAG.len * (tr / 2 + ph(t, 1) / 2);
      for (let k = 0; k < MAG.NC; k++) {
        const s = head - k * 5.5;
        if (k === 0) place(MAG.noses, ni++, s, false);
        else if (k === MAG.NC - 1) place(MAG.noses, ni++, s, true);
        else place(MAG.cars, ci++, s, false);
        place(MAG.wins, wi++, s, false);
      }
    }
    MAG.cars.instanceMatrix.needsUpdate = MAG.noses.instanceMatrix.needsUpdate = MAG.wins.instanceMatrix.needsUpdate = true;
  });
}

// ===================== MASS DRIVER =====================
const MD = {};
{
  const pts = [];
  for (let u = 0.255; u >= 0.045; u -= 0.015) {
    const f = spineAt(u);
    const [x, z] = marchTo(f.x, f.z, -f.nx, -f.nz, 9);
    pts.push([x, z]);
  }
  let P = smoothPts(pts, 4, false).map(([x, z]) => {
    let h = 8;
    for (let dz = -3; dz <= 3; dz += 3) for (let dx = -3; dx <= 3; dx += 3) { const c = cidx(Math.round(x + dx), Math.round(z + dz)); if (COL_D[c] > 0) h = Math.max(h, TOP[c]); }
    return [x, h + 4, z];
  });
  for (let it = 0; it < 2; it++) P = P.map((p, i) => { let mm = p[1]; for (let k = -3; k <= 3; k++) mm = Math.max(mm, P[clamp(i + k, 0, P.length - 1)][1]); return [p[0], mm, p[2]]; });
  P = smoothPts(P, 6, false);
  const last = P[P.length - 1], prev = P[P.length - 3];
  const dx = last[0] - prev[0], dz = last[2] - prev[2], dl = Math.hypot(dx, dz);
  let ex = dx / dl * 0.45 - 0.55, ez = dz / dl * 0.45 - 0.12;
  const el = Math.hypot(ex, ez); ex /= el; ez /= el;
  for (let k = 1; k <= 5; k++) { const kk = k * 11; const ux = lerp(dx / dl, ex, Math.min(1, k / 2.5)), uz = lerp(dz / dl, ez, Math.min(1, k / 2.5)); P.push([P[P.length - 1][0] + ux * 11, last[1] + Math.pow(k, 1.7) * 2.1, P[P.length - 1][2] + uz * 11]); void kk; }
  MD.rail = new THREE.CatmullRomCurve3(P.map(p => vec(p[0], p[1], p[2])), false, 'centripetal');
  MD.railLen = MD.rail.getLength();
  const end = MD.rail.getPointAt(1), etan = MD.rail.getTangentAt(1).normalize();
  etan.y = Math.max(etan.y, 0.5); etan.normalize();
  MD.end = end; MD.dir = etan;
  MD.path = new THREE.CurvePath();
  MD.path.add(MD.rail);
  MD.path.add(new THREE.LineCurve3(end.clone(), end.clone().addScaledVector(etan, 1600)));
  MD.pathLen = MD.railLen + 1600;
  MD.station = MD.rail.getPointAt(0);
  // rail structure
  const NS = 260, g = SB.gloss, ge = SB.emit, gm = SB.metal;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < NS; i++) {
    MD.rail.getPointAt(i / NS, p); MD.rail.getPointAt((i + 1) / NS, q);
    const d = q.clone().sub(p), L = d.length();
    const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(clamp(d.y / L, -1, 1));
    const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), vec(1, 1, 1));
    g.boxM(m, 3.0, 0.9, L + 0.05, 0xf2efe8);
    for (const sx of [-1, 1]) gm.boxM(m.clone().multiply(new THREE.Matrix4().makeTranslation(sx * 0.9, 0.6, 0)), 0.32, 0.3, L + 0.05, 0xcfd4da);
    if (i % 4 === 0) {
      const mm = m.clone();
      gm.geo(new THREE.TorusGeometry(2.3, 0.32, 4, 4), mm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.2, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4)), 0xd7a645);
      ge.geo(new THREE.TorusGeometry(2.05, 0.12, 4, 4), mm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.2, 0.2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4)), new THREE.Color(1.2, 3.6, 4.6));
    }
    if (i % 8 === 0 && colD(p.x, p.z) > 3) {
      const gy = gY(p.x, p.z), hh = p.y - 0.45 - gy;
      if (hh > 0.5 && hh < 16) g.box(p.x, gy + hh / 2, p.z, 1.3, hh, 1.3, 0xe9e5dc);
    }
  }
  // cantilever truss under the ramp, anchored on the rim
  {
    let ua = 0;
    for (let u = 0; u <= 1; u += 0.005) { MD.rail.getPointAt(u, p); if (colD(p.x, p.z) > 3) ua = u; }
    const A = MD.rail.getPointAt(Math.max(0, ua - 0.03));
    const anchor = vec(A.x, gY(A.x, A.z) - 1, A.z);
    for (let k = 1; k <= 8; k++) {
      const u = ua + (1 - ua) * k / 8;
      MD.rail.getPointAt(u, p);
      const top = p.clone().add(vec(0, -0.6, 0));
      for (const lo of [anchor, vec(lerp(anchor.x, top.x, 0.5), anchor.y - 6, lerp(anchor.z, top.z, 0.5))]) {
        const d = top.clone().sub(lo), L = d.length();
        g.geo(new THREE.CylinderGeometry(0.42, 0.42, L, 6), new THREE.Matrix4().compose(lo.clone().add(top).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), d.normalize()), vec(1, 1, 1)), 0xe4e0d6);
      }
    }
  }
  // loading station at the start
  const s0 = MD.station, gy0 = gY(s0.x, s0.z);
  for (let dz = -5; dz <= 5; dz++) for (let dx = -6; dx <= 6; dx++) for (let y = gy0 - 1; y <= gy0 + 2; y++) {
    if (Math.abs(dx) === 6 || Math.abs(dz) === 5 || y === gy0 + 2 || y === gy0 - 1) gset(s0.x + dx, y, s0.z + dz, y === gy0 + 2 && (Math.abs(dx) + Math.abs(dz)) % 3 === 0 ? M.winC : M.white);
  }
  g.geo(new THREE.CylinderGeometry(5.2, 5.2, 6, 24, 1, false, 0, Math.PI), M4(s0.x, gy0 + 3, s0.z, Math.atan2(etan.x, etan.z) + Math.PI / 2, 0, Math.PI / 2), 0xf4f1ea);
  reserve(s0.x, s0.z, 9);
}
const MD_N = 8, MD_ACC = 46;
const capsGeo = new THREE.CapsuleGeometry(0.85, 2.6, 6, 12).rotateX(Math.PI / 2);
const capsMesh = makeInst(capsGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfd8ff, emissiveIntensity: 0.6, roughness: 0.2 }), MD_N);
const trailMat = new THREE.ShaderMaterial({
  uniforms: { uHeads: { value: new Float32Array(MD_N) }, uFade: { value: new Float32Array(MD_N) }, uLen: { value: MD.pathLen }, uK: { value: 1 } },
  vertexShader: `varying float vS; uniform float uLen; void main(){ vS = uv.x * uLen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uHeads[${MD_N}]; uniform float uFade[${MD_N}]; uniform float uK; varying float vS;
    void main(){ float a = 0.0;
      for (int i = 0; i < ${MD_N}; i++) { float d = uHeads[i] - vS; if (d > 0.0 && d < 420.0) a += exp(-d / (40.0 + uHeads[i] * 0.12)) * smoothstep(0.0, 2.0, d) * uFade[i]; }
      a *= uK; gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * a * 5.0, min(a, 1.0)); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
const trailCore = new THREE.Mesh(new THREE.TubeGeometry(MD.path, 1600, 0.42, 6, false), trailMat);
const trailHaloMat = trailMat.clone(); trailHaloMat.uniforms = { uHeads: trailMat.uniforms.uHeads, uFade: trailMat.uniforms.uFade, uLen: trailMat.uniforms.uLen, uK: { value: 0.22 } };
const trailHalo = new THREE.Mesh(new THREE.TubeGeometry(MD.path, 1600, 1.6, 8, false), trailHaloMat);
for (const m of [trailCore, trailHalo]) { m.userData.noAO = true; m.frustumCulled = false; m.renderOrder = 9; scene.add(m); }
const capGlows = [];
for (let i = 0; i < MD_N; i++) capGlows.push(glowSprite(0, -999, 0, 9, 0xcfe6ff, 0.9));
onFrame(t => {
  const p = new THREE.Vector3(), tg = new THREE.Vector3(), mm = new THREE.Matrix4();
  for (let k = 0; k < MD_N; k++) {
    const age = ((t - (k * 2 + 0.4)) % LOOP + LOOP) % LOOP;
    let s = -1, vis = false, fade = 0;
    if (age < 8) { s = 0.5 * MD_ACC * age * age; vis = s < MD.pathLen - 10; fade = 1 - sstep(5.5, 8, age); }
    else if (age > LOOP - 1.6) { s = 0; vis = true; }
    trailMat.uniforms.uHeads.value[k] = s > 0 ? s : -1;
    trailMat.uniforms.uFade.value[k] = fade;
    if (!vis) { capsMesh.setMatrixAt(k, HIDE); capGlows[k].visible = false; continue; }
    const u = clamp(s / MD.pathLen, 0, 1);
    MD.path.getPointAt(u, p); MD.path.getTangentAt(u, tg);
    mm.lookAt(vec(0, 0, 0), tg, vec(0, 1, 0)); mm.setPosition(p.x, p.y + 1.25, p.z);
    capsMesh.setMatrixAt(k, mm);
    capGlows[k].visible = s > 1; capGlows[k].position.set(p.x, p.y + 1.25, p.z);
    capGlows[k].scale.setScalar(6 + Math.min(s, 400) * 0.02);
  }
  capsMesh.instanceMatrix.needsUpdate = true;
});

// ===================== SELF-BUILDING DISTRICT =====================
const SBD = { x: SITE.build.x, z: SITE.build.z, g: SITE.build.h + 1, fab: { x: SITE.fab.x + 0.5, z: SITE.fab.z + 0.5, y: SITE.fab.h + 1 } };
{
  const { x, z, g } = SBD;
  // podium collar and site paving
  disc(x, g - 1, z, 12, M.path, (dx, dz, d) => (Math.abs(dx) + Math.abs(dz)) % 4 === 0 ? M.stoneD : M.path);
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) < 5) continue;
    for (let y = g; y <= g + 1; y++) gset(x + dx, y, z + dz, y === g + 1 ? ((dx + dz) & 1 ? M.gold : M.white) : M.whiteS);
  }
  reserve(x, z, 14);
  // fabricator dome
  const F = SBD.fab;
  SB.gloss.geo(new THREE.SphereGeometry(6.2, 28, 12, 0, TAU, 0, Math.PI / 2), M4(F.x, F.y, F.z), 0xf5f2ea);
  SB.emit.geo(new THREE.TorusGeometry(6.25, 0.2, 4, 48), M4(F.x, F.y + 0.9, F.z, 0, Math.PI / 2), new THREE.Color(1.3, 3.4, 4.4));
  SB.emit.geo(new THREE.TorusGeometry(1.6, 0.3, 6, 24), M4(F.x, F.y + 6.05, F.z, 0, Math.PI / 2), new THREE.Color(2.5, 4.5, 5));
  SB.metal.geo(new THREE.CylinderGeometry(1.9, 1.9, 0.6, 20), M4(F.x, F.y + 5.95, F.z), 0xcfd3d8);
  glowSprite(F.x, F.y + 6.8, F.z, 9, 0x9ff6ff, 0.8);
  SB.gloss.box(F.x + 4.5, F.y + 1.4, F.z - 4.5, 2.4, 2.8, 2.4, 0xeeeae2);
  reserve(F.x, F.z, 8);
}
// one modular floor pattern (identical floors make the sink-and-rebuild loop seamless)
const FLOOR = [];
{
  const ring = (y, r) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) FLOOR.push([i, y, j]); };
  const slab = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) slab.push([i, 0, j]);
  slab.sort((a, b) => (Math.max(Math.abs(a[0]), Math.abs(a[2])) - Math.max(Math.abs(b[0]), Math.abs(b[2]))) || (Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0])));
  FLOOR.push(...slab);
  ring(1, 4); ring(2, 4);
  const sortRing = (a, b) => a[1] - b[1] || Math.atan2(a[2], a[0]) - Math.atan2(b[2], b[0]);
  const walls = FLOOR.splice(81).sort(sortRing);
  FLOOR.push(...walls);
}
const floorCol = ([i, y, j]) => {
  if (y === 0) return Math.max(Math.abs(i), Math.abs(j)) === 4 ? C(0xe8e3d8) : C(0xd9d3c6);
  const corner = Math.abs(i) === 4 && Math.abs(j) === 4;
  if (corner) return C(0xf6f3ec);
  if (y === 2 && (i + j) % 3 === 0) return C(0x6cb64a);
  return (i + j) & 1 ? C(0x86c6ea) : C(0xf6f3ec);
};
const FL_H = 3, FL_N = 9, FL_TOP = SBD.g + 2 + FL_H * (FL_N - 1);
const sbClip = [new THREE.Plane(vec(0, 1, 0), -(SBD.g + 1.4))];
const sbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, clippingPlanes: sbClip });
const sbTower = new THREE.Group();
scene.add(sbTower);
{
  const gb = new GB();
  for (let f = 0; f < FL_N - 1; f++) for (const v of FLOOR) gb.box(SBD.x + v[0] + 0.5, SBD.g + 2 + f * FL_H + v[1] + 0.5, SBD.z + v[2] + 0.5, 1, 1, 1, floorCol(v));
  const m = new THREE.Mesh(gb.build(), sbMat);
  m.castShadow = m.receiveShadow = true;
  sbTower.add(m);
}
const sbCur = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.4 }), FLOOR.length);
sbCur.castShadow = sbCur.receiveShadow = true; sbCur.frustumCulled = false;
FLOOR.forEach((v, i) => sbCur.setColorAt(i, floorCol(v)));
scene.add(sbCur);
const SB_FLY = 60;
const sbFly = makeInst(new THREE.BoxGeometry(0.92, 0.92, 0.92), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: 0x2a5560, emissiveIntensity: 0.5 }), SB_FLY);
for (let i = 0; i < SB_FLY; i++) sbFly.setColorAt(i, C(0xffffff));
const droneGeo = (() => { const g = new GB(); g.box(0, 0, 0, 0.9, 0.28, 0.9, 0x30343c); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.box(a * 0.55, 0.12, b * 0.55, 0.55, 0.06, 0.55, 0xdfe4ea); g.box(0, 0.2, 0, 0.4, 0.12, 0.4, 0xf2f4f6); return g.build(); })();
const droneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
const sbDrones = makeInst(droneGeo, droneMat, SB_FLY * 2);
const flashMesh = makeInst(new THREE.BoxGeometry(1.25, 1.25, 1.25), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 4.5, 5), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), 8, { cast: false, noAO: true });
// cranes / gantry arms
const CRANES = [];
{
  const mastH = FL_TOP + 9 - SBD.g;
  for (const [ox, oz, k] of [[-7, -7, 0], [7, 7, 1]]) {
    const cx = SBD.x + 0.5 + ox, cz = SBD.z + 0.5 + oz;
    for (let y = 0; y < mastH; y += 1.5) { SB.matte.box(cx, SBD.g + y + 0.75, cz, 1.2, 0.18, 1.2, 0xf0c23a); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) SB.matte.box(cx + a * 0.55, SBD.g + y + 0.75, cz + b * 0.55, 0.16, 1.5, 0.16, 0xf0c23a); }
    const jib = new THREE.Group();
    jib.position.set(cx, SBD.g + mastH, cz);
    const jg = new GB();
    jg.box(5.5, 0.3, 0, 14, 0.6, 0.8, 0xf0c23a); jg.box(-3, 0.3, 0, 4, 0.6, 0.8, 0xf0c23a); jg.box(-4.2, -0.3, 0, 1.8, 1.4, 1.4, 0x7d838c);
    jg.box(0, 1.2, 0, 1.4, 1.8, 1.4, 0xf6f3ec); jg.box(9, -2.6, 0, 0.08, 5.2, 0.08, 0x333333); jg.box(9, -5.3, 0, 0.8, 0.4, 0.8, 0x444444);
    const jm = new THREE.Mesh(jg.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    jm.castShadow = true; jib.add(jm); scene.add(jib);
    CRANES.push({ jib, k });
  }
}
onFrame(t => {
  const sink = FL_H * (t / LOOP);
  sbTower.position.y = -sink;
  const FD = 2.6, FR = 2.4, N = FLOOR.length;
  let fi = 0, di = 0, xi = 0;
  const F = SBD.fab;
  const hx = F.x, hy = F.y + 6.6, hz = F.z;
  for (let i = 0; i < N; i++) {
    const v = FLOOR[i], a = (i + 0.5) / N * LOOP;
    const sx = SBD.x + v[0] + 0.5, sz = SBD.z + v[2] + 0.5;
    const slotY = (time) => FL_TOP + v[1] + 0.5 - FL_H * ((((time / LOOP) % 1) + 1) % 1);
    if (a <= t) {
      setInst(sbCur, i, sx, slotY(t), sz);
      const since = t - a;
      if (since < 0.35 && xi < 8) { setInst(flashMesh, xi++, sx, slotY(t), sz, 0, 1 + since * 1.2); }
    } else sbCur.setMatrixAt(i, HIDE);
    // carrying flight
    const tau = ((t - (a - FD)) % LOOP + LOOP) % LOOP;
    if (tau < FD && fi < SB_FLY) {
      const u = ease(tau / FD), A = t + (FD - tau);
      const dy = slotY(A);
      const cy = Math.max(hy, dy) + 9;
      const bx = (1 - u) * (1 - u) * hx + 2 * u * (1 - u) * (sx + hx) / 2 + u * u * sx;
      const by = (1 - u) * (1 - u) * hy + 2 * u * (1 - u) * cy + u * u * dy;
      const bz = (1 - u) * (1 - u) * hz + 2 * u * (1 - u) * (sz + hz) / 2 + u * u * sz;
      setInst(sbFly, fi, bx, by, bz, u * 3);
      sbFly.setColorAt(fi, floorCol(v));
      fi++;
      setInst(sbDrones, di++, bx, by + 0.85, bz, u * 2);
    }
    // empty drone returning to the fabricator
    const tr = ((t - a) % LOOP + LOOP) % LOOP;
    if (tr < FR && di < SB_FLY * 2) {
      const u = ease(tr / FR), dy = slotY(a) + 0.9;
      const cy = Math.max(hy, dy) + 6;
      const bx = (1 - u) * (1 - u) * sx + 2 * u * (1 - u) * (sx + hx) / 2 + u * u * hx;
      const by = (1 - u) * (1 - u) * dy + 2 * u * (1 - u) * cy + u * u * (hy + 0.4);
      const bz = (1 - u) * (1 - u) * sz + 2 * u * (1 - u) * (sz + hz) / 2 + u * u * hz;
      setInst(sbDrones, di++, bx, by, bz, -u * 2);
    }
  }
  for (; fi < SB_FLY; fi++) sbFly.setMatrixAt(fi, HIDE);
  for (; di < SB_FLY * 2; di++) sbDrones.setMatrixAt(di, HIDE);
  for (; xi < 8; xi++) flashMesh.setMatrixAt(xi, HIDE);
  sbCur.instanceMatrix.needsUpdate = sbFly.instanceMatrix.needsUpdate = sbDrones.instanceMatrix.needsUpdate = flashMesh.instanceMatrix.needsUpdate = true;
  if (sbFly.instanceColor) sbFly.instanceColor.needsUpdate = true;
  for (const c of CRANES) c.jib.rotation.y = (c.k ? Math.PI : 0) + 0.7 * osc(t, 1, c.k * 0.35) + 0.4;
});
addBeam(SBD.x + 0.5, FL_TOP + 3.2, SBD.z + 0.5 + 5.5);
addBeam(MD.station.x, gY(MD.station.x, MD.station.z) + 3, MD.station.z);
