// ---------- application ----------
const params = new URLSearchParams(location.search);
const RENDER_MODE = params.has('render');
const App = { debugCam: null, debugPost: null, samples: +(params.get('samples') || 0) };

function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: RENDER_MODE, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.debug.checkShaderErrors = true;
  return renderer;
}

// ---------- shadows ----------
class Shadows {
  constructor(size0 = 4096, size1 = 4096) {
    const make = (s) => {
      const d = new THREE.DepthTexture(s, s, THREE.FloatType);
      d.compareFunction = THREE.LessEqualCompare;
      d.minFilter = d.magFilter = THREE.LinearFilter;
      const rt = new THREE.WebGLRenderTarget(s, s, { depthBuffer: true, type: THREE.UnsignedByteType });
      rt.depthTexture = d;
      return rt;
    };
    this.rt = [make(size0), make(size1)];
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    U.uShadow0.value = this.rt[0].depthTexture; U.uShadow1.value = this.rt[1].depthTexture;
  }
  // centre in world (double) coords, camPos world
  render(renderer, scene, idx, centre, radius, camPos, depthRange) {
    const S = SUN_DIR;
    const rt = this.rt[idx], size = rt.width;
    const texel = 2 * radius / size;
    const x = new V3().crossVectors(v3(0, 1, 0), S).normalize(), y = new V3().crossVectors(S, x).normalize();
    // snap to texel grid in world space to stop shimmer
    const cx = Math.floor(centre.dot(x) / texel) * texel, cy = Math.floor(centre.dot(y) / texel) * texel, cz = centre.dot(S);
    const c = vmul(x, cx).addScaledVector(y, cy).addScaledVector(S, cz).sub(camPos);
    const cam = this.cam;
    const D = depthRange ?? radius * 3;
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius; cam.near = 0.01; cam.far = D * 2;
    cam.position.copy(c).addScaledVector(S, D);
    cam.up.copy(y);
    cam.lookAt(c);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const M = new M4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.00001, 0, 0, 0, 1);
    M.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    (idx === 0 ? U.uShadowMat0 : U.uShadowMat1).value.copy(M);
    const bias = Math.max(texel * 0.35, 0.004) / (D * 2);
    const e = (idx === 0 ? U.uShadowMat0 : U.uShadowMat1).value.elements; e[14] -= bias;
    if (idx === 0) { U.uShadowInfo.value.x = texel; U.uShadowInfo.value.z = 1; } else { U.uShadowInfo.value.y = texel; U.uShadowInfo.value.w = 1; }
    scene.overrideMaterial = depthMaterial;
    renderer.setRenderTarget(rt);
    renderer.clear(false, true, false);
    // unbind this map from the shared uniforms while rendering into it
    renderer.render(scene, cam);
    scene.overrideMaterial = null;
  }
  disable() { U.uShadowInfo.value.z = 0; U.uShadowInfo.value.w = 0; }
}

