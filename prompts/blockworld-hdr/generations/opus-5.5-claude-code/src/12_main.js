// ------------------------------------------------------------------- main -----
let renderer, camera, mainScene, transScene;
const SHADOW = {};
const DEPTH_VERT = /* glsl */`void main(){ gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.0); }`;
const LEAVES_DEPTH_FRAG = /* glsl */`
precision highp float;
precision highp sampler2DArray;
${LAYER_DEFINES}
${GLSL_NOISE}
${GLSL_FACE}
uniform sampler2DArray uAlbArr;
flat in vec4 vInfo; in float vAO; in vec3 vWorld; in float vViewZ;
void main(){
  int L = int(vInfo.x + 0.5), face = int(vInfo.y + 0.5);
  float rnd = vInfo.w/255.0;
  vec3 N0, T0, B0; faceFrame(face, N0, T0, B0);
  vec3 P = vWorld;
  vec3 cell = floor(P - N0*0.5 + 0.0001);
  vec2 uvc = vec2(dot(P, T0), dot(P, B0));
  vec2 org = vec2(dot(cell + 0.5, T0), dot(cell + 0.5, B0)) - 0.5;
  vec2 uv = fract(uvc - org);
  int rot = int(rnd*4.0) & 3;
  if (rot == 1) uv = vec2(uv.y, 1.0 - uv.x); else if (rot == 2) uv = 1.0 - uv; else if (rot == 3) uv = vec2(1.0 - uv.y, uv.x);
  if (textureLod(uAlbArr, vec3(uv, float(L)), 1.0).a < 0.5) discard;
  gl_FragColor = vec4(1.0);
}
`;

function makeShadowRT(size) {
  const dt = new THREE.DepthTexture(size, size, THREE.FloatType);
  dt.minFilter = dt.magFilter = THREE.NearestFilter;
  return new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, depthTexture: dt, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
}
const BIAS_M = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
// fit an orthographic sun camera around a world-space box (+ extra depth toward the sun for off-box casters)
function fitShadowBox(cam, min, max, extraBack) {
  const f = SUN.clone().negate();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f).normalize();
  let r0 = 1e9, r1 = -1e9, u0 = 1e9, u1 = -1e9, s0 = 1e9, s1 = -1e9;
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
    const a = p.dot(r), b = p.dot(u), c = p.dot(SUN);
    r0 = Math.min(r0, a); r1 = Math.max(r1, a); u0 = Math.min(u0, b); u1 = Math.max(u1, b); s0 = Math.min(s0, c); s1 = Math.max(s1, c);
  }
  return setShadowCam(cam, r, u, (r0 + r1) / 2, (u0 + u1) / 2, (r1 - r0) / 2, (u1 - u0) / 2, s1 + extraBack, s1 - s0 + extraBack + 5);
}
function setShadowCam(cam, r, u, rc, uc, hw, hh, sBack, depth) {
  const center = r.clone().multiplyScalar(rc).addScaledVector(u, uc);
  cam.position.copy(center).addScaledVector(SUN, sBack);
  cam.up.copy(u);
  cam.lookAt(cam.position.clone().sub(SUN));
  cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.near = 0; cam.far = depth;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  return { hw, hh, depth };
}
function shadowMatrix(cam, out) { return out.multiplyMatrices(BIAS_M, cam.projectionMatrix).multiply(cam.matrixWorldInverse); }
function renderShadow(rt, cam, scene) {
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 1);
  renderer.clear(true, true, false);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
}

