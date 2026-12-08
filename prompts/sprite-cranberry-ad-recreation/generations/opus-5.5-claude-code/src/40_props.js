// ============================================================================
//  PROPS & SET PIECES
// ============================================================================

// ---------- string lights (HDR bulbs -> bokeh) ----------
const BULB_COLS = {
  warm: [[7, 4.6, 2.2]],
  multi: [[7, 0.9, 0.7], [1.0, 6, 1.2], [1.2, 2.2, 8], [7, 5.5, 1.2], [6, 6, 5.5]],
};
function makeStringLights(points, { count = 30, palette = 'warm', size = 0.025, glow = 1, wire = '#3a3a30', shape = 'globe', seed = 1, wireR = 0.004 } = {}) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  if (wire) M(new THREE.TubeGeometry(curve, Math.max(16, count * 3), wireR, 4), matStd(wire, 0.7), g, null, null, null, { noCast: true });
  const geo = shape === 'c9' ? cg('c9', () => { const gg = new THREE.CapsuleGeometry(0.5, 1.0, 4, 10); return gg; }) : SPH(12);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const im = new THREE.InstancedMesh(geo, mat, count);
  const r = RNG(seed), pal = BULB_COLS[palette] || palette, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, p = curve.getPointAt(t);
    const sz = size * (shape === 'c9' ? 1 : 1);
    q.setFromEuler(new THREE.Euler(r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)));
    const sc = shape === 'c9' ? V3(sz * 0.7, sz * 0.9, sz * 0.7) : V3(sz, sz, sz);
    m4.compose(V3(p.x, p.y - sz * 0.8, p.z), q, sc);
    im.setMatrixAt(i, m4);
    const c = pal[Math.floor(r() * pal.length)];
    col.setRGB(c[0] * glow, c[1] * glow, c[2] * glow);
    im.setColorAt(i, col);
  }
  im.castShadow = false;
  g.add(im); g.userData.bulbs = im;
  return g;
}

// ---------- fireplace ----------
function makeFireplace({ magic = false, wall = '#741414' } = {}) {
  const fp = new THREE.Group();
  // chimney-breast face around the firebox opening (room wall sits behind at z=-0.5)
  const wm = cm('wall' + wall, () => new THREE.MeshStandardMaterial({ map: tWallpaper(wall, 'w' + wall), roughness: 0.85 }));
  M(new THREE.PlaneGeometry(1.2, 3.0), wm, fp, [-1.6, 1.5, -0.03]); M(new THREE.PlaneGeometry(1.2, 3.0), wm, fp, [1.6, 1.5, -0.03]);
  M(new THREE.PlaneGeometry(2.2, 2.0), wm, fp, [0, 2.0, -0.03]);
  M(new THREE.PlaneGeometry(0.5, 1.2), wm, fp, [-0.75, 0.6, -0.03]); M(new THREE.PlaneGeometry(0.5, 1.2), wm, fp, [0.75, 0.6, -0.03]);
  const brick = tBrick();
  const brickMat = (rx, ry, key) => cm('brickM' + key, () => {
    const m = new THREE.MeshStandardMaterial({ map: brick.map.clone(), normalMap: brick.normalMap.clone(), roughness: 0.85 });
    m.map.repeat.set(rx, ry); m.normalMap.repeat.set(rx, ry); m.map.needsUpdate = m.normalMap.needsUpdate = true;
    return m;
  });
  const OW = 1.0, OH = 0.8, OD = 0.44, floorY = 0.13;
  // back wall
  M(new THREE.PlaneGeometry(0.74, OH), brickMat(1.1, 1.0, 'back'), fp, [0, floorY + OH / 2, -OD]);
  // splayed sides
  for (const sd of [-1, 1]) {
    const len = Math.hypot(OD, OW / 2 - 0.37);
    const p = M(new THREE.PlaneGeometry(len, OH), brickMat(0.7, 1.0, 'side'), fp, [sd * (OW / 2 + 0.37) / 2, floorY + OH / 2, -OD / 2]);
    p.rotation.y = sd * -(PI / 2 - Math.atan2(OD, OW / 2 - 0.37));
  }
  // top
  M(new THREE.PlaneGeometry(OW, OD + 0.02), brickMat(1.3, 0.6, 'top'), fp, [0, floorY + OH, -OD / 2], [PI / 2, 0, 0]);
  // firebox floor (ash)
  M(new THREE.PlaneGeometry(OW, OD), matStd('#2a1a12', 0.95), fp, [0, floorY + 0.001, -OD / 2], [-PI / 2, 0, 0]);
  // hearth front row of big bricks
  const hearthM = brickMat(2.0, 0.35, 'hearth');
  M(new THREE.BoxGeometry(OW + 0.5, floorY, 0.32), hearthM, fp, [0, floorY / 2, 0.08]);
  // surround brick face
  for (const sd of [-1, 1]) M(new THREE.BoxGeometry(0.2, OH + 0.1, 0.06), brickMat(0.25, 1.0, 'sur'), fp, [sd * (OW / 2 + 0.1), floorY + (OH + 0.1) / 2, 0.02]);
  M(new THREE.BoxGeometry(OW + 0.4, 0.14, 0.06), brickMat(1.4, 0.2, 'lint'), fp, [0, floorY + OH + 0.07, 0.02]);
  // cream mantel: pilasters, frieze, shelf
  const cream = matStd(magic ? '#f6efe2' : '#efe2c6', 0.55);
  const flute = cg('flute', () => {
    const shape = new THREE.Shape(); const w = 0.16, d = 0.09, n = 6;
    shape.moveTo(-w / 2, 0);
    for (let i = 0; i <= n * 8; i++) { const t = i / (n * 8); const x = -w / 2 + t * w; shape.lineTo(x, d - 0.006 * Math.abs(Math.sin(t * n * PI))); }
    shape.lineTo(w / 2, 0); shape.lineTo(-w / 2, 0);
    const gg = new THREE.ExtrudeGeometry(shape, { depth: 1.1, bevelEnabled: false, steps: 1 });
    gg.rotateX(-PI / 2); return gg;
  });
  for (const sd of [-1, 1]) {
    M(flute, cream, fp, [sd * 0.84, 0, 0.0]);
    M(new THREE.BoxGeometry(0.2, 0.08, 0.12), cream, fp, [sd * 0.84, 0.04, 0.05]);
    M(new THREE.BoxGeometry(0.2, 0.06, 0.12), cream, fp, [sd * 0.84, 1.08, 0.05]);
    // rosette blocks
    M(new THREE.BoxGeometry(0.19, 0.13, 0.11), cream, fp, [sd * 0.84, 1.16, 0.05]);
    const ros = G(fp, [sd * 0.84, 1.16, 0.11]);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; M(SPH(10), cream, ros, [Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0], null, [0.02, 0.02, 0.012]); }
    M(SPH(10), cream, ros, [0, 0, 0.006], null, 0.018);
  }
  M(new THREE.BoxGeometry(1.5, 0.16, 0.07), cream, fp, [0, 1.15, 0.03]);
  const shelf = M(RBOX(2.0, 0.07, 0.32, 0.015), cream, fp, [0, 1.26, 0.08]);
  M(RBOX(1.92, 0.04, 0.26, 0.01), cream, fp, [0, 1.215, 0.08]);
  fp.userData.shelfY = 1.295;
  // grate + logs
  const grate = G(fp, [0, floorY, -0.2]);
  const iron = MAT.iron;
  for (const z of [0.12, -0.1]) M(CYL(10), iron, grate, [0, 0.07, z], [0, 0, PI / 2], [0.016, 0.72, 0.016]);
  for (const x of [-0.32, -0.11, 0.11, 0.32]) {
    M(CYL(10), iron, grate, [x, 0.06, 0.01], [PI / 2, 0, 0], [0.012, 0.24, 0.012]);
    M(CYL(10), iron, grate, [x, 0.12, 0.13], null, [0.014, 0.12, 0.014]);
    M(SPH(10), iron, grate, [x, 0.18, 0.13], null, 0.02);
  }
  for (const sd of [-1, 1]) M(tube([[sd * 0.36, 0.0, 0.16], [sd * 0.4, 0.07, 0.14], [sd * 0.36, 0.08, 0.0]], 0.015, 12, 6), iron, grate);
  const barkTex = ctex('bark', () => {
    const w = 256, h = 256, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#4a3420'; x.fillRect(0, 0, w, h);
    const r = RNG(2);
    for (let k = 0; k < 90; k++) { x.strokeStyle = r() < 0.5 ? '#2a1c10' : '#7a5a3a'; x.lineWidth = 2 + r() * 4; const y = r() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + r.range(-10, 10), w * 0.6, y + r.range(-10, 10), w, y + r.range(-6, 6)); x.stroke(); }
    return toTex(c);
  });
  const logMat = cm('logMat', () => new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9, emissive: C('#ff5a10'), emissiveIntensity: 0.0 }));
  const logs = G(fp, [0, floorY + 0.12, -0.22]);
  M(CYL(16), logMat, logs, [-0.14, 0.03, 0.02], [0.1, 0.25, PI / 2 + 0.35], [0.065, 0.5, 0.065]);
  M(CYL(16), logMat, logs, [0.12, 0.05, 0.0], [-0.1, -0.2, PI / 2 - 0.45], [0.06, 0.52, 0.06]);
  M(CYL(16), logMat, logs, [0.0, 0.02, -0.08], [0, 0.05, PI / 2], [0.058, 0.6, 0.058]);
  for (const [x, y, z] of [[-0.36, 0.1, 0.07], [0.36, 0.08, 0.05]]) M(new THREE.CircleGeometry(0.06, 16), matStd('#c49a6a', 0.8), logs, [x, y, z], [0, x < 0 ? -PI / 2 : PI / 2, 0]);
  fp.userData.logs = logs;
  fp.userData.firePos = V3(0, floorY + 0.12, -0.22);
  return fp;
}

