// ===================== WATERFALLS (animated ribbons) + MIST =====================
function fallMat(drop, seed, k = 10, alpha = 0.85) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U_TIME, uDrop: { value: drop }, uSeed: { value: seed }, uK: { value: k }, uA: { value: alpha }, fogColor: { value: HAZE }, fogNear: { value: 650 }, fogFar: { value: 3400 } },
    vertexShader: `varying vec2 vUv; varying float vFog; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFog = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform float uDrop; uniform float uSeed; uniform float uK; uniform float uA; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
      varying vec2 vUv; varying float vFog;
      float h1(float n){ return fract(sin(n * 91.7 + uSeed * 13.1) * 43758.5453); }
      void main(){
        float T = uTime / 16.0;
        float c1 = floor(vUv.x * 22.0), c2 = floor(vUv.x * 9.0 + 0.5);
        float a1 = h1(c1), a2 = h1(c2 + 50.0);
        float s1 = fract(vUv.y * uDrop / 7.0 * (0.8 + 0.4 * a1) - T * uK + a1);
        float s2 = fract(vUv.y * uDrop / 13.0 * (0.85 + 0.3 * a2) - T * floor(uK * 0.5) + a2);
        float st = smoothstep(0.0, 0.25, s1) * smoothstep(1.0, 0.55, s1) * 0.65 + smoothstep(0.0, 0.3, s2) * smoothstep(1.0, 0.5, s2) * 0.5;
        float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        float top = smoothstep(0.06, 0.0, vUv.y);
        float bottom = 1.0 - smoothstep(0.25, 0.85, vUv.y);
        vec3 col = mix(vec3(0.16, 0.62, 0.82), vec3(0.95, 1.0, 1.0), clamp(st * 0.85 + top * 0.8 + vUv.y * 0.35, 0.0, 1.0));
        float a = uA * edge * bottom * (0.35 + 0.65 * st);
        float f = smoothstep(fogNear, fogFar, vFog);
        gl_FragColor = vec4(mix(col * 1.15, fogColor, f), a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}
const MIST = [];
function waterfall(x, y, z, dx, dz, width, drop, { k = 10, arc = 2.2, mist = true, alpha = 0.85, mistScale = 1, foam = true } = {}) {
  const NU = 6, NV = 44;
  const pos = [], uv = [], idx = [];
  const sx = -dz, sz = dx;
  for (let j = 0; j <= NV; j++) {
    const v = j / NV, fall = v * drop, out = arc * Math.sqrt(fall) + 0.6;
    const w = width * (1 + 0.5 * v);
    for (let i = 0; i <= NU; i++) {
      const u = i / NU - 0.5;
      pos.push(x + dx * out + sx * u * w, y - fall, z + dz * out + sz * u * w);
      uv.push(i / NU, v);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, fallMat(drop, x * 0.37 + z * 0.11, k, alpha));
  m.userData.noAO = true; m.renderOrder = 6;
  scene.add(m);
  // foam lip at the top
  if (foam) SB.emit.box(x + dx * 0.4, y - 0.1, z + dz * 0.4, Math.abs(sx) * width * 0.9 + 0.5, 0.3, Math.abs(sz) * width * 0.9 + 0.5, new THREE.Color(1.6, 1.8, 1.9));
  if (mist) {
    const out = arc * Math.sqrt(drop * 0.5) + 0.6;
    const bx = x + dx * out, by = y - drop * 0.5, bz = z + dz * out;
    for (let i = 0; i < 12; i++) MIST.push({ x: bx + (hash2(i, x) - 0.5) * width * 1.6, y: by + (hash2(z, i) - 0.5) * 14, z: bz + (hash2(i, z) - 0.5) * 8, s: (12 + 12 * hash2(i * 7, x)) * mistScale, ph: hash2(i, i + x), r: 2 + 3 * hash2(x, i * 3), a: 0.3, tint: 1 });
    for (let i = 0; i < 4; i++) MIST.push({ x: x + dx * 1.6 + (hash2(i, 3) - 0.5) * width, y: y - 2 - i * 1.5, z: z + dz * 1.6, s: (4 + 2 * i) * mistScale, ph: hash2(i, 9), r: 0.8, a: 0.22 });
  }
  return m;
}
// rim exit of a river: march along its last direction until we leave the island
function riverMouth(P) {
  const a = P[P.length - 4], b = P[P.length - 1];
  let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  let x = a[0], z = a[1];
  for (let s = 0; s < 60; s += 0.25) { x = a[0] + dx * s; z = a[1] + dz * s; if (COL_D[cidx(Math.round(x), Math.round(z))] <= 0) break; }
  return { x: x - dx * 0.6, z: z - dz * 0.6, dx, dz, L: Math.round(b[2]) };
}
for (const Rv of [RIVER_A, RIVER_B]) {
  const m = riverMouth(Rv);
  waterfall(m.x, m.L + 0.84, m.z, m.dx, m.dz, 8.5, 95, { k: 9, arc: 2.8, mistScale: 1.4 });
}
{ const m = riverMouth(RIVER_C); waterfall(m.x, m.L + 0.84, m.z, m.dx, m.dz, 3.2, 60, { k: 11, arc: 2.0 }); }
for (const [x0, z0, x1, z1, L] of STREAMS) {
  if (x1 > 160) continue;                       // the right-tip stream feeds the upward waterfall instead
  const len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len;
  let x = x0, z = z0;
  for (let s = 0; s < len + 20; s += 0.25) { x = x0 + dx * s; z = z0 + dz * s; if (COL_D[cidx(Math.round(x), Math.round(z))] <= 0) break; }
  waterfall(x - dx * 0.6, L + 0.84, z - dz * 0.6, dx, dz, 3.0, 55, { k: 11, arc: 1.6, mistScale: 0.7 });
}
// little cascades from the arcology garden decks
for (const f of ARCO_FALLS) {
  const dx = Math.cos(f.dir), dz = Math.sin(f.dir);
  const gy = gY(f.x + dx * 2, f.z + dz * 2);
  const drop = Math.max(4, f.y - gy - 0.5);
  waterfall(f.x - dx * 0.4, f.y, f.z - dz * 0.4, dx, dz, 1.3, drop, { k: 14, arc: 0.7, mist: false, alpha: 0.75 });
}
const mistMat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.25 });
const MIST_SPR = [];
onFrame(t => {
  while (MIST_SPR.length < MIST.length) { const p = MIST[MIST_SPR.length], s = new THREE.Sprite(mistMat.clone()); s.material.opacity = p.a; if (p.tint) s.material.color.setRGB(0.82, 0.93, 1.0); s.userData.noAO = true; s.renderOrder = 7; scene.add(s); MIST_SPR.push(s); }
  MIST.forEach((p, i) => {
    const a = TAU * (t / LOOP * 2 + p.ph);
    MIST_SPR[i].position.set(p.x + Math.cos(a) * p.r, p.y + Math.sin(a * 1.0) * p.r * 0.6, p.z + Math.sin(a) * p.r);
    MIST_SPR[i].scale.setScalar(p.s * (0.85 + 0.15 * Math.sin(a * 2)));
  });
});

// ===================== THE UPWARD WATERFALL: water lifts off the rim in a slow spiral into a cloud =====================
const UPF = {};
{
  const f = spineAt(1);
  let [x, z] = marchTo(f.x, f.z, f.tx, f.tz, 1.5);
  const rimY = gY(x, z);
  // small pool on the rim fed by the stream
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    if (dx * dx + dz * dz > 10) continue;
    const c = cidx(Math.round(x - f.tx * 3 + dx), Math.round(z - f.tz * 3 + dz));
    if (COL_D[c] <= 0.5) continue;
    const xx = Math.round(x - f.tx * 3 + dx), zz = Math.round(z - f.tz * 3 + dz);
    for (let y = rimY - 2; y < rimY + 4; y++) gset(xx, y, zz, y < rimY - 1 ? M.stoneW : y === rimY - 1 ? M.water : 0);
  }
  UPF.x = x + f.tx * 7; UPF.z = z + f.tz * 7; UPF.y = rimY - 0.4; UPF.H = 128;
  UPF.lip = { x, z, tx: f.tx, tz: f.tz };
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    const u = i / 200;
    const r = 7 + 5 * Math.sin(u * Math.PI * 0.9) + u * 5;
    const a = Math.atan2(-f.tz, -f.tx) + u * TAU * 2.75;
    pts.push(vec(UPF.x + Math.cos(a) * r, UPF.y + Math.pow(u, 0.9) * UPF.H, UPF.z + Math.sin(a) * r));
  }
  UPF.curve = new THREE.CatmullRomCurve3(pts);
  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U_TIME },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float T = uTime / 16.0;
        float s = fract(vUv.x * 18.0 - T * 6.0 + 0.3 * sin(vUv.y * 6.2831853 * 2.0));
        float st = smoothstep(0.0, 0.2, s) * smoothstep(1.0, 0.5, s);
        float fr = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float fade = smoothstep(0.0, 0.04, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
        vec3 col = mix(vec3(0.3, 0.8, 0.95), vec3(0.95, 1.0, 1.0), st * 0.7 + fr * 0.4);
        gl_FragColor = vec4(col * 1.2, (0.22 + 0.45 * st + 0.3 * fr) * fade); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const ribbon = new THREE.Mesh(varTube(UPF.curve, 600, 10, u => 2.2 - 0.9 * u), ribbonMat);
  ribbon.userData.noAO = true; ribbon.renderOrder = 6;
  scene.add(ribbon);
  // lift-off sheet bending up from the pool lip into the helix
  const p0 = UPF.curve.getPointAt(0);
  const lip = new THREE.CatmullRomCurve3([vec(x - f.tx * 2, rimY - 0.2, z - f.tz * 2), vec(x + f.tx * 1.5, rimY + 0.3, z + f.tz * 1.5), vec((x + p0.x) / 2 + f.tx, rimY + 2.5, (z + p0.z) / 2 + f.tz), p0.clone().add(vec(0, 2, 0))]);
  const lipM = new THREE.Mesh(new THREE.TubeGeometry(lip, 40, 1.3, 8, false), ribbonMat);
  lipM.userData.noAO = true; lipM.renderOrder = 6;
  scene.add(lipM);
  // droplets
  const N = 520;
  UPF.drops = makeInst(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0x7fe3f2, emissive: 0x2a8fa6, emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.9 }), N, { cast: false, noAO: true });
  UPF.N = N;
  // the cloud it rises into
  const cl = [];
  const r = mulberry32(77);
  for (let i = 0; i < 70; i++) {
    const gx = (r() + r() - 1), gz = (r() + r() - 1), fall = 1 - Math.min(1, Math.hypot(gx, gz));
    const s = Math.round(3 + 7 * fall + r() * 3);
    cl.push([UPF.x + gx * 26, UPF.y + UPF.H + 2 + fall * 8 * r() + s * 0.3, UPF.z + gz * 16, s]);
  }
  UPF.cloud = makeInst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffe3d4, emissiveIntensity: 0.15 }), cl.length, { cast: false });
  UPF.cl = cl;
  for (let i = 0; i < 10; i++) MIST.push({ x: UPF.x + (hash2(i, 1) - 0.5) * 30, y: UPF.y + UPF.H - 4 + hash2(i, 2) * 6, z: UPF.z + (hash2(i, 3) - 0.5) * 16, s: 16 + 10 * hash2(i, 4), ph: hash2(i, 5), r: 2, a: 0.25 });
}
{
  const p = new THREE.Vector3();
  onFrame(t => {
    for (let i = 0; i < UPF.N; i++) {
      const u = ph(t, 1, i / UPF.N + hash2(i, 3) * 0.002);
      UPF.curve.getPointAt(u, p);
      const j = 2.2 + 2.6 * u;
      const a = i * 2.39996;
      const s = (0.7 + 0.7 * hash2(i, 9)) * (1 - sstep(0.88, 1.0, u)) * sstep(0.0, 0.03, u);
      setInst(UPF.drops, i, p.x + Math.cos(a) * j * hash2(i, 1), p.y + (hash2(i, 2) - 0.5) * 2, p.z + Math.sin(a) * j * hash2(i, 1), u * 9, s);
    }
    UPF.drops.instanceMatrix.needsUpdate = true;
    UPF.cl.forEach(([x, y, z, s], i) => setInst(UPF.cloud, i, x + 2.5 * osc(t, 1, 0.1), y + 0.8 * osc(t, 2, i * 0.07), z, 0, s));
    UPF.cloud.instanceMatrix.needsUpdate = true;
  });
}
