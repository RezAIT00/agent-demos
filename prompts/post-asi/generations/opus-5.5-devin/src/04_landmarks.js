// ===================== landmark helpers =====================
const gY = (x, z) => TOP[cidx(Math.round(x), Math.round(z))] + 1;           // terrain surface height
function surfY(x, z) {                                                       // highest solid/water voxel top
  x = Math.round(x); z = Math.round(z);
  for (let y = GY0 + NY - 3; y > GY0 + 1; y--) if (grid[gidx(x, y, z)]) return y + 1;
  return 0;
}
const GLOW_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
function glowSprite(x, y, z, size, color, k = 1, parent = scene) {
  const m = new THREE.SpriteMaterial({ map: GLOW_TEX, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const s = new THREE.Sprite(m);
  s.position.set(x, y, z); s.scale.set(size, size, 1); s.userData.noAO = true;
  parent.add(s);
  return s;
}
const SUN_VIEW = new THREE.Vector3();
const GLASS = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: SUN_VIEW }, uTint: { value: new THREE.Color(0.7, 0.88, 1.0) } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uSun; uniform vec3 uTint; varying vec3 vN; varying vec3 vV;
    void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      float f = 1.0 - abs(dot(n, normalize(vV))); float fr = pow(f, 2.6);
      float spec = pow(max(dot(reflect(-normalize(vV), n), uSun), 0.0), 60.0);
      vec3 col = uTint * (0.18 + 1.1 * fr) + vec3(1.0, 0.92, 0.8) * spec * 2.5;
      gl_FragColor = vec4(col, clamp(0.05 + 0.5 * fr + spec * 0.6, 0.0, 1.0)); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
function dome(x, y, z, r, ribs = 10, ribCol = 0xf4efe4) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 56, 20, 0, TAU, 0, Math.PI / 2), GLASS);
  m.position.set(x, y, z); m.renderOrder = 10; m.userData.noAO = true;
  scene.add(m);
  const id = new THREE.Matrix4();
  for (let i = 0; i < ribs; i++) {
    const a = i / ribs * TAU, pts = [];
    for (let k = 0; k <= 14; k++) { const p = k / 14 * Math.PI / 2; pts.push(new THREE.Vector3(x + Math.cos(a) * Math.cos(p) * r, y + Math.sin(p) * r, z + Math.sin(a) * Math.cos(p) * r)); }
    SB.gloss.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.17, 4), id, ribCol);
  }
  for (const p of [0.02, 0.5, 0.95]) {
    const rr = Math.cos(p) * r;
    SB.gloss.geo(new THREE.TorusGeometry(rr, p < 0.1 ? 0.35 : 0.17, 4, 64), M4(x, y + Math.sin(p) * r, z, 0, Math.PI / 2), ribCol);
  }
  return m;
}
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// ===================== THE STEWARD =====================
const ST_C = new THREE.Vector3(SITE.plateau.x, 97, SITE.plateau.z);
const ST_R = 45;
const STEW = new THREE.Group();
STEW.position.copy(ST_C);
STEW.rotation.y = -16 * DEG;
scene.add(STEW);
const stewSpin = new THREE.Group(), stewInner = new THREE.Group();
STEW.add(stewSpin, stewInner);
{
  const gW = new GB(), gG = new GB(), gE = new GB();
  const NSEG = 64, RT = 7.2, DP = 8.6;
  const white = C(0xf7f4ee), whiteS = C(0xe6e1d6), gold = C(0xd8a440);
  const seg = (am, sx, sy, sz, ox, col, b, oz = 0) => {
    const m = new THREE.Matrix4().makeRotationZ(am).setPosition(Math.cos(am) * (ST_R + ox), Math.sin(am) * (ST_R + ox), oz);
    b.boxM(m, sx, sy, sz, col);
  };
  for (let i = 0; i < NSEG; i++) {
    const a0 = i / NSEG * TAU, a1 = (i + 1) / NSEG * TAU, am = (a0 + a1) / 2;
    const arc = ST_R * (a1 - a0);
    const node = i % 8 === 0;
    if (node) {
      seg(am, RT + 2.6, arc - 0.25, DP + 2.6, 0, white, gW);
      seg(am, RT + 3.0, arc * 0.62, 0.5, 0, gold, gG, (DP + 2.6) / 2 + 0.2);
      seg(am, RT + 3.0, arc * 0.62, 0.5, 0, gold, gG, -(DP + 2.6) / 2 - 0.2);
      seg(am, 0.6, arc * 0.5, DP * 0.55, (RT + 2.6) / 2 + 0.25, gold, gG);
      seg(am, 0.5, arc * 0.35, 1.0, -(RT + 2.6) / 2 - 0.1, new THREE.Color(5, 4.1, 2.6), gE);
    } else {
      seg(am, RT, arc - 0.32, DP, 0, i % 2 ? white : whiteS, gW);
      seg(am, 0.5, arc * 0.78, DP * 0.72, RT / 2 + 0.2, whiteS, gW);                 // raised outer panel
      seg(am, 0.35, arc * 0.86, 0.6, -RT / 2 - 0.05, new THREE.Color(3.2, 2.6, 1.6), gE); // inner glow strip
      for (const s of [1, -1]) seg(am, RT * 0.7, arc * 0.7, 0.25, 0, whiteS, gW, s * (DP / 2 + 0.1)); // face panels
    }
    seg(a0, RT + 0.9, 0.42, DP + 0.7, 0, gold, gG);                                    // gold seam
  }
  const mW = new THREE.Mesh(gW.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.0, envMapIntensity: 1.0 }));
  const mG = new THREE.Mesh(gG.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 1.0, envMapIntensity: 1.4 }));
  const mE = new THREE.Mesh(gE.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  for (const m of [mW, mG]) { m.castShadow = true; m.receiveShadow = true; }
  stewSpin.add(mW, mG, mE);
  // inner counter-rotating gold ring with beads
  const gI = new GB();
  gI.geo(new THREE.TorusGeometry(ST_R - 7.5, 0.45, 8, 160), new THREE.Matrix4(), gold);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; gI.box(Math.cos(a) * (ST_R - 7.5), Math.sin(a) * (ST_R - 7.5), 0, 1.6, 1.6, 1.6, gold, 0, 0, a); }
  const mI = new THREE.Mesh(gI.build(), mG.material); mI.castShadow = true;
  stewInner.add(mI);
}
const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.88, 0.64) });
const stewCore = new THREE.Mesh(new THREE.IcosahedronGeometry(7.6, 5), coreMat);
STEW.add(stewCore);
const haloMat = new THREE.ShaderMaterial({
  uniforms: { uK: { value: 1 }, uCol: { value: new THREE.Color(1.0, 0.82, 0.5) } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uK; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; void main(){ float d = max(dot(normalize(vN), normalize(vV)), 0.0); float a = pow(d, 2.2) * uK; gl_FragColor = vec4(uCol * a * 2.2, a); }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
});
const stewHalo = new THREE.Mesh(new THREE.SphereGeometry(14.5, 48, 24), haloMat);
stewHalo.userData.noAO = true;
STEW.add(stewHalo);
const stewGlow = glowSprite(0, 0, 0, 52, 0xffd79a, 0.35, STEW);
const gyroA = new THREE.Mesh(new THREE.TorusGeometry(11.2, 0.34, 6, 96), new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: 1, roughness: 0.25 }));
const gyroB = new THREE.Mesh(new THREE.TorusGeometry(12.8, 0.28, 6, 96), gyroA.material);
STEW.add(gyroA, gyroB);
const stewLight = new THREE.PointLight(0xffd29a, 700, 170, 1.6);
STEW.add(stewLight);