function buildShadows(meshes) {
  const depthMat = new THREE.ShaderMaterial({ vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });
  const leavesDepthStatic = new THREE.ShaderMaterial({ uniforms: { uAlbArr: U.uAlbArr, uTime: { value: 0 }, uWind: U.uWind }, vertexShader: LEAVES_VERT, fragmentShader: LEAVES_DEPTH_FRAG, side: THREE.DoubleSide });
  const leavesDepthDyn = new THREE.ShaderMaterial({ uniforms: { uAlbArr: U.uAlbArr, uTime: U.uTime, uWind: U.uWind }, vertexShader: LEAVES_VERT, fragmentShader: LEAVES_DEPTH_FRAG, side: THREE.DoubleSide });
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m; };
  SHADOW.staticScene = new THREE.Scene();
  SHADOW.staticScene.add(mk(meshes.terrain.geometry, depthMat), mk(meshes.far.geometry, depthMat), mk(meshes.leaves.geometry, leavesDepthStatic), mk(meshes.lava.geometry, depthMat));
  SHADOW.dynScene = new THREE.Scene();
  SHADOW.dynScene.add(mk(meshes.terrain.geometry, depthMat), mk(meshes.far.geometry, depthMat), mk(meshes.leaves.geometry, leavesDepthDyn), mk(meshes.lava.geometry, depthMat));
  const boxDepth = new THREE.InstancedMesh(BOXES.mesh.geometry, BOXES.mesh.userData.depthMat, BOX_MAX);
  boxDepth.instanceMatrix = BOXES.mesh.instanceMatrix; boxDepth.frustumCulled = false;
  SHADOW.boxDepth = boxDepth;
  SHADOW.dynScene.add(boxDepth);
  // cascades
  SHADOW.cam0 = new THREE.OrthographicCamera(); SHADOW.cam1 = new THREE.OrthographicCamera(); SHADOW.cam2 = new THREE.OrthographicCamera();
  const S0 = CAPTURE ? 4096 : 3072, S1 = CAPTURE ? 8192 : 6144, S2 = 4096;
  SHADOW.rt0 = makeShadowRT(S0); SHADOW.rt1 = makeShadowRT(S1); SHADOW.rt2 = makeShadowRT(S2);
  SHADOW.S0 = S0;
  const f1 = fitShadowBox(SHADOW.cam1, new THREE.Vector3(OX, 28, OZ), new THREE.Vector3(OX + WX, WY, OZ + WZ), 650);
  const f2 = fitShadowBox(SHADOW.cam2, new THREE.Vector3(EX0, 28, EZ0), new THREE.Vector3(EX1, 220, EZ1), 300);
  renderShadow(SHADOW.rt1, SHADOW.cam1, SHADOW.staticScene);
  renderShadow(SHADOW.rt2, SHADOW.cam2, SHADOW.staticScene);
  shadowMatrix(SHADOW.cam1, U.uShadowM1.value); shadowMatrix(SHADOW.cam2, U.uShadowM2.value);
  const t1 = Math.max(f1.hw, f1.hh) * 2 / S1, t2 = Math.max(f2.hw, f2.hh) * 2 / S2;
  U.uShadowP1.value.set(t1, f1.depth, t1 * 1.2, 0.03 / f1.depth);
  U.uShadowP2.value.set(t2, f2.depth, t2 * 1.0, 0.10 / f2.depth);
  U.uShadow1.value = SHADOW.rt1.depthTexture; U.uShadow2.value = SHADOW.rt2.depthTexture;
  logT(`shadow cascades: C1 ${(t1 * 100).toFixed(1)}cm/texel depth ${f1.depth.toFixed(0)}m, C2 ${(t2 * 100).toFixed(1)}cm/texel`);
}
// near cascade follows the camera's view
function updateDynamicShadow(cam, fwd) {
  const f = SUN.clone().negate();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(r, f).normalize();
  const focus = cam.pos.clone().addScaledVector(fwd, 26);
  const HW = 40, HH = 26;
  const texel = HW * 2 / SHADOW.S0;
  // snap to texels
  let rc = focus.dot(r), uc = focus.dot(u);
  rc = Math.round(rc / texel) * texel; uc = Math.round(uc / (HH * 2 / SHADOW.S0)) * (HH * 2 / SHADOW.S0);
  const sc = focus.dot(SUN);
  const back = 420;
  setShadowCam(SHADOW.cam0, r, u, rc, uc, HW, HH, sc + back, back + 160);
  SHADOW.boxDepth.count = BOXES.mesh.count;
  renderShadow(SHADOW.rt0, SHADOW.cam0, SHADOW.dynScene);
  shadowMatrix(SHADOW.cam0, U.uShadowM0.value);
  U.uShadowP0.value.set(texel, back + 160, texel * 1.5, 0.012 / (back + 160));
  U.uShadow0.value = SHADOW.rt0.depthTexture;
}

