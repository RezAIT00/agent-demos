// ============================================================================
//  STAGE: BRIGHT ROOM (shot 12 tree springs + can ornaments, 13 can whip, 14 can tricks)
// ============================================================================
function prepReveal(tree) {
  const list = [];
  const m4 = new THREE.Matrix4(), p = V3(), q = new THREE.Quaternion(), s = V3();
  tree.userData.orn.children.forEach((im) => {
    if (!im.isInstancedMesh) return;
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); m4.decompose(p, q, s); list.push({ im, i, p: p.clone(), q: q.clone(), s: s.clone() }); }
  });
  tree.userData.reveal = list;
}
const _rv = { m: new THREE.Matrix4(), s: new THREE.Vector3() };
function revealOrn(tree, level, spin = 0) {
  // level: world-ish height (tree local y) below which ornaments are fully shown
  const L = tree.userData.reveal; if (!L) return;
  for (let k = 0; k < L.length; k++) {
    const o = L[k];
    const a = clamp((level - o.p.y) / 0.18);
    const pop = a <= 0 ? 0 : a >= 1 ? 1 : ease.back(a);
    _rv.s.copy(o.s).multiplyScalar(Math.max(1e-4, pop));
    _rv.m.compose(o.p, o.q, _rv.s); o.im.setMatrixAt(o.i, _rv.m);
  }
  tree.userData.orn.children.forEach((im) => { if (im.isInstancedMesh) im.instanceMatrix.needsUpdate = true; });
}

