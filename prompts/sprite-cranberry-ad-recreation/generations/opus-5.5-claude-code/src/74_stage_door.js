// ============================================================================
//  STAGE: FRONT DOOR (shot 10 = close-up chug + line, shot 11 = wide star catch)
// ============================================================================
function tNightSnowy() {
  return ctex('nightSnowy', () => {
    const w = 512, h = 512, c = mkCanvas(w, h), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1e3a78'); g.addColorStop(0.55, '#4a72b8'); g.addColorStop(1, '#8fb0e0');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = RNG(77);
    // soft snowy tree silhouettes + porch glow
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(210,228,255,${r.range(0.05, 0.16)})`; const px = r() * w, py = h * r.range(0.45, 0.95), rr = r.range(30, 90); x.beginPath(); x.ellipse(px, py, rr, rr * 0.7, 0, 0, TAU); x.fill(); }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${r.range(0.15, 0.6)})`; x.beginPath(); x.arc(r() * w, r() * h, r.range(1, 4), 0, TAU); x.fill(); }
    return toTex(c);
  });
}
function makeOutside(scene, { z = -3.5, w = 9, h = 6, glow = 1.0 } = {}) {
  M(new THREE.PlaneGeometry(w, h), cm('nightBack', () => new THREE.MeshBasicMaterial({ map: tNightSnowy(), color: C('#ffffff').multiplyScalar(glow) })), scene, [0, h / 2 - 0.5, z], null, null, { noCast: true, noReceive: true });
  // snowy porch floor outside
  M(new THREE.PlaneGeometry(w, 4), matStd('#c8d8f0', 0.8), scene, [0, -0.01, z / 2], [-PI / 2, 0, 0]);
}
// wall with a hole for the door assembly
function makeDoorWall(scene, { color = '#efe9df', z = 0, holeW = 2.05, holeH = 3.05, h = 3.4, w = 9, mat = null } = {}) {
  const m = mat || matStd(color, 0.85);
  const side = (w - holeW) / 2;
  for (const sd of [-1, 1]) M(new THREE.PlaneGeometry(side, h), m, scene, [sd * (holeW / 2 + side / 2), h / 2, z]);
  M(new THREE.PlaneGeometry(holeW, h - holeH), m, scene, [0, holeH + (h - holeH) / 2, z]);
  return m;
}
function makeRibbonSet(scene, n, seed, { color = [2.6, 2.7, 3.0], width = 0.03 } = {}) {
  const r = RNG(seed), rib = [];
  for (let i = 0; i < n; i++) {
    const m = makeRibbon(120, { color, width: width * r.range(0.6, 1.3) }); scene.add(m);
    rib.push({ m, ph: r() * 10, a: r.range(0.6, 1.4), y: r.range(-0.5, 0.5), sp: r.range(0.7, 1.3), dir: r.sign() });
  }
  return rib;
}

