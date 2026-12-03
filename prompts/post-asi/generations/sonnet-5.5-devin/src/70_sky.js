/* ========= orbital ring + station + moon, voxel clouds, cloud gardens, crystals, upward waterfall ========= */
const dirSky = (azD, elD) => { const a = azD * DEG, e = elD * DEG; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
function buildSkyObjects() {
  /* moon */
  const MD = 3200, mp = dirSky(-13, 2.6).multiplyScalar(MD);
  moon.position.copy(mp); moon.scale.setScalar(0.92);
  moonHalo.position.copy(mp).multiplyScalar(0.99); moonHalo.scale.setScalar(620); moonHalo.lookAt(0, 0, 0);
  /* sky-space light for the station */
  const sl = new THREE.DirectionalLight(new THREE.Color(1.0, 0.86, 0.66), 3.2); sl.position.set(-0.4, 0.5, 0.7).multiplyScalar(100); skyScene.add(sl);
  skyScene.add(new THREE.HemisphereLight(0x9ab8ff, 0x6a4a60, 0.9));
  /* orbital ring: a thin segmented band arcing over the sky */
  const D = 2700, cp = [[-54, -9], [-36, -2.5], [-14, 2.6], [10, 5.4], [32, 4.6], [54, 0.0]].map(([a, e]) => dirSky(a, e).multiplyScalar(D));
  const curve = new THREE.CatmullRomCurve3(cp, false, 'centripetal');
  const ringM = new THREE.ShaderMaterial({
    uniforms: { uPh }, fog: false,
    vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform float uPh;
      float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
      void main(){ float seg = floor(vUv.x * 520.0), f = fract(vUv.x * 520.0);
        float gap = smoothstep(0.0, 0.06, f) * smoothstep(1.0, 0.94, f);
        float top = clamp(vN.y * 0.6 + 0.55, 0.0, 1.0);
        vec3 col = mix(vec3(0.42, 0.45, 0.62), vec3(2.6, 2.1, 1.5), top) * (0.75 + 0.25 * h(seg));
        float win = step(0.93, h(seg * 1.7)) * 4.0; col += vec3(1.0, 0.85, 0.45) * win * step(0.4, f) * step(f, 0.6);
        float pulse = step(0.985, h(seg * 3.1 + floor(fract(uPh) * 8.0))); col += vec3(0.5, 1.4, 2.0) * pulse * 3.0;
        gl_FragColor = vec4(col * gap, 1.0); }`
  });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 6.5, 6, false), ringM); tube.frustumCulled = false; tube.renderOrder = -4; skyScene.add(tube);
  /* station */
  const st = new THREE.Group(); const sp = curve.getPointAt(0.60); st.position.copy(sp);
  const mat = (c, m = 0.6, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 70, 12), mat(0xe9edf3)); hub.rotation.z = Math.PI / 2; st.add(hub);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(5, 9, 14, 12), mat(0xe8b84a, 0.9, 0.3)); nose.rotation.z = Math.PI / 2; nose.position.x = 42; st.add(nose);
  const ringH = new THREE.Mesh(new THREE.TorusGeometry(34, 4.4, 8, 36), mat(0xf4f6fa)); ringH.rotation.y = Math.PI / 2; st.add(ringH);
  const spokes = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2, 68, 2), mat(0xcfd6df)); b.rotation.x = k * Math.PI / 4; spokes.add(b); } st.add(spokes);
  const panel = (x, y) => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.BoxGeometry(70, 1.6, 26), mat(0x1b3f8a, 0.4, 0.2)); g.add(p); const lines = new THREE.Mesh(new THREE.BoxGeometry(70.5, 1.8, 1.0), mat(0xe8b84a, 0.9, 0.3)); g.add(lines); g.position.set(x, y, 0); return g; };
  const pa = panel(-10, 38), pb = panel(-10, -38); st.add(pa, pb);
  for (const [px, py, pz] of [[0, 0, 14], [0, 0, -14], [-26, 0, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(12, 10, 10), mat(0xf4f1ea)); m.position.set(px, py, pz); st.add(m); }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.6) })); lamp.position.set(52, 0, 0); st.add(lamp);
  st.lookAt(st.position.clone().add(new THREE.Vector3(0, 0, -1))); st.rotation.set(0.1, 0.4, 0.15);
  st.scale.setScalar(1.4); skyScene.add(st);
  onTime(t => { ringH.rotation.x = TAU * ph(t); spokes.rotation.x = TAU * ph(t); });
}

/* ------------------------------------------------------------- voxel clouds */
function cloudVB(seed) {
  const r = rng(seed), vb = new VB(34, 12, 22);
  const n = 7 + Math.floor(r() * 5);
  for (let k = 0; k < n; k++) { const cx = 7 + r() * 20, cz = 5 + r() * 12, cy = 3 + r() * 3, rx = 3.5 + r() * 4.5, ry = 2 + r() * 2.2, rz = 3 + r() * 3.2; vb.ell(cx, cy, cz, rx, ry, rz, 0, (x, y, z) => { const t = clamp((y - 0) / 8, 0, 1); return V(mixHex(0xcfd9ee, 0xfffaf2, t * 0.9 + hash3(x, y, z, 2) * 0.1), 1); }); }
  for (let y = 0; y < 2; y++) for (let z = 0; z < 22; z++) for (let x = 0; x < 34; x++) if (vb.get(x, y, z) && hash3(x, y, z, 7) < 0.3) vb.set(x, y, z, 0);
  return vb;
}
const CLOUDS = [];
function buildClouds() {
  const tpl = [1, 2, 3, 4, 5, 6].map(sd => meshVB(cloudVB(sd * 31), { s: 1.4, px: 17, py: 0, pz: 11, jit: 0.04 }).solid);
  const r = rng(4711);
  const spots = [], pc = new THREE.PerspectiveCamera(CAMP.fov, OUT_W / OUT_H, 1, 5000), pv = new THREE.Vector3();
  const hidesIsland = (x, y, z) => { for (const az of [-20, 0, 20]) { const a = az * DEG, el = CAMP.elev * DEG, D = CAMP.dist; pc.position.set(CAMP.tx + D * Math.cos(el) * Math.sin(a), CAMP.ty + D * Math.sin(el), CAMP.tz + D * Math.cos(el) * Math.cos(a)); pc.lookAt(CAMP.tx, CAMP.ty, CAMP.tz); pc.updateMatrixWorld(); pc.updateProjectionMatrix(); pv.set(x, y, z); const d0 = pv.distanceTo(pc.position); pv.project(pc); if (Math.abs(pv.x) < 0.8 && pv.y > -0.72 && pv.y < 0.5 && d0 < D + 140) return true; } return false; };
  for (let i = 0; i < 40; i++) {
    let x, y, z, ok = false, tries = 0;
    while (!ok && tries++ < 40) { x = (r() * 2 - 1) * 380; z = -260 + r() * 520; y = -125 + r() * 270; const blockZone = Math.abs(x) < 262 && z > -170 && y > -140 && y < 150; const nearTether = Math.hypot(x + 147, z - 50) < 14; ok = !blockZone && !nearTether && !hidesIsland(x, y, z); }
    spots.push([x, y, z, 1.0 + r() * 1.8, tpl[i % 6], r() * TAU, r() < 0.5 ? 1 : -1]);
  }
  const m = new THREE.Mesh(tpl[0], MAT.soft);
  for (const [x, y, z, sc, geo, ph0, dir] of spots) {
    const mesh = new THREE.Mesh(geo, MAT.soft); mesh.scale.set(sc * 0.8, sc * 0.65, sc * 0.8); mesh.castShadow = false; mesh.receiveShadow = false; mesh.position.set(x, y, z); mesh.rotation.y = ph0 * 0.2; world.add(mesh); CLOUDS.push({ mesh, x, y, z, ph0, dir });
  }
  onTime(t => { for (const c of CLOUDS) { c.mesh.position.x = c.x + 7 * Math.sin(TAU * (t / LOOP + c.ph0 / TAU)) * c.dir; c.mesh.position.y = c.y + 1.2 * Math.sin(TAU * (2 * t / LOOP + c.ph0)); } });
}

/* ------------------------------------------------------------ cloud gardens */
function buildCloudGardens() {
  const defs = [[-208, 50, 34, 1], [214, 80, -4, 2], [-128, 142, -52, 3]];
  const r = rng(321), items = [];
  for (const [x, y, z, id] of defs) {
    const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
    const vs = 0.5, n = 40, c = 20, vb = new VB(n, 40, n), R = 11;
    for (let zz = 0; zz < n; zz++) for (let xx = 0; xx < n; xx++) {
      const d = Math.hypot(xx - c, zz - c), Re = R + 1.2 * Math.sin(Math.atan2(zz - c, xx - c) * 3 + id); if (d > Re) continue;
      const depth = Math.round(5 * (1 - (d / Re) ** 2));
      for (let y = 8 - depth; y <= 8; y++) vb.set(xx, y, zz, V(y < 7 ? (d > Re - 2 ? 0xe8b84a : 0xf4f1ea) : 0xf4f1ea));
      vb.set(xx, 9, zz, V(pickp(GARDEN_GREENS, xx, 9, zz)));
      if (hash3(xx, id, zz, 3) < 0.12 && d < Re - 1.5) vb.set(xx, 10, zz, V(pickp(BLOSSOM, xx, 3, zz)));
      if (d > Re - 1.4 && (xx + zz) % 2 === 0) vb.set(xx, 10, zz, V(0xffffff));
    }
    vb.cylY(c - 3, c + 2, 10, 15, 0.9, V(0x7a5636)); vb.sphere(c - 3, 17, c + 2, 3.2, V(0x3fae44), (a, b, d2) => V(mixHex(0x2f8e3c, 0x86e058, hash3(a, b, d2, 4))));
    vb.box(c + 3, 10, c - 3, c + 8, 14, c + 2, V(0xfbf8f0)); vb.box(c + 2, 14, c - 4, c + 9, 16, c + 3, V([0xe8684a, 0x3fb0a0, 0x8a7ad8][id - 1])); vb.set(c + 5, 12, c + 2, V(0xffc870, 2));
    vb.cylY(c + 4, c + 5, 10, 11, 2.4, V(0x5ec6ff));
    g.add(build(vb, { s: vs, px: c, py: 0, pz: c, mat: MAT.soft, jit: 0.04 }));
    /* balloons */
    const bs = new VB(18, 20, 18); bs.sphere(9, 10, 9, 8.4, V(0xffffff), (a, b, d2) => V(Math.abs(b - 10) < 1.2 ? 0xe8b84a : (Math.floor(Math.atan2(d2 - 9, a - 9) / (TAU / 8) + 8) % 2 ? 0xffffff : [0xffd9e6, 0xd6ecff, 0xfff0c0][id - 1])));
    const bg = meshVB(bs, { s: 0.5, px: 9, py: 10, pz: 9, jit: 0.03 }).solid, pts = [];
    const balloons = [];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, bx = Math.cos(a) * 6.2, bz = Math.sin(a) * 6.2, by = 17 + (k % 2) * 2.5; const m = new THREE.Mesh(bg, MAT.soft); m.position.set(bx, by, bz); m.castShadow = true; g.add(m); balloons.push(m); pts.push(bx * 0.9, by - 4.6, bz * 0.9, Math.cos(a) * 5.4, 3.0, Math.sin(a) * 5.4); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe8d8b0 })));
    items.push({ g, x, y, z, id, balloons });
    addAgent(still(x + 1, z - 1, 0.8, 3, y + 3.0, 0, id * 0.2)); addAgent(stroll([[x - 2, z + 2], [x + 2, z + 3]], id * 0.3, y + 3.0));
  }
  onTime(t => { for (const it of items) { const a = TAU * (t / LOOP + it.id * 0.31); it.g.position.set(it.x + 5 * Math.cos(a), it.y + 1.6 * Math.sin(a * 2), it.z + 4 * Math.sin(a)); it.g.rotation.y = 0.25 * Math.sin(a + it.id); it.balloons.forEach((b, k) => b.position.y = (17 + (k % 2) * 2.5) + 0.35 * Math.sin(TAU * (2 * t / LOOP + k * 0.2))); } });
}

/* ------------------------------------------------------ levitation crystals */
function buildCrystals() {
  const spots = [[-100, 24], [-62, 40], [-20, 43], [24, 44], [64, 41], [102, 30], [-132, 40], [130, 40], [-40, 6], [50, 4]];
  const parts = [];
  const mkC = (r, L) => { const hexA = new THREE.CylinderGeometry(r, r, L * 0.55, 6, 1), capT = new THREE.CylinderGeometry(0.01, r, L * 0.3, 6, 1).translate(0, L * 0.55 / 2 + L * 0.15, 0), capB = new THREE.CylinderGeometry(r, 0.01, L * 0.22, 6, 1).translate(0, -L * 0.55 / 2 - L * 0.11, 0); const g = BGU.mergeGeometries([hexA, capT, capB].map(x => x.toNonIndexed())); return g; };
  const crMat = new THREE.ShaderMaterial({
    fog: true, uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh, uSun: { value: SUN_DIR } }),
    vertexShader: `varying vec3 vP; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vP = (modelViewMatrix * vec4(position, 1.0)).xyz; vW = position; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uPh; varying vec3 vP; varying vec3 vW;
      #include <fog_pars_fragment>
      void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); vec3 V = normalize(-vP); float fr = pow(1.0 - abs(dot(n, V)), 2.0);
        float pulse = 0.5 + 0.5 * sin(6.2831853 * (uPh * 2.0) + vW.y * 0.15);
        vec3 col = mix(vec3(0.82, 0.93, 1.0), vec3(1.0), fr) * (0.85 + 0.9 * pulse) + vec3(0.4, 0.8, 1.0) * fr * 1.1;
        col *= 0.75 + 0.5 * abs(n.x * 0.7 + n.y * 0.3);
        gl_FragColor = vec4(col, 1.0);
      #include <fog_fragment>
      }`
  });
  const halo = new Soft(spots.length, { add: true, order: 7 }); const placed = [];
  spots.forEach(([x, z], i) => {
    const gx = wx2g(x), gz = wz2g(z); if (!inGrid(gx, gz) || HT[ci(gx, gz)] < -900) return;
    const by = BT[ci(gx, gz)], L = 22 + (i % 3) * 6, rad = 3.4 + (i % 2) * 1.2;
    const m = new THREE.Mesh(mkC(rad, L), crMat); const dir = new THREE.Vector3(x * 0.0035, -1, z * 0.006 + 0.1).normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.set(x, by, z).addScaledVector(dir, L * 0.45 - 3);
    world.add(m); placed.push({ x: m.position.x, y: m.position.y, z: m.position.z, L });
  });
  onTime(t => { placed.forEach((p, i) => { const pulse = 0.5 + 0.5 * Math.sin(TAU * (2 * t / LOOP)); halo.set(i, p.x, p.y, p.z, 14 + 3 * pulse, 0.28, 0.75, 0.9, 1.0); }); halo.upload(); });
}

/* ------------------------------------------------------ upward waterfall */
function buildUpFall() {
  const lip = findLip(122, 12, 1, 0.12); if (!lip) return;
  const x0 = lip[0] + 1.0, z0 = lip[1] + 0.2, y0 = groundY(lip[0] - 1, lip[1]) + 0.5;
  const N = 520, mh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0xffffff }), N); mh.frustumCulled = false; mh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); world.add(mh);
  const H = 58, cc = new THREE.Color(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3();
  onTime(t => {
    for (let i = 0; i < N; i++) {
      const s = fract(i / N + t / LOOP * 1), jr = hash3(i, 1, 2, 3), ph1 = jr * TAU;
      const rad = (0.8 + 4.6 * Math.pow(s, 0.8)) * (0.55 + 0.45 * hash3(i, 5, 6, 7)), ang = TAU * (2.4 * s + t / LOOP * 1 * 1) + ph1 * 0.0 + jr * 0.8;
      const lift = Math.pow(s, 1.25) * H, off = 5 * Math.sin(s * 2.4);
      const x = x0 + Math.cos(ang) * rad + off * 0.4, y = y0 + 0.4 + lift, z = z0 + Math.sin(ang) * rad + 1.5 * s * 6 * 0.3;
      const sc = smooth(0, 0.06, s) * (1 - smooth(0.9, 1.0, s)) * (0.8 + 0.5 * hash3(i, 9, 9, 9));
      P.set(x, y, z); S1.set(sc, sc, sc); m4.compose(P, q0, S1); mh.setMatrixAt(i, m4);
      const g = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * (s * 6 + t / LOOP * 3 + jr)));
      cc.setRGB(0.25 + 0.55 * g, 0.75 + 0.7 * g, 0.95 + 0.8 * g); mh.setColorAt(i, cc);
    }
    mh.instanceMatrix.needsUpdate = true; mh.instanceColor.needsUpdate = true;
  });
  /* the cloud it rises into */
  const cm = new THREE.Mesh(meshVB(cloudVB(77), { s: 1.4, px: 17, py: 0, pz: 11, jit: 0.04 }).solid, MAT.soft); cm.position.set(x0 + 4, y0 + H + 4, z0 + 2); cm.scale.set(1.2, 1.0, 1.2); world.add(cm);
  onTime(t => { cm.position.y = y0 + H + 2 + 0.6 * sinT(t, 2); });
  /* rim pool */
  const pool = new Soft(24, { order: 7 });
  onTime(t => { for (let i = 0; i < 24; i++) { const a = TAU * (i / 24 + t / LOOP), rr = 2.0 + 0.8 * Math.sin(i * 3.1); pool.set(i, x0 + Math.cos(a) * rr, y0 + 0.5, z0 + Math.sin(a) * rr, 3.4, 0.28, 0.85, 1, 1); } pool.upload(); });
}
