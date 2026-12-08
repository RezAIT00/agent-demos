// ===================== shot 6: the drone lifts out of its box =====================

// open gift box with a torn top edge; width w, height h (top edge at y = 0), with hinged cardboard flaps
function tornBox(parent, w, h, d) {
  const g = group(parent);
  const paper = patch(new THREE.MeshStandardMaterial({ map: wrapTex('diag'), roughness: 0.4, side: THREE.DoubleSide }), { rim: 0.6, bump: 0.012, bumpScale: 5 });
  const side = (len, ry, x, z, seed) => {
    const r = rng(seed);
    const sh = new THREE.Shape();
    sh.moveTo(-len / 2, -h);
    sh.lineTo(len / 2, -h);
    sh.lineTo(len / 2, (r() - 0.5) * 0.1);
    const n = Math.round(len * 6);
    for (let i = n - 1; i >= 0; i--) sh.lineTo(-len / 2 + (i / n) * len, (r() - 0.55) * 0.2 + Math.sin(i * 2.7) * 0.05);
    sh.closePath();
    const geo = new THREE.ShapeGeometry(sh);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.55, uv.getY(i) * 0.55);
    mesh(geo, paper, g, x, 0, z, { r: [0, ry, 0] });
  };
  side(w, 0, 0, d / 2, 1);
  side(w, Math.PI, 0, -d / 2, 2);
  side(d, -Math.PI / 2, -w / 2, 0, 3);
  side(d, Math.PI / 2, w / 2, 0, 4);
  const card = patch(new THREE.MeshStandardMaterial({ color: '#8a5a26', roughness: 0.85, side: THREE.DoubleSide }), { mottle: 0.2, mottleScale: 9, bump: 0.01, bumpScale: 30, rim: 0.4 });
  const flaps = [];
  const flap = (x, z, ry, len, depth) => {
    const hinge = group(g, x, -0.06, z);
    hinge.rotation.y = ry;
    const f = group(hinge);
    mesh(RBOX(len, 0.045, depth, 0.015), card, f, 0, 0, -depth / 2);
    flaps.push(f);
  };
  flap(-w * 0.07, -d / 2, 0, w * 0.55, d * 0.6);
  flap(w * 0.2, d / 2, Math.PI, w * 0.48, d * 0.55);
  flap(-w / 2, 0, Math.PI / 2, d * 0.92, w * 0.3);
  flap(w / 2, 0, -Math.PI / 2, d * 0.92, w * 0.3);
  return { g, flaps };
}

// crumpled tissue paper
function tissue(parent, x, y, z, s, color, seed) {
  const r = rng(seed);
  const m = mcached('tissue' + color, () => patch(new THREE.MeshStandardMaterial({ color, roughness: 0.5, flatShading: true, side: THREE.DoubleSide }), { rim: 0.7 }));
  const g = group(parent, x, y, z, s);
  for (let i = 0; i < 7; i++) mesh(new THREE.ConeGeometry(0.25 + r() * 0.15, 0.5 + r() * 0.4, 5, 1, true), m, g, (r() - 0.5) * 0.8, r() * 0.15, (r() - 0.5) * 0.4, { r: [(r() - 0.5) * 1.4, r() * 6, (r() - 0.5) * 1.4] });
  return g;
}

