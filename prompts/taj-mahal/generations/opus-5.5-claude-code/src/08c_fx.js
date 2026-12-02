// ============================================================================
//  Life III — smoke, flags, river mist, waterfall, and the per-frame driver
// ============================================================================
// ---------- soft billboard particles (smoke, mist puffs, spray)
const PUFF_CAP = 3000;
const puffGeo = new THREE.InstancedBufferGeometry();
puffGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
puffGeo.setIndex([0, 1, 2, 0, 2, 3]);
const puffOff = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_CAP * 4), 4);   // xyz + size
const puffCol = new THREE.InstancedBufferAttribute(new Float32Array(PUFF_CAP * 4), 4);   // rgb + alpha
puffGeo.setAttribute('ioff', puffOff); puffGeo.setAttribute('icol', puffCol);
const puffMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { fogCol: { value: FOG_COL } },
  vertexShader: `attribute vec4 ioff; attribute vec4 icol; varying vec2 vUv; varying vec4 vCol; varying float vDist;
void main(){ vUv = position.xy + 0.5; vCol = icol;
  vec4 mv = viewMatrix * vec4(ioff.xyz, 1.0); mv.xy += position.xy * ioff.w; vDist = -mv.z;
  gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vUv; varying vec4 vCol; varying float vDist; uniform vec3 fogCol;
${GLSL_NOISE}
void main(){ vec2 q = vUv - 0.5; float r = length(q) * 2.0;
  float n = vn(vUv * 3.0 + vCol.a * 13.0);
  float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.5) * vCol.a;
  if (a < 0.003) discard;
  vec3 c = mix(vCol.rgb, fogCol, smoothstep(700.0, 2600.0, vDist) * 0.8);
  gl_FragColor = vec4(c, a); }`,
});
const puffs = new THREE.Mesh(puffGeo, puffMat);
puffs.frustumCulled = false; puffs.renderOrder = 5;
scene.add(puffs);
REFL_HIDE.push(puffs);
let NP = 0;
function puff(x, y, z, size, r, g, b, a) {
  if (NP >= PUFF_CAP) return;
  puffOff.array.set([x, y, z, size], NP * 4); puffCol.array.set([r, g, b, a], NP * 4); NP++;
}
function drawSmoke(t) {
  for (const s of SMOKE) {
    const a = fract(t / s.T + s.i / s.n + s.ph);
    const rise = a * 16, drift = a * a * 9;
    const x = s.x - drift + Math.sin(a * 6 + s.ph * 9) * 0.6, z = s.z + Math.cos(a * 5 + s.ph * 7) * 0.5 - drift * 0.25;
    const alpha = Math.pow(1 - a, 1.5) * smooth(0, 0.08, a) * 0.55;
    const sz = (1.1 + a * 5.5) * s.sz;
    const lit = 0.75 + 0.25 * a;
    puff(x, s.y + rise, z, sz, 0.78 * lit, 0.72 * lit, 0.68 * lit, alpha);
  }
}

// ---------- flags (cloth waving in a vertex shader)
const flagMats = [];
function makeFlags() {
  const geo = new THREE.PlaneGeometry(4.8, 2.9, 12, 6); geo.translate(-2.4, -1.45, 0);
  for (const [x, y, z, ci] of FLAGS) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...FLAG_COLS[ci]), roughness: 0.9, side: THREE.DoubleSide });
    const u = { value: 0 };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.time = u;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float k = -position.x / 4.8;
transformed.z += sin(position.x * 2.2 + time * 7.0 + ${(x * 0.37).toFixed(2)}) * 0.35 * k + sin(position.x * 4.1 + position.y * 2.0 + time * 11.0) * 0.08 * k;
transformed.y += sin(position.x * 1.5 + time * 5.0) * 0.1 * k;`);
    };
    m.customProgramCacheKey = () => 'flag';
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = 0.35;     // wind from the east
    mesh.castShadow = true;
    scene.add(mesh);
    flagMats.push(u);
  }
}

// ---------- mist over the Yamuna
let mistMat;
function makeMist() {
  const pts = RIV.filter((r, i) => i % 4 === 0 && islandQ(r.x, r.z) < 0.93);
  const layers = [[WATER_Y + 0.8, 1.0], [WATER_Y + 3.2, 0.7], [WATER_Y + 6.5, 0.45]];
  const pos = [], uv = [], idx = [];
  let base = 0;
  for (const [yy, a] of layers) {
    for (let i = 0; i < pts.length; i++) {
      const r = pts[i], w = r.hw + 10;
      pos.push(r.x + r.tz * w, yy, r.z - r.tx * w, r.x - r.tz * w, yy, r.z + r.tx * w);
      const endF = Math.min(1, i / 12, (pts.length - 1 - i) / 12);
      uv.push(0, a * endF, 1, a * endF);
      if (i > 0) { const b = base + (i - 1) * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
    base += pts.length * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  mistMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, sunDir: { value: SUN_DIR } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float time;
${GLSL_NOISE}
void main(){
  float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
  vec2 p = vW.xz * 0.022 + vec2(-time * 0.035, time * 0.012) + vUv.y * 3.0;
  float n = fbm2(p) * 0.7 + fbm2(p * 2.7 - time * 0.02) * 0.4;
  float a = smoothstep(0.55, 1.0, n) * edge * vUv.y * 0.22;
  vec3 col = vec3(1.25, 1.02, 0.86);
  gl_FragColor = vec4(col, a);
}`,
  });
  const m = new THREE.Mesh(g, mistMat); m.renderOrder = 4; m.frustumCulled = false;
  scene.add(m); REFL_HIDE.push(m);
  if (location.search.includes('nomist')) m.visible = false;
}

