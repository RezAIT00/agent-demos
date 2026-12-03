// ---------------------------------------------------------------- tower crystal, searchlights, lasers
const CRYSTAL = [];
for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++)
  if (Math.abs(x) + Math.abs(y) * 0.8 + Math.abs(z) <= 2.5) CRYSTAL.push(x, y, z);

const BEAMS = [];
function makeBeam(len, r0, r1, color, intensity) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 20, 1, true);
  g.translate(0, len / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color[0], color[1], color[2]) }, uInt: { value: intensity }, uTime: UNI.uTime, uLen: { value: len } },
    vertexShader: `
uniform float uLen;
varying float vAx; varying vec3 vN; varying vec3 vV;
void main() {
  vAx = position.y / uLen;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
uniform vec3 uColor; uniform float uInt; uniform float uTime;
varying float vAx; varying vec3 vN; varying vec3 vV;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV)));
  f = f * f * (3.0 - 2.0 * f);
  float fall = pow(max(1.0 - vAx, 0.0), 1.5) * smoothstep(0.0, 0.03, vAx);
  float dust = 0.8 + 0.2 * sin(vAx * 70.0 - uTime * 2.5);
  gl_FragColor = vec4(uColor * (uInt * f * f * fall * dust), 1.0);
}`,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, transparent: true, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();
function buildBeams() {
  for (let k = 0; k < 4; k++) { const b = makeBeam(135, 0.45, 3.0, [0.72, 0.86, 1.0], 0.13); b.userData.base = 0.13; SCENE.add(b); BEAMS.push(b); }
  for (let k = 0; k < 7; k++) { const c = PAL[k % PAL.length]; const b = makeBeam(175, 0.13, 0.13, c, 0.9); b.userData.base = 0.9; b.userData.c = c; SCENE.add(b); BEAMS.push(b); }
}
function updateTower(t) {
  const on = onAt(t, 0, 1);
  const yaw = t * 0.7, c = Math.cos(yaw), s = Math.sin(yaw);
  const pk = 3.1 + 0.9 * Math.sin(t * 3.0);
  for (let i = 0; i < CRYSTAL.length; i += 3) {
    const x = CRYSTAL[i], y = CRYSTAL[i + 1], z = CRYSTAL[i + 2];
    GLOW.add(x * c - z * s, TOWER.crystalY + y, x * s + z * c, 0.9, 0.9, 0.9, yaw, 0.72 * pk * on, 0.93 * pk * on, 1.0 * pk * on);
  }
  addL(0, TOWER.crystalY, 0, 0.72 * 1.7 * on, 0.9 * 1.7 * on, 1.0 * 1.7 * on, 56);
  addL(0, 6, 0, 0.5 * 1.8 * on, 0.9 * 1.8 * on, 1.0 * 1.8 * on, 12);
  for (let k = 0; k < 4; k++) {
    const b = BEAMS[k];
    const az = k * 1.5708 + t * 0.5 + 0.35 * Math.sin(t * 0.7 + k * 2.1);
    const el = k < 2 ? (-0.62 + 0.22 * Math.sin(t * 0.6 + k * 2.4)) : (0.3 + 0.24 * Math.sin(t * 0.45 + k * 1.7));
    _dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    b.position.set(0, 43.5, 0);
    b.quaternion.setFromUnitVectors(_up, _dir);
    b.material.uniforms.uInt.value = b.userData.base * on;
    let blen = 135;
    if (el < -0.05) {
      const d = 42.5 / Math.tan(-el), hx = Math.sin(az) * d, hz = Math.cos(az) * d;
      blen = Math.min(135, d * 1.04);
      if (Math.hypot(hx, hz) < 66) addL(hx, 3, hz, 3.0 * on, 3.5 * on, 4.2 * on, 12.5);
    }
    b.scale.set(1, blen / 135, 1);
  }
  for (let k = 0; k < 7; k++) {
    const b = BEAMS[4 + k];
    const az = k * 0.897 + t * 1.15 + 0.3 * Math.sin(t * 1.7 + k);
    const el = 0.3 + 0.2 * Math.sin(t * 1.9 + k * 1.3);
    _dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    b.position.set(0, TOWER.crystalY, 0);
    b.quaternion.setFromUnitVectors(_up, _dir);
    b.material.uniforms.uInt.value = b.userData.base * on * (0.6 + 0.4 * Math.sin(t * 7 + k * 2.3));
  }
}

