// spots where later modules place people / robots: {x,y,z,ry,kind}
const SPOTS = [];
const spot = (kind, x, y, z, ry = 0, extra = {}) => SPOTS.push({ kind, x, y, z, ry, ...extra });
const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ───────────────────────── Self-building district ─────────────────────────
function buildConstruction() {
  const B = L.build, x = B.x, z = B.z, g = B.h;
  const slab = col('#c9ccd4', { j: 0.04 }), slab2 = col('#b4b8c4', { j: 0.04 }), yel = col('#ffc21f'), blk = col('#3a3d48'), white = gloss('#f6f3ee'),
    cyan = glow('#6fe8ff', 2.0), warm = glow('#ffcf80', 1.8), glass = gloss('#74c8e0', 0.04), orange = col('#ff8a1e'), lamp = glow('#ffb02e', 3);
  for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) {
    const d = Math.max(Math.abs(dx + 0.5), Math.abs(dz + 0.5), (Math.abs(dx + 0.5) + Math.abs(dz + 0.5)) * 0.72);
    if (d > 17) continue;
    let c = (dx % 5 === 0 || dz % 5 === 0) ? slab2 : slab;
    if (d > 15) c = ((dx + dz + 100) >> 1) % 2 ? yel : blk;
    for (let y = g - 4; y < g; y++) G.set(x + dx, y, z + dz, y === g - 1 ? c : slab2);
  }
  // finished lower floors: a flared white trunk with window bands, like the base of an arcology tree
  const PODR = [8.4, 7.4, 6.7, 6.3, 6.3, 6.6, 7.2, 8.2];
  for (let y = 0; y < 8; y++) for (let dz = -9; dz < 9; dz++) for (let dx = -9; dx < 9; dx++) {
    const d = Math.hypot(dx + 0.5, dz + 0.5), R = PODR[y];
    if (d > R || d < R - 1.7) continue;
    const ang = Math.atan2(dz + 0.5, dx + 0.5);
    const rib = Math.abs(mod(ang * 8 / TAU, 1) - 0.5) < 0.13;
    let c = white;
    if (!rib && y !== 0 && y !== 4) c = (y === 2 || y === 6) && hash3(dx, y, dz) < 0.7 ? warm : glass;
    if (y === 4) c = metal('#f4bc50');
    G.set(x + dx, g + y, z + dz, c);
  }
  G.cyl(x, z, 9.2, g + 8, g + 9, (a, b, c) => (Math.hypot(a + 0.5 - x, c + 0.5 - z) > 7.8 ? (((a + c) >> 1) & 1 ? yel : blk) : slab));
  const deck = g + 9;
  // gantry towers (lattice) and the top beam
  const GH = 38;
  for (const sx of [-13, 12]) {
    for (let y = g; y < g + GH; y++) {
      for (const [ax, az] of [[0, -6], [1, -6], [0, 5], [1, 5]]) if (ax === 0) G.set(x + sx + ax, y, z + az, orange);
      for (const az of [-6, 5]) G.set(x + sx + 1, y, z + az, orange);
      const k = (y - g) % 11;
      const zz = -6 + k;
      G.set(x + sx, y, z + zz, orange);
      if ((y - g) % 11 === 0) for (let q = -6; q <= 5; q++) G.set(x + sx, y, z + q, orange);
    }
    G.box(x + sx - 1, g, z - 7, x + sx + 3, g + 1, z + 7, blk);
    G.set(x + sx, g + GH + 1, z - 6, lamp); G.set(x + sx, g + GH + 1, z + 5, lamp);
  }
  G.box(x - 15, g + GH, z - 1, x + 16, g + GH + 1, z + 1, yel);
  G.box(x - 15, g + GH + 2, z, x + 16, g + GH + 3, z + 1, yel);
  for (let a = -15; a < 16; a += 3) G.set(x + a, g + GH + 1, z, yel);
  reserve(x, z, 19);

  // fabricator dome with glowing throat facing the site
  const F = L.fab;
  const fdir = v3(x - F.x, 0, z - F.z).normalize();
  const dome = new VModel();
  const ds = 0.75, DR = 9.6;
  const dw = gloss('#35507e', 0.05), dg = metal('#f0b650'), mouth = glow('#ffb347', 3.2), mouth2 = glow('#fff0c2', 4.5), band = glow('#55e6ff', 2.4);
  for (let a = -14; a < 14; a++) for (let b = 0; b < 14; b++) for (let c = -14; c < 14; c++) {
    const px = (a + 0.5) * ds, py = (b + 0.5) * ds, pz = (c + 0.5) * ds;
    const d = Math.hypot(px, py, pz);
    if (d > DR || d < DR - 1.5) continue;
    const dot = (px * fdir.x + pz * fdir.z) / d;
    const upn = py / d;
    const mouthAng = Math.acos(clamp((px * fdir.x * 0.82 + py * 0.56 + pz * fdir.z * 0.82) / d, -1, 1));
    let col_ = dw;
    if (mouthAng < 0.3) col_ = mouth2; else if (mouthAng < 0.46) col_ = mouth; else if (mouthAng < 0.58) col_ = dg;
    else if (Math.abs(py - 2.6) < 0.45) col_ = band;
    else if (upn > 0.95 || Math.abs(Math.atan2(pz, px) * 4 % 1) < 0.08) col_ = dg;
    dome.set(a, b, c, col_);
  }
  modelMesh(dome, ds, { origin: [F.x, F.h, F.z] });
  G.cyl(F.x, F.z, 11, F.h - 3, F.h, slab2);
  reserve(F.x, F.z, 11);
  const throat = v3(F.x + fdir.x * 7.2, F.h + 6.0, F.z + fdir.z * 7.2);
  const th = halo('#ffc266', 1.3, 13, 0.8); th.position.copy(throat);

  // the module being assembled: an arcology habitat block
  const VS = 1.15;
  const blocks = [];
  const mw = gloss('#fbf8f2'), mg = metal('#f4bc50'), mglass = gloss('#58bfe0'), mwin = glow('#ffd88a', 1.9), mgreen = col('#5fc446'), mleaf = col('#3ea84a'), mpink = col('#ff98c0'), mc = glow('#7df0ff', 2.6);
  const NY = 17, HW = 5;
  const PROF = [3.4, 4.7, 5.5, 5.9, 6.1, 6.1, 6.0, 5.9, 5.7, 5.5, 5.2, 4.8, 4.3, 3.7, 3.0, 2.2, 1.2];
  const seen = new Set();
  const put = (a, y, c, cc) => { const k = a + ',' + y + ',' + c; if (!seen.has(k)) { seen.add(k); blocks.push({ x: a, y, z: c, c: cc }); } };
  const garden = (a, y, c) => (hash3(c, y, a) < 0.2 ? mpink : hash3(a, c, y) < 0.5 ? mgreen : mleaf);
  for (let y = 0; y < NY; y++) {
    const R = PROF[y];
    const balcony = y === 3 || y === 9;
    for (let a = -8; a <= 8; a++) for (let c = -8; c <= 8; c++) {
      const d = Math.hypot(a, c);
      const ang = Math.atan2(c, a);
      if (balcony && d > R - 0.8 && d <= R + 1.9) {
        put(a, y, c, d > R + 1.0 ? mg : mw);
        if (d > R + 0.5 && hash3(a, y, c) < 0.6) put(a, y + 1, c, garden(a, y, c));
        continue;
      }
      if (d > R + 0.3 || d < R - 1.0) { if (y === 15 && d <= R) put(a, y, c, mw); continue; }
      const rib = Math.abs(mod(ang * 6 / TAU, 1) - 0.5) < 0.11;
      let cc = mglass;
      if (y === 0 || y === 13) cc = mg;
      else if (rib || y >= 14) cc = mw;
      else if ((y === 2 || y === 6 || y === 7 || y === 11) && hash3(a, y, c) < 0.55) cc = mwin;
      else if (hash3(a, y, c) < 0.05) cc = mc;
      put(a, y, c, cc);
    }
  }
  for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (Math.hypot(a, c) < 2.4) { put(a, NY, c, garden(a, NY, c)); if (Math.hypot(a, c) < 1.2) put(a, NY + 1, c, mleaf); }
  put(0, NY + 2, 0, mc);
  // build order: layer by layer, sweeping around
  for (const b of blocks) b.key = b.y * 100 + (Math.atan2(b.z, b.x) + Math.PI) * 14;
  blocks.sort((a, b) => a.key - b.key);
  const N = blocks.length;

  const cubeMat = { lit: MAT.gloss, glow: GLOWMAT_I };
  const litB = blocks.filter((b) => PAL[b.c].bucket !== 'glow'), glowB = blocks.filter((b) => PAL[b.c].bucket === 'glow');
  const litIM = instancedCubes(litB.length, VS * 0.98, cubeMat.lit, { cast: true });
  const glowIM = instancedCubes(glowB.length, VS * 0.98, cubeMat.glow, {});
  litIM.receiveShadow = true;
  const flash = instancedCubes(N, VS * 1.25, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), {});
  let li = 0, gi = 0;
  blocks.forEach((b, i) => {
    const p = PAL[b.c];
    b.slot = p.bucket === 'glow' ? gi++ : li++;
    b.mesh = p.bucket === 'glow' ? glowIM : litIM;
    b.mesh.setColorAt(b.slot, _c.setRGB(p.r, p.g, p.b));
    b.tau = 0.35 + (i / N) * 10.9;
    b.pos = v3(x + b.x * VS, deck + (b.y + 0.5) * VS, z + b.z * VS);
    b.h = hash3(b.x, b.y, b.z);
  });

  // the finished module, merged, for the flight to the elevator
  const mm = new VModel();
  for (const b of blocks) mm.set(b.x, b.y, b.z, b.c);
  const module = new THREE.Group();
  modelMesh(mm, VS, { origin: [-VS / 2, 0, -VS / 2], parent: module });
  const under = halo('#7df0ff', 1.1, 18, 0.8, module); under.position.set(0, -2, 0);
  const plumeGeo = new THREE.ConeGeometry(VS * 3.6, 1, 28, 8, true);
  plumeGeo.rotateX(Math.PI); plumeGeo.translate(0, -0.5, 0);           // wide mouth at the module, tip below
  {
    const at = plumeGeo.attributes.position, shade = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const k = Math.pow(1 + at.getY(i), 1.7);                          // 1 at the mouth, 0 at the tip
      shade.set([0.35 * k * 2.2, 0.9 * k * 2.2, 1.0 * k * 2.2], i * 3);
    }
    plumeGeo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  }
  const plume = new THREE.Mesh(plumeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  module.add(plume);
  SCENE.add(module);

  // lifter + builder drones
  const mkDrone = (body, accent) => {
    const m = new VModel();
    m.box(-2, 0, -2, 2, 2, 2, body); m.box(-1, 2, -1, 1, 3, 1, accent);
    for (const [a, c] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) {
      m.line([0, 1, 0], [a + 0.5, 1.5, c + 0.5], 0.4, col('#5a6072'));
      m.box(a - 1, 2, c, a + 2, 3, c + 1, col('#e8ecf4')); m.box(a, 2, c - 1, a + 1, 3, c + 2, col('#e8ecf4'));
    }
    m.set(0, -1, 0, glow('#6ff2ff', 3.5)); m.set(-1, -1, -1, glow('#6ff2ff', 3.5));
    return m;
  };
  const lifters = new Inst(mkDrone(col('#ff9526'), mg), 0.62, 4);
  const NB = 16;
  const builders = new Inst(mkDrone(col('#ffc21f'), col('#3a3d48')), 0.44, NB);
  const carried = instancedCubes(NB, VS, MAT.gloss, { cast: true });
  for (let i = 0; i < NB; i++) carried.setColorAt(i, new THREE.Color(i % 3 ? '#fbf8f2' : '#58bfe0'));

  // trolley + cable + hook on the gantry beam, plus two articulated arms
  const trolley = new THREE.Group(); SCENE.add(trolley);
  { const m = new VModel(); m.box(-3, -1, -3, 3, 2, 3, col('#ff8a1e')); m.box(-1, -2, -1, 1, -1, 1, col('#3a3d48')); m.set(2, 2, 2, lamp); modelMesh(m, 0.7, { parent: trolley }); }
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.22), new THREE.MeshStandardMaterial({ color: 0x4a5064 }));
  SCENE.add(cable);
  const hookBlock = instancedCubes(1, VS * 1.6, MAT.gloss, { cast: true }); hookBlock.setColorAt(0, new THREE.Color('#ffd24a'));
  const arms = [];
  for (const [ax, az, ph] of [[-12, 11, 0], [11, -12, 0.43]]) {
    const baseG = new THREE.Group(); baseG.position.set(x + ax, g, z + az); SCENE.add(baseG);
    const seg = (len, c) => { const m = new VModel(); m.box(-1, 0, -1, 1, len, 1, c); m.box(-2, -1, -2, 2, 1, 2, col('#3a3d48')); return m; };
    const a1 = new THREE.Group(), a2 = new THREE.Group();
    modelMesh(seg(14, col('#ff8a1e')), 0.7, { parent: a1 });
    modelMesh(seg(12, col('#ffc21f')), 0.7, { parent: a2 });
    a2.position.y = 14 * 0.7; a1.add(a2); a1.position.y = 1; baseG.add(a1);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshBasicMaterial({ color: hdr('#aef6ff', 3.5) }));
    tip.position.y = 12.6 * 0.7; a2.add(tip);
    baseG.rotation.y = faceTo(x + ax, z + az, x, z);
    arms.push({ a1, a2, ph, tip });
  }

  const E = L.elevator;
  const WAY = new THREE.CatmullRomCurve3([v3(x, deck + 26, z), v3(x + 12, deck + 34, z + 8), v3(E.x - 16, 52, E.z + 8), v3(E.x - 1, 54, E.z + 8.5)], false, 'centripetal');
  const modPos = v3();
  const departPos = (a, out) => {
    if (a < 2.6) return out.set(x, deck + 26 * ease(a / 2.6), z);
    if (a < 6.4) return WAY.getPoint(ease((a - 2.6) / 3.8), out);
    const u = (a - 6.4) / 7.2;
    return out.set(E.x - 1, 54 + 215 * (u * u * 0.55 + u * 0.45), E.z + 8.5);
  };

  const q = new THREE.Quaternion(), pos = v3(), ctrl = v3(), sc = v3();
  const m4 = new THREE.Matrix4();
  animate((t, p) => {
    const cyc = mod(t + 2.2, LOOP);
    // blocks: streaming in, clicking into place
    for (let i = 0; i < N; i++) {
      const b = blocks[i];
      const dtin = mod(b.tau - cyc, LOOP); // time until placement
      const FL = 1.25;
      let placed = cyc >= b.tau && cyc < 12.8;
      let flashK = 0;
      if (placed) {
        b.mesh.setMatrixAt(b.slot, m4.makeTranslation(b.pos.x, b.pos.y, b.pos.z));
        const since = cyc - b.tau;
        if (since < 0.45) flashK = 1 - since / 0.45;
      } else if (dtin < FL && dtin > 0) {
        const u = 1 - dtin / FL;
        const e = u * u * (3 - 2 * u);
        ctrl.set(lerp(throat.x, b.pos.x, 0.45) + (b.h - 0.5) * 14, Math.max(throat.y, b.pos.y) + 8 + b.h * 8, lerp(throat.z, b.pos.z, 0.45) + (fract(b.h * 7) - 0.5) * 14);
        const v = 1 - e;
        pos.set(v * v * throat.x + 2 * v * e * ctrl.x + e * e * b.pos.x, v * v * throat.y + 2 * v * e * ctrl.y + e * e * b.pos.y, v * v * throat.z + 2 * v * e * ctrl.z + e * e * b.pos.z);
        q.setFromEuler(_e.set((1 - e) * 5 * b.h, (1 - e) * 7, (1 - e) * 3));
        const s = 0.55 + 0.45 * smooth(0, 0.6, u);
        b.mesh.setMatrixAt(b.slot, m4.compose(pos, q, sc.set(s, s, s)));
        flashK = 0.18;
      } else b.mesh.setMatrixAt(b.slot, ZERO_M);
      if (flashK > 0) {
        const at = placed ? b.pos : pos;
        flash.setMatrixAt(i, m4.makeTranslation(at.x, at.y, at.z));
        flash.setColorAt(i, _c.setRGB(0.35 * flashK * 3, 0.85 * flashK * 3, 1.0 * flashK * 3));
      } else flash.setMatrixAt(i, ZERO_M);
    }
    litIM.instanceMatrix.needsUpdate = glowIM.instanceMatrix.needsUpdate = flash.instanceMatrix.needsUpdate = true;
    flash.instanceColor.needsUpdate = true;

    // finished module departs up the space elevator
    const age = mod(cyc - 12.8, LOOP);
    const show = age < 13.6;
    module.visible = show;
    if (show) {
      departPos(age, modPos);
      module.position.copy(modPos);
    }
    under.material.opacity = smooth(0, 0.6, age) * 0.8;
    plume.scale.y = smooth(0.2, 3.2, age) * (15 + 2 * Math.sin(TAU * p * 40));
    plume.material.opacity = smooth(0, 0.8, age) * 0.6;
    // lifter drones: approach, grip the corners, escort to the tether, return
    for (let i = 0; i < 4; i++) {
      const cx = (i & 1 ? 1 : -1) * (HW + 1.6) * VS, cz = (i & 2 ? 1 : -1) * (HW + 1.6) * VS;
      const hover = v3(x + (i & 1 ? 20 : -19), deck + 27 + Math.sin(TAU * (p * 3 + i / 4)), z + (i & 2 ? 14 : -14));
      let P;
      const top = deck + NY * VS + 1.5;
      if (age < 7) { departPos(age, pos); P = v3(pos.x + cx, pos.y + NY * VS + 1.5, pos.z + cz); }
      else if (age < 11.6) { departPos(7, pos); const u = ease((age - 7) / 4.6); P = v3(pos.x + cx, pos.y + NY * VS + 1.5, pos.z + cz).lerp(hover, u); P.y += Math.sin(u * Math.PI) * 8; }
      else if (age < 14.4) P = hover;
      else P = hover.clone().lerp(v3(x + cx, top, z + cz), ease((age - 14.4) / 1.6));
      lifters.put(i, P.x, P.y, P.z, p * TAU * 2, 0, 0, 1);
    }
    lifters.commit();
    for (let i = 0; i < NB; i++) {
      const h = i / NB;
      const a = TAU * (h + p * (i % 2 ? 1 : -1));
      const rr = 11 + 5 * Math.sin(TAU * (p * 2 + h * 3));
      const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr * 0.9;
      const py = deck + 6 + 18 * fract(h * 5.31) + 2.2 * Math.sin(TAU * (p * 3 + h * 7));
      builders.put(i, px, py, pz, -a, 0, 0.12 * Math.sin(TAU * (p * 4 + h)), 1);
      if (i % 2 === 0) carried.setMatrixAt(i, m4.makeTranslation(px, py - 1.4, pz)); else carried.setMatrixAt(i, ZERO_M);
    }
    builders.commit(); carried.instanceMatrix.needsUpdate = true;
    const tx = x + 10 * Math.sin(TAU * p * 2);
    trolley.position.set(tx, g + GH - 0.6, z + 0.5);
    const hy = g + GH - 7 - 3.5 * (0.5 - 0.5 * Math.cos(TAU * p * 4));
    cable.position.set(tx, (g + GH - 2 + hy) / 2, z + 0.5);
    cable.scale.y = g + GH - 2 - hy;
    hookBlock.setMatrixAt(0, m4.makeTranslation(tx, hy - 0.8, z + 0.5));
    hookBlock.instanceMatrix.needsUpdate = true;
    for (const o of arms) {
      o.a1.rotation.x = 0.55 + 0.28 * Math.sin(TAU * (p * 3 + o.ph));
      o.a2.rotation.x = 0.95 + 0.4 * Math.sin(TAU * (p * 5 + o.ph));
      o.a1.rotation.y = 0.35 * Math.sin(TAU * (p * 2 + o.ph));
      o.tip.scale.setScalar(0.6 + 0.9 * Math.abs(Math.sin(TAU * (p * 24 + o.ph))));
    }
    th.material.opacity = 0.65 + 0.3 * Math.sin(TAU * p * 12);
  });
  for (let i = 0; i < 7; i++) spot('robotCarry', x - 14 + i * 4.4, g, z + 15.5, Math.PI, { lx: 2.4, lz: 0.6 });
  for (let i = 0; i < 5; i++) spot('watch', x - 22 + i * 1.8, g, z + 10 + (i % 2) * 2, Math.PI * 0.6);
}

