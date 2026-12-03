// ---------------------------------------------------------------- build the world
buildTerrain();
buildTrackAndBridges();
buildTower();
buildTunnel();
buildStalls();
buildFerrisAndCarousel();
buildCanopyWalk();
buildLampsAndHedges();
buildTrees();
buildRimVines();
clusterCrystals();

const O = meshGrid();
const VOX = geomFrom(O);
const voxelMat = makeLitMaterial(false);
const voxelMesh = new THREE.Mesh(VOX, voxelMat);
voxelMesh.castShadow = true;
voxelMesh.receiveShadow = true;
SCENE.add(voxelMesh);
LIT.add(O.pos.a.slice(0, O.pos.n), O.nor.a.slice(0, O.nor.n), 1);

const emGeo = new THREE.BufferGeometry();
emGeo.setAttribute('position', new THREE.BufferAttribute(O.epos.a.slice(0, O.epos.n), 3));
emGeo.setAttribute('color', new THREE.BufferAttribute(O.ecol.a.slice(0, O.ecol.n), 3));
emGeo.setAttribute('aOn', new THREE.BufferAttribute(O.eon.a.slice(0, O.eon.n), 1));
emGeo.setAttribute('aKind', new THREE.BufferAttribute(O.eki.a.slice(0, O.eki.n), 1));
emGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(O.eidx.a.subarray(0, O.eidx.n)), 1));
const emMesh = new THREE.Mesh(emGeo, emMat);
SCENE.add(emMesh);

buildField();
buildFlowers();
buildWhale();
buildKoi();
buildJelly();
buildLanterns();
buildFlies();
buildFerris();
buildBeams();
buildIslets();
buildFireworks();
buildWaterfall();
buildPeople();

SCENE.add(SKY);
SCENE.add(BULBS.mesh);
SCENE.add(BULBD.mesh);
SCENE.add(GLOW.mesh);
SCENE.add(GLOWA.mesh);
SCENE.add(LITB.mesh);
SCENE.add(ORBS.mesh);
SCENE.add(BODY.mesh);
SCENE.add(HEAD.mesh);
const WATERM = buildWater();
const HAZEM = buildHaze();
buildSprites();

LIT.finalize();
{
  let off = 0;
  for (const r of litRanges) { r.start = off; off += r.pos.length / 3; }
  const mk = (i) => new THREE.BufferAttribute(LIT.acc.subarray(litRanges[i].start * 3, (litRanges[i].start + litRanges[i].pos.length / 3) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  VOX.setAttribute('aLight', mk(0));
  WATERM.geometry.setAttribute('aLight', mk(1));
  HAZEM.geometry.setAttribute('aLight', mk(2));
}

// ---------------------------------------------------------------- lights, camera, renderer
SCENE.fog = new THREE.FogExp2(new THREE.Color(0.028, 0.032, 0.095), 0.0021);

const moon = new THREE.DirectionalLight(new THREE.Color(0.5, 0.64, 1.0), 1.7);
{
  const az = -9 * Math.PI / 180, el = 34 * Math.PI / 180;
  moon.position.set(Math.sin(az) * Math.cos(el) * 220, Math.sin(el) * 220, Math.cos(az) * Math.cos(el) * 220);
  moon.castShadow = true;
  moon.shadow.mapSize.set(4096, 4096);
  const sc = moon.shadow.camera;
  sc.left = -88; sc.right = 88; sc.top = 88; sc.bottom = -88; sc.near = 60; sc.far = 420;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.7;
}
SCENE.add(moon);
SCENE.add(moon.target);
const FILL = new THREE.Color(0.05, 0.06, 0.11);
BODY.mesh.material.userData.uExtraLight.value.copy(FILL);
HEAD.mesh.material.userData.uExtraLight.value.copy(FILL);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.2, 0.25, 0.5), new THREE.Color(0.06, 0.05, 0.1), 1.4);
SCENE.add(hemi);