// beams of light from the core down to each district
const BEAM_TARGETS = [];
const beamGroup = new THREE.Group();
scene.add(beamGroup);
function beamMat(len, k) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U_TIME, uLen: { value: len }, uK: { value: k }, uCol: { value: new THREE.Color(1.0, 0.86, 0.58) } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; uniform float uLen; uniform float uK; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float d = abs(dot(normalize(vN), normalize(vV))); float core = pow(d, 3.0);
        float s = vUv.y * uLen;
        float T = uTime / 16.0 * 6.2831853;
        float pulse = pow(0.5 + 0.5 * sin(s * 0.16 + T * uK), 8.0);
        float shimmer = 0.8 + 0.2 * sin(s * 1.7 - T * 23.0);
        float fadeEnds = smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        float a = core * (0.42 * shimmer + 1.6 * pulse) * fadeEnds;
        gl_FragColor = vec4(uCol * a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
}
const ringDiscMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function addBeam(tx, ty, tz) {
  const a = ST_C.clone(), b = vec(tx, ty, tz);
  const dir = b.clone().sub(a), L = dir.length();
  dir.normalize();
  const start = a.clone().addScaledVector(dir, 7.5), len = L - 7.5;
  const mid = start.clone().addScaledVector(dir, len / 2);
  const q = new THREE.Quaternion().setFromUnitVectors(vec(0, -1, 0), dir);
  for (const [r, kmul] of [[0.32, 1], [1.1, 0.35]]) {
    const mat = beamMat(len, 3 + (BEAM_TARGETS.length % 3));
    if (kmul < 1) mat.uniforms.uCol.value.multiplyScalar(kmul);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10, 1, true), mat);
    m.position.copy(mid); m.quaternion.copy(q); m.userData.noAO = true; m.renderOrder = 8;
    beamGroup.add(m);
  }
  const disc = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.1, 32), ringDiscMat);
  disc.rotation.x = -Math.PI / 2; disc.position.set(tx, ty + 0.06, tz); disc.userData.noAO = true;
  beamGroup.add(disc);
  BEAM_TARGETS.push({ x: tx, y: ty, z: tz, disc, sprite: glowSprite(tx, ty + 1, tz, 9, 0xffd08a, 0.7, beamGroup) });
}
onFrame(t => {
  const T = TAU * t / LOOP;
  stewSpin.rotation.z = -T / 8;                      // 45 deg per loop, 8-fold symmetric ring
  stewInner.rotation.z = T * 2 / 16;                 // counter-rotating bead ring, 16-fold
  gyroA.rotation.set(T, T * 2, 0);
  gyroB.rotation.set(-T * 2, 0, T);
  const p = 0.5 + 0.5 * Math.sin(T * 4);
  const p2 = 0.5 + 0.5 * Math.sin(T * 4 - 0.8);
  stewCore.scale.setScalar(1 + 0.05 * p);
  coreMat.color.setRGB(1, 0.86, 0.6).multiplyScalar(3.4 + 1.4 * p);
  haloMat.uniforms.uK.value = 0.45 + 0.3 * p2;
  stewHalo.scale.setScalar(1 + 0.08 * p2);
  stewGlow.material.color.setRGB(1, 0.84, 0.6).multiplyScalar(0.28 + 0.16 * p2);
  stewLight.intensity = 600 + 300 * p;
  for (const bt of BEAM_TARGETS) { const s = 1 + 0.15 * Math.sin(T * 4 + bt.x * 0.05); bt.disc.scale.setScalar(s); }
});

