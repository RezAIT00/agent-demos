// ===================== shots 1-4 =====================

// the fireplace wall: mantel, stockings, garland, candles, fire. Fireplace floor sits at y = -3.25.
function hearthWall(scene, { stockings = true, garlands = true, candles = true, fire = 1, wall = '#8c1d17', stockX = [-2.2, -0.74, 0.74, 2.2], stockS = 0.86, glowEdge = 1, stockY = 4.42, lift = 0, pilasterX = 3.55, cream } = {}) {
  const root = group(scene, 0, -3.25, 0);
  const fp = fireplace(root, { fire, pilasterX, lift, ...(cream ? { cream } : {}) });
  const swing = [];
  if (stockings) {
    stockX.forEach((x, i) => swing.push(stocking(root, x, stockY, 0.55, i % 2, { rz: (i - 1.5) * 0.03, s: stockS, glowEdge })));
  }
  if (garlands) {
    garland(root, [[-4.7, 3.9, 0.5], [-4.35, 4.95, 0.7], [-2.9, 5.12, 0.55], [-1.3, 5.0, 0.6], [0.2, 5.15, 0.55], [1.7, 5.0, 0.6], [3.1, 5.15, 0.55], [4.35, 4.9, 0.7], [4.8, 3.4, 0.5]], { n: 330, size: 0.68, berries: 190, cones: 12, seed: 15 });
  }
  if (candles) {
    candle(root, -3.78, 5.0, 0.05, 0.95, 0.15);
    candle(root, -3.05, 4.95, -0.1, 1.2, 0.15);
    candle(root, 3.42, 4.98, -0.05, 1.1, 0.15);
  }
  if (wall) {
    wallPlane(root, 0, 12.1, -0.9, 40, 14, wall);
    for (const s of [-1, 1]) wallPlane(root, s * 14.4, 3, -0.9, 20, 8.5, wall);
  }
  return {
    root,
    stock: swing,
    tick(t) {
      fp.tick(t);
      swing.forEach((g, i) => (g.rotation.z = (i - 1.5) * 0.03 + Math.sin(onTwos(t) * 1.7 + i * 2) * 0.012));
    },
  };
}

