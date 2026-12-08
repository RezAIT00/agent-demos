// ============================================================================
//  STAGES: AUNTIE + SOFA (shot 3), CROWD WHIP (shot 4)
// ============================================================================
function makeCompactCamera() {
  const g = new THREE.Group();
  M(RBOX(0.12, 0.07, 0.035, 0.008), MAT.silver, g, [0, 0, 0]);
  M(RBOX(0.121, 0.045, 0.036, 0.006), matStd('#1a1a1a', 0.5), g, [0, -0.008, 0]);
  M(CYL(24), MAT.silver, g, [0.02, 0, 0.025], [PI / 2, 0, 0], [0.026, 0.03, 0.026]);
  M(CYL(24), matPhys('camLens', { color: '#101018', roughness: 0.05, clearcoat: 1 }), g, [0.02, 0, 0.041], [PI / 2, 0, 0], [0.016, 0.004, 0.016]);
  M(RBOX(0.02, 0.012, 0.01, 0.003), matStd('#e8e8e8', 0.3), g, [-0.04, 0.025, 0.017]);
  return g;
}
function addBokehWall(scene, { z = -2.5, y0 = 1.4, y1 = 2.5, x0 = -3, x1 = 3, rows = 3, count = 28, seed = 1, palette = 'warm', size = 0.035 } = {}) {
  for (let r = 0; r < rows; r++) {
    const y = lerp(y1, y0, rows === 1 ? 0 : r / (rows - 1));
    scene.add(makeStringLights(sagCurve(V3(x0, y, z - r * 0.3), V3(x1, y, z - r * 0.3), 0.12 + r * 0.05), { count, palette, size, seed: seed + r, wire: '#2a2a20' }));
  }
}