// ===================== SPACE ELEVATOR =====================
const ELEV = { x: SITE.elevator.x, z: SITE.elevator.z, y0: SITE.elevator.h + 1 };
{
  const { x, z, y0 } = ELEV;
  const oct = (dx, dz, r) => Math.abs(dx) <= r && Math.abs(dz) <= r && Math.abs(dx) + Math.abs(dz) <= r * 1.42;
  const tiers = [[11.5, 0, 2], [8.5, 2, 2], [5.8, 4, 2]];
  for (const [r, y1, h] of tiers) for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) {
    if (!oct(dx, dz, r)) continue;
    const edge = !oct(dx, dz, r - 1);
    for (let k = 0; k < h; k++) gset(x + dx, y0 + y1 + k, z + dz, edge && k === h - 1 ? M.gold : edge && hash2(dx, dz + k) < 0.4 ? M.winC : M.white);
  }
  reserve(x, z, 14);
  // tower and dock collar
  const g = SB.gloss, gm = SB.metal;
  g.geo(new THREE.CylinderGeometry(2.0, 3.2, 16, 16), M4(x + 0.5, y0 + 6 + 8, z + 0.5), 0xf6f3ec);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; g.box(x + 0.5 + Math.cos(a) * 3.2, y0 + 6 + 4, z + 0.5 + Math.sin(a) * 3.2, 0.9, 8, 3.4, 0xf0ece2, -a); }
  for (const yy of [y0 + 10, y0 + 15, y0 + 19.5]) gm.geo(new THREE.TorusGeometry(yy > y0 + 19 ? 3.0 : 2.6, 0.32, 6, 32), M4(x + 0.5, yy, z + 0.5, 0, Math.PI / 2), 0xdaa648);
  g.geo(new THREE.CylinderGeometry(3.4, 3.4, 4.2, 20, 1, true), M4(x + 0.5, y0 + 23.6, z + 0.5), 0xf2eee6);
  SB.emit.geo(new THREE.CylinderGeometry(3.45, 3.45, 0.4, 20, 1, true), M4(x + 0.5, y0 + 22.4, z + 0.5), new THREE.Color(1.2, 3.2, 3.6));
  ELEV.top = y0 + 25.7;
}
const tetherMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, emissive: 0x9fb4c8, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.4 });
const tether = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3000, 0.55), tetherMat);
tether.position.set(ELEV.x + 0.5, ELEV.top + 1500, ELEV.z + 0.5);
tether.castShadow = true;
scene.add(tether);
const tetherGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3000, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 2.6) }));
tetherGlow.position.copy(tether.position).add(vec(0.4, 0, 0.4));
scene.add(tetherGlow);
const CLIMBERS = [];
{
  const body = new GB();
  body.geo(new THREE.CapsuleGeometry(1.3, 3.4, 6, 14), new THREE.Matrix4(), 0xf7f5f0);
  body.geo(new THREE.CylinderGeometry(1.42, 1.42, 0.5, 14), M4(0, -2.0, 0), 0xd6a444);
  body.geo(new THREE.CylinderGeometry(1.42, 1.42, 0.5, 14), M4(0, 2.0, 0), 0xd6a444);
  const bodyGeo = body.build();
  const win = new GB();
  win.geo(new THREE.CylinderGeometry(1.36, 1.36, 0.9, 14, 1, true), M4(0, 0.4, 0), new THREE.Color(1.3, 2.6, 3.2));
  const winGeo = win.build();
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 });
  const winMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (let i = 0; i < 6; i++) {
    const grp = new THREE.Group();
    const b = new THREE.Mesh(bodyGeo, bodyMat); b.castShadow = true;
    grp.add(b, new THREE.Mesh(winGeo, winMat));
    scene.add(grp);
    CLIMBERS.push({ grp, up: i < 3, k: i < 3 ? i / 3 : (i - 3) / 3 + 0.17 });
  }
}
onFrame(t => {
  for (const c of CLIMBERS) {
    const u = ph(t, 1, c.k);
    const y = ELEV.top - 3 + 900 * (c.up ? u : 1 - u);
    c.grp.position.set(ELEV.x + 0.5 + (c.up ? 1.75 : -1.75), y, ELEV.z + 0.5);
    c.grp.visible = y > ELEV.top - 2.5;
  }
});

