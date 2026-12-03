/* =========== MUSEUM, AGORA, CHESS PARK, LIBRARY, SOLAR PETALS =========== */
const glowBasic = (k = 3) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) });

/* ---------------------------------------------------------- museum */
function buildMuseum() {
  const M = LAY.museum, gy = groundY(M.x, M.z);
  const g = new THREE.Group(); g.position.set(M.x, gy, M.z); world.add(g);
  const vs = 0.5, n = 56, c = 28, vb = new VB(n, 40, n), gl = new VB(n, 40, n), fx = new VB(n, 40, n);
  vb.cylY(c, c, 0, 2, 26, V(0xe2dccb), (x, y, z) => (Math.hypot(x - c, z - c) > 24 ? V(0xc9bfa6) : V(0xe8e2d2)));
  vb.ringY(c, c, 2, 3, 24, 1.2, V(0xe8b84a));
  /* parking lot */
  vb.box(c - 15, 2, c + 8, c + 15, 3, c + 20, V(0x3a3d44));
  for (let k = -12; k <= 12; k += 4) vb.box(c + k, 2, c + 9, c + k + 1, 3, c + 14, V(0xf2f2f2));
  const cars = [[-12, 0xd8402e], [-4, 0x2e6fd8], [4, 0xe8e8e8], [12, 0xe8c030]];
  cars.forEach(([k, col], i) => { if (i === 2) return; const x0 = c + k - 2, z0 = c + 10; vb.box(x0, 3, z0, x0 + 4, 4, z0 + 7, V(col)); vb.box(x0, 4, z0 + 1, x0 + 4, 5, z0 + 5, V(shade(col, 0.8))); vb.box(x0 + 1, 4, z0 + 1, x0 + 3, 5, z0 + 4, V(0x9fc8e8)); });
  /* data center */
  const wallC = [0x9095a0, 0x8a8f9a], x0 = c - 10, z0 = c - 14;
  vb.box(x0, 3, z0, x0 + 20, 13, z0 + 15, V(0x969ba6)); vb.box(x0 - 1, 13, z0 - 1, x0 + 21, 14, z0 + 16, V(0x6c7078));
  for (let k = 0; k < 20; k += 2) vb.box(x0 + k, 4, z0, x0 + k + 1, 12, z0, V(0x858a95));
  vb.box(x0 + 8, 3, z0 + 15, x0 + 12, 8, z0 + 16, V(0x4a4e58)); vb.box(x0 + 2, 5, z0 + 15, x0 + 6, 7, z0 + 16, V(0x7a808c));
  for (let k = 0; k < 6; k++) fx.set(x0 + 3 + k * 3, 11, z0 + 15, V(0x63c9ff, 2));
  /* rooftop AC units, pipes, dish */
  for (let i = 0; i < 9; i++) { const ax = x0 + 1 + (i % 5) * 4, az = z0 + 2 + Math.floor(i / 5) * 6 + (i % 2) * 2; vb.box(ax, 14, az, ax + 3, 16, az + 3, V(0xc9ccd4)); vb.cylY(ax + 1, az + 1, 16, 17, 1.2, V(0x2b2f36)); }
  vb.line(x0 + 2, 14, z0 + 12, x0 + 18, 14, z0 + 12, V(0x7a808c)); vb.box(x0 + 17, 14, z0 + 1, x0 + 19, 17, z0 + 3, V(0x7a808c)); vb.box(x0 + 16, 17, z0, x0 + 20, 18, z0 + 4, V(0xdadde2));
  /* chain-link fence */
  const fx0 = c - 14, fx1 = c + 14, fz0 = c - 17, fz1 = c + 7;
  for (let x = fx0; x <= fx1; x++) for (const z of [fz0, fz1]) { if ((x + z) % 2 === 0) for (let y = 3; y < 8; y++) if ((x + y) % 2 === 0) vb.set(x, y, z, V(0xaeb4bd)); }
  for (let z = fz0; z <= fz1; z++) for (const x of [fx0, fx1]) { if (z < fz1 - 1 || true) for (let y = 3; y < 8; y++) if ((z + y) % 2 === 0) vb.set(x, y, z, V(0xaeb4bd)); }
  for (let x = fx0; x <= fx1; x += 4) for (const z of [fz0, fz1]) vb.box(x, 3, z, x + 1, 9, z + 1, V(0x7a808c));
  for (let z = fz0; z <= fz1; z += 4) for (const x of [fx0, fx1]) vb.box(x, 3, z, x + 1, 9, z + 1, V(0x7a808c));
  /* glass dome (hemisphere) */
  const R = 24, base = 3;
  for (let z = 0; z < n; z++) for (let y = base; y < 40; y++) for (let x = 0; x < n; x++) {
    const dx = x + 0.5 - c, dy = y - base + 0.5, dz = z + 0.5 - c, d = Math.hypot(dx, dy, dz);
    if (d > R || d <= R - 1.3) continue;
    const a = Math.atan2(dz, dx), rib = fract(a / (TAU / 20)) < 0.07, hoop = Math.abs(dy - 8) < 0.6 || Math.abs(dy - 16) < 0.6;
    if (rib || hoop) vb.set(x, y, z, V(rib ? 0xf4f0e6 : 0xe8b84a)); else gl.set(x, y, z, GL(0xcfeaff));
  }
  const o = { s: vs, px: c, py: 0, pz: c, jit: 0.04 };
  g.add(build(vb, Object.assign({ mat: MAT.vox }, o)));
  g.add(build(gl, Object.assign({ mat: MAT.glass, glassMat: MAT.glass }, o)));
  const fm = meshVB(fx, Object.assign({}, o, { ao: false })).solid; if (fm) g.add(new THREE.Mesh(fm, glowBasic(3)));
  /* ring of tiny visitors peering in */
  for (let k = 0; k < 26; k++) {
    const a = k / 26 * TAU + 0.1, rr = 12.9 + (k % 2) * 1.1, x = M.x + Math.cos(a) * rr, z = M.z + Math.sin(a) * rr;
    addAgent(still(x, z, Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI * 0 + 0, k % 7 === 0 ? 2 : 0, gy + 0.9, 0.05, k * 0.13));
  }
  BEAM_TARGETS.push({ x: M.x, y: gy + 5, z: M.z });
}