const camera = new THREE.PerspectiveCamera(40, W / H, 2, 2600);
camera.layers.enable(1);
const UPV = new THREE.Vector3(0, 1, 0);
function updateCamera(t) {
  const s = t / DURATION;
  const az = (-15 + 30 * s) * Math.PI / 180, dist = lerp(190, 158, s), el = lerp(21, 19, s) * Math.PI / 180, ty = lerp(6, 16, s);
  camera.position.set(Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(0, ty, 0);
  camera.updateMatrixWorld(true);
  _cam.p.copy(camera.position);
  camera.getWorldDirection(_cam.f);
  _cam.r.crossVectors(_cam.f, UPV).normalize();
  _cam.u.crossVectors(_cam.r, _cam.f);
  SKY.position.copy(camera.position);
}

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
{
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
}

class SSRenderPass extends Pass {
  constructor(scene, cam, ss) {
    super();
    this.scene = scene; this.cam = cam;
    this.rt = new THREE.WebGLRenderTarget(W * ss, H * ss, { type: THREE.HalfFloatType, samples: 0 });
    this.rt.texture.minFilter = THREE.LinearFilter;
    this.rt.texture.magFilter = THREE.LinearFilter;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.rt.texture }, uTexel: { value: new THREE.Vector2(1 / (W * ss), 1 / (H * ss)) }, uN: { value: ss } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uN; varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  float n = uN * uN;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    if (float(j) >= uN || float(i) >= uN) continue;
    vec2 o = (vec2(float(i), float(j)) + 0.5) / uN - 0.5;
    c += texture2D(tDiffuse, vUv + o * uTexel).rgb;
  }
  c /= n;
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c = clamp(c, vec3(0.0), vec3(64.0));
  gl_FragColor = vec4(c, 1.0);
}`,
      depthTest: false, depthWrite: false,
    });
    this.fsq = new FullScreenQuad(this.mat);
    this.needsSwap = true;
  }
  render(r, writeBuffer) {
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.cam);
    r.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsq.render(r);
  }
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
composer.setPixelRatio(1);
composer.setSize(W, H);
composer.addPass(new SSRenderPass(SCENE, camera, SS));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.38, 0.5, 1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- frame
const UPDATES = [updateTower, staticLights, updateField, updateFountains, updateWhale, updateKoi, updateFlowers, updateJelly, updateTrain, updateLanterns, updateFerris, updateCarousel, updateFireworks, updateWaterfall];
function frame(t) {
  UNI.uTime.value = t;
  UNI.uWaveR.value = waveR(t);
  UNI.uWaveAmp.value = t < WAVE_T0 ? 0 : 2.6 * (1 - smoothstep(1.25, 1.95, t));
  emMat.uniforms.uTime.value = t;
  updateCamera(t);
  PASS = 0; LN = 0;
  for (const f of UPDATES) f(t);
  LIT.update();
  PASS = 1;
  GLOW.begin(); GLOWA.begin(); LITB.begin();
  for (const f of UPDATES) f(t);
  updatePeople(t);
  updateBoats(t);
  updateSwans(t);
  updateOwl(t);
  updateMoths(t);
  updateFlies(t);
  updateIslets(t);
  updateSprites(t);
  GLOW.end(); GLOWA.end(); LITB.end(); BODY.end(); HEAD.end();
  BULBS.update(t);
  BULBD.update(t);
  VOX.attributes.aLight.needsUpdate = true;
  WATERM.geometry.attributes.aLight.needsUpdate = true;
  HAZEM.geometry.attributes.aLight.needsUpdate = true;
  composer.render();
}
window.renderAt = (t) => { frame(t); return true; };
window.__info = { w: W, h: H, fps: FPS, duration: DURATION, verts: VOX.attributes.position.count, bulbs: BULBS.n + BULBD.n, orbs: ORB_N, people: P.length, lights: 0 };

if (CAPTURE) {
  frame(0);
} else {
  const t0 = performance.now();
  const loop = () => { frame(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
window.__dbg = { SCENE, THREE, renderer, composer, camera, UNI, GLOW, GLOWA, LITB, SPR, FW, lightCount: () => LN, lights: () => Array.from(LIGHTS.subarray(0, LN * 7)) };
window.__ready = true;
