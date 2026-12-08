// ============================================================================
//  STAGE: FIREPLACE (shots 1, 2, 6)
// ============================================================================
function makeRoomShell(scene, { wall = '#7a1616', floor = 'oak', w = 9, d = 9, h = 2.9, ceiling = '#d8cbb0', backZ = -0.06 } = {}) {
  const wallMat = cm('wall' + wall, () => new THREE.MeshStandardMaterial({ map: tWallpaper(wall, 'w' + wall), roughness: 0.85 }));
  M(new THREE.PlaneGeometry(w, h), wallMat, scene, [0, h / 2, backZ]);
  const ft = tWood('floor', { base: '#b07a44', dark: '#6a4020', planks: 10, vertical: false });
  const floorMat = cm('floorMat', () => { const m = new THREE.MeshStandardMaterial({ map: ft.map.clone(), normalMap: ft.normalMap.clone(), roughness: 0.42 }); m.map.repeat.set(3, 3); m.normalMap.repeat.set(3, 3); m.map.needsUpdate = m.normalMap.needsUpdate = true; return m; });
  M(new THREE.PlaneGeometry(w, d), floorMat, scene, [0, 0, backZ + d / 2], [-PI / 2, 0, 0]);
  M(new THREE.PlaneGeometry(w, d), matStd(ceiling, 0.9), scene, [0, h, backZ + d / 2], [PI / 2, 0, 0]);
  return { wallMat, floorMat };
}
function addCandle(parent, p, h = 0.18, r = 0.035) {
  M(CYL(16), matPhys('candle', { color: '#f2ead8', roughness: 0.5, sheen: 0.3 }), parent, [p[0], p[1] + h / 2, p[2]], null, [r, h, r]);
  const f = M(SPH(10), new THREE.MeshBasicMaterial({ color: C('#ffd08a').multiplyScalar(12) }), parent, [p[0], p[1] + h + 0.025, p[2]], null, [0.012, 0.028, 0.012], { noCast: true });
  return f;
}

