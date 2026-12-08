// ============================================================================
//  STAGES: SOFA mistletoe (shot 7), TREE strike (shot 8), BULLDOG floor (shot 9)
// ============================================================================
function makeFan() {
  const g = new THREE.Group();
  const tex = ctex('fan', () => {
    const c = mkCanvas(256, 128), x = c.getContext('2d');
    x.fillStyle = '#1f6a4a'; x.fillRect(0, 0, 256, 128);
    x.strokeStyle = '#e8b040'; x.lineWidth = 2; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(30 + (i * 37) % 230, 20 + (i * 53) % 90, 10, 0, TAU); x.stroke(); }
    x.fillStyle = '#154a34'; for (let i = 0; i < 16; i++) x.fillRect(i * 16, 0, 2, 128);
    return toTex(c);
  });
  const geo = cg('fanGeo', () => new THREE.RingGeometry(0.05, 0.2, 24, 1, -PI * 0.1, PI * 1.2));
  M(geo, cm('fanM', () => new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.4 })), g, [0, 0, 0]);
  for (let i = 0; i < 9; i++) { const a = -PI * 0.1 + (i / 8) * PI * 1.2; M(RBOX(0.008, 0.2, 0.004, 0.002), matStd('#3a1a10', 0.5), g, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.004], [0, 0, a - PI / 2]); }
  return g;
}
function makePhone() { const g = new THREE.Group(); M(RBOX(0.06, 0.11, 0.008, 0.006), matStd('#151515', 0.3), g); M(new THREE.PlaneGeometry(0.05, 0.095), new THREE.MeshBasicMaterial({ color: C('#a0c0ff').multiplyScalar(0.9) }), g, [0, 0, -0.005], [0, PI, 0]); return g; }

