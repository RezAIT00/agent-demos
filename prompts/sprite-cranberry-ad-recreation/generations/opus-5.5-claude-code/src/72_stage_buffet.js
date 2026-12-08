// ============================================================================
//  STAGE: BUFFET (shot 5 = disaster, warm;  shot 15 = fixed, bright)
// ============================================================================
function buildBuffet(magic) {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.05, 60), clearColor: 0x100604, magic };
  scene.background = C(magic ? '#e8e4e0' : '#2a0e08');
  const wall = magic ? '#ece6de' : '#7e1a16';
  makeRoomShell(scene, { wall, backZ: -1.45, ceiling: magic ? '#f4f0ea' : '#d8cbb0' });
  // windows
  st.windows = [];
  for (const x of [-0.58, 0.62]) {
    const w = makeWindow(0.72, 1.35, { night: true, snow: magic, curtain: magic ? '#b8141e' : '#eee4d2', curtainKey: magic ? 'redvelvet' : 'cream', swag: true });
    w.position.set(x, 1.62, -1.38); scene.add(w); st.windows.push(w);
  }
  // framed pictures far left/right
  for (const [x, c1, c2] of [[-1.55, '#c8a050', '#b83a2a'], [1.6, '#e0c070', '#e07a30']]) {
    M(RBOX(0.5, 0.62, 0.04, 0.01), MAT.gold, scene, [x, 1.75, -1.4]);
    M(new THREE.PlaneGeometry(0.42, 0.54), cm('pic' + x, () => new THREE.MeshStandardMaterial({ map: toTex((() => { const c = mkCanvas(128, 160), q = c.getContext('2d'); const g = q.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, c1); g.addColorStop(1, c2); q.fillStyle = g; q.fillRect(0, 0, 128, 160); q.fillStyle = '#5a7a3a'; q.beginPath(); q.arc(64, 90, 30, 0, TAU); q.fill(); return c; })(), { wrap: false }), roughness: 0.6 })), scene, [x, 1.75, -1.375]);
  }
  // string lights across the top
  scene.add(makeStringLights(sagCurve(V3(-1.9, 2.45, -0.6), V3(1.9, 2.45, -0.6), 0.18), { count: 22, palette: magic ? 'multi' : 'warm', size: 0.022, seed: 12 }));
  scene.add(makeStringLights(sagCurve(V3(-1.9, 2.62, 0.4), V3(1.9, 2.62, 0.4), 0.22), { count: 20, palette: magic ? 'multi' : 'warm', size: 0.022, seed: 13 }));
  // table
  M(RBOX(2.6, 0.06, 0.95, 0.01), matStd(magic ? '#6a3a24' : '#4a2618', 0.4), scene, [0, 0.83, 0.12]);
  M(new THREE.BoxGeometry(2.6, 0.8, 0.9), matStd('#3a1c12', 0.6), scene, [0, 0.4, 0.12]);
  // food & service
  st.chafers = [-0.36, 0, 0.36].map((x, i) => { const c = makeChafer(['#e8a040', '#4a9a3a', '#d8602a'][i]); c.position.set(x, 0.86, -0.1); scene.add(c); return c; });
  const plates = makePlateStack(9, 0.12); plates.position.set(-0.58, 0.86, 0.2); scene.add(plates);
  const beans = makeDish('beans'); beans.position.set(-0.22, 0.86, 0.42); beans.rotation.y = 0.05; scene.add(beans); st.beans = beans;
  const cran = makeDish('cranberries'); cran.position.set(-0.72, 0.86, 0.45); scene.add(cran);
  const corn = makeDish('cornbread'); corn.position.set(0.36, 0.86, 0.4); scene.add(corn);
  const mac = makeDish('mac'); mac.position.set(0.82, 0.86, 0.33); scene.add(mac);
  const nap = makeDish('napkins'); nap.position.set(0.5, 0.86, 0.05); scene.add(nap);
  const caddy = makeDish('caddy'); caddy.position.set(0.72, 0.86, 0.02); scene.add(caddy);
  const platter = makePlatter(0.3, true); platter.position.set(-0.08, 0.86, 0.42); scene.add(platter); st.platter = platter;
  const turkey = makeTurkey(1.05, magic); scene.add(turkey); st.turkey = turkey;
  const ladle = new THREE.Group(); M(CYL(8), MAT.chrome, ladle, [0, 0.16, 0], null, [0.008, 0.32, 0.008]); M(SPH(12), MAT.chrome, ladle, [0, 0, 0], null, [0.04, 0.025, 0.04]); scene.add(ladle); st.ladle = ladle;
  // the trio
  const pw = makeCast('purpleWoman'), bg = makeCast('beretGuy'), cg_ = makeCast('cardiganGuy');
  scene.add(pw.root, bg.root, cg_.root);
  Object.assign(st, { pw, bg, cg: cg_ });
  const plateM = MAT.porcelain;
  st.pwPlate = M(CYL(28), plateM, pw.arms[1].wrist, [0.02, -0.12, 0.08], [0.2, 0, 1.4], [0.11, 0.01, 0.11]);
  st.bgPlate = M(CYL(28), plateM, bg.arms[0].wrist, [0, -0.12, 0.08], [0.2, 0, -1.4], [0.11, 0.01, 0.11]);
  const broc = makeBroccoli(1.6); bg.arms[0].wrist.add(broc); broc.position.set(0.04, -0.11, 0.07); st.broc = broc;
  st.cgPlate = M(CYL(28), plateM, cg_.arms[1].wrist, [0.02, -0.12, 0.08], [0.2, 0, 1.4], [0.11, 0.01, 0.11]);
  const orange = new THREE.Group(); M(SPH(12), matStd('#f08a20', 0.5), orange, [0, 0, 0], null, [0.05, 0.06, 0.02]); M(SPH(10), matStd('#f08a20', 0.5), orange, [0, 0.07, 0], null, 0.03);
  pw.arms[1].wrist.add(orange); orange.position.set(0.03, -0.12, 0.1); st.orange = orange;
  const mouthBroc = makeBroccoli(1.2); bg.head.add(mouthBroc); mouthBroc.position.set(0.0, -0.09, 0.16); mouthBroc.rotation.set(1.4, 0, 0); st.mouthBroc = mouthBroc;
  const fork = new THREE.Group(); M(RBOX(0.012, 0.2, 0.004, 0.002), MAT.chrome, fork); M(RBOX(0.03, 0.05, 0.004, 0.002), MAT.chrome, fork, [0, 0.12, 0]);
  const knife = new THREE.Group(); M(RBOX(0.014, 0.12, 0.006, 0.002), MAT.chrome, knife); M(RBOX(0.025, 0.14, 0.003, 0.002), MAT.chrome, knife, [0, 0.13, 0]);
  bg.arms[0].wrist.add(fork); fork.position.set(0.0, -0.12, 0.05); bg.arms[1].wrist.add(knife); knife.position.set(0.0, -0.12, 0.05);
  st.fork = fork; st.knife = knife;
  // cans for shot 15
  st.cans = [makeCan('cran', 1.2), makeCan('cran', 1.2), makeCan('silver', 1.2)];
  pw.arms[0].wrist.add(st.cans[0]); bg.arms[1].wrist.add(st.cans[1]); cg_.arms[0].wrist.add(st.cans[2]);
  st.cans.forEach((c) => { c.position.set(0, -0.2, 0.05); });
  // steam / smoke
  st.smoke = makeSmoke(22, { color: '#8a8480', opacity: 0.55 }); scene.add(st.smoke);
  if (magic) st.snow = makeSnow(300, [-1.2, 0.9, -1.9, 1.3, 2.4, -1.5], { size: 10 });
  if (st.snow) scene.add(st.snow);
  // light
  scene.add(new THREE.HemisphereLight(magic ? '#ffffff' : '#ffc890', magic ? '#806a60' : '#3a1408', magic ? 1.1 : 0.45));
  const key = new THREE.SpotLight(magic ? '#fff4e8' : '#ffd0a0', magic ? 22 : 11, 10, 0.7, 0.6, 1.4); key.position.set(0.6, 3.0, 2.8); key.target.position.set(0, 1.0, -0.2);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const back = new THREE.PointLight(magic ? '#e8f0ff' : '#ffa060', magic ? 6 : 3.5, 5, 1.5); back.position.set(0, 2.2, -1.0); scene.add(back);
  const winL = new THREE.PointLight('#8a90ff', magic ? 2 : 1.2, 3, 1.5); winL.position.set(-0.6, 1.5, -1.0); scene.add(winL);
  return st;
}
STAGES.buffet = () => buildBuffet(false);
STAGES.buffetMagic = () => buildBuffet(true);

