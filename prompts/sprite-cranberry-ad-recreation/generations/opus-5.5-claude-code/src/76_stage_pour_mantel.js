// ============================================================================
//  STAGES: POUR macro (shot 16), MANTEL bright (shots 17 + 18 end card)
// ============================================================================
function makeHollyGlass(h = 0.15, r = 0.042) {
  const g = new THREE.Group();
  const glass = cm('glassTrans', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.16, specularIntensity: 1, clearcoat: 1, depthWrite: false })); // no transmission: three's transmission pass is not bit-deterministic on GPU
  const wall = new THREE.CylinderGeometry(r, r * 0.9, h, 40, 1, true); wall.translate(0, h / 2, 0);
  M(wall, glass, g, null, null, null, { noCast: true });
  M(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.012, 40), glass, g, [0, 0.006, 0], null, null, { noCast: true });
  M(new THREE.TorusGeometry(r, 0.0025, 6, 40), glass, g, [0, h, 0], [PI / 2, 0, 0], null, { noCast: true });
  const decal = cm('hollyDecal', () => { const m = new THREE.MeshStandardMaterial({ map: tHolly(), transparent: true, alphaTest: 0.35, roughness: 0.3 }); m.map.wrapS = THREE.RepeatWrapping; m.map.repeat.set(2, 1); return m; });
  const dg = new THREE.CylinderGeometry(r * 1.004, r * 0.904, h * 0.62, 40, 1, true); dg.translate(0, h * 0.5, 0);
  M(dg, decal, g, null, null, null, { noCast: true });
  // liquid (scaled by level) + ice
  const liq = M(new THREE.CylinderGeometry(r * 0.9, r * 0.86, 1, 32), cm('soda', () => new THREE.MeshPhysicalMaterial({ color: '#f07a8c', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.72, depthWrite: false, emissive: C('#7a1a2c'), emissiveIntensity: 0.45 })), g, [0, 0.012, 0], null, [1, 0.001, 1], { noCast: true });
  const ice = [];
  const rr = RNG(h * 1000);
  for (let i = 0; i < 4; i++) ice.push(M(RBOX(0.026, 0.026, 0.026, 0.005), cm('ice', () => new THREE.MeshPhysicalMaterial({ color: '#fff4f6', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.6, emissive: C('#ffffff'), emissiveIntensity: 0.15 })), g, [rr.range(-0.015, 0.015), 0.025 + i * 0.024, rr.range(-0.015, 0.015)], [rr() * 3, rr() * 3, rr() * 3], null, { noCast: true }));
  g.userData = { liq, ice, h, setLevel(l) { liq.scale.y = Math.max(0.001, l * h * 0.85); liq.position.y = 0.012 + liq.scale.y / 2; ice.forEach((c, i) => { c.position.y = Math.max(0.025 + i * 0.012, Math.min(liq.scale.y + 0.006 - i * 0.004, 0.025 + i * 0.028)); }); } };
  g.userData.setLevel(0);
  return g;
}