// ---------------- close-up (honey wood, turning white with the magic) ----------------
STAGES.doorCU = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.03, 60), clearColor: 0x0a0a14 };
  scene.background = C('#1e3a78');
  makeOutside(scene, { z: -3.2, glow: 1.05 });
  const floorT = tWood('floor', { base: '#b07a44', dark: '#6a4020', planks: 10, vertical: false });
  M(new THREE.PlaneGeometry(9, 6), cm('floorMat', () => new THREE.MeshStandardMaterial({ map: floorT.map, normalMap: floorT.normalMap, roughness: 0.42 })), scene, [0, 0, 3], [-PI / 2, 0, 0]);
  const door = makeDoorway({ wood: '#d4a77a', doorColor: '#d4a77a', open: 1.1, oval: true, w: 1.0, h: 2.35 });
  door.position.set(0.05, 0, -0.35); scene.add(door); st.door = door;
  st.wall = makeDoorWall(scene, { color: '#d9b48a', z: -0.36, holeW: 2.05 });
  // red curtain at frame right edge
  const cur = M(cg('curtGeoCU', () => { const p = new THREE.PlaneGeometry(0.6, 3.2, 24, 2); const pos = p.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 30) * 0.04); p.computeVertexNormals(); return p; }),
    cm('curtRedCU', () => withRim(new THREE.MeshPhysicalMaterial({ map: tCurtain('#b8141e', 'redvelvet'), roughness: 0.8, sheen: 0.8, sheenColor: C('#ff8080'), side: THREE.DoubleSide }), 0.4)), scene, [1.55, 1.6, -0.2]);
  const hero = makeCast('hero'); scene.add(hero.root); st.hero = hero;
  const can = makeCan('cran', 1.55); scene.add(can); st.can = can;
  st.snow = makeSnow(500, [-1.6, 0.0, -3.0, 1.6, 3.2, -0.5], { size: 12 }); scene.add(st.snow);
  st.rib = makeRibbonSet(scene, 4, 101, { width: 0.025 });
  st.spark = makeSparkles(36, { size: 11, seed: 31 }); scene.add(st.spark);
  // lights: warm interior key from the camera side, cool rim from outdoors
  scene.add(new THREE.HemisphereLight('#ffe8d0', '#4a2a18', 0.55));
  const key = new THREE.SpotLight('#ffe2c0', 14, 9, 0.7, 0.6, 1.5); key.position.set(-1.2, 2.2, 2.4); key.target.position.set(0.1, 1.5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const fill = new THREE.PointLight('#ffb070', 1.5, 5, 1.5); fill.position.set(1.4, 1.2, 1.4); scene.add(fill);
  const rim1 = new THREE.SpotLight('#cfe0ff', 22, 7, 0.7, 0.5, 1.5); rim1.position.set(0.9, 2.6, -2.2); rim1.target.position.set(0.1, 1.5, 0.1); scene.add(rim1, rim1.target);
  const rim2 = new THREE.SpotLight('#cfe0ff', 16, 7, 0.7, 0.5, 1.5); rim2.position.set(-1.0, 2.4, -2.0); rim2.target.position.set(0.1, 1.5, 0.1); scene.add(rim2, rim2.target);
  const fireGlow = new THREE.PointLight('#ff7a2a', 1.2, 3, 2); fireGlow.position.set(-1.0, 0.3, 0.6); scene.add(fireGlow);
  return st;
};
// position the can in the hero's hand in world space (stable, art-directable orientation)
const _canTmp = new THREE.Vector3();
function canInHand(P, can, armIdx, off, rot) {
  P.root.updateMatrixWorld(true);
  _canTmp.set(off[0], off[1], off[2]);
  P.arms[armIdx].wrist.localToWorld(_canTmp);
  can.position.copy(_canTmp); can.rotation.set(rot[0], rot[1], rot[2]);
}
function ribbonsUpdate(st, t, center, radius, fade = 1, cam) {
  st.rib.forEach((R, i) => {
    const tt = t * R.sp + R.ph;
    R.m.userData.update((s) => {
      const a = s * TAU * 1.2 * R.a * R.dir + tt * 1.6;
      const rr = radius * (0.65 + 0.45 * Math.sin(s * 3 + R.ph));
      return V3(center.x + Math.cos(a) * rr * 1.3, center.y + R.y * radius + (s - 0.5) * radius * 1.4 + 0.12 * Math.sin(a * 2 + R.ph), center.z + Math.sin(a) * rr * 0.6);
    }, cam);
    const u = R.m.material.uniforms; u.uHead.value = clamp(((tt * 0.45) % 1.6)); u.uTail.value = clamp(u.uHead.value - 0.55); u.uAlpha.value = fade;
  });
}
function shot10(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta, lt = ctx.lt;
  const push = ease.io(inv(17.0, 18.25, t));
  st.camera.position.set(lerp(-0.12, -0.02, push), lerp(1.12, 1.2, push), lerp(1.78, 1.55, push));
  st.camera.lookAt(lerp(0.02, 0.08, push), lerp(1.62, 1.58, push), 0); st.camera.setFocalLength(30);
  const P = st.hero;
  P.root.position.set(0.18, 0, 0.12); P.root.rotation.y = -0.12;
  const lower = ease.io(inv(17.12, 17.42, ta)); // can comes down from the mouth
  const upright = ease.io(inv(17.38, 17.7, ta));
  const speak = inv(17.78, 18.25, ta);
  const turn = ease.io(inv(17.3, 17.65, ta));
  const op = speak > 0 && speak < 1 ? clamp(talk(ta, 4, 9) * 1.4) : 0;
  P.setPose(pose(POSE_STAND, {
    spine: [lerp(-0.12, 0.02, lower), 0, lerp(0.05, -0.04, turn)], chest: [lerp(-0.1, 0, lower), 0, 0],
    neck: [lerp(-0.35, 0.02, lower), 0, 0], head: [lerp(-0.25, 0.05, lower) + 0.04 * op, lerp(-0.25, 0.05, turn) - 0.03 * Math.sin(ta * 4) * speak, lerp(0.05, -0.08, turn)],
    rSh: [lerp(-2.3, -1.2, lower), 0, lerp(0.55, 0.62, lower)], rEl: [lerp(-1.9, -1.65, upright), 0, 0], rWr: [lerp(0.2, 0.25, upright), 0, 0],
    lSh: [0.12, 0, 0.32], lEl: [-0.3, 0, 0], handR: [1.0, 0.0, 0.6], handL: [0.4, 0.1, 0.3],
    look: [lerp(0.4, 0.05, turn), lerp(0.2, 0.05, turn)], lid: lerp(0.8, 0.22, lower), blink: blinkAt(ta, 7, 2.8) * turn,
    browUp: [lerp(0.2, 0.55, turn) + 0.2 * op, lerp(0.1, 0.35, turn) + 0.2 * op], browTilt: [0.2, -0.1],
    mouth: { open: lower < 0.5 ? 0.15 : op * 0.65 + 0.05, smile: lerp(0, 0.55, turn), wide: 1.05, teethU: 0.6, teethL: 0.35 },
  }));
  // can: tipped to the lips -> upright by the face
  const tip = lerp(2.1, 0.12, upright);
  canInHand(P, st.can, 0, [0.0, -0.1, 0.05], [0, 0, -tip * 0.5 + 0.05]);
  st.can.rotation.set(lerp(-0.6, 0.05, upright), lerp(0.4, -0.1, upright), lerp(-2.2, 0.08, upright));
  st.snow.userData.update(t, 0.3);
  // magic: frame turns white, ribbons swirl
  const magic = smooth(17.75, 18.2, ta);
  const wm = st.door.userData.woodMat;
  wm.color.setRGB(lerp(1, 0.55, magic), lerp(1, 0.55, magic), lerp(1, 0.55, magic)); wm.emissive.setRGB(0.62 * magic, 0.6 * magic, 0.57 * magic);
  st.wall.color.set('#d9b48a').lerp(C('#efe9df'), magic);
  ribbonsUpdate(st, t, V3(0.15, 1.3, -0.1), 0.6, 0.7 * smooth(17.2, 17.6, t), st.camera);
  st.spark.userData.set((i) => { const a = i * 2.4 + t * 0.6, r = 0.35 + (i % 7) * 0.12; return [0.15 + Math.cos(a) * r * 1.4, 0.7 + ((i * 0.137 + t * 0.05) % 1) * 1.8, 0.2 + Math.sin(a) * r * 0.5]; });
  st.spark.material.uniforms.uAlpha.value = smooth(17.2, 17.6, t);
  return { focus: 1.62, blur: 10, maxCoc: 26, exposure: 1.02, bloom: 0.7, bloomThreshold: 0.85, rim: '#dfe8ff', rimAmt: 1.3, gain: [1.0, 0.98, 1.0], saturation: 1.05, contrast: 1.04 };
}

