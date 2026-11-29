
// ------------------------------------------------------------------------------------------
// Assembly + per-frame update (pure function of t)
// ------------------------------------------------------------------------------------------
const scene = new THREE.Scene();
const fxScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, IW / IH, 0.004, 200000);
const loadEl = document.getElementById('load');
const hud = document.getElementById('hud');
const tick = () => new Promise(r => setTimeout(r, 0));
const W_ = {};   // world handles

async function init() {
  CLOUD_UNI.tNoiseA.value = makeNoise3D(128, 0);
  CLOUD_UNI.tNoiseB.value = makeNoise3D(32, 1);
  CLOUD_UNI.tWeather.value = makeWeather(512);
  const sky = makeSkyLUT();
  CLOUD_UNI.tSky.value = sky; compMat.uniforms.tSky.value = sky;
  CLOUD_UNI.uSunCol.value.set(SUN_T[0], SUN_T[1], SUN_T[2]).multiplyScalar(20 * 0.9);
  CLOUD_UNI.uAmbTop.value.set(0.22, 0.28, 0.42);
  CLOUD_UNI.uAmbBot.value.set(0.10, 0.085, 0.09);
  await tick();
  const env = makeEnvironment(sky);
  scene.environment = env;
  const interiorEnv = makeInteriorEnv();
  await tick();

  // ---- the leviathan
  const hull = deformedMesh(buildHullPlates(), HULL_OPTS);
  const open = deformedMesh(buildOpeningPlates(), OPEN_OPTS);
  open.material.side = THREE.DoubleSide; open.customDepthMaterial.side = THREE.DoubleSide;
  const shell = deformedMesh(buildInnerShell(), { key: 'shell', surf: SURF_DARK, props: { side: THREE.DoubleSide } });
  const structs = deformedMesh(buildStructures(), Object.assign({ key: 'structs' }, STRUCT_STATIC));
  const antenna = deformedMesh(buildAntenna(), Object.assign({ key: 'antenna' }, STRUCT_STATIC));
  const [pFrames, pGlass] = buildPortholes();
  const fins = buildFins();
  const bays = buildBays();
  const eng = buildEngines(); W_.eng = eng;
  whale.add(eng.barrel, eng.rod, eng.con, eng.xh, eng.wheel, eng.bed);
  whale.add(hull, open, shell, structs, antenna, pFrames, pGlass, fins.plateMesh, fins.knMesh, bays.set.group, bays.backMesh);
  W_.eyes = EYE_FR.map((fr, i) => buildEye(fr, i === 0 ? 1 : -1));
  for (const e of W_.eyes) whale.add(e.root);
  await tick();
  W_.gal = buildGallery(interiorEnv);
  whale.add(W_.gal.grp, W_.gal.rose);
  // chamber practical lamps (emissive bulbs) + warm point lights
  {
    const n = 26; const bulbs = deformedMesh(new THREE.SphereGeometry(0.35, 12, 8), { key: 'bulb', vtxHead: 'attribute vec4 aInst;', vary: 'vInst = aInst;', surf: 'sAlb = vec3(0.2); sMetal = 0.0; sRough = 0.4; sEm = vec3(1.0, 0.62, 0.28) * 60.0 * vInst.x;', castShadow: false }, n);
    const ai = new Float32Array(n * 4); const m = new THREE.Matrix4(); const r = new RNG(12);
    for (let i = 0; i < n; i++) { const a = r.range(0, 6.28), z = -5 - r.range(0, 48); m.copy(GM).multiply(new THREE.Matrix4().makeTranslation(15.9 * Math.cos(a), 15.9 * Math.sin(a), z)); bulbs.setMatrixAt(i, m); ai.set([r.range(0.4, 1.2), 0, 0, 0], i * 4); }
    bulbs.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4));
    W_.gal.grp.add(bulbs);
  }
  await tick();
  const city = buildCity();
  W_.city = city;
  W_.orr = buildOrrery();
  W_.cityGrp = new THREE.Group(); W_.cityGrp.add(city.cityMesh, city.spires, city.beaconMesh, W_.orr.grp);
  whale.add(W_.cityGrp);
  scene.add(whale);
  W_.fins = fins; W_.bays = bays; W_.open = open;
  await tick();

  // ---- life
  FLOCK = simulateFlock();
  W_.birds = buildBirds(); scene.add(W_.birds);
  W_.motes = buildMotes(); W_.drones = buildDrones(); W_.rain = buildRain(); W_.bolts = buildBoltMesh();
  fxScene.add(W_.motes, W_.drones, W_.rain, W_.bolts);
  for (const m of [W_.motes, W_.drones, W_.rain, W_.bolts]) m.material.uniforms.tDepth.value = sceneRT.depthTexture;

  // ---- lights
  const sun = new THREE.DirectionalLight(SUN_COLOR, 20 * SUN_LUM / SUN_LUM);
  sun.color.setRGB(SUN_T[0], SUN_T[1], SUN_T[2]);
  sun.intensity = 20;
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.00015; sun.shadow.normalBias = 0.0;
  scene.add(sun, sun.target);
  W_.sun = sun;
  const flash = new THREE.DirectionalLight(0x9fc4ff, 0); scene.add(flash, flash.target); W_.flash = flash;
  const antL = new THREE.PointLight(0x8fb8ff, 0, 900, 2); scene.add(antL); W_.antL = antL;
  const spot = new THREE.SpotLight(0xffc488, 0, 30, 0.42, 0.55, 2);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.camera.near = 0.05; spot.shadow.camera.far = 20; spot.shadow.bias = -0.00005;
  scene.add(spot, spot.target); W_.spot = spot;
  W_.lamps = [new THREE.PointLight(0xffa860, 0, 45, 2), new THREE.PointLight(0xff9a50, 0, 45, 2), new THREE.PointLight(0xffb070, 0, 45, 2)];
  for (const l of W_.lamps) scene.add(l);
  W_.cityL = new THREE.PointLight(0xff9a48, 0, 900, 2); scene.add(W_.cityL);
  W_.eyeL = new THREE.PointLight(0xffb060, 0, 160, 2); scene.add(W_.eyeL);

  // ---- composer
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1); composer.setSize(IW, IH);
  composer.addPass(new ScenePass(scene, camera));
  composer.addPass(new CloudPass());
  composer.addPass(new CompositePass());
  W_.dofPass = new DOFPass(); composer.addPass(W_.dofPass);
  composer.addPass(new FXPass(fxScene, camera));
  // firefly clamp ahead of the bloom (stops single HDR texels blooming into blocky squares)
  composer.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: FS_VERT,
    fragmentShader: 'precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = max(max(c.r, c.g), c.b); gl_FragColor = vec4(c * min(1.0, 24.0 / max(l, 1e-4)), 1.0); }' })));
  W_.bloom = new UnrealBloomPass(new THREE.Vector2(IW, IH), 0.55, 0.55, 1.6);
  composer.addPass(W_.bloom);
  composer.addPass(new ShaderPass(lensMat));
  composer.addPass(new OutputPass());
  const fxaa = new ShaderPass(FXAAShader); fxaa.material.uniforms.resolution.value.set(1 / IW, 1 / IH); composer.addPass(fxaa);
  const fin = new ShaderPass(finalMat); composer.addPass(fin);
  W_.composer = composer;

  if (DBG.includes('probe')) {
    const pr = new THREE.Group(); W_.probe = pr; scene.add(pr);
    pr.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.02 })));
    const m2 = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.9, color: 0xbbbbbb })); m2.position.x = 2.4; pr.add(m2);
    const m3 = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), makeMat({ key: 'probehull', deform: false, surf: 'sAlb = metalColor(0.0); sMetal = 1.0; sRough = 0.3;' })); m3.position.x = -2.4; pr.add(m3);
  }
  // first update + warm-up compile
  update(0.0);
  renderer.compile(scene, camera);
  composer.render();
  console.log('[leviathan] init done; plates', hull.geometry.userData.plates, 'city buildings', city.count);
  loadEl.style.display = 'none';
}