// ---------------------------------------------------------------- ferris wheel
const FERRIS_B0 = 0;
const GOND = [[0.8, 0.15, 0.15], [0.15, 0.4, 0.85], [0.9, 0.7, 0.1], [0.2, 0.7, 0.3], [0.75, 0.25, 0.75], [0.9, 0.45, 0.1]];
function buildFerris() {
  let i = FERRIS_B0;
  for (let s = 0; s < 16; s++) for (let j = 1; j <= 8; j++) for (const dz of [1.45, -1.45]) BULBD.add(0, 0, 0, 0.3, 1, s / 8 + j * 0.07, WARM, WARM, 2.5);
  for (let r = 0; r < 64; r++) for (const dz of [1.5, -1.5]) BULBD.add(0, 0, 0, 0.3, 1, r / 64 * 3, WARM, WARM, 2.5);
  for (let k = 0; k < 32; k++) BULBD.add(0, 0, 0, 0.3, 0, k * 0.31, WARM, WARM, 2.0);
  // carousel eave bulbs
  for (let k = 0; k < 44; k++) BULBD.add(0, 0, 0, 0.3, 0, k * 0.23, WARM, WARM, 2.3);
  for (let k = 0; k < 36; k++) { const a = k / 36 * 6.2832; BULBS.add(CAROUSEL.x + Math.cos(a) * 7.7, 1.35, CAROUSEL.z + Math.sin(a) * 7.7, 0.27, 0, k * 0.17, WARM, WARM, 2.2); }
}
function updateFerris(t) {
  const F = FERRIS, th = 0.3 + t * 0.17, on = onAt(t, Math.hypot(F.x, F.z), 80);
  let bi = FERRIS_B0;
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * 6.2832 + th, c = Math.cos(a), s = Math.sin(a);
    for (const dz of [-1.3, 1.3]) LITB.addB(F.x + c * F.r, F.y + s * F.r, F.z + dz, -s * 1.45, c * 1.45, 0, c * 0.45, s * 0.45, 0, 0, 0, 0.45, 0.42, 0.47, 0.58);
    for (const dz of [1.5, -1.5]) BULBD.setPos(bi++, F.x + c * (F.r + 0.55), F.y + s * (F.r + 0.55), F.z + dz, 0.3);
  }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.2832 + th, c = Math.cos(a), s = Math.sin(a);
    for (let j = 1; j <= 8; j++) {
      const r = j * F.r / 8.5;
      for (const dz of [-1.0, 1.0]) LITB.addB(F.x + c * r, F.y + s * r, F.z + dz, c * 1.6, s * 1.6, 0, -s * 0.3, c * 0.3, 0, 0, 0, 0.3, 0.38, 0.43, 0.55);
      for (const dz of [1.45, -1.45]) BULBD.setPos(bi++, F.x + c * r, F.y + s * r, F.z + dz, 0.3);
    }
    const gx = F.x + c * F.r, gy = F.y + s * F.r - 1.75, gc = GOND[i % GOND.length];
    LITB.add(gx, gy, F.z, 1.9, 1.6, 1.9, 0, gc[0], gc[1], gc[2]);
    LITB.add(gx, gy + 1.05, F.z, 2.2, 0.3, 2.2, 0, 0.15, 0.16, 0.2);
    for (const dz of [0.97, -0.97]) GLOW.add(gx, gy + 0.1, F.z + dz, 1.25, 0.75, 0.08, 0, 2.3 * on, 1.7 * on, 0.85 * on);
  }
  LITB.add(F.x, F.y, F.z, 2.2, 2.2, 3.4, 0, 0.3, 0.34, 0.45);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.2832 + th, p = pal(i / 6 * 2 - t * 0.3, 2.3 * on);
    addL(F.x + Math.cos(a) * F.r * 0.9, F.y + Math.sin(a) * F.r * 0.9, F.z + 3, p[0], p[1], p[2], 13);
  }
}