// ---------- world assembly ----------
const World = {};
async function buildWorld(renderer, progress) {
  const t0 = performance.now(); window.bootTimes = [];
  const step = async (p) => { progress && progress(p); window.bootTimes.push([p, Math.round(performance.now() - t0)]); await new Promise((r) => setTimeout(r, 0)); };
  await step(0.03);
  bakeSky(renderer);
  await step(0.12);
  bakeEnvironment(renderer);
  await step(0.15);
  World.skyScene = new THREE.Scene();
  World.skyMesh = new THREE.Mesh(fsGeo, SKY.mat); World.skyMesh.frustumCulled = false; World.skyMesh.renderOrder = -100;
  World.skyScene.add(World.skyMesh, SKY.stars);
  World.opaque = new THREE.Scene(); World.trans = new THREE.Scene();
  World.nearO = new THREE.Group(); World.nearT = new THREE.Group();
  World.opaque.add(World.nearO); World.trans.add(World.nearT);
  const shipMat = makeShipMaterial({});
  World.shipMat = shipMat;
  buildHeroShip(shipMat);
  await step(0.32);
  World.heroRoot = new THREE.Group();
  World.heroRoot.add(HERO.group);
  buildCrew(shipMat, HERO.group);
  World.nearO.add(World.heroRoot);
  await step(0.4);
  World.plume = makePlume({ r0: 9.5, len: 1500, spread: 0.075, color: LINES.H, gain: 2.0, coreLen: 420, sheathLen: 820 });
  World.plume.position.set(0, 0, -168).addScaledVector(GIMBAL, 8);
  World.plume.quaternion.setFromUnitVectors(v3(0, 0, -1), GIMBAL);
  World.heroRootT = new THREE.Group(); World.nearT.add(World.heroRootT);
  World.heroRootT.add(World.plume);
  World.puffs = new Particles(6000); World.sparks = new Particles(2000); World.crystals = new Particles(1200);
  World.heroRootT.add(World.puffs.mesh, World.sparks.mesh, World.crystals.mesh);
  await step(0.45);
  // the dreadnought, its drive and its small lights
  World.dreadMat = makeShipMaterial({ detail: 26, wear: 1 });
  buildDreadnought(World.dreadMat, shipMat);
  World.nearO.add(DREAD.group);
  World.dreadT = new THREE.Group(); World.nearT.add(World.dreadT);
  World.dreadPlumes = DREAD.nozzles.map((n) => {
    const p = makePlume({ r0: 930, len: 52000, spread: 0.03, color: LINES.Ar, gain: 1.5, coreLen: 11000, sheathLen: 24000, turb: 9.5 / 930 });
    p.position.copy(n); p.rotation.y = PI; World.dreadT.add(p); return p;
  });
  World.welds = new Particles(5000); World.dreadT.add(World.welds.mesh);
  World.dpuffs = new Particles(5000); World.dreadT.add(World.dpuffs.mesh);
  await step(0.6);
  buildWorldShip(World.dreadMat);
  WSG.group.position.copy(WS.center); WSG.trans.position.copy(WS.center);
  World.nearO.add(WSG.group); World.nearT.add(WSG.trans);
  await step(0.68);
  const clear = [];
  for (let u = 21.5; u <= 25.0; u += 0.1) clear.push(timelineCamera(u).pos);
  buildArmada(clear);
  World.nearO.add(ARM.group); World.nearT.add(ARM.trans);
  await step(0.72);
  buildGalaxy();
  await step(0.8);
  buildWeb();
  await step(0.88);
  buildUniverse();
  World.uniScene = new THREE.Scene(); World.uniScene.add(COSMOS.universe.group);
  World.backdrop = new THREE.Scene();
  World.backdropMat = cosFsMaterial(BACKDROP_FRAG, { uInvProj: { value: new M4() }, uCamRot: { value: new M3() }, uI: { value: 1 } });
  World.backdrop.add(fsQuadMesh(World.backdropMat));
  buildAlien();
  await step(0.93);
}

// during the dive the big things are placed along the approach so that the lens passes them
const UP0 = v3(0.44, 0.9, 0).normalize();
const RIGHT0 = new V3().crossVectors(DIR0.clone().negate(), UP0).normalize();
const DIVE_WS = T0.clone().addScaledVector(DIR0, 3.0e7).addScaledVector(RIGHT0, 3.4e6).addScaledVector(UP0, 0.6e6);
const DIVE_DREAD = T0.clone().addScaledVector(DIR0, 6.0e4).addScaledVector(UP0, 5600);
const DIVE_DREAD_Q = new Quat().setFromUnitVectors(v3(0, 0, -1), DIR0.clone().negate());
const wsPos = v3();
function poseDive(u, cs) {
  const dive = u < 0;
  wsPos.copy(dive && cs.dist > 6.0e4 ? DIVE_WS : WS.center);
  WSG.group.position.copy(wsPos); WSG.trans.position.copy(wsPos);
  if (dive && cs.dist > 3.0e4) {
    DREAD.group.position.copy(DIVE_DREAD); DREAD.group.quaternion.copy(DIVE_DREAD_Q);
    World.dreadT.position.copy(DIVE_DREAD); World.dreadT.quaternion.copy(DIVE_DREAD_Q);
  }
  ARM.group.visible = ARM.trans.visible = u > 19.0 && u < 27;
}