// ---------- stockings ----------
function stockingGeo() {
  return cg('stockingGeo', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.1, 0); s.lineTo(0.1, 0); s.lineTo(0.1, -0.3);
    s.bezierCurveTo(0.1, -0.38, 0.06, -0.42, -0.02, -0.42);
    s.lineTo(-0.16, -0.42); s.bezierCurveTo(-0.24, -0.42, -0.26, -0.33, -0.18, -0.3);
    s.lineTo(-0.1, -0.27); s.lineTo(-0.1, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 4, curveSegments: 16 });
    g.translate(0, 0, -0.025);
    // remap UVs to bounding box
    g.computeBoundingBox();
    const bb = g.boundingBox, uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), 1 - (pos.getY(i) - bb.max.y) / (bb.min.y - bb.max.y) * -1);
    for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
    return g;
  });
}
function makeStocking(kind = 0, scale = 1) {
  const g = new THREE.Group();
  const lime = '#9ccf3a', burg = '#8e1f2c';
  const tex = kind % 2 === 0 ? tStockingKnit(lime, '#c8343c') : tStockingKnit(burg, '#9ccf3a');
  const mat = cm('stockMat' + kind % 2, () => {
    const m = withRim(new THREE.MeshPhysicalMaterial({ map: tex.map, normalMap: tex.normalMap.clone(), roughness: 0.9, sheen: 1, sheenColor: C('#fff4d0'), sheenRoughness: 0.4 }), 2.0, 2.0);
    m.map.repeat.set(1, -1); m.map.offset.set(0, 1); m.map.needsUpdate = true;
    m.normalMap.repeat.set(tex.cols, tex.rows); m.normalMap.needsUpdate = true;
    return m;
  });
  M(stockingGeo(), mat, g, [0, 0, 0], null, null);
  // cuff + pom-poms
  const cuffMat = matKnit(tPlainKnit('cuffW', '#f1ece0'), { key: 'cuffW', rim: 2 });
  M(RBOX(0.24, 0.09, 0.12, 0.04), kind % 2 === 0 ? cuffMat : matKnit(tPlainKnit('cuffR', '#b52a34'), { key: 'cuffR', rim: 2 }), g, [0, -0.02, 0]);
  const pomMat = kind % 2 === 0 ? matKnit(tPlainKnit('pomG', '#9ccf3a'), { key: 'pomG', rim: 2 }) : matKnit(tPlainKnit('pomR', '#a82632'), { key: 'pomR', rim: 2 });
  for (let i = 0; i < 4; i++) M(SPH(12), pomMat, g, [-0.08 + i * 0.055, -0.07, 0.06], null, 0.026);
  g.scale.setScalar(scale);
  return g;
}