// ───────────────────────── Museum of the Before Times ─────────────────────────
function chainLinkTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#8d949e'; g.lineWidth = 7;
  for (let k = -64; k <= 128; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k + 64, 0); g.lineTo(k, 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function buildMuseum() {
  const M = L.museum, x = M.x, z = M.z, g = M.h;
  const stone = col('#efe7d8', { j: 0.04 }), stone2 = col('#d8ccb8', { j: 0.04 }), gold = metal('#e9b552'), lawn = col('#a9ad8a', { j: 0.09 }), lawn2 = col('#989c7c', { j: 0.09 });
  for (let dz = -27; dz <= 27; dz++) for (let dx = -27; dx <= 27; dx++) {
    const d = Math.hypot(dx + 0.5, dz + 0.5);
    if (d > 26) continue;
    let c = ((dx >> 1) + (dz >> 1)) & 1 ? stone : stone2;
    if (d < 20) c = hash2(dx, dz) < 0.5 ? lawn : lawn2; // dry 2020s turf
    if (Math.abs(d - 20.6) < 0.8) c = gold;
    for (let y = g - 4; y < g; y++) G.set(x + dx, y, z + dz, y === g - 1 ? c : stone2);
  }
  reserve(x, z, 27);
  const s = 0.5;
  const m = new VModel();
  const wall = col('#9da1a9', { j: 0.025 }), wall2 = col('#858a93', { j: 0.025 }), trim = col('#5d626c'), roof = col('#b4b7bd', { j: 0.05 }),
    unit = col('#d5d7da', { j: 0.03 }), unit2 = col('#a9adb4'), fan = col('#30343c'), door = col('#4c515a'), winDim = col('#2f3947'),
    asphalt = col('#43464f', { j: 0.05 }), line = col('#f2f2f2'), post = col('#6e737c'), kerb = col('#b9bcc2');
  const U_ = (v) => Math.round(v / s);
  // data center block: 24 wide, 12 deep, 7 tall; front faces +z
  const bx0 = -12, bx1 = 12, bz0 = -12.5, bz1 = -0.5, bh = 6.5;
  m.box(U_(bx0), 0, U_(bz0), U_(bx1), U_(bh), U_(bz1), (a, b, c) => (b < 2 ? trim : (a % 8 === 0 ? wall2 : wall)));
  m.box(U_(bx0), U_(bh), U_(bz0), U_(bx1), U_(bh) + 1, U_(bz1), roof);
  m.box(U_(bx0), U_(bh) + 1, U_(bz0), U_(bx1), U_(bh) + 2, U_(bz0) + 1, trim);
  m.box(U_(bx0), U_(bh) + 1, U_(bz1) - 1, U_(bx1), U_(bh) + 2, U_(bz1), trim);
  m.box(U_(bx0), U_(bh) + 1, U_(bz0), U_(bx0) + 1, U_(bh) + 2, U_(bz1), trim);
  m.box(U_(bx1) - 1, U_(bh) + 1, U_(bz0), U_(bx1), U_(bh) + 2, U_(bz1), trim);
  // rows of rooftop air-conditioning units with fans
  const ry = U_(bh) + 1;
  for (let iz = 0; iz < 3; iz++) for (let ix = 0; ix < 5; ix++) {
    const ax = U_(bx0) + 3 + ix * 9, az = U_(bz0) + 2 + iz * 7;
    m.box(ax, ry, az, ax + 6, ry + 4, az + 5, (a, b, c) => (b === ry + 1 ? unit2 : unit));
    m.box(ax + 1, ry + 4, az + 1, ax + 5, ry + 5, az + 4, unit2);
    m.box(ax + 2, ry + 4, az + 1, ax + 4, ry + 5, az + 4, fan);
    m.box(ax + 1, ry + 4, az + 2, ax + 5, ry + 5, az + 3, fan);
  }
  // door, slit windows
  m.box(-3, 0, U_(bz1), 3, 7, U_(bz1) + 1, door);
  m.box(-5, 8, U_(bz1), 5, 9, U_(bz1) + 3, trim);
  for (let a = U_(bx0) + 3; a < U_(bx1) - 3; a += 5) if (Math.abs(a + 1) > 6) m.box(a, 7, U_(bz1) - 1, a + 2, 10, U_(bz1), winDim);
  // diesel tank and conduit
  m.box(U_(bx1) + 1, 0, U_(-10), U_(bx1) + 6, 5, U_(-4), unit2);
  m.box(U_(bx1), 4, U_(-8), U_(bx1) + 2, 5, U_(-7), trim);
  // parking lot with painted bays
  m.box(U_(-13), 0, U_(1), U_(13), 1, U_(11.5), asphalt);
  for (let a = U_(-12); a <= U_(12); a += 7) m.box(a, 0, U_(5.5), a + 1, 1, U_(11), line);
  for (let a = U_(-12); a < U_(12); a += 4) m.box(a, 0, U_(3), a + 2, 1, U_(3) + 1, line);
  m.box(U_(-13), 0, U_(11.5), U_(13), 1, U_(11.5) + 1, kerb);
  // little cars
  const car = (cx, cz, c) => {
    const body = col(c), win = col('#26313f'), tyre = col('#1b1d22');
    m.box(cx, 2, cz, cx + 5, 4, cz + 9, body);
    m.box(cx, 4, cz + 2, cx + 5, 6, cz + 6, win);
    m.box(cx, 6, cz + 2, cx + 5, 7, cz + 6, body);
    for (const [wx, wz] of [[-0.5, 1], [4.5, 1], [-0.5, 6], [4.5, 6]]) m.box(Math.floor(cx + wx), 1, cz + wz, Math.floor(cx + wx) + 1, 3, cz + wz + 2, tyre);
    m.set(cx, 3, cz + 9, col('#fff3c0')); m.set(cx + 4, 3, cz + 9, col('#fff3c0'));
  };
  ['#d63b32', '#2f6fd6', '#f0f0f0', '#f2b31f', '#9aa0aa'].forEach((c, i) => { if (i !== 3) car(U_(-11.4) + i * 10 + (i > 2 ? 3 : 0), U_(5.6) + (i % 2), c); });
  car(U_(7.5), U_(1.4), '#f2b31f');
  // chain-link fence posts and rails
  const fx0 = -15, fx1 = 15.5, fz0 = -14, fz1 = 13.5, fh = 3.4;
  const postAt = (px, pz) => { m.box(U_(px), 0, U_(pz), U_(px) + 1, U_(fh) + 1, U_(pz) + 1, post); m.set(U_(px), U_(fh) + 1, U_(pz), line); };
  for (let a = fx0; a <= fx1; a += 3.8) { postAt(a, fz0); if (Math.abs(a - 0.2) > 3) postAt(a, fz1); }
  for (let c = fz0; c <= fz1; c += 3.9) { postAt(fx0, c); postAt(fx1, c); }
  for (let a = U_(fx0); a <= U_(fx1); a++) { m.set(a, U_(fh), U_(fz0), post); if (Math.abs(a * s) > 3.4) m.set(a, U_(fh), U_(fz1), post); }
  for (let c = U_(fz0); c <= U_(fz1); c++) { m.set(U_(fx0), U_(fh), c, post); m.set(U_(fx1), U_(fh), c, post); }
  // gate barrier arm
  m.box(U_(3.4), 0, U_(fz1), U_(3.4) + 2, 5, U_(fz1) + 2, col('#e0a21c'));
  for (let a = U_(-3.4); a < U_(3.4); a++) m.set(a, 4, U_(fz1) + 1, (a >> 1) & 1 ? col('#e23b2e') : line);
  modelMesh(m, s, { origin: [x, g, z + 0.5] });

  const tex = chainLinkTexture();
  const fenceMat = (len) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(len / 1.7, fh / 1.7); return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }); };
  const wallAt = (len, px, pz, ryy) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, fh), fenceMat(len)); pl.position.set(px, g + fh / 2, pz); pl.rotation.y = ryy; SCENE.add(pl); };
  wallAt(fx1 - fx0, x + (fx0 + fx1) / 2, z + 0.5 + fz0 + 0.25, 0);
  wallAt(fx1 + fx0 * -1 - 6.8, x + (fx0 - 3.4) / 2, z + 0.5 + fz1 + 0.25, 0);
  wallAt(fx1 - 3.4, x + (fx1 + 3.4) / 2, z + 0.5 + fz1 + 0.25, 0);
  wallAt(fz1 - fz0, x + fx0 + 0.25, z + 0.5 + (fz0 + fz1) / 2, Math.PI / 2);
  wallAt(fz1 - fz0, x + fx1 + 0.25, z + 0.5 + (fz0 + fz1) / 2, Math.PI / 2);

  // the preservation dome
  const R = 22.4;
  const ribs = new VModel();
  const white = gloss('#fbf8f2'), brass = metal('#f0bc55');
  const rs = 0.5;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.26;
    for (let q = 0; q <= 220; q++) {
      const el = (q / 220) * Math.PI / 2;
      ribs.set(Math.cos(a) * Math.cos(el) * R / rs, Math.sin(el) * R / rs, Math.sin(a) * Math.cos(el) * R / rs, white);
    }
  }
  for (let q = 0; q < 700; q++) {
    const a = (q / 700) * TAU;
    for (const [dy, rr, c] of [[0, R, white], [1, R, white], [2, R, brass], [0, R + 0.5, white]]) ribs.set(Math.cos(a) * rr / rs, dy, Math.sin(a) * rr / rs, c);
    ribs.set(Math.cos(a) * 3.2 / rs, R / rs, Math.sin(a) * 3.2 / rs, brass);
  }
  ribs.box(-1, R / rs, -1, 1, R / rs + 5, 1, brass);
  modelMesh(ribs, rs, { origin: [x, g, z] });
  glassDome(x, g, z, R, { tint: '#d4f2ff', base: 0.028, rim: 0.42 });
  // ring of tiny visitors peering in
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + (hash2(i, 5) - 0.5) * 0.08;
    const rr = 23.7 + hash2(i, 9) * 1.5;
    spot('visitor', x + Math.cos(a) * rr, g, z + Math.sin(a) * rr, faceTo(Math.cos(a), Math.sin(a), 0, 0), { small: hash2(i, 3) < 0.2 });
  }
}

