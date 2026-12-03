// ───────────────────────── the eight drifting islets ─────────────────────────
const ISLETS = [];

function isletBase(g, R, depth, seed, topColor = ['#63c443', '#75d04a', '#56b53f']) {
  const m = new VModel();
  const s = 0.8;
  const grass = topColor.map((c) => col(c));
  const r = mulberry32(seed);
  const n = Math.ceil(R / s) + 2;
  for (let x = -n; x < n; x++) for (let z = -n; z < n; z++) {
    const px = (x + 0.5) * s, pz = (z + 0.5) * s;
    const d = Math.hypot(px, pz) / (R * (0.9 + 0.2 * fbm2(x / 5 + seed, z / 5, 2)));
    if (d > 1) continue;
    const dep = Math.max(1, Math.round((depth * Math.pow(1 - d, 0.8) * (0.7 + 0.6 * noise2(x / 3 + seed, z / 3)) + 1.2) / s));
    m.set(x, -1, z, grass[(hash2(x + seed, z) * 3) | 0]);
    for (let k = 2; k <= dep; k++) m.set(x, -k, z, k < 4 ? TC.dirt[(hash3(x, k, z) * 3) | 0] : strataColor(x + seed * 7, -Math.round(k * 1.15) - 6, z));
    if (d > 0.82 && r() < 0.3) {
      const len = r.int(3, 11);
      for (let k = 0; k < len; k++) m.set(x + (px > 0 ? 1 : -1), -1 - k, z, col(k % 5 === 4 && r() < 0.6 ? r.pick(['#ffffff', '#c79bff', '#ffd24a']) : r.pick(['#4aa93e', '#62bd45'])));
    }
  }
  modelMesh(m, s, { parent: g });
  // a small anti-gravity crystal under each islet
  const c = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), new THREE.MeshBasicMaterial({ color: hdr('#c8f6ff', 2.2) }));
  c.scale.y = 2.4; c.position.y = -depth - 3.2; g.add(c);
  const h = halo('#9fe8ff', 0.8, 11, 0.55, g); h.position.copy(c.position);
}

function personModel(shirt, pants, skin = '#f2bd95', hair = '#3a2416') {
  const m = new VModel();
  const S_ = col(shirt), P_ = col(pants), K = col(skin, { j: 0.02 }), Hh = col(hair);
  m.box(-2, 0, -1, 0, 5, 1, P_); m.box(1, 0, -1, 3, 5, 1, P_);
  m.box(-2, 5, -1, 3, 10, 2, S_);
  m.box(-2, 10, -1, 3, 14, 3, K);
  m.box(-2, 13, -2, 3, 15, 2, Hh); m.box(-2, 10, -2, 3, 13, -1, Hh);
  m.set(-1, 12, 2, col('#20140e')); m.set(1, 12, 2, col('#20140e'));
  return m;
}
function armModel(sleeve, hand = '#f2bd95') {
  const m = new VModel();
  m.box(-1, -4, -1, 1, 1, 1, col(sleeve)); m.box(-1, -6, -1, 1, -4, 1, col(hand));
  return m;
}
function robotModel() {
  const m = new VModel();
  const w = gloss('#f7f8fc'), s = metal('#aab4c8'), c = glow('#64f0ff', 3), d = col('#4b5368'), gd = metal('#f0bb50');
  m.box(-2, 0, -1, 0, 5, 1, s); m.box(1, 0, -1, 3, 5, 1, s); m.box(-3, 0, -1, 0, 1, 2, d); m.box(1, 0, -1, 4, 1, 2, d);
  m.box(-1, 5, -1, 2, 6, 1, d);
  m.box(-3, 6, -2, 4, 11, 2, w); m.box(-1, 8, 2, 2, 10, 3, c); m.box(-3, 10, -2, 4, 11, 2, gd);
  m.box(-2, 12, -2, 3, 16, 2, w); m.box(-2, 13, 2, 3, 15, 3, c); m.box(0, 16, 0, 1, 18, 1, gd); m.box(0, 11, 0, 1, 12, 1, d);
  return m;
}