function poseDread(u) {
  const p = dreadPose(u);
  DREAD.group.position.copy(p.pos); DREAD.group.quaternion.copy(p.quat);
  World.dreadT.position.copy(p.pos); World.dreadT.quaternion.copy(p.quat);
  poseDreadDetails(u);
  const I = driveDreadI(u);
  U.uDriveD.value = I;
  for (const pl of World.dreadPlumes) {
    pl.visible = I > 0.002;
    pl.material.uniforms.uI.value = I;
    pl.material.uniforms.uFront.value = u < 14 ? Math.max(100, 70000 * sstep(11.7, 13.0, u)) : 70000;
  }
  const W = World.welds; W.reset();
  if (u > 5 && u < 13) DREAD.sparkSpots.forEach((s, i) => emitWeld(W, s, u, i, 0.85));
  W.commit();
  const P = World.dpuffs; P.reset();
  // couple to start the turn, opposite couple to stop it
  DREAD.rcs.forEach((n, i) => {
    const fore = n.pos.z < 0;
    if ((fore && n.dir.x > 0) || (!fore && n.dir.x < 0)) emitPuff(P, n.pos, n.dir, u, 10.75, 0.45, 900 + i, 55, 1.4);
    if ((fore && n.dir.x < 0) || (!fore && n.dir.x > 0)) emitPuff(P, n.pos, n.dir, u, 12.65, 0.45, 950 + i, 55, 1.4);
  });
  P.commit();
}

// pose everything for story time u (seconds)
function poseHero(u) {
  const ring = HERO.ring; if (ring) ring.rotation.z = RING_W * u + 0.35;
  const hr = World.heroRoot;
  const hp = heroPose(u);
  hr.position.copy(hp.pos); hr.quaternion.copy(hp.quat);
  World.heroRootT.position.copy(hp.pos); World.heroRootT.quaternion.copy(hp.quat);
  World.heroRoot.visible = World.heroRootT.visible = u < 13;
  for (const d of HERO.dishes) {
    const q = new Quat().setFromUnitVectors(v3(0, 1, 0), d.base);
    const wob = new Quat().setFromEuler(new THREE.Euler(0.45 * Math.sin(TAU * u * 2 / 40 + d.phase), 0, 0.45 * Math.cos(TAU * u * 3 / 40 + d.phase * 2)));
    d.mesh.quaternion.copy(q).multiply(wob);
  }
  for (const d of HERO.drones) {
    const a = TAU * u * (3 + (d.seed % 3)) / 40 + d.seed * 1.7;
    d.mesh.position.set(d.base.x + Math.sin(a) * 1.1, d.base.y + Math.cos(a * 1.0) * 0.8, d.base.z + Math.sin(a * 0.5 + d.seed) * 2.0);
    d.mesh.rotation.set(0.2 * Math.sin(a), a * 0.3 + d.seed, 0.15 * Math.cos(a));
  }
  const I = driveI(u);
  U.uDrive.value = I;
  World.plume.material.uniforms.uI.value = I;
  World.plume.material.uniforms.uFront.value = Math.max(1, driveFront(u));
  World.plume.visible = I > 0.002;
  // particles in ship space
  const P = World.puffs; P.reset();
  PUFFS.forEach(([t0, dur, z, kind], i) => {
    for (let k = 0; k < HERO.rcs.length; k++) {
      const n = HERO.rcs[k];
      if (Math.abs(n.z - z) < 0.5 && n.kind === kind) emitPuff(P, n.pos, n.dir, u, t0, dur, i * 31 + k, 1, 2.4);
    }
  });
  P.commit();
  const S = World.sparks; S.reset(); emitSparks(S, ASTRO.spark, ASTRO.sparkN, u + 40, 170, 1); S.commit();
  const C = World.crystals; C.reset(); emitCrystals(C, HERO.vent, vn(v3(0.7, 0.7, 0.15)), u + 40, 900, 1); C.commit();
}

function setLights(list, camPos) {
  const n = Math.min(10, list.length);
  for (let i = 0; i < n; i++) {
    const L = list[i];
    U.uPL.value[i].set(L.p.x - camPos.x, L.p.y - camPos.y, L.p.z - camPos.z, L.r);
    U.uPLC.value[i].set(L.c[0] * L.i, L.c[1] * L.i, L.c[2] * L.i);
  }
  U.uPLN.value = n;
}