STAGES.fire = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.02, 60), clearColor: 0x0a0402 };
  scene.background = C('#140604');
  makeRoomShell(scene, { wall: '#741414', backZ: -0.5 });
  // fireplace
  const fp = makeFireplace(); scene.add(fp); st.fp = fp;
  const fire = makeFire({ w: 0.62, h: 0.5, n: 6, seed: 3, intensity: 2.0 });
  fire.position.copy(fp.userData.firePos).add(V3(0, 0.02, 0.05)); scene.add(fire); st.fire = fire;
  // stockings on the mantel
  st.stockings = [];
  [-0.62, -0.21, 0.21, 0.62].forEach((x, i) => { const s = makeStocking(i, 1.0); s.position.set(x, 1.19, 0.22); s.rotation.y = (i - 1.5) * 0.04; scene.add(s); st.stockings.push(s); });
  // garland on the shelf
  const gar = makeGarland(2.0, { fronds: 110, berries: 70, cones: 7, depth: 0.3, frondSize: 0.26, seed: 11 });
  gar.position.set(0, fp.userData.shelfY, 0.08); scene.add(gar);
  // TV above the mantel
  const tv = makeTV(1.25, 0.7, 'badge'); tv.position.set(0, 1.86, 0.0); scene.add(tv);
  // candles on the mantel
  st.candles = [addCandle(scene, [-0.85, fp.userData.shelfY, 0.0], 0.22), addCandle(scene, [0.85, fp.userData.shelfY, 0.0], 0.22), addCandle(scene, [-0.72, fp.userData.shelfY, 0.02], 0.15), addCandle(scene, [0.72, fp.userData.shelfY, 0.02], 0.15)];
  // tree (left) + presents
  const tree = makeTree({ h: 2.15, r: 0.78, seed: 21, cards: 1500, bulbs: 80, nOrn: 46, star: 'gold' });
  tree.position.set(-1.55, 0, 0.55); scene.add(tree); st.tree = tree;
  const P1 = makePresent(0.34, 0.26, 0.3, 'stripes', '#2e9a3a'); P1.position.set(-1.0, 0, 0.9); P1.rotation.y = 0.4; scene.add(P1);
  const P2 = makePresent(0.3, 0.2, 0.3, 'snow', '#2e9a3a'); P2.position.set(-1.3, 0, 1.15); scene.add(P2);
  // right side: presents + red hoop
  const hoop = makeHoop(1.0); hoop.position.set(1.45, 0, 0.35); hoop.rotation.y = -0.35; scene.add(hoop); st.hoop = hoop;
  const P3 = makePresent(0.42, 0.22, 0.34, 'stripes', '#2e9a3a'); P3.position.set(1.05, 0, 0.55); P3.rotation.y = -0.2; scene.add(P3);
  const P4 = makePresent(0.3, 0.18, 0.28, 'vstripes', '#c81e2a'); P4.position.set(1.15, 0.22, 0.55); P4.rotation.y = 0.3; scene.add(P4);
  const P5 = makePresent(0.36, 0.3, 0.34, 'snow', '#3aa83a'); P5.position.set(1.0, 0, 1.25); scene.add(P5); st.giftRight = P5;
  // string lights over the room (bokeh)
  scene.add(makeStringLights(sagCurve(V3(-2.5, 2.55, 0.0), V3(2.5, 2.55, 0.0), 0.15), { count: 26, palette: 'warm', size: 0.02, seed: 4 }));
  // kids
  const kid = makeCast('droneKid'), sis = makeCast('sister'), teen = makeCast('teen');
  scene.add(kid.root, sis.root, teen.root);
  st.kid = kid; st.sis = sis; st.teen = teen;
  // shot-6 props: torn gift box, side table, remote
  const box = new THREE.Group(); st.box = box; scene.add(box);
  const boxMat = cm('giftdiag', () => new THREE.MeshPhysicalMaterial({ map: tGift('diag'), roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide }));
  M(new THREE.BoxGeometry(0.62, 0.28, 0.48), boxMat, box, [0, 0.14, 0]);
  const flap1 = G(box, [0, 0.28, 0.24]); M(new THREE.PlaneGeometry(0.6, 0.3), cm('cardb', () => new THREE.MeshStandardMaterial({ map: tGift('cardboard'), side: THREE.DoubleSide, roughness: 0.9 })), flap1, [0, 0, 0.15], [-PI / 2, 0, 0]); flap1.rotation.x = 0.9;
  const flap2 = G(box, [0.31, 0.28, 0]); M(new THREE.PlaneGeometry(0.46, 0.25), boxMat, flap2, [0.12, 0, 0], [0, PI / 2, PI / 2]); flap2.rotation.z = -0.6;
  const tissue = matPhys('tissue', { color: '#d0242e', roughness: 0.6, sheen: 0.5, side: THREE.DoubleSide });
  const tissueG = matPhys('tissueG', { color: '#5ab03a', roughness: 0.6, sheen: 0.5, side: THREE.DoubleSide });
  const tr = RNG(31);
  for (let i = 0; i < 16; i++) M(new THREE.PlaneGeometry(0.14, 0.14), i % 2 ? tissue : tissueG, box, [tr.range(-0.27, 0.27), 0.29 + tr.range(0, 0.05), tr.range(-0.2, 0.2)], [tr.range(-1, 1), tr.range(0, 3), tr.range(-1, 1)]);
  const table = new THREE.Group(); st.table = table; scene.add(table);
  const woodM = matStd('#6a4228', 0.45);
  M(CYL(40), woodM, table, [0, 0.55, 0], null, [0.34, 0.04, 0.34]);
  M(CYL(24), woodM, table, [0, 0.3, 0], null, [0.1, 0.5, 0.1]);
  M(CYL(24), woodM, table, [0, 0.03, 0], null, [0.24, 0.06, 0.24]);
  const remote = new THREE.Group(); st.remote = remote;
  M(RBOX(0.15, 0.035, 0.08, 0.015), matStd('#8a8c90', 0.35, 0.3), remote);
  for (const sd of [-1, 1]) M(CYL(8), matStd('#333', 0.4), remote, [sd * 0.04, 0.03, 0], null, [0.008, 0.03, 0.008]);
  M(RBOX(0.06, 0.05, 0.005, 0.004), matStd('#9a9ca0', 0.3, 0.3), remote, [0, 0.04, -0.035], [-0.5, 0, 0]);
  kid.arms[1].wrist.add(remote); remote.position.set(-0.06, -0.1, 0.03); remote.rotation.set(0.4, 0, 0.2);
  // drone (shot 6)
  const drone = makeDrone(0.95); scene.add(drone.group); st.drone = drone;
  // the big grey cardigan arm (Auntie, shot 2 foreground)
  const armMat = matKnit(tPlainKnit('auntieCardi', '#3e3c3a'), { key: 'auntieCardiSleeve', rim: 1.5 });
  const fgArm = G(scene); M(CAPS(0.09, 0.6, 14), armMat, fgArm, [0, 0, 0], [0, 0, 0]); st.fgArm = fgArm;
  // lights
  scene.add(new THREE.HemisphereLight('#ffb070', '#3a1008', 0.35));
  const key = new THREE.SpotLight('#ffcf9a', 9, 12, 0.6, 0.7, 1.6); key.position.set(-1.5, 3.0, 3.5); key.target.position.set(0, 0.9, 0.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target); st.key = key;
  const fill = new THREE.PointLight('#ff9a5a', 2.5, 8, 1.5); fill.position.set(2.0, 1.6, 2.5); scene.add(fill);
  const rimL = new THREE.PointLight('#ff7a20', 8, 4, 1.6); rimL.position.set(0, 0.55, 0.15); scene.add(rimL); st.rimL = rimL;
  const treeL = new THREE.PointLight('#ffb050', 1.5, 3, 1.5); treeL.position.set(-1.4, 1.2, 0.9); scene.add(treeL);
  st.post = { rim: '#ff8a3a', rimAmt: 1.0 };
  return st;
};