function makeIslet(pos, R, depth, seed, ph, top) {
  const g = new THREE.Group();
  g.position.set(...pos);
  SCENE.add(g);
  isletBase(g, R, depth, seed, top);
  const isl = { g, pos, ph, R };
  ISLETS.push(isl);
  animate((t, p) => {
    g.position.set(pos[0] + 1.2 * Math.sin(TAU * (p + ph)), pos[1] + 2.0 * Math.sin(TAU * (p * 2 + ph)), pos[2]);
    g.rotation.y = 0.12 * Math.sin(TAU * (p + ph * 2));
  });
  return g;
}
const child = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

function buildIslets() {
  const white = gloss('#f8f6f1'), gold = metal('#f4bf50'), wood = col('#8a5a36'), wood2 = col('#a8703f'), leafs = ['#3fa83e', '#56bd45', '#2f9239'].map((c) => col(c));

  // 1 · humanoid robot pruning a bonsai
  {
    const g = makeIslet([-190, -14, 88], 13, 13, 1, 0.0);
    const m = new VModel();
    const pot = gloss('#2f6fd0'), potRim = gloss('#79b4ff');
    m.box(-9, 0, -5, 7, 4, 5, pot); m.box(-10, 4, -6, 8, 5, 6, potRim); m.box(-8, 4, -4, 6, 5, 4, TC.dirt[0]);
    const trunk = [[-1, 4, 0], [-4, 9, 1], [-1, 13, 0], [3, 16, -1], [1, 21, 0]];
    for (let i = 0; i < trunk.length - 1; i++) m.line(trunk[i], trunk[i + 1], 2 - i * 0.3, col('#7b4a30'), 1.7 - i * 0.3);
    m.line([-3, 10, 0], [-10, 12, 1], 1, col('#7b4a30'), 0.7); m.line([2, 15, 0], [9, 16, 0], 1, col('#7b4a30'), 0.7);
    for (const [x, y, z, rx] of [[-11, 14, 1, 6], [10, 18, 0, 5.6], [1, 24, 0, 7], [-4, 19, -2, 4.5]]) m.ellipsoid(x, y, z, rx, 2.4, rx * 0.8, (a, b, c) => pickC(leafs, a, b, c));
    modelMesh(m, 0.52, { parent: child(g, -3, 0, 0) });
    const robot = child(g, 7, 0, 2); robot.rotation.y = -Math.PI / 2 + 0.35;
    modelMesh(robotModel(), 0.52, { parent: robot });
    const arm = child(robot, -1.9, 5.5, 0.6);
    const am = new VModel();
    am.box(-1, -1, 0, 1, 1, 8, white); am.box(-1, -1, 8, 1, 1, 10, col('#4b5368'));
    am.box(-2, 0, 10, -1, 1, 14, metal('#dfe6f0')); am.box(1, 0, 10, 2, 1, 14, metal('#dfe6f0')); am.box(-1, 0, 9, 1, 1, 11, col('#e24b3b'));
    modelMesh(am, 0.45, { parent: arm });
    const arm2 = child(robot, 2.3, 5.4, 0.3); const a2 = new VModel(); a2.box(-1, -8, -1, 1, 0, 1, white); modelMesh(a2, 0.45, { parent: arm2 });
    const clip = instancedCubes(6, 0.42, MAT.matte, { parent: g }); for (let i = 0; i < 6; i++) clip.setColorAt(i, new THREE.Color('#58c244'));
    animate((t, p) => {
      arm.rotation.x = -0.22 + 0.2 * Math.sin(TAU * p * 6);
      arm.rotation.y = 0.18 * Math.sin(TAU * p * 3);
      for (let i = 0; i < 6; i++) { const u = fract(p * 6 + i / 6); clip.setMatrixAt(i, composeM(0.5 + Math.sin(i * 3) * 1.2, 8.5 - u * 8, 1 + Math.cos(i * 5), u * 9, u * 7, 0, u < 0.9 ? 1 : 0)); }
      clip.instanceMatrix.needsUpdate = true;
    });
    for (let i = 0; i < 40; i++) { const a = hash2(i, 70) * TAU, d = 5 + hash2(i, 71) * 6; const f = new THREE.Mesh(cubeGeo(0.5, hdr(['#ffffff', '#ffd23a', '#ff7fb0'][i % 3]).toArray()), MAT.matte); f.position.set(Math.cos(a) * d, 0.25, Math.sin(a) * d); g.add(f); }
  }

  // 2 · woolly mammoth calf with its keeper
  {
    const g = makeIslet([-166, 90, -60], 12, 11, 2, 0.15);
    const { body, leg } = mammothModels();
    const calf = child(g, -2.5, 0, 0); calf.rotation.y = Math.PI / 2 - 0.45;
    const b = child(calf, 0, 0, 0);
    modelMesh(body, 0.5, { parent: b });
    const legs = [[-1.7, 4.5, 2.1], [1.7, 4.5, 2.1], [-1.7, 4.5, -2.6], [1.7, 4.5, -2.6]].map(([x, y, z]) => { const l = child(calf, x, y, z); modelMesh(leg, 0.5, { parent: l }); return l; });
    const keeper = child(g, 8, 0, 3); keeper.rotation.y = -Math.PI / 2 - 0.2;
    modelMesh(personModel('#e8542f', '#33507a'), 0.42, { parent: keeper });
    const arm = child(keeper, -1.2, 4.0, 0.2); modelMesh(armModel('#e8542f'), 0.42, { parent: arm });
    const a2 = child(keeper, 1.9, 4.0, 0.2); modelMesh(armModel('#e8542f'), 0.42, { parent: a2 });
    const bucket = new VModel(); bucket.cyl(0, 0, 2.4, 0, 4, metal('#b9c2d2')); bucket.cyl(0, 0, 1.8, 4, 5, col('#7bd24a'));
    modelMesh(bucket, 0.45, { parent: child(g, 5.2, 0, 3.6) });
    const hay = new VModel(); hay.ellipsoid(0, 1, 0, 5, 2.4, 4, col('#e8c75a', { j: 0.2 })); modelMesh(hay, 0.5, { parent: child(g, 4, 0, -4) });
    animate((t, p) => {
      b.position.y = 0.2 * Math.abs(Math.sin(TAU * p * 4));
      calf.rotation.z = 0.025 * Math.sin(TAU * p * 4);
      legs.forEach((l, i) => (l.rotation.x = 0.12 * Math.sin(TAU * (p * 4 + (i % 2) * 0.5))));
      arm.rotation.x = -1.25 + 0.3 * Math.sin(TAU * p * 6);
    });
  }

  // 3 · a person painting at an easel while a small drone holds the palette
  {
    const g = makeIslet([-122, -8, 112], 12, 11, 3, 0.3);
    const e = new VModel();
    e.line([-8, 0, 2], [-1, 24, 0], 0.7, wood); e.line([8, 0, 2], [1, 24, 0], 0.7, wood); e.line([0, 0, -7], [0, 23, -1], 0.7, wood);
    e.box(-9, 8, 0, 10, 9, 3, wood2);
    for (let x = -9; x < 9; x++) for (let y = 9; y < 22; y++) {
      const edge = x === -9 || x === 8 || y === 9 || y === 21;
      let c = y > 17 ? '#5b8fe6' : y > 15 ? '#ffb98a' : y > 12 ? '#8fd24f' : '#3fae9d';
      const d = Math.hypot(x + 0.5, (y - 16.5) * 1.05);
      if (d > 2.4 && d < 3.9) c = '#fff6e0';
      if (d < 1.3) c = '#ffd23a';
      e.set(x, y, 1, col(edge ? '#fffaf0' : c, { j: 0.04 }));
    }
    const easel = child(g, -2.5, 0, -1); easel.rotation.y = 0.35;
    modelMesh(e, 0.42, { parent: easel });
    const painter = child(g, 3.2, 0, 4); painter.rotation.y = Math.PI + 0.75;
    modelMesh(personModel('#8c5fe0', '#2d3a55', '#c98b63', '#1c120c'), 0.48, { parent: painter });
    const arm = child(painter, -1.45, 4.6, 0.3);
    const am = armModel('#8c5fe0', '#c98b63'); am.box(0, -9, -1, 1, -6, 0, col('#c9a26a')); am.box(0, -11, -1, 1, -9, 0, col('#ff4f8a'));
    modelMesh(am, 0.48, { parent: arm });
    const drone = child(g, 8.5, 8, 1);
    modelMesh(droneModel('#ffffff'), 0.38, { parent: drone });
    const pal = new VModel();
    pal.ellipsoid(0, 0, 0, 6, 0.8, 4.4, col('#d8a86a'));
    ['#ff3b3b', '#ffd21f', '#2f86ff', '#35c45a', '#ffffff', '#a55cff'].forEach((c, i) => { const a = i * 0.95 - 0.4; pal.box(Math.round(Math.cos(a) * 3.5) - 1, 1, Math.round(Math.sin(a) * 2.4) - 1, Math.round(Math.cos(a) * 3.5) + 1, 2, Math.round(Math.sin(a) * 2.4) + 1, col(c)); });
    const palette = child(drone, 0, -2.1, 0); palette.rotation.x = 0.35;
    modelMesh(pal, 0.45, { parent: palette });
    animate((t, p) => {
      arm.rotation.x = -1.75 + 0.28 * Math.sin(TAU * p * 8);
      arm.rotation.z = 0.2 * Math.sin(TAU * p * 5);
      drone.position.y = 7.6 + 0.6 * Math.sin(TAU * p * 6);
      drone.rotation.y = 0.2 * Math.sin(TAU * p * 3);
    });
  }

  // 4 · golden chandelier-like quantum computer under a glass bell
  {
    const g = makeIslet([112, -9, 112], 12, 11, 4, 0.45, ['#7f8aa6', '#8d98b3', '#737e99']);
    const base = new VModel();
    base.cyl(0, 0, 16, 0, 2, white); base.cyl(0, 0, 17, 1, 2, gold); base.cyl(0, 0, 13, 2, 4, white);
    modelMesh(base, 0.5, { parent: g });
    const q = new VModel();
    const g1 = metal('#ffc94a', 0.08), g2 = metal('#e8a83a', 0.08), cyan = glow('#8ff4ff', 3.4), hot = glow('#ffd37a', 2.2);
    const tiers = [[34, 11], [27, 9], [20.5, 7.2], [14.5, 5.4], [9.5, 3.6]];
    tiers.forEach(([y, r], i) => {
      q.cyl(0, 0, r, Math.round(y), Math.round(y) + 1, g1);
      q.cyl(0, 0, r, Math.round(y) + 1, Math.round(y) + 2, g2, r - 1.4);
      const next = tiers[i + 1];
      const y2 = next ? next[0] + 1 : 5;
      for (let k = 0; k < 10 - i; k++) {
        const a = (k / (10 - i)) * TAU + i * 0.4;
        const r1 = r - 1.2, r2 = (next ? next[1] : 1.6) - 0.8;
        const mid = [Math.cos(a) * (r1 + r2) * 0.62, (y + y2) / 2 - 1.5, Math.sin(a) * (r1 + r2) * 0.62];
        q.line([Math.cos(a) * r1, y, Math.sin(a) * r1], mid, 0.5, k % 3 ? g1 : g2);
        q.line(mid, [Math.cos(a) * r2, y2, Math.sin(a) * r2], 0.5, k % 3 ? g1 : g2);
        if (k % 2 === 0) q.set(mid[0], mid[1], mid[2], hot);
      }
    });
    q.cyl(0, 0, 1.3, 5, 40, g2); q.cyl(0, 0, 3, 39, 41, white); q.box(-2, 3, -2, 2, 7, 2, cyan);
    const core = child(g, 0, 1.6, 0);
    modelMesh(q, 0.4, { parent: core });
    const bellMat = glassMaterial('#e2f6ff', 0.07, 0.65);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 14.5, 48, 1, true), bellMat); bell.position.y = 9; bell.renderOrder = 5; g.add(bell);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(6.2, 48, 20, 0, TAU, 0, Math.PI / 2), bellMat); cap.position.y = 16.2; cap.scale.y = 0.7; cap.renderOrder = 5; g.add(cap);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshStandardMaterial({ color: '#f4bf50', metalness: 0.88, roughness: 0.3 })); knob.position.y = 21; g.add(knob);
    const hl = halo('#ffd27a', 1.0, 22, 0.5, g); hl.position.y = 8;
    animate((t, p) => { core.rotation.y = p * TAU; hl.material.opacity = 0.42 + 0.18 * Math.sin(TAU * p * 8); });
  }

  // 5 · transparent bubble house with a hammock
  {
    const g = makeIslet([214, 12, 14], 14, 13, 5, 0.6);
    const deck = new VModel();
    deck.cyl(0, 0, 11.5, 0, 1, wood2); deck.cyl(0, 0, 12.5, 0, 1, white, 11.5);
    deck.box(-7, 1, -5, 0, 4, 2, white); deck.box(-7, 4, -5, -4, 5, 2, col('#ff7a6a')); deck.box(-4, 4, -5, 0, 5, 2, col('#4fc0e8'));
    deck.box(3, 1, -6, 7, 5, -3, wood); deck.ellipsoid(5, 8, -4.5, 3, 3.4, 3, (a, b, c) => pickC(leafs, a, b, c));
    deck.box(4, 1, 3, 6, 6, 4, metal('#e9b04a')); deck.box(3, 6, 2, 7, 8, 5, glow('#ffd58a', 2.4));
    const hg = child(g, -3.5, 0, -1);
    modelMesh(deck, 0.55, { parent: hg });
    const res = child(hg, 1.6, 0.55, 2.6); modelMesh(personModel('#ffcb3d', '#38527c'), 0.26, { parent: res });
    const bub = new THREE.Mesh(new THREE.SphereGeometry(7.6, 56, 36), glassMaterial('#cdeeff', 0.05, 0.72)); bub.position.set(-3.5, 6.2, -1); bub.renderOrder = 6; g.add(bub);
    const ringM = new VModel(); for (let a = 0; a < 220; a++) { const th = (a / 220) * TAU; ringM.set(Math.cos(th) * 15, 0, Math.sin(th) * 15, gold); }
    modelMesh(ringM, 0.48, { parent: child(g, -3.5, 1.4, -1) });
    const posts = new VModel(); posts.box(-1, 0, -1, 1, 13, 1, wood);
    modelMesh(posts, 0.5, { parent: child(g, 5.2, 0, 6.5) }); modelMesh(posts, 0.5, { parent: child(g, 12, 0, 1) });
    const pivot = child(g, 8.6, 5.9, 3.75); pivot.rotation.y = Math.atan2(5.5, 6.8);
    const ham = new VModel();
    for (let x = -9; x < 10; x++) {
      const y = Math.round(-6 + Math.pow(Math.abs(x) / 9, 2) * 6);
      for (let z = -3; z < 3; z++) ham.set(x, y, z, col((x + 20) % 3 ? '#ff5f8a' : '#fff2e0'));
      if (Math.abs(x) < 4) { ham.set(x, y + 1, -1, col('#2fb4c8')); ham.set(x, y + 1, 0, col('#2fb4c8')); }
    }
    ham.box(4, -4, -2, 7, -1, 1, col('#f2bd95')); ham.box(6, -2, -2, 7, -1, 1, col('#3a2416'));
    modelMesh(ham, 0.48, { parent: pivot });
    animate((t, p) => { pivot.rotation.x = 0.22 * Math.sin(TAU * p * 4); });
  }

  // 6 · a library tree with books on its branches
  {
    const g = makeIslet([-196, 100, -80], 13, 12, 6, 0.75);
    const m = new VModel();
    const bark = ['#8a5638', '#744830', '#9d6844'].map((c) => col(c, { j: 0.1 }));
    const br = (a, b, r0, r1) => m.line(a, b, r0, (x, y, z) => pickC(bark, Math.round(x), Math.round(y), Math.round(z)), r1);
    br([0, 0, 0], [0, 14, 0], 3.6, 2.6);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; br([0, 1, 0], [Math.cos(a) * 6, -0.5, Math.sin(a) * 6], 1.8, 0.8); }
    const books = ['#e8483f', '#2f86d8', '#f4b41c', '#35a857', '#9157d6', '#f58b2c', '#f4f0e6', '#1fb5b0'].map((c) => col(c));
    const r = mulberry32(66);
    const limbs = [[[0, 9, 0], [-15, 13, 2]], [[0, 12, 0], [14, 17, 1]], [[0, 15, 0], [-10, 23, 3]], [[0, 16, 0], [9, 26, 2]], [[0, 18, 0], [0, 28, 0]]];
    for (const [a, b] of limbs) {
      br(a, b, 2, 1.1);
      for (let s = 0.3; s < 1.02; s += 0.11) {
        const x = Math.round(lerp(a[0], b[0], s)), y = Math.round(lerp(a[1], b[1], s)) + 2, z = Math.round(lerp(a[2], b[2], s));
        const h = r.int(2, 4);
        m.box(x, y, z - 1, x + 1, y + h, z + 3, r.pick(books));
      }
    }
    for (const [x, y, z, rr] of [[-14, 21, -3, 6], [13, 25, -3, 6], [-7, 31, -2, 7], [7, 33, -3, 6.5], [0, 27, -6, 7.5]]) m.ellipsoid(x, y, z, rr, rr * 0.66, rr * 0.8, (a, b, c) => pickC(leafs, a, b, c));
    modelMesh(m, 0.48, { parent: g });
    const reader = child(g, 6.5, 0, 5); reader.rotation.y = -0.5;
    modelMesh(personModel('#2fb4c8', '#5a4a80'), 0.3, { parent: reader });
    const book = new VModel(); book.box(-4, 0, -3, 0, 1, 3, col('#fffaf0')); book.box(1, 0, -3, 5, 1, 3, col('#fffaf0')); book.box(-4, -1, -3, 5, 0, 3, col('#e8483f'));
    const floats = Array.from({ length: 5 }, (_, i) => { const f = child(g); modelMesh(book, 0.26, { parent: f }); return f; });
    animate((t, p) => {
      floats.forEach((f, i) => {
        const a = TAU * (p + i / 5);
        f.position.set(Math.cos(a) * 11, 9 + i * 1.7 + Math.sin(TAU * (p * 3 + i / 5)), Math.sin(a) * 7 + 2);
        f.rotation.set(0.4, -a, 0.35 * Math.sin(TAU * (p * 8 + i / 5)));
      });
    });
  }

  // 7 · meditation pavilion beside a koi pond
  {
    const g = makeIslet([206, -12, 58], 15, 13, 7, 0.9);
    const m = new VModel();
    const red = gloss('#e5533a'), roof = col('#1f9c8c', { j: 0.05 }), roof2 = col('#2bb8a2', { j: 0.05 }), stone = col('#e6dccb');
    m.box(-11, 0, -9, 11, 2, 9, stone); m.box(-8, 0, 9, 8, 1, 12, stone);
    for (const [x, z] of [[-9, -7], [8, -7], [-9, 6], [8, 6]]) m.box(x, 2, z, x + 1, 14, z + 1, red);
    for (let k = 0; k < 5; k++) m.box(-14 + k * 2, 14 + k, -12 + k * 2, 14 - k * 2, 15 + k, 12 - k * 2, k % 2 ? roof : roof2);
    for (const [x, z] of [[-15, -13], [14, -13], [-15, 12], [14, 12]]) { m.box(x, 15, z, x + 1, 17, z + 1, gold); }
    for (let k = 0; k < 3; k++) m.box(-6 + k * 2, 20 + k, -6 + k * 2, 6 - k * 2, 21 + k, 6 - k * 2, k % 2 ? roof2 : roof);
    m.box(-1, 23, -1, 1, 28, 1, gold);
    m.box(-9, 12, 6, 9, 13, 7, red);
    const pav = child(g, -4.8, 0, -2);
    modelMesh(m, 0.45, { parent: pav });
    // meditating figure
    const med = new VModel();
    med.box(-5, 0, -2, 5, 2, 3, col('#f0a52e')); med.box(-3, 2, -2, 3, 8, 1, col('#f0a52e')); med.box(-2, 8, -2, 2, 12, 2, col('#d49a72')); med.box(-5, 3, 0, -3, 5, 2, col('#f0a52e')); med.box(3, 3, 0, 5, 5, 2, col('#f0a52e'));
    const mg = child(pav, 0, 0.9, 0.5); modelMesh(med, 0.3, { parent: mg });
    const aura = halo('#ffe3a0', 0.8, 6, 0.6, pav); aura.position.set(0, 3.4, 0.5);
    const pond = new VModel();
    for (let x = -13; x < 13; x++) for (let z = -11; z < 11; z++) { const d = Math.hypot(x / 12, z / 10); if (d < 0.86) pond.set(x, 0, z, gloss('#1f93b8', 0.06)); else if (d < 1.05) pond.set(x, hash2(x, z) < 0.3 ? 1 : 0, z, col('#cfc4b4', { j: 0.12 })); }
    for (const [x, z] of [[-6, -4], [5, 3], [2, -6]]) { pond.box(x, 1, z, x + 3, 2, z + 3, col('#59c44a')); pond.set(x + 1, 2, z + 1, col('#ff9ec6')); }
    const pg = child(g, 6.5, 0, 4);
    modelMesh(pond, 0.5, { parent: pg });
    const fishM = new VModel(); const or = col('#ff7a1f'), wh = col('#ffffff');
    fishM.box(-1, 0, -3, 1, 1, 3, or); fishM.box(-1, 0, 0, 1, 1, 2, wh); fishM.box(-2, 0, -5, 2, 1, -3, or); fishM.set(0, 0, 3, or);
    const fish = Array.from({ length: 6 }, () => { const f = child(pg); modelMesh(fishM, 0.38, { parent: f, cast: false }); return f; });
    animate((t, p) => {
      fish.forEach((f, i) => {
        const dir = i % 2 ? 1 : -1;
        const a = TAU * (dir * p * (1 + (i % 3 === 0)) + i / 6);
        const rx = 2 + (i % 3) * 1.1;
        f.position.set(Math.cos(a) * rx, 0.55, Math.sin(a) * rx * 0.8);
        f.rotation.y = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.8 * dir) + 0.25 * Math.sin(TAU * (p * 24 + i / 6));
      });
      mg.position.y = 1.5 + 0.45 * Math.sin(TAU * p * 2);
      aura.material.opacity = 0.45 + 0.2 * Math.sin(TAU * p * 2);
    });
    const bamboo = new VModel(); for (let k = 0; k < 7; k++) { const x = (k % 3) * 3 - 3, z = ((k / 3) | 0) * 3; const h = 14 + ((k * 7) % 9); bamboo.box(x, 0, z, x + 1, h, z + 1, col('#9ccf3f')); for (let y = 6; y < h; y += 4) bamboo.box(x - 1, y, z, x + 2, y + 1, z + 1, col('#4fae3a')); }
    modelMesh(bamboo, 0.45, { parent: child(g, 4, 0, -9) });
  }

  // 8 · its own mini waterfall and a rainbow
  {
    const g = makeIslet([190, 100, -74], 13, 13, 8, 0.05);
    const m = new VModel();
    const rock = ['#8e93a6', '#7a8095', '#a2a6b6'].map((c) => col(c, { j: 0.1 }));
    m.ellipsoid(-3, 4, -5, 11, 13, 8, (x, y, z) => (y < 0 ? 0 : y > 13 && hash2(x, z) < 0.8 ? col('#62c443') : pickC(rock, x, y, z)));
    m.box(-6, 16, -9, 1, 18, 3, gloss('#43cfd8'));
    for (let k = 0; k < 3; k++) { const x = [-12, 6, -8][k], z = [-6, -7, -10][k], y = [13, 13, 15][k]; m.box(x, y - 3, z, x + 1, y + 2, z + 1, col('#7a4e33')); m.ellipsoid(x + 0.5, y + 3.5, z, 3, 3, 3, (a, b, c) => pickC(leafs, a, b, c)); }
    const hg = child(g, 0, 0, 0);
    modelMesh(m, 0.6, { parent: hg });
    for (let x = -8; x < 8; x++) for (let z = 1; z < 12; z++) if (Math.hypot(x / 8, (z - 5) / 6) < 1) { const c = new THREE.Mesh(cubeGeo(0.8, hdr('#43cfd8').toArray()), MAT.gloss); c.position.set(x * 0.8 - 1.5, 0.1, z * 0.8 - 1.5); hg.add(c); }
    const { geo, len } = ribbonSurface((s, p) => p.set(-1.5, 10.8 - 10.4 * Math.pow(s, 1.7), 1.7 + 2.6 * Math.pow(s, 0.55)), () => 4.0, (s, v) => v.set(1, 0, 0), 30, 6);
    const f1 = new THREE.Mesh(geo, fallMaterial({ drop: len * 1.9, alpha: 0.92, cells: 5 })); f1.renderOrder = 2; g.add(f1);
    const edge = ribbonSurface((s, p) => p.set(3, 0.5 - 22 * Math.pow(s, 1.6), 8 + 3.5 * Math.pow(s, 0.55)), (s) => 3.2 + s * 2, (s, v) => v.set(1, 0, 0), 30, 6);
    const f2 = new THREE.Mesh(edge.geo, fallMaterial({ drop: edge.len, alpha: 0.9, cells: 4 })); f2.renderOrder = 2; g.add(f2);
    const mist = instancedCubes(26, 1, new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false, emissive: 0x8fb8cc, emissiveIntensity: 0.6 }), { parent: g, color: false });
    animate((t, p) => {
      for (let i = 0; i < 26; i++) {
        const u = fract(p * 5 + i / 26), a = i * 2.4;
        const base = i < 9 ? [-1.5, 0.8, 4.6] : [3, -19, 12];
        mist.setMatrixAt(i, composeM(base[0] + Math.cos(a) * u * 4, base[1] + u * 3, base[2] + Math.sin(a) * u * 3, a, u, 0, Math.sin(u * Math.PI) * 1.8));
      }
      mist.instanceMatrix.needsUpdate = true;
    });
    const bow = new THREE.Mesh(new THREE.RingGeometry(13.5, 19.5, 96, 1, 0, Math.PI), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vP;
        void main(){
          float s = clamp((length(vP)-13.5)/6.0, 0.0, 1.0);
          float h = (1.0 - s)*0.80;
          vec3 c = clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0, 0.0, 1.0);
          float a = sin(s*3.14159);
          float ends = smoothstep(0.0, 6.0, vP.y);
          gl_FragColor = vec4(c*1.15, a*0.7*ends);
        }`,
    }));
    bow.position.set(0.5, 1, 5); bow.renderOrder = 6; g.add(bow);
  }
}
