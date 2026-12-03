/* ============== THE STEWARD (ring + core + beams), FUSION TEMPLE, ELEVATOR ============== */
const emissiveMat = (o = {}) => new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, o));
const SC = { x: LAY.steward.x, z: LAY.steward.z, hover: 14, R: 40, r: 6.0 };
SC.cy = LAY.steward.y + SC.hover + SC.R + SC.r;
const ringGlowMat = new THREE.ShaderMaterial({
  fog: true,
  uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh, uK: { value: 1 } }),
  vertexShader: `varying vec2 vP;
    #include <fog_pars_vertex>
    void main(){ vP = position.xy; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `uniform float uPh; uniform float uK; varying vec2 vP;
    #include <fog_pars_fragment>
    void main(){ float a = atan(vP.y, vP.x); float w = 0.55 + 0.45 * sin(a * 12.0 - uPh * 6.2831853 * 3.0); float w2 = 0.5 + 0.5 * sin(a * 4.0 + uPh * 6.2831853 * 2.0);
      vec3 col = vec3(1.0, 0.86, 0.55) * (1.3 + 1.9 * w * w2) * uK; gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
    }`
});
let stewardRing, stewardSpin, stewardCoreMat, coreGroup;
function buildSteward() {
  const vs = 0.5, R = SC.R, r = SC.r;
  const half = Math.ceil((R + r + 1) / vs), N = half * 2, M = Math.ceil((r + 1) / vs) * 2, mz = M / 2;
  const cer = new VB(N, N, M), gold = new VB(N, N, M), glow = new VB(N, N, M);
  const NS = 24;
  for (let z = 0; z < M; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x + 0.5 - half) * vs, dy = (y + 0.5 - half) * vs, dz = (z + 0.5 - mz) * vs;
    const rho = Math.hypot(dx, dy) - R;
    const sq = rho * rho + dz * dz; if (sq > r * r) continue;
    const th = Math.atan2(dy, dx), f = fract(th / (TAU / NS) + 100);
    const seg = Math.floor(fract(th / TAU + 1) * NS) % 2;
    const inner = rho < 0;
    const rr = Math.sqrt(sq);
    if (Math.abs(dz) > r * 0.72 && Math.abs(rho) < 1.15 && rr > r - 1.05) { glow.set(x, y, z, V(0xffe9b0)); continue; }
    if (f < 0.05 || f > 0.95) { gold.set(x, y, z, V(rr > r - 0.9 ? 0xf0b840 : 0xc89a30)); continue; }
    if (inner && Math.abs(dz) < 1.6 && rr > r - 1.2) { gold.set(x, y, z, V(0xe8b040)); continue; }
    if (!inner && Math.abs(dz) < 0.8 && rr > r - 1.0) { gold.set(x, y, z, V(0xd9a43a)); continue; }
    let c = seg % 2 ? 0xf8f5ee : 0xeeeae0;
    if (rr > r - 0.8 && Math.abs(f - 0.5) < 0.04) c = 0xcfd6df;
    if (hash3(seg, Math.round(rho * 2), Math.round(dz * 2), 4) < 0.05 && rr > r - 0.8) c = 0xdfe6ee;
    cer.set(x, y, z, V(c));
  }
  stewardRing = new THREE.Group(); stewardSpin = new THREE.Group();
  const o = { s: vs, px: half, py: half, pz: mz, jit: 0.025, ao: true };
  const gC = build(cer, Object.assign({ mat: MAT.ceramic }, o)); const gG = build(gold, Object.assign({ mat: MAT.gold }, o));
  const gl = meshVB(glow, Object.assign({}, o, { ao: false, jit: 0 })).solid;
  const glowMesh = new THREE.Mesh(gl, ringGlowMat); glowMesh.frustumCulled = false;
  stewardSpin.add(gC, gG, glowMesh);
  stewardRing.add(stewardSpin);
  stewardRing.position.set(SC.x, SC.cy, SC.z);
  world.add(stewardRing);
  /* core */
  coreGroup = new THREE.Group(); coreGroup.position.copy(stewardRing.position); world.add(coreGroup);
  const cv = new VB(34, 34, 34); cv.sphere(16.5, 16.5, 16.5, 8.2, V(0xffffff));
  const cg = meshVB(cv, { s: 0.42, px: 17, py: 17, pz: 17, ao: false, jit: 0 }).solid;
  stewardCoreMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1) });
  const coreMesh = new THREE.Mesh(cg, stewardCoreMat); coreGroup.add(coreMesh); coreGroup.coreMesh = coreMesh;
  coreGroup.gimbals = [];
  [[8.2, 1, 0.5, 0.0], [10.4, -2, -0.4, 0.8], [12.8, 1, 0.9, -0.5]].forEach(([rad, k, tx, tz], i) => {
    const n = Math.ceil(rad / 0.25) * 2 + 6, vb = new VB(n, n, 8);
    for (let z = 0; z < 8; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (x + 0.5 - n / 2) * 0.25, dy = (y + 0.5 - n / 2) * 0.25, dz = (z + 0.5 - 4) * 0.25; if ((Math.hypot(dx, dy) - rad) ** 2 + dz * dz <= 0.5 * 0.5) vb.set(x, y, z, V(i === 1 ? 0xffe9b0 : 0xf0b840)); }
    const gg = build(vb, { s: 0.25, px: n / 2, py: n / 2, pz: 4, mat: MAT.gold, jit: 0.02, ao: false });
    const holder = new THREE.Group(); holder.add(gg); holder.rotation.set(tx, 0, tz);
    const inner = new THREE.Group(); inner.add(holder); coreGroup.add(inner); coreGroup.gimbals.push({ inner, holder, k });
  });
  coreGroup.halo = new Soft(3, { add: true, order: 8 });
  onTime(t => {
    const p = ph(t), a = sinT(t);
    const camAz = CAMP.azAmp * a * DEG;
    stewardRing.position.y = SC.cy + 0.9 * sinT(t, 1, 0.1);
    stewardRing.rotation.y = -0.55 * camAz + 0.18 * sinT(t, 1, 0.33);
    stewardRing.rotation.x = 0.03 * sinT(t, 1, 0.6);
    stewardSpin.rotation.z = -TAU / 4 * p;
    coreGroup.position.copy(stewardRing.position);
    const pulse = 0.5 + 0.5 * Math.sin(TAU * (2 * p));
    const pk = 6.5 + 3.5 * pulse;
    stewardCoreMat.color.setRGB(pk, pk * 0.9, pk * 0.62);
    coreMesh.scale.setScalar(1 + 0.045 * pulse);
    ringGlowMat.uniforms.uK.value = 0.85 + 0.35 * pulse;
    coreGroup.gimbals.forEach((g, i) => { g.inner.rotation.y = TAU * g.k * p; g.inner.rotation.x = 0.4 * i; });
    const h = coreGroup.halo, cp = coreGroup.position;
    h.set(0, cp.x, cp.y, cp.z, 34 + 6 * pulse, 0.36, 1, 0.84, 0.5);
    h.set(1, cp.x, cp.y, cp.z, 90 + 10 * pulse, 0.08, 1, 0.8, 0.42);
    h.set(2, cp.x, cp.y, cp.z, 220, 0.045, 1, 0.78, 0.5);
    h.upload();
  });
}

/* ---------------------------------------------------------------- beams */
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uPh, uK: { value: 1 } },
  vertexShader: `varying vec2 vUv; varying float vSeed; void main(){ vUv = uv; vSeed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11 + instanceMatrix[1].y * 0.013; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform float uPh; uniform float uK; varying vec2 vUv; varying float vSeed;
    void main(){ float v = vUv.y; float T = 6.2831853;
      float band = smoothstep(0.55, 1.0, sin(T * (v * 9.0 - uPh * 4.0) + vSeed));
      float shim = 0.65 + 0.35 * sin(T * (v * 23.0 + uPh * 8.0) + vSeed * 3.0);
      float fade = smoothstep(0.0, 0.08, v) * (0.55 + 0.45 * smoothstep(1.0, 0.7, v));
      float I = (0.22 * shim + 0.75 * band) * fade * uK;
      vec3 col = mix(vec3(1.0, 0.82, 0.5), vec3(0.8, 0.95, 1.0), band * 0.5) * I * 1.7;
      gl_FragColor = vec4(col, 1.0); }`
});
let beamMesh;
const BEAM_TARGETS = [];
function buildBeams() {
  const src = new THREE.Vector3(SC.x, SC.cy, SC.z);
  const geo = new THREE.CylinderGeometry(0.17, 0.17, 1, 5, 1, true); geo.translate(0, 0.5, 0);
  const T = BEAM_TARGETS.filter(t => isFinite(t.x));
  beamMesh = new THREE.InstancedMesh(geo, beamMat, T.length); beamMesh.frustumCulled = false; beamMesh.renderOrder = 9;
  const up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  T.forEach((tg, i) => {
    const dir = new THREE.Vector3(tg.x, tg.y, tg.z).sub(src), len = dir.length(); dir.normalize();
    q.setFromUnitVectors(up, dir); s.set(1, len, 1); m.compose(src, q, s); beamMesh.setMatrixAt(i, m);
  });
  world.add(beamMesh);
  const disc = new THREE.InstancedMesh(new THREE.RingGeometry(1.4, 1.9, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.1), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), T.length);
  T.forEach((tg, i) => { m.compose(new THREE.Vector3(tg.x, tg.y + 0.15, tg.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); disc.setMatrixAt(i, m); });
  disc.frustumCulled = false; disc.renderOrder = 9; world.add(disc);
  onTime(t => { beamMat.uniforms.uK.value = 0.85 + 0.2 * sinT(t, 2); disc.material.opacity = 0.55 + 0.3 * sinT(t, 2, 0.2); });
}

/* ---------------------------------------------------------- fusion temple */
const plasmaMat = new THREE.ShaderMaterial({
  fog: true,
  uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh }),
  vertexShader: `varying vec3 vL; varying vec3 vN; varying vec3 vV;
    #include <fog_pars_vertex>
    void main(){ vL = position; vN = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(position,1.); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `uniform float uPh; varying vec3 vL; varying vec3 vN; varying vec3 vV;
    #include <fog_pars_fragment>
    void main(){ float T = 6.2831853; float a = atan(vL.y, vL.x);
      float f = 0.5 + 0.5 * sin(a * 8.0 - uPh * T * 3.0 + sin(vL.z * 1.6 + uPh * T) * 2.0);
      float g = 0.5 + 0.5 * sin(a * 3.0 + uPh * T * 2.0 + vL.z * 2.0);
      float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
      vec3 col = mix(vec3(0.9, 0.1, 0.85), vec3(0.45, 0.25, 1.0), g) * (2.2 + 3.0 * f) + vec3(1.0, 0.7, 1.0) * fr * 1.6;
      gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
    }`
});
let plasmaLight;
function buildTemple() {
  const P = LAY.plaza, y0 = P.y;
  const g = new THREE.Group(); g.position.set(P.x, y0, P.z); world.add(g);
  const vs = 0.5, Rd = 12.5, half = 32, n = 64, hy = 34, rv = Rd / vs, base = 5;
  const st = new VB(n, hy, n), gl = new VB(n, hy, n), wh = new VB(n, hy, n);
  st.cylY(half, half, 0, base, 28, V(0xe9e2d0), (x, y, z) => (Math.hypot(x - half, z - half) > 25.5 ? V(0xc9bfa6) : V(y === base - 1 ? 0xf2ecde : 0xe0d8c4)));
  st.ringY(half, half, base, base + 2, 24, 2, V(0xe8b84a));
  for (let z = 0; z < n; z++) for (let y = base; y < hy; y++) for (let x = 0; x < n; x++) {
    const dx = x + 0.5 - half, dy = y - base + 0.5, dz = z + 0.5 - half, d = Math.hypot(dx, dy, dz);
    if (d > rv || d <= rv - 1.4) continue;
    const a = Math.atan2(dz, dx), rib = fract(a / (TAU / 16)) < 0.07;
    const hoop = Math.abs(dy - 7) < 0.7 || Math.abs(dy - 14) < 0.7 || Math.abs(dy - 20) < 0.7;
    if (rib || hoop) wh.set(x, y, z, V(rib ? 0xf4f0e6 : 0xe8b84a)); else gl.set(x, y, z, GL(0xbfe6ff));
  }
  const o = { s: vs, px: half, py: 0, pz: half, jit: 0.04 };
  g.add(build(st, Object.assign({ mat: MAT.vox }, o)));
  g.add(build(wh, Object.assign({ mat: MAT.ceramic }, o)));
  g.add(build(gl, Object.assign({ mat: MAT.glass, glassMat: MAT.glass }, o)));
  const dh = base * vs;
  const Rt = 5.4, rt = 2.0, ty = dh + 5.4;
  const pm = new THREE.Mesh(new THREE.TorusGeometry(Rt, rt * 0.6, 18, 72), plasmaMat); pm.rotation.x = Math.PI / 2; pm.position.y = ty; g.add(pm);
  const pm2 = new THREE.Mesh(new THREE.TorusGeometry(Rt, rt * 0.2, 10, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 5) })); pm2.rotation.x = Math.PI / 2; pm2.position.y = ty; g.add(pm2);
  const cvb = new VB(48, 24, 48), cs = 0.35, cc = 24;
  for (let z = 0; z < 48; z++) for (let y = 0; y < 24; y++) for (let x = 0; x < 48; x++) {
    const dx = (x + 0.5 - cc) * cs, dz = (z + 0.5 - cc) * cs, dy = (y + 0.5 - 12) * cs, rho = Math.hypot(dx, dz) - Rt, a = Math.atan2(dz, dx);
    const q = Math.sqrt(rho * rho + dy * dy);
    if (q < rt * 0.95 || q > rt * 1.22) continue;
    const f = fract(a / (TAU / 16));
    if (f > 0.2) continue;
    cvb.set(x, y, z, V(f < 0.07 ? 0xe8b84a : 0xe9eef5));
  }
  const coils = build(cvb, { s: cs, px: 24, py: 12, pz: 24, mat: MAT.ceramic, jit: 0.02 }); coils.position.y = ty; g.add(coils);
  const col = new VB(12, 16, 12); col.cylY(6, 6, 0, 16, 2.6, V(0xf3efe5), (x, y, z) => (y % 5 === 4 ? V(0xe8b84a) : V(0xf3efe5))); col.cylY(6, 6, 0, 3, 5, V(0xe8e2d2));
  const cm = build(col, { s: 0.5, px: 6, py: 0, pz: 6, mat: MAT.ceramic }); cm.position.y = dh; g.add(cm);
  plasmaLight = new THREE.PointLight(0xc040ff, 900, 52, 2); plasmaLight.position.set(P.x, y0 + ty, P.z); world.add(plasmaLight);
  const halo = new Soft(2, { add: true, order: 8 });
  onTime(t => {
    plasmaLight.intensity = 800 * (1 + 0.12 * sinT(t, 3));
    halo.set(0, P.x, y0 + ty, P.z, 26, 0.6, 1, 0.3, 1); halo.set(1, P.x, y0 + ty, P.z, 60, 0.14, 0.8, 0.3, 1); halo.upload();
  });
  BEAM_TARGETS.push({ x: P.x, y: y0 + 13.5, z: P.z });
}