// ===================== ARCOLOGY TREES =====================
const PLATFORMS = [];      // {x,y,z,r} garden decks for people
const ARCO_FALLS = [];     // small waterfalls between levels
function disc(cx, y, cz, r, id, fn) {
  for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
    const d = Math.hypot(dx, dz);
    if (d <= r) gset(cx + dx, y, cz + dz, fn ? fn(dx, dz, d) : id);
  }
}
// smooth white ceramic trunks / branches with lit window bands (window texture generated in code)
const ARC_TEX = (() => {
  const mk = (lit) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), r = mulberry32(lit ? 9 : 9);
    g.fillStyle = lit ? '#000' : '#f4f1ea'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const on = r() < 0.62, warm = r();
      if (lit) { if (!on) continue; g.fillStyle = warm < 0.8 ? '#ffc070' : '#bfefff'; }
      else g.fillStyle = on ? '#e9c88e' : '#4f6d86';
      g.fillRect(i * 32 + 7, j * 32 + 9, 18, 13);
      if (!lit && r() < 0.25) { g.fillStyle = '#5fae3a'; g.fillRect(i * 32 + 5, j * 32 + 22, 22, 4); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (!lit) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(false), em: mk(true) };
})();
const ARC_MAT = new THREE.MeshStandardMaterial({ map: ARC_TEX.map, emissiveMap: ARC_TEX.em, emissive: 0xffd8a0, emissiveIntensity: 1.25, roughness: 0.32, metalness: 0.0 });
function varTube(curve, segs, radial, rFn, uvScale) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const pos = g.attributes.position, uv = g.attributes.uv, P = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, P);
    const r = rFn(i / segs);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, P.x + (pos.getX(k) - P.x) * r, P.y + (pos.getY(k) - P.y) * r, P.z + (pos.getZ(k) - P.z) * r);
      if (uvScale) uv.setXY(k, uv.getX(k) * uvScale[0], uv.getY(k) * uvScale[1]);
    }
  }
  g.computeVertexNormals();
  return g;
}
const ARC_GEOS = [];
function arcology(cx, cz, H, seed) {
  const r0 = mulberry32(seed);
  const gy = gY(cx, cz) - 1;
  const ph0 = r0() * TAU, A = 1.6 + r0() * 1.6;
  const ctr = y => [cx + A * Math.sin((y - gy) * 0.065 + ph0) - A * Math.sin(ph0), cz + A * Math.cos((y - gy) * 0.05 + ph0 * 1.3) - A * Math.cos(ph0 * 1.3)];
  // smooth curving trunk with flared base
  const tp = [];
  for (let k = 0; k <= 14; k++) { const y = gy + 0.6 + k / 14 * (H + 1); const [x, z] = ctr(y); tp.push(vec(x + 0.5, y, z + 0.5)); }
  const tc = new THREE.CatmullRomCurve3(tp);
  const rT = f => lerp(3.9, 2.5, f) + 3.4 * Math.pow(Math.max(0, 1 - f * 6.5), 2);
  ARC_GEOS.push(varTube(tc, 60, 24, rT, [(H + 1) / 3.2 / 8, 1]));
  // buttress roots
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * TAU + ph0, b = tp[0];
    const rc = new THREE.CatmullRomCurve3([vec(b.x, b.y + 7, b.z), vec(b.x + Math.cos(a) * 4.2, b.y + 3.2, b.z + Math.sin(a) * 4.2), vec(b.x + Math.cos(a) * 7.8, b.y + 0.2, b.z + Math.sin(a) * 7.8)]);
    SB.gloss.geo(varTube(rc, 16, 8, f => lerp(1.3, 0.55, f)), new THREE.Matrix4(), 0xf4f1ea);
  }
  // branches ending in garden decks with habitation pods beneath
  const nLev = 3 + (H > 45 ? 1 : 0);
  let ang = r0() * TAU;
  for (let l = 0; l < nLev; l++) {
    const f = 0.3 + l * (0.5 / nLev) + r0() * 0.04;
    const yb = Math.round(gy + f * H);
    ang += 2.1 + r0() * 0.6;
    const Lb = 8 + r0() * 5 + (1 - f) * 3, rise = 4 + Math.round(r0() * 3);
    const [tx, tz] = ctr(yb);
    const px = Math.round(tx + Math.cos(ang) * Lb), pz = Math.round(tz + Math.sin(ang) * Lb), py = yb + rise;
    const bc = new THREE.CatmullRomCurve3([vec(tx + 0.5, yb - 1.5, tz + 0.5), vec(lerp(tx, px, 0.45) + 0.5, yb + rise * 0.25, lerp(tz, pz, 0.45) + 0.5), vec(px + 0.5, py - 2.2, pz + 0.5)]);
    ARC_GEOS.push(varTube(bc, 24, 12, s => lerp(1.9, 1.2, s), [Lb / 3.2 / 8, 0.5]));
    const rp = 4.8 + r0() * 2.2;
    disc(px, py - 1, pz, rp, M.white);
    disc(px, py, pz, rp, M.grass, (dx, dz, d) => d > rp - 1 ? (hash2(dx + px, dz) < 0.65 ? M.leafB : M.flG) : (hash2(dx * 3 + px, dz) < 0.1 ? pick([M.flV, M.flW, M.flR]) : M.grass));
    for (let k = 1; k <= 3; k++) disc(px, py - 1 - k, pz, rp * Math.sqrt(1 - (k / 3.6) ** 2) * 0.85, M.white, (dx, dz, d) => (d > rp * 0.55 && k < 3 && hash3(dx, k, dz + px) < 0.55) ? M.win : M.white);
    for (let k = 0; k < 2; k++) treeBroad(px + RI(-2, 2), py, pz + RI(-2, 2), RI(1, 3), 1.6, LEAVES);
    // hanging plants from deck rims
    for (let a = 0; a < TAU; a += 0.32) {
      if (hash2(Math.round(a * 10), seed) > 0.55) continue;
      const vx = Math.round(px + Math.cos(a) * (rp + 0.6)), vz = Math.round(pz + Math.sin(a) * (rp + 0.6));
      const len = 2 + Math.floor(hash2(vx, vz) * 6);
      for (let k = 0; k < len; k++) gset(vx, py - 1 - k, vz, k === len - 1 && hash2(k, vx) < 0.5 ? M.flV : M.vine);
    }
    PLATFORMS.push({ x: px + 0.5, y: py + 1, z: pz + 0.5, r: rp - 1.2 });
    ARCO_FALLS.push({ x: px + 0.5 + Math.cos(ang) * (rp + 0.3), y: py + 0.8, z: pz + 0.5 + Math.sin(ang) * (rp + 0.3), dir: ang });
  }
  // crown: broad garden canopy
  const [cx2, cz2] = ctr(gy + H);
  const crx = Math.round(cx2), crz = Math.round(cz2), cy = gy + H;
  disc(crx, cy, crz, 8.5, M.white);
  disc(crx, cy + 1, crz, 8.5, M.grass, (dx, dz, d) => d > 7.6 ? M.leafB : hash2(dx, dz + crx) < 0.1 ? M.flW : M.grass);
  for (let k = 1; k <= 2; k++) disc(crx, cy - k, crz, 8.5 - k * 1.6, M.white, (dx, dz, d) => d > 4 && hash3(dx, k, dz) < 0.6 ? M.win : M.white);
  blob(crx, cy + 6, crz, 9.5, 4.8, 9.5, [M.leafA, M.leafB, M.leafD, M.leafB], true);
  blob(crx + 3, cy + 9, crz - 2, 5.5, 3.2, 5.5, [M.leafB, M.leafD], true);
  for (let a = 0; a < TAU; a += 0.25) {
    if (hash2(Math.round(a * 20), seed + 1) > 0.6) continue;
    const vx = Math.round(crx + Math.cos(a) * 9.2), vz = Math.round(crz + Math.sin(a) * 9.2);
    const len = 3 + Math.floor(hash2(vx, vz + 3) * 9);
    for (let k = 0; k < len; k++) gset(vx, cy + 2 - k, vz, hash2(k, vz) < 0.15 ? M.pink : M.vine);
  }
  PLATFORMS.push({ x: crx + 0.5, y: cy + 2, z: crz + 0.5, r: 0, crown: true });
  return { x: crx + 0.5, y: cy + 12, z: crz + 0.5 };
}
const ARCO_TOPS = SITE.grove.map(([x, z, h], i) => { reserve(x, z, 12); return arcology(x, z, h, 1000 + i * 77); });
for (const g of ARC_GEOS) { const m = new THREE.Mesh(g, ARC_MAT); m.castShadow = m.receiveShadow = true; scene.add(m); }