// ---------------- wide (white door, star catch) ----------------
STAGES.doorWide = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.03, 60), clearColor: 0x0a0a14 };
  scene.background = C('#1e3a78');
  makeOutside(scene, { z: -3.2, glow: 0.8 });
  const floorT = tWood('floor', { base: '#b07a44', dark: '#6a4020', planks: 10, vertical: false });
  M(new THREE.PlaneGeometry(9, 7), cm('floorMat', () => new THREE.MeshStandardMaterial({ map: floorT.map, normalMap: floorT.normalMap, roughness: 0.42 })), scene, [0, 0, 3.15], [-PI / 2, 0, 0]);
  M(new THREE.PlaneGeometry(9, 7), matStd('#ece4d8', 0.9), scene, [0, 3.4, 3.15], [PI / 2, 0, 0]);
  const door = makeDoorway({ wood: '#f0ece6', doorColor: '#f0ece6', open: 1.0, oval: true, w: 1.0, h: 2.35 });
  door.position.set(0, 0, -0.35); scene.add(door); st.door = door;
  makeDoorWall(scene, { color: '#e8e0d4', z: -0.36, holeW: 2.05 });
  // windows with red curtains both sides
  for (const x of [-2.15, 2.05]) {
    const wdw = makeWindow(1.1, 1.75, { night: true, snow: true, curtain: '#b8141e', curtainKey: 'redvelvet', frame: '#f2ede6' });
    wdw.position.set(x, 1.55, -0.3); scene.add(wdw);
  }
  // string lights along the ceiling line
  scene.add(makeStringLights(sagCurve(V3(-3, 3.25, 0.2), V3(3, 3.25, 0.2), 0.15), { count: 34, palette: 'multi', size: 0.035, seed: 44 }));
  // presents by the door
  [[-0.9, 0.0, 0.25, 'diag', 0.34, 0.3], [-0.62, 0.0, 0.1, 'greenzig', 0.26, 0.24], [0.98, 0.0, 0.35, 'greenwhite', 0.3, 0.28], [1.25, 0.0, 0.18, 'snow', 0.34, 0.4], [1.12, 0.28, 0.2, 'greenzig', 0.22, 0.18]].forEach(([x, y, z, k, w_, h_]) => { const p = makePresent(w_, h_, w_ * 0.9, k, '#c81e2a'); p.position.set(x, y, z); scene.add(p); });
  // dining chair foreground-left, armchair right
  const chair = G(scene, [-1.6, 0, 1.9], [0, 0.5, 0]); const cw = matStd('#3a2418', 0.5);
  M(RBOX(0.5, 0.05, 0.48, 0.01), cw, chair, [0, 0.47, 0]);
  for (const [x, z] of [[-0.22, -0.21], [0.22, -0.21], [-0.22, 0.21], [0.22, 0.21]]) M(RBOX(0.04, 0.47, 0.04, 0.01), cw, chair, [x, 0.235, z]);
  for (const x of [-0.22, 0.22]) M(RBOX(0.04, 0.55, 0.04, 0.01), cw, chair, [x, 0.75, -0.21]);
  for (let k = 0; k < 4; k++) M(RBOX(0.44, 0.04, 0.03, 0.01), cw, chair, [0, 0.62 + k * 0.12, -0.21]);
  const arm = makeSofa(0.95, '#e6d0c0', { seats: 1, armH: 0.62, backH: 1.0 }); arm.position.set(1.75, 0, 1.6); arm.rotation.y = -0.9; scene.add(arm);
  // floor baubles
  ['red', 'green', 'redgold', 'gold', 'green', 'red'].forEach((k, i) => M(SPH(16), cm('baubM' + k, () => new THREE.MeshPhysicalMaterial({ map: tBauble(k), roughness: 0.12, metalness: 0.65, clearcoat: 1 })), scene, [[-1.0, 0.04, 1.2], [0.42, 0.04, 0.95], [-0.25, 0.04, 1.6], [1.05, 0.04, 1.0], [-1.3, 0.04, 0.7], [0.75, 0.04, 1.4]][i], null, 0.045));
  const toy = G(scene, [0.62, 0.04, 0.85], [0, 0.3, PI / 2]); M(new THREE.TorusGeometry(0.09, 0.035, 10, 24), cm('candyToyR', () => new THREE.MeshPhysicalMaterial({ map: tGift('stripes'), roughness: 0.8, sheen: 1 })), toy, null, [PI / 2, 0, 0]);
  const hero = makeCast('hero'); scene.add(hero.root); st.hero = hero;
  const can = makeCan('cran', 1.55); scene.add(can); st.can = can;
  const tree = makeTree({ h: 1.9, r: 0.62, seed: 81, cards: 1200, bulbs: 60, nOrn: 0, star: 'gold' }); scene.add(tree); st.tree = tree;
  const dog = makeBulldog(1.05); scene.add(dog.root); st.dog = dog;
  const cat = makeCat(1.1); scene.add(cat.root); st.cat = cat;
  st.snow = makeSnow(500, [-1.6, 0.0, -3.0, 1.6, 3.2, -0.5], { size: 10 }); scene.add(st.snow);
  st.indoorSnow = makeSnow(160, [-2.5, 0.0, -0.3, 2.5, 3.2, 2.0], { size: 8, seed: 9 }); scene.add(st.indoorSnow);
  st.rib = makeRibbonSet(scene, 3, 202, { width: 0.022 });
  st.spark = makeSparkles(40, { size: 11, seed: 41 }); scene.add(st.spark);
  scene.add(new THREE.HemisphereLight('#fff0e0', '#5a3a28', 0.75));
  const key = new THREE.SpotLight('#ffe8d0', 18, 12, 0.8, 0.6, 1.5); key.position.set(-1.5, 3.0, 3.2); key.target.position.set(0, 1.0, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const rim = new THREE.SpotLight('#cfe0ff', 20, 8, 0.8, 0.5, 1.5); rim.position.set(0, 2.8, -2.6); rim.target.position.set(0, 1.2, 0.2); scene.add(rim, rim.target);
  const warm = new THREE.PointLight('#ffb070', 2.5, 5, 1.5); warm.position.set(1.4, 1.3, 1.6); scene.add(warm);
  return st;
};
function shot11(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta, lt = ctx.lt;
  const pb = ease.out(inv(18.25, 19.5, t));
  st.camera.position.set(lerp(0.12, 0.24, pb), lerp(0.5, 0.55, pb), lerp(2.75, 3.1, pb));
  st.camera.lookAt(lerp(0.12, 0.2, pb), 1.2, 0); st.camera.setFocalLength(24);
  const P = st.hero;
  P.root.position.set(-0.08, 0, 0.12); P.root.rotation.y = 0.05;
  const flick = ease.out(inv(18.72, 18.92, ta)); // pushes tree upright + raises palm
  P.setPose(pose(POSE_STAND, {
    spine: [0.02, 0, lerp(-0.08, 0.04, flick)], head: [0.08, lerp(0.15, -0.1, flick), lerp(0.08, 0, flick)],
    rSh: [-1.2, 0, 0.62], rEl: [-1.65, 0, 0], rWr: [0.25, 0, 0], handR: [1.0, 0.0, 0.6],
    lSh: [lerp(-0.2, -2.8, flick), 0, lerp(1.25, 0.4, flick)], lEl: [lerp(-0.15, -0.5, flick), 0, 0], lWr: [lerp(0.2, -0.4, flick), 0, 0], handL: [lerp(0.8, 0.0, flick), lerp(0.1, 0.5, flick), 0.2],
    rHip: [0, 0, 0.06], lHip: [0, 0, 0.06],
    look: [lerp(0.3, -0.05, flick), 0.05], lid: 0.2, blink: blinkAt(ta, 3, 2.4), browUp: [0.4, 0.4],
    mouth: { open: 0.22, smile: 0.75, wide: 1.1, teethU: 0.85, teethL: 0.5 },
  }));
  canInHand(P, st.can, 0, [0.0, -0.1, 0.05], [0.05, -0.1, 0.08]);
  // tree tipped toward the hero, star held, then flicked back upright and out of frame right
  const T = st.tree;
  const up = ease.out(inv(18.72, 18.95, t));
  T.position.set(lerp(1.35, 1.75, up), 0.05, lerp(0.35, 0.2, up));
  T.rotation.set(0, 0, lerp(1.05, 0.0, up) + springImpulse(t, 18.95, 2.5, 3) * 0.08);
  T.visible = true;
  // dog sitting, looking up
  const dog = st.dog;
  dog.root.position.set(1.05, 0, 0.75); dog.root.rotation.y = -0.6;
  const land = smooth(19.38, 19.46, t);
  dog.pose({ bodyY: 0.32, body: [-0.75, 0, 0], neck: [-0.25, 0, 0], head: [lerp(-0.35, 0.2, land), -0.1, 0], jaw: 0.04, snarl: 0, lid: lerp(0.15, 0.5, land), lidL: 0.15, look: [0, 0.3], legs: [[0.75, 0, 0], [0.75, 0, 0], [-0.6, 0.15, 1.6], [-0.6, -0.15, 1.6]], drool: false });
  // cat: hidden in the tree, launched up by the flick, falls onto the dog's head
  const cat = st.cat;
  const fl = inv(18.85, 19.42, t);
  if (fl <= 0) {
    cat.pose({ root: [1.05, 0.85, 0.5], rootRot: [0, -0.6, 0], head: [0, 0, 0], legs: [[0.2, 0], [0.2, 0], [0.4, 0], [0.4, 0]], tail: [0.3, 0, 0], look: [0, 0] });
    cat.root.visible = t > 18.5;
  } else if (fl < 1) {
    const x = lerp(1.0, 1.08, fl), z = lerp(0.5, 0.8, fl);
    const yy = lerp(0.9, 0.86, fl) + Math.sin(fl * PI) * 1.25;
    cat.pose({ root: [x, yy, z], rootRot: [-PI / 2 + fl * 0.8, 0.3, 0.2 + fl * 6.0], head: [-0.4, 0, 0], legs: [[-1.6, 0.5], [-1.6, -0.5], [1.5, 0.5], [1.5, -0.5]], tail: [-0.8, 0, 0], look: [0, 0] });
    cat.root.visible = true;
  } else {
    cat.pose({ root: [1.08, 0.86, 0.8], rootRot: [-0.2, -0.6, 0], head: [-0.2, 0, 0], legs: [[0.3, 0.5], [0.3, -0.5], [0.4, 0.4], [0.4, -0.4]], tail: [0.5, 0, 0], look: [0, 0.3] });
  }
  st.snow.userData.update(t, 0.3); st.indoorSnow.userData.update(t * 0.5, 0.2);
  ribbonsUpdate(st, t, V3(0.0, 1.6, 0.4), 0.85, 0.5, st.camera);
  st.spark.userData.set((i) => { const a = i * 2.4 + t * 0.5, r = 0.6 + (i % 9) * 0.18; return [Math.cos(a) * r * 1.6, 0.3 + ((i * 0.137 + t * 0.04) % 1) * 2.8, 0.5 + Math.sin(a) * r * 0.7]; });
  st.spark.material.uniforms.uAlpha.value = 1;
  return { focus: 3.1, blur: 8, maxCoc: 22, nearMul: 1.2, exposure: 1.05, bloom: 0.7, bloomThreshold: 0.85, rim: '#dfe8ff', rimAmt: 1.1, gain: [1.0, 0.99, 1.02], saturation: 1.05, contrast: 1.03 };
}
SHOTS.push({ n: 10, name: 'Doorway chug', f0: 408, f1: 438, stage: 'doorCU', update: shot10 });
SHOTS.push({ n: 11, name: 'Star catch', f0: 438, f1: 468, stage: 'doorWide', update: shot11, mb: 3 });
