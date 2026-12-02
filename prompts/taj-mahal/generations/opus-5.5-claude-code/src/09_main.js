// ============================================================================
//  Assemble, light, camera, post — and the deterministic renderAt(t)
// ============================================================================
const tBuild0 = performance.now();
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.appendChild(renderer.domElement);
{
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpuInfo = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
}

// ---------------------------------------------------------------- build the world
buildIsland();
carveRiver();
if (typeof buildFort === 'function') buildFort();
if (typeof buildCity === 'function') buildCity();
buildTajComplex();
if (typeof afterBuild === 'function') afterBuild();

const matMerged = voxelMaterial('merged', { bevelW: 0.14, bevelK: 0.85 });
const matFine = voxelMaterial('merged', { bevelW: 0.14, bevelK: 0.55, pixA: 0.10, pixB: 0.32, edge: 0.05 });
const geoMain = meshGrid(G, { skipDown: false });
const meshMain = new THREE.Mesh(geoMain, matMerged);
meshMain.position.set(G.ox, G.oy, G.oz);
meshMain.castShadow = meshMain.receiveShadow = true;
scene.add(meshMain);
const geoFine = meshGrid(F, { lowFreq: 0.06 });
const meshFine = new THREE.Mesh(geoFine, matFine);
meshFine.position.set(F.ox, F.oy, F.oz); meshFine.scale.setScalar(F.s);
meshFine.castShadow = meshFine.receiveShadow = true;
scene.add(meshFine);
console.log('faces main', geoMain.userData.faces, 'fine', geoFine.userData.faces);

// ---------------------------------------------------------------- water surfaces
const riverRefl = makeReflector(WATER_Y, 0.5);
const gardenRefl = makeReflector(0.9, 0.5);
const riverCells = [];
for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) {
  const c = k * G.nx + i;
  if (rIdx[c] < 0 || rDist[c] > RIV[rIdx[c]].hw + 8) continue;
  const x = G.wx(i), z = G.wz(k);
  if (!inIsland(x, z)) continue;
  let top = -999;
  for (let j = GJ0 + 2; j >= 0; j--) if (G.get(i, j, k)) { top = G.oy + j + 1; break; }
  if (top < WATER_Y && top > -60) riverCells.push([G.ox + i, G.oz + k, G.ox + i + 1, G.oz + k + 1]);
}
const riverMat = waterMaterial(riverRefl, { deep: '#2a5a52', refl: 0.11, wave: 0.11 });
const riverMesh = new THREE.Mesh(quadsGeometry(riverCells, WATER_Y), riverMat);
riverMesh.receiveShadow = false;
scene.add(riverMesh);
const gardenCells = [];
for (let lz = 80.5; lz < 280; lz++) for (let lx = -165.5; lx < 166; lx++) {
  const ax = Math.abs(lx), agz = Math.abs(lz - 180);
  const pool = ax < 11 && agz < 11, chNS = ax < 6 && lz >= 96 && lz < 264 && !(ax < 14 && agz < 14), chEW = agz < 4 && ax >= 14 && ax < 156;
  if (pool || chNS || chEW) gardenCells.push([toWX(lx - 0.5), toWZ(lz - 0.5), toWX(lx + 0.5), toWZ(lz + 0.5)]);
}
const gardenMat = waterMaterial(gardenRefl, { deep: '#0f2a33', refl: 0.62, wave: 0.035, foam: 0.6 });
const gardenWater = new THREE.Mesh(quadsGeometry(gardenCells, 0.9), gardenMat);
scene.add(gardenWater);
if (typeof initLife === 'function') initLife();

// ---------------------------------------------------------------- light & atmosphere
const sky = makeSky();
scene.add(sky);
scene.fog = new THREE.Fog(FOG_COL, 700, 2600);
const sun = new THREE.DirectionalLight(SUN_COL, 6.2);
sun.position.copy(SUN_DIR).multiplyScalar(700);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(8192, 8192);
Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 100, far: 1500 });
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.25;
sun.shadow.radius = 2;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.52, 0.66, 1.0), new THREE.Color(0.55, 0.40, 0.30), 0.22);
scene.add(hemi);
{ // image-based ambient from the sky itself
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(makeSky());
  const env = pm.fromScene(envScene, 0.02, 1, 5000);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;
}

// ---------------------------------------------------------------- camera
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 5, 6000);
const camTarget = new THREE.Vector3();
function cameraAt(t) {
  const u = clamp(t / DURATION, 0, 1);
  const e = 0.4 * u + 0.6 * (u * u * (3 - 2 * u));
  const az = THREE.MathUtils.degToRad(lerp(-14, 11, e));
  const el = THREE.MathUtils.degToRad(lerp(30, 23, e));
  const dist = lerp(700, 380, e);
  camTarget.set(lerp(-4, 0, e), lerp(-30, 21, e), lerp(4, -72, e));
  camera.position.set(camTarget.x + dist * Math.sin(az) * Math.cos(el), camTarget.y + dist * Math.sin(el), camTarget.z + dist * Math.cos(az) * Math.cos(el));
  camera.lookAt(camTarget);
  const cq = new URLSearchParams(location.search).get('cam');
  if (cq) { const v = cq.split(',').map(Number); camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]); if (v[6]) { camera.fov = v[6]; camera.updateProjectionMatrix(); } }
  camera.updateMatrixWorld();
}

// ---------------------------------------------------------------- post
const rtMain = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rtMain);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1.15);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  vec2 q = vUv - 0.5; q.x *= 1.25;
  float vig = 1.0 - smoothstep(0.35, 0.95, length(q)) * 0.38;
  c *= vig;
  c = mix(c, c * vec3(1.03, 1.0, 0.95), 0.6);
  gl_FragColor = vec4(c, 1.0);
}`,
});
composer.addPass(grade);

function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  let w = W, h = Math.round(W * 9 / 16);
  if (h > H) { h = H; w = Math.round(H * 16 / 9); }
  const dpr = CAPTURE ? window.devicePixelRatio : Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  renderer.domElement.style.left = ((W - w) / 2) + 'px';
  renderer.domElement.style.top = ((H - h) / 2) + 'px';
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- deterministic frame
function renderAt(t) {
  t = clamp(t, 0, DURATION);
  cameraAt(t);
  sky.material.uniforms.time.value = t;
  riverMat.uniforms.time.value = t;
  gardenMat.uniforms.time.value = t;
  for (const f of UPDATERS) f(t);
  renderer.shadowMap.needsUpdate = true;
  const hide = [riverMesh, gardenWater, ...REFL_HIDE];
  riverRefl.update(renderer, scene, camera, hide);
  gardenRefl.update(renderer, scene, camera, hide);
  composer.render();
}
window.renderAt = renderAt;
renderAt(0);
console.log('build+first frame', ((performance.now() - tBuild0) / 1000).toFixed(2) + 's');
window.__ready = true;
if (!CAPTURE) {
  const t0 = performance.now();
  const loop = () => { renderAt(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