/* --------------------------------------------------------------- agora */
const stageScreenMat = new THREE.ShaderMaterial({
  fog: true, uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh }),
  vertexShader: `varying vec2 vUv; #include <fog_pars_vertex>
    void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`.replace('varying vec2 vUv; #include', 'varying vec2 vUv;\n#include'),
  fragmentShader: `uniform float uPh; varying vec2 vUv;
    #include <fog_pars_fragment>
    void main(){ float T = 6.2831853; vec2 p = floor(vUv * vec2(32.0, 14.0));
      float a = sin(p.x * 0.5 + uPh * T * 2.0) + sin(p.y * 0.9 - uPh * T * 3.0) + sin((p.x + p.y) * 0.4 + uPh * T);
      vec3 c = 0.5 + 0.5 * cos(vec3(0.0, 2.0, 4.0) + a * 1.3 + uPh * T);
      float eq = step(vUv.y, 0.15 + 0.5 * abs(sin(p.x * 0.7 + uPh * T * 4.0)));
      c = mix(c * 1.2, vec3(1.0, 0.9, 0.7) * 2.2, eq * 0.55);
      gl_FragColor = vec4(c * 1.6, 1.0);
    #include <fog_fragment>
    }`
});
const spotMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uC: { value: new THREE.Color(1, 0.4, 1) } },
  vertexShader: `varying float vV; void main(){ vV = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform vec3 uC; varying float vV; void main(){ float a = smoothstep(0.0, 1.0, vV) * 0.5 + 0.06; gl_FragColor = vec4(uC * a * 1.4, 1.0); }`
});
const SPOTS = [];
function buildAgora() {
  const A = LAY.agora, gy = groundY(A.x, A.z), sx = A.x, sz = A.z - 6;
  const g = new THREE.Group(); g.position.set(sx, gy, sz); world.add(g);
  const vs = 0.5, nx = 84, ny = 60, nz = 64, cx = 42, cz = 16, vb = new VB(nx, ny, nz), fx = new VB(nx, ny, nz);
  /* terrace floor */
  vb.box(0, 0, 0, nx, 1, nz, V(0xe6dfcd));
  /* stage 16x7 units, 1.6 high */
  vb.box(cx - 16, 1, cz - 14, cx + 16, 4, cz - 1, V(0xf3eee2)); vb.box(cx - 16, 4, cz - 14, cx + 16, 5, cz - 1, V(0x6d5ad8));
  vb.box(cx - 16, 3, cz - 1, cx + 16, 4, cz, V(0xe8b84a));
  /* quarter-dome shell behind the stage (opens south) */
  const Rs = 22;
  for (let z = 0; z < nz; z++) for (let y = 5; y < ny; y++) for (let x = 0; x < nx; x++) {
    const dx = x + 0.5 - cx, dy = y - 5 + 0.5, dz = z + 0.5 - (cz - 6), d = Math.hypot(dx * 0.82, dy * 1.15, dz * 1.2);
    if (d > Rs || d <= Rs - 2 || dz > 3) continue;
    const a = Math.atan2(dy, dx), rib = fract(Math.atan2(dx, -dz) / (TAU / 24)) < 0.1;
    vb.set(x, y, z, V(rib ? 0xe8b84a : (dz < -6 ? 0xf6f2e8 : 0xf6f2e8)));
  }
  /* seating tiers: arcs south of the stage */
  const sc = { x: cx, z: cz - 6 };
  for (let k = 0; k < 11; k++) {
    const r0 = 18 + k * 2.6, r1 = r0 + 2.6, h = 1 + Math.floor(k * 1.15);
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const dx = x + 0.5 - sc.x, dz = z + 0.5 - sc.z, d = Math.hypot(dx, dz); if (d < r0 || d >= r1 || dz < 4) continue;
      const a = Math.atan2(dx, dz); if (Math.abs(a) > 1.28) continue;
      const aisle = Math.abs(fract(a / 0.42 + 0.5) - 0.5) < 0.05;
      const seatCol = hash3(k, Math.floor(a * 9), 5, 4) < 0.5 ? 0x7a6ae0 : (hash3(k, Math.floor(a * 9), 5, 9) < 0.5 ? 0xff7a8a : 0x35c9b4);
      vb.box(x, 1, z, x + 1, aisle ? Math.max(1, h - 1) : h, z + 1, V(0xe6dfcd));
      if (!aisle) { vb.set(x, h, z, V(d < r0 + 1.6 ? seatCol : 0xd6cdb8)); }
    }
  }
  /* truss + lights */
  vb.box(cx - 17, 21, cz - 3, cx + 17, 22, cz - 2, V(0xdadde4)); for (const xx of [-17, 17]) vb.box(cx + xx - 1, 5, cz - 3, cx + xx + 1, 22, cz - 1, V(0xdadde4));
  for (let k = -15; k <= 15; k += 3) fx.set(cx + k, 20, cz - 2, V([0xff4fd8, 0x4fe3ff, 0xffd34a, 0x6aff7a][(k + 15) / 3 % 4]));
  const o = { s: vs, px: cx, py: 0, pz: cz, jit: 0.04 };
  g.add(build(vb, Object.assign({ mat: MAT.ceramic }, o)));
  const fm = meshVB(fx, Object.assign({}, o, { ao: false })).solid; g.add(new THREE.Mesh(fm, glowBasic(4)));
  /* LED screen inside the shell */
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(15, 6.4), stageScreenMat); scr.position.set(0, 9.0, -8.6); g.add(scr);
  /* spotlight cones */
  const cols = [[1, 0.2, 0.9], [0.2, 0.9, 1], [1, 0.8, 0.2], [0.4, 1, 0.4], [1, 0.3, 0.3], [0.6, 0.4, 1]];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(2.2, 34, 14, 1, true).translate(0, -17, 0), spotMat.clone()); m.material.uniforms = { uC: { value: new THREE.Color(...cols[i]) } };
    m.position.set(-12 + i * 4.8, 10.3, -6.6); m.renderOrder = 9; g.add(m); SPOTS.push({ m, i });
  }
  onTime(t => { for (const s of SPOTS) { s.m.rotation.x = -0.75 + 0.35 * sinT(t, 2, s.i * 0.17); s.m.rotation.z = 0.45 * sinT(t, 1, s.i * 0.31) * (s.i % 2 ? 1 : -1); } });
  /* crowd */
  const wcx = sx + (cx - cx) * vs, wsz = sz + (sc.z - cz) * vs;
  for (let k = 0; k < 11; k++) {
    const rr = (18 + k * 2.6 + 1.3) * vs, h0 = (1 + Math.floor(k * 1.15) + 1) * vs + gy, nseat = Math.floor(rr * 2.56 / 0.9);
    for (let j = 0; j < nseat; j++) {
      const a = -1.2 + 2.4 * (j + 0.5) / nseat; if (hash3(k, j, 3, 7) < 0.14) continue;
      const x = sx + Math.sin(a) * rr, z = wsz + Math.cos(a) * rr;
      addAgent(still(x, z, Math.PI + a * 0.3, hash3(k, j, 1, 2) < 0.18 ? 2 : 3, h0 - 0.02, 0.0, j * 0.1));
    }
  }
  for (let k = 0; k < 34; k++) { const x = sx + (hash3(k, 1, 1, 5) - 0.5) * 14, z = sz + 2.5 + hash3(k, 2, 2, 5) * 5.5; addAgent(dancer(x, z, gy + 0.5, hash3(k, 3, 3, 3), 0.5)); }
  for (let k = 0; k < 5; k++) addAgent(still(sx - 8 + k * 4, sz - 3.6, 0, k === 2 ? 2 : 0, gy + 2.6, 0.5, k * 0.2));
  BEAM_TARGETS.push({ x: sx, y: gy + 6, z: sz + 4 });
}