function checkCameraPath() {
  let worst = 9, at = -1, lowWater = 9;
  for (let i = 0; i <= DURATION * 30; i++) {
    const p = cameraAt(i / 30).pos;
    let dmin = 9;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
      const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + dy, z = Math.floor(p.z) + dz;
      const b = getB(x, y, z);
      if (b === B.AIR || b === B.WATER || b === B.FALLS) continue;
      const cx = clamp(p.x, x, x + 1), cy = clamp(p.y, y, y + 1), cz = clamp(p.z, z, z + 1);
      dmin = Math.min(dmin, Math.hypot(p.x - cx, p.y - cy, p.z - cz));
    }
    if (dmin < worst) { worst = dmin; at = i / 30; }
    lowWater = Math.min(lowWater, p.y - 39.88);
  }
  window.__camClear = { min: worst, t: at, aboveWater: lowWater };
  logT(`camera clearance: min ${worst.toFixed(2)} m at t=${at.toFixed(2)}, min height above water ${lowWater.toFixed(2)} m`);
}

async function init() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, alpha: false, stencil: false, depth: true });
  renderer.setPixelRatio(1);
  renderer.setSize(OUT_W, OUT_H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  document.body.appendChild(renderer.domElement);
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  logT('GPU: ' + window.__gpu);
  loadBar(0.02); await tick();
  generateWorld(); logT('world generated'); loadBar(0.1); await tick();
  computeWorldMap();
  buildCoreMeshes(); buildFarMesh();
  logT('meshes ' + JSON.stringify(collectStats())); loadBar(0.2); await tick();
  const tex = await generateTextures(renderer); logT('textures generated'); loadBar(0.4); await tick();
  bakeSky(renderer); loadBar(0.5); await tick();
  await bakeVolumes(renderer);
  // shared uniforms
  U.uSunColor.value.set(SKY.sunIrr[0], SKY.sunIrr[1], SKY.sunIrr[2]);
  U.uSH.value = SKY.sh; U.uEnv.value = SKY.env;
  U.uVolA.value = VOL.A; U.uVolB.value = VOL.B; U.uVolC.value = VOL.C;
  U.uAlbArr.value = tex.alb; U.uNrmArr.value = tex.nrm;
  const wmHalf = new Uint16Array(WORLD_MAP.length);
  for (let i = 0; i < WORLD_MAP.length; i++) wmHalf[i] = THREE.DataUtils.toHalfFloat(WORLD_MAP[i]);
  const wmTex = new THREE.DataTexture(wmHalf, WX, WZ, THREE.RGBAFormat, THREE.HalfFloatType);
  wmTex.minFilter = wmTex.magFilter = THREE.LinearFilter; wmTex.needsUpdate = true;
  U.uWorldMap.value = wmTex;
  const be = evalSH(SKY.shL, [0, 1, 0]);
  U.uBounceDef.value.set(0.06 * be[0] / Math.PI, 0.06 * be[1] / Math.PI, 0.05 * be[2] / Math.PI);
  // materials and meshes
  const terrainMat = new THREE.ShaderMaterial({ uniforms: { ...U, uIsFar: { value: 0 } }, vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG });
  const farMat = new THREE.ShaderMaterial({ uniforms: { ...U, uIsFar: { value: 1 } }, vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG });
  const leavesMat = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: LEAVES_VERT, fragmentShader: LEAVES_FRAG, side: THREE.DoubleSide, alphaToCoverage: MSAA > 0, defines: MSAA > 0 ? {} : { NO_A2C: 1 } });
  const lavaMat = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: TERRAIN_VERT, fragmentShader: LAVA_FRAG });
  const mk = (buf, mat) => { const m = new THREE.Mesh(buf.toGeometry(), mat); m.frustumCulled = false; return m; };
  const meshes = { terrain: mk(MESH.terrainCore, terrainMat), far: mk(MESH.far, farMat), leaves: mk(MESH.leaves, leavesMat), lava: mk(MESH.lava, lavaMat) };
  buildProps(); logT('props built'); await tick();
  buildFX();
  initPost(renderer);
  buildShadows(meshes); loadBar(0.95); await tick();
  camera = new THREE.PerspectiveCamera(40, OUT_W / OUT_H, 0.15, 3500);
  mainScene = new THREE.Scene();
  mainScene.add(FX.sky, meshes.terrain, meshes.far, meshes.leaves, meshes.lava, PROPS.grass, PROPS.crops, BOXES.mesh, PROPS.leafMesh);
  transScene = new THREE.Scene();
  transScene.add(POST.fill, FX.water, FX.falls, FX.haze, FX.particles);
  FX.waterMat.uniforms.uScene.value = POST.copyRT.texture;
  FX.partMat.uniforms.uScene.value = POST.copyRT.texture;
  FX.hazeMat.uniforms.uScene.value = POST.copyRT.texture;
  checkCameraPath();
  // compile everything once
  renderAt(0);
  renderer.getContext().finish();
  logT('first frame rendered');
  loadBar(1);
  window.__ready = true;
}