shot('6  drone takes off', 236, 288, () => {
  const scene = newScene('warm', '#1a0503', 0.4);
  const cam = makeCam(12);
  const base = makeCam(12);
  const hz = -2.5, hs = 1.55;
  const hearth = hearthWall(scene, { garlands: false, candles: false, fire: 1.12, stockX: [-2.74, -1.3, 0.16, 1.58], stockS: 0.66, stockY: 5.06, lift: 0.5, pilasterX: 3.2, glowEdge: 1.25 });
  hearth.root.position.copy(P(base, 440, 592, hz));
  hearth.root.scale.setScalar(hs);
  woodFloor(scene, -3.9, { base: '#6a3014', z: 3, d: 12 });
  lights(scene, { amb: 0.62, key: '#ffc690', keyI: 2.1, keyPos: [-7, 4, 8], back: '#ff6a14', backI: 3.0, backPos: [-3, 3, -5], fill: 0.45 });
  point(scene, '#ffa050', 8, 0.2, 0.9, 2.6, 9);
  const roar = flames(hearth.root, [[-0.55, 1.05, -0.75, 1.5, 2.0, 2.2, 0.08], [0.42, 1.0, -0.65, 1.6, 1.7, 6.4, -0.1], [-0.05, 0.9, -0.45, 2.1, 1.3, 9.1]], 1.15);
  point(scene, '#ff7a18', 20, -1.6, -0.4, -1.4, 9);

  // dressing
  const urn = mcached('urn', () => glossy('#3a1608', { rough: 0.28 }));
  const u = group(scene, ...wp(base, 40, 520, 1.2));
  u.scale.setScalar(S(base, 130, 1.2));
  mesh(SPH(1, 32, 20), urn, u, -0.2, 0, 0, { s: [1.15, 0.36, 0.9] });
  mesh(CYL(0.55, 0.75, 0.7, 32), urn, u, -0.3, -0.62, 0);
  mesh(SPH(0.5, 24, 16), urn, u, -0.2, 0.3, 0, { s: [1.3, 0.3, 1] });
  const pAt = (px, py, z, w, h, d, wrap, ribbon, ry, opts) => {
    const a = P(base, px, py, z);
    return present(scene, a.x, a.y, a.z, S(base, w, z), S(base, h, z), S(base, d, z), wrap, ribbon, ry, opts);
  };
  pAt(385, 600, -0.8, 130, 108, 100, 'stripes', '#c8a02a', 0.2);
  pAt(160, 640, -0.4, 130, 78, 100, 'red', '#b01c22', -0.3);
  pAt(1215, 730, 1.0, 190, 235, 140, 'flakes', '#2f8a28', -0.2);
  pAt(1165, 335, -1.6, 190, 100, 110, 'flakes', '#b01c22', 0.15, { bow: false });
  pAt(1190, 250, -1.7, 170, 100, 110, 'red', '#d8d0c4', -0.1, { bow: false });
  cushion(scene, ...wp(base, 1090, 470, -1.2), S(base, 190, -1.2), S(base, 220, -1.2), S(base, 90, -1.2), '#2a2a5a', {});
  garland(scene, [wp(base, 900, -60, -0.6), wp(base, 955, 30, -0.4), wp(base, 940, 80, -0.3)], { n: 36, size: 0.55, berries: 26, cones: 1, seed: 66 });
  garland(scene, [wp(base, 1180, -40, -0.8), wp(base, 1150, 60, -0.8)], { n: 16, size: 0.6, berries: 10, cones: 0, seed: 67 });

  const bz = 1.5;
  const box = tornBox(scene, S(base, 585, bz), S(base, 300, bz), S(base, 230, bz));
  box.g.position.copy(P(base, 600, 596, bz));
  box.g.rotation.y = -0.07;
  const bw = (px, py, z) => box.g.worldToLocal(P(base, px, py, z));
  box.g.updateMatrixWorld(true);
  for (const [px, py, z, color, s, seed] of [[330, 600, 1.9, '#2f7a24', 1.0, 1], [440, 622, 1.8, '#b01820', 0.9, 2], [560, 620, 1.6, '#3a8a2a', 1.1, 3], [700, 628, 1.7, '#a8141c', 0.85, 4], [250, 600, 1.2, '#4a8a2a', 0.8, 5]]) {
    const a = P(base, px, py, z);
    tissue(scene, a.x, a.y, a.z, s, color, seed);
  }
  const wrapped = present(scene, ...wp(base, 1060, 800, 3.2), 1.9, 0.75, 1.0, 'diag', '#2f8a28', 0.35, { bow: false });
  wrapped.rotation.z = 0.16;

  const remote = remoteControl();
  scene.add(remote);
  const dr = drone();
  scene.add(dr.g);

  const dronePath = (t) => {
    const px = kf(t, [[10.05, 520], [10.55, 492, 'out'], [11.05, 488], [11.28, 478], [11.5, 400, 'in2'], [11.75, 165, 'lin'], [11.98, -240, 'lin']]);
    const py = kf(t, [[10.05, 560], [10.2, 420, 'in'], [10.55, 128, 'out'], [10.9, 140], [11.25, 128], [11.5, 255], [11.75, 175], [11.98, 90]]);
    const z = kf(t, [[10.05, 1.1], [10.55, 0.4], [11.25, 0.4], [11.5, 1.0], [11.75, 2.2], [11.98, 3.0]]);
    const p = P(base, px, py, z);
    return [p.x, p.y, p.z];
  };

  return (t) => {
    mood('warm');
    const s = onTwos(t);
    hearth.tick(t);
    const tilt = smooth(10.12, 10.55, t);
    cam.position.set(wob(t * 0.9, 4) * 0.02, lerp(-0.78, 0, tilt), 12);

    // flaps burst open
    const open = smooth(9.9, 10.2, t);
    const wobble = t > 10.2 ? Math.sin((t - 10.2) * 22) * Math.exp(-(t - 10.2) * 6) * 0.2 : 0;
    box.flaps[0].rotation.x = lerp(1.75, 0.45, open) + wobble;
    box.flaps[1].rotation.x = lerp(3.05, -0.75, open) + wobble;
    box.flaps[2].rotation.x = lerp(3.0, 0.2, open) - wobble;
    box.flaps[3].rotation.x = lerp(3.05, -0.1, open) - wobble;

    // Drone Kid with the remote
    const down = smooth(10.52, 10.72, s);
    const grin = smooth(11.35, 11.55, s) * (1 - smooth(11.6, 11.72, s));
    const startle = smooth(11.62, 11.78, s);
    const hx = 930 + down * 2 - kf(s, [[10.9, 0], [11.1, 22], [11.5, 4]]);
    const hy = kf(s, [[9.85, 190], [10.2, 175], [10.55, 192], [10.75, 232], [11.1, 205], [11.5, 238], [11.75, 205], [11.95, 218]]);
    const boy = at(scene, 'boy', base, hx, hy, 106, 0, -0.7, kf(s, [[9.85, 0.05], [10.6, -0.05]]));
    idle(boy, t, 11, {
      lookX: kf(s, [[9.85, -0.3], [10.6, -0.4], [10.75, -0.2], [11.1, -0.85], [11.4, -0.3], [11.75, -0.8], [11.95, -0.4]]),
      lookY: kf(s, [[9.85, -0.5], [10.6, -0.4], [10.75, 0.85], [11.1, 0.4], [11.4, -0.75], [11.72, 0.65], [11.95, 0.7]]),
      wide: kf(s, [[10.6, 0], [10.75, 0.8], [11.1, 0.5], [11.4, 0], [11.75, 0.85]]),
      brow: kf(s, [[10.6, 0], [10.75, 0.6], [11.4, 0.2], [11.75, 0.9]]),
      browIn: startle * 0.4,
      smile: grin * 0.75 - startle * 0.2,
      jaw: kf(s, [[11.62, 0], [11.78, 0.48], [11.95, 0.55]]),
      droop: kf(s, [[10.55, 0.5], [10.75, 0.05], [11.35, 0.05], [11.45, 0.5], [11.7, 0]]),
    }, [kf(s, [[9.85, -0.1], [10.75, -0.05], [11.1, -0.2], [11.5, 0], [11.75, -0.18]]), kf(s, [[9.85, 0.18], [10.55, 0.16], [10.75, -0.2], [11.1, -0.05], [11.45, 0.2], [11.75, -0.12]]), kf(s, [[10.6, 0.04], [10.8, -0.04]])]);
    const rx = lerp(806, 802, down), ry = lerp(kf(s, [[9.85, 218], [10.2, 190], [10.5, 228]]), 436, down);
    arm(boy, 'R', base, [lerp(792, 842, down), lerp(372, 512, down), 0.7], [rx - 26, ry + 36, 1.35], 'hold', [0.5, 0.85, 0], [0.7, 0.1, -0.5]);
    arm(boy, 'L', base, [lerp(1062, 1030, down), lerp(392, 512, down), 0.5], [rx + 84, ry + 26, 1.35], 'hold', [-0.75, 0.62, 0], [-0.7, 0.1, -0.5]);
    put(remote, base, rx + 18, ry - 4, 1.62, 108, lerp(-0.1, -0.5, down), lerp(0.62, 0.45, down), lerp(0.1, -0.04, down));

    dr.g.visible = t > 10.08 && t < 11.97;
    dr.g.scale.setScalar(kf(t, [[10.1, 0.8], [10.55, 1.12], [11.3, 1.12], [11.75, 1.25]]));
    flyDrone(dr, t, dronePath, { yaw: kf(t, [[10.2, 0.2], [11.2, 0.1], [11.6, -0.7]]), tiltK: 0.2, lightI: 2.6 });
    dr.g.rotation.x += kf(t, [[11.25, 0.0], [11.5, 0.85], [11.75, 0.3]]);
    dr.g.rotation.z -= kf(t, [[11.25, 0.0], [11.5, 0.2], [11.75, 0.2]]);

    return {
      scene, cam,
      dof: { focus: 12, aperture: 22 },
      grade: { ...WARM_GRADE, exposure: 0.8, tint: [1.07, 0.96, 0.86], bloom: 0.26, lift: [0.045, 0.013, 0.004], contrast: 1.07, vignette: 0.62 },
    };
  };
});