// ===================== FUSION TEMPLE =====================
const FUS = { x: SITE.fusion.x, z: SITE.fusion.z, y: SITE.fusion.h + 1 };
{
  const { x, z } = FUS, yy = FUS.y - 1;
  disc(x, yy, z, 13.4, M.stone, (dx, dz, d) => {
    const a = Math.atan2(dz, dx);
    if (Math.abs(d - 10.2) < 0.6 || Math.abs(d - 6.4) < 0.5) return M.gold;
    if (d > 12.6) return M.stoneD;
    if (d > 6.6 && Math.abs(Math.sin(a * 8)) < 0.12) return M.stoneW;
    return (Math.floor(dx) + Math.floor(dz)) & 1 ? M.stone : M.stoneW;
  });
  disc(x, yy + 1, z, 13.4, 0, (dx, dz, d) => d > 12.7 && Math.abs(Math.sin(Math.atan2(dz, dx) * 4)) > 0.25 ? M.stoneW : 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + Math.PI / 8, px = Math.round(x + Math.cos(a) * 11), pz = Math.round(z + Math.sin(a) * 11);
    for (let k = 1; k <= 6; k++) gset(px, yy + k, pz, M.white);
    gset(px, yy + 7, pz, M.gold);
  }
  disc(x, yy + 1, z, 4.6, M.stoneW);
  disc(x, yy + 2, z, 3.8, M.white);
  reserve(x, z, 15);
  // tokamak
  const tY = yy + 5.2;
  const plasma = new THREE.ShaderMaterial({
    uniforms: { uTime: U_TIME },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float T = uTime / 16.0 * 6.2831853;
        float sw = sin(vUv.x * 6.2831853 * 7.0 - T * 16.0 + 2.0 * sin(vUv.y * 6.2831853 + T * 4.0));
        float sw2 = sin(vUv.x * 6.2831853 * 3.0 + T * 8.0);
        float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        vec3 c = mix(vec3(1.0, 0.22, 0.82), vec3(0.58, 0.28, 1.0), 0.5 + 0.5 * sw2);
        vec3 col = c * (2.0 + 3.0 * (0.5 + 0.5 * sw)) + vec3(1.0, 0.75, 1.0) * pow(rim, 2.0) * 2.0;
        gl_FragColor = vec4(col, 1.0); }`,
  });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(3.6, 1.05, 32, 96), plasma);
  torus.rotation.x = Math.PI / 2; torus.position.set(x + 0.5, tY, z + 0.5);
  scene.add(torus);
  const glowT = new THREE.Mesh(new THREE.TorusGeometry(3.6, 1.9, 24, 64), new THREE.ShaderMaterial({
    uniforms: {}, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float d = abs(dot(normalize(vN), normalize(vV))); float a = pow(d, 3.0) * 0.28; gl_FragColor = vec4(vec3(1.0, 0.3, 0.9) * a, a); }`,
  }));
  glowT.rotation.x = Math.PI / 2; glowT.position.copy(torus.position); glowT.userData.noAO = true;
  scene.add(glowT);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU, m = new THREE.Matrix4().makeRotationY(-a).setPosition(x + 0.5 + Math.cos(a) * 3.6, tY, z + 0.5 + Math.sin(a) * 3.6);
    const sub = (ox, oy, sx, sy) => { const mm = m.clone().multiply(new THREE.Matrix4().makeTranslation(ox, oy, 0)); SB.metal.boxM(mm, sx, sy, 0.32, 0xc9a24a); };
    sub(0, 1.75, 3.6, 0.42); sub(0, -1.75, 3.6, 0.42); sub(1.75, 0, 0.42, 3.6); sub(-1.75, 0, 0.42, 3.6);
  }
  SB.metal.geo(new THREE.CylinderGeometry(1.1, 1.1, 4.6, 16), M4(x + 0.5, tY, z + 0.5), 0xb9bcc4);
  SB.gloss.geo(new THREE.CylinderGeometry(2.4, 3.2, 1.6, 24), M4(x + 0.5, yy + 3.6, z + 0.5), 0xf0ebe0);
  dome(x + 0.5, FUS.y + 1.0, z + 0.5, 8.4, 12);
  const pl = new THREE.PointLight(0xff4fd6, 45, 40, 1.6);
  pl.position.set(x + 0.5, tY + 1, z + 0.5);
  scene.add(pl);
  glowSprite(x + 0.5, tY, z + 0.5, 22, 0xff55dd, 0.35);
  FUS.tY = tY;
}

// ===================== MUSEUM OF THE BEFORE TIMES =====================
const MUS = { x: SITE.museum.x + 0.5, z: SITE.museum.z + 0.5, y: SITE.museum.h + 1 };
{
  const { x, z, y } = MUS;
  disc(Math.floor(x), y - 1, Math.floor(z), 12.6, M.stone, (dx, dz, d) => d > 11.6 ? M.stoneD : (Math.abs(d - 9) < 0.5 ? M.stoneW : M.stone));
  reserve(x, z, 14);
  const g = SB.matte;
  const bx = x - 0.5, bz = z - 1.2;
  g.box(bx, y + 0.1, bz + 0.4, 15.6, 0.2, 12.2, 0x8e9196);                       // concrete apron
  g.box(bx, y + 1.9, bz, 12.8, 3.6, 6.6, 0x9ca1a7);                              // the data center
  g.box(bx, y + 3.8, bz, 13.0, 0.25, 6.8, 0x878c92);                             // roof parapet
  for (let i = -5; i <= 5; i++) g.box(bx + i * 1.1, y + 1.8, bz + 3.32, 0.35, 2.6, 0.1, 0x6f747a); // vent stripes
  for (let i = -5; i <= 5; i++) g.box(bx + i * 1.1, y + 1.8, bz - 3.32, 0.35, 2.6, 0.1, 0x6f747a);
  g.box(bx + 4.6, y + 1.2, bz + 3.36, 1.8, 2.2, 0.1, 0x5b6067);                  // loading door
  g.box(bx - 3.4, y + 1.2, bz + 3.36, 0.9, 2.0, 0.1, 0x4a4f56);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {                         // rooftop AC units
    const ax = bx - 5.2 + c * 2.08, az = bz - 2.1 + r * 2.1;
    g.box(ax, y + 4.35, az, 1.55, 0.85, 1.55, 0xc8ccd0);
    g.box(ax, y + 4.8, az, 1.05, 0.06, 1.05, 0x3b3f45);
  }
  for (let i = 0; i < 3; i++) g.box(bx - 1 + i * 0.8, y + 5.2, bz - 2.4, 0.18, 1.6, 0.18, 0x777b80); // antenna mast
  // chain-link fence
  const fx0 = bx - 7.4, fx1 = bx + 7.4, fz0 = bz - 4.6, fz1 = bz + 4.4;
  for (let fx = fx0; fx <= fx1 + 0.01; fx += 1.48) { g.box(fx, y + 0.9, fz0, 0.12, 1.8, 0.12, 0x9a9ea3); g.box(fx, y + 0.9, fz1, 0.12, 1.8, 0.12, 0x9a9ea3); }
  for (let fz = fz0; fz <= fz1 + 0.01; fz += 1.5) { g.box(fx0, y + 0.9, fz, 0.12, 1.8, 0.12, 0x9a9ea3); g.box(fx1, y + 0.9, fz, 0.12, 1.8, 0.12, 0x9a9ea3); }
  const fence = new THREE.MeshStandardMaterial({ color: 0xaab0b6, transparent: true, opacity: 0.42, roughness: 0.6, side: THREE.DoubleSide, depthWrite: false });
  for (const [px, pz, sx, sz] of [[bx, fz0, fx1 - fx0, 0.03], [bx - 2.2, fz1, fx1 - fx0 - 4.6, 0.03], [fx0, (fz0 + fz1) / 2, 0.03, fz1 - fz0], [fx1, (fz0 + fz1) / 2, 0.03, fz1 - fz0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.7, sz), fence);
    m.position.set(px, y + 0.95, pz); m.userData.noAO = true; m.renderOrder = 4;
    scene.add(m);
  }
  // parking lot with a few old cars
  g.box(bx + 1.5, y + 0.24, bz + 6.6, 9.8, 0.08, 3.6, 0x34363b);
  for (let i = 0; i < 6; i++) g.box(bx - 3 + i * 1.8, y + 0.3, bz + 6.6, 0.12, 0.03, 2.4, 0xf2f2f2);
  for (const [cx, col] of [[-2.1, 0xb7bcc2], [1.5, 0x2c4a7a], [5.1, 0xe9e9ea]]) {
    g.box(bx + cx, y + 0.65, bz + 6.6, 1.15, 0.55, 2.2, col);
    g.box(bx + cx, y + 1.1, bz + 6.45, 1.0, 0.42, 1.2, 0x4a5868);
  }
  g.box(bx - 6.2, y + 1.0, bz + 6.8, 0.3, 2.0, 0.3, 0x6c7076);
  g.box(bx - 6.2, y + 2.1, bz + 6.8, 1.6, 0.8, 0.2, 0x9ea4aa);
  dome(x, y + 0.2, z, 11.6, 14);
  MUS.r = 12.2;
}