STAGES.auntie = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.05, 60), clearColor: 0x100604 };
  scene.background = C('#2a0e08');
  makeRoomShell(scene, { wall: '#7a1a14', backZ: -3.2 });
  // warm windows in the far wall
  for (const x of [-1.6, 0.9]) { const w = makeWindow(0.9, 1.2, { night: false, curtain: '#efe2c6', curtainKey: 'cream' }); w.position.set(x, 1.55, -3.1); scene.add(w); w.userData.glass.color.set(C('#ffd8a0').multiplyScalar(1.6)); }
  addBokehWall(scene, { z: -2.6, y0: 1.9, y1: 2.45, rows: 3, count: 26, seed: 3 });
  // sofa + relatives
  const sofa = makeSofa(2.4, '#e8dcc4'); sofa.position.set(0, 0, -1.15); scene.add(sofa);
  const teal = makeCast('uncleTeal'), bald = makeCast('uncleBald'), mid = makeExtra(41, {});
  teal.root.position.set(-0.72, 0.02, -1.05); bald.root.position.set(0.72, 0.02, -1.05); mid.root.position.set(-0.2, 0.05, -1.3);
  scene.add(teal.root, bald.root, mid.root);
  const ball = makeBasketball(0.11); bald.arms[1].wrist.add(ball); ball.position.set(-0.05, -0.1, 0.07);
  // background relatives (deep blur)
  st.bg = [];
  [[-1.4, -2.0, 51, true], [1.5, -2.1, 52, false], [2.1, -2.4, 53, true]].forEach(([x, z, sd, g]) => { const p = makeExtra(sd, { grey: g }); p.root.position.set(x, 0, z); p.setPose(pose(POSE_STAND, {})); scene.add(p.root); st.bg.push(p); });
  const aunt = makeCast('auntie'); scene.add(aunt.root);
  const cam = makeCompactCamera(); aunt.arms[0].wrist.add(cam); cam.position.set(0.05, -0.13, 0.05); cam.rotation.set(-0.2, 0.1, 0.05);
  Object.assign(st, { teal, bald, mid, aunt, cam });
  scene.add(new THREE.HemisphereLight('#ffc890', '#3a1408', 0.5));
  const key = new THREE.SpotLight('#ffd2a0', 12, 10, 0.55, 0.6, 1.5); key.position.set(1.2, 2.6, 2.6); key.target.position.set(0, 1.2, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const back = new THREE.PointLight('#ffb070', 5, 6, 1.5); back.position.set(-0.5, 2.0, -1.8); scene.add(back);
  const fill = new THREE.PointLight('#ff9060', 1.2, 5, 1.5); fill.position.set(-1.5, 1.2, 1.5); scene.add(fill);
  return st;
};
function shot3(ctx) {
  const st = ctx.stage, lt = ctx.lt, la = ctx.lta, t = ctx.ta;
  st.camera.position.set(0.02 + 0.01 * Math.sin(lt * 1.3), 1.2, 1.38 - lt * 0.03); st.camera.lookAt(0.0, 1.22, 0); st.camera.setFocalLength(34);
  const raise = ease.io(inv(4.62 - 4.083, 4.95 - 4.083, la));
  const talkAmt = 1 - smooth(0.5, 0.62, la);
  const a = st.aunt;
  a.root.position.set(0, 0, 0.02);
  a.setPose(pose(POSE_STAND, {
    spine: [0.04 + breathe(t, 1), 0, 0], chest: [0.02, 0.0, 0], neck: [0.05, 0, 0],
    head: [lerp(0.06, 0.12, raise) + 0.03 * Math.sin(la * 4) * talkAmt, lerp(0.06, 0.12, raise), lerp(-0.04, 0.08, raise)],
    rSh: [lerp(-0.75, -1.45, raise), 0, lerp(0.3, 0.42, raise)], rEl: [lerp(-1.6, -2.05, raise), 0, lerp(0.35, 0.3, raise)], rWr: [lerp(0.1, 0.3, raise), 0, 0],
    lSh: [lerp(-0.75, -1.45, raise), 0, lerp(0.3, 0.42, raise)], lEl: [lerp(-1.6, -2.05, raise), 0, lerp(0.35, 0.3, raise)], lWr: [lerp(0.1, 0.3, raise), 0, 0],
    handL: [0.55, 0.15, 0.3], handR: [0.55, 0.15, 0.3],
    look: [lerp(0.02, 0.05, raise), lerp(0.05, -0.05, raise)], lid: lerp(0.2, 0.55, raise), lidTilt: 0, blink: blinkAt(la, 2, 1.9) * (1 - raise),
    browUp: [lerp(0.7, 0.2, raise), lerp(0.7, -0.2, raise)],
    mouth: { open: talk(la, 1, 9) * talkAmt * 0.8 + 0.05, smile: lerp(0.2, 0.35, raise), wide: 1.0, teethU: 0.7 },
  }));
  // background uncles
  st.teal.setPose(pose(POSE_SIT, {
    spine: [-0.1, 0.3, 0.1], head: [0.05, -0.3 + 0.05 * Math.sin(la * 2), 0.1], rSh: [-1.2, 0, 0.6 + 0.2 * Math.sin(la * 5)], rEl: [-1.6, 0, 0], lSh: [-0.3, 0, 0.6], lEl: [-0.6, 0, 0],
    handR: [0.2, 0.3, 0.1], look: [-0.2, 0], lid: 0.3, blink: blinkAt(la, 4, 2.4), mouth: { open: talk(la, 4, 7) * 0.6, smile: 0.3 },
  }));
  st.teal.root.rotation.y = 0.3;
  const lean = smooth(0.9, 1.3, la);
  st.bald.setPose(pose(POSE_SIT, {
    spine: [0.1 + lean * 0.2, -0.2, 0], head: [0.05, -0.2, 0.05], rSh: [-0.7, 0, 0.2], rEl: [-1.3, 0, 0.4], lSh: [-0.7, 0, 0.2], lEl: [-1.4, 0, 0.5],
    handL: [0.5, 0.2, 0.4], handR: [0.5, 0.2, 0.4], look: [-0.1, -0.05], lid: 0.3, browUp: [0.5, 0.5], blink: blinkAt(la, 6, 2.7), mouth: { open: 0.05, smile: -0.1 },
  }));
  st.bald.root.rotation.y = -0.35;
  st.mid.setPose(pose(POSE_SIT, { spine: [0.2 + lean * 0.3, 0.2, 0], head: [0, 0.2, 0], look: [0.2, 0], blink: blinkAt(la, 8) }));
  return { focus: 1.36, blur: 16, maxCoc: 34, exposure: 1.0, bloom: 0.7, bloomThreshold: 0.8, rim: '#ffb070', rimAmt: 0.9, gain: [1.06, 0.96, 0.88], saturation: 1.08 };
}