// ===================== shot 7: grandma, the girl, auntie, the cat and the drone =====================
shot('7  couch: cat vs drone', 288, 344, () => {
  const scene = newScene('cosy', '#2a0a04', 0.5);
  const cam = makeCam(12);
  const base = makeCam(12);
  lights(scene, { sky: '#ffc4a0', ground: '#4a160a', amb: 0.85, key: '#ffc8a0', keyI: 1.8, keyPos: [3, 5, 10], back: '#ff7a20', backI: 3.2, backPos: [-8, 3, -3], fill: 0.4, size: 9 });
  point(scene, '#ff8a20', 22, -7, 0.5, 1.0, 12);
  // soft room behind
  wallPlane(scene, 0, 0, -6, 34, 20, '#6a1a0c');
  const zc = -5.4, u = (px) => S(base, px, zc);
  curtain(scene, ...wp(base, 640, 300, zc), u(620), u(800), '#3a3418', { folds: 9, depth: 0.2, side: 1, seed: 71 });
  curtain(scene, ...wp(base, 40, 330, zc + 0.2), u(170), u(800), '#7a5a14', { folds: 4, depth: 0.2, side: 1, seed: 72 });
  stocking(scene, ...wp(base, 80, 10, -4.4), 0, { s: S(base, 90, -4.4), rz: 0.08 });
  const bk = (px, py, color, size, k, z = -4.8) => {
    const h = haloSprite(color, S(base, size, z), k, 0.6);
    h.position.copy(P(base, px, py, z));
    scene.add(h);
  };
  for (const [px, py, c, sz] of [[1190, 40, '#ffb040', 90], [1235, 140, '#ff5030', 70], [1130, 70, '#ffd080', 60], [760, 30, '#4a8aff', 90], [30, 250, '#ff9020', 200], [1240, 330, '#ff7020', 80], [850, 20, '#ffc060', 50]]) bk(px, py, c, sz, 1.6);
  const couch = cushion(scene, ...wp(base, 640, 770, -2.4), S(base, 1700, -2.4), S(base, 300, -2.4), 1.6, '#7a1410', {});

  const catS = cat('sit'), catL = cat('leap');
  scene.add(catS.g, catL.g);
  const fan = foldingFan();
  scene.add(fan);
  const phone = smartphone();
  scene.add(phone);
  const dr = drone();
  scene.add(dr.g);
  const path = (t) => {
    const px = kf(t, [[12.05, 1330], [12.45, 1160, 'out'], [13.0, 1212], [13.25, 1198], [13.5, 1070], [13.58, 1000], [13.83, 780, 'lin'], [14.08, 440, 'lin'], [14.33, 40, 'lin']]);
    const py = kf(t, [[12.05, -40], [12.45, 26], [13.0, 112], [13.25, 318], [13.58, 505], [13.83, 545], [14.08, 545], [14.33, 445]]);
    const z = kf(t, [[12.05, -1.5], [13.0, -0.4], [13.45, 2.8], [14.33, 2.7]]);
    const p = P(base, px, py, z);
    return [p.x, p.y, p.z];
  };

  return (t) => {
    mood('cosy');
    setRim('#ff8a28', 0.95, [-0.65, 0.35, -0.2]);
    const s = onTwos(t);
    sitter(scene, 'santaA', base, 1330, 190, 120, -3.2, 0, 77, {}, [-0.5, 0, 0], 0, false);
    const push = smooth(12.0, 14.3, t);
    const jolt = t > 13.86 ? Math.exp(-(t - 13.86) * 7) : 0;
    cam.position.set(wob(t * 0.8, 6) * 0.03 + Math.sin(t * 41) * jolt * 0.06, wob(t * 0.9, 7) * 0.02, 12 - push * 0.28 - jolt * 0.25);

    const j = smooth(13.8, 14.0, s);
    const flinch = smooth(13.62, 13.8, s);
    // ---- grandma ----
    const gx = lerp(kf(s, [[12, 296], [13.1, 290], [13.6, 306]]), 414, j), gy = lerp(172, 190, j);
    const gm = at(scene, 'grandma', base, gx, gy, 152, 0, lerp(0.22, 0.08, j), lerp(-0.06, 0.04, j));
    idle(gm, t, 51, {
      lookX: kf(s, [[13.6, 0.45], [13.9, 0.7]]), lookY: kf(s, [[13.6, -0.45], [13.9, -0.25]]),
      droop: kf(s, [[13.6, 0.2], [13.9, 0]]), wide: j * 0.85,
      smile: kf(s, [[12, -0.3], [13.6, -0.2], [13.9, -0.3]]), jaw: kf(s, [[13.75, 0], [13.95, 0.38]]),
      brow: kf(s, [[13.6, 0.1], [13.95, 0.8]]), browIn: j * 0.4,
    }, [0.05, lerp(0.12, -0.02, j), lerp(-0.05, 0.12, j)]);
    // ---- the girl ----
    const girlY = lerp(305, 322, j);
    const girl = at(scene, 'girl', base, lerp(602, 612, j), girlY, 128, -1.5, 0.02, lerp(0, 0.05, j));
    idle(girl, t, 52, {
      lookX: kf(s, [[13.75, 0.1], [13.9, 0]]), lookY: kf(s, [[13.72, -0.9], [13.88, 0.1]]),
      wide: smooth(13.72, 13.9, s) * 0.9, droop: kf(s, [[13.72, 0.35], [13.88, 0]]),
      smile: -0.2, jaw: j * 0.15,
    }, [0, lerp(0.24, 0.02, smooth(13.72, 13.9, s)), 0.02]);
    arm(girl, 'R', base, [505, 600, 0.3], [614, 574, 1.35], 'hold', [0.45, 0.9, 0], [0.7, 0, -0.4]);
    arm(girl, 'L', base, [730, 600, 0.3], [662, 566, 1.35], 'hold', [-0.45, 0.9, 0], [-0.7, 0, -0.4]);
    put(phone, base, 636, lerp(530, 548, j), 0.35, 105, -0.25, 0.1, 0.03);
    // ---- auntie ----
    const ax = lerp(kf(s, [[12, 1052], [12.5, 1048], [13.0, 1015], [13.3, 1040], [13.6, 990]]), 862, j);
    const ay = lerp(kf(s, [[12, 178], [13.0, 162], [13.6, 190]]), 180, j);
    const au = at(scene, 'auntie', base, ax, ay, 138, 0.1, lerp(-0.2, -0.16, j), lerp(0.02, -0.12, j));
    idle(au, t, 21, {
      lookX: kf(s, [[12.0, -0.2], [12.45, 0.35], [13.0, 0.85], [13.58, -0.3], [13.9, -0.6]]),
      lookY: kf(s, [[12.0, -0.1], [12.45, 0.75], [13.0, 0.1], [13.58, -0.7], [13.9, -0.55]]),
      droop: kf(s, [[12.0, 0.5], [12.4, 0.05], [13.55, 0.3], [13.85, 0]]),
      jaw: kf(s, [[12.2, 0], [12.45, 0.45], [12.8, 0.18], [13.05, 0.1], [13.25, 0.5], [13.58, 0.06], [13.82, 0.5]]),
      smile: kf(s, [[12.0, -0.45], [12.45, -0.35], [13.58, 0.2], [13.85, -0.25]]),
      brow: kf(s, [[12.0, -0.2], [12.45, 0.8], [13.0, 0.6], [13.58, 0.1], [13.85, 0.85]]),
      browIn: kf(s, [[12.0, -0.3], [12.45, 0.7], [13.58, 0], [13.9, 0.4]]),
    }, [kf(s, [[12.4, 0], [13.0, 0.2], [13.3, 0.12], [13.6, -0.18]]), kf(s, [[12.45, -0.12], [13.0, 0], [13.58, 0.16]]), kf(s, [[12.0, 0.03], [13.0, -0.08], [13.6, 0.04]])]);
    const sh = lerp(0, -150, j);
    arm(au, 'R', base, [868 + sh * 0.6, 660, 0.9], [lerp(782, 720, j), lerp(596, 700, j), 1.85], 'relaxed', [-0.85, -0.15, 0.4], [0, -1, 0.2]);
    const fx = lerp(1112, 978, j) + Math.sin(s * 6) * 4 * (1 - j);
    arm(au, 'L', base, [fx + 135, 612, 1.0], [fx + 42, 610, 1.95], 'hold', [-0.95, 0.2, 0], [-0.1, 0.1, -1]);
    put(fan, base, fx - 4, 590, 2.2, 112, -0.1, -0.15, kf(s, [[12, 0.22], [12.5, 0.18], [13.0, 0.26], [13.5, 0.2]]));

    // ---- the cat ----
    const leap = smooth(13.74, 14.02, t);
    catS.g.visible = t < 13.76;
    catL.g.visible = t >= 13.76 && t < 14.02;
    const twitch = kf(s, [[12.4, 0], [12.5, 1], [13.0, 1], [13.2, 0]]);
    put(catS.g, base, kf(s, [[12, 346], [12.5, 366], [13.0, 322], [13.25, 358], [13.6, 340]]), 488 - flinch * 12, 1.3, 84, 0, 0.1, 0);
    catS.set({ lookX: kf(s, [[12, 0.1], [13.0, 0.8], [13.25, 0], [13.6, 0.9]]), lookY: 0.1, yowl: flinch * 0.4, yaw: kf(s, [[12.4, 0], [13.0, 0.65], [13.3, 0.05], [13.6, 0.4]]), pitch: -0.05, roll: twitch * 0.14 });
    put(catL.g, base, lerp(250, -260, leap), lerp(390, 300, Math.sin(leap * 2.4)), 1.6, 118, 0, 0.25, -0.2 - leap * 0.2);
    catL.set({ lookX: 0, lookY: 0, yowl: 1, yaw: -0.2, pitch: 0.1, roll: -0.25 });
    arm(gm, 'R', base, [lerp(80, 200, j), 560, 0.5], [lerp(215, 300, j), lerp(680, 640, j), 1.1], 'relaxed', [0.6, -0.5, 0.4]);
    arm(gm, 'L', base, [lerp(525, 590, j), lerp(545, 600, j), 0.6], [lerp(444, 540, j), lerp(650, 560, j) - flinch * 20, 1.4], j > 0.5 ? 'splay' : 'cup', j > 0.5 ? [-0.3, 0.9, 0.2] : [-0.9, 0.35, 0.2], j > 0.5 ? [-0.2, 0, 1] : [0, 1, 0.3]);

    dr.g.visible = t > 12.08;
    dr.g.scale.setScalar(kf(t, [[12.1, 0.7], [13.0, 0.85], [13.58, 1.35], [14.33, 1.2]]));
    flyDrone(dr, t, path, { yaw: kf(t, [[13.2, -0.5], [13.6, -0.35], [14.2, -0.9]]), tiltK: 0.16, lightI: 3 });
    dr.g.rotation.x += kf(t, [[13.2, 0.0], [13.6, 0.08], [14.3, 0.22]]);

    return {
      scene, cam,
      dof: { focus: cam.position.z - 0.4, aperture: 30 },
      grade: { ...WARM_GRADE, exposure: 0.85, tint: [1.06, 0.96, 0.9], bloom: 0.25, glow: 0.09, lift: [0.075, 0.028, 0.018], contrast: 0.98, vignette: 0.52 },
    };
  };
});

