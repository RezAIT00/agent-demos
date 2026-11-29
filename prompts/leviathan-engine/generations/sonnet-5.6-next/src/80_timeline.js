/* ================= scene assembly, lights, the 30 s camera move and per-frame state ================= */
const LIGHTS = {};
const T_EXIT = 8.692;                                  // camera crosses the stained-glass porthole
function stainedGoboTexture() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); const img = g.createImageData(S, S); const rnd = mulberry32(777);
  const pts = []; for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.5 * S; pts.push([S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, [[255, 40, 25], [255, 150, 30], [250, 225, 80], [20, 200, 150], [40, 90, 255], [170, 50, 240]][Math.floor(rnd() * 6)]]); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let d1 = 1e9, d2 = 1e9, c = null; for (const p of pts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < d1) { d2 = d1; d1 = d; c = p[2]; } else if (d < d2) d2 = d; }
    const r = Math.hypot(x - S / 2, y - S / 2) / (S * 0.5), came = clamp((d2 - d1) / 3.2, 0, 1), inside = r < 0.97 ? 1 : 0;
    const k = came * inside, i = (y * S + x) * 4; img.data[i] = c[0] * k; img.data[i + 1] = c[1] * k; img.data[i + 2] = c[2] * k; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function buildLights(scene) {
  const sunRGB = new THREE.Color(SUN_T[0], SUN_T[1], SUN_T[2]);
  const sun = LIGHTS.sun = new THREE.DirectionalLight(sunRGB, 5.5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.4; sun.shadow.radius = 2.5;
  scene.add(sun); scene.add(sun.target);
  const key = LIGHTS.key = new THREE.SpotLight(0xffbe78, 10, 0, 0.8, 0.85, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.002; scene.add(key); scene.add(key.target);
  const ps = LIGHTS.port = new THREE.SpotLight(0xffffff, 330, 110, 0.5, 0.35, 1.2); ps.castShadow = true; ps.shadow.mapSize.set(2048, 2048); ps.shadow.camera.near = 0.6; ps.shadow.camera.far = 110; ps.shadow.bias = -0.0004; ps.shadow.normalBias = 0.05; ps.map = stainedGoboTexture(); scene.add(ps); scene.add(ps.target);
  LIGHTS.lamps = KEEP.lights.map(() => { const l = new THREE.PointLight(0xffa24a, 150, 0, 2); scene.add(l); return l; });
  LIGHTS.heart = new THREE.PointLight(0xffb060, 3.0e5, 0, 2); scene.add(LIGHTS.heart);
  LIGHTS.eye = new THREE.PointLight(0xffc27a, 6.0e5, 0, 2); scene.add(LIGHTS.eye);
  LIGHTS.bolt = new THREE.PointLight(0x9dc2ff, 0, 0, 2); scene.add(LIGHTS.bolt);
  LIGHTS.rim = new THREE.PointLight(0xffd8a0, 0, 0, 2); scene.add(LIGHTS.rim);
}

function buildLevScene(scene) {
  const g = new THREE.Group(); scene.add(g);
  MATS.inst = makeMat({ anim: true, feat: 0.05, bump: 1.0, oil: 0.6 });
  const t0 = (typeof performance !== 'undefined') ? 0 : 0;
  const hull = buildHullPlates(); hull.forEach(m => g.add(m)); g.add(buildRibs()); g.add(buildNose());
  buildCorridor(g); buildPortholePanel(g); buildAntenna(g); buildEye(g); buildFins(g); buildHullGears(); buildDetails(g); buildCity(g); buildOrrery(g);
  finalizeGears(g);
  buildBirds(g); buildDust(g);
  buildRain(g, { count: 14000, seed: 11, box: [180, 110, 180], vel: [-22, -44, -7], len: 0.045, width: 0.035, far: 150 });
  buildRain(g, { count: 360, seed: 12, box: [6, 4, 6], vel: [-8, -14, -2], len: 0.09, width: 0.006, far: 6 });
  buildLightning(g); buildLanterns(g);
  buildLights(scene);
  LEV.group = g;
  // the film's camera spline (body-space keys); interior part sampled from its analytic path
  buildCameraKeys();
}
const LEV = {};

/* ---------- camera ---------- */
function interiorCam(t) {
  const h = COR.hero, C = { x: h.A.x + h.rpA * Math.cos(h.ang), y: h.A.y + h.rpA * Math.sin(h.ang) };
  const tx = -Math.sin(h.ang), ty = Math.cos(h.ang), tc = Math.min(t, 4.0);
  const dr = { x: tx * 0.072 * tc, y: ty * 0.072 * tc };
  const u = Math.max(0, (t - 4) / 5);
  const lz = t < 4 ? 0.78 + 0.06 * t : 1.02 + 95 * Math.pow(u, 2.6);
  const camX0 = C.x - 0.28 + dr.x + 0.02 * Math.sin(t * 0.9), camY0 = C.y + 0.30 + dr.y + 0.01 * Math.cos(t * 0.7);
  const ws = sstep(0, 1, (lz - 1.0) / 10);
  const px = lerp(camX0, 0.0, ws), py = lerp(camY0, 0.0, ws);
  const wt = sstep(1.2, 9.0, lz);
  const q0 = [C.x + dr.x + 0.02, C.y + dr.y, 0.12];
  const q = [lerp(q0[0], px, wt), lerp(q0[1], py, wt), lerp(q0[2], lz - 14, wt)];
  const fov = lerp(26, 36, sstep(3.2, 8.7, t));
  return { p: [px, py, lz], q, fov };
}
let CAMKEYS = null;
function buildCameraKeys() {
  const keys = [];
  const body = (c) => COR.at(c[0], c[1], c[2]);
  for (let t = 0; t <= 8.6001; t += 0.1) { const c = interiorCam(t); const p = body(c.p), q = body(c.q); keys.push({ t, v: [p.x, p.y, p.z, q.x, q.y, q.z, c.fov, t < 4 ? 0.05 : 0.0] }); }
  { const t = T_EXIT + 0.0; const c = interiorCam(t); const p = body(c.p), q = body(c.q); keys.push({ t, v: [p.x, p.y, p.z, q.x, q.y, q.z, c.fov, 0] }); }
  const P = KEEP.portCenter, nP = COR.ez, E = KEEP.eye, tipA = KEEP.antTip;
  const k = (t, p, q, fov, roll = 0) => keys.push({ t, v: [p.x, p.y, p.z, q.x, q.y, q.z, fov, roll] });
  k(9.35, P.clone().addScaledVector(nP, 60), P.clone().addScaledVector(nP, -4).add(V3(-30, 0, 0)), 38);
  k(10.6, P.clone().addScaledVector(nP, 230).add(V3(-140, 70, 0)), V3(540, 0, 0), 38, -0.02);
  k(12.2, V3(60, 205, 1000), V3(300, -10, 0), 40, 0.02);
  k(13.7, V3(-250, 280, 1600), V3(60, -10, 0), 38);
  k(15.2, V3(-380, 250, 2050), V3(60, 10, 0), 38, -0.015);
  k(16.5, V3(-1000, 300, 2000), V3(300, 100, 0), 34);
  k(17.6, V3(-1350, 260, 900), V3(560, 190, 0), 32, 0.02);
  k(19.3, V3(-1500, 300, 520), V3(640, 190, 0), 32, -0.02);
  k(21.0, V3(-1250, 480, 560), V3(330, 20, 0), 34, 0.0);
  k(22.6, V3(-760, 660, 780), V3(230, -40, 0), 38, 0.015);
  k(24.3, V3(-60, 540, 340), V3(240, -40, 0), 40, 0.0);
  k(26.0, V3(330, 400, 470), V3(430, 30, 30), 40, -0.02);
  const fin = E.o.clone().addScaledVector(E.n, 150);
  k(27.4, V3(lerp(300, fin.x, 0.72), lerp(430, fin.y, 0.8) + 40, lerp(640, fin.z, 0.8)), E.o.clone().addScaledVector(E.n, 4), 32, 0.03);
  k(28.9, fin, E.o.clone().addScaledVector(E.n, 10), 26, 0.0);
  k(30.5, fin.clone().addScaledVector(E.n, -4), E.o.clone().addScaledVector(E.n, 10), 26, 0.0);
  CAMKEYS = keys;
}
function noise3(t, a) { return [Math.sin(t * 1.1 * a + 1.3) * 0.5 + Math.sin(t * 2.7 * a + 4.1) * 0.3 + Math.sin(t * 5.3 * a) * 0.2, Math.sin(t * 0.9 * a + 2.2) * 0.5 + Math.sin(t * 2.3 * a + 0.4) * 0.3 + Math.sin(t * 6.1 * a + 5.5) * 0.2, Math.sin(t * 1.3 * a + 3.3) * 0.5 + Math.sin(t * 3.1 * a + 2.0) * 0.3 + Math.sin(t * 4.7 * a + 1.0) * 0.2]; }

const KEY_FOCUS = [[0, 0.74], [1.9, 0.78], [3.3, 1.08], [4.2, 1.30], [5.0, 3.0], [6.5, 9], [8, 22], [8.7, 32], [9.6, 70], [11, 300], [13, 2300], [15, 3000], [20, 2400], [24, 900], [26, 650], [27.5, 270], [28.5, 142], [31, 142]];
const KEY_FN = [[0, 3.2], [3, 3.4], [4, 3.6], [5.5, 3.2], [8.5, 4.5], [10, 9], [13, 12], [22, 12], [24, 8], [26, 5.6], [27.8, 2.8], [29, 2.4], [31, 2.4]];
const KEY_EXPO = [[0, 2.0], [4, 1.7], [6.5, 1.5], [8.4, 1.2], [8.7, 0.9], [9.6, 0.62], [14, 0.60], [18, 0.5], [21, 0.50], [22.5, 0.42], [25, 0.36], [26.5, 0.50], [28, 0.62], [31, 0.62]];
const KEY_NEAR = [[0, 0.012], [4, 0.02], [5.5, 0.12], [7, 0.45], [8.6, 0.9], [9.4, 2.5], [12, 8], [15, 15], [26, 6], [28, 2.5], [31, 2.5]];
const KEY_BLOOM = [[0, 0.65], [8, 0.7], [9, 0.9], [11, 0.5], [16, 0.55], [21, 0.5], [24, 0.5], [27, 0.6], [31, 0.6]];
const KEY_FOG = [[0, 0.018], [8.6, 0.012], [8.8, 0.0002], [14, 0.00022], [20, 0.0003], [26, 0.00022], [31, 0.0002]];

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3();
function setupFrame(t) {
  const interior = t < T_EXIT;
  U.uInterior.value = interior ? 1 : 0;
  U.uFogD.value = keyScalar(KEY_FOG, t);
  U.uFogInt.value.set(0.075, 0.042, 0.02); U.uWinGlow.value = 0.8;
  // ---- camera ----
  const v = keyInterp(CAMKEYS, t);
  const wAttach = 1 - sstep(11.0, 13.8, t);
  const pb = V3(v[0], v[1], v[2]), qb = V3(v[3], v[4], v[5]);
  const pw = warpPoint(pb, t), qw = warpPoint(qb, t);
  const p = pb.clone().lerp(pw, wAttach), q = qb.clone().lerp(qw, wAttach);
  const dist = p.distanceTo(q);
  const na = keyScalar([[0, 0.0007], [4, 0.004], [6, 0.05], [8.7, 0.35], [10, 2.5], [15, 5], [26, 4], [29, 1.0]], t);
  const n1 = noise3(t, 1.0), n2 = noise3(t + 17.3, 1.7);
  p.add(V3(n1[0], n1[1], n1[2]).multiplyScalar(na));
  q.add(V3(n2[0], n2[1], n2[2]).multiplyScalar(0.0016 * dist));
  if (!ORBIT) {
    camera.position.copy(p);
    const th = warpBasisAngle(p.x, t) * wAttach;
    camera.up.set(-Math.sin(th), Math.cos(th), 0);
    camera.lookAt(q);
    if (v[7] !== 0) camera.rotateZ(v[7] + 0.004 * Math.sin(t * 0.8));
    camera.fov = v[6]; camera.near = keyScalar(KEY_NEAR, t); camera.far = 120000; camera.aspect = OUT_W / OUT_H; camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld(true);
  const camPos = camera.position, fwd = camera.getWorldDirection(new THREE.Vector3());
  // ---- animated uniforms ----
  U.uOpen.value = clamp((t - 21.0) / 4.2, 0, 1) * 1.05;
  U.uIris.value = t < 26.2 ? 0.5 : (t < 27.6 ? lerp(0.5, 1.0, sstep(26.2, 27.5, t)) : lerp(1.0, 0.04, sstep(27.8, 28.7, t)));
  // lightning
  let lastStrike = -100, flashE = 0, elec = 0, strikeFlash = 0;
  const flashes = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)); let fi = 0;
  for (const s of BOLTS.strikes) {
    const age = t - s.t, env = boltEnvelope(age);
    if (age >= 0 && s.kind === 'ant') { lastStrike = s.t; elec = Math.max(elec, Math.exp(-age * 0.75)); }
    if (env > 0.001) {
      if (s.kind === 'ant') strikeFlash = Math.max(strikeFlash, env);
      flashE = Math.max(flashE, env);
      if (fi < 4) { const fp = (s.kind === 'ant') ? V3(STORM_X0 - SEA_SPEED * s.t + 900, 900, -200) : s.pos; flashes[fi].set(fp.x, fp.y, fp.z, env * 9.0); fi++; }
    }
  }
  for (let i = 0; i < 4; i++) worldSky.uni.uFlash.value[i].copy(flashes[i]);
  U.uElec.value = elec; U.uStrike.value.set(KEEP.antBase.x, KEEP.antBase.y + 20, KEEP.antBase.z, lastStrike);
  BOLTS.mat.uniforms.uStrikeT.value = lastStrike;
  // ---- environment, lights per shot ----
  scene.environment = interior ? worldSky.envInt : worldSky.envExt;
  for (const k in MATS) { const m = MATS[k]; if (m && m.isMaterial) m.envMapIntensity = (k === 'bird' ? 2.2 : 1.0) * (interior ? 0.38 : 1.0); }
  LIGHTS.sun.visible = !interior; LIGHTS.key.visible = interior && t < 8.9; LIGHTS.port.visible = interior;
  const bodyW = (b) => warpPoint(b, t);
  LIGHTS.lamps.forEach((l, i) => { l.visible = interior; if (interior) { l.position.copy(bodyW(KEEP.lights[i].body)); } });
  if (interior) {
    const dd = COR.surf.clone().addScaledVector(COR.ez, -3.5); LIGHTS.port.position.copy(bodyW(dd)); LIGHTS.port.target.position.copy(bodyW(COR.at(0, 0, 0))); LIGHTS.port.target.updateMatrixWorld();
    LIGHTS.port.intensity = 200 * (1 + 1.5 * sstep(8.2, 8.69, t));
    const lzNow = Math.max(0.2, COR.ez.dot(pb.clone().sub(COR.o)));
    const sc = 0.18 + 0.32 * lzNow, aim = camPos.clone().add(fwd.clone().multiplyScalar(Math.max(0.25, Math.min(sc * 3, 30))));
    const up = camera.up.clone();
    LIGHTS.key.position.copy(camPos).addScaledVector(up, sc * 0.5).addScaledVector(V3(1, 0, 0).applyQuaternion(camera.quaternion), -sc * 0.4);
    LIGHTS.key.target.position.copy(aim); LIGHTS.key.target.updateMatrixWorld();
    LIGHTS.key.intensity = 8.5 * sc * sc * (t < 4 ? 1.0 : 1.0); LIGHTS.key.shadow.camera.near = Math.max(0.01, sc * 0.05); LIGHTS.key.shadow.camera.far = sc * 140; LIGHTS.key.shadow.bias = -0.00015 * sc; LIGHTS.key.shadow.normalBias = 0.004 * sc; LIGHTS.key.angle = 0.85;
    LIGHTS.lamps.forEach(l => { l.intensity = 160; });
  }
  LIGHTS.heart.position.copy(bodyW(KEEP.orrery)); LIGHTS.heart.visible = !interior && t > 10; LIGHTS.heart.intensity = 2.5e4 * (0.5 + 0.5 * sstep(21.0, 24.0, t));
  LIGHTS.eye.position.copy(bodyW(KEEP.eyeLightPos)); LIGHTS.eye.visible = t > 25.5; LIGHTS.eye.intensity = 8.0e3 * sstep(25.5, 27.0, t);
  LIGHTS.bolt.position.copy(bodyW(KEEP.antTip.clone().add(V3(0, 40, 0)))); LIGHTS.bolt.visible = strikeFlash > 0.001; LIGHTS.bolt.intensity = 4.0e6 * strikeFlash;
  LIGHTS.rim.visible = false;
  // sun + its shadow frustum per shot
  if (!interior) {
    const tgt = t < 20.5 ? V3(0, 0, 0) : (t < 25.5 ? V3(230, -20, 0) : KEEP.eye.o.clone());
    const half = t < 20.5 ? 1500 : (t < 25.5 ? 480 : 220);
    LIGHTS.sun.target.position.copy(tgt); LIGHTS.sun.position.copy(tgt).addScaledVector(SUN_DIR, 4200); LIGHTS.sun.target.updateMatrixWorld();
    const sc = LIGHTS.sun.shadow.camera; sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 100; sc.far = 8500; sc.updateProjectionMatrix();
    LIGHTS.sun.shadow.normalBias = half / 4096 * 3.0; LIGHTS.sun.shadow.bias = -0.0002 - half / 4096 * 0.0004;
    LIGHTS.sun.intensity = 5.5;
  }
  // gears only cast shadows where the shadow maps resolve them
  for (const m of LEV.group.children) if (m.isInstancedMesh && m.userData.isGear !== undefined) m.castShadow = interior;
  // ---- FX ----
  updateBirds(t);
  const du = DUST.u; du.uCam.value.copy(camPos);
  const vx = keyScalar([[0, 1.6], [4, 1.8], [6, 8], [8.7, 40], [9.5, 120], [12, 700], [20, 900], [31, 500]], t);
  du.uBox.value = vx; du.uRad.value = vx * (interior ? 0.0011 : 0.0007); du.uPx.value = OUT_H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  du.uAmt.value = interior ? 1.0 : 0.28 * (1 - sstep(15.0, 16.5, t) * 0.8);
  du.uShO.value.copy(bodyW(COR.at(0, 0, COR.L - 1))); du.uShD.value.copy(COR.ez.clone().negate()); du.uShW.value = 5.5 + 3 * sstep(4, 8, t);
  const rainAmt = sstep(15.2, 16.8, t) * (1 - sstep(21.0, 22.4, t));
  RAIN.forEach(r => { r.material.uniforms.uCam.value.copy(camPos); r.material.uniforms.uAmt.value = rainAmt * (r === RAIN[1] ? 0.9 : 1.0); r.material.uniforms.uFlash.value = flashE; });
  POST.uni.uRain.value = rainAmt;
  // ---- cloud world ----
  worldSky.uni.uStormK.value = 1.0;
  // ---- post ----
  const P = POST.uni, fovT = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  P.uFocal.value = 0.012 / fovT; P.uFocus.value = keyScalar(KEY_FOCUS, t); P.uFN.value = keyScalar(KEY_FN, t);
  renderer.toneMappingExposure = keyScalar(KEY_EXPO, t) * (1 + 0.6 * flashE * 0);
  POST.bloom.strength = keyScalar(KEY_BLOOM, t) + 0.10 * flashE; POST.bloom.radius = 0.5; POST.bloom.threshold = interior ? 1.2 : 4.5;
  // sun on screen: god rays + flare
  const sunW = camPos.clone().addScaledVector(SUN_DIR, 50000), sp = sunW.clone().project(camera);
  const facing = fwd.dot(SUN_DIR);
  P.uLight.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
  let godK = 0, flareK = 0, flarePos = [P.uLight.value.x, P.uLight.value.y];
  if (!interior) {
    godK = sstep(0.0, 0.35, facing) * keyScalar([[9, 0.0], [10, 0.7], [15, 1.0], [20, 0.9], [25, 0.7], [28, 0.9]], t);
    const onscr = (1 - sstep(1.0, 1.6, Math.max(Math.abs(sp.x), Math.abs(sp.y)))) * sstep(0.0, 0.3, facing);
    flareK = onscr * 0.55;
  } else {
    // tunnel speed rays: light at the vanishing point of the corridor
    const ahead = camPos.clone().addScaledVector(fwd, 40).project(camera);
    P.uLight.value.set(ahead.x * 0.5 + 0.5, ahead.y * 0.5 + 0.5); godK = sstep(5.0, 8.0, t) * 0.10; P.uGodThr.value = 2.2;
  }
  P.uGodThr.value = interior ? 2.2 : 1.0;
  P.uGodK.value = godK;
  // eye glint flare (26.8 - 28.9 s)
  if (t > 26.4) {
    const gp = bodyW(KEEP.eyeGlint).project(camera);
    const vis = sstep(26.6, 27.6, t) * (1 - sstep(28.85, 28.92, t)) * (gp.z < 1 ? 1 : 0);
    flarePos = [gp.x * 0.5 + 0.5, gp.y * 0.5 + 0.5]; flareK = vis * (0.7 + 0.5 * sstep(27.8, 28.6, t));
  }
  P.uFlare.value.set(flarePos[0], flarePos[1], flareK);
  P.uFlareTint.value.set(1.0, 0.72, 0.45);
  P.uGlare.value = 1.2 * Math.exp(-Math.pow((t - (T_EXIT + 0.05)) / 0.09, 2));
  // tone: lens states
  KEEP.lens.visible = t > 25.0 && t < 28.95;
  P.uFade.value = sstep(0.0, 1.4, t) * (t < 28.92 ? 1 : 0);
  P.uTitleA.value = t >= 28.92 ? sstep(29.2, 29.7, t) : 0;
  P.uGrain.value = 0.03; P.uCA.value = 0.0011 + 0.0006 * (interior ? 1 : 0); P.uVig.value = 0.32;
  if (Q.has('nogod')) P.uGodK.value = 0; if (Q.has('nobloom')) POST.bloom.strength = 0; if (Q.has('noflare')) P.uFlare.value.z = 0; if (Q.has('noglare')) P.uGlare.value = 0;
  if (Q.has('nodof')) P.uFN.value = 500;
  if (Q.get('expo')) renderer.toneMappingExposure = +Q.get('expo');
}