STAGES.sofa = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.03, 40), clearColor: 0x100604 };
  scene.background = C('#2a120a');
  makeRoomShell(scene, { wall: '#5a2a14', backZ: -1.8 });
  // blurred background: green garland + red ornaments wall, warm lights
  const gar = makeGarland(3.0, { fronds: 60, berries: 40, cones: 4, depth: 0.2, frondSize: 0.35, seed: 41 }); gar.position.set(0, 1.55, -1.6); gar.rotation.x = PI / 2.2; scene.add(gar);
  addBokehWall(scene, { z: -1.5, y0: 1.5, y1: 2.2, rows: 2, count: 22, seed: 9 });
  const sofa = makeSofa(2.2, '#c84a3a'); sofa.position.set(0, -0.05, -0.55); scene.add(sofa);
  const gma = makeCast('grandma'), girl = makeCast('littleGirl'), aunt = makeCast('auntie');
  scene.add(gma.root, girl.root, aunt.root);
  const cat = makeCat(0.8); scene.add(cat.root);
  const fan = makeFan(); aunt.arms[1].wrist.add(fan); fan.position.set(0.0, -0.12, 0.05); fan.rotation.set(0.0, 0.3, 0.6);
  const phone = makePhone(); girl.arms[0].wrist.add(phone); phone.position.set(0.03, -0.1, 0.05); phone.rotation.set(-1.2, 0, 0);
  const drone = makeDrone(1.0); scene.add(drone.group);
  const droneLight = new THREE.PointLight('#4aa8ff', 0, 1.5, 2); scene.add(droneLight);
  Object.assign(st, { gma, girl, aunt, cat, fan, drone, droneLight });
  scene.add(new THREE.HemisphereLight('#ffc890', '#3a1408', 0.5));
  const key = new THREE.SpotLight('#ffd0a0', 9, 8, 0.6, 0.6, 1.5); key.position.set(-0.8, 2.4, 2.2); key.target.position.set(0, 1.0, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const rim = new THREE.PointLight('#ffa050', 3, 4, 1.5); rim.position.set(0.8, 1.8, -1.0); scene.add(rim);
  return st;
};
function shot7(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta, lt = ctx.lt;
  st.camera.position.set(0.02, 1.12, 1.75); st.camera.lookAt(0.02, 1.0, 0); st.camera.setFocalLength(35);
  const notice = smooth(13.3, 13.5, ta), jerk = smooth(13.83, 13.95, ta);
  const g = st.gma, a = st.aunt, k = st.girl;
  g.root.position.set(-0.4, -0.1, -0.05); g.root.rotation.y = 0.25;
  a.root.position.set(0.42, -0.1, -0.05); a.root.rotation.y = -0.3;
  k.root.position.set(0.02, 0.12, -0.35); k.root.rotation.y = 0.05;
  g.setPose(pose(POSE_SIT, {
    spine: [lerp(0.15, -0.15, jerk), 0, 0], head: [lerp(0.15, -0.15, jerk), lerp(0.3, 0.1, jerk), 0.05],
    rSh: [-0.5, 0, 0.3], rEl: [-1.6, 0, 0.6], lSh: [-0.6, 0, 0.1], lEl: [-1.3, 0, -0.3], handL: [0.4, 0.1, 0.3], handR: [0.3, 0.1, 0.3],
    look: [lerp(0.35, 0.15, jerk), lerp(-0.05, 0.1, jerk)], lid: lerp(0.45, -0.5, jerk), blink: blinkAt(ta, 1, 2.6) * (1 - jerk),
    browUp: [lerp(0.1, 1.0, jerk), lerp(0.1, 1.0, jerk)], mouth: { open: lerp(0.0, 0.5, jerk), smile: lerp(0.15, -0.2, jerk), wide: 0.9 },
  }));
  const fanning = 1 - notice;
  a.setPose(pose(POSE_SIT, {
    spine: [lerp(0.1, -0.15, jerk), 0, 0], head: [lerp(0.08, -0.15, jerk) + 0.03 * Math.sin(ta * 5) * fanning, lerp(-0.3, -0.1, notice) - 0.05 * jerk, lerp(0, -0.05, jerk)],
    lSh: [-1.0, 0, 0.5 + 0.12 * Math.sin(ta * 14) * fanning], lEl: [-1.4, 0, 0.3], lWr: [0, 0.3 * Math.sin(ta * 14) * fanning, 0], rSh: [-0.5, 0, 0.2], rEl: [-1.4, 0, 0.3],
    handL: [0.5, 0.1, 0.5], look: [lerp(-0.35, 0.0, notice) + lerp(0, -0.2, jerk), lerp(0.05, -0.3, notice) + 0.2 * jerk], lid: lerp(0.4, -0.4, jerk), blink: blinkAt(ta, 2, 2.1) * (1 - notice),
    browUp: [lerp(0.2, 0.5, notice) + jerk * 0.6, lerp(0.2, 0.5, notice) + jerk * 0.6],
    mouth: { open: talk(ta, 3, 8) * (1 - notice) * 0.7 + jerk * 0.55, smile: lerp(0.2, -0.1, notice), wide: 0.95 },
  }));
  k.setPose(pose(POSE_SIT, {
    head: [lerp(0.45, 0.2, jerk), 0, 0], rSh: [-0.9, 0, 0.1], rEl: [-1.3, 0, 0.3], lSh: [-0.9, 0, 0.1], lEl: [-1.3, 0, 0.3], handL: [0.5, 0.1, 0.4], handR: [0.5, 0.1, 0.4],
    look: [0.0, lerp(-0.45, 0.1, jerk)], lid: lerp(0.35, -0.6, jerk), blink: blinkAt(ta, 5, 3.0) * (1 - jerk), browUp: [jerk, jerk], mouth: { open: 0.08 * jerk, smile: -0.1 },
  }));
  // cat in grandma's arm, then launches (13.88)
  const launch = inv(13.86, 14.3, t);
  const cat = st.cat;
  if (launch <= 0) {
    cat.pose({ root: [-0.3, 0.62, 0.22], rootRot: [-0.3, 0.6, 0], head: [1.1, -0.2, 0], legs: [[0.4, 0], [0.4, 0], [1.2, 0], [1.2, 0]], tail: [0.5, 0, 0], look: [0.4, 0] });
  } else {
    cat.pose({ root: [lerp(-0.25, -0.5, launch), 0.82 + launch * 0.9, 0.18 + launch * 0.3], rootRot: [-0.8 - launch, 0.8, 0.4], head: [0.3, 0, 0], legs: [[-1.2, 0.4], [-1.2, -0.4], [1.4, 0.4], [1.4, -0.4]], tail: [-0.8, 0, 0], look: [0, 0] });
  }
  // drone descends from upper right, hovers, darts left at the jerk
  const dr = st.drone;
  const desc = ease.out(inv(12.95, 13.45, t));
  const dart = ease.io(inv(13.88, 14.25, t));
  const p = V3(lerp(0.75, 0.2, desc) - dart * 0.45, lerp(1.55, 0.88, desc) - dart * 0.05 + 0.01 * Math.sin(t * 6), lerp(0.1, 0.32, desc) + dart * 0.05);
  dr.group.position.copy(p); dr.group.rotation.y = -PI / 2 + 0.4 - dart * 0.6;
  dr.group.visible = t > 12.9;
  const sw = springImpulse(t, 13.45, 1.4, 1.2) * 0.6 + springImpulse(t, 13.9, 1.6, 1.5) * 0.5;
  updateDrone(dr, t, { spin: true, swing: sw * 0.4, swingZ: sw, tilt: [0, 0, lerp(-0.3, 0, desc) + dart * 0.3] });
  st.droneLight.position.copy(p).add(V3(0, -0.12, 0.35)); st.droneLight.intensity = dr.group.visible ? 0.1 : 0;
  return { focus: 1.8, blur: 12, maxCoc: 28, exposure: 1.0, bloom: 0.75, bloomThreshold: 0.8, rim: '#ffb060', rimAmt: 0.9, gain: [1.06, 0.95, 0.86], saturation: 1.08 };
}