// multiply the cat's painted fur by a colour, keeping the shader patches
function tintCat(c, color) {
  const seen = new Map();
  c.g.traverse((o) => {
    if (!o.isMesh || !o.material.vertexColors) return;
    if (!seen.has(o.material)) {
      const m = o.material.clone();
      m.color.set(color);
      m.onBeforeCompile = o.material.onBeforeCompile;
      m.customProgramCacheKey = o.material.customProgramCacheKey;
      seen.set(o.material, m);
    }
    o.material = seen.get(o.material);
  });
}

// ===================== shot 8: the cat takes on the tree =====================
shot('8  cat into the tree', 344, 372, () => {
  const scene = newScene('cosy', '#3a0c06', 0.5);
  const cam = makeCam(12);
  const base = makeCam(12);
  lights(scene, { sky: '#ffd0b0', ground: '#3a1408', amb: 0.8, key: '#ffd0a8', keyI: 1.7, keyPos: [6, 5, 8], back: '#ff9030', backI: 2.0, backPos: [6, 4, -6], fill: 0.35, size: 10 });
  point(scene, '#ffb060', 16, 4.5, -0.5, 1.0, 12);
  point(scene, '#6a7aff', 8, -5.5, 1.5, -1.0, 9);
  const zw = -4.2;
  const u = (px) => S(base, px, zw);
  wallPlane(scene, 0, 0, zw - 0.2, 36, 24, '#9a1c10');
  // ceiling and moulding
  const ceil = mcached('ceil', () => std('#f0b894', { roughness: 0.9 }));
  mesh(BOX(36, 5, 1.2), ceil, scene, ...wp(base, 700, -290, zw + 0.2));
  mesh(BOX(36, 0.22, 1.5), mcached('crown', () => std('#e8c8a8', { roughness: 0.6 })), scene, ...wp(base, 700, -45, zw + 0.3));
  // window and curtains
  windowPane(scene, ...wp(base, 150, 330, zw), u(130), u(700), { gain: 0.5, bars: [1, 3], frame: '#b8a8a0' });
  curtain(scene, ...wp(base, 40, 330, zw + 0.45), u(120), u(760), '#c89c68', { folds: 3, depth: 0.2, side: 1, seed: 81 });
  curtain(scene, ...wp(base, 255, 340, zw + 0.5), u(110), u(740), '#d0a470', { folds: 3, depth: 0.2, side: -1, seed: 82 });
  mesh(CYL(0.07, 0.07, u(420), 12), mcached('capGold', () => metal('#e0bc60', 0.3)), scene, ...wp(base, 150, -20, zw + 0.6), { r: [0, 0, Math.PI / 2] });
  // television and mantel
  const tv = tvSet(scene, u(440), u(350), 'badge', { gain: 0.78, soft: 3 });
  tv.g.position.copy(P(base, 1110, 200, zw + 0.15));
  const cream = mcached('mantelCream', () => std('#d8b890', { roughness: 0.55 }));
  mesh(RBOX(u(520), u(36), 0.9, 0.05), cream, scene, ...wp(base, 1140, 548, zw + 0.5));
  mesh(RBOX(u(420), u(260), 0.5, 0.05), cream, scene, ...wp(base, 1150, 760, zw + 0.3));
  garland(scene, [wp(base, 880, 700, zw + 0.7), wp(base, 930, 590, zw + 0.7), wp(base, 890, 520, zw + 0.7)], { n: 60, size: 0.7, berries: 30, cones: 3, seed: 84 });
  const zm = zw + 1.0;
  garland(scene, [wp(base, 870, 640, zm), wp(base, 900, 520, zm), wp(base, 1010, 505, zm), wp(base, 1120, 525, zm), wp(base, 1220, 505, zm), wp(base, 1340, 520, zm)], { n: 170, size: 0.75, berries: 100, cones: 10, seed: 83 });
  for (const [px, hh] of [[960, 95], [1095, 70], [1185, 120]]) {
    const c = candle(scene, ...wp(base, px, 515, zm - 0.2), u(hh) * 0.9, u(17) * 0.9, { holder: true });
    c.position.y += 0.02;
  }
  lightString(scene, [wp(base, 300, -10, zw + 0.7), wp(base, 460, 175, zw + 0.7), wp(base, 640, 140, zw + 0.7), wp(base, 760, 130, zw + 0.7), wp(base, 905, 75, zw + 0.7), wp(base, 1050, 20, zw + 0.7)], 26, 0.14, { k: 10, halo: 3.4 });

  const pivot = group(scene, ...wp(base, 505, 830, -0.2));
  const xmas = tree(pivot, { h: S(base, 950, -0.2), rad: S(base, 238, -0.2), seed: 85, branches: 540, lights: 48, ornaments: 28, bulbSize: S(base, 24, -0.2), baubleR: S(base, 27, -0.2), lightColor: '#ffe0a8', front: true });

  const catL = cat('leap');
  scene.add(catL.g);
  tintCat(catL, '#7c7a86');
  const dr = drone();
  scene.add(dr.g);
  const path = (t) => {
    const px = kf(t, [[14.33, 1620], [14.58, 1210, 'out'], [14.83, 1000], [15.08, 1000], [15.25, 1065], [15.5, 1185]]);
    const py = kf(t, [[14.33, 380], [14.58, 335], [14.83, 285], [15.08, 215], [15.25, 198], [15.5, 158]]);
    const z = kf(t, [[14.33, 3.0], [14.83, 1.6], [15.08, 0.4], [15.5, -0.6]]);
    const p = P(base, px, py, z);
    return [p.x, p.y, p.z];
  };

  return (t) => {
    mood('cosy');
    setRim('#ffb050', 0.8, [0.6, 0.45, -0.2]);
    const s = onTwos(t);
    tv.draw(t);
    const roll = kf(t, [[14.33, 0], [14.58, -0.015], [14.83, -0.065], [15.08, -0.1], [15.25, -0.11], [15.5, -0.07]]);
    const cx = kf(t, [[14.33, 0], [14.83, 0.25], [15.08, -0.45], [15.5, -0.35]]);
    const cy = kf(t, [[14.33, -0.1], [14.83, -0.25], [15.08, 0.1], [15.5, 0.55]]);
    const cz = kf(t, [[14.33, 12], [14.83, 11.5], [15.25, 11.6], [15.5, 11.9]]);
    cam.position.set(cx + wob(t * 4, 2) * 0.03, cy + wob(t * 4.4, 3) * 0.03, cz);
    cam.rotation.set(0, 0, roll);

    const hit = t > 14.72 ? Math.sin((t - 14.72) * 24) * Math.exp(-(t - 14.72) * 4.5) : 0;
    const fall = smooth(15.12, 15.55, t);
    pivot.rotation.z = hit * 0.045 + kf(t, [[15.0, 0], [15.25, 0.09], [15.42, 0.3], [15.55, 0.55, 'in']]);
    pivot.rotation.x = fall * 0.22;
    pivot.position.copy(P(base, 505 + smooth(14.7, 15.05, t) * 62 - fall * 40, 830, -0.2 + fall * 1.6));
    xmas.orn.forEach((o, i) => (o.rotation.z = Math.sin(t * 12 + i) * (Math.abs(hit) * 0.7 + 0.05)));

    // the sister flails and drops out of frame
    const sx = kf(s, [[14.33, 830], [14.5, 925], [14.62, 1010], [14.85, 960]]);
    const sy = kf(s, [[14.33, 520], [14.5, 540], [14.62, 585], [14.85, 790], [15.0, 900]]);
    const sis = at(scene, 'sis', base, sx, sy, 112, 0.8, -0.2, kf(s, [[14.33, 0.12], [14.5, -0.3], [14.85, -0.55]]));
    idle(sis, t, 61, { wide: 1, jaw: 0.75, brow: 1, browIn: 0.5, smile: -0.4, droop: 0, blink: 0, lookX: -0.3, lookY: 0.3 }, [kf(s, [[14.33, -0.2], [14.6, 0.2]]), kf(s, [[14.33, -0.05], [14.6, 0.35]]), 0]);
    const fl = Math.sin(s * 22) * 18;
    arm(sis, 'R', base, [sx - 105, sy + 110, 0.3], [sx - 95, sy + 20 + fl, 0.9], 'splay', [-0.2, 1, 0], [0, 0, 1]);
    arm(sis, 'L', base, [sx + 135, sy - 5, 0.3], [sx + 70, sy - 95 - fl, 0.7], 'splay', [-0.35, 0.92, 0], [0, 0, 1]);
    sis.g.visible = t < 15.0;

    // the cat flies right to left, through the branches
    const kx = kf(t, [[14.33, 1010], [14.46, 860], [14.58, 760], [14.75, 640, 'lin'], [14.92, 480, 'lin'], [15.08, 345], [15.25, 250], [15.42, 150], [15.55, 90]]);
    const ky = kf(t, [[14.33, 300], [14.46, 235], [14.58, 235], [14.75, 255], [14.92, 285], [15.08, 300], [15.25, 395], [15.42, 520], [15.55, 640]]);
    const kz = kf(t, [[14.33, 0.6], [14.65, 0.8], [14.8, -0.4], [14.95, 0.2], [15.1, 1.8], [15.55, 2.4]]);
    put(catL.g, base, kx, ky, kz, kf(t, [[14.33, 96], [14.7, 90], [15.08, 64], [15.25, 76], [15.42, 96]]), 0, 0.1, kf(t, [[14.33, -0.35], [14.6, 0.05], [14.9, 0.25], [15.25, -0.1], [15.5, 0.3]]));
    catL.set({ lookX: 0, lookY: 0, yowl: 0.8, yaw: -0.4, pitch: 0, roll: 0.2 + Math.sin(s * 19) * 0.12 });

    dr.g.scale.setScalar(kf(t, [[14.33, 1.35], [14.83, 1.2], [15.25, 0.9], [15.5, 0.8]]));
    flyDrone(dr, t, path, { yaw: -0.2, tiltK: 0.14, lightI: 2 });
    dr.g.rotation.x += kf(t, [[14.6, 0.7], [15.1, 1.0], [15.5, 0.6]]);

    return {
      scene, cam,
      dof: { focus: cam.position.z + 0.2, aperture: 24 },
      grade: { ...WARM_GRADE, exposure: 0.92, tint: [1.05, 0.97, 0.94], bloom: 0.22, lift: [0.035, 0.012, 0.014], contrast: 1.08, vignette: 0.45 },
      shutter: 0.55,
    };
  };
});

