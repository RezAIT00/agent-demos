// ===================== lod: far terrain (coarse voxel columns) + far ocean plane =====================
U.uLodCenter = { value: new THREE.Vector2() }; U.uLodRadius = { value: 100 };
const LOD_VS = /* glsl */`
in vec3 position; in vec3 normal; in vec3 color;
out vec3 vWorld; out vec3 vN; out vec3 vCol; out float vViewZ;
void main(){ vec4 wp = modelMatrix*vec4(position, 1.); vWorld = wp.xyz; vN = normal; vCol = color; vec4 vp = viewMatrix*wp; vViewZ = -vp.z; gl_Position = projectionMatrix*vp; }`;
const LOD_FS = /* glsl */`
uniform vec2 uLodCenter; uniform float uLodRadius;
in vec3 vWorld; in vec3 vN; in vec3 vCol; in float vViewZ; layout(location=0) out vec4 o;
void main(){
  if (length(vWorld.xz - uLodCenter) < uLodRadius) discard;
  vec3 n = normalize(vN);
  float nz = fbm2(vWorld.xz*0.05)*0.5 + vnoise2(vWorld.xz*0.4)*0.25 + 0.5;
  vec3 alb = vCol*(0.75 + 0.4*nz);
  // rock on steep sides, snow on high tops
  if (n.y < 0.5) alb = mix(alb, vec3(0.11, 0.105, 0.1), 0.6);
  if (n.y > 0.5 && vWorld.y > uSnowLine + 8. + fbm2(vWorld.xz*0.02)*14.) alb = vec3(0.72, 0.74, 0.78);
  float NoL = sat(dot(n, uLightDir));
  vec3 col = uLightCol*NoL*alb/PI*cloudShadow(vWorld) + skyIrr(n)*alb*0.9 + uBounce*alb*0.3;
  col += uLightning*vec3(0.6, 0.65, 0.9)*alb*0.5;
  o = vec4(col, 0.);
}`;
const LOD_PRE_FS = /* glsl */`
uniform vec2 uLodCenter; uniform float uLodRadius;
in vec3 vWorld; in vec3 vN; in vec3 vCol; in float vViewZ; layout(location=0) out vec4 o;
void main(){ if (length(vWorld.xz - uLodCenter) < uLodRadius) discard; o = vec4(normalize((viewMatrix*vec4(normalize(vN), 0.)).xyz), vViewZ); }`;
const OCEAN_FS = /* glsl */`
${ATMO_GLSL}
${SKY_COMMON}
uniform vec2 uLodCenter; uniform float uLodRadius; uniform sampler2D uWaterNrm; uniform float uWaveAmp;
in vec3 vWorld; in vec3 vN; in vec3 vCol; in float vViewZ; layout(location=0) out vec4 o;
void main(){
  if (length(vWorld.xz - uLodCenter) < uLodRadius) discard;
  vec3 V = normalize(uCamPos - vWorld); float dist = length(uCamPos - vWorld);
  vec2 w = uWind.xy*uTime;
  vec2 t1 = texture(uWaterNrm, vWorld.xz*0.021 + w*0.004).xy*2. - 1., t2 = texture(uWaterNrm, vWorld.xz*0.0067 - w*0.002 + 0.3).xy*2. - 1.;
  float k = mix(0.5, 0.12, smoothstep(100., 3000., dist)) * (0.7 + uWaveAmp*0.3);
  vec3 n = normalize(vec3((t1.x + t2.x)*k, 1., (t1.y + t2.y)*k));
  float NoV = sat(dot(n, V));
  float F = 0.02 + 0.98*pow(1. - NoV, 5.);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  vec3 refl = skyLum(normalize(vec3(R.x, max(R.y, 0.01), R.z)));
  vec3 deep = vec3(0.0, 0.035, 0.05) * (uSkyUp*1.3 + uLightCol*max(uLightDir.y, 0.)*0.12);
  vec3 col = mix(deep, refl, F);
  vec3 H = normalize(V + uLightDir); float a = 0.02 + 0.06*smoothstep(200., 3000., dist);
  col += uLightCol*D_GGX(sat(dot(n, H)), a)*V_SmithGGX(NoV + 1e-3, sat(dot(n, uLightDir)), a)*F_Schlick(vec3(0.02), sat(dot(V, H)))*sat(dot(n, uLightDir))*cloudShadow(vWorld);
  col += uLightning*vec3(0.5, 0.55, 0.7)*F;
  o = vec4(col, 0.);
}`;
class FarLOD {
  constructor() {
    this.tiles = new Map(); this.pending = new Set(); this.size = 128;
    const mk = (fs, o = {}) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + LOD_VS, fragmentShader: GLSL_COMMON + fs, uniforms: U }, o));
    this.mats = { main: mk(LOD_FS, { depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }), pre: mk(LOD_PRE_FS, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }), shadow: null };
    const om = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + LOD_VS, fragmentShader: GLSL_COMMON + OCEAN_FS, uniforms: Object.assign({}, U, RENDER_.sky.skyUniforms), depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
    // ocean: concentric ring disc (dense near, sparse far)
    const g = new THREE.CircleGeometry(30000, 96, 0, Math.PI * 2); g.rotateX(-Math.PI / 2);
    const col = new Float32Array(g.attributes.position.count * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.ocean = new THREE.Mesh(g, om); this.ocean.frustumCulled = false; const opre = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + LOD_VS, fragmentShader: GLSL_COMMON + LOD_PRE_FS, uniforms: U, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 });
    this.ocean.userData.pass = { main: om, pre: opre, shadow: null }; this.ocean.renderOrder = -1;
    RENDER_.scene.add(this.ocean);
    G.world.onLod = m => this.onTile(m);
    this.workerI = 0;
  }
  update(cam) {
    const R = QUALITY.renderDist; const cc = G.world.center;
    U.uLodCenter.value.set(cc[0] * 16 + 8, cc[1] * 16 + 8); U.uLodRadius.value = (R + 0.3) * 16;
    this.ocean.position.set(cam.x, SEA + 14 / 16 - 0.02, cam.z); this.ocean.updateMatrix();
    const S = this.size, range = QUALITY.lodRange; const tx = Math.floor(cam.x / S), tz = Math.floor(cam.z / S); const n = Math.ceil(range / S);
    const want = new Set();
    for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
      const x0 = (tx + dx) * S, z0 = (tz + dz) * S; const d = Math.hypot(Math.max(Math.abs(cam.x - (x0 + S / 2)) - S / 2, 0), Math.max(Math.abs(cam.z - (z0 + S / 2)) - S / 2, 0));
      if (d > range) continue; const farD = Math.hypot(Math.abs(cam.x - (x0 + S / 2)) + S / 2, Math.abs(cam.z - (z0 + S / 2)) + S / 2);
      if (farD < (R - 1) * 16) continue; // entirely inside real chunks
      const cell = d < 600 ? 4 : 8; const k = (tx + dx) + ',' + (tz + dz) + ',' + cell; want.add(k);
      if (!this.tiles.has(k) && !this.pending.has(k) && this.pending.size < 6) { this.pending.add(k); const w = G.world.workers[this.workerI++ % G.world.workers.length]; w.busy++; const id = G.world.jobId++; G.world.jobs.set(id, { type: 'lod' }); w.postMessage({ type: 'lod', id, tx: tx + dx, tz: tz + dz, size: S, cell }); }
    }
    for (const [k, t] of this.tiles) if (!want.has(k)) { const [a, b] = k.split(','); const alt = [...want].some(w => w.startsWith(a + ',' + b + ',')) && [...want].filter(w => w.startsWith(a + ',' + b + ',')).every(w => this.tiles.has(w)); if (!want.has(k) && (alt || ![...want].some(w => w.startsWith(a + ',' + b + ',')))) { t.parent && t.parent.remove(t); t.geometry.dispose(); this.tiles.delete(k); } }
  }
  onTile(m) {
    const k = m.tx + ',' + m.tz + ',' + m.cell; this.pending.delete(k);
    const n = m.n, N = n + 2, cell = m.cell, H = m.h, C = m.col; const pos = [], nrm = [], col = [];
    const quad = (a, b, c, d, nn, cc) => { for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); nrm.push(nn[0], nn[1], nn[2]); col.push(cc[0], cc[1], cc[2]); } };
    const lin = v => Math.pow(v / 255, 2.2);
    // corner heights = average of the 4 surrounding cells (smooth far heightfield)
    const ch = (i, j) => (H[j * N + i] + H[j * N + i - 1] + H[(j - 1) * N + i] + H[(j - 1) * N + i - 1]) * 0.25;
    for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) {
      const x0 = (i - 1) * cell, z0 = (j - 1) * cell, x1 = x0 + cell, z1 = z0 + cell; const ci = (j * N + i) * 4;
      const c = [lin(C[ci]), lin(C[ci + 1]), lin(C[ci + 2])];
      const a = [x0, ch(i, j), z0], b = [x0, ch(i, j + 1), z1], cc = [x1, ch(i + 1, j + 1), z1], d = [x1, ch(i + 1, j), z0];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; const l = Math.hypot(nx, ny, nz) || 1;
      quad(a, b, cc, d, [nx / l, ny / l, nz / l], c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.mats.main); mesh.userData.pass = this.mats; mesh.position.set(m.tx * m.size, 0, m.tz * m.size); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    // replace coarser/finer variant of the same tile
    const [a, b] = [m.tx, m.tz]; for (const [kk, t] of this.tiles) { if (kk.startsWith(a + ',' + b + ',') && kk !== k) { t.parent && t.parent.remove(t); t.geometry.dispose(); this.tiles.delete(kk); } }
    RENDER_.scene.add(mesh); this.tiles.set(k, mesh);
  }
}