// ---------- garland ----------
function makeGarland(length, { fronds = 60, berries = 50, cones = 6, seed = 3, depth = 0.25, frondSize = 0.22, droop = 0.05, color = '#3f9a2e' } = {}) {
  const g = new THREE.Group();
  const r = RNG(seed);
  const fernMat = cm('fern' + color, () => new THREE.MeshStandardMaterial({ map: tFernFrond(color), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6 }));
  const plane = cg('frondPlane', () => { const p = new THREE.PlaneGeometry(0.5, 1); p.translate(0, 0.5, 0); return p; });
  const im = new THREE.InstancedMesh(plane, fernMat, fronds);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < fronds; i++) {
    const x = r.range(-length / 2, length / 2), z = r.range(-depth / 2, depth / 2);
    e.set(-PI / 2 + r.range(-0.6, 0.9), r.range(0, TAU), r.range(-0.4, 0.4)); q.setFromEuler(e);
    const s = frondSize * r.range(0.7, 1.2);
    m4.compose(V3(x, r.range(0, 0.04), z), q, V3(s, s, s));
    im.setMatrixAt(i, m4);
  }
  im.castShadow = true; im.receiveShadow = true; g.add(im);
  const bm = matPhys('berry', { color: '#c4101e', roughness: 0.25, clearcoat: 1 });
  const bi = new THREE.InstancedMesh(SPH(10), bm, berries);
  for (let i = 0; i < berries; i++) {
    const s = r.range(0.012, 0.02);
    m4.compose(V3(r.range(-length / 2, length / 2), r.range(0.02, 0.07), r.range(-depth / 2, depth / 2 + 0.05)), q.identity(), V3(s, s, s));
    bi.setMatrixAt(i, m4);
  }
  g.add(bi);
  for (let i = 0; i < cones; i++) {
    const pc = makePinecone(0.05);
    pc.position.set(r.range(-length / 2, length / 2), 0.04, r.range(0, depth / 2));
    pc.rotation.set(PI / 2 + r.range(-0.3, 0.3), r.range(0, TAU), 0);
    g.add(pc);
  }
  return g;
}
function makePinecone(s = 0.05) {
  const g = new THREE.Group();
  const scaleMat = matStd('#5a3a22', 0.8);
  const tip = matStd('#d8d0c0', 0.8);
  for (let i = 0; i < 28; i++) {
    const t = i / 28, a = i * 2.4, y = lerp(-s, s, t), rr = s * 0.7 * Math.sin(t * PI) + 0.006;
    M(SPH(6), i % 3 ? scaleMat : tip, g, [Math.cos(a) * rr, y, Math.sin(a) * rr], [0.6, -a, 0], [s * 0.3, s * 0.12, s * 0.22], { noCast: true });
  }
  return g;
}

// ---------- christmas tree ----------
function makeTree({ h = 2.0, r = 0.75, seed = 5, cards = 1400, bulbs = 70, bulbPalette = 'warm', ornaments = 'baubles', nOrn = 40, star = 'none', cardSize = 0.34 } = {}) {
  const tree = new THREE.Group();
  const rnd = RNG(seed);
  M(CYL(12), matStd('#4a3020', 0.9), tree, [0, h * 0.25, 0], null, [0.05, h * 0.5, 0.05]);
  const firMat = cm('firMat', () => new THREE.MeshStandardMaterial({ map: tFirBranch(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, color: '#c8e8b8' }));
  const plane = cg('firPlane', () => { const p = new THREE.PlaneGeometry(0.5, 1); p.translate(0, 0.5, 0); p.rotateX(-PI / 2); return p; });
  const im = new THREE.InstancedMesh(plane, firMat, cards);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const base = 0.12 * h;
  for (let i = 0; i < cards; i++) {
    const t = Math.pow(rnd(), 0.8);         // height fraction
    const y = base + t * (h - base);
    const rr = r * (1 - t) * rnd.range(0.35, 1.0) + 0.02;
    const a = rnd() * TAU;
    // card points outward from trunk, drooping
    e.set(rnd.range(-0.2, 0.35), -a + PI / 2, rnd.range(-0.4, 0.4), 'YXZ'); q.setFromEuler(e);
    const s = cardSize * (1 - t * 0.55) * rnd.range(0.75, 1.15);
    m4.compose(V3(Math.cos(a) * rr * 0.4, y, Math.sin(a) * rr * 0.4), q, V3(s * 1.2, s, s * (0.6 + rr * 1.2)));
    im.setMatrixAt(i, m4);
  }
  im.castShadow = true; im.receiveShadow = true;
  tree.add(im); tree.userData.needles = im;
  // C9 bulbs along a spiral
  const pts = [];
  for (let i = 0; i <= 200; i++) { const t = i / 200, y = base + t * (h - base) * 0.97, rr = r * (1 - t) * 0.92 + 0.03; const a = t * TAU * 6.5; pts.push(V3(Math.cos(a) * rr, y, Math.sin(a) * rr)); }
  const lights = makeStringLights(pts, { count: bulbs, palette: bulbPalette, size: 0.022 * (h / 2), shape: 'c9', wire: '#1f3a1a', seed, glow: 1 });
  tree.add(lights); tree.userData.lights = lights;
  // ornaments
  const orn = new THREE.Group(); tree.add(orn); tree.userData.orn = orn;
  const placeOrn = (fn) => {
    for (let i = 0; i < nOrn; i++) {
      const t = Math.pow((i + rnd()) / nOrn, 0.9) * 0.9, y = base + t * (h - base), rr = r * (1 - t) * 0.95 + 0.04, a = rnd() * TAU;
      fn(i, V3(Math.cos(a) * rr, y, Math.sin(a) * rr), a);
    }
  };
  if (ornaments === 'baubles') {
    const kinds = ['redgold', 'red', 'green', 'gold'];
    const ims = kinds.map((k) => { const mm = new THREE.InstancedMesh(SPH(20), cm('baubM' + k, () => new THREE.MeshPhysicalMaterial({ map: tBauble(k), roughness: 0.12, metalness: 0.65, clearcoat: 1 })), nOrn); mm.count = 0; orn.add(mm); return mm; });
    placeOrn((i, p) => { const mm = ims[i % 4]; const s = rnd.range(0.045, 0.07) * (h / 2); m4.compose(p, q.identity(), V3(s, s, s)); mm.setMatrixAt(mm.count++, m4); });
  } else if (ornaments === 'cans') {
    const kinds = ['cran', 'green', 'silver'];
    const ims = kinds.map((k) => { const mm = new THREE.InstancedMesh(canGeo(), canMats(k), nOrn); mm.count = 0; orn.add(mm); return mm; });
    placeOrn((i, p, a) => { const mm = ims[i % 3]; e.set(rnd.range(-0.15, 0.15), -a + PI / 2 + rnd.range(-0.6, 0.6), 0); q.setFromEuler(e); const s = (h / 2) * 1.1; m4.compose(V3(p.x * 1.05, p.y - 0.03, p.z * 1.05), q, V3(s, s, s)); mm.setMatrixAt(mm.count++, m4); });
  }
  if (star !== 'none') {
    const st = makeStar(star === 'silver' ? MAT.silver : MAT.gold, 0.11 * (h / 2));
    st.position.set(0, h + 0.05, 0); tree.add(st); tree.userData.star = st;
  }
  return tree;
}
function makeStar(mat, s = 0.1) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = PI / 2 + (i / 10) * TAU, rr = i % 2 ? s * 0.45 : s; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y); }
  const g = new THREE.ExtrudeGeometry(shape, { depth: s * 0.25, bevelEnabled: true, bevelThickness: s * 0.12, bevelSize: s * 0.08, bevelSegments: 2 });
  g.translate(0, 0, -s * 0.12);
  const grp = new THREE.Group();
  M(g, mat, grp);
  return grp;
}

