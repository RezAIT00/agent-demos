// ── the little red steam train ───────────────────────────────────────────────
function buildTrack(B) {
  reseed(1616);
  const N = 240;
  const ring = (radius, dy) => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU; return V3(Math.cos(a) * radius, trackY(a) + dy, Math.sin(a) * radius); });
  // ballast bed, dusted with snow
  const bed = Gsurf((u, v, o) => {
    const a = u * TAU, s = (v - 0.5) * 2;
    const r = TRACK_R + s * 0.031;
    o.set(Math.cos(a) * r, trackY(a) + 0.0042 - s * s * 0.0052 + (vnoise(u * 900, v * 9, 0.5) - 0.5) * 0.0016, Math.sin(a) * r);
  }, 720, 8, true);
  paintBy(bed, (c, x, y, z) => {
    const n = vnoise(x * 160, 3.1, z * 160), s = Math.abs(Math.hypot(x, z) - TRACK_R) / 0.031;
    c.set(0x77757c).lerp(COL(0xdfe8f8), clamp(sstep(0.38, 0.72, n) + sstep(0.55, 1.0, s), 0, 1));
  });
  B.add('ground', bed, null, null);
  const step = 0.0262 / TRACK_R;
  for (let a = 0; a < TAU - step * 0.5; a += step) {
    B.add('wood', Gbox(0.0105, 0.0042, 0.0475, 0.001, 1), 0x4e3420, M4([Math.cos(a) * TRACK_R, trackY(a) + 0.0062, Math.sin(a) * TRACK_R], [0, -PI / 2 - a, 0]), 0.2);
    if (RND() < 0.22) B.add('snow', Gblob(0.0044, 0.0021, 0.0072, { detail: 1, flat: 0.2, seed: a * 40 }), 0xeef3ff, M4([Math.cos(a) * (TRACK_R + pick([-0.019, 0, 0.019])), trackY(a) + 0.0086, Math.sin(a) * (TRACK_R + pick([-0.019, 0, 0.019]))], [0, -a, 0]));
  }
  for (const off of [-0.0138, 0.0138]) B.add('metal', Gtube(ring(TRACK_R + off, 0.0104), 0.00205, 560, 6, true), 0x8d929c, null);
  // trestle legs where the line crosses the stream
  const ac = Math.atan2(0.488, -0.456);
  for (const da of [-0.06, 0, 0.06]) for (const off of [-0.022, 0.022]) {
    const x = Math.cos(ac + da) * (TRACK_R + off), z = Math.sin(ac + da) * (TRACK_R + off);
    B.add('wood', Gcyl(0.0035, 0.0045, 0.03, 8), 0x3c2716, M4([x, trackY(ac + da) - 0.008, z]));
  }
}

function wheel(r, drive) {
  const b = new Builder();
  b.add('iron', Gtorus(r * 0.86, r * 0.15, 8, 28), 0x1a1a20, null);
  b.add('metal', Gtorus(r, r * 0.055, 6, 32), 0xaab0ba, null);
  const n = drive ? 10 : 6;
  for (let i = 0; i < n; i++) b.add(drive ? 'gloss' : 'iron', Gbox(r * 0.095, r * 1.62, r * 0.09), drive ? 0xb81c20 : 0x24242c, M4([0, 0, 0], [0, 0, (i / n) * PI]));
  b.add('metal', Gcyl(r * 0.22, r * 0.22, r * 0.42, 14), 0xd9a844, M4([0, 0, 0], [PI / 2, 0, 0]));
  if (drive) b.add('metal', Gsph(r * 0.13, 10, 8), 0xe8e8f0, M4([r * 0.46, 0, r * 0.24]));
  return b.build(MATS);
}