// ---------------------------------------------------------------- carousel
const CARB_B0 = FERRIS_B0 + 256 + 128 + 32;
function updateCarousel(t) {
  const C = CAROUSEL, yaw = t * 0.5, on = onAt(t, Math.hypot(C.x, C.z), 90);
  const rings = [[7.7, 7.0], [6.3, 8.0], [4.7, 9.0], [3.1, 10.0], [1.5, 11.0]];
  for (const [r, y] of rings) {
    const n = Math.max(6, Math.round(r * 5.4));
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + yaw;
      const stripe = Math.floor(i / n * 16 + 0.001) % 2;
      if (stripe) GLOW.add(C.x + Math.cos(a) * r, y, C.z + Math.sin(a) * r, 1.4, 1.0, 1.4, -a, 0.62 * 0.5 * on, 0.08 * 0.5 * on, 0.07 * 0.5 * on);
      else GLOW.add(C.x + Math.cos(a) * r, y, C.z + Math.sin(a) * r, 1.4, 1.0, 1.4, -a, 0.85 * 0.42 * on, 0.78 * 0.42 * on, 0.6 * 0.42 * on);
    }
  }
  LITB.add(C.x, 11.9, C.z, 1.0, 1.2, 1.0, yaw, 0.9, 0.65, 0.1);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.2832 + yaw, x = C.x + Math.cos(a) * 5.4, z = C.z + Math.sin(a) * 5.4;
    const ty = Math.atan2(-Math.cos(a), -Math.sin(a));
    LITB.add(x, 4.0, z, 0.24, 6.0, 0.24, 0, 0.9, 0.65, 0.1);
    const hy = 2.5 + 0.75 * Math.sin(t * 2.4 + i * 0.63);
    const hc = GOND[(i * 2 + 1) % GOND.length];
    LITB.add(x, hy, z, 0.7, 0.8, 1.5, ty, hc[0] * 0.9 + 0.1, hc[1] * 0.9 + 0.1, hc[2] * 0.9 + 0.1);
    LITB.add(x - Math.sin(a) * 0.85, hy + 0.65, z + Math.cos(a) * 0.85, 0.5, 0.75, 0.5, ty, hc[0] * 0.9 + 0.1, hc[1] * 0.9 + 0.1, hc[2] * 0.9 + 0.1);
  }
  let bi = CARB_B0;
  for (let k = 0; k < 44; k++) { const a = k / 44 * 6.2832 + yaw; BULBD.setPos(bi++, C.x + Math.cos(a) * 8.05, 6.75, C.z + Math.sin(a) * 8.05, 0.3); }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * 6.2832 + yaw;
    addL(C.x + Math.cos(a) * 6, 4.5, C.z + Math.sin(a) * 6, 2.7 * on, 1.95 * on, 0.95 * on, 10);
  }
  addL(C.x, 14.5, C.z, 2.4 * on, 1.8 * on, 1.0 * on, 9);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + 0.6; addL(C.x + Math.cos(a) * 10.5, 9.5, C.z + Math.sin(a) * 10.5, 2.6 * on, 2.0 * on, 1.2 * on, 9); }
}