// ---------- presents ----------
function makePresent(w, h, d, kind = 'stripes', ribbon = '#2e9a3a', { bow = true, lid = true } = {}) {
  const g = new THREE.Group();
  const mat = cm('gift' + kind, () => new THREE.MeshPhysicalMaterial({ map: tGift(kind), roughness: 0.55, clearcoat: 0.3 }));
  M(new THREE.BoxGeometry(w, h, d), mat, g, [0, h / 2, 0]);
  const rm = cm('ribbon' + ribbon, () => new THREE.MeshPhysicalMaterial({ color: ribbon, roughness: 0.3, sheen: 0.5, clearcoat: 0.4 }));
  M(new THREE.BoxGeometry(w * 1.01, h * 1.01, d * 0.14), rm, g, [0, h / 2, 0]);
  M(new THREE.BoxGeometry(w * 0.14, h * 1.01, d * 1.01), rm, g, [0, h / 2, 0]);
  if (bow) {
    const bs = Math.min(w, d) * 0.28;
    for (const sd of [-1, 1]) M(new THREE.TorusGeometry(bs * 0.6, bs * 0.22, 8, 16), rm, g, [sd * bs * 0.55, h + bs * 0.35, 0], [0, 0, sd * 0.5], [1, 0.7, 0.8]);
    M(SPH(10), rm, g, [0, h + bs * 0.15, 0], null, bs * 0.25);
  }
  return g;
}