// ---------- helpers for the kids ----------
function kidIdle(t, seed) { return { breath: breathe(t, seed), sway: Math.sin(t * 0.9 + seed) * 0.02 }; }

// SHOT 1+2 : fire open -> crane to the kids -> posed family photo  (frames 0..98)
const S1_CAM = [
  // t, pos, target, focal, focus, blur
  [0.0, [-0.06, 0.4, 0.62], [0.0, 0.36, -0.3], 22, 0.75, 9],
  [0.25, [-0.06, 0.41, 0.66], [0.0, 0.37, -0.3], 22, 0.78, 9],
  [0.55, [-0.02, 0.5, 0.92], [0.06, 0.45, -0.2], 24, 0.55, 12],
  [1.0, [0.0, 0.78, 1.32], [0.06, 0.7, 0.2], 28, 1.0, 10],
  [1.5, [0.08, 0.98, 1.75], [0.18, 1.0, 0.6], 30, 1.1, 10],
  [1.85, [0.15, 1.0, 2.4], [0.2, 1.02, 0.6], 32, 1.75, 10],
  [2.15, [0.18, 0.98, 3.1], [0.2, 1.04, 0.6], 34, 2.45, 9],
  [4.1, [0.18, 0.97, 3.05], [0.2, 1.04, 0.6], 34, 2.45, 9],
];
function camFromKeys(st, keys, t, e = ease.io) {
  const k = (i) => key(t, keys.map((r) => [r[0], r[i]]), e);
  const pos = k(1), tgt = k(2);
  st.camera.position.set(pos[0], pos[1], pos[2]);
  st.camera.lookAt(tgt[0], tgt[1], tgt[2]);
  st.camera.setFocalLength(k(3));
  return { focus: k(4), blur: k(5) };
}
function fireCommon(st, ctx) {
  const t = ctx.t;
  const fl = flicker(t);
  st.fire.userData.light.intensity = 1.6 * fl;
  st.rimL.intensity = 2.2 * fl;
  st.fire.visible = true;
}
function shot12(ctx) {
  const st = ctx.stage, t = ctx.t, ta = ctx.ta;
  fireCommon(st, ctx);
  st.box.visible = false; st.table.visible = false; st.drone.group.visible = false; st.remote.visible = false;
  st.kid.root.visible = st.sis.root.visible = st.teen.root.visible = true;
  const cam = camFromKeys(st, S1_CAM, t);
  // kids
  const kid = st.kid, sis = st.sis, teen = st.teen;
  kid.root.position.set(0.34, 0, 0.8); kid.root.rotation.y = -0.08;
  sis.root.position.set(-0.42, 0, 0.58); sis.root.rotation.y = 0.18;
  teen.root.position.set(0.86, 0, 0.48); teen.root.rotation.y = -0.22;
  // drone kid: worried, then reluctant little wave (~2.4-3.3)
  const wave = smooth(2.2, 2.5, ta) * (1 - smooth(3.3, 3.6, ta));
  const wv = Math.sin(ta * 9) * 0.25 * wave;
  kid.setPose(pose(POSE_STAND, {
    spine: [0.02 + breathe(ta, 1), 0, 0], chest: [0.02, 0, 0], neck: [0.05, 0, 0],
    head: [0.08 + 0.03 * Math.sin(ta * 1.3), key(ta, [[0, -0.05], [1.9, 0.05], [2.6, 0.18], [3.6, 0.05]]), key(ta, [[0, 0.04], [2.6, -0.12], [3.6, 0.0]])],
    rSh: [key(ta, [[0, -0.6], [1.6, -0.75], [2.2, -0.2], [2.5, -1.5], [3.4, -1.4], [3.7, 0.0]]), 0, key(ta, [[0, 0.35], [2.5, 0.4], [3.4, 0.35], [3.7, 0.12]])],
    rEl: [key(ta, [[0, -1.9], [2.2, -0.8], [2.5, -1.2], [3.6, -0.6]]), 0, 0], rWr: [0, wv, 0.3 * wave],
    lSh: [0.05, 0, 0.1], lEl: [-0.25, 0, 0],
    handR: [0.15, 0.25 * wave, 0.2], look: [key(ta, [[0, 0.0], [1.0, 0.05], [2.2, 0.0], [2.8, -0.15], [3.6, 0.08]]), 0.02], lid: key(ta, [[0, 0.05], [1.9, 0.1], [2.4, 0.3], [3.6, 0.25]]),
    blink: blinkAt(ta, 1, 2.3), browUp: key(ta, [[0, [0.6, 0.6]], [2.0, [0.4, 0.5]], [3.0, [0.2, 0.5]]]), browTilt: [0.3, 0.3],
    mouth: { open: key(ta, [[0, 0.12], [1.8, 0.1], [2.4, 0.04], [3.6, 0.0]]), smile: key(ta, [[0, -0.5], [2.4, -0.2], [3.3, 0.05]]), wide: 0.8 },
  }));
  // sister: bored side-eye, slight sway
  sis.setPose(pose(POSE_STAND, {
    spine: [breathe(ta, 2), 0, 0.03], chest: [0, 0, -0.03], head: [0.05, 0.25 + 0.04 * Math.sin(ta * 0.8), 0.12],
    rSh: [-0.15, 0, 0.12], rEl: [-1.1, 0, 0], lSh: [0.1, 0, 0.08], lEl: [-0.5, 0, 0], handR: [0.5, 0.1, 0.4],
    look: [key(ta, [[0, 0.25], [2.5, 0.3], [3.0, 0.1], [3.6, 0.3]]), -0.08], lid: 0.55, blink: blinkAt(ta, 3, 3.1), browUp: [0.1, -0.1], mouth: { open: 0.0, smile: -0.3, wide: 0.75 },
  }));
  // teen: rubs head then hand on hip
  const rub = 1 - smooth(2.9, 3.3, ta);
  teen.setPose(pose(POSE_STAND, {
    spine: [breathe(ta, 3), 0, -0.04], chest: [0, 0, 0.04], head: [0.08 + 0.05 * rub, -0.15, -0.08],
    rSh: [lerp(-0.1, -2.6, rub), 0, lerp(0.15, 0.45, rub)], rEl: [lerp(-0.4, -1.7, rub), 0, 0], rWr: [0, 0.3 * Math.sin(ta * 10) * rub, 0],
    lSh: [0.25, 0, 0.6], lEl: [-1.8, 0, 0.2], lWr: [0, 0, 0.6], handL: [0.6, 0.1, 0.5],
    look: [0.05, -0.05], lid: 0.45, blink: blinkAt(ta, 5, 2.8), browUp: [-0.1, 0.2], browTilt: [-0.4, 0.2], mouth: { open: 0, smile: -0.35, wide: 0.8 },
  }));
  // auntie's foreground cardigan arm swinging in (~3.4 s)
  const armIn = smooth(3.35, 3.75, t);
  st.fgArm.visible = armIn > 0;
  st.fgArm.position.set(lerp(1.7, 0.85, armIn), lerp(0.5, 0.95, armIn), 2.4);
  st.fgArm.rotation.set(0.2, 0, lerp(-0.2, 0.75, armIn));
  return { focus: cam.focus, blur: cam.blur, maxCoc: 30, exposure: 1.05, bloom: 0.7, bloomThreshold: 0.9, rim: '#ff7a28', rimAmt: 1.25, gain: [1.05, 0.97, 0.88], saturation: 1.1 };
}