// ===================== AGORA: amphitheater, giant chess, open-air library =====================
const AGO = { x: SITE.agora.x, z: SITE.agora.z, y: SITE.agora.h + 1 };
{
  const { x, z } = AGO, yy = AGO.y - 1;
  // tiers rising south (toward camera), stage to the north
  for (let dz = -13; dz <= 13; dz++) for (let dx = -13; dx <= 13; dx++) {
    const d = Math.hypot(dx, dz);
    if (d > 13.2) continue;
    const south = dz > -1.5;
    if (d < 5.2 || !south) { gset(x + dx, yy, z + dz, d < 5.2 && Math.abs(d - 4.2) < 0.55 ? M.gold : M.stoneW); continue; }
    const tier = Math.min(6, Math.floor((d - 5.2) / 1.32) + 1);
    for (let k = 1; k <= tier; k++) gset(x + dx, yy + k, z + dz, k === tier && (tier & 1) ? M.stone : M.stoneW);
  }
  reserve(x, z, 15);
  // stage + shell
  for (let dz = -10; dz <= -5; dz++) for (let dx = -7; dx <= 7; dx++) gset(x + dx, yy + 1, z + dz, dz === -5 ? M.gold : M.whiteS);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(8.6, 40, 16, Math.PI, Math.PI, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf8f5ee, roughness: 0.35, side: THREE.DoubleSide }));
  shell.position.set(x + 0.5, yy + 2, z - 8.4); shell.castShadow = true; shell.receiveShadow = true;
  scene.add(shell);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i + 0.5) / 9 * Math.PI;
    SB.emit.box(x + 0.5 + Math.cos(a) * 8.0, yy + 2.6 + Math.sin((i + 0.5) / 9 * Math.PI) * 0.1, z - 8.4 + Math.sin(a) * 8.0 * 0.0 - 0.2, 0.6, 0.6, 0.6, [new THREE.Color(5, 1.2, 4), new THREE.Color(1, 4, 5), new THREE.Color(5, 4, 1.2)][i % 3]);
  }
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI; SB.emit.geo(new THREE.TorusGeometry(8.5, 0.12, 4, 40, Math.PI), M4(x + 0.5, yy + 2, z - 8.4, Math.PI, a - Math.PI / 2, 0, 1 - i * 0.12), [new THREE.Color(4.5, 1.0, 3.6), new THREE.Color(0.9, 3.4, 4.5)][i % 2]); }
  SB.matte.box(x - 3.5, yy + 2.6, z - 8.4, 1.8, 0.8, 0.7, 0x2b2b33);                 // keyboard
  SB.matte.geo(new THREE.CylinderGeometry(0.7, 0.7, 0.9, 12), M4(x + 3.6, yy + 2.5, z - 8.8), 0xc23b4a);
  SB.matte.box(x + 6.0, yy + 3.0, z - 8.6, 0.9, 2.0, 0.9, 0x22242a);                 // speakers
  SB.matte.box(x - 6.0, yy + 3.0, z - 8.6, 0.9, 2.0, 0.9, 0x22242a);
}
const STAGE_BEAMS = [];
{
  const beamCone = new THREE.ConeGeometry(2.6, 16, 18, 1, true);
  beamCone.translate(0, -8, 0);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(beamCone, new THREE.MeshBasicMaterial({ color: new THREE.Color(...[[1.4, 0.3, 1.1], [0.3, 1.1, 1.4], [1.4, 1.1, 0.3], [0.8, 0.4, 1.5]][i]), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(AGO.x + 0.5 - 5.5 + i * 3.7, AGO.y + 9, AGO.z - 8.5); m.userData.noAO = true;
    scene.add(m);
    STAGE_BEAMS.push(m);
  }
}
onFrame(t => STAGE_BEAMS.forEach((m, i) => { m.rotation.set(-0.9 + 0.35 * osc(t, 4, i * 0.25), 0, 0.55 * osc(t, 2, i * 0.3)); }));
// giant chessboard in a park
const CHESS = { x: SITE.chess.x, z: SITE.chess.z, y: SITE.chess.h + 1, pieces: [] };
{
  const { x, z, y } = CHESS;
  disc(x, y - 1, z, 7.5, M.path, (dx, dz, d) => d > 6.6 ? M.leafB : M.path);
  const T = 1.35;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) SB.matte.box(x + 0.5 + (i - 3.5) * T, y + 0.06, z + 0.5 + (j - 3.5) * T, T, 0.12, T, (i + j) & 1 ? 0x2a2c33 : 0xf3efe6);
  const kinds = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const pieceGeo = k => {
    const g = new GB(), w = 0xffffff;
    g.box(0, 0.12, 0, 0.9, 0.24, 0.9, w);
    if (k === 'P') { g.box(0, 0.5, 0, 0.5, 0.55, 0.5, w); g.box(0, 0.9, 0, 0.62, 0.42, 0.62, w); }
    if (k === 'R') { g.box(0, 0.75, 0, 0.66, 1.1, 0.66, w); g.box(0, 1.45, 0, 0.86, 0.36, 0.86, w); }
    if (k === 'N') { g.box(0, 0.7, 0, 0.6, 1.0, 0.6, w); g.box(0, 1.35, 0.18, 0.5, 0.55, 0.9, w); }
    if (k === 'B') { g.box(0, 0.8, 0, 0.55, 1.2, 0.55, w); g.box(0, 1.55, 0, 0.42, 0.42, 0.42, w); }
    if (k === 'Q') { g.box(0, 0.95, 0, 0.6, 1.5, 0.6, w); g.box(0, 1.85, 0, 0.8, 0.32, 0.8, w); }
    if (k === 'K') { g.box(0, 1.0, 0, 0.64, 1.6, 0.64, w); g.box(0, 2.0, 0, 0.18, 0.55, 0.18, w); g.box(0, 2.0, 0, 0.5, 0.16, 0.16, w); }
    return g.build();
  };
  const geos = {};
  for (const k of ['P', 'R', 'N', 'B', 'Q', 'K']) geos[k] = pieceGeo(k);
  const mW = new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.4 }), mB = new THREE.MeshStandardMaterial({ color: 0x23252c, roughness: 0.4 });
  const setup = [];
  for (let i = 0; i < 8; i++) { setup.push([kinds[i], i, 0, 0], [kinds[i], i, 7, 1]); if (![3, 4].includes(i)) setup.push(['P', i, 1, 0]); if (![2, 5].includes(i)) setup.push(['P', i, 6, 1]); }
  setup.push(['P', 3, 3, 0], ['P', 4, 4, 1], ['P', 2, 4, 1], ['P', 5, 3, 0]);
  for (const [k, i, j, side] of setup) {
    if ((k === 'N' && i === 6 && side === 0) || (k === 'B' && i === 2 && side === 1)) continue;
    const m = new THREE.Mesh(geos[k], side ? mB : mW);
    m.position.set(x + 0.5 + (i - 3.5) * T, y + 0.12, z + 0.5 + (j - 3.5) * T);
    m.rotation.y = side ? Math.PI : 0; m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    CHESS.pieces.push(m);
  }
  // a knight that keeps hopping between two squares
  const knight = new THREE.Mesh(geos.N, mW); knight.castShadow = true;
  scene.add(knight);
  const a = [x + 0.5 + (6 - 3.5) * T, z + 0.5 + (0 - 3.5) * T], b = [x + 0.5 + (5 - 3.5) * T, z + 0.5 + (2 - 3.5) * T];
  onFrame(t => {
    const p = ph(t, 1);
    let f = p < 0.25 ? 0 : p < 0.32 ? ease((p - 0.25) / 0.07) : p < 0.75 ? 1 : p < 0.82 ? 1 - ease((p - 0.75) / 0.07) : 0;
    const hop = Math.sin(Math.PI * ((p > 0.25 && p < 0.32) ? (p - 0.25) / 0.07 : (p > 0.75 && p < 0.82) ? (p - 0.75) / 0.07 : 0)) * 1.6;
    knight.position.set(lerp(a[0], b[0], f), y + 0.12 + hop, lerp(a[1], b[1], f));
  });
}
// open-air library: ring arcade of white columns, radial bookshelves, reading tree
const LIB = { x: SITE.library.x, z: SITE.library.z, y: SITE.library.h + 1 };
{
  const { x, z, y } = LIB;
  disc(x, y - 1, z, 6.5, M.stoneW, (dx, dz, d) => d > 5.8 ? M.gold : M.stoneW);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, px = x + 0.5 + Math.cos(a) * 6.0, pz = z + 0.5 + Math.sin(a) * 6.0;
    SB.gloss.box(px, y + 1.8, pz, 0.55, 3.6, 0.55, 0xf7f3ea);
  }
  SB.gloss.geo(new THREE.TorusGeometry(6.0, 0.4, 6, 48), M4(x + 0.5, y + 3.8, z + 0.5, 0, Math.PI / 2), 0xf7f3ea);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; SB.gloss.box(x + 0.5 + Math.cos(a) * 4.2, y + 4.0, z + 0.5 + Math.sin(a) * 4.2, 3.6, 0.18, 0.3, 0xefe7d6, -a); }
  const books = [0xc0392b, 0x2e86de, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22, 0x16a085, 0xecf0f1, 0xd35400, 0x34495e];
  for (let s = 0; s < 6; s++) {
    const a = s / 6 * TAU + 0.26, cx = x + 0.5 + Math.cos(a) * 3.6, cz = z + 0.5 + Math.sin(a) * 3.6;
    SB.matte.box(cx, y + 1.25, cz, 0.55, 2.5, 2.4, 0x8a5a36, -a + Math.PI / 2);
    for (let r = 0; r < 3; r++) for (let b = 0; b < 7; b++) {
      const o = -1.0 + b * 0.32, hh = 0.5 + hash2(s * 31 + b, r) * 0.18;
      const ox = Math.cos(-a + Math.PI / 2) * o, oz = -Math.sin(-a + Math.PI / 2) * o;
      for (const side of [1, -1]) SB.matte.box(cx + ox + Math.cos(a) * 0.3 * side, y + 0.35 + r * 0.78 + hh / 2, cz + oz + Math.sin(a) * 0.3 * side, 0.12, hh, 0.26, books[Math.floor(hash2(b * 7 + s, r * 3 + (side > 0 ? 1 : 0)) * books.length)], -a + Math.PI / 2);
    }
  }
  treeBroad(x, y - 1, z, 4, 2.6, [M.pink, M.pinkW, M.pink, M.leafD]);
}