// ---------- shots 1 + 2: one pull-back from the fire to the posed siblings ----------
shot('1-2  fire open → family photo', 0, 98, () => {
  const scene = newScene('warm', '#1a0503', 0.45);
  const cam = makeCam(12);
  const base = makeCam(12);
  const set = hearthWall(scene, { cream: '#b8945e' });
  woodFloor(scene, -3.8, { base: '#7a3c1c', z: 5, d: 16 });
  const blaze = haloSprite('#ff8a14', 5.6, 1.15, 0.8);
  blaze.position.set(0, -2.0, 0.45);
  scene.add(blaze);
  const dim = [[0, 0.42], [0.9, 0.6], [1.6, 1]];
  const L = lights(scene, { amb: 0.85, key: '#ffd0a4', keyI: 2.0, keyPos: [-4, 4, 11], back: '#ff6a14', backI: 3.2, backPos: [3, 3, -6] });
  const fireFill = point(scene, '#ff7a18', 22, 0, -1.5, 0.55, 9);
  point(scene, '#ff9a40', 8, -5.2, 0.5, 2.5, 8);
  const sill = point(scene, '#ffb868', 12, 0, -2.55, 2.1, 6);
  const lensFill = point(scene, '#c4d4e4', 0, 1.2, 1.0, 10.4, 7);
  const badgeTv = tvSet(scene, 6.6, 3.6, 'badge', { gain: 0.95 });
  badgeTv.g.position.set(0.25, 4.15, -0.55);
  const xmas = tree(scene, { h: 8.2, rad: 2.5, seed: 31, branches: 330, lights: 60, ornaments: 30, bulbSize: 0.25, baubleR: 0.2, front: true });
  xmas.g.position.set(-6.1, -3.9, -0.1);
  const hoop = miniHoop(scene, { s: 1.15 });
  hoop.position.set(5.95, 1.5, 0.5);
  hoop.rotation.y = -0.3;
  mesh(CYL(0.09, 0.09, 5, 12), mcached('hoopPole', () => glossy('#8a1016', { rough: 0.4 })), scene, 6.3, -1.3, -0.5);
  garland(scene, [[4.2, 1.4, 0.2], [4.9, 0.2, 0.5], [5.2, -1.2, 0.6], [4.8, -2.2, 0.8]], { n: 60, size: 0.7, berries: 45, cones: 4, seed: 33 });
  present(scene, 4.35, -3.8, 1.2, 1.5, 0.95, 1.1, 'stripes', '#2f8a28', -0.25);
  present(scene, 5.75, -3.8, 0.6, 1.1, 1.7, 1.0, 'red', '#d8b23a', 0.35);
  present(scene, 4.8, -2.85, 1.1, 0.85, 0.6, 0.8, 'diag', '#b01c22', 0.2);
  present(scene, -4.6, -3.8, 1.0, 1.2, 0.9, 1.0, 'flakes', '#c8a02a', 0.3);
  present(scene, -5.8, -3.8, 2.0, 1.3, 1.1, 1.0, 'diag', '#2f8a28', -0.2);

  return (t) => {
    mood('warm');
    set.tick(t);
    badgeTv.draw(t);
    const s = onTwos(t);
    const cp = spline(t, [[0, [0, -2.2, 6.2]], [0.5, [0.04, -2.1, 6.25]], [0.9, [0.1, -1.75, 6.9]], [1.25, [0.17, -1.42, 7.75]], [1.5, [0.2, -1.08, 8.35]], [2.0, [0.06, -0.16, 11.25]], [2.35, [0.0, -0.02, 11.92]], [2.7, [0, 0, 12]], [4.1, [0.02, 0, 11.9]]]);
    cam.position.set(...cp);
    cam.rotation.set(0, 0, 0);

    // Drone Kid slides in from the right, then holds centre
    const bx = kf(t, [[0.5, 2.75], [0.625, 1.92, 'lin'], [0.8, 1.05, 'out'], [1.0, 0.62], [1.25, 0.24], [1.5, 0, 'out2']]);
    const bz = kf(t, [[0.75, 3.25], [1.0, 2.9], [1.25, 2.3], [1.5, 2]]);
    const by = kf(t, [[0.75, 0.62], [1.25, 0.34], [1.55, 0]]);
    const boy = C('boy');
    use(scene, boy.g);
    boy.g.position.set(0.33 + bx, -0.21 + by + Math.sin(s * 3.1) * 0.008, bz);
    boy.g.scale.setScalar(0.79);
    boy.g.rotation.set(0, 0, 0);
    boy.g.visible = t > 0.5;
    const tilt = kf(t, [[2.5, 0], [2.9, -0.2], [3.2, -0.22], [3.45, -0.38]]);
    idle(boy, t, 11, {
      wide: kf(t, [[1.3, 0.7], [2.2, 0.5], [2.8, 0.1]]),
      brow: kf(s, [[1.3, 0.7], [2.4, 0.25], [3.3, 0.5]]),
      browIn: -0.35,
      droop: kf(t, [[1.2, 0], [2.6, 0.18]]),
      lookX: kf(s, [[1.4, 0], [1.9, 0.1], [2.08, 0.65], [2.5, 0.65], [2.65, -0.1], [3.3, 0.5]]),
      lookY: kf(s, [[1.9, 0], [2.08, 0.35], [2.6, 0.05]]),
      jaw: kf(s, [[1.3, 0.05], [1.8, 0.02], [2.5, 0.05], [2.75, 0]]),
      smile: kf(s, [[2.6, -0.1], [3.0, -0.2]]),
    }, [kf(s, [[1.5, 0], [2.2, 0.18], [2.6, 0]]), 0, tilt]);
    boy.headPivot.position.x = -tilt * -0.3;
    const wave = Math.sin(s * 11) * 0.1 * smooth(2.9, 3.1, t) * (1 - smooth(3.5, 3.7, t));
    const up = smooth(0.9, 1.2, s);
    boy.arms.R.set([-0.82, -1.5, -0.05], [lerp(-1.25, -1.6, up) + wave * 0.3, lerp(-2.7, -2.25, up), lerp(0.1, 0.45, up)], [lerp(-1.1, -0.82, up) + wave, lerp(-3.6, -1.28, up), lerp(0.4, 0.98, up)], 'relaxed', up > 0.5 ? [0.35 + wave, 1, 0] : [0.15, -1, 0.1], up > 0.5 ? [0.5, -0.1, 0.8] : [1, 0, 0.3]);
    boy.arms.L.set([0.82, -1.5, -0.05], [1.28, -2.7, 0.1], [1.08, -3.65, 0.4], 'relaxed', [-0.15, -1, 0.1], [-1, 0, 0.3]);

    // sister: bored, then a shrug of one hand
    const sp = kf(t, [[1.3, [-3.3, 0.6]], [1.5, [-2.72, 0.72]], [2.0, [-2.62, 1.2]], [2.65, [-2.08, 1.25]], [3.1, [-2.05, 1.23]], [3.5, [-2.45, 1.16]]]);
    const sis = C('sis');
    use(scene, sis.g);
    sis.g.position.set(sp[0], sp[1], 2);
    sis.g.scale.setScalar(0.77);
    sis.g.visible = t > 1.3;
    sis.g.rotation.set(0, 0.08, 0);
    idle(sis, t, 12, {
      droop: kf(s, [[1.9, 0.55], [2.4, 0.4], [2.7, 0.1], [3.3, 0.45]]),
      lookX: kf(s, [[1.9, 0.55], [2.4, 0.5], [2.7, 0.1], [3.2, 0.6], [3.6, 0.1]]),
      lookY: kf(s, [[2.4, -0.2], [2.7, 0.55], [3.1, 0.4], [3.4, 0]]),
      jaw: kf(s, [[2.55, 0], [2.75, 0.3], [3.0, 0.22], [3.25, 0]]),
      brow: kf(s, [[2.4, 0], [2.75, 0.6], [3.3, 0.1]]),
      smile: -0.2,
    }, [kf(s, [[1.9, 0.2], [2.7, 0], [3.4, 0.12]]), 0, kf(s, [[1.9, 0.08], [2.8, -0.04]])]);
    const lift = kf(s, [[2.35, 0], [2.7, 1, 'back']]);
    sis.arms.R.set([-0.84, -1.58, -0.05], [-1.45 - lift * 0.05, -2.75 + lift * 0.05, 0.2 + lift * 0.3], [-1.22 - lift * 0.45, -3.65 + lift * 1.85, 0.5 + lift * 0.5], lift > 0.5 ? 'cup' : 'relaxed', lift > 0.5 ? [-0.35, 0.85, 0.35] : [0.1, -1, 0], lift > 0.5 ? [0.35, 0.3, 0.8] : [1, 0, 0.3]);
    sis.arms.L.set([0.84, -1.58, -0.05], [1.32, -2.75, 0.1], [1.12, -3.7, 0.4], 'relaxed', [-0.15, -1, 0.1], [-1, 0, 0.3]);

    // teen: rubs his forehead, then hand on hip
    const teen = C('teen');
    use(scene, teen.g);
    const tx = kf(t, [[1.3, 3.5], [1.5, 2.62], [2.2, 2.0], [3.0, 2.12], [3.5, 2.02]]);
    teen.g.position.set(tx, 1.56, 2);
    teen.g.scale.setScalar(0.8);
    teen.g.visible = t > 1.3;
    teen.g.rotation.set(0, -0.1, 0);
    const rub = 1 - smooth(2.15, 2.45, s);
    idle(teen, t, 13, {
      droop: kf(s, [[2.2, 0.8], [2.6, 0.35], [3.3, 0.1]]),
      lookY: kf(s, [[2.2, -0.5], [2.6, -0.1]]),
      lookX: kf(s, [[2.7, 0.25], [3.1, -0.4], [3.5, 0]]),
      brow: kf(s, [[2.2, 0.1], [3.3, 0.2], [3.5, 0.65]]),
      smile: -0.15,
    }, [kf(s, [[2.2, -0.1], [2.8, 0.1], [3.4, 0]]), 0.1 * rub, kf(s, [[2.2, 0.12], [2.7, -0.06]])]);
    const wig = Math.sin(s * 19) * 0.12 * rub;
    const hand = V3(-1.22, -3.8, 0.45).lerp(V3(-0.55 + wig, 0.12, 1.05), rub);
    const elb = V3(-1.55, -2.85, 0.15).lerp(V3(-2.0, -1.05, 0.55), rub);
    teen.arms.R.set([-0.98, -1.72, -0.05], elb.toArray(), hand.toArray(), 'relaxed', rub > 0.5 ? [0.8, 0.55, 0] : [0.1, -1, 0], rub > 0.5 ? [0, 0, -1] : [1, 0, 0.3]);
    teen.arms.L.set([0.98, -1.72, -0.05], [2.2, -2.7, -0.05], [1.05, -3.35, 0.55], 'hold', [-0.85, -0.45, 0.25], [-0.2, -0.1, -1]);

    // Auntie sweeps past the lens
    const au = C('auntie');
    const ax = kf(t, [[3.3, 1760], [3.55, 1510], [3.85, 1000, 'out2'], [4.1, 775]]);
    use(scene, au.g);
    au.g.visible = t > 3.3;
    place(au.g, base, ax, kf(t, [[3.3, -60], [4.1, -105]]), 6.4, 225);
    au.g.rotation.set(0, Math.PI + 0.12, kf(t, [[3.3, 0.14], [4.1, 0.02]]));
    au.face({});
    au.look(0, 0.05, 0);
    au.arms.R.set([-1.38, -1.85, -0.05], [-2.1, -3.2, 0.1], [-1.6, -4.2, 0.9], 'relaxed');
    au.arms.L.set([1.38, -1.85, -0.05], [2.2, -3.0, 0.2], [1.8, -3.9, 1.0], 'relaxed');

    fireFill.intensity = 22 + wob(s * 8, 4) * 6;
    sill.intensity = 12 * (1 - smooth(0.7, 1.4, t));
    L.key.intensity = kf(t, [[0, 0.35], [1.0, 1.1], [2.0, 2.05]]);
    blaze.material.opacity = 0.8 * smooth(0.9, 2.0, t) * (1 + wob(s * 7, 9) * 0.12);
    L.hemi.intensity = 0.85 * kf(t, dim);
    L.fill.intensity = kf(t, [[0, 0], [1.0, 0.5], [1.6, 0.8]]);
    scene.environmentIntensity = 0.45 * kf(t, dim);
    lensFill.intensity = 15 * smooth(3.3, 3.7, t);
    if (t > 3.3) setRim('#ffa42a', lerp(1.5, 0.45, smooth(3.35, 3.8, t)), [0.55, 0.45, -0.3]);
    set.stock.forEach((g) => (g.position.y = 4.42 + kf(t, [[0, 1.0], [0.75, 0.55], [1.3, 0]])));
    const focus = t < 1.5 ? lerp(7.0, cp[2] - bz - 0.5, smooth(0.55, 0.85, t)) : cp[2] - 2.55;
    return {
      scene, cam,
      dof: { focus, aperture: kf(t, [[0, 16], [1.5, 28], [3.35, 28], [3.7, 8]]) },
      grade: { ...WARM_GRADE, exposure: kf(t, [[0, 0.8], [1.2, 0.85], [2.4, 0.85]]), bloom: kf(t, [[0, 0.34], [0.9, 0.3], [1.5, 0.17]]), contrast: kf(t, [[0, 1.12], [2.0, 1.14]]), vignette: kf(t, [[0, 0.72], [2.0, 0.56]]) },
      shutter: t > 3.3 && t < 3.82 ? 0.8 : 0.36,
    };
  };
});