// ------------------------------------------------------------------------------------------
const _v = V3(), _v2 = V3();
const orbit = { on: false, ctl: null };
function eyeAperture(t) {
  // rest -> dilate -> focus (contract) on the camera
  let r = 7.0;
  r = lerp(r, 11.0, smoother(26.3, 27.25, t));
  r = lerp(r, 3.4, smoother(27.55, 28.25, t));
  r += 0.35 * Math.sin(t * 2.1) * (1 - smooth(27.4, 27.8, t));
  r -= 0.4 * Math.sin((t - 28.25) * 9) * Math.exp(-Math.max(0, t - 28.25) * 4) * smooth(28.2, 28.3, t);
  return r;
}
function update(t) {
  SU.uTime.value = t; SU.uOpenT.value = t;
  CLOUD_UNI.uTime.value = t; CLOUD_UNI.uWind.value = WIND_V * t;
  // camera
  let cp;
  if (!orbit.on) cp = applyCamera(camera, t);
  else { orbit.ctl.update(); camera.updateMatrixWorld(true); cp = { focus: camera.position.distanceTo(orbit.ctl.target), fstop: 8, fov: camera.fov }; }
  if (QS.get('focus')) cp.focus = parseFloat(QS.get('focus'));
  if (QS.get('cam')) { const c = QS.get('cam').split(',').map(Number); camera.position.set(c[0], c[1], c[2]); camera.up.set(0, 1, 0); camera.lookAt(c[3], c[4], c[5]); camera.fov = c[6] || 40; camera.near = 0.5; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); cp = { focus: 1e4, fstop: 16, fov: camera.fov }; }

  // mechanisms
  const showGal = t < 11.6 || orbit.on;
  W_.gal.grp.visible = showGal;
  if (showGal) updateGallery(W_.gal, t);
  W_.bays.set.update(t);
  poseFins(t, W_.fins);
  poseEngines(t, W_.eng);
  const showCity = t > 20.6 || orbit.on;
  W_.cityGrp.visible = showCity;
  if (showCity) updateOrrery(W_.orr, t);
  SU.uCityGlow.value = 0.25 + 0.75 * smooth(21.0, 23.0, t);
  SU.uGlassGlow.value = 1.0;

  // eyes
  const ap = eyeAperture(t);
  const beta = betaForAperture(ap);
  for (const e of W_.eyes) {
    e.ringA.rotation.z = 0.035 * t * e.side;
    e.ringB.rotation.z = -0.08 * t - 0.9 * smoother(27.5, 28.3, t);
    e.ringC.rotation.z = beta * 0.6;
    e.blades.forEach((b) => { b.rotation.z = -beta; });
    // aim the eyeball at the camera during the finale
    const aim = e === W_.eyes[HERO_EYE] ? smoother(27.0, 28.1, t) : 0;
    if (aim > 0) {
      const camRest = camera.position.clone(); // world; convert approx to eye-local frame
      const inv = e.F.clone().invert();
      const loc = camRest.clone().applyMatrix4(inv).normalize();
      const yaw = clamp(Math.atan2(loc.x, loc.z), -0.35, 0.35), pitch = clamp(Math.atan2(loc.y, loc.z), -0.35, 0.35);
      e.ball.rotation.set(-pitch * aim, yaw * aim, 0);
    } else e.ball.rotation.set(0.04 * Math.sin(t * 0.3), 0.05 * Math.sin(t * 0.23 + e.side), 0);
  }
  EYE_UNI.uEyeGlow.value = 0.8 + 0.5 * smooth(26.5, 27.3, t) + 1.1 * smooth(27.9, 28.35, t);

  // lightning + veins
  const L = buildLightningSegments(t);
  writeBolts(W_.bolts, L.segs);
  let lastStrike = -100; for (const s of STRIKES) if (t >= s.t) lastStrike = s.t;
  SU.uVein.value.set(ANT_BASE.x, ANT_BASE.y, ANT_BASE.z, lastStrike);
  SU.uVeinI.value = L.flash;
  const tip = deformPoint(ANT_TIP, t);
  W_.antL.position.copy(tip); W_.antL.intensity = L.flash * 1.1e6 + L.arcI * 2.0e5;
  const st = L.flash > 0 ? STRIKES[lightningFlash(t).idx] : null;
  if (st) {
    const a = boltStart(st, st.t);
    W_.flash.position.copy(a); W_.flash.target.position.copy(tip); W_.flash.intensity = L.flash * 9;
    CLOUD_UNI.uFlash.value.set(a.x, a.y + 300, a.z, L.flash * 9);
  } else { W_.flash.intensity = 0; CLOUD_UNI.uFlash.value.w = 0; }
  // sheet lightning flickering inside the storm (ambient)
  {
    const k = Math.floor(t * 1.7), r = new RNG(k * 97 + 3);
    const ph = t * 1.7 - k;
    const on = r.next() < 0.55 && t > 12 && t < 23 ? Math.exp(-ph * 9) * r.range(0.4, 1) : 0;
    const zc = r.range(-6000, 1500);
    CLOUD_UNI.uFlash2.value.set(STORM_X0 + 0.000045 * (zc - STORM_Z0) ** 2 - WIND_V * t + r.range(800, 3500), r.range(1500, 5500), zc, on * 5);
  }

  // rain
  const rain = smooth(16.2, 17.4, t) * (1 - smooth(20.4, 21.4, t));
  W_.rain.visible = rain > 0.001;
  {
    const u = W_.rain.material.uniforms;
    u.uRain.value = rain * 1.1; u.uCam.value.copy(camera.position);
    const pPrev = cameraPose(t - 1 / 60).pos; u.uCamVel.value.copy(camera.position).sub(pPrev).multiplyScalar(60);
    u.uRainCol.value.set(0.55, 0.6, 0.7).multiplyScalar(0.32).add(V3(0.6, 0.75, 1).multiplyScalar(L.flash * 1.2));
  }
  // drones, motes
  W_.drones.visible = t > 21.8;
  W_.motes.visible = t < 9.0;

  // birds
  updateBirds(W_.birds, t);

  // ---- lights per shot
  const galW = 1 - smooth(8.0, 10.5, t);
  W_.spot.position.copy(deformPoint(G2R(-2.75, 3.35, -50.62), t));
  W_.spot.target.position.copy(deformPoint(G2R(-0.55, 0.85, -51.12), t));
  W_.spot.intensity = 520 * galW;
  W_.motes.material.uniforms.uSpotPos.value.copy(W_.spot.position);
  W_.motes.material.uniforms.uSpotDir.value.copy(W_.spot.target.position).sub(W_.spot.position).normalize();
  W_.motes.material.uniforms.uMoteI.value = 1.0 - smooth(6.5, 8.5, t);
  const lampP = [G2R(9, 9, -31), G2R(-10, -7, -15), G2R(-3, 10, -44)];
  W_.lamps.forEach((l, i) => { l.position.copy(deformPoint(lampP[i], t)); l.intensity = 420 * galW; });
  W_.cityL.position.copy(deformPoint(W_.orr.centre, t)); W_.cityL.intensity = 2.2e5 * smooth(21.2, 23.5, t);
  const eyeP = deformPoint(EYE_FR[HERO_EYE].p.clone().addScaledVector(EYE_FR[HERO_EYE].n, 30), t);
  W_.eyeL.position.copy(eyeP); W_.eyeL.intensity = 1600 * smooth(27.6, 28.3, t);

  // ---- sun shadow fit
  fitShadow(t);
  // cloud / haze uniforms
  const cu = cloudMat.uniforms;
  cu.tShadow.value = W_.sun.shadow.map ? W_.sun.shadow.map.texture : null;
  cu.uShadowOn.value = W_.sun.shadow.map ? 1 : 0;
  cu.uShadowMat.value.copy(W_.sun.shadow.matrix);
  cu.tSpotShadow.value = W_.spot.shadow.map ? W_.spot.shadow.map.texture : null;
  cu.uSpotMat.value.copy(W_.spot.shadow.matrix);
  cu.uSpotPos.value.copy(W_.spot.position);
  cu.uSpotDir.value.copy(W_.motes.material.uniforms.uSpotDir.value);
  cu.uSpotCol.value.set(1.0, 0.72, 0.42).multiplyScalar(W_.spot.intensity * 0.6);
  cu.uSpotCos.value = Math.cos(0.42);
  cu.uDust.value = 0.5 * galW;
  cu.uDustC.value.copy(deformPoint(G2R(0, 0, -48), t));
  cu.uAmbHaze.value.set(0.30, 0.36, 0.48).multiplyScalar(0.55);
  cu.uFrame.value = Math.round(t * 60) % 64;
  for (const m of [cloudMat, compMat, cocMat, dofMat]) {
    m.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    m.uniforms.uCamWorld.value.copy(camera.matrixWorld);
    m.uniforms.uCamPos.value.copy(camera.position);
  }
  compMat.uniforms.uSunDisk.value.set(SUN_T[0], SUN_T[1], SUN_T[2]).multiplyScalar(2600);

  // ---- depth of field (thin lens)
  const sensorH = 0.024;
  const f = sensorH / (2 * Math.tan(camera.fov * DEG / 2));
  const A = f / cp.fstop;
  const zf = Math.max(cp.focus, f * 1.5);
  const K = A * f / (zf - f) / sensorH * IH;
  const maxC = CAPTURE ? 34 : 20;
  cocMat.uniforms.uDof.value.set(zf, K, maxC, 0);
  dofMat.uniforms.uMax.value = maxC;
  FX_UNI.uDof.value.set(zf, K, maxC, 0);
  for (const m of [W_.motes, W_.drones, W_.rain, W_.bolts]) m.material.uniforms.uDof.value.set(zf, K, maxC, 0);

  // ---- lens flare sources: the sun, and the eye's glass / pupil in the finale
  {
    const fl = lensMat.uniforms.uFl.value, fc = lensMat.uniforms.uFlCol.value;
    const sp = camera.position.clone().addScaledVector(SUN_DIR, 1e5).project(camera);
    const sunOn = sp.z < 1 && Math.abs(sp.x) < 1.3 && Math.abs(sp.y) < 1.3 && t > 9.5 && t < T_CUT;
    // occlusion: whale silhouette test along the sun ray (ellipsoid proxy)
    let occl = 1;
    if (sunOn) {
      for (let s = 0; s <= 40; s++) {
        const q = camera.position.clone().addScaledVector(SUN_DIR, s * 60);
        const u = (HEAD_X - q.x) / BODY_L;
        if (u > 0 && u < 1) { const sp2 = spineAt(q.x, t); const d = bodyDims(u); const dy = (q.y - sp2.dy - d.yc) / (d.hTop + 6), dz = (q.z - sp2.dz) / (d.w + 6); if (dy * dy + dz * dz < 1) { occl = 0; break; } }
      }
    }
    fl[0].set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5, sunOn ? 0.55 * occl : 0, 0.3);
    fc[0].set(SUN_T[0], SUN_T[1] * 0.95, SUN_T[2] * 0.9).multiplyScalar(1.6);
    // eye
    const e = W_.eyes[HERO_EYE];
    const eyeW = smooth(27.4, 28.0, t) * (t < T_CUT ? 1 : 0);
    if (eyeW > 0) {
      const c = deformPoint(EYE_FR[HERO_EYE].p.clone().addScaledVector(EYE_FR[HERO_EYE].n, 4), t);
      const pp = c.clone().project(camera);
      const glow = smooth(27.9, 28.35, t);
      fl[1].set(pp.x * 0.5 + 0.5, pp.y * 0.5 + 0.5, (0.18 + 1.3 * glow) * eyeW, 1.1);
      fc[1].set(1.0, 0.72, 0.42);
    } else fl[1].z = 0;
  }

  // ---- fade, title, grain
  const fade = smooth(0.0, 1.4, t) * (t < T_CUT ? 1 : 0);
  finalMat.uniforms.uFade.value = fade;
  const ta = smooth(T_CUT + 0.28, T_CUT + 0.9, t);
  finalMat.uniforms.uTitleA.value = ta;
  drawTitle(ta, lerp(16, 24, smooth(T_CUT, FILM_LEN, t)));
  finalMat.uniforms.uFrame.value = Math.round(t * 60);
  renderer.toneMappingExposure = lerp(1.05, 0.95, smooth(9, 13, t)) * (1 + 0.15 * smooth(20.5, 23, t) - 0.15 * smooth(25.5, 27.5, t));
  W_.bloom.strength = 0.5 - 0.18 * smooth(9.5, 10.5, t) * (1 - smooth(15, 16, t)) + 0.1 * smooth(15.5, 16, t) * (1 - smooth(20.5, 21.5, t)) + 0.1 * smooth(21.5, 23, t);
  if (W_.probe) { const f = V3(0, 0, -1).applyQuaternion(camera.quaternion); W_.probe.position.copy(camera.position).addScaledVector(f, 60); W_.probe.scale.setScalar(6); W_.probe.quaternion.copy(camera.quaternion); }
  if (DBG) { compMat.uniforms.uDbg.value = DBG.includes('scene') ? 1 : 0; if (DBG.includes('nobloom')) W_.bloom.strength = 0; }
  renderer.toneMappingExposure *= DBG_EXP;
  hud.textContent = CAPTURE ? '' : `t ${t.toFixed(2)}s   [O] orbit ${orbit.on ? 'on' : 'off'}`;
}
function fitShadow(t) {
  const sun = W_.sun;
  const wW = smooth(7.6, 10.8, t);          // gallery -> whole whale
  const wE = smooth(26.4, 27.6, t);         // whole whale -> head
  const gc = deformPoint(G2R(0, 0, -30), t);
  const wc = deformPoint(V3(0, 0, 0), t).add(V3(0, -60, 0));
  const hc = deformPoint(EYE_FR[HERO_EYE].p, t);
  const c = gc.clone().lerp(wc, wW).lerp(hc, wE);
  const hx = Math.exp(lerp(lerp(Math.log(48), Math.log(1250), wW), Math.log(330), wE));
  const hy = Math.exp(lerp(lerp(Math.log(48), Math.log(520), wW), Math.log(330), wE));
  const back = lerp(lerp(80, 5200, wW), 400, wE), front = lerp(lerp(700, 1600, wW), 600, wE);
  sun.target.position.copy(c);
  sun.position.copy(c).addScaledVector(SUN_DIR, front);
  const sc = sun.shadow.camera;
  sc.left = -hx; sc.right = hx; sc.top = hy; sc.bottom = -hy; sc.near = 0.5; sc.far = front + back;
  sc.updateProjectionMatrix();
  sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  sun.shadow.normalBias = lerp(lerp(0.004, 0.6, wW), 0.2, wE);
  sun.shadow.bias = -0.0002;
}

// ------------------------------------------------------------------------------------------
function renderFrame(t) {
  update(t);
  W_.composer.render();
}
window.__renderFrame = (t) => new Promise((resolve) => {
  renderFrame(t);
  GL.finish();
  requestAnimationFrame(() => resolve(true));
});
window.__gpu = GPU_INFO;

init().then(() => {
  window.__ready = true;
  if (!CAPTURE) {
    let start = null;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'o' || e.key === 'O') {
        orbit.on = !orbit.on;
        if (orbit.on) {
          if (!orbit.ctl) { orbit.ctl = new OrbitControls(camera, renderer.domElement); orbit.ctl.enableDamping = true; }
          orbit.ctl.target.set(0, 0, 0); camera.position.set(-1800, 900, 3200); camera.near = 0.5; camera.updateProjectionMatrix();
        }
      }
    });
    const loop = (ts) => {
      if (start === null) start = ts;
      const t = ((ts - start) / 1000) % FILM_LEN;
      renderFrame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}).catch(e => { console.error('[leviathan] init failed', e); loadEl.textContent = 'ERROR: ' + e.message; });