// ---------- the can ----------
const CAN_R = 0.034, CAN_H = 0.122;
function canGeo() {
  return cg('canGeo', () => {
    const pts = [[0.0, 0], [CAN_R * 0.82, 0], [CAN_R * 0.9, 0.004], [CAN_R, 0.012], [CAN_R, CAN_H - 0.014], [CAN_R * 0.86, CAN_H - 0.002], [CAN_R * 0.84, CAN_H], [0, CAN_H - 0.003]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 40);
    // fix UVs so label spans the straight band
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) - 0.012) / (CAN_H - 0.026));
    return g;
  });
}
function canMats(kind) {
  return cm('canMat' + kind, () => {
    const m = new THREE.MeshPhysicalMaterial({ map: tCanLabel(kind), roughness: 0.28, metalness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          float band = step(0.0, vMapUv.y) * step(vMapUv.y, 1.0);
          diffuseColor *= mix(vec4(0.82,0.83,0.85,1.0), sampledDiffuseColor, band);
        #endif`);
    };
    return m;
  });
}
function makeCan(kind = 'cran', s = 1) {
  const g = new THREE.Group();
  M(canGeo(), canMats(kind), g, null, null, s);
  // pull tab
  M(RBOX(0.018, 0.002, 0.026, 0.001), MAT.silver, g, [0, CAN_H * s + 0.0005, 0.006 * s], null, s);
  M(new THREE.TorusGeometry(CAN_R * 0.84, 0.0025, 6, 32), MAT.silver, g, [0, CAN_H * s - 0.001, 0], [PI / 2, 0, 0], s);
  return g;
}

// ---------- drone ----------
function makeDrone(s = 1) {
  const d = new THREE.Group();
  const body = G(d);
  const white = MAT.whitePlastic;
  M(RBOX(0.16, 0.05, 0.11, 0.02), white, body, [0, 0, 0]);
  M(SPH(20), white, body, [0, 0.025, 0], null, [0.07, 0.03, 0.05]);
  M(RBOX(0.04, 0.03, 0.03, 0.008), matStd('#222', 0.4), body, [0.085, -0.02, 0]);
  M(SPH(16), matPhys('lens', { color: '#050510', roughness: 0.05, clearcoat: 1 }), body, [0.1, -0.02, 0], null, 0.014);
  const led = (p, sc = 0.012) => M(SPH(10), new THREE.MeshBasicMaterial({ color: C('#3aa0ff').multiplyScalar(3) }), body, p, null, sc, { noCast: true });
  const props = [];
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * PI / 2, x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15;
    const arm = M(CYL(8), white, body, [x / 2, 0.0, z / 2], [0, -a, PI / 2], [0.011, 0.15, 0.011]);
    M(CYL(16), white, body, [x, 0.01, z], null, [0.022, 0.045, 0.022]);
    led([x, -0.02, z], 0.011);
    const prop = G(body, [x, 0.04, z]);
    const blades = G(prop);
    for (const sd of [-1, 1]) M(RBOX(0.1, 0.003, 0.018, 0.001), white, blades, [sd * 0.05, 0, 0], [sd * 0.15, 0, 0], null, { noCast: true });
    const disc = M(new THREE.CircleGeometry(0.1, 32), cm('propDisc', () => new THREE.MeshBasicMaterial({ map: tSoft(), color: C('#ffffff').multiplyScalar(0.7), transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })), prop, [0, 0.001, 0], [-PI / 2, 0, 0], null, { noCast: true });
    props.push({ prop, blades, disc });
  }
  led([0.09, 0.0, 0.04], 0.008); led([0.09, 0.0, -0.04], 0.008);
  // mistletoe on a thread (pendulum)
  const pend = G(body, [0, -0.03, 0]);
  const threadLen = 0.16;
  M(CYL(4), matBasic('#e8e0d0'), pend, [0, -threadLen / 2, 0], null, [0.0012, threadLen, 0.0012], { noCast: true });
  const sprig = G(pend, [0, -threadLen, 0]);
  const bowMat = matPhys('mbow', { color: '#e23a5a', roughness: 0.35, sheen: 0.6, clearcoat: 0.3 });
  for (const sd of [-1, 1]) M(new THREE.TorusGeometry(0.014, 0.006, 6, 12), bowMat, sprig, [sd * 0.014, 0.0, 0], [0, 0, sd * 0.6]);
  for (const sd of [-1, 1]) M(RBOX(0.008, 0.03, 0.003, 0.001), bowMat, sprig, [sd * 0.008, -0.018, 0], [0, 0, sd * 0.3]);
  const leafMat = matPhys('mleaf', { color: '#5aa23a', roughness: 0.4, clearcoat: 0.3 });
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; M(SPH(8), leafMat, sprig, [Math.cos(a) * 0.02, -0.035 - (k % 2) * 0.012, Math.sin(a) * 0.012], [0, a, 0.9], [0.008, 0.024, 0.006]); }
  for (let k = 0; k < 5; k++) M(SPH(8), MAT.porcelain, sprig, [Math.cos(k * 1.3) * 0.01, -0.045, Math.sin(k * 1.3) * 0.01], null, 0.006);
  d.scale.setScalar(s);
  return { group: d, body, props, pend, sprig, threadLen };
}
function updateDrone(dr, t, { spin = true, swing = 0, swingZ = 0, tilt = [0, 0, 0] } = {}) {
  dr.body.rotation.set(tilt[0], tilt[1], tilt[2]);
  dr.props.forEach((p, i) => {
    p.blades.rotation.y = spin ? t * 70 * (i % 2 ? 1 : -1) : 0.3 * i;
    p.blades.visible = !spin; p.disc.visible = spin;
  });
  dr.pend.rotation.set(swing - tilt[0], 0, swingZ - tilt[2]);
}

// ---------- TV ----------
function makeTV(w, h, kind = 'game') {
  const g = new THREE.Group();
  M(RBOX(w + 0.06, h + 0.06, 0.06, 0.01), matStd('#121212', 0.4), g, [0, 0, -0.03]);
  const tex = tTV(kind);
  const scr = M(new THREE.PlaneGeometry(w, h), cm('tvM' + kind, () => new THREE.MeshBasicMaterial({ map: tex, color: C('#ffffff').multiplyScalar(1.1) })), g, [0, 0, 0.002], null, null, { noCast: true });
  g.userData.screen = scr;
  return g;
}

// ---------- basketball hoop (mini, red) ----------
function makeHoop(s = 1) {
  const g = new THREE.Group();
  const red = matPhys('hoopRed', { color: '#c8162a', roughness: 0.3, clearcoat: 0.6 });
  M(CYL(12), red, g, [0, 0.6, -0.05], null, [0.025, 1.2, 0.025]);
  M(RBOX(0.62, 0.42, 0.03, 0.02), matStd('#f4f2ee', 0.4), g, [0, 1.25, 0]);
  M(tube([[-0.31, 1.04, 0.02], [-0.31, 1.46, 0.02], [0.31, 1.46, 0.02], [0.31, 1.04, 0.02]], 0.02, 16, 6), red, g);
  M(tube([[-0.12, 1.1, 0.025], [-0.12, 1.28, 0.025], [0.12, 1.28, 0.025], [0.12, 1.1, 0.025]], 0.008, 12, 4), red, g);
  M(new THREE.TorusGeometry(0.15, 0.012, 8, 32), red, g, [0, 1.08, 0.18], [PI / 2, 0, 0]);
  const net = matStd('#f4f4f4', 0.8);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; M(tube([[Math.cos(a) * 0.15, 1.08, 0.18 + Math.sin(a) * 0.15], [Math.cos(a + 0.4) * 0.1, 0.92, 0.18 + Math.sin(a + 0.4) * 0.1]], 0.003, 4, 3), net, g, null, null, null, { noCast: true }); }
  g.scale.setScalar(s);
  return g;
}
function makeBasketball(r = 0.12) {
  const tex = ctex('bball', () => {
    const w = 256, h = 128, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#d0601e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1a0a05'; x.lineWidth = 4;
    for (const xx of [0, w / 4, w / 2, (3 * w) / 4]) { x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx, h); x.stroke(); }
    x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    return toTex(c);
  });
  return M(SPH(24), matTex('bball', tex, { rough: 0.6 }), null, null, null, r);
}