STAGES.bright = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.03, 60), clearColor: 0xf0ece6 };
  scene.background = C('#efe9e2');
  const backZ = -1.85;
  // walls: white with windows on the left part, red section on the right with TV + mantel
  const white = matStd('#f2ede6', 0.9), red = cm('wallRedBright', () => new THREE.MeshStandardMaterial({ map: tWallpaper('#b0161a', 'wBright'), roughness: 0.85 }));
  M(new THREE.PlaneGeometry(6, 3.0), white, scene, [-2.45, 1.5, backZ]);
  M(new THREE.PlaneGeometry(4, 3.0), red, scene, [2.55, 1.5, backZ]);
  M(new THREE.PlaneGeometry(3.0, 10), white, scene, [-3.2, 1.5, 2], [0, PI / 2, 0]); // left side wall
  M(new THREE.PlaneGeometry(10, 10), matStd('#f6f2ec', 0.9), scene, [0, 3.0, 2], [PI / 2, 0, 0]); // ceiling
  // crown moulding
  M(RBOX(10, 0.14, 0.14, 0.03), matStd('#f8f4ee', 0.6), scene, [0, 2.93, backZ + 0.07]);
  M(RBOX(10, 0.05, 0.2, 0.02), matStd('#f8f4ee', 0.6), scene, [0, 2.84, backZ + 0.1]);
  const ft = tWood('floor', { base: '#b07a44', dark: '#6a4020', planks: 10, vertical: false });
  M(new THREE.PlaneGeometry(10, 10), cm('floorMat', () => new THREE.MeshStandardMaterial({ map: ft.map, normalMap: ft.normalMap, roughness: 0.42 })), scene, [0, 0, 3], [-PI / 2, 0, 0]);
  // windows with red velvet curtains
  for (const x of [-1.75, -0.72]) {
    const wdw = makeWindow(0.7, 1.75, { night: true, snow: true, curtain: '#b8141e', curtainKey: 'redvelvet', frame: '#f2ede6' });
    wdw.position.set(x, 1.45, backZ + 0.05); scene.add(wdw);
  }
  st.snow = makeSnow(260, [-2.3, 0.4, backZ - 0.6, -0.2, 2.6, backZ - 0.1], { size: 8 }); scene.add(st.snow);
  // TV and mantel on the red wall
  const tv = makeTV(1.35, 0.76, 'game'); tv.position.set(1.42, 1.95, backZ + 0.05); scene.add(tv); st.tv = tv;
  const mantel = G(scene, [1.42, 0, backZ + 0.18]);
  M(RBOX(1.7, 0.08, 0.34, 0.02), matStd('#f6efe2', 0.55), mantel, [0, 1.2, 0]);
  for (const sd of [-1, 1]) M(RBOX(0.18, 1.2, 0.2, 0.02), matStd('#f6efe2', 0.55), mantel, [sd * 0.72, 0.6, -0.04]);
  M(RBOX(1.3, 0.18, 0.18, 0.02), matStd('#f6efe2', 0.55), mantel, [0, 1.08, -0.05]);
  M(new THREE.PlaneGeometry(1.1, 0.9), matStd('#1a0e08', 0.9), mantel, [0, 0.48, -0.1]);
  const gar = makeGarland(1.8, { fronds: 70, berries: 40, cones: 5, depth: 0.22, seed: 91 }); gar.position.set(0, 1.25, 0.06); mantel.add(gar);
  st.candles = [[-0.55, 0.16], [-0.38, 0.24], [-0.25, 0.14], [0.3, 0.2], [0.48, 0.15]].map(([x, h]) => addCandle(mantel, [x, 1.24, -0.06], h));
  [-0.5, -0.17, 0.17, 0.5].forEach((x, i) => { const s = makeStocking(i, 0.85); s.position.set(x, 1.12, 0.14); mantel.add(s); });
  // string lights: multi along the window top, warm swag on the red wall
  scene.add(makeStringLights(sagCurve(V3(-2.6, 2.78, backZ + 0.25), V3(0.2, 2.78, backZ + 0.25), 0.1), { count: 26, palette: 'multi', size: 0.028, seed: 61 }));
  scene.add(makeStringLights(sagCurve(V3(0.35, 2.55, backZ + 0.08), V3(1.35, 2.55, backZ + 0.08), 0.22), { count: 9, palette: 'warm', size: 0.026, seed: 62 }));
  scene.add(makeStringLights(sagCurve(V3(1.35, 2.55, backZ + 0.08), V3(2.6, 2.55, backZ + 0.08), 0.22), { count: 10, palette: 'warm', size: 0.026, seed: 63 }));
  // the tree with can ornaments + silver star
  const tree = makeTree({ h: 2.2, r: 0.72, seed: 93, cards: 1700, bulbs: 80, ornaments: 'cans', nOrn: 54, star: 'silver' });
  tree.position.set(0.12, 0, -1.25); scene.add(tree); st.tree = tree; prepReveal(tree);
  st.ribbon = makeRibbon(160, { width: 0.045 }); scene.add(st.ribbon);
  st.spark = makeSparkles(70, { size: 22, seed: 71 }); scene.add(st.spark);
  // hero + can
  const hero = makeCast('hero'); scene.add(hero.root); st.hero = hero;
  const can = makeCan('cran', 1.55); scene.add(can); st.can = can;
  const bigCan = makeCan('cran', 6.0); scene.add(bigCan); st.bigCan = bigCan;
  // lights: bright, soft daylight-ish interior
  scene.add(new THREE.HemisphereLight('#fff6ec', '#a07a5a', 0.55));
  const key = new THREE.SpotLight('#fff0e0', 9, 12, 0.8, 0.7, 1.5); key.position.set(-1.6, 2.8, 2.6); key.target.position.set(0, 1.2, -0.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const fill = new THREE.PointLight('#ffe0c0', 3, 7, 1.2); fill.position.set(1.8, 1.8, 1.4); scene.add(fill);
  const back = new THREE.PointLight('#ffd8b0', 2.5, 4, 1.5); back.position.set(0.4, 2.4, -1.5); scene.add(back);
  return st;
};
function brightCommon(st, t) {
  st.snow.userData.update(t, 0.1);
}
function shotTreeSpring(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta;
  brightCommon(st, t);
  st.hero.root.visible = false; st.can.visible = false; st.bigCan.visible = false;
  // tree springs upright from a left tilt (468-474), little overshoot wobble
  const spring = ease.out(inv(19.5, 19.76, t));
  const T = st.tree;
  T.rotation.set(0, 0, lerp(0.85, 0, spring) + springImpulse(t, 19.76, 2.2, 3.5) * -0.06);
  // camera: whip from close left (tree in foreground) to a centred frame on the tree
  const cm_ = ease.io(inv(19.55, 19.85, t)), push = inv(19.85, 20.42, t);
  st.camera.position.set(lerp(-0.25, 0.14, cm_), lerp(1.45, 1.02, cm_), lerp(0.75, 2.25 - push * 0.12, cm_));
  st.camera.lookAt(lerp(0.85, 0.12, cm_), lerp(1.75, 1.42, cm_), lerp(-1.5, -1.25, cm_));
  st.camera.setFocalLength(lerp(24, 30, cm_));
  // ribbon spirals up the tree (478-484) and the can ornaments pop in behind its head
  const rp = inv(19.9, 20.3, t);
  const hY = lerp(-0.2, 2.5, rp);
  revealOrn(T, hY);
  const tp = T.position;
  st.ribbon.userData.update((s) => { const y = clamp(hY - (1 - s) * 0.9, 0, 2.3); const r = 0.78 * (1 - y / 2.4) + 0.08; const a = y * 9.0 + 1.0; return V3(tp.x + Math.cos(a) * r, y, tp.z + Math.sin(a) * r); }, st.camera, 0.05);
  const u = st.ribbon.material.uniforms; u.uHead.value = 1; u.uTail.value = 0; u.uAlpha.value = rp > 0 && rp < 1 ? 1 : rp >= 1 ? clamp(1 - (t - 20.3) * 6) : 0;
  st.spark.userData.set((i) => { const y = clamp(hY - (i % 12) * 0.07, 0, 2.3); const a = y * 9.0 + 1.0 + i * 0.3; const r = 0.8 * (1 - y / 2.4) + 0.12; return [tp.x + Math.cos(a) * r, y, tp.z + Math.sin(a) * r]; });
  st.spark.material.uniforms.uAlpha.value = rp > 0 ? clamp(1.2 - (t - 20.3) * 2) : 0;
  return { focus: 3.3, blur: 5, maxCoc: 16, exposure: 1.0, bloom: 0.6, bloomThreshold: 0.9, rim: '#fff0e0', rimAmt: 0.6, gain: [1.02, 0.99, 0.97], saturation: 1.08, contrast: 1.04 };
}
function shot13(ctx) {
  const st = ctx.stage, t = ctx.t;
  brightCommon(st, t);
  st.hero.root.visible = false; st.can.visible = false; st.bigCan.visible = true;
  revealOrn(st.tree, 3); st.ribbon.material.uniforms.uAlpha.value = 0; st.spark.material.uniforms.uAlpha.value = 0;
  st.tree.rotation.set(0, 0, 0);
  st.camera.position.set(0.12, 1.05, 2.05); st.camera.lookAt(0.12, 1.42, -1.25); st.camera.setFocalLength(28);
  // the can whips up from bottom-left close to the lens
  const k = inv(20.40, 20.6, t);
  st.bigCan.position.set(lerp(-0.55, -0.05, k), lerp(-0.4, 1.7, k), 1.35);
  st.bigCan.rotation.set(lerp(0.9, 0.2, k), 0.3, lerp(-0.9, 0.2, k));
  return { focus: 3.2, blur: 6, maxCoc: 22, exposure: 1.0, bloom: 0.6, bloomThreshold: 0.9, rim: '#fff0e0', rimAmt: 0.6, gain: [1.02, 0.99, 0.97], saturation: 1.08, contrast: 1.04 };
}
function shot14(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta;
  brightCommon(st, t);
  st.bigCan.visible = false; st.hero.root.visible = true; st.can.visible = true;
  revealOrn(st.tree, 3); st.ribbon.material.uniforms.uAlpha.value = 0; st.spark.material.uniforms.uAlpha.value = 0;
  st.tree.rotation.set(0, 0, 0);
  const P = st.hero;
  P.root.position.set(-0.32, 0, 0.3); P.root.rotation.y = 0.12;
  // camera: starts tight on the face (left), settles into a medium shot, drifts; pushes for the offer
  const settle = ease.out(inv(20.58, 20.85, t)), offer = ease.io(inv(21.7, 22.1, t));
  st.camera.position.set(lerp(0.15, 0.12, settle) + offer * -0.05, lerp(1.62, 1.28, settle), lerp(1.25, 2.45, settle) - offer * 0.15);
  st.camera.lookAt(lerp(0.15, -0.05, settle), lerp(1.75, 1.55, settle), -0.2); st.camera.setFocalLength(lerp(26, 30, settle));
  // actions
  const spinUp = ease.out(inv(20.62, 20.85, ta)); // left hand up, index finger out
  const toss = inv(21.22, 21.68, t);
  const catchR = ease.io(inv(21.55, 21.75, ta));
  P.setPose(pose(POSE_STAND, {
    spine: [lerp(0, 0.12, offer), lerp(0, 0.1, offer), lerp(0.04, -0.05, spinUp)], chest: [0, lerp(0, 0.15, offer), 0],
    head: [lerp(0.1, 0.12, offer), lerp(-0.1, 0.12, spinUp) - 0.15 * offer, lerp(0.1, 0.05, offer)],
    lSh: [lerp(0.1, -1.5, spinUp) + (toss > 0 ? -0.3 * Math.sin(Math.min(1, toss * 2.2) * PI) : 0), 0, lerp(0.3, 1.0, spinUp) - catchR * 0.6], lEl: [lerp(-0.3, -1.4, spinUp) + catchR * 1.0, 0, 0], lWr: [0.1, 0, 0],
    handL: [toss > 0.05 && toss < 1 ? 0.1 : 0.8, 0.4, 0.2],
    rSh: [lerp(0.1, -1.4, catchR), 0, lerp(0.25, 0.2, catchR)], rEl: [lerp(-0.3, -0.7, catchR) + offer * 0.5, 0, 0], rWr: [lerp(0, 0.3, catchR), 0, 0], handR: [lerp(0.3, 1.0, catchR), 0, 0.6],
    look: toss > 0 && toss < 0.85 ? [0.15, 0.35] : [lerp(0.25, 0.0, settle), 0.05], lid: 0.2, blink: blinkAt(ta, 9, 2.2),
    browUp: [0.5 + 0.2 * offer, 0.3 + 0.3 * offer], browTilt: [0.15, -0.1],
    mouth: { open: lerp(0.12, 0.45, offer), smile: 0.8, wide: 1.15, teethU: 0.9, teethL: 0.5 },
  }));
  // can: spinning on the fingertip, tossed, caught in the right hand, offered to the lens
  P.root.updateMatrixWorld(true);
  if (toss <= 0) {
    canInHand(P, st.can, 1, [0.0, -0.2, 0.02], [0, 0, 0]);
    st.can.position.y += 0.02;
    st.can.rotation.set(0.06 * Math.sin(t * 9), t * 22, 0.06 * Math.cos(t * 9));
  } else if (catchR < 0.98) {
    const a = V3(); P.arms[1].wrist.localToWorld(a.set(0, -0.2, 0.02));
    const b = V3(); P.arms[0].wrist.localToWorld(b.set(0, -0.1, 0.05));
    const k = clamp(toss);
    st.can.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) + Math.sin(k * PI) * 0.45, lerp(a.z, b.z, k));
    st.can.rotation.set(k * 4.0, t * 6, 0);
  } else {
    canInHand(P, st.can, 0, [0.0, -0.1, 0.06], [0, 0, 0]);
    st.can.rotation.set(lerp(0, -0.35, offer), lerp(0.3, 0.1, offer), 0.05);
  }
  return { focus: lerp(lerp(0.9, 2.1, settle), 1.6, offer), blur: 9, maxCoc: 24, exposure: 1.0, bloom: 0.6, bloomThreshold: 0.9, rim: '#fff0e0', rimAmt: 0.7, gain: [1.02, 0.99, 0.97], saturation: 1.08, contrast: 1.04 };
}
SHOTS.push({ n: 12, name: 'Tree springs + can ornaments', f0: 468, f1: 490, stage: 'bright', update: shotTreeSpring, mb: 3 });
SHOTS.push({ n: 13, name: 'Can whip', f0: 490, f1: 494, stage: 'bright', update: shot13, mb: 5 });
SHOTS.push({ n: 14, name: 'Can tricks', f0: 494, f1: 542, stage: 'bright', update: shot14 });