// ---------------- TREE strike ----------------
STAGES.treeWarm = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.03, 60), clearColor: 0x100604 };
  scene.background = C('#2a120a');
  makeRoomShell(scene, { wall: '#8a1a16', backZ: -1.4, ceiling: '#e8dcc4' });
  const win = makeWindow(0.9, 1.6, { night: true, curtain: '#e8d8bc', curtainKey: 'cream2' }); win.position.set(-1.25, 1.35, -1.3); scene.add(win);
  const tv = makeTV(1.3, 0.73, 'game'); tv.position.set(1.65, 1.75, -1.35); scene.add(tv);
  const shelf = M(RBOX(1.4, 0.06, 0.3, 0.01), MAT.cream, scene, [1.45, 1.1, -1.2]);
  const gar = makeGarland(1.4, { fronds: 50, berries: 30, cones: 3, depth: 0.22, seed: 51 }); gar.position.set(1.45, 1.13, -1.18); scene.add(gar);
  st.candles = [addCandle(scene, [1.05, 1.13, -1.2], 0.16), addCandle(scene, [1.25, 1.13, -1.22], 0.22), addCandle(scene, [1.75, 1.13, -1.2], 0.18)];
  scene.add(makeStringLights(sagCurve(V3(-0.2, 2.25, -1.2), V3(2.2, 2.1, -1.3), 0.25), { count: 20, palette: 'warm', size: 0.03, seed: 15 }));
  scene.add(makeStringLights(sagCurve(V3(-2.0, 2.6, -1.2), V3(-0.3, 2.6, -1.2), 0.1), { count: 10, palette: 'warm', size: 0.03, seed: 16 }));
  const tree = makeTree({ h: 2.35, r: 0.82, seed: 61, cards: 1700, bulbs: 90, nOrn: 52, star: 'none' });
  scene.add(tree); st.tree = tree;
  const cat = makeCat(1.1); scene.add(cat.root); st.cat = cat;
  const drone = makeDrone(1.0); scene.add(drone.group); st.drone = drone;
  const sis = makeCast('sister'); scene.add(sis.root); st.sis = sis;
  scene.add(new THREE.HemisphereLight('#ffc890', '#3a1408', 0.5));
  const key = new THREE.SpotLight('#ffd0a0', 12, 9, 0.6, 0.6, 1.5); key.position.set(1.8, 3.0, 2.0); key.target.position.set(0, 1.2, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); scene.add(key, key.target);
  const tl = new THREE.PointLight('#ffb060', 3, 3, 1.5); tl.position.set(0, 1.2, 0.6); scene.add(tl);
  const fill = new THREE.PointLight('#ffd8b0', 4, 5, 1.2); fill.position.set(0.5, 1.3, 2.2); scene.add(fill);
  return st;
};
function shot8(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta, lt = ctx.lt;
  st.camera.position.set(0.45 - lt * 0.06, 0.8, 2.45); st.camera.lookAt(0.0, 1.32, 0); st.camera.setFocalLength(28);
  const shake = springImpulse(t, 15.02, 3.2, 3.5);
  st.tree.rotation.set(shake * 0.03, 0, shake * 0.05);
  // cat leap: right -> left, clings to tree's left flank
  const lp = inv(14.42, 15.02, t);
  const cat = st.cat;
  if (lp < 1) {
    const p = V3(lerp(1.15, -0.55, lp), 1.55 + Math.sin(lp * PI) * 0.35, lerp(0.2, 0.15, lp));
    cat.pose({ root: [p.x, p.y, p.z], rootRot: [0, -PI / 2, -0.15], head: [0.2, 0, 0], legs: [[-1.3, 0.5], [-1.3, -0.5], [1.3, 0.5], [1.3, -0.5]], tail: [-0.9, 0, 0], look: [0, 0] });
  } else {
    cat.pose({ root: [-0.58, 1.32 + shake * 0.02, 0.12], rootRot: [0.4, -PI / 2 + 0.3, -0.9], head: [0.5, 0.3, 0], legs: [[-1.0, 0.6], [-1.0, -0.6], [0.8, 0.6], [0.8, -0.6]], tail: [0.4, 0, 0], look: [0.3, 0] });
  }
  cat.root.visible = t > 14.38;
  // drone zips past top right (close), then hangs back top right
  const dr = st.drone;
  const zp = ease.out(inv(14.33, 14.9, t));
  dr.group.position.set(lerp(0.75, 1.45, zp), lerp(1.95, 2.25, zp), lerp(1.2, -0.3, zp));
  dr.group.rotation.y = -0.6; updateDrone(dr, t, { spin: true, swing: 0.2 * Math.sin(t * 3), tilt: [0, 0, -0.2] });
  // sister ducking bottom right
  const s = st.sis; s.root.position.set(0.95, -0.45, 0.85); s.root.rotation.y = -0.6;
  s.setPose(pose(POSE_STAND, { spine: [0.5, 0, 0.2], head: [0.4, 0.3, 0.3], rSh: [-2.6, 0, 0.6], rEl: [-1.6, 0, 0], lSh: [-2.4, 0, 0.6], lEl: [-1.8, 0, 0], look: [0.3, 0.3], lid: -0.3, mouth: { open: 0.35, smile: -0.3 }, browUp: [0.8, 0.8] }));
  return { focus: 2.45, blur: 9, maxCoc: 24, exposure: 1.0, bloom: 0.75, bloomThreshold: 0.8, rim: '#ffb060', rimAmt: 0.8, gain: [1.06, 0.95, 0.86], saturation: 1.08 };
}