// ---------------------------------------------------------------- floating islets
const ISLETS = [];
function geomFrom(O, withLight) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(O.pos.a.slice(0, O.pos.n), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(O.nor.a.slice(0, O.nor.n), 3));
  g.setAttribute('color', new THREE.BufferAttribute(O.col.a.slice(0, O.col.n), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(O.uv.a.slice(0, O.uv.n), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(O.idx.a.subarray(0, O.idx.n)), 1));
  return g;
}
function isletTerrain(M, R, seed) {
  for (let z = -R - 3; z <= R + 3; z++) for (let x = -R - 3; x <= R + 3; x++) {
    const a = Math.atan2(z, x), RR = R * (1 + 0.12 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2));
    const d = Math.hypot(x, z);
    if (d > RR) continue;
    const u = d / RR;
    const depth = 2 + Math.pow(1 - u, 1.3) * R * 1.7 + (fbm2(x * 0.2 + seed, z * 0.2, 2) - 0.5) * 4 * (1 - u);
    for (let y = 0; y >= -Math.round(depth); y--) M.set(x, y, z, y === 0 ? GRASS : (y > -3 ? SOIL : (hash3(x, y, z) < 0.5 ? ROCK : ROCK2)));
  }
}
function buildIslet(def) {
  const M = new VoxelModel();
  isletTerrain(M, def.r, def.seed);
  def.build(M);
  const O = M.mesh();
  const g = geomFrom(O);
  const n = O.pos.n / 3;
  const light = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const px = O.pos.a[i * 3], py = O.pos.a[i * 3 + 1], pz = O.pos.a[i * 3 + 2];
    const nx = O.nor.a[i * 3], ny = O.nor.a[i * 3 + 1], nz = O.nor.a[i * 3 + 2];
    let r = 0, gg = 0, b = 0;
    for (const L of def.lamps) {
      const dx = L[0] - px, dy = L[1] - py, dz = L[2] - pz, d2 = dx * dx + dy * dy + dz * dz, R2 = L[6] * L[6];
      if (d2 >= R2) continue;
      const a = 1 - d2 / R2;
      let ndl = (nx * dx + ny * dy + nz * dz) / (Math.sqrt(d2) + 1e-3);
      if (ndl < 0) ndl = 0;
      const w = a * a * (0.25 + 0.75 * ndl);
      r += L[3] * w; gg += L[4] * w; b += L[5] * w;
    }
    light[i * 3] = r; light[i * 3 + 1] = gg; light[i * 3 + 2] = b;
  }
  g.setAttribute('aLight', new THREE.BufferAttribute(light, 3));
  const mat = makeLitMaterial(false);
  const mesh = new THREE.Mesh(g, mat);
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(O.epos.a.slice(0, O.epos.n), 3));
  eg.setAttribute('color', new THREE.BufferAttribute(O.ecol.a.slice(0, O.ecol.n), 3));
  eg.setIndex(new THREE.BufferAttribute(new Uint32Array(O.eidx.a.subarray(0, O.eidx.n)), 1));
  const em = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const grp = new THREE.Group();
  grp.add(mesh); grp.add(em);
  SCENE.add(grp);
  const isl = { def, grp, mat, em, extra: new THREE.Object3D() };
  if (def.post) def.post(isl);
  ISLETS.push(isl);
}
const LANT_O = defMat([0], { em: [2.7, 1.15, 0.25], kind: 2 });
const LANT_Y = defMat([0], { em: [2.7, 2.05, 0.6], kind: 2 });
const LANT_R = defMat([0], { em: [2.7, 0.4, 0.3], kind: 2 });
const LH_LAMP = defMat([0], { em: [3.6, 3.1, 1.9], kind: 2 });
function buildIslets() {
  buildIslet({
    r: 7, seed: 1.3, base: [-92, 12, -26], dr: 5, dw: 0.16, bob: 1.6, bw: 0.7, ph: 0.3,
    lamps: [[0.5, 5.5, 0.5, 2.6, 1.2, 0.35, 11]],
    build(M) {
      for (let y = 1; y <= 5; y++) { M.set(0, y, 0, TRUNK); M.set(1, y, 0, TRUNK); M.set(0, y, 1, TRUNK); M.set(1, y, 1, TRUNK); }
      for (let x = -4; x <= 5; x++) for (let y = 3; y <= 10; y++) for (let z = -4; z <= 5; z++) {
        const dx = (x - 0.5) / 4.2, dy = (y - 6.5) / 3.2, dz = (z - 0.5) / 4.2;
        if (dx * dx + dy * dy + dz * dz < 1 - 0.3 * hash3(x, y, z)) M.set(x, y, z, hash3(x, y, z) < 0.5 ? LEAF : LEAF2);
      }
      const cols = [LANT_O, LANT_Y, LANT_R];
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.2832, r = 2.2 + (i % 3) * 0.8;
        M.set(Math.cos(a) * r, 3 - (i % 2), Math.sin(a) * r, cols[i % 3]);
        M.set(Math.cos(a) * r, 2 - (i % 2), Math.sin(a) * r, cols[(i + 1) % 3]);
      }
    },
  });
  buildIslet({
    r: 6, seed: 4.1, base: [97, -3, -32], dr: 4, dw: 0.13, bob: 1.3, bw: 0.55, ph: 2.0,
    lamps: [[0.5, 14.5, 0.5, 2.8, 2.4, 1.5, 12], [0.5, 3, 4.5, 1.6, 1.2, 0.7, 6]],
    build(M) {
      for (let y = 1; y <= 12; y++) {
        const r = lerp(2.5, 1.5, y / 12);
        for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) <= r) M.set(x, y, z, y % 5 < 2 ? RED : WHITEM);
      }
      for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
        const d = Math.hypot(x, z);
        if (d <= 2.6) M.set(x, 13, z, STEELD);
        if (d <= 1.5) { M.set(x, 14, z, LH_LAMP); M.set(x, 15, z, LH_LAMP); }
        if (d <= 2.0) M.set(x, 16, z, RED);
        if (d <= 1.0) M.set(x, 17, z, RED);
      }
      M.set(0, 18, 0, STEELD);
      M.set(4, 1, 3, POLE); M.set(4, 2, 3, LAMP);
    },
    post(isl) {
      const bg = new THREE.Group();
      bg.position.set(0.5, 14.5, 0.5);
      for (const s of [0, Math.PI]) {
        const b = makeBeam(70, 0.35, 2.4, [1.0, 0.92, 0.7], 0.2);
        b.rotation.set(0, s, 0);
        b.rotateX(1.5708 + 0.1);
        bg.add(b);
      }
      isl.grp.add(bg);
      isl.beam = bg;
    },
  });
  buildIslet({
    r: 6, seed: 2.7, base: [-52, 27, -92], dr: 4.5, dw: 0.11, bob: 1.8, bw: 0.6, ph: 4.1,
    lamps: [[2.5, 5.5, 0.5, 2.7, 1.9, 1.0, 10]],
    build(M) {
      for (let x = -2; x <= 0; x++) { M.set(x, 1, 0, WOOD); M.set(x, 2, -1, WOODD); }
      for (let y = 1; y <= 4; y++) M.set(2, y, 0, POLE);
      M.set(2, 5, 0, LAMP);
      M.set(-2, 2, 0, BLUE); M.set(-2, 3, 0, SKIN1);
      M.set(-1, 2, 0, RED); M.set(-1, 3, 0, SKIN2);
    },
  });
  buildIslet({
    r: 6, seed: 5.9, base: [60, -14, 66], dr: 3.5, dw: 0.14, bob: 1.4, bw: 0.65, ph: 5.2,
    lamps: [[0.5, 5, 0.5, 2.4, 0.5, 1.8, 9]],
    build(M) {
      for (const z of [-3, 3]) {
        for (let s = 0; s <= 14; s++) { const f = s / 14; M.set(-2.6 * (1 - f), 1 + f * 6, z, WOODD); M.set(2.6 * (1 - f), 1 + f * 6, z, WOODD); }
        M.set(0, 7, z, WOODD);
      }
      for (let x = -3; x <= 3; x++) { M.set(x, 7, -3, NEONP); M.set(x, 7, 3, NEONP); }
      for (let y = 2; y <= 6; y++) { M.set(-3, y, -3, NEONC); M.set(3, y, -3, NEONC); M.set(-3, y, 3, NEONC); M.set(3, y, 3, NEONC); }
    },
  });
}
const SKIN1 = defMat([0xe8b890, 0xdfae86, 0xf0c29c]);
const SKIN2 = defMat([0xc68e62, 0xbb8459, 0xd0986b]);
function updateIslets(t) {
  for (let i = 0; i < ISLETS.length; i++) {
    const I = ISLETS[i], D = I.def;
    const x = D.base[0] + Math.cos(t * D.dw + D.ph) * D.dr, z = D.base[2] + Math.sin(t * D.dw + D.ph) * D.dr;
    const y = D.base[1] + Math.sin(t * D.bw + D.ph * 1.7) * D.bob;
    I.grp.position.set(x, y, z);
    I.grp.rotation.y = 0.25 * Math.sin(t * 0.1 + D.ph);
    const g = 0.5 + 0.5 * onAt(t, Math.hypot(D.base[0], D.base[2]), 200 + i);
    I.mat.userData.uLightGain.value = g;
    I.em.material.color.setScalar(g);
    const s = lightSH(x, y + 4, z);
    I.mat.userData.uExtraLight.value.setRGB(s[0], s[1], s[2]);
    if (I.beam) I.beam.rotation.y = t * 0.85;
  }
  // swing on the last islet
  const I = ISLETS[3];
  const sw = Math.sin(t * 1.5) * 0.6, c = Math.cos(sw), s = Math.sin(sw);
  const px = I.grp.position.x, py = I.grp.position.y, pz = I.grp.position.z;
  for (const dz of [-1.2, 1.2]) {
    for (let k = 1; k <= 5; k++) {
      const d = k * 0.95;
      LITB.add(px + s * d, py + 7 - c * d, pz + dz, 0.14, 1.0, 0.14, 0, 0.35, 0.25, 0.18);
    }
  }
  LITB.add(px + s * 5.6, py + 7 - c * 5.6, pz, 0.8, 0.2, 3.0, 0, 0.5, 0.2, 0.5);
}