STAGES.pour = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.01, 30), clearColor: 0xf0ece6 };
  scene.background = C('#cfc3b6');
  M(new THREE.PlaneGeometry(8, 4), matStd('#d6cabd', 0.9), scene, [0, 1.5, -1.6]);
  // blurred background: mini hoop, TV and lights
  const hoop = makeHoop(1.0); hoop.position.set(0.55, -0.1, -0.85); scene.add(hoop);
  const tv = makeTV(1.6, 0.9, 'game'); tv.position.set(-0.2, 1.75, -1.5); scene.add(tv);
  scene.add(makeStringLights(sagCurve(V3(-1.5, 1.55, -1.2), V3(1.5, 1.55, -1.2), 0.12), { count: 22, palette: 'multi', size: 0.03, seed: 71 }));
  // mantel corner (foreground top-left) with knit garland + stocking
  M(RBOX(1.4, 0.07, 0.34, 0.015), matStd('#f6efe2', 0.55), scene, [-0.82, 1.12, 0.05]);
  const gar = makeGarland(1.3, { fronds: 40, berries: 30, cones: 2, depth: 0.2, seed: 33, color: '#5aa83a' }); gar.position.set(-0.82, 1.16, 0.16); scene.add(gar);
  const sto = makeStocking(1, 0.9); sto.position.set(-0.24, 1.06, 0.2); sto.rotation.y = 0.2; scene.add(sto);
  for (let i = 0; i < 3; i++) M(SPH(16), matKnit(tPlainKnit('pomR', '#a82632'), { key: 'pomR', rim: 2 }), scene, [-0.42 + i * 0.08, 1.2, 0.18], null, 0.035);
  // side table with glasses
  M(RBOX(0.6, 0.04, 0.4, 0.01), matStd('#5a3424', 0.35), scene, [0.12, 0.88, 0.05]);
  st.g1 = makeHollyGlass(); st.g1.position.set(0.04, 0.9, 0.12); scene.add(st.g1);
  st.g2 = makeHollyGlass(); st.g2.position.set(0.17, 0.9, 0.06); scene.add(st.g2); st.g2.userData.setLevel(0.85);
  // pouring can and stream
  st.can = makeCan('cran', 1.55); scene.add(st.can);
  st.stream = M(CYL(12), cm('stream', () => new THREE.MeshPhysicalMaterial({ color: '#f58a9a', roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.85, emissive: C('#8a2a3a'), emissiveIntensity: 0.6 })), scene, [0, 0, 0], null, [0.005, 1, 0.005], { noCast: true });
  st.bub = makeSparkles(40, { size: 10, seed: 17, color: [2.5, 2.5, 2.8] }); scene.add(st.bub);
  // hand + sleeve (lifts the glass)
  const skin = matClay('#5a3220', { key: 'skin#5a3220' });
  const arm = new THREE.Group(); scene.add(arm); st.arm = arm;
  M(CAPS(0.04, 0.3, 14), matKnit(tHeroHoodie(), { key: 'heroKnit' }), arm, [0, 0.2, 0]); // sleeve above the wrist; fingers hang along -y
  const h = makeHand(skin, 1, 0.8); arm.add(h.group); h.group.position.set(0, 0, 0); st.hand = h;
  scene.add(new THREE.HemisphereLight('#fff6ec', '#a07a5a', 0.55));
  const key = new THREE.SpotLight('#fff0e0', 5, 6, 0.7, 0.7, 1.5); key.position.set(-0.8, 2.0, 1.4); key.target.position.set(0.1, 0.95, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; scene.add(key, key.target);
  const back = new THREE.PointLight('#fff0e0', 3, 3, 1.5); back.position.set(0.3, 1.4, -0.5); scene.add(back);
  return st;
};
function shot16(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta;
  // low, close macro: camera trucks right past the mantel corner and settles on the glasses
  const tr = ease.out(inv(24.58, 25.0, t));
  st.camera.position.set(lerp(-0.08, 0.05, tr), 0.955, lerp(0.56, 0.5, tr)); st.camera.lookAt(lerp(0.0, 0.08, tr), 1.015, 0.1); st.camera.setFocalLength(30);
  // pour: can enters from above, tips, pours into g1, then leaves
  const pin = ease.out(inv(24.95, 25.12, t)), pout = ease.in(inv(25.6, 25.75, t));
  const mouth = V3(0.052, 1.085, 0.13);
  const cr = 2.2, s = 1.55, L = CAN_H * s;
  st.can.rotation.set(0.12, 0, cr);
  st.can.position.set(mouth.x + Math.sin(cr) * L, mouth.y - Math.cos(cr) * L + (1 - pin) * 0.3 + pout * 0.35, mouth.z);
  st.can.visible = t > 24.9 && t < 25.8;
  st.can.updateMatrixWorld(true);
  const mw = st.can.localToWorld(V3(0, CAN_H * s, 0.006 * s));
  const pourOn = t > 25.08 && t < 25.66;
  const level = ease.out(inv(25.08, 25.6, t)) * 0.85;
  st.g1.userData.setLevel(level);
  st.stream.visible = pourOn;
  if (pourOn) { const top = mw.y - 0.004, bot = 0.9 + 0.012 + level * 0.15 * 0.85; st.stream.position.set(mw.x + 0.0015 * Math.sin(t * 40), (top + bot) / 2, mw.z); st.stream.scale.set(0.0055, Math.max(0.01, top - bot), 0.0055); }
  // a hand comes in from behind-right and grips g1 from the back, then lifts it toward the lens
  const reach = ease.io(inv(25.55, 25.8, ta)), lift = ease.io(inv(25.8, 26.08, t));
  if (lift > 0) st.g1.position.set(0.04 - lift * 0.015, 0.9 + lift * 0.05, 0.12 + lift * 0.1);
  else st.g1.position.set(0.04, 0.9, 0.12);
  const gp = st.g1.position;
  st.arm.position.set(gp.x + lerp(0.26, 0.06, reach), gp.y + lerp(-0.12, 0.035, reach), gp.z + lerp(-0.04, -0.075, reach));
  st.arm.rotation.set(0.3, 0, -2.2 + (1 - reach) * 0.4);
  poseHand(st.hand, lerp(0.2, 0.7, reach), 0.05, 0.6);
  st.bub.userData.set((i) => { const g = i < 20 ? st.g1 : st.g2; const lv = i < 20 ? level : 0.85; const ph = (i * 0.37 + t * 0.6) % 1; return [g.position.x + Math.sin(i * 3.1) * 0.03, g.position.y + 0.015 + ph * lv * 0.12, g.position.z + Math.cos(i * 3.1) * 0.03]; });
  return { focus: lerp(0.42, 0.34, lift), blur: 16, maxCoc: 34, nearMul: 1.0, exposure: 1.0, bloom: 0.4, bloomThreshold: 1.0, rim: '#fff0e0', rimAmt: 0.6, gain: [1.02, 0.99, 0.97], saturation: 1.12, contrast: 1.08 };
}