// SHOT 6 : drone launch (frames 236..288)
function shot6(ctx) {
  const st = ctx.stage, t = ctx.t, lt = ctx.lt, la = ctx.lta;
  fireCommon(st, ctx);
  st.sis.root.visible = st.teen.root.visible = false; st.fgArm.visible = false;
  st.box.visible = st.table.visible = st.drone.group.visible = st.remote.visible = true;
  st.box.position.set(-0.02, 0, 1.25); st.box.rotation.y = -0.25;
  st.table.position.set(-0.82, 0, 1.75);
  st.camera.position.set(0.3 + lt * 0.02, 0.48, 2.85); st.camera.lookAt(0.12, 0.66, 0.2); st.camera.setFocalLength(32);
  // kid kneeling right, holding remote
  const kid = st.kid; kid.root.visible = true;
  kid.root.position.set(0.62, -0.32, 1.1); kid.root.rotation.y = -0.55;
  const grin = smooth(1.45, 1.8, la);
  const follow = smooth(0.4, 1.2, la);
  kid.setPose(pose(POSE_STAND, {
    hips: [0, 0, 0], spine: [0.15, 0, 0], chest: [0.1, 0.1, 0], neck: [0.1, 0, 0],
    head: [lerp(0.15, -0.15, follow) + 0.02 * Math.sin(la * 3), lerp(0.2, 0.45, follow) - grin * 0.3, -0.05 * follow],
    rHip: [-1.6, 0, 0.1], rKnee: [2.6, 0, 0], lHip: [-0.1, 0, 0.05], lKnee: [2.5, 0, 0], rAnk: [0.5], lAnk: [0.5],
    rSh: [-0.9, 0, 0.25], rEl: [-1.4, 0, 0.3], lSh: [-0.9, 0, 0.2], lEl: [-1.5, 0, -0.2], rWr: [0.3, 0, 0], lWr: [0.3, 0, 0],
    handL: [0.6, 0.05, 0.6], handR: [0.6, 0.05, 0.6],
    look: [lerp(0.35, 0.65, follow) - grin * 0.45, lerp(0.15, 0.35, follow) - grin * 0.2], lid: lerp(0.3, 0.55, grin), blink: blinkAt(la, 7, 2.0),
    browUp: [lerp(0.3, -0.3, grin), lerp(0.4, 0.3, grin)], browTilt: [lerp(0, 0.6, grin), 0],
    mouth: { open: lerp(0.08, 0.02, grin), smile: lerp(-0.1, 0.9, grin), wide: lerp(0.8, 1.05, grin), teethU: 0.3 },
  }));
  // drone lifts out of box, rises past stockings, banks left toward the fire
  const dr = st.drone;
  const rise = ease.out(inv(0.1, 1.0, lt));
  const bank = ease.io(inv(1.2, 2.17, lt));
  const p = V3(lerp(-0.02, 0.05, rise) - bank * 0.6, lerp(0.38, 1.0, rise) - bank * 0.06, lerp(1.25, 0.78, rise) - bank * 0.1);
  p.y += Math.sin(lt * 5) * 0.012;
  dr.group.position.copy(p); dr.group.rotation.y = lerp(-0.3, 0.6, bank) + PI;
  const sw = springImpulse(lt, 0.1, 1.6, 1.2) * 0.5 + springImpulse(lt, 1.2, 1.4, 1.5) * 0.4;
  updateDrone(dr, t, { spin: true, swing: sw * 0.4, swingZ: sw, tilt: [0, 0, lerp(0, 0.35, bank) + 0.05 * Math.sin(lt * 4)] });
  return { focus: 1.85, blur: 14, maxCoc: 30, exposure: 1.0, bloom: 0.75, bloomThreshold: 0.9, rim: '#ff7a28', rimAmt: 1.3, gain: [1.05, 0.95, 0.86], saturation: 1.1 };
}
SHOTS.push({ n: 1, name: 'Fire open / crane to kids', f0: 0, f1: 45, stage: 'fire', update: shot12 });
SHOTS.push({ n: 2, name: 'Posed family photo', f0: 45, f1: 98, stage: 'fire', update: shot12 });