function renderAt(t) {
  t = Math.max(0, Math.min(DURATION, t));
  const cam = cameraAt(t);
  if (window.__camOverride) Object.assign(cam, window.__camOverride(t));   // debug hook only
  camera.fov = cam.fov;
  camera.position.copy(cam.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(cam.target);
  camera.rotateZ(cam.roll);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const fwd = cam.target.clone().sub(cam.pos).normalize();
  U.uTime.value = t;
  U.uFlicker.value = 1 + 0.05 * Math.sin(t * 7.3) + 0.035 * Math.sin(t * 13.1 + 1.3) + 0.02 * Math.sin(t * 23.7);
  POST.fogMat.uniforms.uFogAmt.value = 1 - 0.65 * smoothstep(0.5, 13.5, t);
  updateProps(t);
  updateFX(t);
  updateDynamicShadow(cam, fwd);
  // opaque
  renderer.setRenderTarget(POST.sceneRT);
  renderer.setClearColor(0x000000, 1);
  renderer.clear(true, true, false);
  renderer.render(mainScene, camera);
  postPass(renderer, POST.copyMat, POST.copyRT);
  // transparent: refractive water, waterfall, particles, heat haze
  FX.waterMat.uniforms.uProjM.value.copy(camera.projectionMatrix);
  FX.waterMat.uniforms.uPixAng.value = 2 * Math.tan(cam.fov * Math.PI / 360) / RH;
  renderer.setRenderTarget(POST.transRT);
  renderer.clear(true, true, false);
  renderer.render(transScene, camera);
  // post
  const f = POST.finalMat.uniforms;
  const sp = sunScreenVisibility(camera);
  if (sp) f.uSunScr.value.set(sp[0], sp[1], 1); else f.uSunScr.value.set(0, 0, 0);
  f.uSunCol.value.copy(U.uSunColor.value);
  f.uFrame.value = Math.round(t * 30);
  runPost(renderer, camera, cam);
}

window.renderAt = (t) => { renderAt(t); return true; };
window.__dbg = { THREE, SKY, VOL, POST, U, FX, PROPS, MESH, SHADOW, cameraAt, getB, RC, RWID, HF, HT, hfIdx, TREES, HOUSES, CAVE, FALLS, SUN, surfaceY, B, EX0, EX1, EZ0, EZ1, OX, OZ, WX, WZ, WY, get renderer() { return renderer; }, get camera() { return camera; } };
window.grab = () => renderer.domElement.toDataURL('image/png');
// debug: show a texture on the canvas (mode 0 rgb*scale, 1 alpha/scale, 2 rgb raw)
const DEBUG_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uTex; uniform int uMode; uniform float uScale;
in vec2 vUv;
void main(){
  vec4 c = textureLod(uTex, vUv, 0.0);
  vec3 o = uMode == 0 ? c.rgb*uScale : (uMode == 1 ? vec3(c.a/uScale) : c.rgb);
  if (any(isnan(c))) o = vec3(1.0, 0.0, 1.0);
  if (uMode == 0) o = o/(1.0 + o);
  gl_FragColor = vec4(pow(clamp(o, 0.0, 1.0), vec3(1.0/2.2)), 1.0);
}`;
window.__show = (tex, mode = 0, scale = 1) => {
  if (!window.__dbgMat) window.__dbgMat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: DEBUG_FRAG, uniforms: { uTex: { value: null }, uMode: { value: 0 }, uScale: { value: 1 } }, depthTest: false, depthWrite: false });
  const m = window.__dbgMat; m.uniforms.uTex.value = tex; m.uniforms.uMode.value = mode; m.uniforms.uScale.value = scale;
  postPass(renderer, m, null);
  return renderer.domElement.toDataURL('image/png');
};
window.__ready = false;
init().then(() => {
  if (CAPTURE) return;
  const fixed = QS.has('t') ? parseFloat(QS.get('t')) : null;
  if (fixed !== null) { renderAt(fixed); return; }
  const start = performance.now();
  const loop = () => { renderAt(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}).catch(e => { console.error(e); window.__error = String(e && e.stack || e); });