// ---------------------------------------------------------------- fireworks
const FW = [];
function buildFireworks() {
  const cols = [[1.0, 0.72, 0.22], [1.0, 0.18, 0.5], [0.15, 0.88, 1.0], [0.45, 1.0, 0.3], [1.0, 0.36, 0.1], [0.7, 0.34, 1.0], [1.0, 0.95, 0.8], [1.0, 0.14, 0.2], [0.3, 0.58, 1.0], [1.0, 0.82, 0.3]];
  const times = [11.2, 11.5, 11.8, 12.1, 12.4, 12.65, 12.9, 13.15, 13.4, 13.65];
  const xs = [-38, 30, -14, 42, -44, 12, -28, 36, -4, 22], zs = [-18, -24, -30, -8, -2, -34, -26, -16, -20, -30], ys = [50, 46, 55, 44, 48, 57, 45, 52, 49, 56];
  for (let i = 0; i < times.length; i++) {
    const parts = [];
    for (let j = 0; j < 110; j++) {
      const u = rand() * 2 - 1, th = rand() * 6.2832, s = Math.sqrt(1 - u * u), sp = rr(0.72, 1.0) * 15;
      parts.push(s * Math.cos(th) * sp, u * sp, s * Math.sin(th) * sp, rand());
    }
    // extra sparks from a private stream, so the shared RNG sequence (and everything built after) is untouched
    const loc = mulberry32(7000 + i * 131);
    for (let j = 0; j < 70; j++) {
      const u = loc() * 2 - 1, th = loc() * 6.2832, s = Math.sqrt(1 - u * u), sp = (0.74 + 0.26 * loc()) * 15;
      parts.push(s * Math.cos(th) * sp, u * sp, s * Math.sin(th) * sp, 0.25 + 0.75 * loc());
    }
    FW.push({ T: times[i], x: xs[i], y: ys[i], z: zs[i], c: cols[i], c2: cols[(i + 3) % cols.length], parts, n: 180, seed: i });
  }
}
const FW_SPEED = 2.7;
function updateFireworks(t) {
  for (const F of FW) {
    const tau = t - F.T;
    if (tau < -0.6 || tau > 1.7) continue;
    if (tau < 0) {
      const f = 1 + tau / 0.6, x = F.x + (1 - f) * 3, y = lerp(3, F.y, f);
      for (let k = 0; k < 5; k++) GLOW.add(x, y - k * 0.9, F.z, 0.3, 0.55, 0.3, 0, 2.6 - k * 0.45, 2.0 - k * 0.35, 1.0 - k * 0.18);
      addL(x, y, F.z, 1.6, 1.25, 0.7, 12);
      continue;
    }
    const life = 1.6;
    if (tau < life) {
      const fade = Math.pow(1 - tau / life, 1.15);
      if (fade < 0.015) continue;
      const flash = Math.exp(-tau * 9);
      const shrink = 0.4 + 0.6 * Math.sqrt(fade);
      for (let j = 0; j < F.n; j++) {
        const o = j * 4, h = F.parts[o + 3];
        const inner = h < 0.2, c = inner ? F.c2 : F.c;
        const sp = (inner ? 0.42 : 1) * FW_SPEED;
        const vx = F.parts[o] * sp, vy = F.parts[o + 1] * sp, vz = F.parts[o + 2] * sp;
        const tw = 0.7 + 0.3 * Math.sin(tau * 34 + h * 61);
        for (let k = 0; k < 3; k++) {
          const tt = tau - k * 0.05;
          if (tt < 0) continue;
          const dr = (1 - Math.exp(-2.4 * tt)) / 2.4;
          const b = fade * (1 - k * 0.3) * (0.55 + 0.65 * h) * (k === 0 ? 1.25 : 1) * tw;
          const sz = (k === 0 ? 0.44 : 0.3) * shrink;
          const w = k === 0 ? 0.5 * flash : 0;
          GLOWA.add(F.x + vx * dr, F.y + vy * dr - 2.4 * tt * tt, F.z + vz * dr, sz, sz, sz, 0, c[0] * b + w, c[1] * b + w, c[2] * b + w);
        }
      }
      const fl = Math.exp(-tau * 2.4) * 3.0 + fade * 0.8;
      addL(F.x, F.y, F.z, F.c[0] * fl, F.c[1] * fl, F.c[2] * fl, 75);
    }
  }
}