STAGES.crowd = () => {
  const scene = new THREE.Scene();
  const st = { scene, camera: new THREE.PerspectiveCamera(35, W / H, 0.05, 60), clearColor: 0x100604 };
  scene.background = C('#2a0e08');
  makeRoomShell(scene, { wall: '#8a1c18', backZ: -0.8 });
  const wr = makeWreath(0.32); wr.position.set(-0.35, 1.72, -0.72); scene.add(wr);
  const bow = makeBow('#c81a26', 0.1); bow.position.set(-0.35, 1.42, -0.62); scene.add(bow);
  M(new THREE.BoxGeometry(0.14, 2.9, 0.14), MAT.cream, scene, [0.95, 1.45, -0.6]);
  M(new THREE.PlaneGeometry(2.5, 2.9), matStd('#e8d8b8', 0.8), scene, [2.25, 1.45, -1.2]);
  scene.add(makeStringLights(sagCurve(V3(-2.5, 2.35, -0.3), V3(2.5, 2.35, -0.3), 0.2), { count: 22, palette: 'warm', size: 0.025, seed: 7 }));
  scene.add(makeStringLights(sagCurve(V3(-2.5, 2.5, 0.6), V3(2.5, 2.5, 0.6), 0.15), { count: 18, palette: 'warm', size: 0.025, seed: 8 }));
  // the turkey guy
  const tg = makeCast('turkeyGuy'); scene.add(tg.root); st.tg = tg;
  const plat = new THREE.Group(); scene.add(plat); st.plat = plat;
  M(CYL(32), matPhys('platter', { color: '#c85a34', roughness: 0.3, clearcoat: 0.8 }), plat, [0, 0, 0], null, [0.32, 0.03, 0.32]);
  const tk = makeTurkey(0.9, true); tk.position.y = 0.02; plat.add(tk);
  const gar = makePlatter(0.3, true); plat.add(gar);
  // crowd heads (foreground, deep blur)
  st.crowd = [];
  const specs = [[41, true, null], [42, false, '#7a3a4a'], [43, true, null], [44, false, '#4a4a5a'], [45, true, null], [46, false, null], [47, true, '#6a2a2a'], [48, false, null]];
  specs.forEach(([sd, grey, beanie], i) => { const p = makeExtra(sd, { grey, beanie }); scene.add(p.root); st.crowd.push(p); p.setPose(pose(POSE_STAND, { look: [0.3, 0.2] })); });
  scene.add(new THREE.HemisphereLight('#ffc890', '#3a1408', 0.5));
  const key = new THREE.SpotLight('#ffd2a0', 10, 10, 0.6, 0.6, 1.5); key.position.set(0.8, 2.7, 2.2); key.target.position.set(0, 1.5, 0); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  const back = new THREE.PointLight('#ffa060', 4, 5, 1.5); back.position.set(0.5, 2.2, -0.3); scene.add(back);
  const fill = new THREE.PointLight('#ffd8b0', 4, 5, 1.2); fill.position.set(0.1, 1.7, 1.9); scene.add(fill);
  return st;
};
function shot4(ctx) {
  const st = ctx.stage, lt = ctx.lt, la = ctx.lta;
  // handheld whip: yaw sweeps, with jitter
  const yaw = key(lt, [[0, -0.22], [0.25, 0.02], [0.7, 0.05], [1.0, -0.06], [1.5, -0.02]], ease.io) + 0.015 * noise1(lt * 9, 1);
  const pitch = 0.12 + 0.02 * noise1(lt * 7, 2);
  const cp = V3(0.1 + lt * 0.12, 1.42 + 0.01 * noise1(lt * 5, 3), 2.3);
  st.camera.position.copy(cp);
  st.camera.lookAt(cp.x + Math.sin(yaw) * 3, cp.y + Math.sin(pitch) * 3, cp.z - Math.cos(yaw) * 3);
  st.camera.setFocalLength(30);
  // turkey guy hoists the platter, startled, stumbles right
  const tg = st.tg;
  const stum = ease.io(inv(0.75, 1.5, la));
  tg.root.position.set(lerp(-0.05, 0.35, stum), 0, 0.15);
  tg.root.rotation.y = lerp(0.2, -0.5, stum);
  tg.setPose(pose(POSE_STAND, {
    spine: [-0.1, 0, lerp(0, -0.15, stum)], head: [-0.15, lerp(-0.2, 0.4, stum), 0.1],
    rSh: [-2.9, 0, 0.3], rEl: [-0.7, 0, 0], lSh: [-2.9, 0, 0.3], lEl: [-0.7, 0, 0], handL: [0.3, 0.2, 0.2], handR: [0.3, 0.2, 0.2],
    look: [lerp(0.4, -0.3, stum), 0.2], lid: -0.2, browUp: [0.9, 0.9], mouth: { open: 0.5, smile: -0.3, wide: 0.9, teethU: 0.8, teethL: 0.5 },
  }));
  tg.root.updateMatrixWorld(true);
  const hp = V3(); tg.head.getWorldPosition(hp);
  st.plat.position.set(hp.x + 0.02, hp.y + 0.34, hp.z + 0.02);
  st.plat.rotation.set(0.15, 0, lerp(0.05, -0.35, stum));
  // crowd bob past the lens (foreground)
  const pos = [[-0.95, 1.45], [1.0, 1.55], [-1.35, 0.85], [1.4, 0.95], [-0.7, 0.45], [0.8, 0.35], [-1.7, 0.2], [1.7, 0.1]];
  st.crowd.forEach((p, i) => {
    const [x, z] = pos[i];
    p.root.position.set(x + lt * 0.12 * (i % 2 ? 1 : -0.6), (z > 1.2 ? -0.4 : -0.1) + 0.04 * Math.sin(la * 6 + i), z);
    p.root.rotation.y = (i % 3 - 1) * 0.6 + PI * (i % 2);
    p.setPose(pose(POSE_STAND, { head: [0.1 * Math.sin(la * 3 + i), 0.3 * Math.sin(la * 2 + i), 0], look: [0.2, 0.1], mouth: { open: 0.15 * (i % 2), smile: 0.2 } }));
  });
  return { focus: 2.2, blur: 18, maxCoc: 36, exposure: 1.0, bloom: 0.7, bloomThreshold: 0.8, rim: '#ffb070', rimAmt: 0.8, gain: [1.06, 0.95, 0.88], saturation: 1.05 };
}
SHOTS.push({ n: 3, name: 'Auntie takes the photo', f0: 98, f1: 136, stage: 'auntie', update: shot3 });
SHOTS.push({ n: 4, name: 'Chaos whip-pan', f0: 136, f1: 172, stage: 'crowd', update: shot4, mb: 5 });
SHOTS.push({ n: 6, name: 'Drone launch', f0: 236, f1: 288, stage: 'fire', update: shot6 });