function sceneLights(u, camPos) {
  const hp = heroPose(u);
  const H = (v) => v.applyQuaternion(hp.quat).add(hp.pos);
  const I = driveI(u);
  const flick = 0.85 + 0.15 * vnoise(u * 9, 2.2, 5.1);
  const L = [];
  if (I > 0.002) {
    L.push({ p: H(v3(0, 0, -168).addScaledVector(GIMBAL, 44)), r: 12, c: LINES.H, i: 5600 * I });
    L.push({ p: H(v3(0, 0, -168).addScaledVector(GIMBAL, 95)), r: 30, c: [0.9, 0.35, 1.0], i: 9000 * I });
  }
  if (u < 3.5) {
    L.push({ p: H(ASTRO.spark.clone().addScaledVector(ASTRO.sparkN, 0.3)), r: 0.4, c: [1.0, 0.55, 0.2], i: 9 * flick });
    L.push({ p: H(v3(1.1, 2.2, 1.6).applyMatrix4(ASTRO.mainM)), r: 0.8, c: [0.5, 0.72, 1.0], i: 1.6 });
    L.push({ p: H(v3(0.2, 0.4, 5.2).applyMatrix4(surfM(MODA, MODZ, MODR))), r: 1.0, c: [1.0, 0.6, 0.28], i: 9 });
    L.push({ p: H(cp(0.30, -66, 16.0)), r: 1.0, c: [0.35, 0.8, 1.0], i: 3.5 });
    L.push({ p: H(cp(1.42, -56, 17.0)), r: 1.0, c: [1.0, 0.93, 0.82], i: 6 });
  }
  if (u < 11) {
    L.push({ p: H(v3(11.5, 0, 2)), r: 3, c: [1.0, 0.75, 0.45], i: 90 });
    L.push({ p: H(v3(0, 26, -110)), r: 6, c: [1.0, 0.09, 0.01], i: 260 });
    // the hero's own floodlights come up as the shadow takes it
    const fl = sstep(4.2, 5.4, u);
    if (fl > 0 && u < 9.2) {
      L.push({ p: H(v3(75, -45, 70)), r: 20, c: [1.0, 0.82, 0.62], i: 5200 * fl });
      L.push({ p: H(v3(40, -80, -120)), r: 20, c: [0.45, 0.75, 1.0], i: 3800 * fl });
    }
  }
  const g = sstep(7.6, 9.0, u) * (1 - sstep(11.2, 12.0, u));
  if (g > 0) {
    const G = (x, y, z) => dreadPoint(u, v3(x, y, z));
    for (const [x, y, z, c, i] of [[-240, -2300, -9420, [1.0, 0.68, 0.4], 330000], [240, -2300, -8600, [1.0, 0.68, 0.4], 330000], [260, -2700, -9380, [0.3, 0.78, 1.0], 200000], [-260, -2700, -8520, [1.0, 0.45, 0.16], 220000], [0, -2420, -9700, [1.0, 0.82, 0.62], 300000]]) L.push({ p: G(x, y, z), r: 40, c, i: i * g });
  }
  const dI = driveDreadI(u);
  if (dI > 0) for (const x of [-1500, 1500]) L.push({ p: dreadPoint(u, v3(x, -300, 23500)), r: 900, c: LINES.Ar, i: 3.0e7 * dI });
  return L;
}

const camera = new THREE.PerspectiveCamera(60, 0.8, 0.5, 1e9);
function cameraState(u) {
  return App.debugCam || timelineCamera(u);
}

function poseCamera(c, w, h) {
  camera.fov = c.fov; camera.aspect = w / h; camera.near = c.near; camera.far = c.far ?? 1e9;
  camera.position.set(0, 0, 0);
  camera.quaternion.copy(lookQuat(v3(), vsub(c.tgt, c.pos), c.up));
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
}

function poseScene(u, camState) {
  const camPos = camState.pos;
  U.uTime.value = u;
  poseHero(u);
  poseDread(u);
  poseDive(u, camState);
  World.nearO.position.copy(camPos).negate(); World.nearT.position.copy(camPos).negate();
  World.nearO.updateMatrixWorld(true); World.nearT.updateMatrixWorld(true);
  setPlanetView(camPos);
  // the world-ship's drive comes up as the pull-back begins
  const wd = u < 0 && camState.dist > 6.0e4 ? 1 : sstep(19.3, 20.4, u);
  WSG.plume.visible = wd > 0.002;
  WSG.plume.material.uniforms.uI.value = wd;
  WSG.plume.material.uniforms.uFront.value = u < 0 ? 1.7e7 : Math.max(2e5, 1.7e7 * sstep(19.3, 21.4, u));
  U.uDriveD.value = Math.max(U.uDriveD.value, camPos.distanceTo(wsPos) < 3.0e7 ? wd : 0);
  WSG.gas.uniforms.uCentre.value.copy(wsPos).sub(camPos);
  WSG.gas.uniforms.uK.value = sstep(80000, 600000, camPos.distanceTo(wsPos) - WS.radius);
  const pixAng = 2 * Math.tan(camState.fov * DEG / 2) / App.pipe.h;
  ARM.plumeMat.uniforms.uPix.value = pixAng; ARM.glintMat.uniforms.uPix.value = pixAng;
  ARM.glintMat.uniforms.uI.value = sstep(20.5, 22.5, u);
  WSG.traffic.uniforms.uPix.value = App.pipe.h / (2 * Math.tan(camState.fov * DEG / 2)) * 0.001;
  setLights(sceneLights(u, camPos), camPos);
  // the dreadnought's shadow edge crossing the hero from bow to stern
  const sweep = sstep(4.0, 5.9, u), on = u > 4.0 && u < 8.4 ? 1 : 0;
  U.uOcc.value.set(lerp(260, -330, sweep) - camPos.z, bellyY(u) - 150 - camPos.y, 0.93 * on, 26);
  // inside the gallery the sky no longer fills the shadows
  const inside = sstep(9.0, 9.7, u) * (1 - sstep(10.6, 11.0, u));
  U.uEnvScale.value = 1.25 * (1 - 0.6 * inside);
}