/* ----------------------------------------------------------- space elevator */
function buildElevator() {
  const E = LAY.elevator, gy = Math.max(groundY(E.x, E.z), 8);
  const g = new THREE.Group(); g.position.set(E.x, gy, E.z); world.add(g);
  const vs = 0.5, n = 64, vb = new VB(n, 52, n), gd = new VB(n, 52, n), gl = new VB(n, 52, n), c = 32;
  vb.cylY(c, c, 0, 5, 28, V(0xf4f1ea), (x, y, z) => (Math.hypot(x - c, z - c) > 25.5 ? V(0xe9e4d8) : V(y === 4 ? 0xffffff : 0xe3dfd3)));
  vb.cylY(c, c, 5, 16, 12, V(0xf8f6f0)); vb.cylY(c, c, 16, 22, 9, V(0xffffff)); vb.cylY(c, c, 22, 52, 4, V(0xf6f3ec));
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; vb.line(c + Math.cos(a) * 24, 5, c + Math.sin(a) * 24, c + Math.cos(a) * 5, 36, c + Math.sin(a) * 5, V(0xf4f1ea), 1.1); }
  gd.ringY(c, c, 5, 7, 26.5, 2, V(0xe8b84a)); gd.ringY(c, c, 15, 17, 12, 1.6, V(0xe8b84a)); gd.cylY(c, c, 46, 52, 4, V(0xe8b84a));
  gl.ringY(c, c, 4, 5, 28, 1.4, V(0x7fe9ff)); gl.ringY(c, c, 11, 12, 12, 1.4, V(0xfff0c0));
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; gl.set(c + Math.cos(a) * 19, 5, c + Math.sin(a) * 19, V(0xffffff)); }
  const o = { s: vs, px: c, py: 0, pz: c, jit: 0.03 };
  g.add(build(vb, Object.assign({ mat: MAT.ceramic }, o))); g.add(build(gd, Object.assign({ mat: MAT.gold }, o)));
  g.add(new THREE.Mesh(meshVB(gl, Object.assign({}, o, { ao: false, jit: 0 })).solid, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3, 3, 3) })));
  const tm = new THREE.ShaderMaterial({
    fog: true, uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh }),
    vertexShader: `varying float vY;
      #include <fog_pars_vertex>
      void main(){ vY = position.y; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying float vY; uniform float uPh;
      #include <fog_pars_fragment>
      void main(){ float b = smoothstep(0.7, 1.0, sin(vY * 0.35 - uPh * 6.2831853 * 6.0)); vec3 col = mix(vec3(1.0, 0.97, 0.9), vec3(0.6, 0.95, 1.0) * 3.0, b * 0.8); gl_FragColor = vec4(col * 1.05, 1.0);
      #include <fog_fragment>
      }`
  });
  const H = 3000, topY = gy + 24;
  const tether = new THREE.Mesh(new THREE.BoxGeometry(0.7, H, 0.7), tm); tether.position.set(E.x, topY - 4 + H / 2, E.z); tether.frustumCulled = false; world.add(tether);
  const pv = new VB(14, 26, 14);
  pv.cylY(7, 7, 2, 22, 5, V(0xf8f6f0)); pv.cylY(7, 7, 0, 3, 3, V(0xf0b840)); pv.cylY(7, 7, 22, 25, 3, V(0xf8f6f0)); pv.cylY(7, 7, 8, 12, 5.4, V(0x9fe9ff, 3)); pv.cylY(7, 7, 22, 26, 1.5, V(0xe8b84a));
  const podMesh = new THREE.InstancedMesh(meshVB(pv, { s: 0.38, px: 7, py: 0, pz: 7, jit: 0.02 }).solid, MAT.ceramic, 10); podMesh.castShadow = true; podMesh.frustumCulled = false; world.add(podMesh);
  const ty0 = topY, span = 620, m4 = new THREE.Matrix4();
  onTime(t => {
    for (let i = 0; i < 10; i++) {
      const up = i < 5, off = (i % 5) / 5 + (up ? 0 : 0.1);
      let u = fract(t / LOOP + off); if (!up) u = 1 - u;
      m4.makeTranslation(E.x + (up ? 0.85 : -0.85), ty0 + u * span, E.z); podMesh.setMatrixAt(i, m4);
    }
    podMesh.instanceMatrix.needsUpdate = true;
  });
  BEAM_TARGETS.push({ x: E.x, y: gy + 6, z: E.z });
}