// ---------------------------------------------------------------- waterfall
const FALL = { x: 44, z: 44, dx: 0.707, dz: 0.707 };
function buildWaterfall() {
  let lx = 44, lz = 44;
  for (let s = 0; s <= 1.0001; s += 0.01) {
    const x = Math.round(lerp(36, 48, s)), z = Math.round(lerp(31, 48, s));
    if (getGT(x, z) === -128) break;
    lx = x; lz = z;
  }
  const l = Math.hypot(lx, lz);
  FALL.x = lx + 0.5; FALL.z = lz + 0.5; FALL.dx = lx / l; FALL.dz = lz / l;
}
function updateWaterfall(t) {
  const on = 0.3 + 0.7 * onAt(t, Math.hypot(FALL.x, FALL.z), 120);
  const yaw = Math.atan2(FALL.dx, FALL.dz);
  for (let i = 0; i < 46; i++) {
    const y = 0.4 - i * 1.0, w = 2.0 + i * 0.055, dp = 0.7 + i * 0.04;
    const wob = Math.sin(i * 0.5 + t * 2.0) * 0.18;
    const c = pal(y * 0.03 + t * 0.4, 1);
    const st = 0.5 + 0.5 * Math.sin((i - t * 15) * 1.7);
    const g = (0.9 + 1.4 * st) * on;
    GLOW.add(FALL.x + FALL.dx * (0.7 + dp * 0.5) + wob * FALL.dz, y, FALL.z + FALL.dz * (0.7 + dp * 0.5) - wob * FALL.dx, w, 1.05, dp, yaw, c[0] * g, c[1] * g, c[2] * g);
  }
  const c1 = pal(-12 * 0.03 + t * 0.4, 1), c2 = pal(-30 * 0.03 + t * 0.4, 1);
  addL(FALL.x + FALL.dx * 3, -10, FALL.z + FALL.dz * 3, c1[0] * 3.0 * on, c1[1] * 3.0 * on, c1[2] * 3.0 * on, 15);
  addL(FALL.x + FALL.dx * 5, -28, FALL.z + FALL.dz * 5, c2[0] * 2.6 * on, c2[1] * 2.6 * on, c2[2] * 2.6 * on, 16);
  addL(FALL.x, 1.5, FALL.z, c1[0] * 2.2 * on, c1[1] * 2.2 * on, c1[2] * 2.2 * on, 9);
}