// ───────────────────────── Agora: amphitheater with a concert ─────────────────────────
const AMPHI_DIR = v3(0.2, 0, 0.98).normalize(); // from the stage toward the seats (stage faces the viewer)
function buildAmphi() {
  const A = L.amphi, g = A.h;
  const cx = A.x - AMPHI_DIR.x * 7, cz = A.z - AMPHI_DIR.z * 7; // stage centre
  const stone = col('#f1e7d6', { j: 0.035 }), stone2 = col('#ddcdb5', { j: 0.035 }), gold = metal('#eeb552'), white = gloss('#fbf7f0'),
    deck = col('#c98752', { j: 0.06 }), spk = col('#2c2f3a'), pink = glow('#ff4fb8', 3), cyan = glow('#4fe9ff', 3), yel = glow('#ffd04a', 3), cushions = ['#ff6f61', '#4fb8e8', '#ffc94a', '#9a7bff'].map((c) => col(c));
  const adir = Math.atan2(AMPHI_DIR.z, AMPHI_DIR.x);
  const R0 = 13, STEP = 3.1, ROWS = 4, RISE = 1.6;
  const terra = col('#e58a5c', { j: 0.04 }), terra2 = col('#c96f48', { j: 0.04 });
  for (let z = -34; z <= 34; z++) for (let x = -34; x <= 34; x++) {
    const X = Math.floor(cx) + x, Z = Math.floor(cz) + z;
    const dx = X + 0.5 - cx, dz = Z + 0.5 - cz;
    const d = Math.hypot(dx, dz);
    let da = Math.atan2(dz, dx) - adir;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    if (d < R0) { // dance floor apron
      if (Math.abs(da) < 2.2 || d < 8) {
        for (let y = g - 3; y < g; y++) G.set(X, y, Z, stone2);
        G.set(X, g - 1, Z, Math.abs(d - 12.4) < 0.6 ? gold : stone);
      }
    } else if (d < R0 + STEP * ROWS && Math.abs(da) < 1.22) {
      const row = Math.floor((d - R0) / STEP);
      const aisle = Math.abs(Math.abs(da) - 0.43) * d < 0.9;
      const top = g + 1 + row * RISE;
      const tread = row & 1 ? terra : stone, riser = row & 1 ? terra2 : stone2;
      for (let y = g - 3; y < Math.round(top); y++) G.set(X, y, Z, aisle ? gold : (y === Math.round(top) - 1 ? tread : riser));
    } else if (d < R0 + STEP * ROWS + 7 && Math.abs(da) < 1.3) {
      const k = (d - R0 - STEP * ROWS) / 7;
      const top = Math.round(g + (1 + (ROWS - 1) * RISE) * (1 - k));
      const leaf = hash2(X, Z) < 0.1 ? stone : TC.grass[(hash2(X + 3, Z) * 5) | 0];
      for (let y = g - 3; y < top; y++) G.set(X, y, Z, y === top - 1 ? leaf : TC.moss[(X + y + 99) % 3]);
    }
  }
  for (let row = 0; row < ROWS; row++) {
    const rr = R0 + STEP * row + 1.6;
    const n = Math.floor((rr * 2.3) / 2.0);
    for (let i = 0; i < n; i++) {
      const da = -1.18 + (2.36 * (i + 0.5)) / n;
      if (Math.abs(Math.abs(da) - 0.43) * rr < 1.2 || hash2(row * 31, i) < 0.4) continue;
      const px = cx + Math.cos(adir + da) * rr, pz = cz + Math.sin(adir + da) * rr;
      const py = Math.round(g + 1 + row * RISE);
      const stand = hash2(i, row * 7) < 0.45;
      spot(stand ? 'dance' : 'sit', px, py, pz, faceTo(px, pz, cx, cz), { cushion: !stand });
      if (!stand) G.set(px, py, pz, cushions[(i + row) % 4]);
    }
  }
  // stage and performers
  const sdir = v3(-AMPHI_DIR.x, 0, -AMPHI_DIR.z), side = v3(-sdir.z, 0, sdir.x);
  for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) {
    const X = Math.floor(cx) + x, Z = Math.floor(cz) + z;
    const u = (X + 0.5 - cx) * side.x + (Z + 0.5 - cz) * side.z, v = (X + 0.5 - cx) * sdir.x + (Z + 0.5 - cz) * sdir.z;
    if (Math.abs(u) < 8 && v > -3 && v < 4) { G.set(X, g, Z, white); G.set(X, g + 1, Z, Math.abs(u) > 6.9 || v < -2 ? gold : deck); G.set(X, g - 1, Z, white); }
  }
  const at = (u, v, y = 0) => [cx + side.x * u + sdir.x * v, g + 2 + y, cz + side.z * u + sdir.z * v];
  // open shell: three slender arches strung with lamps
  for (const [vv, rad, c] of [[3.6, 9.2, white], [1.6, 9.8, gold], [-0.4, 10.2, white]]) {
    let prev = null;
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI;
      const p = at(Math.cos(a) * rad, vv, Math.sin(a) * (rad + 0.5) - 1);
      if (prev) G.line(prev, p, 0.55, c);
      if (i % 3 === 1 && c === gold) G.set(p[0], p[1] - 1, p[2], [pink, cyan, yel][(i / 3) % 3 | 0]);
      prev = p;
    }
  }
  const burst = ['#ff4fb8', '#ff8a3c', '#ffd84a', '#4fe9ff', '#8f6cff', '#ff4fb8', '#ffd84a'].map((c) => glow(c, 1.15));
  for (let u = -9; u <= 9; u += 0.5) for (let y = 0; y <= 10.5; y += 0.5) {
    const e = (u / 9.2) ** 2 + (y / 10.4) ** 2;
    if (e > 1) continue;
    const p = at(u, 4.4, y);
    const a = Math.atan2(y + 0.6, u);
    G.set(p[0], p[1], p[2], e > 0.84 ? white : e < 0.07 ? yel : burst[Math.min(6, Math.floor((a / Math.PI) * 7))]);
  }
  for (const u of [-6.5, 6.5]) {
    const p = at(u, 0.5);
    G.box(p[0] - 1, g + 2, p[2] - 1, p[0] + 1, g + 6, p[2] + 1, spk);
    G.set(p[0] - sdir.x * 1.2, g + 4, p[2] - sdir.z * 1.2, u < 0 ? cyan : pink);
  }
  const face = Math.atan2(AMPHI_DIR.x, AMPHI_DIR.z);
  for (const [u, v, k] of [[-3.6, 0.6, 0], [0, -0.6, 1], [3.6, 0.6, 2], [0, 2.4, 3]]) {
    const p = at(u, v);
    spot('musician', p[0], p[1], p[2], face, { k });
  }
  // dance floor crowd
  const r = mulberry32(88);
  let placed = 0;
  for (let n = 0; n < 900 && placed < 74; n++) {
    const da = r.range(-1.5, 1.5), d = r.range(5.6, 12.3);
    const px = cx + Math.cos(adir + da) * d, pz = cz + Math.sin(adir + da) * d;
    if (SPOTS.some((s) => s.kind === 'dance' && Math.hypot(s.x - px, s.z - pz) < 1.45)) continue;
    spot('dance', px, g, pz, faceTo(px, pz, cx, cz) + r.range(-0.5, 0.5));
    placed++;
  }
  reserve(cx, cz, R0 + STEP * ROWS + 2);

  // colour-shifting floor tiles, sweeping lights, floating notes
  const tiles = [];
  for (let u = -5; u <= 5; u++) for (let v = 0; v <= 4; v++) tiles.push({ x: cx + side.x * u * 1.6 + AMPHI_DIR.x * (5 + v * 1.6), z: cz + side.z * u * 1.6 + AMPHI_DIR.z * (5 + v * 1.6), u, v });
  const tim = instancedCubes(tiles.length, 1, GLOWMAT_I, {});
  tiles.forEach((tl, i) => tim.setMatrixAt(i, composeM(tl.x, g + 0.04, tl.z, face, 0, 0, 1.45, 0.08, 1.45)));
  const cones = [];
  const coneGeo = new THREE.ConeGeometry(2.6, 20, 20, 1, true); coneGeo.translate(0, -10, 0);
  [['#ff5cc0', -6], ['#55e0ff', -2], ['#ffd24f', 2], ['#a77bff', 6]].forEach(([c, u], i) => {
    const m = new THREE.Mesh(coneGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { col: { value: new THREE.Color(c) } },
      vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY=-position.y/20.0; vec4 mv=modelViewMatrix*vec4(position,1.0); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 col; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(col*0.42*(1.0-vY)*f*f,1.0); }`,
    }));
    const p = at(u, 1.5, 11);
    m.position.set(...p); m.rotation.order = 'YXZ'; SCENE.add(m);
    cones.push({ m, i });
  });
  const noteM = new VModel();
  const nc = col('#ffffff');
  noteM.box(0, 0, 0, 2, 2, 1, nc); noteM.box(1, 2, 0, 2, 6, 1, nc); noteM.box(2, 4, 0, 4, 6, 1, nc);
  const NN = 12;
  const notes = instancedCubes(0, 1, GLOWMAT_I, {}); SCENE.remove(notes);
  const ng = meshVox(noteM, { scale: 0.42, origin: [-0.8, 0, -0.2] })[0].geo;
  const nim = new THREE.InstancedMesh(ng, GLOWMAT_I, NN); nim.frustumCulled = false; SCENE.add(nim);
  const nci = ['#ff6ac8', '#5fe6ff', '#ffd45a', '#b28bff'];
  for (let i = 0; i < NN; i++) nim.setColorAt(i, hdr(nci[i % 4], 1.8));
  animate((t, p) => {
    const beat = Math.floor(t * 2);
    tiles.forEach((tl, i) => {
      const wave = 0.5 + 0.5 * Math.sin(TAU * (p * 16 - (Math.abs(tl.u) + tl.v) * 0.17));
      const k = (Math.abs(tl.u) + tl.v + beat) % 4;
      tim.setColorAt(i, _c.set(nci[k]).multiplyScalar(0.35 + wave * 1.1));
    });
    tim.instanceColor.needsUpdate = true;
    for (const c of cones) {
      c.m.rotation.x = -2.55 + 0.35 * Math.sin(TAU * (p * 4 + c.i / 4));
      c.m.rotation.y = face + 0.7 * Math.sin(TAU * (p * 3 + c.i * 0.29));
    }
    for (let i = 0; i < NN; i++) {
      const u = fract(p * 4 + i / NN);
      const q = at((i % 6) * 2.4 - 6 + Math.sin(TAU * (u + i / 3)) * 1.2, 0, 4 + u * 13);
      const s = smooth(0, 0.1, u) * (1 - smooth(0.75, 1, u));
      nim.setMatrixAt(i, composeM(q[0], q[1], q[2], face + 0.3 * Math.sin(TAU * (p * 8 + i)), 0, 0.25 * Math.sin(TAU * (u * 2 + i)), s));
    }
    nim.instanceMatrix.needsUpdate = true;
  });
}

// giant chessboard in a park
function chessPiece(kind, c, accent) {
  const m = new VModel();
  const disc = (r, y0, y1, cc = c) => m.cyl(0, 0, r, y0, y1, cc);
  disc(2.4, 0, 1); disc(2.0, 1, 2, accent);
  if (kind === 'P') { disc(1.2, 2, 4); disc(1.7, 4, 5); m.sphere(0, 6.4, 0, 1.7, c); }
  if (kind === 'R') { disc(1.5, 2, 7); disc(2.1, 7, 8); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; m.box(Math.cos(a) * 1.6 - 0.5, 8, Math.sin(a) * 1.6 - 0.5, Math.cos(a) * 1.6 + 0.5, 10, Math.sin(a) * 1.6 + 0.5, c); } }
  if (kind === 'N') { disc(1.5, 2, 4); m.box(-1, 4, -1, 1, 9, 1, c); m.box(-1, 7, 1, 1, 10, 3, c); m.box(-1, 6, 2, 1, 8, 4, c); m.box(-1, 10, 0, 0, 11, 1, c); m.box(0, 10, 0, 1, 11, 1, c); m.box(-1, 5, -2, 1, 10, -1, accent); }
  if (kind === 'B') { disc(1.3, 2, 7); disc(1.8, 7, 8, accent); m.ellipsoid(0, 10, 0, 1.6, 2.3, 1.6, c); m.set(0, 12, 0, accent); m.set(-1, 12, -1, accent); }
  if (kind === 'Q') { disc(1.4, 2, 9); disc(2.0, 9, 10, accent); disc(1.3, 10, 11); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; m.set(Math.cos(a) * 1.7, 11, Math.sin(a) * 1.7, c); } m.sphere(0, 12, 0, 1, accent); }
  if (kind === 'K') { disc(1.5, 2, 10); disc(2.1, 10, 11, accent); disc(1.4, 11, 12); m.box(-1, 12, -1, 1, 16, 1, accent); m.box(-2, 13, -1, 2, 15, 1, accent); }
  return m;
}
function buildChess() {
  const C = L.chess, g = C.h, x = C.x, z = C.z;
  const sq = 3.1, half = sq * 4;
  const bm = new VModel();
  const light = col('#fdf6e6', { j: 0.02 }), dark = col('#5a4a78', { j: 0.03 }), frame = metal('#e6ae4a');
  const s = 0.5, n = Math.round(sq / s);
  for (let a = -4 * n - 2; a < 4 * n + 2; a++) for (let c = -4 * n - 2; c < 4 * n + 2; c++) {
    const border = a < -4 * n || a >= 4 * n || c < -4 * n || c >= 4 * n;
    const cc = border ? frame : ((Math.floor((a + 4 * n) / n) + Math.floor((c + 4 * n) / n)) & 1 ? dark : light);
    bm.set(a, 0, c, cc);
  }
  G.box(x - 14, g - 3, z - 14, x + 14, g, z + 14, col('#58b843'));
  modelMesh(bm, s, { origin: [x, g, z] });
  const W_ = [gloss('#fffaf0'), metal('#f0bc55')], K_ = [gloss('#2e2a52'), metal('#b48cff')];
  const sqPos = (f, rk) => [x + (f - 3.5) * sq, g + s, z + (3.5 - rk) * sq];
  const layout = [['R', 0, 0, W_], ['K', 6, 0, W_], ['Q', 3, 2, W_], ['B', 2, 3, W_], ['P', 0, 1, W_], ['P', 1, 1, W_], ['P', 4, 3, W_], ['P', 6, 1, W_], ['P', 7, 1, W_],
    ['R', 0, 7, K_], ['K', 4, 7, K_], ['Q', 3, 6, K_], ['N', 5, 5, K_], ['B', 6, 6, K_], ['P', 1, 6, K_], ['P', 4, 4, K_], ['P', 6, 5, K_], ['P', 7, 6, K_]];
  for (const [k, f, rk, [c, a]] of layout) modelMesh(chessPiece(k, c, a), 0.47, { origin: sqPos(f, rk) });
  const knight = new THREE.Group(); SCENE.add(knight);
  modelMesh(chessPiece('N', W_[0], W_[1]), 0.47, { parent: knight });
  const A = sqPos(5, 2), B = sqPos(6, 4);
  animate((t, p) => {
    let u = 0, hop = 0;
    if (t > 3 && t <= 4.4) { u = ease((t - 3) / 1.4); hop = Math.sin(u * Math.PI); }
    else if (t > 4.4 && t <= 11) u = 1;
    else if (t > 11 && t <= 12.4) { u = 1 - ease((t - 11) / 1.4); hop = Math.sin(u * Math.PI); }
    knight.position.set(lerp(A[0], B[0], u), A[1] + hop * 4, lerp(A[2], B[2], u));
  });
  spot('think', x - 14.4, g, z + 3, Math.PI / 2); spot('think', x + 14.4, g, z - 3, -Math.PI / 2);
  spot('serve', x - 14, g, z + 11, 0, { lx: 3, lz: 1.5 });
  for (let i = 0; i < 5; i++) spot('watch', x - 7 + i * 3.4, g, z + 14.6, Math.PI);
  reserve(x, z, 15);
}

// open-air library
function buildLibrary() {
  const Lb = L.library, x = Lb.x, z = Lb.z, g = Lb.h;
  const floor = col('#d9a86c', { j: 0.06 }), floor2 = col('#c9965c', { j: 0.06 });
  G.cyl(x, z, 12, g - 3, g, (a, b, c) => (b === g - 1 ? ((a + c) & 1 ? floor : floor2) : floor2));
  const s = 0.7;
  const wood = col('#7a4a2c'), wood2 = col('#935c38'), books = ['#e8483f', '#2f86d8', '#f4b41c', '#35a857', '#9157d6', '#f58b2c', '#f4f0e6', '#1fb5b0'].map((c) => col(c, { j: 0.05 }));
  const r = mulberry32(31);
  const shelf = () => {
    const m = new VModel();
    m.box(-9, 0, -2, 9, 1, 1, wood);
    m.box(-9, 0, -2, -8, 13, 1, wood); m.box(8, 0, -2, 9, 13, 1, wood);
    m.box(-9, 0, -2, 9, 13, -1, wood2);
    for (let row = 0; row < 3; row++) {
      const y = 1 + row * 4;
      m.box(-9, y + 3, -2, 9, y + 4, 1, wood);
      let a = -8;
      while (a < 8) {
        const w = r.int(1, 2), h = r.int(2, 3), c = r.pick(books);
        if (r() > 0.08) m.box(a, y, -1, Math.min(8, a + w), y + h, 1, c);
        a += w;
      }
    }
    m.box(-10, 13, -3, 10, 14, 2, metal('#e2b25a'));
    return m;
  };
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k - 2) * 0.62;
    const px = x + Math.cos(a) * 11, pz = z + Math.sin(a) * 11;
    const grp = new THREE.Group(); grp.position.set(px, g, pz); grp.rotation.y = faceTo(px, pz, x, z); SCENE.add(grp);
    modelMesh(shelf(), s, { parent: grp });
  }
  const parasol = (px, pz, c1, c2) => {
    G.box(px, g, pz, px + 1, g + 5, pz + 1, col('#e9e4da'));
    const m = new VModel();
    for (let a = -9; a < 9; a++) for (let c = -9; c < 9; c++) {
      const d = Math.hypot(a + 0.5, c + 0.5);
      if (d > 8.4) continue;
      const seg = Math.floor((Math.atan2(c + 0.5, a + 0.5) + Math.PI) / TAU * 10) & 1;
      m.set(a, Math.round(3.4 - d * 0.42), c, col(seg ? c1 : c2));
    }
    modelMesh(m, 0.48, { origin: [px + 0.5, g + 4.4, pz + 0.5] });
    G.box(px - 1, g, pz - 1, px + 2, g + 1, pz + 2, col('#caa06c'));
  };
  parasol(x - 5, z + 2, '#ff7a59', '#fff4e0'); parasol(x + 4, z + 5, '#3fc1d4', '#fff4e0'); parasol(x + 2, z - 3, '#ffc23d', '#fff4e0');
  for (const [px, pz] of [[x - 5, z + 2], [x + 4, z + 5], [x + 2, z - 3]]) {
    spot('read', px - 1.8, g, pz + 0.6, Math.PI / 2); spot('read', px + 2.8, g, pz + 0.6, -Math.PI / 2);
  }
  spot('robotServe', x - 1, g, z + 8, 0, { lx: 4, lz: 1.5 });
  reserve(x, z, 12);
}

// ───────────────────────── Solar petals ─────────────────────────
function buildSolar() {
  const fields = [{ x: L.solar.x, z: L.solar.z, rx: L.solar.rx, rz: L.solar.rz }, { x: 110, z: -76, rx: 14, rz: 8 }];
  const flowers = [];
  const r = mulberry32(61);
  for (const f of fields) {
    let row = 0;
    for (let dz = -f.rz; dz <= f.rz; dz += 8.0, row++)
      for (let dx = -f.rx; dx <= f.rx; dx += 9.0) {
        const x = f.x + dx + (row & 1 ? 4.5 : 0) + r.range(-0.7, 0.7), z = f.z + dz + r.range(-0.7, 0.7);
        if (((x - f.x) / (f.rx + 2)) ** 2 + ((z - f.z) / (f.rz + 2)) ** 2 > 1) continue;
        if (!onLand(x, z) || coastDist(x, z) < 4 || waterAt(x, z) !== -999) continue;
        flowers.push({ x, z, y: groundY(x, z), h: r.range(3.8, 5.8), s: r.range(0.9, 1.12) });
        reserve(x, z, 4.4);
      }
  }
  const petal = new VModel();
  const panel = gloss('#2748c4', 0.1), panel2 = gloss('#1c35a0', 0.1), edge = metal('#ffc650'), line = glow('#58d8ff', 1.5);
  for (let a = 1; a < 13; a++) {
    const w = Math.max(1, Math.round(3.2 * Math.sin(Math.min(1, a / 12.6) * Math.PI) ** 0.7));
    for (let c = -w; c < w; c++) petal.set(a, 0, c, c === -w || c === w - 1 || a === 12 ? edge : (a % 4 === 0 ? panel2 : panel));
    if (a < 10) petal.set(a, 0, 0, a % 2 ? line : panel);
  }
  const NP = 8;
  const petals = new Inst(petal, 0.33, flowers.length * NP);
  const heart = new VModel();
  heart.cyl(0, 0, 2.6, 0, 1, edge); heart.cyl(0, 0, 1.8, 1, 2, glow('#ffd458', 2.3));
  const hearts = new Inst(heart, 0.52, flowers.length);
  const stem = new VModel();
  const sw = gloss('#eef0f4');
  stem.box(-1, 0, -1, 1, 10, 1, sw); stem.box(-2, 0, -2, 2, 1, 2, col('#8f98a8'));
  stem.box(1, 3, -1, 4, 4, 1, col('#4fbf4a')); stem.box(-4, 5, -1, -1, 6, 1, col('#4fbf4a'));
  const stems = new Inst(stem, 0.42, flowers.length);
  flowers.forEach((f, i) => stems.put(i, f.x, f.y, f.z, hash2(i, 2) * 6, 0, 0, 1, f.h / 4.2, 1));
  stems.commit();
  const head = new THREE.Matrix4(), local = new THREE.Matrix4(), out = new THREE.Matrix4(), hinge = new THREE.Matrix4();
  const q = new THREE.Quaternion(), up = v3(0, 1, 0), nrm = v3();
  animate((t, p) => {
    flowers.forEach((f, i) => {
      const wave = Math.sin(TAU * (p * 2 - (f.x + f.z * 0.6) / 52));
      const open = 0.52 + 0.48 * wave; // 0 = bud, 1 = flat
      // face the low sun, swaying as they track
      const track = Math.sin(TAU * p + i * 0.07) * 0.22;
      nrm.copy(U.sunDir.value).applyAxisAngle(up, track).multiplyScalar(0.55).add(up).normalize();
      q.setFromUnitVectors(up, nrm);
      head.compose(_p.set(f.x, f.y + f.h, f.z), q, _s.set(f.s, f.s, f.s));
      hearts.set(i, head);
      const lift = lerp(1.22, 0.14, open);
      for (let k = 0; k < NP; k++) {
        local.makeRotationY((k / NP) * TAU);
        hinge.makeRotationZ(lift);
        out.copy(head).multiply(local).multiply(hinge);
        petals.set(i * NP + k, out);
      }
    });
    petals.commit(); hearts.commit();
  });
}

// ───────────────────────── Terraced vertical farms ─────────────────────────
function buildFarms() {
  const crops = [['#8fd92c', '#b4ee45'], ['#ffc421', '#ffdc4e'], ['#2f9e3e', '#47bc4e'], ['#ffc421', '#ffd23c'], ['#6cc92c', '#8fe03c'], ['#a07ae6', '#bd9cff']].map((s) => s.map((h) => col(h)));
  const wallC = col('#b0805a', { j: 0.07 }), water = glow('#59d8f0', 0.9), post = col('#d8dce4');
  const r = mulberry32(9);
  const flat = [];
  for (let x = 16; x < 83; x++)
    for (let z = -82; z < -38; z++) {
      const i = ci(x, z);
      if (i < 0 || H[i] === -999 || SF[i] !== SURF.soil || RES[i]) continue;
      const h = H[i];
      const front = groundY(x, z + 1);
      // pale retaining walls on the step faces
      for (const [ax, az] of [[0, 1], [1, 0], [-1, 0]]) {
        const nh = groundY(x + ax, z + az);
        if (nh > -999 && nh < h) { for (let y = nh; y < h; y++) G.set(x, y, z, wallC); }
      }
      const tz = z + 4 * Math.sin(x / 15);
      const lane = mod(Math.floor(tz), 5);
      const step = Math.floor((-43 - tz) / 5.4);
      if (front < h) { G.set(x, h - 1, z, wallC); continue; }
      if (groundY(x, z - 1) > h) { G.set(x, h - 1, z, water); continue; }
      if (lane !== 2) {
        const c = crops[mod(step + Math.floor(x / 23), crops.length)];
        if (hash2(x, z) < 0.86) G.set(x, h, z, c[(hash2(z, x) * 2) | 0]);
        if (hash2(x + 5, z) < 0.16) G.set(x, h + 1, z, c[0]);
      } else flat.push({ x, z, h });
    }
  // vertical growing towers: stacked shelves with magenta grow-lights
  const glowPink = glow('#ff5ccf', 2.0), tw = gloss('#f6f4ee'), leaf = col('#5ecb45'), leaf2 = col('#8fe05a');
  for (const [x, z] of [[26, -50], [74, -54], [56, -68], [36, -72]]) {
    const h = groundY(x, z);
    if (h < -900) continue;
    for (let lv = 0; lv < 5; lv++) {
      const y = h + lv * 3;
      G.cyl(x, z, 3.4, y, y + 1, tw);
      G.cyl(x, z, 3.2, y + 1, y + 2, (a, b, c) => (hash2(a + lv, c) < 0.55 ? leaf : leaf2), 1.4);
      G.cyl(x, z, 2.7, y + 2, y + 3, glowPink, 1.9);
    }
    G.cyl(x, z, 1.4, h, h + 16, tw);
    G.cyl(x, z, 3.8, h + 15, h + 16, gloss('#bfeaff'));
    reserve(x, z, 4);
  }
  for (let k = 0; k < 14; k++) {
    if (!flat.length) break;
    const f = flat[(r() * flat.length) | 0];
    spot('harvester', f.x + 0.5, f.h, f.z + 0.5, Math.PI / 2, { lx: 4.5, k });
  }
}

// ───────────────────────── Mass driver ─────────────────────────
function buildMassDriver() {
  const curve = new THREE.CatmullRomCurve3(MASS_PTS.map((p) => v3(...p)), false, 'centripetal');
  const len = curve.getLength();
  const white = gloss('#f7f5f0'), cyan = glow('#49dcff', 2.2), dk = col('#8f97a8'), gold = metal('#f3bd55');
  const N = 420;
  const rail = new VModel(), s = 0.55;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const sd = v3(-tg.z, 0, tg.x).normalize();
    for (const o of [-1.75, 1.75]) {
      for (const dy of [0, 0.55]) rail.set((p.x + sd.x * o) / s, (p.y + dy) / s, (p.z + sd.z * o) / s, white);
      rail.set((p.x + sd.x * o * 0.82) / s, (p.y + 0.55) / s, (p.z + sd.z * o * 0.82) / s, cyan);
    }
    for (let o = -1.2; o <= 1.2; o += 0.5) rail.set((p.x + sd.x * o) / s, (p.y - 0.55) / s, (p.z + sd.z * o) / s, i % 8 < 4 ? dk : white);
  }
  modelMesh(rail, s);
  // supports: slender white pylons on land, floating nodes beyond the rim
  for (let d = 4; d < len; d += 11) {
    const p = curve.getPointAt(d / len);
    const gy = groundY(p.x, p.z);
    if (gy > -999) {
      G.box(p.x - 1, gy, p.z - 1, p.x + 1, p.y - 0.8, p.z + 1, white);
      G.box(p.x - 2, gy, p.z - 2, p.x + 2, gy + 1, p.z + 2, dk);
    } else {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: hdr('#7fe9ff', 2.4) }));
      m.position.set(p.x, p.y - 4, p.z); m.scale.y = 1.5; SCENE.add(m);
      const h = halo('#7fe9ff', 0.9, 8, 0.7); h.position.copy(m.position);
    }
  }
  // electromagnetic coil rings
  const coil = new VModel(), coilG = new VModel();
  for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) {
    const d = Math.max(Math.abs(a), Math.abs(b), (Math.abs(a) + Math.abs(b)) * 0.7);
    if (d <= 8 && d > 6.4) coil.set(a, b, 0, (Math.abs(a) < 2 || Math.abs(b) < 2) ? gold : white), coil.set(a, b, 1, white);
    if (d <= 6.4 && d > 5.3) coilG.set(a, b, 0, glow('#ffffff', 1));
  }
  const coilDs = [];
  for (let d = 9; d < len - 1; d += 8.2) coilDs.push(d);
  const coils = new Inst(coil, 0.46, coilDs.length);
  const cg = meshVox(coilG, { scale: 0.46, origin: [-0.23, -0.23, -0.23] })[0].geo;
  const coilGlow = new THREE.InstancedMesh(cg, GLOWMAT_I, coilDs.length);
  coilGlow.frustumCulled = false; SCENE.add(coilGlow);
  const dummy = new THREE.Object3D();
  coilDs.forEach((d, i) => {
    const p = curve.getPointAt(d / len), tg = curve.getTangentAt(d / len);
    dummy.position.set(p.x, p.y + 1.0, p.z); dummy.lookAt(p.x + tg.x, p.y + 1.0 + tg.y, p.z + tg.z); dummy.updateMatrix();
    coils.set(i, dummy.matrix); coilGlow.setMatrixAt(i, dummy.matrix);
    coilGlow.setColorAt(i, hdr('#39c8ff', 1));
  });
  coils.commit();
  // loading station at the breech
  const p0 = curve.getPointAt(0.0);
  {
    const x = Math.round(p0.x + 7), z = Math.round(p0.z + 1), g = groundY(x, z);
    G.box(x - 6, g, z - 5, x + 5, g + 5, z + 5, (a, b, c) => (b === g + 3 && (a + c) % 3 ? glow('#ffd58a', 1.6) : white));
    G.box(x - 7, g + 5, z - 6, x + 6, g + 6, z + 6, gold);
    G.box(x - 4, g + 6, z - 3, x + 2, g + 8, z + 3, white);
    G.box(x - 1, g + 8, z, x, g + 13, z + 1, dk); G.set(x - 1, g + 13, z, glow('#ff6a4a', 3.5));
    reserve(x, z, 8);
    for (let i = 0; i < 4; i++) spot('robotCarry', x - 5 + i * 3, g, z + 8, 0, { lx: 2, lz: 0.8 });
  }
  for (let u = 0; u <= 1; u += 0.02) { const p = curve.getPointAt(u); reserve(p.x, p.z, 5.5); }

  // capsules fired at a steady rhythm
  const cap = new VModel();
  for (let a = -9; a < 9; a++) for (let b = -4; b < 4; b++) for (let c = -4; c < 4; c++) {
    const t = (a + 0.5) / 9;
    const rr = 3.4 * Math.sqrt(Math.max(0, 1 - (t > 0 ? t * t * t : t ** 8 * 0.4)));
    if (Math.hypot(b + 0.5, c + 0.5) <= rr) cap.set(c, b, a, a === -9 || a === -8 ? glow('#aef4ff', 5) : (a === 1 || a === 2) ? gold : white);
  }
  const NC = 8, PERIOD = 2;
  const caps = new Inst(cap, 0.66, NC);
  const end = curve.getPointAt(1), endT = curve.getTangentAt(1);
  const RAILT = 4.4, POW = 1.7, LIFE = RAILT + 2.8;
  const vend = (len * POW) / RAILT;
  const SPEED = Math.min(vend, 52);
  const posAt = (tau, out) => {
    if (tau <= 0) return curve.getPointAt(0, out).add(v3(0, 1.0, 0));
    if (tau < RAILT) { curve.getPointAt(Math.pow(tau / RAILT, POW), out); out.y += 1.0; return out; }
    const s2 = tau - RAILT;
    out.copy(end).addScaledVector(endT, SPEED * s2); out.y += 1.0 - 2 * s2 * s2;
    return out;
  };
  const trails = Array.from({ length: NC }, () => new Ribbon(44, '#9ff0ff', 3.4));
  const muzzle = halo('#c8f6ff', 2.0, 22, 0); muzzle.position.copy(end);
  const a = v3(), b = v3(), pts = Array.from({ length: 44 }, () => v3());
  const dm = new THREE.Object3D();
  animate((t, p) => {
    let flashK = 0;
    const glowK = new Float32Array(coilDs.length);
    for (let i = 0; i < NC; i++) {
      const tau = mod(t - i * PERIOD + 0.9, LOOP);
      const alive = tau < LIFE;
      if (alive) {
        posAt(tau, a); posAt(tau + 0.02, b);
        dm.position.copy(a); dm.lookAt(b); dm.scale.setScalar(smooth(0, 0.12, tau)); dm.updateMatrix();
        caps.set(i, dm.matrix);
        if (tau < RAILT) {
          const d = Math.pow(tau / RAILT, POW) * len;
          coilDs.forEach((cd, k) => { const q = d - cd; const v = q > 0 ? Math.exp(-q / 14) : Math.exp(q / 4); glowK[k] = Math.max(glowK[k], v); });
        }
        if (tau >= RAILT && tau < RAILT + 0.35) flashK = Math.max(flashK, 1 - (tau - RAILT) / 0.35);
      } else caps.set(i, ZERO_M);
      // trail
      const TL = 0.95;
      const tr = trails[i];
      if (tau > 0.9 && tau < LIFE + TL) {
        for (let k = 0; k < pts.length; k++) posAt(Math.max(0.5, Math.min(LIFE, tau - (k / (pts.length - 1)) * TL)), pts[k]);
        const fade = 1 - smooth(LIFE - 0.7, LIFE + 0.5, tau);
        tr.update(pts, (u) => (3.2 * (1 - u) + 0.4), (u) => Math.pow(1 - u, 1.3) * fade * smooth(0.9, 2.2, tau));
      } else tr.hide();
    }
    caps.commit();
    coilDs.forEach((cd, k) => {
      const idle = 0.7 + 0.35 * Math.sin(TAU * (p * 8 - k / 5));
      coilGlow.setColorAt(k, _c.set('#39c8ff').multiplyScalar(idle + glowK[k] * 5));
    });
    coilGlow.instanceColor.needsUpdate = true;
    muzzle.material.opacity = flashK;
  });
}

// camera-facing light ribbon
class Ribbon {
  constructor(n, color, intensity) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 3);
    this.col = new Float32Array(n * 2 * 3);
    const idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.base = hdr(color, intensity);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    SCENE.add(this.mesh);
  }
  hide() { this.mesh.visible = false; }
  update(pts, width, alpha) {
    this.mesh.visible = true;
    const view = v3(), tan = v3(), side = v3();
    for (let i = 0; i < this.n; i++) {
      const u = i / (this.n - 1);
      const p = pts[i];
      tan.subVectors(pts[Math.max(0, i - 1)], pts[Math.min(this.n - 1, i + 1)]);
      view.subVectors(CAM.pos, p);
      side.crossVectors(tan, view);
      if (side.lengthSq() < 1e-8) side.set(0, 0, 0); else side.normalize().multiplyScalar(width(u) * 0.5);
      const a = alpha(u);
      for (let k = 0; k < 2; k++) {
        const j = (i * 2 + k) * 3, s = k ? -1 : 1;
        this.pos[j] = p.x + side.x * s; this.pos[j + 1] = p.y + side.y * s; this.pos[j + 2] = p.z + side.z * s;
        this.col[j] = this.base.r * a; this.col[j + 1] = this.base.g * a; this.col[j + 2] = this.base.b * a;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}