// ---------------- BULLDOG floor ----------------
STAGES.floor = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.02, 40), clearColor: 0x100604 };
  scene.background = C('#2a120a');
  makeRoomShell(scene, { wall: '#6a2018', backZ: -2.4 });
  // staircase balusters (left background)
  for (let i = 0; i < 9; i++) M(CYL(10), MAT.cream, scene, [-1.4 + i * 0.12, 0.35 + i * 0.09, -1.6 + i * 0.02], null, [0.02, 0.7 + i * 0.05, 0.02]);
  M(RBOX(1.3, 0.05, 0.08, 0.02), MAT.cream, scene, [-0.9, 1.05, -1.55], [0, 0, 0.6]);
  const tree = makeTree({ h: 2.2, r: 0.85, seed: 71, cards: 1500, bulbs: 80, nOrn: 46 }); tree.position.set(0.35, 0.15, -0.75); scene.add(tree); st.tree = tree;
  const g1 = makePresent(0.32, 0.5, 0.3, 'greenzig', '#c81e2a'); g1.position.set(-0.62, 0, -0.55); g1.rotation.y = 0.3; scene.add(g1);
  const g2 = makePresent(0.32, 0.22, 0.26, 'stripes', '#2e9a3a'); g2.position.set(-0.32, 0, -0.18); g2.rotation.y = -0.2; scene.add(g2);
  const g3 = makePresent(0.4, 0.22, 0.3, 'greenwhite', '#c81e2a'); g3.position.set(0.95, 0, -0.45); scene.add(g3);
  const g4 = makePresent(0.3, 0.2, 0.3, 'vstripes', '#2e9a3a'); g4.position.set(1.15, 0, -0.75); scene.add(g4);
  // candy-cane chew toy
  const toy = G(scene, [-0.25, 0.04, 0.28], [0, 0.5, PI / 2]);
  M(CAPS(0.04, 0.16, 12), cm('candyToy', () => new THREE.MeshPhysicalMaterial({ map: tGift('stripes'), roughness: 0.8, sheen: 1, sheenColor: C('#ffffff') })), toy);
  const dog = makeBulldog(1.0); scene.add(dog.root); st.dog = dog;
  const puddle = M(new THREE.CircleGeometry(0.08, 24), matPhys('puddle', { color: '#ffffff', roughness: 0.02, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.3 }), scene, [0.0, 0.003, 0.3], [-PI / 2, 0, 0], [1.4, 1, 1]);
  st.puddle = puddle;
  // falling ornaments
  st.orns = [];
  const kinds = ['redgold', 'red', 'green', 'gold', 'red', 'green', 'redgold', 'gold'];
  kinds.forEach((k, i) => { const o = M(SPH(20), cm('baubM' + k, () => new THREE.MeshPhysicalMaterial({ map: tBauble(k), roughness: 0.12, metalness: 0.65, clearcoat: 1 })), scene, null, null, 0.06 + (i % 3) * 0.015); st.orns.push(o); });
  const cat = makeCat(1.1); scene.add(cat.root); st.cat = cat;
  st.flakes = makeFlakeSprites(10, 5); scene.add(st.flakes);
  addBokehWall(scene, { z: -2.2, y0: 0.7, y1: 1.6, x0: 0.2, x1: 2.6, rows: 3, count: 14, seed: 21, size: 0.04 });
  scene.add(new THREE.HemisphereLight('#ffc890', '#4a1a08', 0.55));
  const key = new THREE.SpotLight('#ffd0a0', 10, 8, 0.6, 0.6, 1.5); key.position.set(-1.0, 2.2, 1.6); key.target.position.set(0.1, 0.2, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; scene.add(key, key.target);
  const rim = new THREE.PointLight('#ffa050', 3, 3, 1.5); rim.position.set(0.8, 0.8, -0.6); scene.add(rim);
  return st;
};
function shot9(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta, lt = ctx.lt;
  st.camera.position.set(-0.1 + lt * 0.03, 0.32, 2.05); st.camera.lookAt(0.1, 0.36, 0); st.camera.setFocalLength(32);
  const wake = smooth(16.22, 16.36, ta);
  const snarl = smooth(16.3, 16.45, ta) * (1 - 0.3 * smooth(16.8, 17.0, ta));
  const dog = st.dog;
  dog.root.position.set(0.22, 0, 0.05); dog.root.rotation.y = lerp(-0.75, -0.5, wake);
  dog.pose({
    bodyY: lerp(0.2, 0.24, wake), body: [0, 0, 0], neck: [lerp(0.35, 0.0, wake), lerp(-0.25, 0.1, wake), 0], head: [lerp(0.25, -0.15, wake) + 0.1 * Math.sin(ta * 30) * snarl * 0.3, lerp(0.15, 0.35, wake), lerp(0.1, -0.05, wake)],
    jaw: lerp(0.05, 0.45, snarl) + 0.08 * Math.sin(ta * 24) * snarl, snarl, lid: lerp(1.0, -0.3, wake), lidL: 0.2, look: [0.2, 0.1],
    legs: [[-1.4, 0, 0.3], [-1.4, 0, 0.3], [1.3, 0, -0.6], [1.3, 0, -0.6]], drool: true,
  });
  // ornaments rain down and bounce
  const starts = [15.55, 15.7, 15.82, 15.95, 16.05, 16.15, 16.3, 16.42];
  const xs = [[-0.45, 0.2], [0.55, 0.0], [-0.15, 0.35], [0.75, 0.25], [0.35, 0.5], [-0.6, 0.1], [0.65, -0.2], [0.05, 0.55]];
  st.orns.forEach((o, i) => {
    const tt = t - starts[i];
    o.visible = tt > 0;
    if (!o.visible) return;
    const r = o.scale.x;
    let y = 1.2 - 4.9 * tt * tt;
    if (y < r) { const tb = Math.sqrt((1.2 - r) / 4.9); const t2 = tt - tb; const v = 9.8 * tb * 0.45; y = r + Math.max(0, v * t2 - 4.9 * t2 * t2 * 1.0); if (v * t2 - 4.9 * t2 * t2 < 0) { const tb2 = t2 - (v / 4.9); const v2 = v * 0.4; y = r + Math.max(0, v2 * tb2 - 4.9 * tb2 * tb2); } }
    o.position.set(xs[i][0] + tt * 0.05 * (i % 2 ? 1 : -1), y, xs[i][1]);
    o.rotation.set(tt * 3, tt * 2, 0);
  });
  // cat clinging upside-down to the tree above (top-left)
  st.cat.pose({ root: [-0.32, 0.88, 0.05], rootRot: [PI, 0.4, 0.3], head: [0.6, 0, 0], legs: [[-0.6, 0.3], [-0.6, -0.3], [0.6, 0.3], [0.6, -0.3]], tail: [0.8, 0, 0], look: [0, -0.3] });
  st.cat.root.visible = ta > 15.95;
  st.tree.rotation.z = 0.02 * Math.sin(t * 14) * (1 - smooth(15.6, 16.4, t));
  // magic arrives: snowflake sparkles
  st.flakes.children.forEach((s, i) => {
    const a = smooth(16.3 + i * 0.04, 16.5 + i * 0.04, t);
    s.visible = a > 0; s.material.opacity = a;
    const ph = s.userData.ph;
    s.position.set(-0.75 + (i / 9) * 1.6 + 0.05 * Math.sin(t * 2 + ph), 0.3 + ((ph * 0.37) % 1) * 0.7 - (t - 16.3) * 0.08, 0.2 + ((ph * 0.71) % 1) * 0.5);
    const sz = 0.05 + ((ph * 0.13) % 1) * 0.04; s.scale.set(sz, sz, sz);
    s.material.rotation = t * 0.6 + ph;
  });
  return { focus: 2.0, blur: 12, maxCoc: 28, nearMul: 0.8, exposure: 1.0, bloom: 0.6, bloomThreshold: 0.9, rim: '#ffb060', rimAmt: 0.5, gain: [1.05, 0.96, 0.88], saturation: 1.1 };
}
SHOTS.push({ n: 7, name: 'Mistletoe ambush', f0: 288, f1: 344, stage: 'sofa', update: shot7 });
SHOTS.push({ n: 8, name: 'Tree strike', f0: 344, f1: 372, stage: 'treeWarm', update: shot8, mb: 3 });
SHOTS.push({ n: 9, name: 'Bulldog', f0: 372, f1: 408, stage: 'floor', update: shot9 });
