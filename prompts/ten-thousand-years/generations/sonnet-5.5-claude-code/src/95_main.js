// ------------------------------------------------------------------ world assembly, render passes, timeline
const CW = Math.round(OUT_W * SS), CH = Math.round(OUT_H * SS);
const overlay = document.getElementById('overlay');
const ovmsg = document.getElementById('ovmsg');
if (!CAPTURE) overlay.classList.remove('hidden');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE, stencil: false });
renderer.setPixelRatio(1);
renderer.setSize(CW, CH, false);
renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(0x000000, 1);
document.body.appendChild(renderer.domElement);
function fitCanvas() {
  const k = Math.min(window.innerWidth / OUT_W, window.innerHeight / OUT_H);
  renderer.domElement.style.width = Math.round(OUT_W * k) + 'px';
  renderer.domElement.style.height = Math.round(OUT_H * k) + 'px';
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const SUN_BASE = G.uSunCol.value.clone();
const AMB_BASE = G.uSkyAmb.value.clone();

let sMesh = null, heightTex = null, grassMesh = null, skyDome = null;
const shadows = [];
let P = null; // passes and targets

function makeShadow(res, box, biasWorld) {
  const rt = new THREE.WebGLRenderTarget(res, res, { depthBuffer: true, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rt.depthTexture = new THREE.DepthTexture(res, res, THREE.FloatType);
  rt.depthTexture.compareFunction = THREE.LessEqualCompare;
  rt.depthTexture.magFilter = THREE.LinearFilter;
  rt.depthTexture.minFilter = THREE.LinearFilter;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const centre = V3((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, (box.z0 + box.z1) / 2);
  cam.position.copy(centre).addScaledVector(SUN_DIR, 1800);
  cam.lookAt(centre);
  cam.updateMatrixWorld(true);
  const inv = cam.matrixWorld.clone().invert();
  const lo = V3(1e9, 1e9, 1e9), hi = V3(-1e9, -1e9, -1e9);
  for (const x of [box.x0, box.x1]) for (const y of [box.y0, box.y1]) for (const z of [box.z0, box.z1]) {
    const v = V3(x, y, z).applyMatrix4(inv);
    lo.min(v); hi.max(v);
  }
  cam.left = lo.x; cam.right = hi.x; cam.bottom = lo.y; cam.top = hi.y;
  cam.near = -hi.z - 500; cam.far = -lo.z + 60;
  cam.updateProjectionMatrix();
  cam.layers.set(2);
  cam.layers.enable(1);
  const mat = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(inv);
  mat.elements[14] -= biasWorld / (cam.far - cam.near);
  return { rt, cam, mat };
}

function makeRT(w, h, o = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, depthBuffer: !!o.depth, stencilBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: o.samples || 0,
  });
  if (o.depthTexture) {
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  }
  return rt;
}

function makePasses() {
  const samples = SS >= 1.9 ? 2 : 4;
  const main = makeRT(CW, CH, { depth: true, depthTexture: true, samples });
  const hdr = makeRT(CW, CH);
  const dofA = makeRT(CW, CH), dofB = makeRT(CW, CH);
  const rw = Math.round(CW / 2), rh = Math.round(CH / 2);
  const refl = makeRT(rw, rh, { depth: true, depthTexture: true, samples: SS >= 1.9 ? 0 : 2 });
  const reflHazed = makeRT(rw, rh);
  reflHazed.texture.wrapS = reflHazed.texture.wrapT = THREE.ClampToEdgeWrapping;
  const bloom = [];
  let w = CW, h = CH;
  for (let i = 0; i < 7; i++) {
    w = Math.max(2, Math.round(w / 2)); h = Math.max(2, Math.round(h / 2));
    bloom.push(makeRT(w, h));
  }
  const cube = new THREE.WebGLCubeRenderTarget(192, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cubeCam = new THREE.CubeCamera(4, 18000, cube);
  cubeCam.position.copy(G.uEnvCenter.value);
  cubeCam.layers.enable(3);
  const dummyCube = new THREE.WebGLCubeRenderTarget(2, { type: THREE.HalfFloatType });
  renderer.setRenderTarget(dummyCube, 0);
  renderer.clear();
  return {
    main, hdr, dofA, dofB, refl, reflHazed, bloom, cube, cubeCam, dummyCube,
    atmo: makeAtmosphere(heightTex), tilt: makeTiltShift(), down: makeBloomDown(), up: makeBloomUp(), comp: makeComposite(),
    reflCam: new THREE.PerspectiveCamera(),
  };
}

function buildWorld() {
  G.uNoise.value = makeNoiseTexture(512);
  // the eras register geometry, ground masks, particles and traffic
  buildVillage();
  buildMedieval();
  buildCathedral();
  buildIndustrial();
  buildModern();
  buildFuture();
  paintClearMask();
  const masks = [maskTexture(mask1), maskTexture(mask2), maskTexture(mask3)];
  buildTerrain(masks);
  buildMountains();
  buildForest();
  buildGrass();
  grassMesh = scene.children[scene.children.length - 1];
  buildRocks();
  buildDeer();
  sMesh = new THREE.Mesh(S.geometry(), structMaterial());
  registerMesh(sMesh, { depth: structDepthMaterial() });
  buildCables();
  buildBoats();
  buildTrains();
  buildLanes();
  buildWalkers();
  buildBirds();
  addDust();
  addElevatorClouds();
  buildParticles();
  buildTether();
  buildPods();
  buildCollar();
  heightTex = buildHeightTextures();
  buildWater(heightTex);
  for (const e of MESHES.casters) if (!e.shadowOnly) e.mesh.layers.enable(2);

  // sky for the environment probe only
  skyDome = new THREE.Mesh(new THREE.SphereGeometry(15500, 48, 24), shaderMat({
    uniforms: { ...G }, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: GLSL_COMMON + `varying vec3 vD; void main(){ gl_FragColor = vec4(skyWithClouds(normalize(vD)), 1.0); }`,
  }));
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  skyDome.layers.set(3);
  scene.add(skyDome);

  shadows.push(makeShadow(4096, { x0: -150, x1: 105, y0: -3, y1: 100, z0: -360, z1: -40 }, 0.7));
  shadows.push(makeShadow(4096, { x0: -750, x1: 620, y0: -3, y1: 170, z0: -950, z1: 30 }, 2.6));
  G.uShadow0.value = shadows[0].rt.depthTexture;
  G.uShadow1.value = shadows[1].rt.depthTexture;
  G.uShadowMat0.value.copy(shadows[0].mat);
  G.uShadowMat1.value.copy(shadows[1].mat);

  P = makePasses();
  G.uEnv.value = P.dummyCube.texture;
}

// ---------------- everything that depends on t
function computeState(t) {
  const r = (a, b) => smooth(a, b, t);
  G.uTime.value = t;
  const smog = r(24.6, 28.6) * (1 - r(32.0, 33.8));
  G.uSmog.value = smog;
  G.uSunCol.value.copy(SUN_BASE).multiplyScalar(1 - 0.16 * smog);
  G.uSkyAmb.value.copy(AMB_BASE).multiplyScalar(1 - 0.12 * smog);
  G.uLit.value = (0.05 * r(8, 10.5) + 0.13 * r(16.5, 20) + 0.22 * r(24.2, 26.5) + 0.14 * r(32.5, 35) + 0.10 * r(40, 43)) * (1 - r(48.0, 50.4));
  G.uRuin.value = r(48, 52);
  const season = seasonAt(t);
  G.uSeason.value.set(season[0], season[1], season[2], 0);
  const mist = (1 - 0.40 * r(7.6, 10.5) - 0.20 * r(15.8, 18) - 0.28 * r(23.8, 25.6)) * (1 - r(51, 53) * 0) + 0.88 * r(52.6, 56.0);
  const level = waterLevel(t);
  waterUniform.value = level;
  waterMesh.position.y = level;
  waterMesh.updateMatrixWorld(true);
  waterMat.uniforms.uFlood.value = smooth(0, 1.75, level);
  poseCamera(t);
  G.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / OUT_H;
  G.uCamPos.value.copy(camera.position);
  updateBoats(t, level);
  updateTrains(t);
  updatePods(t);
  updateDeer(t);
  updateCapstone(t);
  const fade = smooth(0, BEATS.fadeIn, t) * (1 - smooth(BEATS.fadeOut[0], BEATS.fadeOut[1], t));
  return { level, mist: Math.min(mist, 1.05), dustHaze: r(50.2, 51.6) * (1 - r(53.0, 55.4)), fade };
}

function renderShadows() {
  for (const e of MESHES.casters) e.mesh.material = e.depth;
  for (const s of shadows) {
    renderer.setRenderTarget(s.rt);
    renderer.clear();
    renderer.render(scene, s.cam);
  }
  for (const e of MESHES.casters) e.mesh.material = e.main;
}

function renderEnv(t) {
  const need = t > 31.5 && t < 56;
  G.uUseEnv.value = 0;
  if (!need) { G.uEnv.value = P.dummyCube.texture; return; }
  G.uEnv.value = P.dummyCube.texture;
  waterMesh.visible = false;
  grassMesh.visible = false;
  const keep = G.uCamPos.value.clone();
  G.uCamPos.value.copy(G.uEnvCenter.value);
  const oldAuto = renderer.autoClear;
  renderer.autoClear = true;
  P.cubeCam.updateMatrixWorld(true);
  P.cubeCam.update(renderer, scene);
  renderer.autoClear = oldAuto;
  G.uCamPos.value.copy(keep);
  waterMesh.visible = true;
  grassMesh.visible = true;
  G.uEnv.value = P.cube.texture;
  G.uUseEnv.value = 1;
}

const REFL_BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function setAtmo(colorRT, cam, mist, dust) {
  const u = P.atmo.uniforms;
  u.tColor.value = colorRT.texture;
  u.tDepth.value = colorRT.depthTexture;
  u.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  u.uMist.value = mist;
  u.uDustHaze.value = dust;
}
function renderReflection(state) {
  const cam = P.reflCam, level = state.level;
  cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far;
  const fwd = V3(0, 0, -1).applyQuaternion(camera.quaternion);
  const up = V3(0, 1, 0).applyQuaternion(camera.quaternion);
  fwd.y *= -1; up.y *= -1;
  cam.position.set(camera.position.x, 2 * level - camera.position.y, camera.position.z);
  cam.up.copy(up);
  cam.lookAt(cam.position.clone().add(fwd));
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  waterMat.uniforms.uReflMat.value.copy(REFL_BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorld.clone().invert());
  waterMesh.visible = false;
  waterMat.uniforms.uReflect.value = null;
  G.uCamPos.value.copy(cam.position);
  G.uClipY.value = level - 0.08;
  renderer.setRenderTarget(P.refl);
  renderer.clear();
  renderer.render(scene, cam);
  G.uClipY.value = -1000;
  setAtmo(P.refl, cam, 0, state.dustHaze);
  fsPass(renderer, P.atmo, P.reflHazed);
  G.uCamPos.value.copy(camera.position);
  waterMesh.visible = true;
  waterMat.uniforms.uReflect.value = P.reflHazed.texture;
}

function renderFrame(t) {
  t = clamp(t, 0, DUR - 1e-6);
  const state = computeState(t);
  renderShadows();
  renderEnv(t);
  renderReflection(state);

  renderer.setRenderTarget(P.main);
  renderer.clear();
  renderer.render(scene, camera);

  setAtmo(P.main, camera, state.mist, state.dustHaze);
  fsPass(renderer, P.atmo, P.hdr);

  G.uDepth.value = P.main.depthTexture;
  G.uRes.value.set(CW, CH);
  renderer.setRenderTarget(P.hdr);
  renderer.render(sceneFx, camera);

  const tu = P.tilt.uniforms;
  tu.uScale.value = CH / 1080;
  tu.tSrc.value = P.hdr.texture; tu.uDir.value.set(1 / CW, 0);
  fsPass(renderer, P.tilt, P.dofA);
  tu.tSrc.value = P.dofA.texture; tu.uDir.value.set(0, 1 / CH);
  fsPass(renderer, P.tilt, P.dofB);

  let src = P.dofB;
  for (let i = 0; i < P.bloom.length; i++) {
    const du = P.down.uniforms;
    du.tSrc.value = src.texture; du.uTexel.value.set(1 / src.width, 1 / src.height); du.uFirst.value = i === 0 ? 1 : 0;
    fsPass(renderer, P.down, P.bloom[i]);
    src = P.bloom[i];
  }
  for (let i = P.bloom.length - 2; i >= 0; i--) {
    const uu = P.up.uniforms;
    uu.tSrc.value = P.bloom[i + 1].texture; uu.uTexel.value.set(1 / P.bloom[i + 1].width, 1 / P.bloom[i + 1].height); uu.uGain.value = 0.72;
    fsPass(renderer, P.up, P.bloom[i], false);
  }

  const cu = P.comp.uniforms;
  cu.tSrc.value = P.dofB.texture;
  cu.tBloom.value = P.bloom[0].texture;
  cu.uFade.value = state.fade;
  cu.uFrame.value = Math.round(t * FPS);
  cu.uSS.value = CH / 1080;
  cu.uExposure.value = 0.80 * (1 - 0.07 * G.uSmog.value);
  fsPass(renderer, P.comp, null);
}

// ---------------- hooks used by the capture script
const gl = renderer.getContext();
window.__glInfo = () => {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), width: CW, height: CH };
};
window.renderAt = (t) => { renderFrame(t); };
window.renderAudio = renderAudio;
window.__project = (list, t = 36) => { poseCamera(t); camera.updateMatrixWorld(true); return JSON.stringify(list.map(([x, z]) => { const y = terrainHeight(x, z); const v = V3(x, y, z).project(camera); return [x, z, Math.round((v.x + 1) * 960), Math.round((1 - v.y) * 540), Math.round(y * 10) / 10, Math.round(riverInfo(x, z).e)]; })); };
window.__bank = (x, side, off) => { const b = bankPoint(x, side, off); return [b.x, b.z]; };
window.__deerState = (t) => { const s = deerState(t); return JSON.stringify([s.visible, s.pose, s.x, s.y, s.z, s.hx, s.hz, s.ear]); };
let frameBuf = null;
window.__postFrame = async (url) => {
  if (!frameBuf) frameBuf = new Uint8Array(CW * CH * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0, 0, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, frameBuf);
  const res = await fetch(url, { method: 'POST', body: new Blob([frameBuf]) });   // a Blob uploads far faster than a typed array
  if (!res.ok) throw new Error('frame upload failed ' + res.status);
};

// ---------------- boot
function startLive() {
  let ac = null, startAt = 0, running = false;
  const idle = () => { renderFrame(3.0); };
  idle();
  ovmsg.textContent = 'composing the soundtrack…';
  renderAudio().then((wav) => {
    ovmsg.textContent = 'click to begin';
    overlay.addEventListener('click', async () => {
      if (running) return;
      running = true;
      ac = new AudioContext({ sampleRate: ASR });
      const audio = await ac.decodeAudioData(wav.slice(0));
      const node = ac.createBufferSource();
      node.buffer = audio; node.loop = true; node.loopStart = 0; node.loopEnd = DUR;
      node.connect(ac.destination);
      await ac.resume();
      startAt = ac.currentTime + 0.08;
      node.start(startAt);
      overlay.classList.add('hidden');
      let last = -1;
      const tick = () => {
        const t = Math.max(0, ac.currentTime - startAt) % DUR;
        if (Math.abs(t - last) > 1e-3) { renderFrame(t); last = t; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  });
}

async function boot() {
  await new Promise((r) => setTimeout(r, 30));
  buildWorld();
  renderer.compile(scene, camera);
  // touch every program once so later frames are steady
  for (const t of [4, 20, 28, 37, 45, 51.8, 57]) renderFrame(t);
  renderFrame(0);
  window.__SCENE_READY__ = true;
  if (!CAPTURE) startLive();
}
boot().catch((e) => {
  window.__SCENE_ERROR__ = String(e && e.stack || e);
  console.error(e);
  ovmsg.textContent = 'could not start: ' + e.message;
});