// ---------- waterfall where the Yamuna pours off the island
let fallMat, FALL = null;
function makeWaterfall() {
  let iExit = -1;
  for (let i = RIV.length - 1; i > 0; i--) { const r = RIV[i]; if (inIsland(r.x, r.z)) { iExit = i; break; } }
  if (iExit < 0) return;
  const r = RIV[iExit];
  const nx = -r.tz, nz = r.tx;
  const W = r.hw * 2 + 4, NU = 24, NV = 48;
  const pos = [], uv = [], idx = [];
  for (let v = 0; v <= NV; v++) for (let u = 0; u <= NU; u++) {
    const tau = v / NV * 7.5;
    const lat = (u / NU - 0.5) * W * (1 + tau * 0.05);
    const fwd = 2.5 * tau + 0.3;
    const y = WATER_Y + 0.1 - 4.9 * tau * tau * 0.85;
    pos.push(r.x + r.tx * fwd + nx * lat, y, r.z + r.tz * fwd + nz * lat);
    uv.push(u / NU, v / NV);
  }
  for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const a = v * (NU + 1) + u; idx.push(a, a + NU + 1, a + 1, a + 1, a + NU + 1, a + NU + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  fallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float time;
${GLSL_NOISE}
void main(){
  float streak = vn(vec2(vUv.x * 60.0, vUv.y * 6.0 - time * 3.5)) * 0.6 + vn(vec2(vUv.x * 140.0, vUv.y * 14.0 - time * 5.0)) * 0.5;
  float side = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  float fade = smoothstep(1.0, 0.35, vUv.y);
  float a = clamp(0.45 + streak * 0.75, 0.0, 1.0) * side * fade * (0.9 - vUv.y * 0.3);
  vec3 col = mix(vec3(0.55, 0.72, 0.72), vec3(1.4, 1.35, 1.25), streak * (0.6 + vUv.y * 0.5));
  gl_FragColor = vec4(col, a);
}`,
  });
  const m = new THREE.Mesh(g, fallMat); m.renderOrder = 3; m.frustumCulled = false;
  scene.add(m); REFL_HIDE.push(m);
  FALL = { x: r.x, z: r.z, tx: r.tx, tz: r.tz, nx, nz, W };
}
function drawFallSpray(t) {
  if (!FALL) return;
  for (let i = 0; i < 160; i++) {
    const a = fract(t * 0.18 + i * 0.6180339);
    const lat = (hash2(i, 3) - 0.5) * FALL.W * 1.1;
    const tau = 0.4 + a * 6.5;
    const fwd = 2.5 * tau + 1 + hash2(i, 9) * 3;
    const y = WATER_Y - 4.2 * tau * tau * 0.85 - 2;
    const x = FALL.x + FALL.tx * fwd + FALL.nx * lat, z = FALL.z + FALL.tz * fwd + FALL.nz * lat;
    puff(x, y, z, 3 + a * 14, 1.1, 1.05, 1.0, (1 - a) * 0.22 * smooth(0, 0.1, a));
  }
  for (let i = 0; i < 30; i++) {
    const a = fract(t * 0.25 + i * 0.381966);
    const lat = (hash2(i, 5) - 0.5) * FALL.W;
    const x = FALL.x + FALL.tx * (1 + a * 2) + FALL.nx * lat, z = FALL.z + FALL.tz * (1 + a * 2) + FALL.nz * lat;
    puff(x, WATER_Y + 0.6 + a * 2.5, z, 2 + a * 3, 1.15, 1.1, 1.05, (1 - a) * 0.25);
  }
}

// ---------- the per-frame driver
function initLife() {
  setupLife();
  makeFlags(); makeMist(); makeWaterfall();
  // ripple rings: washermen and fountain basins
  const rr = riverMat.uniforms.rings.value; let n = 0;
  for (const [gx, gz] of GHAT_SPOTS) if (n < MAX_RINGS) rr[n++].set(gx + 0.5, gz + 0.5, hash2(gx, gz) * 6, 0.6);
  const gr = gardenMat.uniforms.rings.value; n = 0;
  for (const [x, , z, s] of FOUNTAINS) if (n < MAX_RINGS) gr[n++].set(x, z, n * 1.7, 0.5 * s);
  UPDATERS.push((t) => {
    NB = 0; NP = 0;
    drawWalkers(t); drawIdlers(t); drawProcession(t); drawCaravans(t); drawBoats(t);
    drawBirds(t); drawKites(t); drawFountains(t);
    drawSmoke(t); drawFallSpray(t);
    boxes.count = NB;
    boxes.instanceMatrix.needsUpdate = true; boxes.instanceColor.needsUpdate = true;
    puffGeo.instanceCount = NP; puffOff.needsUpdate = true; puffCol.needsUpdate = true;
    for (const u of flagMats) u.value = t;
    if (mistMat) mistMat.uniforms.time.value = t;
    if (fallMat) fallMat.uniforms.time.value = t;
  });
}