/* ----------------------------------------------------------- chess park */
function revolve(vb, cx, cz, prof, col) { for (const [y0, y1, r] of prof) vb.cylY(cx, cz, y0, y1, r, col); }
function pieceVB(type) {
  const vb = new VB(20, 28, 20), c = 10, W = V(0xffffff), Gd = V(0xe8b84a);
  revolve(vb, c, c, [[0, 2, 7], [2, 3, 5.5]], W);
  switch (type) {
    case 'p': revolve(vb, c, c, [[3, 9, 2.6], [9, 10, 4]], W); vb.sphere(c, 12, c, 3.4, W); break;
    case 'r': revolve(vb, c, c, [[3, 14, 4.2], [14, 17, 5.4]], W); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; vb.box(Math.round(c + Math.cos(a) * 5), 17, Math.round(c + Math.sin(a) * 5), Math.round(c + Math.cos(a) * 5) + 1, 19, Math.round(c + Math.sin(a) * 5) + 1, W); } break;
    case 'n': revolve(vb, c, c, [[3, 10, 3.6]], W); vb.box(c - 2, 10, c - 6, c + 3, 17, c + 2, W); vb.box(c - 2, 14, c - 8, c + 3, 17, c - 5, W); vb.box(c - 2, 17, c - 3, c + 3, 20, c - 1, W); break;
    case 'b': revolve(vb, c, c, [[3, 14, 3.0], [14, 15, 4.5]], W); vb.ell(c, 18, c, 3.4, 5.5, 3.4, W); vb.sphere(c, 24, c, 1.4, Gd); break;
    case 'q': revolve(vb, c, c, [[3, 15, 3.4], [15, 16, 5.2]], W); vb.ell(c, 19, c, 4.2, 4.5, 4.2, W); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; vb.box(Math.round(c + Math.cos(a) * 4), 22, Math.round(c + Math.sin(a) * 4), Math.round(c + Math.cos(a) * 4) + 1, 25, Math.round(c + Math.sin(a) * 4) + 1, Gd); } break;
    case 'k': revolve(vb, c, c, [[3, 16, 3.6], [16, 17, 5.4]], W); vb.ell(c, 20, c, 4.0, 4.2, 4.0, W); vb.box(c - 1, 23, c - 1, c + 1, 28, c + 1, Gd); vb.box(c - 3, 25, c - 1, c + 3, 26, c + 1, Gd); break;
  }
  return vb;
}
const CHESS = [];
function buildChess() {
  const C = LAY.chess, gy = groundY(C.x, C.z);
  const g = new THREE.Group(); g.position.set(C.x, gy, C.z); world.add(g);
  const vs = 0.5, n = 52, c = 26, vb = new VB(n, 8, n);
  vb.cylY(c, c, 0, 1, 25, V(0x6ad04a), (x, y, z) => V(pickp(PALS.lawn, x, y, z)));
  vb.ringY(c, c, 0, 2, 25, 1.2, V(0xe8e2d2));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const col = (i + j) % 2 ? 0x3a5a4c : 0xf2ecde; vb.box(c - 16 + i * 4, 1, c - 16 + j * 4, c - 12 + i * 4, 2, c - 12 + j * 4, V(col)); }
  vb.box(c - 17, 1, c - 17, c + 17, 2, c - 16, V(0xe8b84a)); vb.box(c - 17, 1, c + 16, c + 17, 2, c + 17, V(0xe8b84a)); vb.box(c - 17, 1, c - 16, c - 16, 2, c + 16, V(0xe8b84a)); vb.box(c + 16, 1, c - 16, c + 17, 2, c + 16, V(0xe8b84a));
  /* benches + trees around */
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.5, bx = Math.round(c + Math.cos(a) * 22), bz = Math.round(c + Math.sin(a) * 22); vb.box(bx - 2, 1, bz - 1, bx + 2, 2, bz + 1, V(0x8a5c38)); }
  const o = { s: vs, px: c, py: 0, pz: c, jit: 0.04 };
  g.add(build(vb, Object.assign({ mat: MAT.vox }, o)));
  const order = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'], types = { p: [], r: [], n: [], b: [], q: [], k: [] };
  for (let i = 0; i < 8; i++) { types[order[i]].push({ i, j: 0, w: 1 }, { i, j: 7, w: 0 }); types.p.push({ i, j: 1, w: 1 }, { i, j: 6, w: 0 }); }
  const sq = x => (x - 3.5) * 2.0, MOVES = [];
  const meshes = {};
  for (const tp of Object.keys(types)) {
    const geo = meshVB(pieceVB(tp), { s: 0.17, px: 10, py: 0, pz: 10, jit: 0.02 }).solid;
    const im = new THREE.InstancedMesh(geo, MAT.ceramic, types[tp].length); im.castShadow = true; im.frustumCulled = false; g.add(im); meshes[tp] = im;
    types[tp].forEach((p, idx) => { im.setColorAt(idx, p.w ? new THREE.Color(1.0, 0.95, 0.85) : new THREE.Color(0.12, 0.14, 0.18)); p.idx = idx; p.tp = tp; });
  }
  /* animated moves: [type index in types, from, to, phase] */
  const mv = [[types.p[8 + 4], 0, 2, 0.0], [types.n[1], 0, 0, 0], [types.p[2 * 3], 0, -2, 0.3], [types.b[2], 3, -3, 0.5], [types.q[0], 0, 4, 0.7]];
  const m4 = new THREE.Matrix4();
  onTime(t => {
    for (const tp of Object.keys(types)) {
      types[tp].forEach(p => {
        let x = sq(p.i), z = sq(p.j) * -1 * (p.w ? -1 : 1) * -1; z = (p.j - 3.5) * 2.0;
        let y = 0.9;
        const m = mv.find(q => q[0] === p);
        if (m) { const k = 0.5 - 0.5 * Math.cos(TAU * (t / LOOP + m[3])); z += m[2] * k * 2.0 * (p.w ? 1 : -1) * 0.5; x += m[1] * k * 2.0 * 0.5; y += 1.6 * Math.sin(Math.PI * k) * (k > 0.02 && k < 0.98 ? 1 : 0); }
        m4.makeTranslation(x, y, z); meshes[tp].setMatrixAt(p.idx, m4);
      });
      meshes[tp].instanceMatrix.needsUpdate = true;
    }
  });
  /* players + spectators */
  addAgent(still(C.x - 0.0, C.z - 10.8, Math.PI, 3, gy + 1.3, 0.0)); addAgent(still(C.x, C.z + 10.8, 0, 3, gy + 1.3, 0.0));
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.3, x = C.x + Math.cos(a) * 11.5, z = C.z + Math.sin(a) * 11.5; addAgent(still(x, z, Math.atan2(C.x - x, C.z - z), k % 4 === 0 ? 2 : 0, gy + 0.6, 0.03, k * 0.2)); }
  addAgent(stroll([[C.x + 12, C.z + 3], [C.x + 12, C.z - 6]], 0.2, gy + 0.6, 1, true));
  BEAM_TARGETS.push({ x: C.x, y: gy + 2, z: C.z });
}