function renderShadows(renderer, u, camState) {
  const sh = World.shadows;
  sh.disable();
  const camPos = camState.pos;
  // near cascade around what the lens is looking at; far cascade around the ship, widening with the pull-out
  const toShip = camPos.distanceTo(heroPose(u).pos);
  const f = vn(vsub(camState.tgt, camPos));
  const nearR = clamp(toShip * 0.14, 8.5, 90);
  const k = sstep(4.0, 5.2, u);
  const dist = camState.dist ?? camPos.distanceTo(camState.tgt);
  const c0 = camPos.clone().addScaledVector(f, nearR * 0.8).lerp(camState.tgt, k);
  const big = u > 13.4;
  const r0 = lerp(nearR, clamp(dist * 0.55, 240, big ? 2.3e6 : 9000), k);
  const c1 = v3(0, 0, -10).lerp(camState.tgt, k);
  const r1 = lerp(235, clamp(dist * 1.9, 1300, big ? 2.7e6 : 34000), k);
  for (const o of WSG.noShadow) o.visible = false;
  sh.render(renderer, World.opaque, 0, c0, r0, camPos, Math.max(700, r0 * 3, 9000 * k, big ? 3.0e5 : 0));
  // far out, the second cascade covers the whole world-ship
  const wsFar = u > 18.4;
  sh.render(renderer, World.opaque, 1, wsFar ? WS.center.clone() : c1, wsFar ? Math.max(2.3e6, r1) : r1, camPos, wsFar ? 9.0e6 : Math.max(700, r1 * 3, 14000 * k, big ? 6.0e5 : 0));
  for (const o of WSG.noShadow) o.visible = true;
}

function sunScreen(camState) {
  const p = SUN_DIR.clone().multiplyScalar(1000).applyMatrix4(camera.matrixWorldInverse);
  if (p.z >= 0) return null;
  const q = p.applyMatrix4(camera.projectionMatrix);
  return new V2(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5);
}

function postParams(t, u) {
  // the lens opens for the world-ship, whose hull is darker than the giant behind it
  const ex = 1.0 + 0.1 * sstep(16.0, 18.0, u) * (1 - sstep(22.5, 24.0, u));
  const satW = 0.22 * sstep(13.5, 15.0, u) * (1 - sstep(22.0, 23.5, u));
  // the colour grade (warm light, cool shade, vibrance) eases off for the alien, whose own palette is rich enough
  const bump = (a, b, c, d) => sstep(a, b, t) * (1 - sstep(c, d, t));
  const drift = 0.85 * bump(2.6, 3.1, 5.1, 5.7) - 0.9 * bump(7.9, 8.4, 9.4, 9.9) + 0.8 * bump(11.6, 11.9, 12.8, 13.1) + 1.0 * bump(26.9, 27.5, 29.7, 30.2) + 1.0 * bump(38.0, 38.3, 38.95, 39.25);
  const gk = 1 - 0.88 * sstep(30.2, 30.9, t) * (1 - sstep(37.4, 38.2, t));
  const lo = GRADE.lo.map((x) => 1 + (x - 1) * gk), hi = GRADE.hi.map((x) => 1 + (x - 1) * gk);
  return Object.assign({ exposure: ex, bloom: 0.09, grain: 0.018, vignette: 0.26, sat: 1.30 + satW, contrast: 1.2, flare: 1, tintLo: lo, tintHi: hi, vib: GRADE.vib * gk, drift: drift, driftT: t }, App.debugPost || {});
}

function samplesFor(t) {
  if (App.samples) return App.samples;
  const u = wrapT(t);
  // more sub-frames where the camera crosses its own detail quickly
  return u < 0 || (u > 10.2 && u < 12.6) || (u > 24.4 && u < 29.5) ? 24 : 12;
}

