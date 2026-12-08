// ===================== shot 5: the buffet =====================

// world position of a screen pixel on the layout camera, as an array
const wp = (cam, px, py, z) => P(cam, px, py, z).toArray();
// place any prop so that 1 local unit covers `pxPerUnit` screen pixels at depth z
function put(obj, cam, px, py, z, pxPerUnit, rx = 0, ry = 0, rz = 0) {
  obj.position.copy(P(cam, px, py, z));
  obj.scale.setScalar(S(cam, pxPerUnit, z));
  obj.rotation.set(rx, ry, rz);
  return obj;
}

// the dining room with the long buffet table. Table top at y = -2.4.
function buffetRoom(scene, base, { wall = '#862414', cloth = '#6e3a2a', curtainColor = '#d3b690', lightColors = [WARM], seed = 3 } = {}) {
  const z = -4.6;
  const u = (px) => S(base, px, z);
  const wallMesh = wallPlane(scene, 0, 0, z, 40, 22, wall);
  const windows = [];
  for (const px of [385, 815]) {
    const q = P(base, px, 230, z + 0.1);
    const w = windowPane(scene, q.x, q.y, q.z, u(95), u(330), { gain: 0.34, bars: [1, 2], frame: '#c8b8a0' });
    windows.push(w);
  }
  const curtains = [];
  for (const [px, side] of [[150, 1], [305, -1], [880, 1], [1040, -1]]) {
    const q = P(base, px, 245, z + 0.4);
    curtains.push(curtain(scene, q.x, q.y, q.z, u(95), u(400), curtainColor, { folds: 3, depth: 0.16, side, seed: px }));
  }
  {
    const a = P(base, 612, 215, z + 0.15), b = P(base, 1218, 190, z + 0.2), c = P(base, 35, 205, z + 0.2);
    framedPicture(scene, a.x, a.y, a.z, u(190), u(120), 4);
    framedPicture(scene, b.x, b.y, b.z, u(150), u(200), 1);
    framedPicture(scene, c.x, c.y, c.z, u(120), u(190), 2);
  }
  const sw = (px, py) => wp(base, px, py, z + 0.9);
  garland(scene, [sw(-60, 40), sw(220, 100), sw(450, 72), sw(620, 98), sw(790, 72), sw(1000, 100), sw(1190, 70), sw(1340, 30)], { n: 280, size: 0.55, berries: 110, cones: 6, seed: seed + 60 });
  const bowM = mcached('redBow', () => glossy('#c01420', { rough: 0.35 }));
  for (const px of [450, 790]) {
    const g = group(scene, ...sw(px, 78));
    g.position.z += 0.5;
    g.scale.setScalar(u(30));
    for (const s of [-1, 1]) {
      mesh(SPH(0.6, 20, 14), bowM, g, s * 0.62, 0.06, 0, { s: [1, 0.62, 0.45], r: [0, 0, s * 0.35] });
      mesh(RBOX(0.34, 1.3, 0.2, 0.08), bowM, g, s * 0.3, -0.7, -0.05, { r: [0, 0, s * 0.35] });
    }
    mesh(SPH(0.28, 14, 10), bowM, g, 0, 0, 0.2);
  }
  const lw = (px, py) => wp(base, px, py, z + 1.2);
  const string = lightString(scene, [lw(-80, -5), lw(160, 34), lw(330, 8), lw(520, 40), lw(700, 20), lw(880, 55), lw(1060, 30), lw(1200, 62), lw(1360, 40)], 44, 0.15, { k: 9, halo: 3.4, colors: lightColors, seed });

  // table
  const clothM = std(cloth, { roughness: 0.85 });
  mesh(RBOX(17, 0.3, 5.2, 0.06), clothM, scene, 0, -2.55, 1.9);
  mesh(RBOX(7.2, 0.06, 1.7, 0.02), std('#d8ccb8', { roughness: 0.8 }), scene, -0.2, -2.38, 0.3);
  mesh(RBOX(17, 2.4, 0.2, 0.06), clothM, scene, 0, -3.9, -0.7);

  const chafers = [];
  [[470, '#c8841c'], [665, '#5a7a22'], [862, '#b8401c']].forEach(([px, fill], i) => {
    const c = chafer(scene, 0, 0, 0, { w: 1.34, fill, seed: i + 3 });
    put(c.g, base, px, 588, 0, 126);
    c.g.userData.home = c.g.position.clone();
    chafers.push(c);
  });
  const serving = utensil('spoon');
  scene.add(serving);
  put(serving, base, 390, 468, 0.3, 90, 0, 0, 1.15);

  const plates = plateStack(scene, 0, 0, 0, 8, 1);
  put(plates, base, 270, 640, 1.7, 157);
  const cran = cranberries(scene, 0, 0, 0);
  put(cran, base, 256, 694, 3.3, 180, 0.04, 0.05, 0);
  const beans = greenBeans(scene, 0, 0, 0);
  put(beans, base, 532, 694, 3.3, 235, 0.06, -0.06, 0);
  const corn = cornbread(scene, 0, 0, 0);
  put(corn, base, 962, 716, 3.7, 188, 0, 0.12, 0);
  const mac = macCheese(scene, 0, 0, 0);
  put(mac, base, 1195, 696, 3.0, 152);
  const caddy = cutleryCaddy(scene, 0, 0, 0);
  put(caddy, base, 1150, 618, 0.8, 134);
  const card = mesh(RBOX(1, 0.8, 0.25, 0.05), std('#e8dfd0', { roughness: 0.6 }), scene, ...wp(base, 1032, 580, 0.7));
  card.scale.setScalar(S(base, 88, 0.7));
  card.rotation.y = -0.15;
  mesh(RBOX(0.62, 0.44, 0.06, 0.03), std('#8a5a2a'), card, 0, 0, 0.12);

  return {
    wall: wallMesh, chafers, string, curtains, beans, plates, cran, corn, mac, caddy,
    tick(t) { chafers.forEach((c) => c.tick(t)); },
  };
}