// ---------- sofa / armchair ----------
function makeSofa(w = 2.0, color = '#ece0c8', { seats = 3, armH = 0.6, backH = 0.95 } = {}) {
  const g = new THREE.Group();
  const mat = matKnit(tPlainKnit('sofa' + color, color, 48, 48, 0.03), { key: 'sofa' + color, rim: 0.4, rough: 0.85, sheen: 0.4 });
  M(RBOX(w, 0.25, 0.85, 0.06), mat, g, [0, 0.22, 0]);
  for (let i = 0; i < seats; i++) M(RBOX(w / seats - 0.03, 0.15, 0.72, 0.06), mat, g, [-w / 2 + (i + 0.5) * (w / seats), 0.42, 0.06]);
  M(RBOX(w, backH - 0.3, 0.22, 0.08), mat, g, [0, 0.3 + (backH - 0.3) / 2, -0.33]);
  for (const sd of [-1, 1]) M(RBOX(0.2, armH - 0.1, 0.85, 0.08), mat, g, [sd * (w / 2 + 0.05), 0.1 + (armH - 0.1) / 2, 0]);
  return g;
}

// ---------- wreath ----------
function makeWreath(r = 0.3) {
  const g = new THREE.Group();
  const gar = new THREE.Group();
  const fernMat = cm('fern#3f9a2e', () => new THREE.MeshStandardMaterial({ map: tFernFrond('#3f9a2e'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6 }));
  const plane = cg('frondPlane', () => { const p = new THREE.PlaneGeometry(0.5, 1); p.translate(0, 0.5, 0); return p; });
  const n = 70, im = new THREE.InstancedMesh(plane, fernMat, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), rnd = RNG(6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU; const rr = r * rnd.range(0.85, 1.1);
    q.setFromEuler(new THREE.Euler(rnd.range(-0.4, 0.4), rnd.range(-0.4, 0.4), a + PI / 2 + rnd.range(-0.5, 0.5)));
    const s = r * 0.7 * rnd.range(0.8, 1.2);
    m4.compose(V3(Math.cos(a) * rr * 0.8, Math.sin(a) * rr * 0.8, rnd.range(-0.03, 0.03)), q, V3(s, s, s));
    im.setMatrixAt(i, m4);
  }
  g.add(im);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; const pc = makePinecone(r * 0.16); pc.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.05); g.add(pc); }
  return g;
}

// ---------- window with curtains ----------
function makeWindow(w, h, { night = true, snow = false, curtain = '#efe6d6', curtainKey = 'cream', frame = '#efe8da', sheer = true, swag = false } = {}) {
  const g = new THREE.Group();
  const glassMat = cm('winGlass' + night + snow, () => new THREE.MeshBasicMaterial({ color: night ? (snow ? C('#5f86c8') : C('#3a4e8a')) : C('#b8c8e8') }));
  M(new THREE.PlaneGeometry(w, h), glassMat, g, [0, 0, -0.02], null, null, { noCast: true });
  const fm = matStd(frame, 0.5);
  for (const sd of [-1, 1]) M(new THREE.BoxGeometry(0.06, h + 0.1, 0.08), fm, g, [sd * (w / 2 + 0.03), 0, 0]);
  M(new THREE.BoxGeometry(w + 0.16, 0.06, 0.1), fm, g, [0, h / 2 + 0.03, 0]);
  M(new THREE.BoxGeometry(w + 0.24, 0.05, 0.16), fm, g, [0, -h / 2 - 0.02, 0.03]);
  M(new THREE.BoxGeometry(0.035, h, 0.04), fm, g, [0, 0, 0]);
  M(new THREE.BoxGeometry(w, 0.035, 0.04), fm, g, [0, 0, 0]);
  // curtains: folded panels
  const cMat = cm('curt' + curtainKey, () => withRim(new THREE.MeshPhysicalMaterial({ map: tCurtain(curtain, curtainKey), roughness: 0.85, sheen: 0.6, sheenColor: C('#ffffff'), side: THREE.DoubleSide, normalMap: tFabricNormal(), normalScale: new THREE.Vector2(0.3, 0.3) }), 0.4));
  const cGeo = cg('curtGeo' + h, () => { const p = new THREE.PlaneGeometry(0.5, h + 0.3, 32, 4); const pos = p.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / 0.5) * TAU * 4) * 0.035); p.computeVertexNormals(); return p; });
  for (const sd of [-1, 1]) M(cGeo, cMat, g, [sd * (w / 2 + 0.12), -0.1, 0.12]);
  // rod
  M(CYL(10), MAT.gold, g, [0, h / 2 + 0.16, 0.14], [0, 0, PI / 2], [0.015, w + 0.8, 0.015]);
  if (swag) {
    const gar = makeGarland(w + 0.6, { fronds: 50, berries: 20, cones: 0, depth: 0.08, frondSize: 0.16, seed: 8 });
    gar.rotation.x = PI / 2.4; gar.position.set(0, h / 2 + 0.18, 0.16); g.add(gar);
    for (const sd of [-1, 1]) { const b = makeBow('#d01a26', 0.09); b.position.set(sd * (w / 2 + 0.15), h / 2 + 0.2, 0.2); g.add(b); }
  }
  g.userData.glass = glassMat;
  return g;
}
function makeBow(color = '#d01a26', s = 0.08) {
  const g = new THREE.Group();
  const m = matPhys('bow' + color, { color, roughness: 0.35, sheen: 0.8, sheenColor: C('#ffb0b0'), clearcoat: 0.3 });
  for (const sd of [-1, 1]) {
    M(new THREE.TorusGeometry(s * 0.45, s * 0.16, 8, 16), m, g, [sd * s * 0.45, 0, 0], [0, 0, sd * 0.35], [1, 0.65, 0.6]);
    M(RBOX(s * 0.25, s * 0.9, s * 0.05, s * 0.02), m, g, [sd * s * 0.22, -s * 0.55, 0], [0, 0, sd * 0.35]);
  }
  M(SPH(10), m, g, [0, 0, 0.01], null, s * 0.17);
  return g;
}

