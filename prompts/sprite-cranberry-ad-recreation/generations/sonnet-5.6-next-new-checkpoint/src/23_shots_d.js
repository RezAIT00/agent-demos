// ===================== shots 10-14: the hero =====================

// a second layout camera describing the close-up framing, so poses can be written in its screen pixels
function framing(camx, camy, camz) {
  const c = makeCam(12);
  c.position.set(camx, camy, camz);
  c.updateMatrixWorld();
  return c;
}
const Sc = (cam, px, z) => (px * (cam.position.z - z)) / 1200;
const mixV = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// blend an object between a close-up spec and a wide spec: [px, py, z, pxPerUnit, stretchX]
function morphSet(obj, camA, a, camB, b, k) {
  obj.position.copy(P(camA, a[0], a[1], a[2])).lerp(P(camB, b[0], b[1], b[2]), k);
  const s = lerp(Sc(camA, a[3], a[2]), Sc(camB, b[3], b[2]), k);
  obj.scale.set(s * lerp(a[4] ?? 1, b[4] ?? 1, k), s, s);
}
// a spiral flourish path in screen space: sweeps in from `from` and curls up around (cx, cy)
function curlPath(cam, from, cx, cy, r, z, dir = 1, turns = 1.5) {
  return (u) => {
    let px, py;
    const split = 0.52;
    const a0 = Math.atan2(from[1] - cy, from[0] - cx);
    if (u < split) {
      const v = u / split;
      const ex = cx + Math.cos(a0) * r, ey = cy + Math.sin(a0) * r;
      px = lerp(from[0], ex, v);
      py = lerp(from[1], ey, v) + Math.sin(v * Math.PI) * r * 0.55 * dir;
    } else {
      const v = (u - split) / (1 - split);
      const a = a0 + dir * v * turns * Math.PI * 2;
      const rr = r * (1 - v * 0.72);
      px = cx + Math.cos(a) * rr;
      py = cy + Math.sin(a) * rr;
    }
    return P(cam, px, py, z).toArray();
  };
}
// hang a can's world transform from screen pixels: height hpx, axis angle rz, spin ry
function holdCan(can, cam, px, py, z, hpx, rz = 0, ry = 0, rx = 0) {
  can.position.copy(P(cam, px, py, z));
  can.scale.setScalar(Sc(cam, hpx, z));
  can.rotation.set(rx, ry, rz, 'ZXY');
}