shot('5  buffet disaster', 172, 236, () => {
  const scene = newScene('cosy', '#33100a', 0.55);
  const cam = makeCam(12);
  const base = makeCam(12);
  lights(scene, { sky: '#ffd0b4', ground: '#4a1c10', amb: 0.62, key: '#ffd6b8', keyI: 1.75, fill: 0.35, keyPos: [-4, 6, 9], back: '#ff9850', backI: 2.2, backPos: [5, 5, -7], size: 10 });
  const room = buffetRoom(scene, base);
  point(scene, '#ffb870', 7, 0, 0.5, 2.5, 10);

  // flying food
  const bird = turkeyPlatter({ wood: false });
  scene.add(bird.g);
  const roast = bird.bird.children[0].material.clone();
  roast.color.set('#8a6250');
  Object.assign(roast, { roughness: 0.62, clearcoat: 0.14, envMapIntensity: 0.7 });
  roast.onBeforeCompile = bird.bird.children[0].material.onBeforeCompile;
  roast.customProgramCacheKey = bird.bird.children[0].material.customProgramCacheKey;
  bird.bird.children[0].material = roast;
  const womanPlate = group(scene);
  plate(womanPlate, 0, 0, 0, 1);
  const yams = [];
  for (let i = 0; i < 9; i++) {
    const y = sweetPotato(i + 2);
    womanPlate.add(y);
    y.position.set(Math.cos(i * 2.4) * 0.22 * Math.sqrt(i / 3), 0.16 + (i % 3) * 0.06, Math.sin(i * 2.4) * 0.22 * Math.sqrt(i / 3));
    y.scale.setScalar(0.95);
    y.userData.home = y.position.clone();
    yams.push(y);
  }
  const beretPlate = group(scene);
  plate(beretPlate, 0, 0, 0, 1);
  broccoli(3).position.set(-0.18, 0.2, 0);
  const b1 = broccoli(3), b2 = broccoli(5, true), b3 = broccoli(7);
  b1.position.set(-0.2, 0.16, 0.05);
  b2.position.set(0.12, 0.17, 0);
  b3.position.set(0.02, 0.14, 0.2);
  beretPlate.add(b1, b2, b3);
  const cardPlate = group(scene);
  plate(cardPlate, 0, 0, 0, 1);
  const floret = broccoli(11, true);
  const floretG = broccoli(13);
  const ladle = utensil('ladle');
  const tongs = utensil('tongs');
  const fork = utensil('fork');
  const knife = utensil('knife');
  scene.add(floret, floretG, ladle, tongs, fork, knife);

  const steam = puffs(scene, { n: 14, seed: 5, color: '#e8d8c8', opacity: 0.12, size: 0.9 });
  const smokeA = puffs(scene, { n: 70, seed: 8, color: '#9c7e6e', opacity: 0.84, size: 1.7 });
  const smokeB = puffs(scene, { n: 52, seed: 9, color: '#9a7a68', opacity: 0.78, size: 1.75 });
  const smokeC = puffs(scene, { n: 30, seed: 10, color: '#a88c7e', opacity: 0.8, size: 1.8 });

  return (t) => {
    mood('cosy');
    const s = onTwos(t);
    room.tick(t);
    const jolt = t > 8.08 ? Math.exp(-(t - 8.08) * 6) : 0;
    cam.position.set(wob(t * 0.7, 3) * 0.03 + Math.sin(t * 47) * jolt * 0.07, Math.cos(t * 39) * jolt * 0.09, 12 - smooth(7.2, 9.8, t) * 0.12);

    // ---- woman ----
    const up = smooth(7.9, 8.15, s);
    const wy = lerp(190, 196, up);
    const w = at(scene, 'woman', base, 246, wy, 75, -1.8, kf(s, [[7.4, 0.1], [7.7, -0.18], [8.2, 0.15], [9.4, 0.05]]));
    idle(w, t, 41, {
      lookX: kf(s, [[7.2, 0.55], [7.55, 0.5], [7.75, -0.6], [8.1, 0.2], [8.45, 0.55], [9.2, 0.4]]),
      lookY: kf(s, [[8.2, 0], [8.45, -0.35], [9.2, -0.1]]),
      wide: kf(s, [[7.6, 0], [7.85, 0.9], [8.6, 0.4], [9.2, 0]]),
      blink: 0,
      brow: kf(s, [[7.6, 0.1], [7.85, 0.8], [9.2, 0.15]]),
      smile: kf(s, [[7.2, 0.25], [7.8, -0.1], [9.3, -0.15]]),
      jaw: kf(s, [[7.8, 0], [8.05, 0.4], [8.5, 0.08]]),
      droop: kf(s, [[7.6, 0.25], [7.85, 0]]),
    }, [0, kf(s, [[8.0, 0], [8.5, 0.08]]), kf(s, [[7.9, 0.04], [8.1, -0.1], [9.0, -0.04]])]);
    arm(w, 'R', base, [lerp(108, 160, up), lerp(392, 420, up), 0.4], [lerp(158, 322, up), lerp(418, 302, up), lerp(1.7, 1.3, up)], up > 0.5 ? 'open' : 'cup', up > 0.5 ? [0.45, 0.9, 0] : [0.9, 0.1, 0.4], up > 0.5 ? [0.5, -0.2, 0.8] : [0, 1, 0]);
    arm(w, 'L', base, [lerp(372, 430, up), lerp(398, 372, up), 0.4], [lerp(336, 442, up), lerp(418, 290, up), lerp(1.7, 1.3, up)], 'cup', up > 0.5 ? [-0.3, 0.95, 0] : [-0.9, 0.1, 0.4], up > 0.5 ? [-0.7, 0, 0.6] : [0, 1, 0]);
    put(womanPlate, base, lerp(247, 388, up), lerp(412, 226, up) + Math.sin(s * 9) * 3 * up, lerp(-0.2, -0.5, up), lerp(155, 138, up), lerp(0.16, 1.42, up), 0, lerp(0, -0.12, up));
    const caught = smooth(8.02, 8.18, t);
    yams.forEach((y, i) => {
      y.visible = t > 8.02;
      y.position.copy(y.userData.home);
      y.position.y += (1 - caught) * (1.5 + i * 0.35);
      y.position.x -= (1 - caught) * (0.8 + (i % 3) * 0.2);
    });

    // ---- man in the beret ----
    const grin = smooth(8.98, 9.18, s);
    const be = at(scene, 'beret', base, 614, 172 + kf(s, [[8.0, 0], [8.2, 12], [8.9, 4], [9.1, -6]]), 90, -1.9, 0);
    idle(be, t, 42, {
      smile: kf(s, [[7.2, 0.3], [7.9, 0], [8.4, 0.85], [9.3, 1.0]]),
      jaw: kf(s, [[7.9, 0], [8.1, 0.5], [8.35, 0.12], [9.0, 0.15], [9.2, 0.42]]),
      wide: kf(s, [[7.9, 0], [8.1, 0.5], [8.6, 0]]),
      brow: kf(s, [[7.9, 0], [8.1, 0.7], [9.2, 0.5]]),
      lookY: kf(s, [[7.2, -0.3], [8.0, 0.1], [9.0, 0]]),
    }, [kf(s, [[7.2, 0.12], [8.0, 0], [9.1, 0.08]]), kf(s, [[7.2, 0.1], [8.0, -0.06]]), kf(s, [[8.0, 0], [8.2, 0.16], [8.9, 0.1], [9.1, -0.06]])]);
    const drop = smooth(7.95, 8.15, s) * (1 - grin);
    const lx = lerp(lerp(452, 440, drop), 474, grin), ly = lerp(lerp(374, 520, drop), 330, grin);
    const rx = lerp(lerp(704, 720, drop), 778, grin), ry = lerp(lerp(358, 520, drop), 334, grin);
    arm(be, 'R', base, [lerp(405, 432, grin), lerp(425, 428, grin), 0.4], [lx, ly, 1.2], grin > 0.5 ? 'fist' : 'cup', grin > 0.5 ? [0.15, 0.98, 0.1] : [0.4, 0.6, 0.5], grin > 0.5 ? [0.3, 0, 1] : [0, 1, 0]);
    arm(be, 'L', base, [lerp(790, 832, grin), lerp(420, 428, grin), 0.4], [rx, ry, 1.2], grin > 0.5 ? 'fist' : 'pinch', grin > 0.5 ? [-0.15, 0.98, 0.1] : [-0.6, 0.6, 0.3], grin > 0.5 ? [-0.3, 0, 1] : [0, 0, 1]);
    beretPlate.visible = t < 8.05;
    put(beretPlate, base, 430, 352, -0.35, 126, 0.3, 0, 0.05);
    fork.visible = knife.visible = grin > 0.5;
    put(fork, base, lx + 2, ly - 85, -0.2, 165, 0, 0.15, 0.04);
    put(knife, base, rx + 2, ry - 85, -0.2, 165, 0, -0.1, -0.06);

    // ---- man in the cardigan ----
    const gape = smooth(7.85, 8.08, s);
    const duck = smooth(8.78, 8.96, s) * (1 - smooth(9.08, 9.24, s));
    const cx = 1010 - gape * 28 + smooth(8.3, 8.6, s) * 20 - grin * 18;
    const cy = 264 - gape * 22 + duck * 95 + smooth(8.35, 8.6, s) * 16;
    const cg = at(scene, 'cardigan', base, cx, cy, 87, -1.7, -0.1);
    idle(cg, t, 43, {
      wide: kf(s, [[7.8, 0], [8.05, 1], [8.45, 0.45], [9.2, 0.1]]),
      jaw: kf(s, [[7.8, 0], [8.05, 0.95], [8.3, 0.8], [8.5, 0.05]]),
      brow: kf(s, [[7.2, -0.1], [8.05, 1], [8.5, 0.2], [9.3, 0.1]]),
      browIn: kf(s, [[7.2, 0.2], [8.0, 0]]),
      lookX: kf(s, [[7.2, -0.4], [8.0, -0.5], [8.4, -0.7], [9.25, 0.65]]),
      lookY: kf(s, [[7.2, -0.35], [7.9, 0], [9.25, 0.2]]),
      smile: kf(s, [[7.2, 0.15], [8.4, -0.1]]),
      droop: kf(s, [[7.2, 0.35], [7.9, 0.1], [9.0, 0.25]]),
    }, [kf(s, [[7.2, -0.1], [8.0, -0.2], [9.1, 0.05], [9.3, 0.12]]), kf(s, [[7.2, 0.12], [8.0, -0.05]]), kf(s, [[7.2, -0.04], [8.05, 0.1], [9.0, -0.08]])]);
    const high = smooth(7.95, 8.12, s) * (1 - smooth(9.0, 9.2, s));
    const mid = smooth(8.35, 8.55, s);
    arm(cg, 'R', base, [lerp(882, 868, gape), lerp(448, 430, gape), 0.5], [lerp(940, 936, gape), lerp(412, 405, gape) + duck * 90 + grin * 140, 1.35], gape > 0.5 ? 'relaxed' : 'pinch', [0.7, 0.7, 0], [0.1, 0, 1]);
    arm(cg, 'L', base, [lerp(1150, 1196, high), lerp(465, 356, high), 0.5], [lerp(1072, lerp(1232, 1196, mid), high), lerp(480, lerp(186, 288, mid), high), 1.2], high > 0.5 ? (mid > 0.5 ? 'fist' : 'splay') : 'cup', high > 0.5 ? [0.1, 1, 0] : [-0.9, 0.1, 0.4], high > 0.5 ? [-0.2, 0, 1] : [0, 1, 0]);
    cardPlate.visible = t < 7.98 || t > 9.15;
    put(cardPlate, base, 1044, 470, -0.1, 140, 0.18, 0, 0);

    // ---- the airborne turkey ----
    bird.g.visible = t > 7.5;
    const bpx = kf(t, [[7.5, -190], [7.75, 22], [7.92, 150, 'lin'], [8.1, 330, 'lin'], [8.3, 522, 'out2']]);
    const bpy = kf(t, [[7.5, 150], [7.75, 235], [7.92, 300], [8.1, 470, 'in2'], [8.3, 655, 'out2']]);
    const bz = kf(t, [[7.75, -0.4], [8.3, 2.2]]);
    const flip = kf(t, [[7.7, 0], [7.92, -1.9, 'lin'], [8.1, -4.6, 'lin'], [8.3, -Math.PI * 2, 'out2']]);
    const bounce = t > 8.3 ? Math.abs(Math.sin((t - 8.3) * 17)) * Math.exp(-(t - 8.3) * 7) : 0;
    put(bird.g, base, bpx, bpy - bounce * 45, bz, kf(t, [[7.75, 105], [8.3, 160]]), 0.14, -0.12, flip);

    // ---- everything else that gets knocked about ----
    const k = smooth(8.02, 8.2, t) * (1 - smooth(8.55, 8.9, t));
    room.chafers[2].g.position.copy(room.chafers[2].g.userData.home).add(V3(0, k * 0.15, 0));
    room.chafers[2].g.rotation.z = -k * 0.2;
    room.chafers[0].g.rotation.z = k * 0.07;
    const toss = clamp((t - 7.98) / 0.62);
    if (toss > 0 && toss < 1) {
      put(room.beans, base, lerp(560, 760, toss), 694 - Math.sin(toss * Math.PI) * 130, 3.3, 235, 0.3 * Math.sin(toss * Math.PI), -0.06, Math.sin(toss * Math.PI) * 0.55);
    } else put(room.beans, base, 532, 700, 3.3, 235, 0.06, -0.06, 0);
    room.beans.visible = t < 8.3;
    ladle.visible = t > 7.96 && t < 8.62;
    const lu = clamp((t - 7.96) / 0.66);
    put(ladle, base, lerp(520, 1330, lu * lu), lerp(280, 760, lu * lu), 1.2, 220, 0, 0, kf(t, [[7.96, 1.75], [8.18, 1.9], [8.62, 4.6]]));
    tongs.visible = t > 8.0 && t < 8.7;
    put(tongs, base, lerp(900, 1250, lu), lerp(430, 120, Math.sin(lu * 2.2)), -0.6, 130, 0, 0, lu * 7);
    floret.visible = t > 8.0 && t < 9.1;
    const fu = smooth(8.28, 8.5, t);
    put(floret, base, lerp(kf(t, [[8.0, 860], [8.2, 790]]), 1004, fu), lerp(kf(t, [[8.0, 330], [8.2, 228]]), 150, fu) - Math.sin(fu * Math.PI) * 80, -0.8, 100, 0, 0, t * 4 * (1 - fu));
    floretG.visible = t > 8.2 && t < 9.0;
    put(floretG, base, kf(t, [[8.2, 720], [8.5, 678], [9.0, 690]]), kf(t, [[8.2, 130], [8.5, 262], [8.75, 330], [9.0, 640, 'in2']]), 0.6, 120, 0.3, 0, t * 1.7);

    // steam from the pans, then the smoke from the crash
    steam(t, { from: [-0.3, -1.4, 0.4], rise: 0.8, life: 2.2, spread: 1.6, grow: 1.5, t0: 5 });
    smokeA(t, { from: [0.0, -1.6, 2.7], rise: 0.9, drift: [1.35, 0, 0], life: 1.15, spread: 1.8, grow: 1.6, amount: kf(t, [[8.12, 0], [8.35, 1], [9.2, 0.95], [9.8, 0.75]]), t0: 7.2 });
    smokeC(t, { from: [-3.9, -1.7, 1.8], rise: 1.7, drift: [0.5, 0, 0], life: 1.2, spread: 1.0, grow: 1.5, amount: kf(t, [[7.72, 0], [7.92, 1], [8.15, 0.8], [8.5, 0]]), t0: 6.8 });
    smokeB(t, { from: [3.5, -2.2, 2.2], rise: 2.5, drift: [0.35, 0, 0], life: 1.6, spread: 0.9, grow: 1.3, amount: kf(t, [[8.5, 0], [9.0, 1], [9.8, 1]]), t0: 6.9 });

    return {
      scene, cam,
      dof: { focus: cam.position.z + 0.9, aperture: 20 },
      grade: { ...WARM_GRADE, exposure: 0.84, tint: [1.05, 0.96, 0.94], bloom: 0.26, lift: [0.05, 0.016, 0.018], contrast: 1.05, vignette: 0.6 },
    };
  };
});