// ---------------- MANTEL bright ----------------
STAGES.mantel = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.03, 60), clearColor: 0xf0ece6 };
  scene.background = C('#efe9e2');
  makeRoomShell(scene, { wall: '#efe9e2', backZ: -0.55, h: 3.1, ceiling: '#f6f2ec' });
  const fp = makeFireplace({ magic: true, wall: '#efe9e2' }); scene.add(fp); st.fp = fp;
  const fire = makeFire({ w: 0.62, h: 0.5, n: 6, seed: 5, intensity: 2.0 }); fire.position.copy(fp.userData.firePos).add(V3(0, 0.02, 0.05)); scene.add(fire); st.fire = fire;
  const gar = makeGarland(2.2, { fronds: 90, berries: 60, cones: 8, depth: 0.3, seed: 66, frondSize: 0.28 }); gar.position.set(0, 1.3, 0.12); scene.add(gar);
  [-0.66, -0.22, 0.22, 0.66].forEach((x, i) => { const s = makeStocking(i, 0.95); s.position.set(x, 1.19, 0.25); scene.add(s); });
  const tv = makeTV(2.0, 1.12, 'game'); tv.position.set(0.05, 2.05, -0.5); scene.add(tv);
  scene.add(makeStringLights(sagCurve(V3(-2.6, 2.95, -0.45), V3(-1.05, 2.95, -0.45), 0.18), { count: 12, palette: 'multi', size: 0.03, seed: 81 }));
  scene.add(makeStringLights(sagCurve(V3(1.15, 2.95, -0.45), V3(2.6, 2.95, -0.45), 0.18), { count: 12, palette: 'multi', size: 0.03, seed: 82 }));
  const hoop = makeHoop(1.05); hoop.position.set(1.55, 0, -0.35); scene.add(hoop);
  const tree = makeTree({ h: 2.3, r: 0.8, seed: 93, cards: 1600, bulbs: 80, ornaments: 'cans', nOrn: 50, star: 'silver' }); tree.position.set(-1.85, 0, 0.1); scene.add(tree);
  // family
  st.hero = makeCast('hero'); st.gma = makeCast('grandma');
  st.kid = makeCast('droneKid'); st.sis = makeCast('sister'); st.teen = makeCast('teen'); st.aunt = makeCast('auntie'); st.uncle = makeCast('uncleBald'); st.pw = makeCast('purpleWoman'); st.girl = makeCast('littleGirl');
  for (const k of ['hero', 'gma', 'kid', 'sis', 'teen', 'aunt', 'uncle', 'pw', 'girl']) scene.add(st[k].root);
  st.heroCan = makeCan('cran', 1.55); scene.add(st.heroCan);
  st.gmaCan = makeCan('cran', 1.4); scene.add(st.gmaCan);
  st.cans = ['silver', 'cran', 'green', 'cran'].map((k) => { const c = makeCan(k, 1.4); scene.add(c); return c; });
  const ball = makeBasketball(0.12); scene.add(ball); st.ball = ball;
  st.drone = makeDrone(1.0); scene.add(st.drone.group);
  st.droneLight = new THREE.PointLight('#4aa8ff', 0, 2.0, 2); scene.add(st.droneLight);
  // foreground: red sofa back + silhouetted heads
  const sofa = makeSofa(3.4, '#8e1a1e', { seats: 3, armH: 0.7, backH: 1.0 }); sofa.position.set(0, 0, 3.1); sofa.rotation.y = PI; scene.add(sofa);
  st.fgHeads = [];
  const dark = matClay('#2a1a12', { key: 'fgHead' });
  for (const [x, y, s] of [[-0.95, 1.12, 0.17], [0.05, 1.16, 0.18], [1.05, 1.1, 0.16]]) {
    const g = G(scene, [x, y, 2.85]); M(SPH(24), dark, g, null, null, [s, s * 1.12, s]); M(CAPS(s * 1.3, s * 1.2, 12), matStd('#2a1c18', 0.8), g, [0, -s * 1.7, 0.02], [0, 0, PI / 2]);
    st.fgHeads.push(g);
  }
  scene.add(new THREE.HemisphereLight('#fff6ec', '#a07a5a', 0.55));
  const key = new THREE.SpotLight('#fff0e0', 10, 14, 0.8, 0.7, 1.5); key.position.set(-1.8, 3.0, 3.6); key.target.position.set(0, 1.2, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const fill = new THREE.PointLight('#ffe0c0', 3, 8, 1.2); fill.position.set(2.0, 1.8, 2.0); scene.add(fill);
  st.fireL = new THREE.PointLight('#ff8a3a', 1.5, 3.5, 2); st.fireL.position.set(0, 0.45, 0.4); scene.add(st.fireL);
  return st;
};
function posePeople(st, t, ta) {
  // guest stands at the mantel with his can; at the kiss beat he leans down to Grandma
  const H = st.hero;
  const kiss = ease.io(inv(26.55, 26.9, ta)) * (1 - ease.io(inv(27.45, 27.85, ta)));
  H.root.position.set(0.18, 0, 0.5); H.root.rotation.set(0, -0.3, 0);
  H.setPose(pose(POSE_STAND, {
    spine: [0.05 + 0.15 * kiss, 0, 0.28 * kiss], chest: [0.05 * kiss, 0, 0.12 * kiss], neck: [0.1 * kiss, -0.15 * kiss, 0.05 * kiss],
    head: [0.05, -0.15 - 0.35 * kiss, -0.18 * kiss + 0.05 * Math.sin(ta * 3)],
    rSh: [lerp(0.08, 0.25, kiss), 0, 0.22], rEl: [-0.35, 0, 0], handR: [0.4, 0.1, 0.3],
    lSh: [-0.75, 0, 0.25], lEl: [-1.45, 0, 0], lWr: [0.15, 0, 0], handL: [1.0, 0, 0.6],
    look: [lerp(0.15, -0.1, kiss), lerp(0.05, -0.15, kiss)], lid: lerp(0.25, 0.55, kiss), blink: blinkAt(ta, 2, 2.4) * (1 - kiss), browUp: [0.45 + 0.3 * kiss, 0.35 + 0.3 * kiss],
    mouth: { open: 0.12 + 0.2 * kiss, smile: 0.85, wide: 1.15, teethU: 0.9, teethL: 0.5 },
  }));
  canInHand(H, st.heroCan, 1, [0.0, -0.1, 0.05], [0, 0, 0]); st.heroCan.rotation.set(0, 0.2, 0.1);
  // Grandma: steps in on tiptoe and kisses his cheek
  const G_ = st.gma;
  G_.root.position.set(lerp(-0.62, -0.38, kiss), 0.04 * kiss, lerp(0.72, 0.62, kiss)); G_.root.rotation.y = lerp(0.45, 0.85, kiss);
  G_.setPose(pose(POSE_STAND, {
    spine: [lerp(0.02, -0.12, kiss), 0, lerp(0, -0.12, kiss)], neck: [lerp(0.0, -0.2, kiss), 0, 0], head: [lerp(0.0, -0.25, kiss), lerp(-0.2, 0.15, kiss), lerp(0.08, -0.1, kiss)],
    rSh: [-0.7, 0, 0.25], rEl: [-1.2, 0, 0], handR: [1.0, 0, 0.6], lSh: [lerp(-0.3, -1.2, kiss), 0, 0.2], lEl: [lerp(-0.8, -0.6, kiss), 0, 0], handL: [0.5, 0.1, 0.4],
    lAnk: [0.5 * kiss, 0, 0], rAnk: [0.5 * kiss, 0, 0],
    look: [lerp(-0.35, 0.3, kiss), lerp(0.2, 0.3, kiss)], lid: lerp(0.25, 1.1, kiss), blink: blinkAt(ta, 6, 2.9) * (1 - kiss),
    browUp: [lerp(0.3, 0.6, kiss), lerp(0.3, 0.6, kiss)], mouth: { open: 0.05, smile: lerp(0.75, 0.2, kiss), pucker: kiss * 0.9, wide: 0.9 },
  }));
  canInHand(G_, st.gmaCan, 0, [0.0, -0.1, 0.05], [0, 0, 0]); st.gmaCan.rotation.set(0, 0, 0.1);
  // the rest of the family (wide only)
  const fam = [
    [st.pw, [-1.3, 0, 1.4], 0.45, 'stand', 1],
    [st.kid, [1.3, 1.1, 0.2], -0.5, 'sit', 2],
    [st.sis, [1.25, 0, 1.35], -0.5, 'stand', 3],
    [st.teen, [0.95, 0, 0.75], -0.35, 'stand', 4],
    [st.aunt, [1.62, 0, 0.95], -0.6, 'stand', 5],
    [st.uncle, [1.95, 0, 0.35], -0.6, 'stand', 6],
    [st.girl, [-0.75, 0, 1.65], 0.35, 'stand', 7],
  ];
  fam.forEach(([P, p, ry, kind, sd]) => {
    P.root.position.set(p[0], p[1], p[2]); P.root.rotation.set(0, ry, 0);
    const bob = Math.sin(ta * 5 + sd) * 0.04;
    P.setPose(pose(kind === 'sit' ? POSE_SIT : POSE_STAND, {
      spine: [0.03, 0, bob], head: [0.05 + bob, -ry * 0.5 + Math.sin(ta * 2 + sd) * 0.1, 0],
      rSh: [-0.8, 0, 0.2], rEl: [-1.3, 0, 0], handR: [1.0, 0, 0.6], lSh: [0.1 + bob, 0, 0.25], lEl: [-0.4, 0, 0],
      look: [-ry * 0.5, 0.1], lid: 0.25, blink: blinkAt(ta, sd, 2.5 + sd * 0.1),
      mouth: { open: 0.12 + talk(ta, sd, 6) * 0.4, smile: 0.7, wide: 1.0, teethU: 0.6 },
    }));
  });
  [st.pw, st.sis, st.teen, st.girl].forEach((P, i) => canInHand(P, st.cans[i], 0, [0.0, -0.1, 0.05], [0, 0, 0]));
  st.cans.forEach((c) => c.rotation.set(0, 0, 0.1));
  st.uncle.root.updateMatrixWorld(true); const bp = V3(); st.uncle.arms[1].wrist.localToWorld(bp.set(0, -0.15, 0.08)); st.ball.position.copy(bp);
  st.fireL.intensity = 1.5 * flicker(t, 3);
}
function shot17(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta, lt = ctx.lt;
  posePeople(st, t, ta);
  ['kid', 'sis', 'teen', 'aunt', 'uncle', 'pw', 'girl'].forEach((k) => (st[k].root.visible = false));
  st.cans.forEach((c) => (c.visible = false)); st.ball.visible = false; st.fgHeads.forEach((h) => (h.visible = false));
  st.camera.position.set(-0.15 - lt * 0.04, 1.5, 3.0 - lt * 0.06); st.camera.lookAt(-0.12, 1.45, 0.5); st.camera.setFocalLength(35);
  const dr = st.drone; dr.group.position.set(-0.85, 2.55 + 0.02 * Math.sin(t * 5), 0.35); dr.group.rotation.y = 0.3;
  updateDrone(dr, t, { spin: true, swing: 0.15 * Math.sin(t * 3), swingZ: 0.1 * Math.cos(t * 2.4) });
  st.droneLight.position.copy(dr.group.position); st.droneLight.intensity = 0.8;
  return { focus: 2.5, blur: 6, maxCoc: 18, exposure: 1.0, bloom: 0.65, bloomThreshold: 0.88, rim: '#fff0e0', rimAmt: 0.7, gain: [1.02, 0.99, 0.97], saturation: 1.08, contrast: 1.04 };
}
function shot18(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta;
  posePeople(st, t, ta);
  ['kid', 'sis', 'teen', 'aunt', 'uncle', 'pw', 'girl'].forEach((k) => (st[k].root.visible = true));
  st.cans.forEach((c) => (c.visible = true)); st.ball.visible = true; st.fgHeads.forEach((h) => (h.visible = true));
  const pb = ease.io(inv(27.17, 27.6, t)), drift = inv(27.6, 30, t);
  st.camera.position.set(lerp(-0.19, 0.02, pb), lerp(1.5, 1.35, pb), lerp(2.95, 5.2, pb) + drift * 0.12); st.camera.lookAt(lerp(-0.12, 0.0, pb), lerp(1.45, 1.25, pb), lerp(0.5, 0, pb)); st.camera.setFocalLength(lerp(35, 30, pb));
  // drone: hovers top-left, then whooshes toward the lens (28.7-29.05)
  const dr = st.drone, w = ease.in(inv(28.62, 29.05, t));
  dr.group.position.set(lerp(-0.85, -0.25, w), lerp(2.55, 1.55, w) + 0.02 * Math.sin(t * 5), lerp(0.35, 4.6, w)); dr.group.rotation.y = lerp(0.3, -0.6, w);
  dr.group.visible = t < 29.08;
  updateDrone(dr, t, { spin: true, swing: 0.15 * Math.sin(t * 3) + w * 0.6, swingZ: 0.1, tilt: [w * 0.4, 0, 0] });
  st.droneLight.position.copy(dr.group.position); st.droneLight.intensity = 0.8 + w * 4;
  // end card
  const logoIn = smooth(27.55, 27.9, t), grow = ease.io(inv(28.0, 28.55, t));
  const fadeOut = smooth(29.6, 30.0, t) * 0;
  return { focus: 4.6, blur: 7, maxCoc: 26, nearMul: 1.3, exposure: 1.15, autoExposure: false, bloom: 0.65, bloomThreshold: 0.88, rim: '#fff0e0', rimAmt: 0.7, gain: [1.02, 0.99, 0.97], saturation: 1.08, contrast: 1.04, overlay: logoIn, overlayScale: lerp(0.62, 1.0, grow), fade: fadeOut };
}
SHOTS.push({ n: 16, name: 'Pour macro', f0: 590, f1: 626, stage: 'pour', update: shot16 });
SHOTS.push({ n: 17, name: 'Mantel recline + kiss', f0: 626, f1: 652, stage: 'mantel', update: shot17 });
SHOTS.push({ n: 18, name: 'Pull-back end card', f0: 652, f1: 720, stage: 'mantel', update: shot18, mb: 6 });