/* ------------------------------------------------------------- library */
function buildLibrary() {
  const L = { x: 27, z: -22 }, gy = groundY(L.x, L.z);
  const g = new THREE.Group(); g.position.set(L.x, gy, L.z); world.add(g);
  const vs = 0.5, n = 44, c = 22, vb = new VB(n, 34, n);
  vb.cylY(c, c, 0, 2, 20, V(0xe8e2d2), (x, y, z) => (Math.hypot(x - c, z - c) > 18.5 ? V(0xcdbfa0) : V(pickp(PALS.plaza, x, y, z))));
  const BK = [0xd8402e, 0x2e6fd8, 0xe8c030, 0x35a050, 0x8a4ad8, 0xe87a2e, 0x2ec8c0, 0xf0f0f0, 0xb03a5a];
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * TAU, px = Math.round(c + Math.cos(a) * 16), pz = Math.round(c + Math.sin(a) * 16);
    vb.box(px - 1, 2, pz - 1, px + 1, 18, pz + 1, V(0xf6f2e8)); vb.box(px - 1, 18, pz - 1, px + 1, 19, pz + 1, V(0xe8b84a));
    if (k % 2 === 0) { /* bookshelf between pillars */
      const a2 = (k + 1) / 14 * TAU, sx2 = Math.round(c + Math.cos(a2) * 16.5), sz2 = Math.round(c + Math.sin(a2) * 16.5);
      for (let y = 2; y < 15; y += 3) { vb.box(sx2 - 2, y, sz2 - 2, sx2 + 2, y + 1, sz2 + 2, V(0x8a5c38)); for (let b = 0; b < 4; b++) vb.box(sx2 - 2 + b, y + 1, sz2 - 1, sx2 - 1 + b, y + 3, sz2 + 1, V(pickp(BK, k, y, b))); }
    }
  }
  vb.ringY(c, c, 19, 20, 17.5, 2.0, V(0xe8b84a));
  for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; vb.box(Math.round(c + Math.cos(a) * 17), 19, Math.round(c + Math.sin(a) * 17), Math.round(c + Math.cos(a) * 17) + 1, 22, Math.round(c + Math.sin(a) * 17) + 1, V(0x4fc050)); }
  /* reading tree + tables */
  vb.cylY(c, c, 2, 12, 1.4, V(0x8a5c38)); vb.sphere(c, 15, c, 6, V(0x3fae44), (x, y, z) => V(mixHex(0x2f8e3c, 0x86e058, hash3(x, y, z, 2))));
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.6, tx = Math.round(c + Math.cos(a) * 9), tz = Math.round(c + Math.sin(a) * 9); vb.cylY(tx, tz, 2, 4, 2.2, V(0xf2ecde)); vb.set(tx, 4, tz, V(0xd8402e)); }
  const o = { s: vs, px: c, py: 0, pz: c, jit: 0.04 };
  g.add(build(vb, Object.assign({ mat: MAT.vox }, o)));
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.2, rr = 9 + (k % 3) * 1.2, x = L.x + Math.cos(a) * rr * 0.5 + 0, z = L.z + Math.sin(a) * rr * 0.5; addAgent(k % 3 === 0 ? still(x, z, a + Math.PI, 3, gy + 1.9, 0, k) : stroll([[x, z], [x + 1.5 * Math.cos(a + 1.5), z + 1.5 * Math.sin(a + 1.5)]], k * 0.1, gy + 1.0)); }
  BEAM_TARGETS.push({ x: L.x, y: gy + 2, z: L.z });
}