// cameras for the layers that live in their own units, all sharing the main lens
const layerCams = { galaxy: new THREE.PerspectiveCamera(), web: new THREE.PerspectiveCamera(), uni: new THREE.PerspectiveCamera(), back: new THREE.PerspectiveCamera() };
function poseLayer(cam, rel, dist) {
  cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = dist * 2e-4; cam.far = dist * 4e3;
  cam.position.set(0, 0, 0); cam.quaternion.copy(camera.quaternion);
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
function setLens(u, cam) {
  u.uInvProj.value.copy(cam.projectionMatrixInverse);
  u.uCamRot.value.setFromMatrix4(cam.matrixWorld);
}

// decide what exists at this camera distance and pose it
function composeLayers(u, cs, w, h) {
  const D = cs.dist, ld = Math.log10(D);
  const focal = h / (2 * Math.tan(cs.fov * DEG / 2));
  const pxK = h / 2025;
  const layers = { extra: [] };
  const metre = D < 8.0e11;
  const sky = D < 4.0e17;
  if (sky) {
    layers.sky = World.skyScene;
    skyUniforms.uSunOn.value = 1 - sstep(10.6, 12.0, ld);
    skyUniforms.uPlanetOn.value = ld < 12.5 ? 1 : 0;
    skyUniforms.uShrink.value = Math.exp(Math.max(0, ld - 10.4) * 0.34);
    skyUniforms.uAxisN.value.copy(vn(vsub(cs.tgt, cs.pos)));
    skyUniforms.uNebGain.value = 1 - sstep(10.8, 13.4, ld);
    SKY.stars.visible = ld < 16.5;
  }
  if (metre) { layers.opaque = World.opaque; layers.trans = World.trans; }
  // intergalactic backdrop
  const wB = sstep(10.9, 14.0, ld) * (1 - sstep(26.2, 26.85, ld)) * (1 - 0.45 * sstep(22.6, 23.8, ld));
  if (wB > 0.001) {
    World.backdropMat.uniforms.uI.value = wB;
    poseLayer(layerCams.back, null, 1);
    setLens(World.backdropMat.uniforms, layerCams.back);
    layers.extra.push([World.backdrop, layerCams.back]);
  }
  const wG = sstep(13.2, 16.5, ld) * (1 - sstep(22.5, 23.9, ld));
  if (wG > 0.001) {
    const G = COSMOS.galaxy, rel = cs.pos.clone().divideScalar(LY);
    poseLayer(layerCams.galaxy, rel, D / LY);
    G.root.position.copy(rel).negate(); G.root.updateMatrixWorld(true);
    G.stars.material.uniforms.uFocal.value = focal;
    G.stars.material.uniforms.uGain.value = 0.40 * wG * (0.45 + 0.55 * sstep(19.0, 21.0, ld));
    G.stars.material.uniforms.uMinPx.value = 1.3 * pxK; G.stars.material.uniforms.uMaxPx.value = 5 * pxK;
    const wL = sstep(12.6, 15.4, ld) * (1 - sstep(20.0, 21.1, ld));
    G.local.visible = wL > 0.001;
    G.local.material.uniforms.uFocal.value = focal; G.local.material.uniforms.uGain.value = 1.9 * wL;
    G.local.material.uniforms.uMinPx.value = 2.0 * pxK; G.local.material.uniforms.uMaxPx.value = 15 * pxK;
    const V = G.volMat.uniforms;
    setLens(V, layerCams.galaxy);
    const q = rel.clone().sub(GAL.dirC.clone().multiplyScalar(GAL.distLy)).divideScalar(1000);
    V.uCam.value.set(q.dot(GAL.x), q.dot(GAL.n), q.dot(GAL.z));
    V.uI.value = wG * (1 + 1.6 * (1 - sstep(19.0, 21.0, ld)));
    layers.extra.push([G.scene, layerCams.galaxy]);
  }
  const wW = sstep(21.4, 22.9, ld) * (1 - sstep(24.95, 25.45, ld));
  if (wW > 0.001) {
    const W = COSMOS.web, unit = 1e6 * LY, rel = cs.pos.clone().divideScalar(unit);
    poseLayer(layerCams.web, rel, D / unit);
    W.root.position.copy(rel).negate(); W.root.updateMatrixWorld(true);
    for (const P of [W.pts, W.home]) { P.material.uniforms.uFocal.value = focal; P.material.uniforms.uGain.value = 1.5 * wW; }
    W.pts.material.uniforms.uMinPx.value = 2.1 * pxK; W.pts.material.uniforms.uMaxPx.value = 10 * pxK;
    W.home.material.uniforms.uGain.value = wW * (1 - sstep(24.4, 25.2, ld));
    // a slab through the web about the point the lens looks at, so filaments and voids stay crisp
    const slab = (D / unit) * 0.55;
    W.pts.material.uniforms.uFocus.value = D / unit; W.pts.material.uniforms.uThick.value = slab * 1.3;
    W.volMat.uniforms.uFocus.value = D / unit; W.volMat.uniforms.uThick.value = slab;
    const wN = (1 - sstep(24.3, 25.2, ld));
    W.group.visible = wN > 0.001;
    W.group.material.uniforms.uFocal.value = focal; W.group.material.uniforms.uGain.value = 1.5 * sstep(21.4, 22.4, ld) * wN;
    W.group.material.uniforms.uMinPx.value = 1.8 * pxK; W.group.material.uniforms.uMaxPx.value = 64 * pxK;
    const V = W.volMat.uniforms;
    setLens(V, layerCams.web); V.uCam.value.copy(rel); V.uI.value = 1.7 * wW * sstep(22.0, 23.4, ld);
    layers.extra.push([W.scene, layerCams.web]);
  }
  return { layers, metre, focal, pxK, ld };
}

function renderFrame(t, opts = {}) {
  const { renderer, pipe, shadows } = App;
  const N = opts.samples || samplesFor(t);
  const shutter = 0.5 / FPS;
  pipe.clearAccum();
  const w = pipe.w, h = pipe.h;
  renderer.info.reset();
  for (let k = 0; k < N; k++) {
    const ts = N > 1 ? t + ((k + 0.5) / N - 0.5) * shutter : t;
    const u = wrapT(ts);
    const cs = cameraState(u);
    const uni = cs.dist > 1.0e25;
    // at universe scale the whole scene is in units of its radius
    if (uni) {
      poseCamera({ pos: v3(), tgt: vsub(cs.tgt, cs.pos), up: cs.up, fov: cs.fov, near: cs.dist / R_UNIVERSE * 0.01, far: cs.dist / R_UNIVERSE * 30 }, w, h);
    } else if (cs.dist < 8.0e11) poseCamera(cs, w, h);
    else poseCamera({ pos: v3(), tgt: vn(vsub(cs.tgt, cs.pos)), up: cs.up, fov: cs.fov, near: 0.1, far: 100 }, w, h);   // only the sky uses this lens out here
    U.uSampleRot.value = N > 1 ? k * 2.39996 : 0;
    U.uTime.value = u;
    const metre = cs.dist < 8.0e11;
    if (metre) { poseScene(u, cs); if (k === 0 || (u < 0 && k === (N >> 1))) renderShadows(renderer, u, cs); }
    // sub-pixel and lens jitter
    const jx = N > 1 ? halton(k + 1, 2) - 0.5 : 0, jy = N > 1 ? halton(k + 1, 3) - 0.5 : 0;
    const e = camera.projectionMatrix.elements;
    e[8] += 2 * jx / w; e[9] += 2 * jy / h;
    if (cs.aperture > 0 && N > 1) {
      const r = Math.sqrt((k + 0.5) / N) * cs.aperture * 0.5, a = k * 2.39996;
      const ax = Math.cos(a) * r, ay = Math.sin(a) * r;
      camera.position.set(ax, ay, 0).applyQuaternion(camera.quaternion);
      e[8] -= ax * e[0] / cs.focus; e[9] -= ay * e[5] / cs.focus;
      camera.updateMatrixWorld(true);
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    skyUniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    skyUniforms.uCamRot.value.setFromMatrix4(camera.matrixWorld);
    skyUniforms.uPixAng.value = 2 * Math.tan(cs.fov * DEG / 2) / h;
    SKY.stars.material.uniforms.uScale.value = h / 1350;
    const { layers, focal, pxK, ld } = composeLayers(u, cs, w, h);
    if (uni || cs.dist > 6.0e24) {
      const rel = cs.pos.clone().divideScalar(R_UNIVERSE);
      const cam = uni ? camera : layerCams.uni;
      if (!uni) poseLayer(cam, rel, cs.dist / R_UNIVERSE);
      const X = COSMOS.universe;
      X.group.position.copy(rel).negate(); X.group.updateMatrixWorld(true);
      const wU = sstep(24.75, 25.5, ld);
      // from farther off, more galaxies share each pixel: dim each so the web keeps its structure
      const crowd = clamp(Math.pow(2.0 / rel.length(), 1.0), 0.32, 1) * (0.5 + 0.5 * sstep(0.1, 1.2, rel.length()));
      X.pts.material.uniforms.uFocal.value = focal; X.pts.material.uniforms.uGain.value = 0.55 * wU * crowd;
      X.pts.material.uniforms.uMinPx.value = 1.5 * pxK; X.pts.material.uniforms.uMaxPx.value = 5 * pxK;
      setLens(X.volMat.uniforms, cam); X.volMat.uniforms.uCam.value.copy(rel); X.volMat.uniforms.uI.value = 2.2 * wU * (1.0 + 1.5 * sstep(2.5, 5.0, rel.length()));
      if (uni) { layers.trans = World.uniScene; layers.ao = false; }
      else layers.extra.push([World.uniScene, cam]);
      // every uniform of the threads and glints is set whenever the sphere is drawn, so a frame never depends on the one before it
      composeAlien(u, cs, rel, layers, focal, pxK, ld);
    }
    if (!layers.opaque) layers.ao = false;
    pipe.sample(layers, camera, k, N);
    if (App.sync) renderer.getContext().finish();
  }
  const u = wrapT(t);
  const pp = postParams(t, u);
  const cs = cameraState(u);
  poseCamera(cs, w, h);
  pp.sun = cs.dist < 1e11 ? sunScreen(cs) : null;
  // radial smear that joins the sub-frame samples during the fast zooms
  const rate = Math.abs(camLogD(u + 0.004) - camLogD(u - 0.004)) / 0.008;
  if (rate > 7) pp.zoom = Math.min(0.06, rate * shutter / N * 1.4) * sstep(7, 12, rate);
  pipe.finish(pp, Math.round(((t % FILM) + FILM) % FILM * FPS), null);
}

// compile every program in parallel, so that nothing stalls later and the page is ready sooner
async function precompile(renderer, progress) {
  const P = App.pipe;
  const quads = new THREE.Scene();
  for (const mat of [P.ao, P.comp, P.copy, P.zoom, P.down, P.up, P.tone, P.final]) quads.add(fsQuadMesh(mat));
  const alienQuad = new THREE.Scene(); alienQuad.add(fsQuadMesh(ALIEN.geoMat));
  renderer.setRenderTarget(P.gbuf);
  // the live page is ready as soon as the ships and the post chain are built; the cosmic and alien programs, which the film
  // needs only after 22 s, keep compiling in the background (the capture waits for everything)
  const heavy = [COSMOS.galaxy.scene, COSMOS.web.scene, World.uniScene, World.backdrop, ALIEN.scene, alienQuad].map((s) => renderer.compileAsync(s, camera));
  const jobs = [World.opaque, World.trans, World.skyScene, quads].map((s) => renderer.compileAsync(s, camera));
  if (RENDER_MODE) jobs.push(...heavy); else App.heavyCompile = Promise.all(heavy);
  World.opaque.overrideMaterial = depthMaterial;
  jobs.push(renderer.compileAsync(World.opaque, camera));
  World.opaque.overrideMaterial = null;
  let done = 0;
  jobs.forEach((j) => j.then(() => { done++; progress && progress(0.93 + 0.03 * done / jobs.length); }));
  await Promise.all(jobs);
  renderer.setRenderTarget(null);
}

async function boot(progress) {
  const canvas = document.getElementById('c');
  const renderer = createRenderer(canvas);
  App.renderer = renderer;
  const outW = +(params.get('w') || 1080), outH = Math.round(outW * 1.25);
  const ss = +(params.get('ss') || (RENDER_MODE ? 1.5 : 1));
  renderer.setSize(outW, outH, false);
  App.pipe = new Pipeline(renderer, Math.round(outW * ss), Math.round(outH * ss), outW, outH);
  await buildWorld(renderer, progress);
  World.shadows = new Shadows(4096, 4096);
  await precompile(renderer, progress);
  // upload every buffer once, one scale at a time
  for (const [i, t] of (RENDER_MODE ? [0, 18, 23, 27.5, 32] : [0, 18]).entries()) {
    renderFrame(t, { samples: 1 });
    renderer.getContext().finish();
    progress && progress(0.96 + 0.008 * i);
    await new Promise((r) => setTimeout(r, 0));
  }
  progress && progress(1);
}