function buffetCam(st, lt) {
  st.camera.position.set(0.02, 1.36, 2.65); st.camera.lookAt(0.02, 1.16, -0.2); st.camera.setFocalLength(36);
}
function shot5(ctx) {
  const st = ctx.stage, t = ctx.t, la = ctx.lta, lt = ctx.lt, ta = ctx.ta;
  buffetCam(st, lt);
  const hit = 7.875;                       // the drone rips through (audio hit)
  const k = inv(hit, hit + 0.25, ta);    // impact progress
  const after = smooth(hit, hit + 0.3, ta);
  st.cans.forEach((c) => (c.visible = false));
  // turkey arc: from off-left, flips across, lands on the platter (~8.75)
  const tf = inv(hit - 0.05, 8.75, t);
  const tp = V3(lerp(-1.6, -0.08, ease.out(tf)), 0.95 + Math.sin(tf * PI) * 0.35, lerp(0.25, 0.42, tf));
  st.turkey.position.copy(tp);
  st.turkey.rotation.set(lerp(0, TAU * 0.9, ease.out(tf)) + (tf >= 1 ? 0 : 0), 0.3, lerp(0.8, 0, tf));
  if (tf >= 1) { st.turkey.position.set(-0.08, 0.89 + 0.02 * Math.max(0, springImpulse(t, 8.75, 3, 6)), 0.42); st.turkey.rotation.set(0, 0.3, 0); }
  st.turkey.visible = t > hit - 0.05;
  // ladle flies up and right
  const lf = inv(hit + 0.05, hit + 0.9, t);
  st.ladle.visible = t < hit + 0.9;
  st.ladle.position.set(lerp(0.0, 0.9, lf), 1.05 + Math.sin(lf * PI) * 0.5, lerp(-0.1, 0.1, lf));
  st.ladle.rotation.set(0.3, 0, lerp(-1.2, 3.5, lf) - (t < hit ? 0 : 0));
  // trio poses
  const pw = st.pw, bg = st.bg, cgp = st.cg;
  pw.root.position.set(-0.78, 0, -0.55); pw.root.rotation.y = 0.18;
  bg.root.position.set(0.0, 0, -0.62);
  cgp.root.position.set(0.76, 0, -0.55); cgp.root.rotation.y = -0.2;
  const grin = smooth(8.85, 9.1, ta);
  pw.setPose(pose(POSE_STAND, {
    spine: [0.02, 0, 0], head: [0.05 + 0.1 * after, lerp(0.25, -0.05, after), lerp(0.05, -0.15, after)],
    rSh: [lerp(-0.5, -1.3, after), 0, 0.25], rEl: [lerp(-1.3, -1.9, after), 0, 0.2], lSh: [lerp(-0.6, -1.2, after), 0, 0.15], lEl: [lerp(-1.4, -1.8, after), 0, 0], lWr: [0, 0, 0],
    handL: [0.4, 0.1, 0.3], handR: [0.4, 0.1, 0.3], look: [lerp(0.25, 0.05, after), lerp(0.0, -0.25, after)], lid: lerp(0.3, 0.1, after), blink: blinkAt(ta, 1, 2.2) * (1 - after),
    browUp: [lerp(0.2, 0.7, after), lerp(0.2, 0.7, after)], mouth: { open: 0.05 * after, smile: lerp(0.25, -0.2, after), pucker: after * 0.6 },
  }));
  st.orange.visible = after > 0.5;
  bg.setPose(pose(POSE_STAND, {
    spine: [0.12 * (1 - after), 0, 0], head: [lerp(0.2, -0.05, after) - grin * 0.05, lerp(-0.1, 0.0, after), 0],
    rSh: [lerp(-0.8, -1.1, grin), 0, lerp(0.15, 0.35, grin)], rEl: [lerp(-1.4, -1.9, grin), 0, 0], lSh: [lerp(-0.9, -1.1, grin), 0, lerp(0.25, 0.35, grin)], lEl: [lerp(-1.2, -1.9, grin), 0, 0],
    handL: [lerp(0.4, 0.8, grin), 0.1, 0.4], handR: [lerp(0.5, 0.8, grin), 0.1, 0.4],
    look: [lerp(0.0, 0.0, after), lerp(-0.4, 0.0, after)], lid: lerp(0.5, 0.0, after) + grin * 0.3, blink: blinkAt(ta, 2, 2.5) * (1 - after),
    browUp: [after * 0.9 - grin * 0.4, after * 0.9 - grin * 0.4], mouth: { open: lerp(0.0, 0.35, after) * (1 - grin) + grin * 0.25, smile: lerp(0.2, -0.1, after) + grin * 1.0, teethU: 1, wide: 1 + grin * 0.1 },
  }));
  st.bgPlate.visible = st.broc.visible = after < 0.5;
  st.mouthBroc.visible = after >= 0.5 && grin < 0.5;
  st.fork.visible = st.knife.visible = grin > 0.5;
  cgp.setPose(pose(POSE_STAND, {
    spine: [lerp(0.05, -0.2, after), 0, 0], head: [lerp(0.08, -0.12, after), lerp(-0.15, 0.1, after), 0],
    rSh: [lerp(-0.4, -0.9, after), 0, lerp(0.2, 0.3, after)], rEl: [lerp(-1.4, -2.3, after), 0, 0], lSh: [lerp(-0.6, -2.4, after), 0, lerp(0.15, 0.7, after)], lEl: [lerp(-1.4, -0.9, after), 0, 0],
    handR: [0.3, 0.1, 0.3], handL: [lerp(0.3, 0.0, after), lerp(0.1, 0.5, after), 0.2], look: [lerp(-0.1, 0.0, after), 0], lid: lerp(0.45, -0.4, after), blink: blinkAt(ta, 3, 2.9) * (1 - after),
    browUp: [after * 1.0, after * 1.0], mouth: { open: lerp(0.0, 0.85, after), smile: lerp(0.1, -0.3, after), wide: lerp(0.9, 0.7, after), pucker: after * 0.3 },
  }));
  st.cgPlate.visible = after < 0.5;
  // chafing-dish sterno flicker
  st.chafers.forEach((c, i) => { c.userData.flame.scale.set(1, 0.85 + 0.2 * Math.abs(Math.sin(t * 13 + i)), 1); });
  // steam trail behind turkey + the big rolling cloud (8.5 - 9.8)
  const puffs = st.smoke.userData.puffs;
  puffs.forEach((p, i) => {
    const sd = p.userData.seed;
    const birth = i < 8 ? hit + i * 0.06 : 8.45 + (i - 8) * 0.05;
    const age = t - birth;
    p.visible = age > 0 && age < 2.2;
    if (!p.visible) return;
    let pos;
    if (i < 8) { const ft = inv(hit - 0.05, 8.75, birth); pos = V3(lerp(-1.6, -0.08, ease.out(ft)), 1.0 + Math.sin(ft * PI) * 0.3 + age * 0.15, 0.3); }
    else { pos = V3(lerp(1.4, -0.6, inv(8.45, 9.9, t)) + ((sd % 10) / 10 - 0.5) * 0.9, 1.0 + ((sd % 7) / 7) * 0.45 + age * 0.08, 0.15 + ((sd % 5) / 5) * 0.4); }
    p.position.copy(pos);
    p.quaternion.copy(st.camera.quaternion); p.rotateZ(p.userData.rot * age);
    const sz = 0.25 + age * 0.35; p.scale.set(sz, sz, sz);
    p.material.opacity = 0.55 * smooth(0, 0.2, age) * (1 - smooth(1.4, 2.2, age));
  });
  return { focus: 2.9, blur: 7, maxCoc: 24, exposure: 1.02, bloom: 0.7, bloomThreshold: 0.85, rim: '#ffb070', rimAmt: 0.8, gain: [1.06, 0.96, 0.9], saturation: 1.05 };
}
function shot15(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta;
  buffetCam(st, ctx.lt);
  st.turkey.visible = true; st.turkey.position.set(-0.08, 0.89, 0.42); st.turkey.rotation.set(0, 0.3, 0);
  st.ladle.visible = false; st.orange.visible = false; st.mouthBroc.visible = false; st.fork.visible = st.knife.visible = false;
  st.bgPlate.visible = st.broc.visible = false; st.pwPlate.visible = false; st.cgPlate.visible = false;
  st.smoke.visible = false;
  st.snow.userData.update(t);
  st.cans.forEach((c) => (c.visible = true));
  const pw = st.pw, bg = st.bg, cgp = st.cg;
  pw.root.position.set(-0.78, 0, -0.55); pw.root.rotation.y = 0.15;
  cgp.root.position.set(0.76, 0, -0.55); cgp.root.rotation.y = -0.15;
  const lean = ease.io(inv(22.75, 23.05, ta)) * (1 - ease.io(inv(23.4, 23.8, ta)));
  const drink = ease.io(inv(23.85, 24.15, ta));
  bg.root.position.set(0.05 + lean * 0.12, 0, -0.62 + lean * 0.45);
  const canUp = (d) => ({ sh: [lerp(-0.9, -1.4, d), 0, lerp(0.2, 0.5, d)], el: [lerp(-1.5, -2.2, d), 0, lerp(0, 0.4, d)] });
  const pwc = canUp(drink);
  pw.setPose(pose(POSE_STAND, {
    head: [lerp(0.05, -0.25, drink), 0.2 * (1 - drink), 0], rSh: [-0.8, 0, 0.2], rEl: [-1.6, 0, 0.3], lSh: pwc.sh, lEl: pwc.el,
    handL: [0.75, 0.05, 0.6], handR: [0.6, 0.05, 0.5], look: [0.3 * (1 - drink), 0.1], lid: 0.0, browUp: [0.6, 0.6], blink: blinkAt(ta, 4, 2.4) * (1 - drink),
    mouth: { open: 0.05, smile: 0.1, pucker: drink * 0.8 },
  }));
  bg.setPose(pose(POSE_STAND, {
    spine: [0.35 * lean, 0, 0], head: [lerp(0.0, -0.3, drink) - lean * 0.2, -0.1 * lean, 0.1 * lean],
    rSh: [lerp(-0.6, -2.3, lean) * (1 - drink) + drink * -1.5, 0, lerp(0.2, 0.5, lean)], rEl: [lerp(-1.2, -0.6, lean) * (1 - drink) + drink * -2.2, 0, 0.3 * drink],
    lSh: [-0.3, 0, 0.2], lEl: [-0.5, 0, 0], handR: [0.75, 0.05, 0.6],
    look: [0, 0.05], lid: -0.1 + 0.4 * drink, browUp: [0.5, 0.6], blink: blinkAt(ta, 5, 2.8) * (1 - lean),
    mouth: { open: lerp(0.3, 0.05, drink), smile: lerp(1.0, 0.2, drink), wide: 1.1, teethU: 1, teethL: 0.7, pucker: drink * 0.7 },
  }));
  const cgc = canUp(drink * 0.9);
  cgp.setPose(pose(POSE_STAND, {
    head: [lerp(0.05, -0.2, drink), -0.2 * (1 - drink), 0], rSh: cgc.sh, rEl: cgc.el, lSh: [-0.9, 0, 0.3], lEl: [-1.8, 0, 0.3],
    handR: [0.75, 0.05, 0.6], handL: [0.5, 0.1, 0.5], look: [-0.25 * (1 - drink), 0.1], lid: -0.15, browUp: [0.8, 0.8], blink: blinkAt(ta, 6, 2.6),
    mouth: { open: 0.15 * (1 - drink), smile: 0.2, pucker: drink * 0.8, wide: 0.8 },
  }));
  return { focus: 2.9, blur: 6, maxCoc: 22, exposure: 1.0, bloom: 0.55, bloomThreshold: 1.0, rim: '#ffffff', rimAmt: 0.6, gain: [1.0, 1.0, 1.0], saturation: 1.12, contrast: 1.05 };
}
SHOTS.push({ n: 5, name: 'Buffet disaster', f0: 172, f1: 236, stage: 'buffet', update: shot5, mb: 3 });
SHOTS.push({ n: 15, name: 'Buffet, fixed', f0: 542, f1: 590, stage: 'buffetMagic', update: shot15 });