// ---------- door ----------
function makeDoorway({ wood = '#c89a62', doorColor = '#c89a62', open = 1.2, oval = true, w = 1.0, h = 2.1 } = {}) {
  const g = new THREE.Group();
  const woodT = tWood('door' + wood, { base: wood, dark: C(wood).multiplyScalar(0.6).getStyle(), planks: 3, vertical: true, gap: false });
  const wm = cm('doorWood' + wood, () => new THREE.MeshStandardMaterial({ map: woodT.map, normalMap: woodT.normalMap, roughness: 0.45 }));
  const dm = doorColor === wood ? wm : matStd(doorColor, 0.45);
  const lead = matStd('#3a2a1e', 0.5, 0.3);
  // frame/casing
  for (const sd of [-1, 1]) {
    M(RBOX(0.16, h + 0.2, 0.12, 0.02), wm, g, [sd * (w / 2 + 0.08), (h + 0.2) / 2, 0]);
    // sidelight
    const sl = G(g, [sd * (w / 2 + 0.36), 0, 0]);
    M(RBOX(0.3, 0.7, 0.06, 0.01), wm, sl, [0, 0.35, 0]);
    M(new THREE.PlaneGeometry(0.22, h - 0.85), cm('sideGlass', () => new THREE.MeshBasicMaterial({ color: C('#6f92cc') })), sl, [0, 0.75 + (h - 0.85) / 2, -0.01]);
    for (const [a, b] of [[[-0.11, 0.8], [0.11, 1.4]], [[0.11, 0.8], [-0.11, 1.4]], [[-0.11, 1.4], [0.11, 2.0]], [[0.11, 1.4], [-0.11, 2.0]]]) M(tube([[a[0], a[1], 0], [b[0], b[1], 0]], 0.006, 4, 4), lead, sl);
    M(RBOX(0.3, 0.05, 0.08, 0.01), wm, sl, [0, h - 0.08, 0]);
    M(RBOX(0.05, h, 0.08, 0.01), wm, sl, [sd * 0.15, h / 2, 0]);
  }
  M(RBOX(w + 1.0, 0.16, 0.14, 0.02), wm, g, [0, h + 0.08, 0]);
  // arched transom
  const tr = G(g, [0, h + 0.16, 0]);
  M(new THREE.CircleGeometry(w / 2 + 0.45, 48, 0, PI), cm('transGlass', () => new THREE.MeshBasicMaterial({ color: C('#7fa2d8') })), tr, [0, 0, -0.02], null, [1, 0.55, 1], { noCast: true });
  M(new THREE.TorusGeometry(w / 2 + 0.45, 0.05, 8, 48, PI), wm, tr, [0, 0, 0], null, [1, 0.55, 1]);
  for (let k = 1; k < 8; k++) { const a = (k / 8) * PI; M(tube([[0, 0, 0], [Math.cos(a) * (w / 2 + 0.45), Math.sin(a) * (w / 2 + 0.45) * 0.55, 0]], 0.008, 4, 4), lead, tr); }
  M(new THREE.TorusGeometry(0.25, 0.01, 6, 32, PI), lead, tr, [0, 0, 0], null, [1, 0.55, 1]);
  // door leaf (hinged on the left)
  const hinge = G(g, [-w / 2, 0, 0]);
  const leaf = G(hinge, [w / 2, 0, 0]);
  M(RBOX(w, h, 0.06, 0.01), dm, leaf, [0, h / 2, 0]);
  for (const face of [1, -1]) {
    const fz = 0.035 * face, fr = face > 0 ? 0 : PI;
    for (const [y, hh] of [[0.45, 0.6]]) for (const sd of [-1, 1]) M(RBOX(w * 0.34, hh, 0.02, 0.01), dm, leaf, [sd * w * 0.21, y, fz]);
    if (oval) {
      const ov = G(leaf, [0, h * 0.66, fz], [0, fr, 0]);
      M(new THREE.TorusGeometry(0.3, 0.035, 10, 40), dm, ov, [0, 0, 0], null, [0.8, 1.15, 1]);
      M(new THREE.CircleGeometry(0.3, 32), cm('ovGlass', () => new THREE.MeshPhysicalMaterial({ color: '#9fb4d8', roughness: 0.1, metalness: 0.2 })), ov, [0, 0, -0.005], null, [0.8, 1.15, 1]);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; M(tube([[0, 0, 0.005], [Math.cos(a) * 0.24, Math.sin(a) * 0.34, 0.005]], 0.008, 4, 4), lead, ov); }
      M(new THREE.TorusGeometry(0.08, 0.008, 6, 24), lead, ov, [0, 0, 0.006]);
      M(new THREE.TorusGeometry(0.2, 0.008, 6, 32), lead, ov, [0, 0, 0.006], null, [0.9, 1.3, 1]);
    }
    M(RBOX(0.03, 0.18, 0.03, 0.01), MAT.silver, leaf, [w * 0.42, h * 0.48, 0.05 * face]);
    M(CYL(10), MAT.silver, leaf, [w * 0.38, h * 0.5, 0.08 * face], [0, 0, PI / 2], [0.01, 0.1, 0.01]);
  }
  g.userData.woodMat = wm; g.userData.doorMat = dm; g.userData.leaf = leaf;
  hinge.rotation.y = open;
  g.userData.hinge = hinge;
  return g;
}