// ===================== SOLAR PETALS =====================
const SOLAR = [];
{
  const S = SITE.solar;
  for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) {
    const px = S.x + i * 4.4 + (j & 1) * 2.2, pz = S.z + j * 3.8;
    if (((px - S.x) / S.rx) ** 2 + ((pz - S.z) / S.rz) ** 2 > 1 || colD(px, pz) < 4) continue;
    SOLAR.push({ x: px, z: pz, y: gY(px, pz), ph: (i * 0.07 + j * 0.11) });
  }
  reserve(S.x, S.z, Math.max(S.rx, S.rz) + 2);
  for (const s of SOLAR) {
    disc(Math.round(s.x), s.y - 1, Math.round(s.z), 1.2, M.stoneW);
    SB.gloss.geo(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 8), M4(s.x, s.y + 1.7, s.z), 0xeeeae2);
  }
}
const petalGeo = new THREE.BoxGeometry(1.75, 0.1, 0.95).translate(1.2, 0, 0);
const petalMesh = makeInst(petalGeo, new THREE.MeshStandardMaterial({ color: 0x2a55b8, metalness: 0.55, roughness: 0.22, envMapIntensity: 1.5 }), SOLAR.length * 8);
const hubMesh = makeInst(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe2b04a, metalness: 1, roughness: 0.3 }), SOLAR.length);
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _mm = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0), _ax = new THREE.Vector3();
onFrame(t => {
  let k = 0;
  SOLAR.forEach((s, i) => {
    const open = 0.72 + 0.28 * osc(t, 1, s.ph);
    const sway = 0.08 * osc(t, 2, s.ph * 2);
    _ax.set(SUN_DIR.x + sway, 1.2, SUN_DIR.z - sway).normalize();
    _qa.setFromUnitVectors(_up, _ax.lerp(_up, 0.25).normalize());
    const hy = s.y + 3.5;
    setInst(hubMesh, i, s.x, hy, s.z);
    for (let p = 0; p < 8; p++) {
      _qb.setFromAxisAngle(_up, p / 8 * TAU);
      _qc.setFromAxisAngle(vec(0, 0, 1), (1 - open) * 1.25 + 0.06);
      _q.copy(_qa).multiply(_qb).multiply(_qc);
      _mm.compose(_v3.set(s.x, hy, s.z), _q, _s3.set(1, 1, 1));
      petalMesh.setMatrixAt(k++, _mm);
    }
  });
  petalMesh.instanceMatrix.needsUpdate = true; hubMesh.instanceMatrix.needsUpdate = true;
});