/* ------------------------------------------------------------ solar petals */
const SOLAR = [];
function buildSolar() {
  const fields = [{ x: 86, z: 14, r: 12, n: 46 }, { x: LAY.solar.x, z: LAY.solar.z, r: LAY.solar.r, n: 62 }];
  /* petal geometry: length along +Z */
  const pv = new VB(8, 3, 22); for (let z = 0; z < 22; z++) { const w = Math.round(1 + 3.2 * Math.sin(Math.PI * (z + 1) / 23)); for (let x = 4 - w; x < 4 + w; x++) for (let y = 0; y < 2; y++) { const edge = Math.abs(x - 3.5) > w - 1.2 || z < 2 || z > 19; pv.set(x, y, z, V(edge ? 0xe8e4d8 : ((x + z) % 4 === 0 ? 0x4a86e0 : 0x1d3f8f))); } }
  const pg = meshVB(pv, { s: 0.16, px: 4, py: 1, pz: 0, jit: 0.04 }).solid;
  let total = 0; fields.forEach(f => total += f.n);
  const petals = new THREE.InstancedMesh(pg, MAT.metal, total * 8); petals.castShadow = true; petals.frustumCulled = false; world.add(petals);
  const stem = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 1, 0.28).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xeeeadf, roughness: 0.6 }), total); stem.castShadow = true; stem.frustumCulled = false; world.add(stem);
  const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 0.8) }), total); centers.frustumCulled = false; world.add(centers);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  let idx = 0;
  fields.forEach((F, fi) => {
    for (let k = 0; k < F.n; k++) {
      const rr = F.r * Math.sqrt((k + 0.5) / F.n), a = k * 2.399963, x = F.x + Math.cos(a) * rr, z = F.z + Math.sin(a) * rr * 0.9, gyy = groundY(x, z);
      if (gyy < -900 || gyy < 2) { idx++; SOLAR.push(null); continue; }
      SOLAR.push({ x, z, y: gyy, h: 2.3 + 0.5 * hash3(k, fi, 1, 1), ph: hash3(k, fi, 2, 2) });
      idx++;
    }
  });
  const sunUp = SUN_DIR.clone();
  const U = new THREE.Vector3(), Vv = new THREE.Vector3(), D = new THREE.Vector3(), Tn = new THREE.Vector3(), Nn = new THREE.Vector3(), ax = new THREE.Vector3();
  onTime(t => {
    let pi = 0, si = 0;
    for (const s of SOLAR) {
      if (!s) { for (let j = 0; j < 8; j++) { m4.makeScale(0, 0, 0); petals.setMatrixAt(pi++, m4); } m4.makeScale(0, 0, 0); stem.setMatrixAt(si, m4); centers.setMatrixAt(si, m4); si++; continue; }
      const open = 0.6 + 0.45 * (0.5 + 0.5 * sinT(t, 1, s.ph * 0.25 + 0.1)) ;           // 0.6..1.05 rad from axis
      ax.copy(sunUp).add(U.set(0.14 * sinT(t, 1, s.ph), 0, 0.14 * cosT(t, 1, s.ph))).normalize();
      U.set(0, 1, 0).cross(ax).normalize(); if (U.lengthSq() < 0.01) U.set(1, 0, 0); Vv.crossVectors(ax, U).normalize();
      const hy = s.y + s.h;
      for (let j = 0; j < 8; j++) {
        const phi = j / 8 * TAU + 0.4 * s.ph, beta = open + 0.15 * Math.sin(j * 1.3);
        const rad = U.clone().multiplyScalar(Math.cos(phi)).addScaledVector(Vv, Math.sin(phi));
        D.copy(ax).multiplyScalar(Math.cos(beta)).addScaledVector(rad, Math.sin(beta)).normalize();
        Tn.crossVectors(D, ax); if (Tn.lengthSq() < 1e-4) Tn.copy(U); Tn.normalize(); Nn.crossVectors(D, Tn).normalize();
        m4.makeBasis(Tn, Nn, D); m4.setPosition(s.x, hy, s.z); petals.setMatrixAt(pi++, m4);
      }
      m4.makeScale(1, s.h, 1); m4.setPosition(s.x, s.y, s.z); stem.setMatrixAt(si, m4);
      m4.makeTranslation(s.x, hy, s.z); centers.setMatrixAt(si, m4); si++;
    }
    petals.instanceMatrix.needsUpdate = true; stem.instanceMatrix.needsUpdate = true; centers.instanceMatrix.needsUpdate = true;
  });
  /* small plazas of people / robots tending the fields */
  fields.forEach((F, fi) => { for (let k = 0; k < 4; k++) addAgent(stroll([[F.x - F.r * 0.6 + k * 3, F.z - 2], [F.x - F.r * 0.2 + k * 3, F.z + 5]], k * 0.23, null, 1, true)); });
  BEAM_TARGETS.push({ x: LAY.solar.x, y: groundY(LAY.solar.x, LAY.solar.z) + 3, z: LAY.solar.z });
}