// a pose helper for relatives who only need to sit there and breathe
function sitter(scene, name, cam, px, py, hh, z, t, seed, face = {}, head = [0, 0, 0], yaw = 0, arms = true) {
  const p = at(scene, name, cam, px, py, hh, z, yaw);
  idle(p, t, seed, face, head);
  if (arms) restArms(p, t, seed);
  return p;
}
// warm room dressing used behind close shots: wall, curtains, pictures, soft lamp glows
function roomBackdrop(scene, cam, z, { wall = '#8e231b', curtains = true, pictures = true } = {}) {
  const w = wallPlane(scene, 0, 0, z, 40, 22, wall);
  const at2 = (px, py, dz = 0.2) => P(cam, px, py, z + dz);
  const u = (px) => S(cam, px, z);
  if (curtains) {
    for (const [px, side] of [[500, 1], [900, -1]]) {
      const p = at2(px, 250, 0.35);
      curtain(scene, p.x, p.y, p.z, u(150), u(520), '#d8c09a', { folds: 4, depth: 0.14, side, seed: px });
    }
    const wp = at2(700, 220, 0.1);
    mesh(new THREE.PlaneGeometry(u(280), u(430)), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e0b48a').multiplyScalar(0.55) }), scene, wp.x, wp.y, wp.z);
    for (const px of [655, 750]) {
      const q = at2(px, 130, 0.2);
      mesh(new THREE.PlaneGeometry(u(60), u(200)), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a6aa8').multiplyScalar(0.55) }), scene, q.x, q.y, q.z);
    }
  }
  if (pictures) {
    const a = at2(1180, 170), b = at2(95, 160);
    framedPicture(scene, a.x, a.y, a.z, u(150), u(190), 1);
    framedPicture(scene, b.x, b.y, b.z, u(130), u(160), 2);
  }
  return w;
}

// ---------- shot 3: Auntie raises the camera ----------
shot('3  auntie takes the photo', 98, 136, () => {
  const scene = newScene('cosy', '#3a0c08', 0.55);
  const cam = makeCam(20);
  const base = makeCam(20);
  const L = lights(scene, { sky: '#ffd0b0', ground: '#4a1a10', amb: 1.0, key: '#ffd2ac', keyI: 2.1, keyPos: [-6, 6, 12], back: '#ff8a40', backI: 2.2, backPos: [6, 5, -8], size: 10 });
  roomBackdrop(scene, base, -9);
  const y0 = (px, py, z) => P(base, px, py, z).toArray();
  lightString(scene, [y0(-60, 20, -5), y0(180, 75, -5), y0(330, 30, -5), y0(520, 85, -5), y0(700, 25, -5), y0(920, 80, -5), y0(1100, 28, -5), y0(1340, 90, -5)], 46, 0.17, { k: 9, halo: 2.6 });
  lightString(scene, [y0(0, 90, -7.5), y0(250, 120, -7.5), y0(600, 70, -7.5), y0(1000, 125, -7.5), y0(1300, 60, -7.5)], 20, 0.15, { k: 6, halo: 2.4, seed: 9 });
  const gl = point(scene, '#ffb060', 22, 0, 3.4, -5, 12);
  // cream armchairs
  for (const [px, s] of [[70, -1], [1215, 1]]) {
    const p = P(base, px, 655, -3.2);
    cushion(scene, p.x, p.y, p.z, S(base, 260, -3.2), S(base, 190, -3.2), 1.4, '#cdb28c', { r: 0.5, rz: s * 0.04 });
    cushion(scene, p.x + s * 0.9, p.y + 0.8, p.z - 0.6, S(base, 130, -3.2), S(base, 240, -3.2), 1.0, '#c4a882', { r: 0.45 });
  }
  const cam3 = compactCamera();
  scene.add(cam3);
  const ball = basketball(1);
  scene.add(ball);

  return (t) => {
    mood('cosy');
    const s = onTwos(t);
    const lt = t - 98 / FPS;
    cam.position.set(kf(t, [[4.08, -0.05], [5.67, 0.06]]), 0, kf(t, [[4.08, 20.2], [5.0, 19.7], [5.67, 19.55]]));

    const hx = kf(s, [[4.1, 532], [4.4, 560], [4.62, 632], [4.95, 656], [5.7, 662]]);
    const hy = kf(s, [[4.1, 102], [4.4, 108], [4.62, 142], [4.95, 180], [5.7, 186]]);
    const au = at(scene, 'auntie', base, hx, hy, 176, 0, kf(s, [[4.1, 0.08], [4.9, 0]]));
    const talk = (s < 4.75 ? Math.abs(Math.sin(s * 14)) * 0.45 : 0);
    idle(au, t, 21, {
      jaw: talk, smile: kf(s, [[4.1, 0.55], [4.7, 0.3], [5.0, 0.1]]),
      brow: kf(s, [[4.1, 0.6], [4.65, 0.9], [4.95, 0.15], [5.35, 0.4]]),
      lookY: kf(s, [[4.75, 0], [4.95, -0.5], [5.4, -0.55], [5.55, -0.2]]),
      droop: kf(s, [[4.8, 0.1], [5.0, 0.35]]),
    }, [0, kf(s, [[4.75, 0], [5.0, 0.1]]), kf(s, [[4.1, 0.1], [4.7, -0.02], [5.0, 0]])], 0.6);
    const cx = kf(s, [[4.1, 652], [4.45, 668], [4.62, 690], [4.78, 690], [5.0, 662, 'back']]);
    const cy = kf(s, [[4.1, 512], [4.45, 528], [4.62, 536], [4.78, 530], [5.0, 434, 'back']]);
    const shake = Math.sin(s * 13) * 3 * (1 - smooth(5.0, 5.2, s));
    // camera sits in front of the scarf
    const cz = 2.55;
    const cp = P(base, cx + shake, cy, cz);
    cam3.position.copy(cp);
    cam3.scale.setScalar(S(base, 172, cz));
    cam3.rotation.set(kf(s, [[4.1, 0.1], [5.0, 0]]), kf(s, [[4.1, -0.3], [4.8, -0.08], [5.0, 0]]), kf(s, [[4.1, 0.22], [4.62, 0.16], [5.0, 0]]));
    const zl = cz / au.g.scale.x - 0.15;
    const wave = smooth(4.38, 4.62, s);
    const gx = lerp(318, cx - 138, wave), gy = lerp(398, cy + 42, wave);
    arm(au, 'R', base, [lerp(250, 432, wave), lerp(570, 650, wave), 0.9], [gx + Math.sin(s * 12) * 9 * (1 - wave), gy, lerp(1.4, zl, wave)], wave > 0.5 ? 'hold' : 'splay', wave > 0.5 ? [0.92, 0.38, 0] : [0.2, 0.95, 0], wave > 0.5 ? [0.1, 0, -1] : [0.2, 0, 1]);
    arm(au, 'L', base, [cx + 268, cy + 175, 0.9], [cx + 140, cy + 38, zl], 'hold', [-0.92, 0.38, 0], [-0.1, 0, -1]);

    const tx = kf(s, [[4.1, 278], [4.65, 232], [5.0, 174], [5.5, 218]]);
    const ty = kf(s, [[4.1, 228], [4.65, 196], [5.0, 232], [5.5, 218]]);
    const teal = at(scene, 'teal', base, tx, ty + 24, 126, -4.2, 0.22);
    idle(teal, t, 31, { jaw: s < 4.7 ? Math.abs(Math.sin(s * 9 + 1)) * 0.35 : 0, brow: kf(s, [[4.5, 0.3], [5.0, 0.8], [5.4, 0]]), lookX: kf(s, [[4.6, 0.5], [5.1, 0.35]]), smile: 0.2 }, [kf(s, [[4.1, 0.15], [5.0, 0.25]]), 0, kf(s, [[4.1, -0.12], [5.0, 0.06]])]);
    const rest = smooth(4.75, 5.0, s);
    arm(teal, 'R', base, [lerp(62, 40, rest), lerp(455, 440, rest), 0.4], [lerp(66, 128, rest) + Math.sin(s * 8) * 8 * (1 - rest), lerp(352, 548, rest), lerp(0.9, 1.3, rest)], rest > 0.5 ? 'relaxed' : 'fist', rest > 0.5 ? [0.7, -0.5, 0] : [0, 1, 0]);
    arm(teal, 'L', base, [tx + 120, ty + 190, 0.2], [tx + 80, ty + 280, 0.9]);

    const bx = kf(s, [[4.1, 984], [4.65, 990], [5.0, 1038], [5.5, 1010]]);
    const by = kf(s, [[4.1, 244], [4.65, 232], [5.0, 204], [5.5, 232]]);
    const bald = at(scene, 'bald', base, bx, by + 14, 128, -4.0, -0.18);
    idle(bald, t, 32, { brow: kf(s, [[4.1, 0.3], [4.9, 0.7], [5.4, 0.1]]), browIn: -0.3, lookX: kf(s, [[4.8, -0.4], [5.1, -0.55]]), smile: kf(s, [[4.9, -0.1], [5.1, 0.5]]) }, [-0.12, 0.05, kf(s, [[4.1, 0.05], [5.0, -0.14], [5.5, -0.02]])]);
    const roll = smooth(4.82, 5.02, t);
    const ballX = lerp(1052, 1176, roll), ballY = lerp(528, 566, roll);
    const bp = P(base, ballX, ballY, -1.9);
    ball.position.copy(bp);
    ball.scale.setScalar(S(base, 66, -1.9));
    ball.rotation.set(0.4, 0.6 + roll * 2.2, -roll * 1.4);
    arm(bald, 'R', base, [bx - 120, by + 200, 0.5], [lerp(1000, bx - 70, roll), lerp(498, by + 270, roll), 1.5], 'relaxed', [0.9, -0.1, 0.3], [0, -0.7, -0.5]);
    arm(bald, 'L', base, [bx + 160, by + 190, 0.5], [lerp(1085, 1165, roll), lerp(478, 505, roll), 1.7], 'cup', [-0.8, -0.3, 0.2], [-0.2, -1, 0]);

    // a third relative leans in, then drifts behind the bald uncle
    const jx = kf(s, [[4.1, 250], [4.45, 300], [4.75, 338], [5.05, 340], [5.45, 915]]);
    const jy = kf(s, [[4.1, 330], [4.45, 230], [4.75, 146], [5.05, 144], [5.45, 98]]);
    const j = sitter(scene, 'jacket', base, jx, jy + 8, 116, -6.2, t, 33, { smile: 0.4, brow: 0.3 }, [0.2, 0, kf(s, [[4.5, -0.25], [5.1, -0.1]])]);
    j.g.visible = t > 4.45;
    sitter(scene, 'elderA', base, 1215, 330, 74, -7.4, t, 51, { smile: 0.3 }, [-0.4, 0, 0]);
    sitter(scene, 'cousinB', base, 112, 330, 60, -8, t, 52, {}, [0.3, 0, 0], 0, false);
    sitter(scene, 'beanieA', base, 880, 300, 56, -8, t, 53, {}, [-0.2, 0, 0], 0, false);

    gl.intensity = 22 + wob(s * 7, 9) * 2;
    return { scene, cam, dof: { focus: cam.position.z - 1.5, aperture: 54 }, grade: { ...WARM_GRADE, exposure: 1.0, bloom: 0.3, lift: [0.06, 0.025, 0.016], contrast: 0.97 } };
  };
});

// ---------- shot 4: whip through the crowd, a turkey held aloft ----------
shot('4  chaos whip', 136, 172, () => {
  const scene = newScene('warm', '#2a0804', 0.5);
  const cam = makeCam(12);
  const base = makeCam(12);
  lights(scene, { amb: 0.55, key: '#ffcfa4', keyI: 1.5, keyPos: [-6, 7, 3], back: '#ff8a30', backI: 3.0, backPos: [6, 5, -6], size: 12, fill: 0.2 });
  wallPlane(scene, -6, 0, -4.4, 24, 16, '#8a2216');
  const q = (px, py, z) => P(base, px, py, z);
  // doorway to a brighter room on the right
  const trim = mcached('whiteTrim', () => std('#e8dccb', { roughness: 0.45 }));
  {
    const a = q(855, 360, -4.1);
    mesh(RBOX(0.55, 12, 0.35, 0.06), trim, scene, a.x, a.y, a.z);
    mesh(RBOX(0.14, 12, 0.2, 0.04), trim, scene, a.x + 0.5, a.y, a.z - 0.05);
    mesh(new THREE.PlaneGeometry(12, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#c08850').multiplyScalar(0.65) }), scene, a.x + 6.5, a.y, a.z - 0.15);
    framedPicture(scene, a.x + 2.9, a.y - 0.4, a.z, 1.6, 2.0, 3);
    const lamp = haloSprite('#ffb040', 2.4, 1.6, 0.8);
    lamp.position.copy(q(1190, 215, -4));
    scene.add(lamp);
    mesh(SPH(0.35), mcached('lampGlow', () => glow('#ffb84c', 3.4)), scene, ...q(1190, 215, -4.05).toArray());
  }
  // wreath with pinecones
  {
    const c = q(432, 278, -4.15);
    const R = S(base, 178, -4.15);
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; pts.push([c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, c.z + 0.1]); }
    garland(scene, pts, { n: 330, size: 0.88, berries: 150, cones: 0, seed: 44, berryR: 0.095, greens: ['#4a8a2c', '#5fa238', '#2f6a22', '#7aa83c'] });
    const coneM = mcached('whiteCone', () => std('#ffffff', { roughness: 0.75, vertexColors: true, emissive: new THREE.Color('#1c1612') }));
    for (const a of [2.45, 1.15, 0.05, -2.2]) {
      const m = mesh(pineconeGeo(true), coneM, scene, c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, c.z + 0.8, { s: 0.86 });
      m.rotation.set(1.3, a, 0);
    }
  }
  const s4 = (px, py) => q(px, py, -3.2).toArray();
  lightString(scene, [s4(-700, 40), s4(-350, 150), s4(0, 160), s4(240, 55), s4(520, 20), s4(760, 78), s4(1000, 40), s4(1300, 5)], 30, 0.27, { k: 10, halo: 3.0 });
  const platter = turkeyPlatter();
  const haze = haloSprite('#ff9a40', 9, 0.55, 0.9);
  haze.position.copy(q(1120, 90, -1.5));
  scene.add(haze);
  scene.add(platter.g);

  return (t) => {
    mood('warm');
    setRim('#ff9a38', 1.1, [0.55, 0.45, -0.3]);
    const s = onTwos(t);
    const dx = spline(t, [[5.667, [-5.0]], [5.88, [-5.0]], [6.04, [-5.3]], [6.25, [-2.9]], [6.5, [-0.3]], [6.7, [-0.3]], [6.9, [-0.16]], [7.17, [0.38]]])[0];
    const dy = spline(t, [[5.667, [-1.1]], [6.0, [-1.0]], [6.25, [-0.8]], [6.5, [-0.16]], [6.9, [0.35]], [7.17, [-0.15]]])[0];
    cam.position.set(dx + wob(t * 5, 1) * 0.1, dy + wob(t * 5.5, 2) * 0.08, 12);
    cam.rotation.set(0, 0, kf(t, [[5.667, -0.08], [5.95, 0.02], [6.5, -0.01]]) + wob(t * 3, 5) * 0.012);

    // the platter man (screen positions are tracked through the moving camera)
    const mx = kf(s, [[5.667, 480], [5.875, 560], [6.04, 540], [6.25, 650], [6.5, 662], [6.71, 625], [6.92, 800], [7.17, 1500]]);
    const my = kf(s, [[5.667, 560], [5.875, 450], [6.04, 305], [6.25, 232], [6.5, 195], [6.71, 300], [6.92, 318], [7.17, 330]]);
    const m = at(scene, 'server', cam, mx, my, 130, -2.0, kf(s, [[6.2, 0], [6.5, 0.7], [6.9, 0.9]]), kf(s, [[5.7, 0.1], [6.2, -0.12], [6.6, 0.05], [6.9, -0.25]]));
    idle(m, t, 36, { wide: 0.7, jaw: kf(s, [[5.7, 0.4], [6.3, 0.55], [6.7, 0.3]]), brow: 0.9, droop: 0 }, [0, kf(s, [[5.9, -0.1], [6.5, -0.25]]), 0]);
    const fly = smooth(6.5, 6.95, t);
    const px = kf(t, [[5.667, 390], [5.875, 520], [6.04, 670], [6.25, 718], [6.5, 880], [6.71, 920, 'lin'], [6.95, 1700, 'lin']]);
    const py = kf(t, [[5.667, 215], [5.875, 215], [6.04, 122], [6.25, 82], [6.5, 45], [6.71, 290], [6.95, 560]]);
    const pz = kf(t, [[6.4, -1.6], [6.71, 0.6], [6.95, 2.5]]);
    platter.g.position.copy(P(cam, px, py, pz));
    platter.g.scale.setScalar(S(cam, kf(t, [[6.4, 170], [6.71, 235]]), pz));
    platter.g.rotation.set(0.22 + kf(t, [[6.5, 0], [6.71, 0.35]]) - fly * 0.3, -0.35 + fly * 1.1, kf(t, [[5.667, 0.2], [6.1, -0.04], [6.38, -0.1], [6.6, -0.3], [6.92, -0.8]]));
    const h1 = t < 6.4;
    arm(m, 'R', cam, h1 ? [mx - 200, my + 40, 0.2] : [mx - 110, my + 190, 0.3], h1 ? [px - 185, py + 70, 0.4] : [mx + 120, my + 160, 1.4], 'open', h1 ? [0.35, 1, 0] : [1, 0.35, 0], [0.2, 0.7, 0.4]);
    arm(m, 'L', cam, h1 ? [mx + 200, my + 40, 0.2] : [mx + 130, my + 170, 0.3], h1 ? [px + 180, py + 70, 0.4] : [mx + 320, my + 40, 1.2], 'open', h1 ? [-0.35, 1, 0] : [0.9, 0.5, 0], [-0.2, 0.7, 0.4]);

    // relatives pressing in around the lens
    const bob = (i) => Math.sin(s * 5 + i * 2.1) * 6;
    const crowd = (name, keys, hh, z, seed, face, head, yaw = 0) => {
      const x = kf(s, keys.map((k) => [k[0], k[1]])), y = kf(s, keys.map((k) => [k[0], k[2]]));
      return sitter(scene, name, cam, x + bob(seed % 9), y + bob((seed % 9) + 3), hh, z, t, seed, face, head, yaw, false);
    };
    crowd('santaA', [[5.667, 370, 470], [6.04, 175, 500], [6.25, 160, 520], [6.5, 40, 450], [6.9, -220, 470]], 168, 2.6, 61, { wide: 0.5, jaw: 0.2 }, [0.9, 0.1, -0.1]);
    crowd('teal', [[5.667, 180, 420], [6.04, 560, 540], [6.25, 440, 560], [6.5, 215, 420], [6.71, 120, 430], [7.17, -200, 450]], 186, 3.6, 62, {}, [Math.PI - 0.7, 0.1, 0.1]);
    crowd('elderB', [[5.667, 1010, 600], [6.04, 740, 520], [6.25, 750, 545], [6.5, 410, 540], [6.71, 430, 525], [6.92, 270, 545], [7.17, 265, 560]], 170, 3.0, 63, { brow: 0.6, jaw: 0.2 }, [0.75, 0.05, 0.1]);
    crowd('elderA', [[5.667, 1260, 380], [6.04, 960, 360], [6.5, 1040, 380], [6.92, 1060, 420], [7.17, 960, 440]], 132, 1.2, 64, { smile: 0.2, jaw: 0.25, wide: 0.3 }, [-0.8, 0, -0.1]);
    crowd('cousinB', [[5.667, 1300, 300], [6.5, 1220, 300], [7.17, 1130, 320]], 96, -2.6, 65, { jaw: 0.2 }, [-0.3, 0, 0]);
    crowd('beanieA', [[5.667, 760, 560], [6.04, 900, 640], [6.5, 660, 610], [6.71, 815, 590], [6.92, 590, 600], [7.17, 585, 600]], 168, 4.2, 66, {}, [Math.PI + 0.3, 0, 0]);
    crowd('bald', [[5.667, 90, 560], [6.04, 40, 640], [6.5, 0, 650], [7.17, -90, 640]], 190, 3.4, 67, {}, [Math.PI - 0.2, 0, 0]);
    crowd('jacket', [[5.667, 780, 330], [6.04, 1210, 480], [6.5, 1240, 600], [7.17, 1200, 560]], 136, 0.4, 68, { jaw: 0.3 }, [-0.5, 0, 0.1]);
    crowd('cousinA', [[5.667, 250, 300], [6.04, -60, 260], [6.5, -260, 300]], 150, 2.0, 69, {}, [0.5, 0, 0]);

    return {
      scene, cam,
      dof: { focus: 12 + 1.8, aperture: 58, nearK: 0.8 },
      grade: { ...WARM_GRADE, exposure: 1.06, bloom: 0.42, lift: [0.055, 0.02, 0.012], contrast: 1.0, vignette: 0.65 },
      shutter: t < 5.9 || (t > 6.12 && t < 6.45) ? 1.1 : 0.6,
    };
  };
});