// ---------- shots 10 + 11: refreshment in the doorway, then the pull-back to the transformed room ----------
shot('10-11  the gulp → magic pull-back', 408, 468, () => {
  const scene = newScene('door', '#241008', 0.55);
  const cam = makeCam(12);
  const wide = makeCam(12);
  const HEAD = [0.17, 2.6, 0];
  const frameFor = (sx, sy, mag) => {
    const z = 12 / mag, f = 1200 / z;
    return [HEAD[0] - (sx - 640) / f, HEAD[1] - (360 - sy) / f, z];
  };
  const close = framing(...frameFor(695, 158, 1.92));
  const L = lights(scene, { sky: '#d8e0ff', ground: '#6a3a24', amb: 0.8, key: '#ffe0c8', keyI: 1.7, keyPos: [-5, 6, 9], back: '#c8dcff', backI: 2.6, backPos: [4, 4, -6], fill: 0.45, size: 9 });
  const floorY = P(wide, 640, 652, 0).y;
  woodFloor(scene, floorY, { base: '#c8905c', z: 1, d: 10, rough: 0.28 });

  // outside the door: dusk snow
  const outside = mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: frostTex(), color: new THREE.Color(0.85, 0.9, 1.0) }), scene, 0.4, -0.6, -4.2, { cast: false });
  const snow = snowfall(scene, { n: 240, box: [6, 9, 1.4], at: [0.4, -0.4, -3.2], size: 0.07 });

  // the wall around the doorway (colour changes as the room is refreshed)
  const wallM = new THREE.MeshStandardMaterial({ color: '#c8906c', roughness: 0.85 });

  const trimM = new THREE.MeshPhysicalMaterial({ map: woodTex('#e0b088', false), color: '#ffffff', roughness: 0.42, clearcoat: 0.4 });
  const doorM = new THREE.MeshPhysicalMaterial({ map: woodTex('#d8a478', false), color: '#ffffff', roughness: 0.38, clearcoat: 0.5 });
  const ironM = new THREE.MeshStandardMaterial({ color: '#4a2c20', metalness: 0.55, roughness: 0.42 });

  // jambs and lintel: local x = ±1 are the inner edges
  const frameG = group(scene);
  for (const s of [-1, 1]) {
    mesh(RBOX(0.17, 3.3, 0.25, 0.03), trimM, frameG, s * 1.08, -0.2, 0);
    mesh(RBOX(0.1, 3.5, 0.18, 0.03), trimM, frameG, s * 1.26, -0.15, -0.03);
    mesh(RBOX(0.055, 3.2, 0.1, 0.02), trimM, frameG, s * 0.96, -0.2, 0.02);
  }
  mesh(RBOX(2.7, 0.18, 0.3, 0.03), trimM, frameG, 0, 1.45, 0.02);
  mesh(RBOX(2.8, 0.09, 0.34, 0.02), trimM, frameG, 0, 1.62, 0.04);
  for (const s of [-1, 1]) mesh(BOX(7, 11, 0.1), wallM, frameG, s * 4.8, 0, -0.2);
  mesh(BOX(2.7, 4, 0.1), wallM, frameG, 0, 4.3, -0.2);
  // fanlight over the lintel
  // pale storm-door mullions inside the opening
  const storm = new THREE.MeshStandardMaterial({ color: '#b8cce8', roughness: 0.3, emissive: new THREE.Color('#34486a') });
  for (const x of [-0.62, 0.62]) mesh(RBOX(0.07, 3.2, 0.05, 0.015), storm, frameG, x, -0.25, -0.12, { cast: false });
  for (const y of [1.08, 0.2]) mesh(RBOX(1.9, 0.06, 0.05, 0.015), storm, frameG, 0, y, -0.12, { cast: false });
  const fan = group(frameG, 0, 1.68, -0.02);
  fan.scale.set(1.2, 1.1, 1);
  mesh(new THREE.CircleGeometry(0.98, 48, 0, Math.PI), new THREE.MeshBasicMaterial({ map: frostTex(), color: new THREE.Color(1.0, 1.1, 1.25) }), fan, 0, 0, 0, { s: [1, 0.55, 1], cast: false });
  mesh(TOR(0.55, 0.03, 8, 40, Math.PI), trimM, fan, 0, 0, 0.03, { s: [1, 0.55, 1] });
  mesh(TOR(1.0, 0.07, 10, 60, Math.PI), trimM, fan, 0, 0, 0.03, { s: [1, 0.55, 1] });
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    mesh(curveTube([[0, 0, 0.02], [Math.cos(a) * 0.96, Math.sin(a) * 0.53, 0.02]], 0.02, 4, 6), trimM, fan);
  }

  // the open door with its wheel window; local unit = window radius
  const door = group(scene);
  {
    const sh = new THREE.Shape();
    sh.moveTo(-1.9, -6.3); sh.lineTo(2.25, -6.3); sh.lineTo(2.25, 2.4); sh.lineTo(-1.9, 2.4); sh.closePath();
    const hole = new THREE.Path();
    hole.absellipse(0, 0, 1.0, 1.18, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 40 }), doorM, door, 0, 0, -0.28);
    mesh(TOR(1.06, 0.12, 12, 60), doorM, door, 0, 0, 0.04, { s: [1, 1.16, 1] });
    mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshStandardMaterial({ color: '#8a7468', roughness: 0.2, metalness: 0.3 }), door, 0, 0, -0.2, { s: [1, 1.18, 1] });
    const lg = leaded(door, 1.9, 2.2, ironM, 0.045);
    lg.position.z = -0.1;
    mesh(TOR(0.7, 0.05, 8, 48), ironM, door, 0, 0, -0.1, { s: [1, 1.16, 1] });
    for (const [x, y, w, h] of [[-0.85, -3.9, 1.3, 3.4], [1.05, -3.9, 1.7, 3.4], [-0.85, -1.62, 1.3, 0.7], [1.65, 0.1, 0.75, 3.4]]) {
      for (const s of [-1, 1]) {
        mesh(RBOX(0.09, h, 0.08, 0.02), doorM, door, x + (s * w) / 2, y, 0.06);
        mesh(RBOX(w, 0.09, 0.08, 0.02), doorM, door, x, y + (s * h) / 2, 0.06);
      }
    }
    const brass = metal('#c8c4c0', 0.2);
    mesh(SPH(0.17, 18, 12), brass, door, -1.5, -1.9, 0.25);
    mesh(RBOX(0.55, 0.14, 0.14, 0.05), brass, door, -1.25, -1.9, 0.3);
    mesh(RBOX(0.22, 0.8, 0.07, 0.03), brass, door, -1.5, -1.95, 0.05);
  }
  // sidelight with leading, right of the doorway
  const side = group(scene);
  mesh(new THREE.PlaneGeometry(1, 4.6), new THREE.MeshBasicMaterial({ map: frostTex(), color: new THREE.Color(0.4, 0.48, 0.6) }), side, 0, 0, 0, { cast: false });
  leaded(side, 1, 4.5, ironM, 0.028).position.z = 0.04;
  for (const s of [-1, 1]) {
    mesh(RBOX(0.2, 5, 0.2, 0.03), trimM, side, s * 0.6, 0, 0.06);
    mesh(RBOX(1.4, 0.2, 0.2, 0.03), trimM, side, 0, s * 2.4, 0.06);
  }

  const paintD = new THREE.MeshPhysicalMaterial({ color: '#e8ecf4', roughness: 0.35, clearcoat: 0.5 });
  const paintT = new THREE.MeshPhysicalMaterial({ color: '#dce0ea', roughness: 0.4, clearcoat: 0.4 });
  const swaps = [];
  for (const g of [door, frameG, side]) g.traverse((o) => {
    if (o.isMesh && o.material === doorM) swaps.push([o, doorM, paintD]);
    else if (o.isMesh && o.material === trimM) swaps.push([o, trimM, paintT]);
  });
  const lounge = group(scene);
  {
    const q = P(wide, 190, 340, -1.7);
    windowPane(lounge, q.x, q.y, q.z, S(wide, 190, -1.7), S(wide, 270, -1.7), { gain: 0.85, bars: [2, 1], frame: '#b8bcc8' });
    mesh(BOX(S(wide, 240, -1.5), 0.14, 0.5), paintT, lounge, ...wp(wide, 190, 492, -1.5));
  }
  // curtains, light string and furniture that appear with the wide view
  const reds = [];
  for (const [px, w, sd] of [[60, 200, 1], [1010, 120, 1], [1130, 150, -1]]) {
    reds.push(curtain(scene, ...wp(wide, px, 250, -1.4), S(wide, w, -1.4), S(wide, 560, -1.4), '#8a0812', { folds: 4, depth: 0.2, side: sd, seed: px }));
  }
  const bulbs = lightString(scene, [wp(wide, -80, 6, -1.2), wp(wide, 200, 30, -1.2), wp(wide, 440, 8, -1.2), wp(wide, 640, -8, -1.2), wp(wide, 860, 12, -1.2), wp(wide, 1100, 28, -1.2), wp(wide, 1360, 6, -1.2)], 34, 0.11, { k: 8, colors: ['#ff5a3a', '#5ad86a', '#ffd060', '#5a9aff'], halo: 3.6 });
  const chair = group(scene, ...wp(wide, 70, 590, 1.4));
  chair.scale.setScalar(1.2);
  chair.rotation.set(0, 0.5, 0.2);
  const dwood = glossy('#2c140a', { rough: 0.3 });
  mesh(RBOX(1.5, 0.16, 1.3, 0.05), dwood, chair, 0, 0, 0);
  for (const x of [-0.65, 0.65]) for (const z of [-0.55, 0.55]) mesh(CYL(0.08, 0.06, z < 0 ? 3.9 : 1.6, 10), dwood, chair, x, z < 0 ? 1.15 : -0.8, z);
  for (const y of [1.3, 2.0, 2.8]) mesh(RBOX(1.3, 0.24, 0.1, 0.04), dwood, chair, 0, y, -0.55);
  const arm2 = group(scene, ...wp(wide, 1262, 560, 1.4));
  const cream = knit(yarnTex('#c8b8a8', { repeat: [3, 3], heather: 0.4 }), { nRepeat: [14, 14], nScale: 1 });
  mesh(RBOX(1.5, 2.0, 1.2, 0.5), cream, arm2, 0.35, -0.2, 0);
  mesh(CAP(0.42, 1.3, 8, 18), cream, arm2, -0.25, -0.1, 0.45, { r: [0.2, 0, 0.3] });
  for (const [px, py, w, h, wrapK, rib] of [[130, 680, 110, 105, 'flakes', '#2f8a28'], [225, 690, 95, 70, 'stripes', '#b01c22'], [1095, 660, 120, 80, 'limeknit', '#b01c22'], [1070, 600, 90, 62, 'red', '#d8d0c4']]) {
    const a = P(wide, px, py, -0.7);
    present(scene, a.x, a.y, a.z, S(wide, w, -0.7), S(wide, h, -0.7), S(wide, 90, -0.7), wrapK, rib, hash1(px) - 0.5);
  }
  for (const [px, py, st] of [[96, 668, 1], [140, 700, 0], [437, 655, 1], [1000, 660, 3]]) bauble(scene, ...wp(wide, px, py, 0.4), S(wide, 15, 0.4), st);

  // chunky ankle boots, only seen in the full-length view
  const boots = [];
  {
    const hide = std('#5a2a14', { roughness: 0.5 }), sole = std('#241208', { roughness: 0.8 }), cuff = std('#8a4a24', { roughness: 0.65 });
    for (const [px, yaw] of [[603, -0.45], [736, 0.45]]) {
      const b = group(scene, ...wp(wide, px, 654, 0.3));
      b.scale.setScalar(S(wide, 62, 0.3));
      b.rotation.y = yaw;
      mesh(CAP(0.4, 0.55, 8, 20), hide, b, 0, -0.08, 0.28, { r: [Math.PI / 2, 0, 0], s: [1.05, 1, 0.82] });
      mesh(CYL(0.36, 0.42, 0.75, 20), hide, b, 0, 0.3, -0.02);
      mesh(TOR(0.37, 0.09, 10, 28), cuff, b, 0, 0.68, -0.02, { r: [Math.PI / 2, 0, 0] });
      mesh(RBOX(0.9, 0.18, 1.45, 0.08), sole, b, 0, -0.42, 0.28);
      boots.push(b);
    }
  }
  const dog = bulldog('sit');
  scene.add(dog.g);
  const catL = cat('leap'), catS = cat('sit');
  scene.add(catL.g, catS.g);
  const pine = tree(scene, { h: 6.8, rad: 1.45, seed: 101, branches: 300, lights: 42, ornaments: 0, bulbSize: 0.12, star: 'gold', front: true });
  const can = sodaCan('cran');
  scene.add(can);

  const swirls = [];
  for (let i = 0; i < 6; i++) swirls.push(new Ribbon(scene, { width: 0.1, k: 1.5, opacity: 0.85, seed: i }));
  const winds = [];
  for (let i = 0; i < 5; i++) winds.push(new Ribbon(scene, { width: 0.24, k: 1.3, opacity: 0.5, seed: i + 8 }));
  const swirlDef = [
    [[-60, 560], 112, 640, 62, 1, 17.35], [[330, 760], 165, 655, 40, -1, 17.42], [[760, 170], 975, 70, 80, -1, 17.55],
    [[1330, 470], 1110, 640, 60, 1, 17.45], [[860, 760], 1060, 690, 45, -1, 17.7], [[1330, 40], 1070, 190, 50, 1, 17.85],
  ];
  const glints = sparkles(scene, 60, { color: '#e8f2ff', k: 2.4 });
  const flakes = sparkles(scene, 10, { color: '#e8f2ff', k: 1.6, tex: 'flake' });
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();

  return (t) => {
    const k = smooth(18.17, 18.58, t);
    const white = smooth(18.12, 18.45, t);
    mood(white > 0.5 ? 'bright' : 'cosy');
    if (white <= 0.5) setRim('#cfe0ff', 0.7, [-0.45, 0.4, -0.3]);
    const s = onTwos(t);

    const mag = kf(t, [[17.0, 1.88], [17.5, 1.93], [18.05, 2.02], [18.17, 1.95], [18.3, 1.36], [18.46, 1.06, 'out'], [18.65, 1.0]]);
    const sx = kf(t, [[17.0, 702], [17.5, 695], [18.05, 690], [18.3, 672], [18.55, 656]]);
    const sy = kf(t, [[17.0, 176], [17.5, 158], [18.05, 142], [18.3, 127], [18.55, 101]]);
    const [cx, cyy, cz] = frameFor(sx, sy, mag);
    cam.position.set(cx + wob(t * 0.8, 12) * 0.015, cyy + wob(t * 0.9, 13) * 0.012, cz);

    // the room turns from warm wood to frosty white
    wallM.color.copy(tmpA.set('#5e1c16')).lerp(tmpB.set('#9c9ca8'), white);
    trimM.color.setRGB(1, 1, 1).lerp(tmpB.setRGB(1.45, 1.7, 2.1), white);
    doorM.color.setRGB(0.66, 0.46, 0.38).lerp(tmpB.setRGB(1.4, 1.65, 1.95), white);
    L.hemi.intensity = lerp(0.55, 0.85, white);
    L.key.color.set('#ffe0c8').lerp(tmpB.set('#f4f6ff'), white);
    L.fill.intensity = lerp(0.35, 0.5, white);
    outside.material.color.setRGB(0.8, 0.88, 1.0).multiplyScalar(lerp(1.25, 1.45, white));
    snow(t);
    morphSet(door, close, [70, 490, -1.0, 168, 0.62], wide, [442, 268, -1.0, 65, 1], k);
    const paint = white > 0.5;
    for (const [m, was, now] of swaps) m.material = paint ? now : was;
    door.rotation.y = lerp(0.35, 0.18, k);
    morphSet(frameG, close, [626, 522, -1.55, 252], wide, [645, 368, -1.55, 196], k);
    morphSet(side, close, [1064, 430, -1.6, 146], wide, [772, 345, -1.5, 62], k);
    lounge.visible = t > 18.2;
    reds.forEach((m) => (m.visible = t > 18.2));
    bulbs.g.visible = chair.visible = arm2.visible = t > 18.2;
    boots.forEach((b) => (b.visible = t > 18.36));

    // ---- hero ----
    const h = at(scene, 'hero', wide, 657, 101, 61, 0, -0.06);
    const sip = 1 - smooth(17.24, 17.46, s);
    const grin = smooth(17.85, 18.0, s);
    idle(h, t, 61, {
      blink: sip > 0.5 ? 1 : undefined,
      lookX: -0.05, lookY: sip * 0.3,
      jaw: sip * 0.2 + grin * 0.14 + heroLineJaw(t) * 0.34,
      smile: kf(s, [[17.3, 0], [17.5, 0.35], [17.75, 0.5], [17.95, 0.95], [18.6, 0.8]]),
      brow: kf(s, [[17.3, 0.05], [17.5, 0.35], [17.85, 0.15], [18.0, 0.35]]),
      squint: grin * 0.2, droop: sip * 0.5 + 0.26,
    }, [sip * -0.34 + kf(s, [[17.5, 0.04], [18.0, -0.05], [18.6, 0.08]]), sip * -0.36, sip * -0.16 + kf(s, [[17.6, 0.05], [18.0, 0.1], [18.6, 0.03]])]);

    // arm and can poses: close-up first, full body afterwards
    const wk = smooth(18.12, 18.42, s);
    const raise = smooth(18.72, 18.98, s);
    const closeR = { el: mixV([362, 512, 0.5], [335, 388, 0.7], sip), wr: mixV([262, 352, 1.35], [486, 150, 1.45], sip) };
    const wideR = { el: [522, 196, 0.35], wr: [466, 132, 0.9] };
    const poseArm = (side, c, w) => {
      const el = mixV(L2(h, close, c.el[0], c.el[1], c.el[2]), L2(h, wide, w.el[0], w.el[1], w.el[2]), wk);
      const wr = mixV(L2(h, close, c.wr[0], c.wr[1], c.wr[2]), L2(h, wide, w.wr[0], w.wr[1], w.wr[2]), wk);
      const a = h.arms[side];
      return { a, el, wr, sh: [a.side * h.sx, h.sy, -0.05] };
    };
    {
      const R = poseArm('R', closeR, wideR);
      R.a.set(R.sh, R.el, R.wr, 'hold', sip > 0.5 && wk < 0.5 ? [0.95, 0.15, 0] : [0.25, 0.97, 0], sip > 0.5 && wk < 0.5 ? [0.1, -0.5, -0.85] : [0.55, 0.05, -0.8]);
      const wideL = { el: mixV([742, 225, 0.3], [800, 112, 0.2], raise), wr: mixV([742, 285, 0.9], [818, 42, 0.7], raise) };
      const Lf = poseArm('L', { el: [925, 575, 0.2], wr: [962, 790, 0.7] }, wideL);
      Lf.a.set(Lf.sh, Lf.el, Lf.wr, raise > 0.5 ? 'open' : t > 18.2 ? 'hold' : 'relaxed', raise > 0.5 ? [0.15, 1, 0] : t > 18.2 ? [0.2, -1, 0] : [0.1, -1, 0.1], [-0.2, 0, 1]);
    }
    {
      const a = P(close, lerp(296, 610, sip), lerp(246, 122, sip), lerp(1.15, 1.3, sip));
      const b = P(wide, 466, 104, 0.75);
      can.position.copy(a).lerp(b, wk);
      can.scale.setScalar(lerp(Sc(close, lerp(212, 175, sip), 1.2), Sc(wide, 66, 0.75), wk));
      can.rotation.set(0, lerp(-0.1, 0.5, sip), lerp(0.06, -2.2, sip) * (1 - wk) + 0.12 * wk, 'ZXY');
    }

    // ---- dog, cat, tree ----
    dog.g.visible = t > 18.2;
    put(dog.g, wide, 950, 464, 0.9, 72, 0, -0.95, 0);
    dog.head.set({ jaw: 0.1, open: 1, lookY: 0.7, lookX: -0.2, ear: 0.1 });
    dog.neck.rotation.set(-0.35, -0.1, 0);
    const landed = t > 19.25;
    const fall = clamp((t - 18.78) / 0.47);
    catL.g.visible = t > 18.78 && !landed;
    put(catL.g, wide, lerp(882, 925, fall), lerp(98, 385, fall * fall), 0.8, 66, 0, 0.1, kf(fall, [[0, -0.5], [0.45, -1.3], [0.75, -2.1], [1, -0.3]]));
    catL.set({ yowl: 0.8, yaw: -0.3 });
    catS.g.visible = landed;
    const squash = Math.exp(-Math.max(0, t - 19.25) * 12) * Math.sin(Math.max(0, t - 19.25) * 30);
    put(catS.g, wide, 950, 418 + squash * 16, 0.9, 42, 0, -0.2, squash * 0.15);
    catS.set({ lookX: -0.4, lookY: 0.1, yowl: 0.15, yaw: 0.2, roll: 0.1 });

    const swing = kf(t, [[18.17, 0], [18.45, 1, 'out']]);
    const gone = smooth(18.7, 18.98, t);
    pine.g.visible = t > 18.17 && t < 19.0;
    pine.g.position.copy(P(wide, lerp(1900, 1400, swing) + gone * 330, lerp(760, 335, swing) - gone * 220, 0.35));
    pine.g.rotation.set(0, 0, Math.PI / 2 - (1 - swing) * 0.5 - gone * 0.8);
    pine.g.scale.setScalar(0.93);

    // ---- magic: curls of cold air, wind streaks, glints and flakes ----
    swirls.forEach((r, i) => {
      const [from, x, y, rad, dir, t0] = swirlDef[i];
      const a = smooth(t0, t0 + 0.4, t);
      const out = smooth(18.18, 18.4, t);
      r.mesh.visible = a > 0 && out < 1;
      if (r.mesh.visible) r.set(curlPath(close, from, x, y, rad, 0.9, dir), a, Math.max(0, a - 0.9), (1 - out) * 0.9);
    });
    winds.forEach((r, i) => {
      const a = clamp((t - 18.2 - i * 0.09) / 0.55);
      r.mesh.visible = a > 0 && a < 1;
      if (r.mesh.visible) {
        const y0 = [330, 170, 90, 430, 40][i];
        r.set(curlPath(wide, [i % 2 ? 1400 : -140, y0 + 60], i % 2 ? 860 - i * 20 : 300 + i * 25, y0 - 20, 58, 0.6, i % 2 ? 1 : -1, 1.1), a * 1.5, Math.max(0, a * 1.6 - 0.75), 0.75);
      }
    });
    const gcam = k > 0.5 ? wide : close;
    glints(t, (i) => {
      const life = ((t * (0.7 + hash1(i) * 0.7) + hash1(i * 3.1)) % 1);
      const side = i % 2 ? 1 : 0;
      const px = (side ? 900 : 0) + hash1(i * 7.7) * 380 + life * 40;
      const py = 120 + hash1(i * 5.9) * 560 - life * 60;
      const q = P(gcam, px, py, 0.8);
      return [q.x, q.y, q.z, (0.04 + hash1(i * 2.2) * 0.1) * (k > 0.5 ? 1.7 : 1), smooth(17.25, 17.6, t) * Math.sin(life * Math.PI), 0];
    });
    flakes(t, (i) => {
      const age = (t - 17.3 - i * 0.07);
      if (age < 0) return null;
      const q = P(gcam, (i % 2 ? 940 : 130) + hash1(i) * 200 + Math.sin(age * 3 + i) * 20, 220 + hash1(i * 4) * 420 + age * 90, 0.9);
      return [q.x, q.y, q.z, (0.07 + hash1(i * 9) * 0.1) * (k > 0.5 ? 1.5 : 1), clamp(age * 5), age + i];
    });

    return {
      scene, cam,
      dof: { focus: cam.position.z - 0.5, aperture: lerp(24, 12, k) },
      grade: { ...BRIGHT_GRADE, exposure: lerp(0.9, 0.98, white), tint: [lerp(1.05, 0.98, white), 1.0, lerp(0.96, 1.05, white)], bloom: lerp(0.12, 0.27, white), glow: lerp(0.05, 0.12, white), lift: [lerp(0.022, 0.016, white), 0.012, lerp(0.012, 0.032, white)], contrast: lerp(1.08, 1.12, white), vignette: lerp(0.52, 0.55, white) },
      shutter: t > 18.17 && t < 18.5 ? 0.8 : 0.45,
    };
  };
});