// ===================== THE STEWARD'S PLAZA on the plateau =====================
const PLZ = { x: SITE.plateau.x, z: SITE.plateau.z, y: SITE.plateau.top + 1 };
{
  const { x, z } = PLZ, yy = PLZ.y - 1;
  disc(x, yy, z, 12.5, M.stone, (dx, dz, d) => {
    if (Math.abs(d - 11.5) < 0.6 || Math.abs(d - 6) < 0.5) return M.gold;
    if (d < 2.6) return M.gold;
    const a = Math.atan2(dz, dx);
    if (d > 6.5 && Math.abs(Math.sin(a * 6)) < 0.1) return M.stoneW;
    return M.stone;
  });
  // reflecting pools in a ring
  for (let dz = -18; dz <= 18; dz++) for (let dx = -24; dx <= 24; dx++) {
    const e = (dx / 21) ** 2 + (dz / 13.5) ** 2;
    if (e > 1.0 || Math.hypot(dx, dz) < 13.5) continue;
    if (Math.abs(Math.atan2(dz, dx)) % (Math.PI / 3) < 0.18) { gset(x + dx, yy, z + dz, M.path); continue; }
    if (Math.hypot(dx, dz) < 15.5 && hash2(dx, dz) < 0.9) { gset(x + dx, yy, z + dz, M.water); gset(x + dx, yy - 1, z + dz, M.stoneW); }
    else if (hash2(dx * 3, dz) < 0.12) gset(x + dx, yy + 1, z + dz, pick([M.flW, M.flG, M.flV, M.pink]));
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.5; treeBroad(Math.round(x + Math.cos(a) * 18), gY(x + Math.cos(a) * 18, z + Math.sin(a) * 12) - 1, Math.round(z + Math.sin(a) * 12), 3, 2.0, [M.pink, M.pinkW, M.pink]); }
  // grand stair down the east flank of the plateau
  for (let s = 0; s < 16; s++) for (let dz = -3; dz <= 3; dz++) {
    const xx = x + 17 + s, top = PLZ.y - 1 - Math.floor(s * 0.75);
    if (TOP[cidx(xx, z + 4 + dz)] > top + 6) continue;
    for (let yv = top - 3; yv <= top; yv++) gset(xx, yv, z + 4 + dz, Math.abs(dz) === 3 ? M.white : M.stoneW);
    for (let yv = top + 1; yv < top + 8; yv++) gset(xx, yv, z + 4 + dz, 0);
  }
}

// beams (after the targets exist)
addBeam(PLZ.x + 0.5, PLZ.y, PLZ.z + 0.5);
addBeam(FUS.x + 0.5, FUS.y + 0.2, FUS.z + 0.5 + 9.5);
addBeam(AGO.x + 0.5, AGO.y, AGO.z + 0.5);
addBeam(MUS.x, MUS.y + 0.3, MUS.z + 13.2);
addBeam(ARCO_TOPS[1].x, ARCO_TOPS[1].y - 9, ARCO_TOPS[1].z);
addBeam(ARCO_TOPS[3].x, ARCO_TOPS[3].y - 9, ARCO_TOPS[3].z);
addBeam(ELEV.x + 0.5, ELEV.y0 + 6, ELEV.z + 0.5 - 6);
addBeam(SITE.solar.x, gY(SITE.solar.x, SITE.solar.z), SITE.solar.z);
addBeam(LIB.x + 0.5, LIB.y, LIB.z + 0.5);
addBeam(CHESS.x + 0.5, CHESS.y + 0.2, CHESS.z + 0.5 - 7);