function buildTrain(village) {
  reseed(1717);
  const red = 0xb5141b, deep = 0x7c0c12, black = 0x16161c, brass = 0xe0ac48, cream = 0xece0c4, green = 0x1d4a34;
  const warm = new THREE.Color(1.0, 0.62, 0.22);
  const cars = [];
  const mkCar = (offset, build, wheels) => {
    const g = new THREE.Group();
    village.add(g);
    rig(build, g);
    const ws = [];
    for (const [x, r, drive] of wheels) for (const s of [-1, 1]) {
      const w = wheel(r, drive);
      const holder = new THREE.Group(); holder.position.set(x, r + 0.0006, s * 0.0158);
      holder.scale.z = s; holder.add(w); g.add(holder);
      ws.push({ w, r, s, x, drive });
    }
    const c = { g, offset, ws };
    cars.push(c);
    return c;
  };
  const winPane = (b, x, y, z, w, h, ry = 0) => {
    const M = M4([x, y, z], [0, ry, 0]);
    b.add('glow', Gbox(w, h, 0.0012), warm.clone().multiplyScalar(2.7), M);
    b.add('metal', Gbox(w + 0.0026, 0.0014, 0.0022), brass, mm(M, M4([0, h / 2 + 0.0006, 0])));
    b.add('metal', Gbox(w + 0.0026, 0.0017, 0.0028), brass, mm(M, M4([0, -h / 2 - 0.0006, 0])));
    for (const s of [-1, 0, 1]) b.add('metal', Gbox(s ? 0.0013 : 0.0007, h, 0.0022), brass, mm(M, M4([s * (w / 2 + 0.0005), 0, 0])));
  };
  // locomotive
  const engine = mkCar(0, (b) => {
    b.add('iron', Gbox(0.104, 0.0075, 0.03, 0.002), black, M4([0.002, 0.0192, 0]));
    b.add('gloss', Gbox(0.108, 0.0032, 0.037, 0.001), deep, M4([0.002, 0.0238, 0]));
    b.add('gloss', Gcyl(0.0158, 0.0158, 0.058, 28), red, M4([0.012, 0.0408, 0], [0, 0, PI / 2]));
    for (const x of [-0.012, 0.006, 0.025]) b.add('metal', Gtorus(0.016, 0.0014, 8, 40), brass, M4([x, 0.0408, 0], [0, PI / 2, 0]));
    b.add('iron', Gcyl(0.0168, 0.0168, 0.015, 28), black, M4([0.0475, 0.0408, 0], [0, 0, PI / 2]));
    b.add('metal', Gtorus(0.0138, 0.0011, 8, 36), brass, M4([0.0553, 0.0408, 0], [0, PI / 2, 0]));
    b.add('iron', Gsph(0.0126, 20, 12), 0x23232b, M4([0.0545, 0.0408, 0], [0, 0, 0], [0.22, 1, 1]));
    for (const a of [0, PI / 2, 0.7]) b.add('metal', Gbox(0.0012, 0.015, 0.0012), brass, M4([0.0577, 0.0408, 0], [a, 0, 0]));
    b.add('iron', Glathe([[0.0001, 0], [0.0068, 0], [0.0046, 0.006], [0.0042, 0.019], [0.0074, 0.028], [0.0078, 0.0305], [0.0058, 0.031], [0.0001, 0.03]], 20), black, M4([0.043, 0.054, 0]));
    b.add('metal', Gtorus(0.0073, 0.0012, 6, 24), brass, M4([0.043, 0.0838, 0], [PI / 2, 0, 0]));
    b.add('metal', Glathe([[0.0001, 0], [0.0074, 0], [0.0068, 0.008], [0.0048, 0.012], [0.0001, 0.0134]], 20), brass, M4([0.017, 0.0545, 0]));
    b.add('gloss', Glathe([[0.0001, 0], [0.0062, 0], [0.0056, 0.0055], [0.0001, 0.009]], 18), red, M4([-0.004, 0.0552, 0]));
    b.add('metal', Gcyl(0.0013, 0.0013, 0.013, 8), brass, M4([-0.016, 0.062, 0]));
    b.add('metal', Gsph(0.0024, 8, 6), brass, M4([-0.016, 0.069, 0]));
    b.add('snow', Gblob(0.016, 0.0024, 0.008, { detail: 2, flat: 0.1, seed: 4 }), 0xf4f7ff, M4([0.0295, 0.057, 0]));
    // cab
    b.add('gloss', Gbox(0.033, 0.038, 0.037, 0.0025), red, M4([-0.034, 0.0445, 0]));
    b.add('metal', Gbox(0.0345, 0.0018, 0.0385), brass, M4([-0.034, 0.043, 0]));
    for (const s of [-1, 1]) {
      winPane(b, -0.034, 0.0525, s * 0.0189, 0.019, 0.0115);
      winPane(b, -0.0171, 0.0555, s * 0.0102, 0.0085, 0.0092, PI / 2);
      b.add('metal', Gcyl(0.0007, 0.0007, 0.06, 6), brass, M4([0.019, 0.0475, s * 0.0186], [0, 0, PI / 2]));
      b.add('gloss', Gbox(0.023, 0.0115, 0.0072, 0.002), deep, M4([0.036, 0.0168, s * 0.0195]));
      b.add('metal', Gtorus(0.0048, 0.0007, 6, 20), brass, M4([0.048, 0.0168, s * 0.0195], [0, PI / 2, 0]));
    }
    const roof = new THREE.CylinderGeometry(0.031, 0.031, 0.043, 24, 1, false, -0.72, 1.44);
    b.add('iron', roof, 0x1c1c24, M4([-0.035, 0.0415, 0], [0, 0, PI / 2]));
    b.add('snow', Gblob(0.019, 0.0042, 0.0165, { detail: 3, noise: 0.16, flat: 0.1, seed: 7 }), 0xf4f7ff, M4([-0.036, 0.0728, 0]));
    // cowcatcher
    for (let i = -4; i <= 4; i++) {
      const top = V3(0.056, 0.0215, i * 0.0034), bot = V3(0.074 - Math.abs(i) * 0.0027, 0.0055, i * 0.0049);
      b.add('metal', Gcyl(0.00095, 0.00095, top.distanceTo(bot), 5), brass, M4Between(top, bot));
    }
    b.add('gloss', Gbox(0.006, 0.007, 0.04, 0.0012), deep, M4([0.0568, 0.0222, 0]));
    // headlamp
    b.add('metal', Gcyl(0.0078, 0.0078, 0.0115, 20), brass, M4([0.0515, 0.0642, 0], [0, 0, PI / 2]));
    b.add('metal', Gtorus(0.0072, 0.0012, 8, 28), brass, M4([0.0576, 0.0642, 0], [0, PI / 2, 0]));
    b.add('glow', new THREE.CircleGeometry(0.0066, 24), new THREE.Color(1.0, 0.86, 0.55).multiplyScalar(22), M4([0.0578, 0.0642, 0], [0, PI / 2, 0]));
    b.add('iron', Gbox(0.004, 0.006, 0.004), black, M4([0.05, 0.0575, 0]));
  }, [[-0.034, 0.0128, true], [-0.0055, 0.0128, true], [0.0225, 0.0105, true], [0.0455, 0.0075, false]]);
  // side rods
  const rods = [-1, 1].map((s) => {
    const g = rig((b) => {
      b.add('metal', Gbox(0.061, 0.0021, 0.0013, 0.0005), 0xc8ccd6, M4([-0.006, 0, 0]));
      for (const x of [-0.034, -0.0055, 0.0225]) b.add('metal', Gcyl(0.0021, 0.0021, 0.0025, 10), brass, M4([x, 0, 0], [PI / 2, 0, 0]));
    }, engine.g);
    g.userData.s = s;
    return g;
  });
  // coal tender
  mkCar(0.1085, (b) => {
    b.add('iron', Gbox(0.06, 0.006, 0.029, 0.0015), black, M4([0, 0.017, 0]));
    b.add('gloss', Gbox(0.056, 0.0235, 0.035, 0.0022), red, M4([0, 0.0315, 0]));
    for (const y of [0.0225, 0.0425]) b.add('metal', Gbox(0.0575, 0.0017, 0.0365), brass, M4([0, y, 0]));
    for (const s of [-1, 1]) {
      b.add('metal', Gtorus(0.0062, 0.0008, 6, 24), brass, M4([0, 0.0325, s * 0.0178]));
      b.add('metal', Gsph(0.0022, 8, 6), brass, M4([0, 0.0325, s * 0.0178], [0, 0, 0], [1, 1, 0.5]));
    }
    for (let i = 0; i < 40; i++) b.add('gloss', Gblob(rr(0.0035, 0.0062), rr(0.003, 0.0052), rr(0.0035, 0.0058), { detail: 0, noise: 0.5, seed: i }), 0x0b0b10, M4([rr(-0.022, 0.022), 0.0445 + rr(-0.001, 0.0035), rr(-0.012, 0.012)], [rr(0, 3), rr(0, 3), 0]));
  }, [[-0.0165, 0.008, false], [0.0165, 0.008, false]]);
  // passenger coaches
  for (const [off, body, label] of [[0.196, red, 0], [0.296, green, 1]]) {
    mkCar(off, (b) => {
      b.add('iron', Gbox(0.086, 0.0058, 0.028, 0.0015), black, M4([0, 0.017, 0]));
      b.add('gloss', Gbox(0.082, 0.0345, 0.0345, 0.0025), body, M4([0, 0.037, 0]));
      b.add('gloss', Gbox(0.0835, 0.0082, 0.036, 0.001), cream, M4([0, 0.0502, 0]));
      for (const y of [0.0262, 0.0552]) b.add('metal', Gbox(0.0838, 0.0016, 0.0363), brass, M4([0, y, 0]));
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) winPane(b, -0.0292 + k * 0.0146, 0.0402, s * 0.0178, 0.0092, 0.0122);
        winPane(b, s * 0.0416, 0.04, 0, 0.009, 0.012, PI / 2);
      }
      const roof = new THREE.CylinderGeometry(0.027, 0.027, 0.088, 24, 1, false, -0.76, 1.52);
      b.add('iron', roof, 0x2a2a34, M4([0, 0.0348, 0], [0, 0, PI / 2]));
      b.add('snow', Gblob(0.04, 0.0044, 0.0156, { detail: 3, noise: 0.2, flat: 0.1, seed: label * 9 + 2 }), 0xf4f7ff, M4([0, 0.0622, 0]));
    }, [[-0.029, 0.008, false], [-0.0145, 0.008, false], [0.0145, 0.008, false], [0.029, 0.008, false]]);
  }
  // couplings
  const links = [0.058, 0.153, 0.253].map(() => rig((b) => b.add('iron', Gbox(0.022, 0.0028, 0.004), 0x14141a, null), village));
  const linkAt = [0.0605, 0.1495, 0.2465];
  const OMEGA = 0.4545, TH0 = 0.13;   // crosses the front at the opening, and again past the cottage at the end
  const place = (obj, th) => {
    const y = trackY(th) + 0.0118;
    const slope = (trackY(th + 0.04) - trackY(th - 0.04)) / (0.08 * TRACK_R);
    obj.position.set(Math.cos(th) * TRACK_R, y, Math.sin(th) * TRACK_R);
    obj.rotation.set(0, -PI / 2 - th, Math.atan(slope), 'YZX');
  };
  ANIM.push((t) => {
    const th = TH0 + OMEGA * t;
    const dist = th * TRACK_R;
    for (const c of cars) {
      place(c.g, th - c.offset / TRACK_R);
      for (const w of c.ws) w.w.rotation.z = (-dist / w.r) * w.s * w.s;
    }
    const phase = -dist / 0.0128;
    for (const r of rods) {
      const q = phase + (r.userData.s > 0 ? 0 : PI / 2);
      r.position.set(Math.cos(q) * 0.0059, 0.0134 + Math.sin(q) * 0.0059, r.userData.s * 0.0204);
    }
    links.forEach((l, i) => { place(l, th - linkAt[i] / TRACK_R); l.position.y += 0.0055; });
    const hp = V3(0.075, 0.062, 0).applyEuler(engine.g.rotation).add(engine.g.position);
    VLIGHTS.headlamp = hp;
  });
}