// ---------- shots 12-14: the tree comes back up, cans pop on, the hero does the can tricks ----------
shot('12-14  can tree → finger spin and toss', 468, 542, () => {
  const scene = newScene('bright', '#40100c', 0.55);
  const cam = makeCam(12);
  const base = makeCam(12);
  lights(scene, { sky: '#eef0ff', ground: '#7a3a28', amb: 0.85, key: '#fff2e8', keyI: 1.7, keyPos: [-5, 6, 9], back: '#e8f0ff', backI: 2.2, backPos: [-6, 4, -5], fill: 0.4, size: 9 });
  const zw = -5.0, u = (px) => S(base, px, zw);
  wallPlane(scene, 0, 0, zw - 0.35, 36, 24, '#8a1812');
  // white chimney breast, ceiling and moulding
  const paint = std('#e8e0dc', { roughness: 0.8 });
  const plain = new THREE.Color('#8a1812'), frosted = new THREE.Color('#e8e0dc');
  mesh(BOX(u(620), u(900), 0.3), paint, scene, ...wp(base, 590, 330, zw - 0.15));
  // sloping ceiling with two runs of crown moulding, and a shaded return where the red wall starts
  const crownW = mcached('crownW', () => std('#f4ece8', { roughness: 0.55 }));
  const run = (a, b, h, mat, dz) => {
    const p = P(base, a[0], a[1], zw + dz), q = P(base, b[0], b[1], zw + dz);
    const m = mesh(BOX(p.distanceTo(q), u(h), 0.35, 0.03), mat, scene, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
    m.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
  };
  const ceil = mcached('ceilShade', () => std('#b8b0b4', { roughness: 0.85 }));
  run([340, -62], [668, 14], 120, ceil, 0.1);
  run([668, 14], [900, -70], 120, ceil, 0.12);
  for (const [dy, h, dz] of [[0, 20, 0.35], [24, 9, 0.28], [-52, 8, 0.4]]) {
    run([330, -2 + dy], [668, 76 + dy], h, crownW, dz);
    run([668, 76 + dy], [905, -8 + dy], h, crownW, dz + 0.02);
  }
  run([890, -80], [890, 800], 26, ceil, 0.15);
  // snowy window with red curtains
  windowPane(scene, ...wp(base, 205, 340, zw), u(560), u(760), { gain: 0.72, bars: [4, 3], frame: '#6c7490' });
  for (const [px, w, side] of [[198, 230, -1], [452, 118, -1]]) curtain(scene, ...wp(base, px, 350, zw + 0.55), u(w), u(780), '#860610', { folds: 3, depth: 0.26, side, seed: px });
  const tv = tvSet(scene, u(400), u(360), 'court', { gain: 0.9, soft: 2 });
  tv.g.position.copy(P(base, 1168, 266, zw + 0.55));
  tv.g.rotation.y = -0.36;
  const frameD = mcached('tvDeep', () => glossy('#120c0a', { rough: 0.35, env: 0.5 }));
  for (const sd of [-1, 1]) {
    mesh(RBOX(u(26), u(412), 0.4, 0.05), frameD, tv.g, sd * u(213), 0, 0);
    mesh(RBOX(u(452), u(26), 0.4, 0.05), frameD, tv.g, 0, sd * u(193), 0);
  }
  const cream = mcached('mantelCream', () => std('#d8b890', { roughness: 0.55 }));
  mesh(RBOX(u(520), u(34), 1.1, 0.05), cream, scene, ...wp(base, 1140, 545, zw + 0.6));
  mesh(RBOX(u(440), u(300), 0.5, 0.05), cream, scene, ...wp(base, 1150, 740, zw + 0.3));
  mesh(new THREE.PlaneGeometry(u(200), u(170)), mcached('hearthDark', () => std('#200804')), scene, ...wp(base, 1150, 700, zw + 0.58));
  const fl = group(scene, ...wp(base, 1150, 760, zw + 0.65));
  flames(fl, [[0, 0, 0, u(120), u(130), 3.1], [u(40), 0, 0.02, u(80), u(100), 7.7, -0.1]], 1.6);
  const zm = zw + 1.1;
  garland(scene, [wp(base, 880, 590, zm), wp(base, 920, 505, zm), wp(base, 1030, 500, zm), wp(base, 1140, 520, zm), wp(base, 1240, 500, zm), wp(base, 1360, 520, zm)], { n: 190, size: 0.8, berries: 110, cones: 10, seed: 111 });
  for (const [px, hh] of [[935, 105], [1055, 78], [1100, 62], [1210, 110]]) candle(scene, ...wp(base, px, 508, zm - 0.2), u(hh), u(15), { holder: true });
  stocking(scene, ...wp(base, 975, 570, zm + 0.2), 0, { s: u(72), rz: 0.05 });
  const ls = (px, py) => wp(base, px, py, zw + 0.9);
  lightString(scene, [ls(-60, -10), ls(130, 70), ls(300, 38), ls(450, 95), ls(560, 135), ls(660, 110)], 24, 0.13, { k: 7, colors: ['#5ad86a', '#ff5a3a', '#ffd060', '#5a9aff'], halo: 3.4 });
  lightString(scene, [ls(560, 60), ls(700, 175), ls(800, 150), ls(880, 70), ls(960, 40)], 18, 0.12, { k: 9, halo: 3.4 });

  // the tree, pivoting up from the floor
  const TZ = -2.4, tu = (px) => S(base, px, TZ);
  const pivot = group(scene, ...wp(base, 652, 880, TZ));
  const pine = tree(pivot, { h: tu(812), rad: tu(218), seed: 112, branches: 520, lights: 70, ornaments: 0, bulbSize: tu(19), star: 'silver', front: true, greens: ['#2a6a22', '#38822c', '#1f561c', '#4c9432'] });
  const starGlow = haloSprite('#f4f8ff', tu(190), 2.2, 0.75);
  starGlow.position.set(0, tu(812) * 1.03, 0.4);
  pivot.add(starGlow);
  const canSpots = [
    [668, 150, 0], [560, 268, 2], [668, 262, 2], [604, 332, 0], [492, 356, 1], [700, 372, 1], [782, 468, 0],
    [592, 455, 1], [716, 536, 2], [524, 590, 2], [804, 590, 0], [672, 612, 1], [612, 180, 2], [740, 300, 0],
  ];
  pivot.updateMatrixWorld(true);
  const treeCans = canSpots.map(([px, py, v], i) => {
    const c = sodaCan(['cran', 'green', 'silver'][v]);
    const r = lerp(tu(30), tu(200), clamp((py - 60) / 600));
    const z = TZ + Math.max(0.2, Math.sqrt(Math.max(0, r * r - ((px - 652) / 100) ** 2))) + 0.5;
    c.position.copy(pivot.worldToLocal(P(base, px, py, z)));
    c.userData.s = S(base, 100, z);
    c.rotation.set((hash1(i) - 0.5) * 0.2, (hash1(i * 7) - 0.5) * 0.9, (hash1(i * 3) - 0.5) * 0.35);
    pivot.add(c);
    return c;
  });
  const wrapRibbons = [new Ribbon(scene, { width: 0.34, k: 1.9, opacity: 0.95, seed: 3 }), new Ribbon(scene, { width: 0.2, k: 1.6, opacity: 0.85, seed: 5 })];
  const top = P(base, 652, 50, TZ), bot = P(base, 652, 700, TZ);
  const spiral = (ph) => helix(top.x, 0, TZ, tu(310), tu(120), bot.y, top.y, 2.4, ph);
  const glints = sparkles(scene, 46, { color: '#eaf4ff', k: 2.6 });

  const riser = sodaCan('cran');
  const can = sodaCan('cran');
  scene.add(riser, can);

  return (t) => {
    mood('bright');
    setRim('#e8eeff', 0.5, [-0.55, 0.45, -0.3]);
    const s = onTwos(t);
    tv.draw(t);
    const push = kf(t, [[19.5, 0], [20.5, 1, 'io'], [22.58, 1]]);
    cam.position.set(kf(t, [[19.5, -0.25], [20.0, 0]]) + wob(t * 0.8, 14) * 0.025, kf(t, [[19.5, 0.12], [20.0, 0]]) + wob(t * 0.9, 15) * 0.02, lerp(12.35, 12, push));
    cam.rotation.set(0, 0, kf(t, [[19.5, 0.035], [20.0, 0]]));

    // tree swings in from the left and settles
    const u0 = clamp((t - 19.5) / 0.55);
    paint.color.copy(plain).lerp(frosted, smooth(19.84, 20.22, t));
    const settle = t > 19.88 ? Math.sin((t - 19.88) * 13) * Math.exp(-(t - 19.88) * 5.5) * 0.07 : 0;
    pivot.rotation.z = (1 - EASE.out(u0)) * 0.82 + settle;
    pivot.position.copy(P(base, 652 - (1 - EASE.out(u0)) * 90, 880, TZ + (1 - EASE.out(u0)) * 2.2));
    treeCans.forEach((c, i) => {
      const born = 19.98 + (i % 14) * 0.028;
      const g = clamp((t - born) / 0.18);
      c.visible = g > 0;
      c.scale.setScalar(c.userData.s * EASE.back(g));
    });
    wrapRibbons.forEach((r, i) => {
      const a = clamp((t - 19.72 - i * 0.08) / 0.8);
      r.mesh.visible = a > 0 && a < 1;
      if (r.mesh.visible) r.set(spiral(i * 2.6), a * 1.35, Math.max(0, a * 1.5 - 0.55), 1 - smooth(0.8, 1, a));
    });
    glints(t, (i) => {
      const life = (t * (0.8 + hash1(i)) + hash1(i * 5.3)) % 1;
      const h = hash1(i * 2.7);
      const w = 40 + h * 230;
      const q = P(base, 652 + (hash1(i * 9.9) - 0.5) * 2 * w, 80 + h * 580, TZ + 2.4);
      return [q.x, q.y, q.z, 0.08 + hash1(i * 1.7) * 0.2, Math.sin(life * Math.PI) * smooth(19.85, 20.1, t) * (1 - smooth(20.6, 21.1, t)), 0];
    });

    // a can rises past the lens
    const up = clamp((t - 20.36) / 0.34);
    riser.visible = up > 0 && up < 1;
    holdCan(riser, base, lerp(548, 520, up), kf(up, [[0, 960], [0.55, 590, 'out'], [1, 1000, 'in']]), 4.5, 330, 0.16, t * 6);

    // ---- hero ----
    const inK = smooth(20.52, 20.82, t);
    const hx = kf(s, [[20.5, -190], [20.75, 420, 'out'], [21.08, 440], [21.33, 412], [21.5, 482], [21.583, 536], [21.667, 566], [21.75, 676], [21.917, 665], [22.0, 648], [22.083, 600], [22.167, 540], [22.25, 482], [22.58, 482]]);
    const hy = kf(s, [[20.5, 330], [20.75, 290], [21.08, 224], [21.33, 238], [21.5, 217], [21.667, 231], [21.75, 274], [21.917, 300], [22.0, 250], [22.167, 232], [22.25, 262], [22.42, 226], [22.58, 230]]);
    const lean = kf(s, [[20.5, -0.3], [20.75, -0.04], [21.33, 0.12], [21.5, 0.02], [21.83, -0.42], [22.0, -0.3], [22.25, 0.05], [22.58, 0.1]]);
    const h = at(scene, 'hero', base, hx, hy, 106, 0.2, kf(s, [[20.75, 0.12], [21.5, 0.05], [21.83, -0.25], [22.25, 0.15]]), lean);
    h.g.visible = t > 20.56;
    idle(h, t, 61, {
      lookX: kf(s, [[20.75, 0.25], [21.1, 0.55], [21.5, 0.6], [21.83, -0.8], [22.0, -0.5], [22.25, 0], [22.45, 0.2]]),
      lookY: kf(s, [[20.75, 0], [21.1, 0.3], [21.5, 0.55], [21.83, 0.4], [22.25, 0]]),
      smile: kf(s, [[20.75, 0.9], [21.5, 0.85], [22.0, 0.95], [22.25, 0.6], [22.45, 0.3]]),
      jaw: kf(s, [[20.75, 0.34], [21.1, 0.2], [21.5, 0.28], [21.83, 0.36], [22.1, 0.2], [22.4, 0.05]]),
      brow: 0.32, droop: 0.22,
    }, [kf(s, [[20.75, 0.05], [21.5, 0.15], [21.83, -0.2], [22.25, 0.05]]), 0, kf(s, [[20.75, 0.08], [21.3, -0.08], [22.0, -0.06], [22.25, 0.08]])]);

    // can trick: spin on a finger, flick up, catch on the far side, present to the lens, toss away
    const spinning = t < 21.3;
    const cx = kf(t, [[20.5, 300], [20.75, 818, 'out'], [21.08, 828], [21.3, 842], [21.42, 858], [21.5, 893], [21.535, 902], [21.583, 1015, 'lin'], [21.667, 760, 'lin'], [21.75, 185, 'lin'], [21.833, 192], [21.917, 170], [22.0, 162], [22.083, 173], [22.167, 194], [22.25, 367], [22.275, 392], [22.333, 900, 'lin'], [22.417, 1235, 'lin'], [22.55, 1650, 'lin']]);
    const cy = kf(t, [[20.5, 400], [20.75, 268, 'out'], [21.08, 118], [21.3, 80], [21.42, 84], [21.5, 97], [21.535, 112], [21.583, 508, 'lin'], [21.667, 830, 'lin'], [21.75, 268, 'lin'], [21.833, 149], [21.917, 172], [22.0, 292], [22.083, 324], [22.167, 425], [22.25, 605], [22.275, 596], [22.333, 340, 'lin'], [22.417, 117, 'lin'], [22.55, -80, 'lin']]);
    const cz = kf(t, [[20.75, 1.2], [21.5, 1.2], [21.83, 1.8], [22.0, 3.0], [22.28, 4.2], [22.55, 3.0]]);
    const ch = kf(t, [[20.75, 150], [21.08, 126], [21.5, 124], [21.83, 150], [22.0, 240], [22.28, 270], [22.55, 200]]);
    const crz = kf(t, [[20.75, 0.05], [21.3, 0.02], [21.5, -0.25], [21.83, 1.25], [22.0, 0.12], [22.12, 0.2], [22.28, -0.9], [22.55, -4.0]]);
    can.visible = t > 20.52;
    holdCan(can, base, cx, cy, cz, ch, crz, spinning ? t * 21 : kf(t, [[21.3, 0.6], [21.83, 5.5], [22.0, 6.2], [22.28, 6.5]]), t > 21.45 && t < 21.9 ? -0.5 : 0);

    const sh = (px, py) => [hx + px, hy + py];
    // screen-right arm (the one doing the spin)
    const rEl = [kf(s, [[20.75, 745], [21.08, 790], [21.5, 800], [21.583, 850], [21.667, 790], [21.75, 760], [22.25, 740], [22.42, 690]]), kf(s, [[20.75, 615], [21.08, 430], [21.5, 400], [21.583, 500], [21.667, 590], [21.75, 560], [22.25, 570], [22.42, 640]]), 0.5];
    const rWr = [kf(s, [[20.75, 790], [21.08, 826], [21.33, 836], [21.5, 905], [21.583, 962], [21.667, 810], [21.75, 720], [22.0, 800], [22.25, 790], [22.42, 668]]), kf(s, [[20.75, 450], [21.08, 280], [21.33, 205], [21.5, 252], [21.583, 548], [21.667, 725], [21.75, 760], [22.0, 700], [22.25, 690], [22.42, 588]]), kf(s, [[21.5, 1.5], [22.25, 1.2], [22.42, 2.5]])];
    const offer = s > 22.3, low = s > 21.65 && !offer;
    arm(h, 'L', base, rEl, rWr, s < 21.4 ? 'point' : s < 21.55 ? 'splay' : s < 21.65 ? 'hold' : 'open', s < 21.4 ? [0.05, 1, 0] : s < 21.55 ? [0.7, 0.5, 0] : offer ? [1, -0.08, 0.35] : low ? [0.25, -1, 0.2] : [0.9, -0.15, 0.2], offer ? [0, 1, 0.35] : s > 21.35 && s < 21.55 ? [0.05, 0.75, 0.65] : [0, 0, 1]);
    // screen-left arm: swings round behind to take the catch
    const lEl = [kf(s, [[20.75, 235], [21.5, 245], [21.75, 330], [21.833, 335], [21.917, 325], [22.0, 355], [22.25, 300], [22.45, 330]]), kf(s, [[20.75, 640], [21.5, 600], [21.75, 440], [21.833, 335], [21.917, 400], [22.0, 480], [22.25, 580], [22.45, 600]]), 0.4];
    const lWr = [kf(s, [[20.75, 180], [21.5, 195], [21.75, 205], [21.833, 132], [21.917, 150], [22.0, 200], [22.167, 215], [22.25, 335], [22.45, 330]]), kf(s, [[20.75, 790], [21.5, 760], [21.75, 560], [21.833, 352], [21.917, 292], [22.0, 420], [22.167, 500], [22.25, 668], [22.45, 750]]), s > 21.7 ? 2.1 : 0.8];
    arm(h, 'R', base, lEl, lWr, s > 21.85 && s < 22.3 ? 'hold' : 'splay', s > 21.7 && s < 22.35 ? [-0.4, 0.9, 0.1] : [-0.1, -1, 0.1], s > 21.9 ? [0.3, 0.9, -0.3] : [0, 0, 1]);

    return {
      scene, cam,
      dof: { focus: cam.position.z - kf(t, [[20.4, -2.2], [20.8, 0.6]]), aperture: kf(t, [[20.4, 12], [20.85, 92]]), nearK: 0.25 },
      grade: { ...BRIGHT_GRADE, exposure: 0.88, tint: [1.02, 0.99, 1.02], bloom: 0.24, glow: 0.1, lift: [0.018, 0.01, 0.024], contrast: 1.08, vignette: 0.55 },
      shutter: t < 19.9 ? 0.05 : (t > 21.52 && t < 21.8) || t > 22.28 ? 0.6 : 0.34,
    };
  };
});

// ===================== shot 15: the buffet gets refreshed =====================
shot('15  buffet turns festive', 542, 590, () => {
  const scene = newScene('cosy', '#33100a', 0.55);
  const cam = makeCam(12);
  const base = makeCam(12);
  const L = lights(scene, { sky: '#ffd0b4', ground: '#4a1c10', amb: 0.65, key: '#ffd6b8', keyI: 1.8, keyPos: [-4, 6, 9], back: '#ff9850', backI: 2.2, backPos: [5, 5, -7], size: 10, fill: 0.4 });
  const room = buffetRoom(scene, base, { seed: 3 });
  room.beans.visible = false;

  // the bright dressing that sweeps across from the right
  const zw = -4.5, u = (px) => S(base, px, zw);
  const pieces = [];
  const whiteWall = new THREE.MeshStandardMaterial({ color: '#d4ccd0', roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const px = -80 + i * 180;
    pieces.push([px, mesh(BOX(u(182), u(820), 0.04), whiteWall, scene, ...wp(base, px, 360, zw))]);
  }
  for (const px of [265, 815, 1055]) {
    const w = windowPane(scene, ...wp(base, px, 300, zw + 0.1), u(140), u(330), { gain: 0.95, bars: [1, 2], frame: '#e8e4ec' });
    pieces.push([px, w]);
  }
  for (const [px, w, side] of [[120, 110, 1], [380, 120, -1], [765, 100, 1], [900, 90, -1], [1000, 90, 1], [1120, 100, -1]]) {
    pieces.push([px, curtain(scene, ...wp(base, px, 305, zw + 0.55), u(w), u(420), '#a80c18', { folds: 3, depth: 0.2, side, tie: 0.5, tieY: -0.12, seed: px + 5 })]);
  }
  const g2 = (px, py) => wp(base, px, py, zw + 0.85);
  for (const [a, b, c] of [[30, 150, 330], [330, 470, 610], [690, 790, 880], [930, 1030, 1180]]) {
    pieces.push([b, garland(scene, [g2(a, 105), g2(b, 78), g2(c, 105)], { n: 70, size: 0.55, berries: 24, cones: 2, seed: a + 3 })]);
  }
  const multi = lightString(scene, [g2(-80, -5), g2(160, 40), g2(330, 12), g2(520, 44), g2(700, 22), g2(880, 55), g2(1060, 28), g2(1200, 60), g2(1360, 40)], 46, 0.12, { k: 7, halo: 3.6, colors: ['#ffe0c0', '#c0e0ff', '#ffc0d0', '#d8ffd0'], seed: 9 });
  multi.g.position.z += 0.5;

  // turkey: dull and dark first, golden and glistening once refreshed
  const dull = turkeyPlatter({ wood: false });
  const roast = dull.bird.children[0].material.clone();
  roast.color.set('#d89472');
  Object.assign(roast, { roughness: 0.6, clearcoat: 0.16, envMapIntensity: 0.75 });
  roast.onBeforeCompile = dull.bird.children[0].material.onBeforeCompile;
  roast.customProgramCacheKey = dull.bird.children[0].material.customProgramCacheKey;
  dull.bird.children[0].material = roast;
  const gold = turkeyPlatter({ glossyK: 2, wood: false });
  scene.add(dull.g, gold.g);
  const glaze = gold.bird.children[0].material.clone();
  glaze.color.set('#ffc49a');
  glaze.onBeforeCompile = gold.bird.children[0].material.onBeforeCompile;
  glaze.customProgramCacheKey = gold.bird.children[0].material.customProgramCacheKey;
  gold.bird.children[0].material = glaze;
  for (const b of [dull, gold]) {
    put(b.g, base, 616, 662, 2.2, 192, 0.13, 0.2, 0);
    b.g.scale.y *= 1.2;
  }

  const wCan = sodaCan('cran'), bCan = sodaCan('cran'), cCan = sodaCan('silver');
  const band = mesh(TOR(0.2, 0.055, 10, 28), mcached('wristband', () => glossy('#e8b818', { rough: 0.35 })), scene);
  scene.add(wCan, bCan, cCan);
  const glints = sparkles(scene, 30, { color: '#fff4ee', k: 2.2 });
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();

  return (t) => {
    const sweep = kf(t, [[22.9, 1500], [23.34, -240, 'io']]);
    const bright = smooth(22.82, 23.26, t);
    mood('cosy');
    setRim(bright > 0.5 ? '#f0e8ff' : '#ff9440', 0.55, [-0.5, 0.45, -0.35]);
    const s = onTwos(t);
    room.tick(t);
    pieces.forEach(([px, o]) => (o.visible = px > sweep));
    multi.g.visible = sweep < 200;
    room.string.g.visible = sweep >= 200;
    dull.g.visible = sweep >= 600;
    gold.g.visible = sweep < 600;
    L.hemi.color.copy(tmpA.set('#ffd0b4')).lerp(tmpB.set('#f4ecff'), bright);
    L.hemi.intensity = lerp(0.65, 1.2, bright);
    L.key.color.copy(tmpA.set('#ffd6b8')).lerp(tmpB.set('#fff4ee'), bright);
    L.back.color.copy(tmpA.set('#ff9850')).lerp(tmpB.set('#d8e4ff'), bright);
    cam.position.set(wob(t * 0.7, 16) * 0.025, wob(t * 0.8, 17) * 0.015, 12 - smooth(22.6, 24.6, t) * 0.22);

    // ---- woman ----
    const surprised = smooth(23.55, 23.72, s) * (1 - smooth(23.9, 24.02, s));
    const holds = smooth(23.9, 24.05, s);
    const wx = kf(s, [[22.6, 242], [22.85, 275], [23.1, 215], [23.6, 205], [24.0, 218]]);
    const wy = kf(s, [[22.6, 148], [22.85, 122], [23.1, 160], [23.75, 158], [24.05, 186]]);
    const w = at(scene, 'woman', base, wx, wy, 76, -1.8, kf(s, [[22.6, 0.05], [22.85, 0.75], [23.1, 0.4], [23.5, 0.1]]));
    idle(w, t, 41, {
      lookX: kf(s, [[22.6, 0], [22.85, 0.6], [23.1, 0.7], [23.7, 0], [24.05, 0], [24.4, 0.7]]),
      lookY: kf(s, [[23.7, 0], [24.05, -0.7], [24.4, 0]]),
      wide: surprised * 1 + (t < 23.5 && t > 23.0 ? 0.35 : 0), jaw: surprised * 0.45,
      brow: kf(s, [[22.6, 0.1], [23.1, 0.5], [23.75, 1], [24.05, 0.3]]), smile: kf(s, [[22.6, 0.25], [23.6, 0], [24.05, 0.5]]),
      droop: kf(s, [[22.6, 0.2], [22.85, 0.8], [23.05, 0.15], [23.6, 0]]),
    }, [kf(s, [[22.85, 0.35], [23.1, 0.25], [23.6, 0]]), holds * 0.22, 0.02]);
    const rx = lerp(lerp(112, 130, surprised), 192, holds), ry = lerp(lerp(520, 372, surprised), 398, holds);
    arm(w, 'R', base, [lerp(lerp(120, 125, surprised), 142, holds), lerp(lerp(390, 430, surprised), 440, holds), 0.45], [rx, ry, 1.35], holds > 0.5 ? 'hold' : surprised > 0.5 ? 'splay' : 'relaxed', holds > 0.5 ? [0.9, 0.3, 0] : surprised > 0.5 ? [-0.6, 0.8, 0] : [0, -1, 0], holds > 0.5 ? [0.2, 0.1, -1] : [0.3, 0, 1]);
    const lx = lerp(lerp(352, 345, surprised), 245, holds), ly = lerp(lerp(520, 372, surprised), 400, holds);
    arm(w, 'L', base, [lerp(lerp(345, 340, surprised), 300, holds), lerp(lerp(390, 430, surprised), 440, holds), 0.45], [lx, ly, 1.35], holds > 0.5 ? 'hold' : surprised > 0.5 ? 'splay' : 'relaxed', holds > 0.5 ? [-0.9, 0.3, 0] : surprised > 0.5 ? [0.6, 0.8, 0] : [0, -1, 0], holds > 0.5 ? [-0.2, 0.1, -1] : [-0.3, 0, 1]);
    wCan.visible = t > 23.55;
    holdCan(wCan, base, lerp(kf(t, [[23.55, 20], [23.75, 148, 'out']]), 218, holds), lerp(kf(t, [[23.55, 190], [23.75, 346]]), 372, holds), 0.3, lerp(96, 90, holds), lerp(-0.35, 0.02, holds), 0.2);

    // ---- man in the beret ----
    const out = smooth(22.9, 23.08, s);
    const lean = out * (1 - smooth(23.55, 23.72, s));
    const sip = smooth(23.9, 24.06, s);
    const duck = smooth(22.66, 22.84, s) * (1 - out);
    const bx = lerp(lerp(lerp(548, 535, duck), 648, lean), 520, sip) + smooth(23.6, 23.75, s) * 30 * (1 - sip);
    const by = lerp(lerp(lerp(196, 318, duck), 176, lean), 188, sip) + smooth(23.6, 23.75, s) * 30 * (1 - sip);
    const bhh = lerp(86, 108, lean);
    const be = at(scene, 'beret', base, bx, by, bhh, lerp(-1.9, -0.7, lean), lerp(0, -0.12, lean) + sip * 0.4, kf(s, [[23.6, 0], [23.75, -0.22], [23.9, -0.1], [24.06, 0.1]]));
    idle(be, t, 42, {
      smile: kf(s, [[22.6, 0.8], [23.1, 1], [23.8, 0.8], [24.06, 0.2]]), jaw: kf(s, [[22.6, 0.3], [23.1, 0.42], [23.8, 0.3], [24.06, 0.12]]),
      brow: 0.4, lookX: kf(s, [[22.6, 0], [23.1, 0.3], [23.75, 0.6]]), blink: sip > 0.5 ? 1 : undefined,
    }, [kf(s, [[23.1, 0.12], [24.06, 0.28]]), kf(s, [[23.8, 0], [24.06, -0.3]]), kf(s, [[23.1, -0.08], [23.75, -0.15], [24.06, -0.18]])]);
    const bwx = lerp(lerp(lerp(700, 900, lean), 735, smooth(23.55, 23.72, s)), 628, sip);
    const bwy = lerp(lerp(lerp(470, 152, lean), 196, smooth(23.55, 23.72, s)), 214, sip);
    const bz = lerp(lerp(1.2, 2.3, lean), 1.4, sip);
    arm(be, 'L', base, [lerp(lerp(790, 818, lean), 720, sip) + 20, lerp(lerp(420, 300, lean), 300, sip), 0.6], [bwx, bwy, bz], 'hold', [lerp(-0.3, -0.8, sip), 0.9, 0], [-0.4, 0, -0.9]);
    arm(be, 'R', base, [bx - 190, by + 250, 0.4], [bx - 120, by + 330, 1.1], 'relaxed', [0.3, -0.7, 0.4]);
    bCan.visible = t > 22.78;
    const cz = lerp(lerp(-0.6, 1.3, lean), -0.6, sip);
    const bcx = lerp(lerp(lerp(965, 918, out), 726, smooth(23.55, 23.72, s)), 600, sip);
    const bcy = lerp(lerp(kf(t, [[22.78, -120], [22.95, 70]]), 112, out), 168, smooth(23.55, 23.72, s));
    holdCan(bCan, base, bcx, lerp(bcy, 172, sip), cz, lerp(lerp(150, 195, lean), 105, smooth(23.55, 23.72, s)), lerp(lerp(0.12, 0.95, smooth(23.55, 23.72, s)), 1.95, sip), -0.2);
    be.g.updateMatrixWorld(true);
    {
      const W = be.g.localToWorld(V3(...L2(be, base, bwx, bwy, bz)));
      const E = be.g.localToWorld(V3(...L2(be, base, lerp(lerp(790, 818, lean), 720, sip) + 20, lerp(lerp(420, 300, lean), 300, sip), 0.6)));
      band.position.copy(W).lerp(E, 0.16);
      band.quaternion.setFromUnitVectors(V3(0, 0, 1), W.clone().sub(E).normalize());
      band.scale.setScalar(be.g.scale.x * 1.15);
      band.visible = t > 22.95;
    }

    // ---- man in the cardigan ----
    const cdr = smooth(23.9, 24.08, s);
    const cg = at(scene, 'cardigan', base, kf(s, [[22.6, 1000], [23.75, 1025], [24.08, 1010]]), kf(s, [[22.6, 262], [23.1, 250], [23.75, 272], [24.08, 290]]), 86, -1.7, -0.08);
    idle(cg, t, 43, {
      lookX: kf(s, [[22.6, -0.4], [23.0, -0.7], [23.75, -0.5], [24.08, 0]]), lookY: kf(s, [[23.75, 0], [24.08, 0.2]]),
      smile: kf(s, [[22.6, 0.25], [23.25, 0.45], [24.08, 0]]), jaw: cdr * 0.3, wide: cdr * 0.4, brow: cdr * 0.5,
      droop: kf(s, [[23.05, 0.2], [23.25, 0.7], [23.45, 0.2]]),
    }, [-0.08, cdr * 0.08, 0.02]);
    arm(cg, 'R', base, [lerp(895, 920, cdr), lerp(470, 468, cdr), 0.5], [lerp(920, 1030, cdr), lerp(600, 430, cdr), 1.4], cdr > 0.5 ? 'hold' : 'relaxed', cdr > 0.5 ? [0.95, 0.2, 0] : [0.1, -1, 0], cdr > 0.5 ? [0.1, 0, -1] : [0.2, 0, 1]);
    arm(cg, 'L', base, [lerp(1140, 1150, cdr), lerp(470, 470, cdr), 0.5], [lerp(1100, 1095, cdr), lerp(600, 432, cdr), 1.4], cdr > 0.5 ? 'hold' : 'relaxed', cdr > 0.5 ? [-0.95, 0.2, 0] : [-0.1, -1, 0], cdr > 0.5 ? [-0.1, 0, -1] : [-0.2, 0, 1]);
    cCan.visible = cdr > 0.1;
    holdCan(cCan, base, 1062, 418, 0.1, 92, -0.06, 0.1);

    glints(t, (i) => {
      const life = (t * (0.9 + hash1(i)) + hash1(i * 3.7)) % 1;
      const q = P(base, sweep + (hash1(i * 8.8) - 0.5) * 220, 40 + hash1(i * 2.9) * 640, 1.6);
      return [q.x, q.y, q.z, 0.1 + hash1(i * 1.9) * 0.3, Math.sin(life * Math.PI) * (sweep > -150 && sweep < 1400 ? 1 : 0), 0];
    });

    return {
      scene, cam,
      dof: { focus: cam.position.z + 0.2, aperture: 24 },
      grade: {
        ...WARM_GRADE, exposure: lerp(0.99, 1.0, bright), tint: [lerp(1.05, 1.0, bright), lerp(0.96, 0.99, bright), lerp(0.93, 1.02, bright)],
        bloom: 0.24, glow: lerp(0.1, 0.13, bright), lift: [lerp(0.07, 0.03, bright), 0.018, lerp(0.018, 0.034, bright)], contrast: lerp(1.04, 1.08, bright), vignette: lerp(0.5, 0.28, bright),
      },
    };
  };
});