// ---------- buffet food ----------
function makeTurkey(s = 1, glossy = true) {
  const g = new THREE.Group();
  const skin = matPhys('turkey' + glossy, { color: glossy ? '#c0621e' : '#7a3a16', roughness: glossy ? 0.28 : 0.6, clearcoat: glossy ? 0.9 : 0.2, clearcoatRoughness: 0.2, sheen: 0.5, sheenColor: C('#ffb060') });
  M(SPH(32), skin, g, [0, 0.11, 0], null, [0.2, 0.13, 0.15]);
  for (const sd of [-1, 1]) {
    M(SPH(20), skin, g, [sd * 0.12, 0.08, 0.1], [0.5, 0, sd * -0.3], [0.08, 0.07, 0.12]);
    M(CAPS(0.035, 0.12, 10), skin, g, [sd * 0.15, 0.06, 0.22], [PI / 2 - 0.4, 0, sd * 0.25]);
    M(SPH(12), matStd('#f2e6d2', 0.6), g, [sd * 0.17, 0.05, 0.3], null, 0.03);
    M(SPH(16), skin, g, [sd * 0.17, 0.12, -0.06], null, [0.05, 0.08, 0.09]);
  }
  g.scale.setScalar(s);
  return g;
}
function makePlatter(r = 0.32, garnish = true) {
  const g = new THREE.Group();
  M(CYL(40), matPhys('platter', { color: '#c85a34', roughness: 0.3, clearcoat: 0.8 }), g, [0, 0.012, 0], null, [r, 0.024, r * 0.72]);
  if (garnish) {
    const rnd = RNG(4);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; M(SPH(8), matStd(i % 3 ? '#3f8a2a' : '#e0b030', 0.5), g, [Math.cos(a) * r * 0.85, 0.03, Math.sin(a) * r * 0.62], [0, a, 0.5], i % 3 ? [0.04, 0.012, 0.022] : 0.02); }
  }
  return g;
}
function makeChafer(foodColor = '#e08a3a', { lid = false } = {}) {
  const g = new THREE.Group();
  M(RBOX(0.42, 0.08, 0.26, 0.015), MAT.chrome, g, [0, 0.2, 0]);
  M(new THREE.BoxGeometry(0.39, 0.02, 0.23), matStd(foodColor, 0.6), g, [0, 0.235, 0]);
  const rnd = RNG(foodColor.length);
  for (let i = 0; i < 14; i++) M(SPH(8), matStd(rnd() < 0.5 ? foodColor : C(foodColor).offsetHSL(0.03, 0, 0.08).getStyle(), 0.5), g, [rnd.range(-0.17, 0.17), 0.245, rnd.range(-0.1, 0.1)], null, [0.03, 0.015, 0.025]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) M(CYL(6), MAT.chrome, g, [sx * 0.18, 0.08, sz * 0.1], null, [0.006, 0.16, 0.006]);
  for (const sz of [-1, 1]) M(tube([[-0.18, 0.02, sz * 0.1], [0.18, 0.02, sz * 0.1]], 0.006, 4, 4), MAT.chrome, g);
  // sterno + blue flame
  M(CYL(12), matStd('#333', 0.5), g, [0, 0.03, 0], null, [0.04, 0.05, 0.04]);
  const fl = M(new THREE.ConeGeometry(0.03, 0.07, 12), new THREE.MeshBasicMaterial({ color: C('#3a6aff').multiplyScalar(5), transparent: true, opacity: 0.85, depthWrite: false }), g, [0, 0.09, 0], null, null, { noCast: true });
  g.userData.flame = fl;
  if (lid) M(RBOX(0.42, 0.03, 0.26, 0.01), MAT.chrome, g, [0, 0.29, -0.12], [-1.2, 0, 0]);
  return g;
}
function makePlateStack(n = 8, r = 0.12) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) M(CYL(32), MAT.porcelain, g, [0, 0.008 + i * 0.018, 0], null, [r, 0.012, r]);
  return g;
}
function makeDish(kind) {
  const g = new THREE.Group();
  const rnd = RNG(kind.length * 7);
  if (kind === 'beans') {
    M(RBOX(0.42, 0.08, 0.22, 0.03), matPhys('redDish', { color: '#b0141e', roughness: 0.25, clearcoat: 1 }), g, [0, 0.04, 0]);
    for (let i = 0; i < 22; i++) M(CAPS(0.012, 0.12, 6), matStd('#4aa83a', 0.45), g, [rnd.range(-0.16, 0.16), 0.085, rnd.range(-0.07, 0.07)], [PI / 2, rnd.range(-0.5, 0.5), PI / 2 + rnd.range(-0.2, 0.2)]);
  } else if (kind === 'cranberries') {
    M(RBOX(0.36, 0.07, 0.2, 0.03), MAT.porcelain, g, [0, 0.035, 0]);
    for (let i = 0; i < 30; i++) M(SPH(8), matPhys('cranb', { color: '#a8101e', roughness: 0.2, clearcoat: 1 }), g, [rnd.range(-0.14, 0.14), 0.07, rnd.range(-0.07, 0.07)], null, 0.016);
  } else if (kind === 'mac') {
    M(CYL(32), MAT.porcelain, g, [0, 0.04, 0], null, [0.18, 0.08, 0.18]);
    for (let i = 0; i < 40; i++) M(CAPS(0.008, 0.02, 4), matStd('#e8b43a', 0.5), g, [rnd.range(-0.13, 0.13), 0.085, rnd.range(-0.13, 0.13)], [rnd() * 3, rnd() * 3, 0]);
  } else if (kind === 'cornbread') {
    for (let i = 0; i < 9; i++) {
      const lvl = i < 6 ? 0 : 1, k = i < 6 ? i : i - 6;
      const p = M(RBOX(0.075, 0.06, 0.075, 0.01), matStd('#e8a838', 0.6), g, [(k % 3 - 1) * 0.08 + lvl * 0.04, 0.03 + lvl * 0.062, (Math.floor(k / 3) - 0.5) * 0.08], [0, rnd.range(-0.2, 0.2), 0]);
    }
  } else if (kind === 'caddy') {
    M(CYL(20), MAT.chrome, g, [0, 0.07, 0], null, [0.07, 0.14, 0.07]);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; M(RBOX(0.012, 0.2, 0.004, 0.002), MAT.chrome, g, [Math.cos(a) * 0.035, 0.18, Math.sin(a) * 0.035], [rnd.range(-0.2, 0.2), 0, rnd.range(-0.2, 0.2)]); M(SPH(8), MAT.chrome, g, [Math.cos(a) * 0.04, 0.28, Math.sin(a) * 0.04], null, [0.018, 0.028, 0.008]); }
  } else if (kind === 'napkins') {
    M(RBOX(0.16, 0.12, 0.12, 0.01), MAT.cream, g, [0, 0.06, 0]);
  }
  return g;
}
function makeBroccoli(s = 1) {
  const g = new THREE.Group();
  M(CYL(8), matStd('#9ac46a', 0.6), g, [0, 0.02, 0], null, [0.008, 0.04, 0.008]);
  for (let i = 0; i < 6; i++) { const a = i * 1.1; M(SPH(10), matStd('#3f8a2a', 0.8), g, [Math.cos(a) * 0.014, 0.05 + (i % 2) * 0.006, Math.sin(a) * 0.014], null, 0.015); }
  g.scale.setScalar(s);
  return g;
}