// ---------------------------------------------------------------- static installation lights
function staticLights(t) {
  for (let k = 0; k < TUNNEL.n; k++) {
    const z = -28 + k * 2, on = onAt(t, Math.hypot(tunnelX(z), z), 300 + k);
    const c = pal(k * 0.045 - t * 0.3, 2.7 * on);
    addL(tunnelX(z), 5.0, z, c[0], c[1], c[2], 9.5);
  }
  for (let i = 0; i < LAMPS.length; i += 3) {
    const x = LAMPS[i], y = LAMPS[i + 1], z = LAMPS[i + 2], on = onAt(t, Math.hypot(x, z), 400 + i);
    addL(x, y, z, 3.0 * on, 2.05 * on, 1.0 * on, 10.5);
  }
  for (let i = 0; i < FAIRY_INFO.length; i++) {
    const F = FAIRY_INFO[i], on = onAt(t, Math.hypot(F.x, F.z), 500 + i), f = 0.5 + 0.5 * Math.sin(t * 2.2 + i);
    addL(F.x, F.y, F.z, (F.c1[0] * (1 - f) + F.c2[0] * f) * 2.5 * on, (F.c1[1] * (1 - f) + F.c2[1] * f) * 2.5 * on, (F.c1[2] * (1 - f) + F.c2[2] * f) * 2.5 * on, 10);
  }
  for (let i = 0; i < 5; i++) {
    const cx = -10 + i * 5, on = onAt(t, Math.hypot(cx, 27), 600 + i);
    addL(cx, 2.6, 29.2, 1.9 * on, 1.25 * on, 0.6 * on, 8.5);
  }
  for (const x of [-9.5, -3, 3, 9.5]) {
    const on = onAt(t, Math.hypot(x, 29.5), 620);
    addL(x, 5.4, 30.5, 1.9 * on, 1.5 * on, 0.9 * on, 8.5);
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.2832, x = CANOPY.x + Math.cos(a) * CANOPY.r, z = CANOPY.z + Math.sin(a) * CANOPY.r;
    const on = onAt(t, Math.hypot(x, z), 640 + i), c = [[1.0, 0.55, 0.25], [1.0, 0.3, 0.45], [1.0, 0.85, 0.5], [0.4, 0.9, 1.0], [1.0, 0.6, 0.9]][i % 5];
    addL(x, CANOPY.y + 3, z, c[0] * 2.3 * on, c[1] * 2.3 * on, c[2] * 2.3 * on, 9);
  }
  addL(22, 4.2, 34.5, 2.4 * onAt(t, Math.hypot(22, 34), 660), 1.7 * onAt(t, Math.hypot(22, 34), 660), 0.85 * onAt(t, Math.hypot(22, 34), 660), 8);
  for (let i = 0; i < CRYSTAL_LIGHTS.length; i++) {
    const C = CRYSTAL_LIGHTS[i], on = 0.45 + 0.55 * onAt(t, Math.hypot(C[0], C[2]), 700 + i);
    addL(C[0], C[1], C[2], C[3] * 2.2 * on, C[4] * 2.2 * on, C[5] * 2.2 * on, C[6]);
  }
}