// ===================== shot 9: the bulldog wakes up under falling ornaments =====================
shot('9  bulldog wakes', 372, 408, () => {
  const scene = newScene('cosy', '#220804', 0.5);
  const cam = makeCam(12);
  const base = makeCam(12);
  const L = lights(scene, { sky: '#c8c8ff', ground: '#5a2410', amb: 0.5, key: '#e8eaff', keyI: 0.8, keyPos: [-6, 5, 8], back: '#ff8830', backI: 2.0, backPos: [7, 3, -4], fill: 0.2, size: 8 });
  const warm = point(scene, '#ff6020', 10, -5, 0, 1.5, 11);
  const floorY = P(base, 700, 668, 0).y;
  woodFloor(scene, floorY, { base: '#8a4c26', z: 2, d: 14, rough: 0.35 });
  const zw = -5.5, u = (px) => S(base, px, zw);
  wallPlane(scene, 0, 0, zw - 0.3, 34, 22, '#5a120c');
  curtain(scene, ...wp(base, 370, 100, zw), u(260), u(560), '#5a4a78', { folds: 5, depth: 0.2, side: 1, seed: 91 });
  windowPane(scene, ...wp(base, 540, 120, zw - 0.1), u(130), u(420), { gain: 0.4, bars: [1, 3], frame: '#9a90a8' });
  mesh(new THREE.PlaneGeometry(u(300), u(900)), mcached('dogRight', () => std('#d8602a', { roughness: 0.9 })), scene, ...wp(base, 1240, 200, zw));

  const back = tree(scene, { h: 7.8, rad: 2.2, seed: 95, branches: 330, lights: 64, ornaments: 34, bulbSize: 0.22, baubleR: 0.2, lightColor: '#ffc870', front: true });
  back.g.position.copy(P(base, 920, 600, -3.6));
  // the toppled tree reaching in from above
  const fallen = group(scene);
  const top = tree(fallen, { h: 6.4, rad: 2.3, seed: 96, branches: 300, lights: 46, lightColor: '#a8ffb0', ornaments: 30, bulbSize: 0.2, baubleR: 0.22, front: true, greens: ['#2c7a22', '#3c9430', '#22621c', '#52a436'] });
  // warm lamp bokeh behind, then soft green and gold glows around the falling tree
  for (const [px, py, c, d] of [[760, 40, '#ffd070', 90], [850, 120, '#ff9a30', 120], [930, 30, '#ffe0a0', 70], [1010, 110, '#ffb040', 80], [880, 230, '#ff7a20', 130], [790, 170, '#ffc860', 60], [1075, 40, '#ffa040', 100]]) {
    const h = haloSprite(c, S(base, d, -4.8), 1.25, 0.6);
    h.position.copy(P(base, px, py, -4.8));
    scene.add(h);
  }
  for (const [px, py, z, c, d, k] of [[470, 55, -2.2, '#40ff70', 150, 1.5], [560, 190, -2.6, '#38e860', 120, 1.3], [640, 90, -2.4, '#8affa0', 90, 1.8], [700, 240, -2.8, '#30d050', 110, 1.1], [420, 150, -2.5, '#c0ffd0', 55, 2.0], [1085, 215, -3.0, '#ffb040', 90, 1.6], [1180, 300, -3.2, '#ffd070', 70, 1.8], [1135, 365, -2.9, '#ff7030', 80, 1.4], [1215, 190, -3.1, '#ffe0a0', 55, 2.0]]) {
    const h = haloSprite(c, S(base, d, z), k, 0.55);
    h.position.copy(P(base, px, py, z));
    scene.add(h);
  }
  point(scene, '#d8ffd0', 9, 0.8, 2.4, 1.2, 7);
  top.g.position.y = 0;

  const pBox = (px, py, z, w, h, wrap, ribbon, ry, opts) => {
    const a = P(base, px, py, z);
    return present(scene, a.x, a.y, a.z, S(base, w, z), S(base, h, z), S(base, Math.min(w, h) * 0.7, z), wrap, ribbon, ry, opts);
  };
  pBox(235, 668, -1.9, 200, 340, 'limeknit', '#4aa82a', 0.25, { bow: false });
  pBox(390, 655, -0.9, 220, 205, 'stripes', '#2f9a28', -0.18);
  pBox(1130, 650, -2.2, 260, 110, 'limeknit', '#b01c22', -0.3, { bow: false });
  pBox(1150, 545, -2.3, 220, 110, 'red', '#d8d0c4', 0.2);
  pBox(580, 640, -2.6, 180, 140, 'flakes', '#b01c22', 0.1);
  // candy-striped toy on the floor
  const toy = group(scene, ...wp(base, 418, 662, 0.9));
  toy.rotation.set(0, 0.2, 0.12);
  toy.scale.setScalar(S(base, 100, 0.9));
  const tr = knit(yarnTex('#b01828', { repeat: [2, 2] }), { nScale: 0.9 }), tw = knit(yarnTex('#d8d0c8', { repeat: [2, 2] }), { nScale: 0.9 });
  for (let i = 0; i < 5; i++) mesh(CYL(0.2, 0.2, 0.22, 24), i % 2 ? tw : tr, toy, (i - 2) * 0.22, 0, 0, { r: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) mesh(SPH(0.2, 20, 14), tr, toy, s * 0.55, 0, 0, { s: [0.7, 1, 1] });

  const dog = bulldog('lie');
  scene.add(dog.g);
  put(dog.g, base, 696, 668 - 1.18 * 148, 0, 148);
  const catD = cat('dangle');
  scene.add(catD.g);
  tintCat(catD, '#7a8ca8');

  // falling ornaments: [bauble style, diameter px, z, keys of [t, px, py]]
  const drops = [
    [1, 105, 0.9, [[15.5, 560, -330], [15.75, 590, -20], [16.08, 595, 190], [16.25, 390, 618], [16.42, 330, 660]]],
    [0, 95, 0.5, [[15.6, 920, -250], [16.08, 942, 212], [16.25, 967, 598], [16.5, 1010, 700]]],
    [3, 80, -0.6, [[15.55, 660, -90], [16.08, 950, 332], [16.25, 1075, 353], [16.5, 1130, 520], [16.75, 1131, 478], [17.0, 1240, 576]]],
    [1, 120, 1.6, [[15.8, 1060, -200], [16.08, 1032, 642], [16.25, 1198, 420], [16.42, 1130, 332], [16.62, 1170, 432], [16.92, 1232, 560]]],
    [0, 66, 0.2, [[15.7, 180, -100], [16.08, 150, 430], [16.25, 102, 447], [16.42, 72, 448], [16.75, 43, 492], [17.0, 20, 540]]],
    [2, 78, 1.2, [[15.9, 520, -120], [16.25, 556, 432], [16.42, 497, 462], [16.58, 383, 461], [16.75, 238, 548], [16.92, 182, 576]]],
    [1, 135, 2.0, [[16.15, 80, -150], [16.42, 122, 272], [16.65, 60, 760]]],
    [0, 130, 2.2, [[16.2, 1120, -160], [16.42, 1132, 330], [16.62, 1150, 800]]],
    [3, 60, -1.2, [[15.55, 500, -40], [15.9, 520, 150], [16.4, 505, 700]]],
  ];
  const balls = drops.map(([style, d, z]) => bauble(scene, 0, 0, z, S(base, d / 2, z), style));
  const flakes = sparkles(scene, 16, { color: '#e8f0ff', k: 1.7, tex: 'flake' });
  const stars = sparkles(scene, 40, { color: '#dce8ff', k: 2.4 });

  return (t) => {
    const wake = smooth(15.98, 16.2, t);
    mood('cosy');
    setRim('#ff9440', 0.5 + wake * 0.1, [0.6, 0.4, -0.2]);
    const s = onTwos(t);
    L.hemi.intensity = lerp(0.62, 1.1, wake);
    L.key.intensity = lerp(0.85, 2.2, wake);
    L.fill.intensity = lerp(0.28, 0.65, wake);
    L.back.intensity = lerp(1.6, 2.2, wake);
    warm.intensity = lerp(12, 5, wake);
    cam.position.set(wob(t * 0.8, 9) * 0.02, 0, 12 - smooth(16.0, 17.0, t) * 0.18);

    const up = smooth(16.12, 16.42, s);
    const snarl = smooth(16.28, 16.42, s);
    dog.head.set({
      jaw: snarl * (0.82 + 0.18 * Math.abs(Math.sin(s * 17))) + kf(s, [[16.1, 0], [16.2, 0.12]]) * (1 - snarl),
      open: kf(s, [[16.1, 0], [16.24, 0.5], [16.42, 1.0]]),
      lookY: kf(s, [[16.2, 0.2], [16.35, 0.85]]), lookX: -0.15, ear: -up * 0.18,
    });
    const br = Math.sin(t * 3.4) * 0.012 * (1 - wake);
    dog.neck.position.set(0, up * 0.3 + br, up * 0.1);
    dog.neck.rotation.set(-up * 0.17, -up * 0.12, up * 0.06 + Math.sin(s * 31) * 0.015 * snarl);
    dog.body.scale.set(1, 1 + br, 1);

    // toppled tree tips into the top of frame
    const drop = smooth(15.5, 16.05, t);
    fallen.position.copy(P(base, lerp(500, 790, drop), lerp(-640, -190, drop), -1.7));
    fallen.rotation.set(0.15, 0, Math.PI - 0.55 + Math.sin((t - 16.05) * 9) * 0.04 * Math.exp(-Math.max(0, t - 16.05) * 3));

    drops.forEach(([, , z, keys], i) => {
      const b = balls[i];
      b.visible = t >= keys[0][0] && t <= keys[keys.length - 1][0];
      const px = kf(t, keys.map((k) => [k[0], k[1], 'lin']));
      const py = kf(t, keys.map((k) => [k[0], k[2], 'lin']));
      b.position.copy(P(base, px, py, z));
      b.rotation.set(Math.sin(t * 3 + i) * 0.5, t * (2 + i % 3), Math.sin(t * 4 + i * 2) * 0.6);
    });

    catD.g.visible = t > 15.7;
    const cx = kf(s, [[15.7, 150], [16.08, 225], [16.25, 268], [16.42, 330], [16.58, 480], [16.75, 430], [16.92, 415]]);
    const cy = kf(s, [[15.7, -260], [16.08, -50], [16.25, -40], [16.42, -55], [16.58, -52], [16.75, -62], [16.92, -30]]);
    put(catD.g, base, cx, cy, 0.4, 102, 0, 0.2, Math.sin(s * 7) * 0.24);
    catD.set({ lookX: 0, lookY: -0.7, yowl: 0.3, yaw: 0, pitch: 0.4, roll: 0.1 });

    flakes(t, (i, tt, p) => {
      const born = 16.18 + (i % 8) * 0.08;
      const age = tt - born;
      if (age < 0) return [0, 0, 0, 0, 0, 0];
      const px = 30 + hash1(i * 3.7) * 380 + Math.sin(age * 2 + i) * 30;
      const py = (hash1(i * 9.1) * 700 + age * 150) % 760 - 20;
      const q = P(base, px, py, 1.4);
      return [q.x, q.y, q.z, 0.12 + hash1(i * 1.3) * 0.3, clamp(age * 4), age * 0.8 + i];
    });
    stars(t, (i, tt, p) => {
      const q = P(base, 10 + hash1(i * 5.3) * 240 + (tt - 16.6) * 60, 260 + hash1(i * 7.9) * 130 + Math.sin(i) * 20, 1.0);
      return [q.x, q.y, q.z, (0.08 + hash1(i) * 0.25) * twinkle(tt, i * 0.37, 3), smooth(16.55, 16.75, tt), 0];
    });

    return {
      scene, cam,
      dof: { focus: cam.position.z - 0.6, aperture: 84, nearK: 0.45 },
      grade: { ...WARM_GRADE, exposure: lerp(0.8, 1.02, wake), tint: [lerp(1.1, 1.0, wake), lerp(0.92, 1.0, wake), lerp(0.88, 1.03, wake)], bloom: lerp(0.16, 0.26, wake), lift: [lerp(0.035, 0.025, wake), 0.012, lerp(0.012, 0.035, wake)], contrast: 1.06, vignette: 0.55 },
    };
  };
});
