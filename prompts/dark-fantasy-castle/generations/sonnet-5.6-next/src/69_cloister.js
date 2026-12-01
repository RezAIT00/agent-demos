// ---------------------------------------------------------------- the Cloister, the Cistern, the Aqueduct
const cloisterFrame = () => cathedralFrame().at(SITE.cloister.lx, 0, SITE.cloister.lz);

function buildCloister(W) {
  const f = cloisterFrame();
  const rng = new RNG(909);
  const H = 20, WALK = 4.6, IN = H - WALK;   // outer half size, walk width, arcade line
  W.cloister = f;
  // floors
  for (const [x0, x1, z0, z1] of [[-H, H, -H, -IN], [-H, H, IN, H], [-H, -IN, -IN, IN], [IN, H, -IN, IN]]) {
    W.add(box(x1 - x0, 0.2, z1 - z0, 0.01), f.mat((x0 + x1) / 2, -0.07, (z0 + z1) / 2), { layer: L.FLAG, group: 'cloisterfloor' });
  }
  paving(W, [[f.wx(-IN, 0), f.wz(-IN, 0)], [f.wx(IN, 0), f.wz(IN, 0)]], 2.4, { layer: L.FLAG, y: 0.02 });
  paving(W, [[f.wx(0, -IN), f.wz(0, -IN)], [f.wx(0, IN), f.wz(0, IN)]], 2.4, { layer: L.FLAG, y: 0.025 });
  // outer walls with their doors
  const doorsBySide = { 0: [{ x: -6, w: 3.0, jamb: 2.9, rise: 2.0 }], 1: [{ x: 0.5, w: 2.6, jamb: 2.8, rise: 1.8 }], 2: [{ x: 9.1, w: 2.6, jamb: 2.7, rise: 1.8 }], 3: [] };
  // side 0: +z (south), 1: +x (toward the cathedral), 2: -z (north), 3: -x (west)
  const sides = [
    { yaw: 0, off: [0, H] }, { yaw: PI / 2, off: [H, 0] }, { yaw: PI, off: [0, -H] }, { yaw: -PI / 2, off: [-H, 0] },
  ];
  sides.forEach((sd, i) => {
    const wf = f.at(sd.off[0], 0, sd.off[1], sd.yaw); // +Z outward
    const openings = doorsBySide[i].map((d) => ({ y: 0, ...d }));
    const wins = [];
    if (i === 3) for (const x of [-12, -4, 4, 12]) wins.push({ x, y: 2.2, w: 1.7, jamb: 1.8, rise: 1.1 });
    wallSeg(W, wf, { w: 2 * H + 0.8, h: 7.4, t: 0.8, openings: openings.concat(wins) });
    for (const d of openings) for (const face of [1, -1]) for (let k = 0; k < 2; k++) archMold(W, wf, { x: d.x, y: 0, w: d.w + 0.1 + k * 0.44, jamb: d.jamb, rise: d.rise + k * 0.25, z: face * (0.42 + k * 0.05), face, width: 0.24, proj: 0.18 });
    for (const w of wins) windowUnit(W, wf, { ...w, t: 0.8, lights: 2, glass: null });
    crenels(W, wf.pt(-H, 7.4, 0.15), wf.pt(H, 7.4, 0.15), { out: wf.dir(0, 0, 1), mw: 0.8, gw: 0.65, mh: 0.65, sill: 0.4, th: 0.4, damage: 0.16, rng, collide: false });
    for (let x = -H + 4; x < H - 2; x += 7.8) {
      if (openings.some((d) => Math.abs(d.x - x) < 2.6)) continue;
      buttress(W, wf.at(x, 0, 0.35), { w: 0.8, d: 1.1, h: 6.4, stages: 2, cap: false, collide: false });
    }
    // ----- the arcade on the garth side
    const af = f.at((sd.off[0] / H) * IN, 0, (sd.off[1] / H) * IN, sd.yaw + PI); // +Z faces the garth
    const bays = 8, bw = (2 * IN) / bays;
    const arches = [];
    for (let b = 0; b < bays; b++) arches.push({ x: -IN + (b + 0.5) * bw, y: 0, w: bw - 0.62, jamb: 2.75, rise: 1.75 });
    // the wall above the openings
    for (let b = 0; b < bays; b++) {
      const cx = -IN + (b + 0.5) * bw;
      const arch = archPts(bw - 0.62, 1.75, 12);
      const s = new THREE.Shape();
      s.moveTo(cx - bw / 2, 2.75); s.lineTo(cx - bw / 2, 5.7); s.lineTo(cx + bw / 2, 5.7); s.lineTo(cx + bw / 2, 2.75); s.lineTo(cx + (bw - 0.62) / 2, 2.75);
      for (let k = arch.length - 1; k >= 0; k--) s.lineTo(cx + arch[k].x, 2.75 + arch[k].y);
      const hole = new THREE.Path(); hole.setFromPoints(openingOutline({ type: 'circle', x: cx, y: 5.05, r: 0.34 }));
      s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -0.275);
      const ruined = i === 3 && b === 5;
      if (ruined) { rubblePile(W, af.wx(cx, 1.4), 0, af.wz(cx, 1.4), 1.6, 40, { rng, size: 0.55 }); continue; }
      W.add(g, af.m, { layer: L.DRESSED });
      for (const face of [1, -1]) {
        archMold(W, af, { x: cx, y: 2.75, w: bw - 0.62, jamb: 0, rise: 1.75, z: face * 0.29, face, width: 0.18, proj: 0.16, jambs: false });
        W.add(new THREE.TorusGeometry(0.36, 0.05, 6, 22), af.mat(cx, 5.05, face * 0.29), { layer: L.DRESSED, detail: 1 });
      }
      // cusped tracery inside the head
      for (const sg of [-1, 1]) barAlong(W, af, arcPath(cx + sg * (bw - 0.62) * 0.27, 3.15, (bw - 0.62) * 0.2, sg > 0 ? PI * 0.12 : PI * 0.88, sg > 0 ? PI * 1.12 : -PI * 0.12, 0, 10), 0.07, 0.14, { detail: 1 });
    }
    // paired colonnettes of pale marble between the bays
    for (let b = 0; b <= bays; b++) {
      const x = -IN + b * bw;
      const ruined = i === 3 && (b === 5 || b === 6);
      if (ruined) { W.add(lathe([[0.13, 0], [0.13, 1.8]], 8), af.mat(x - 0.4, 0.16, 1.3, 0.4, 0, PI / 2 - 0.03), { layer: L.MARBLE, tint: [0.55, 0.52, 0.48] }); continue; }
      W.add(chamferBox(0.72, 0.34, 0.95, 0.07), af.mat(x, 0.17, 0), { layer: L.DRESSED });
      for (const dz of [-0.22, 0.22]) {
        W.add(lathe([[0.17, 0], [0.19, 0.08], [0.12, 0.18], [0.105, 2.14], [0.13, 2.2], [0.11, 2.26], [0.22, 2.5], [0.24, 2.56]], 10, { smooth: false }), af.mat(x, 0.32, dz), { layer: L.MARBLE, tint: [0.56, 0.52, 0.47] });
      }
      W.add(chamferBox(0.66, 0.2, 0.9, 0.06), af.mat(x, 2.93, 0), { layer: L.DRESSED });
      W.fbox(af, x, 1.5, 0, 0.32, 1.5, 0.4, 'stone');
      if (b % 2 === 0) buttress(W, af.at(x, 0, 0.25), { w: 0.52, d: 0.75, h: 5.2, stages: 2, cap: b % 4 === 0, collide: false, pinH: 1.7 });
      if (rng.chance(0.62)) ivy(W, af.at(x, 0, 0.62), { w: rng.range(1.2, 2.8), h: rng.range(2.6, 5.6), vines: 5, leaves: rng.int(90, 200), rng });
      if (b < bays && rng.chance(0.28)) ivy(W, af.at(x + bw / 2, 2.9, 0.34), { w: bw, h: 2.6, vines: 5, leaves: 150, rng });
      if (rng.chance(0.2)) W.perches.push(af.pt(x, 6.05, 0.1));
    }
    stringCourse(W, af.pt(-IN, 5.72, 0.28), af.pt(IN, 5.72, 0.28), af.dir(0, 0, 1), { size: 0.26 });
    // fan vaults over the walk, and the lean-to roof above them
    for (let b = 0; b < bays; b++) {
      const cx = -IN + (b + 0.5) * bw;
      const vf = af.at(cx, 0, -WALK / 2);
      if (!(i === 3 && b === 5)) fanVault(W, vf, { w: bw, d: WALK - 0.55, spring: 3.35, rise: 1.9 });
    }
    {
      const T = new Tris();
      for (let b = 0; b < bays + 2; b++) {
        if ((i === 3 && b === 6) || rng.chance(0.08)) continue;
        const x0 = -H + b * (2 * H / (bays + 2)), x1 = x0 + 2 * H / (bays + 2);
        const clip = (x, z) => clamp(x, -Math.abs(z) - 0.0, Math.abs(z));
        const zi = 0.25, zo = -WALK - 0.1;
        const ri = IN - zi, ro = IN - zo;
        T.quad(V3(clip(x0, ri), 5.85, zi), V3(clip(x1, ri), 5.85, zi), V3(clip(x1, ro), 7.1, zo), V3(clip(x0, ro), 7.1, zo), V3(0, 1, 0.25));
      }
      W.add(T.geo(), af.m, { layer: L.SLATE, tint: [0.7, 0.68, 0.7] });
    }
  });
  // corner vaults and corner piers
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    fanVault(W, f.at(sx * (H - WALK / 2 - 0.2), 0, sz * (H - WALK / 2 - 0.2)), { w: WALK - 0.5, d: WALK - 0.5, spring: 3.35, rise: 1.9 });
    column(W, f.at(sx * IN, 0, sz * IN), { h: 5.7, r: 0.36, shafts: 4 });
    pinnacle(W, f.at(sx * IN, 5.7, sz * IN), { s: 0.62, h: 3.2, rng });
    torch(W, f.at(sx * (H - 0.45), 2.5, sz * (H - 3.0), -sx * PI / 2), { intensity: 11, radius: 9, lit: sx > 0 && sz > 0, tag: 'cloister' });
  }
  for (const [x, z, hx, hz] of [[0, -H + WALK / 2, H, WALK / 2], [0, H - WALK / 2, H, WALK / 2], [-H + WALK / 2, 0, WALK / 2, IN], [H - WALK / 2, 0, WALK / 2, IN]]) {
    W.interior(f.wx(x, z), 2.8, f.wz(x, z), hx - 0.3, 3.0, hz - 0.15, f.yaw, { sky: 0.42, haze: 0.0016, warm: 0.4, feather: 0.7, name: 'cloister', reverb: 'cloister' });
  }
  // ----- the dry fountain
  const bf = f.at(0, 0, 0);
  W.add(lathe([[0.001, 0], [3.5, 0], [3.5, 0.18], [3.15, 0.3], [3.15, 0.82], [3.34, 0.9], [3.34, 1.06], [2.82, 1.06], [2.82, 0.42], [0.001, 0.42]], 8, { smooth: false }), bf.m, { layer: L.DRESSED });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + PI / 8;
    W.add(box(1.5, 0.4, 0.08, 0.02), bf.mat(Math.cos(a) * 3.03, 0.56, Math.sin(a) * 3.03, PI / 2 - a), { layer: L.STATUE, tint: [0.75, 0.73, 0.7], detail: 1 });
    W.inst('finial', finialGeo(), bf.mat(Math.cos(a + PI / 8) * 3.08, 1.04, Math.sin(a + PI / 8) * 3.08, 0, 0, 0, 0.42), { detail: 1 });
  }
  W.add(lathe([[0.62, 0.42], [0.62, 0.7], [0.3, 0.9], [0.24, 1.9], [0.36, 2.0], [1.5, 2.3], [1.56, 2.46], [1.3, 2.44], [0.3, 2.26], [0.22, 3.0], [0.34, 3.1], [0.8, 3.3], [0.82, 3.4], [0.2, 3.3], [0.14, 3.9], [0.001, 4.0]], 16, { smooth: false }), bf.m, { layer: L.STATUE });
  W.cyl(f.x, f.z, 3.34, 0, 1.06, 'stone');
  for (let i = 0; i < 4; i++) placeStatue(W, 'gargoyle1', bf.mat(Math.cos(i * PI / 2) * 0.3, 2.14, Math.sin(i * PI / 2) * 0.3, PI / 2 - i * PI / 2, 0, 0, 0.52), { lodDist: 24 });
  // dead garden in four beds
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    for (let i = 0; i < 26; i++) {
      const x = sx * rng.range(2.2, 12.4), z = sz * rng.range(2.2, 12.4);
      if (Math.hypot(x, z) < 4.2 || (x < -8.6 && x > -14.6 && z > 6.4)) continue;
      const p = f.pt(x, 0, z);
      if (rng.chance(0.5)) {
        // skeletons of rose bushes
        for (let k = 0; k < 5; k++) {
          const tip = V3(p.x + rng.jitter(0.55), rng.range(0.3, 1.0), p.z + rng.jitter(0.55));
          W.add(tube([V3(p.x, 0, p.z), V3().lerpVectors(V3(p.x, 0, p.z), tip, 0.55).add(V3(rng.jitter(0.16), 0.12, rng.jitter(0.16))), tip], [0.028, 0.016, 0.004], 4), IDENT, { layer: L.BARK, tint: [0.75, 0.6, 0.5], detail: 3, cast: false });
        }
      } else grassTufts(W, p.x, 0, p.z, 0.8, 0.8, 10, { rng });
    }
    for (const [a, b] of [[[2.0, 1.8], [12.9, 1.8]], [[1.8, 2.0], [1.8, 12.9]]]) {
      const p = f.pt(sx * a[0], 0, sz * a[1]), q = f.pt(sx * b[0], 0, sz * b[1]);
      const fr = frameAlong(p.x, p.z, q.x, q.z, 0);
      for (let k = 0; k < 8; k++) if (rng.chance(0.82)) W.add(chamferBox(fr.len / 8 - 0.06, 0.2, 0.26, 0.05, 0.025, rng), fr.f.mat(-fr.len / 2 + (k + 0.5) * fr.len / 8, 0.07, 0, rng.jitter(0.06)), { layer: L.DRESSED, detail: 2 });
    }
  }
  // the petrified tree
  const tp = f.pt(7.4, 0, -7.0);
  deadTree(W, tp.x, 0, tp.z, { variant: 2, stone: true, scale: 1.55, yaw: 0.7 });
  W.add(lathe([[0.001, 0], [2.0, 0], [1.9, 0.34], [1.6, 0.4], [0.001, 0.34]], 10, { smooth: false }), M(tp.x, 0, tp.z), { layer: L.DRESSED });
  for (let i = 0; i < 9; i++) W.perches.push(V3(tp.x + rng.jitter(2.2), rng.range(4.5, 6.6), tp.z + rng.jitter(2.2)));
  W.leafEmitters.push({ p: V3(tp.x, 6.0, tp.z), r: 5, n: 120 });
  W.leafEmitters.push({ p: V3(f.x, 6.5, f.z), r: 15, n: 220 });
  groundLeaves(W, f.x, 0, f.z, 11, 11, 900);
  groundLeaves(W, f.x, 0.43, f.z, 2.0, 2.0, 140);
  for (const [x, z] of [[-13.6, -3], [3, -13.7], [13.6, 5]]) { const p = f.pt(x, 0, z); W.add(chamferBox(2.0, 0.5, 0.55, 0.08), f.mat(x, 0.25, z, Math.abs(x) > 10 ? PI / 2 : 0), { layer: L.DRESSED }); W.box(p.x, 0.25, p.z, Math.abs(x) > 10 ? 0.28 : 1, 0.25, Math.abs(x) > 10 ? 1 : 0.28, f.yaw, 'stone'); }
  // doors
  const northDoor = f.pt(9.1 * -1, 0, -H);
  W.cloisterNorthDoor = northDoor;
  makeDoor(W, 'cloister-door', { leaves: [{ x: f.wx(-6 - 1.5, H - 0.1), z: f.wz(-6 - 1.5, H - 0.1), yaw: f.yaw, w: 2.98, h: 4.8, rise: 1.95, span: 2.98, open: 1.8 }], label: 'the cloister gate', center: f.pt(-6, 1.4, H + 0.2) });
  buildSwivelStatue(W, f, rng);
  // a vestibule joins the cathedral's side door to the east walk
  const cf = cathedralFrame();
  for (const dz of [-2.15, 2.15]) {
    const a = cf.pt(-16.8, 0, -45.5 + dz), b = cf.pt(-23.7, 0, -45.5 + dz);
    const fr = frameAlong(a.x, a.z, b.x, b.z, 0);
    wallSeg(W, fr.f, { w: fr.len, h: 5.2, t: 0.6 });
  }
  gableRoof(W, cf.at(-20.2, 5.2, -45.5, PI / 2), { w: 5.2, d: 7.4, rise: 2.4, damage: 0.25, over: 0.25, rng });
  W.add(box(7.4, 0.2, 4.4, 0.02), cf.mat(-20.2, -0.06, -45.5), { layer: L.FLAG });
  W.interior(cf.wx(-20.2, -45.5), 2.6, cf.wz(-20.2, -45.5), 3.9, 2.8, 1.9, cf.yaw, { sky: 0.12, haze: 0.003, warm: 0.7, feather: 0.6, name: 'vestibule', reverb: 'passage' });
  makeDoor(W, 'cathedral-side-door', { leaves: [{ x: cf.wx(-16.4, -46.84), z: cf.wz(-16.4, -46.84), yaw: cf.yaw - PI / 2, w: 2.68, h: 4.95, rise: 1.95, span: 2.68, open: 1.75 }], label: 'the cloister door', center: cf.pt(-16.4, 1.4, -45.5) });
  W.minimap.buildings.push({ x: f.x, z: f.z, w: 2 * H, d: 2 * H, yaw: f.yaw, ruin: 0, kind: 'cloister' });
}

function buildSwivelStatue(W, f, rng) {
  // closed, the keeper's plinth covers a stair; turned, it stands aside
  const cx = -11.6, z0 = 7.0, z1 = 10.7;
  const DEPTH = 4.1;
  floorHole(f.wx(cx, (z0 + z1) / 2), f.wz(cx, (z0 + z1) / 2), 1.05, (z1 - z0) / 2, f.yaw);
  const pivot = f.pt(cx - 1.3, 0, z1 + 0.15);
  const holder = new THREE.Group();
  holder.position.copy(pivot); holder.rotation.y = f.yaw;
  W.scene.add(holder);
  const turn = new THREE.Group();
  holder.add(turn);
  const mz = -(z1 - z0) / 2 - 0.15, mx = 1.3;
  const plinth = movingMesh(W, [
    { g: chamferBox(2.35, 0.2, z1 - z0 + 0.2, 0.06), m: M(mx, 0.09, mz), layer: L.FLAG },
    { g: chamferBox(1.8, 0.34, 1.8, 0.09), m: M(mx, 0.36, mz - 0.5), layer: L.DRESSED },
    { g: chamferBox(1.45, 0.75, 1.45, 0.07), m: M(mx, 0.9, mz - 0.5), layer: L.BLOCKS },
    { g: chamferBox(1.66, 0.17, 1.66, 0.07), m: M(mx, 1.36, mz - 0.5), layer: L.DRESSED },
    { g: preparedStatue('mourner', L.STATUE), m: M(mx, 1.44, mz - 0.5, 1.2, 0, 0, 1.18), layer: L.STATUE },
    { g: new THREE.TorusGeometry(0.2, 0.025, 5, 20), m: M(mx, 0.9, mz - 0.5 + 0.74), layer: L.GOLD },
  ], turn);
  const col = W.box(0, 1.3, 0, 0.85, 1.35, 0.85, f.yaw, 'stone', { dynamic: true });
  const lid = W.box(0, -0.1, 0, 1.18, 0.28, (z1 - z0) / 2 + 0.12, f.yaw, 'stone', { dynamic: true });
  const apply = (v) => {
    turn.rotation.y = -v * 1.75;
    holder.updateMatrixWorld(true);
    const p = V3(mx, 0, mz - 0.5).applyMatrix4(turn.matrixWorld);
    col.x = p.x; col.z = p.z;
    const yaw = f.yaw - v * 1.75;
    col.c = lid.c = Math.cos(yaw); col.s = lid.s = Math.sin(yaw);
    const q = V3(mx, 0, mz).applyMatrix4(turn.matrixWorld);
    lid.x = q.x; lid.z = q.z;
    lid.on = v < 0.04;
  };
  const mech = W.mech.add('keeper-statue', { value: 0, duration: 3.4, apply, sound: 'stone', pos: f.pt(cx, 1, z0 + 1) });
  interactable(W, { id: 'keeper-statue', pos: f.pt(cx, 1.6, z0 + 1.0), radius: 3.4, meshes: [plinth], prompt: () => (mech.target > 0.5 ? 'Turn the keeper back' : 'Turn the weeping keeper'), use: () => mech.toggle() });
  // the stair beneath, going north under the garth
  stairFlight(W, f.at(cx, -DEPTH, z1 - 6.6), { w: 1.85, height: DEPTH, length: 6.6, collide: false });
  W.rampAB(f.pt(cx, -DEPTH, z1 - 6.6), f.pt(cx, 0.02, z1), 1.9, 'stone', 0.5);
  const piece = (x0, x1, y0, y1, a, b, layer = L.ASHLAR, collide = true) => {
    W.add(chamferBox(x1 - x0, y1 - y0, b - a, 0.025), f.mat((x0 + x1) / 2, (y0 + y1) / 2, (a + b) / 2), { layer, group: 'reliquary' });
    if (collide) W.fbox(f, (x0 + x1) / 2, (y0 + y1) / 2, (a + b) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (b - a) / 2, 'stone');
  };
  const Y = -DEPTH;
  for (const s of [-1, 1]) piece(cx + s * 1.32 - 0.3, cx + s * 1.32 + 0.3, Y, -0.12, z1 - 6.6, z1 + 0.1);
  // the reliquary
  piece(cx - 3.4, cx + 3.4, Y - 0.4, Y, -3.6, z1 - 6.5, L.FLAG);
  piece(cx - 3.8, cx - 3.2, Y, -0.8, -3.6, z1 - 6.5);
  piece(cx + 3.2, cx + 3.8, Y, -0.8, -3.6, z1 - 6.5);
  piece(cx - 3.8, cx + 3.8, Y, -0.8, -4.2, -3.5);
  piece(cx - 3.8, cx - 1.05, Y, -0.8, z1 - 6.9, z1 - 6.4);
  piece(cx + 1.05, cx + 3.8, Y, -0.8, z1 - 6.9, z1 - 6.4);
  piece(cx - 3.8, cx + 3.8, -0.95, -0.7, -4.2, z1 - 6.4, L.DRESSED, false);
  const mid = (-3.5 + z1 - 6.6) / 2;
  groinVault(W, f.at(cx, Y, mid), { w: 6.4, d: z1 - 6.6 + 3.5, spring: 1.9, rise: 1.25, ribR: 0.09 });
  const rid = W.interior(f.wx(cx, mid), Y + 1.7, f.wz(cx, mid), 3.3, 1.9, (z1 - 6.6 + 3.5) / 2 + 0.2, f.yaw, { sky: 0, haze: 0.012, warm: 0.9, name: 'reliquary', reverb: 'crypt' });
  W.interior(f.wx(cx, z1 - 3.4), -2.2, f.wz(cx, z1 - 3.4), 1.1, 2.2, 3.3, f.yaw, { sky: 0.04, haze: 0.004, warm: 0.7, feather: 0.4, name: 'secretstair', reverb: 'crypt' });
  W.add(chamferBox(1.5, 0.9, 0.8, 0.07), f.mat(cx, Y + 0.45, -2.7), { layer: L.MARBLE });
  W.fbox(f, cx, Y + 0.5, -2.7, 0.75, 0.5, 0.4, 'stone');
  // the keepers' reliquary: a crown under candlelight, chests, books
  W.add(new THREE.TorusGeometry(0.22, 0.04, 8, 28), f.mat(cx, Y + 1.02, -2.7, 0, PI / 2), { layer: L.GOLD });
  for (let i = 0; i < 7; i++) W.add(new THREE.ConeGeometry(0.04, i % 2 ? 0.17 : 0.28, 5), f.mat(cx + Math.cos((i / 7) * TAU) * 0.22, Y + 1.14, -2.7 + Math.sin((i / 7) * TAU) * 0.22), { layer: L.GOLD });
  for (const s of [-1, 1]) {
    const p = f.pt(cx + s * 0.55, Y + 0.91, -2.65);
    candleCluster(W, p.x, p.y, p.z, { count: 6, radius: 0.14, interior: rid, intensity: 3.0, lightRadius: 6, shadow: s > 0 });
    for (let k = 0; k < 2; k++) { W.add(chamferBox(1.1, 0.55, 0.65, 0.07), f.mat(cx + s * 2.5, Y + 0.28, -1.9 + k * 1.5, s * 0.15 + k * 0.1), { layer: L.WOOD }); W.add(cylinder(0.33, 1.1, 12), f.mat(cx + s * 2.5 - 0.55, Y + 0.53, -1.9 + k * 1.5, s * 0.15 + k * 0.1, 0, -PI / 2), { layer: L.WOOD }); for (const dx of [-0.35, 0.35]) W.add(new THREE.TorusGeometry(0.34, 0.025, 5, 18), f.mat(cx + s * 2.5 + dx, Y + 0.53, -1.9 + k * 1.5, PI / 2), { layer: L.IRON }); }
  }
  for (let i = 0; i < 90; i++) W.add(cylinder(0.035, 0.008, 8), f.mat(cx + 2.2 + rng.jitter(0.6), Y + 0.02 + rng.next() * 0.1 * Math.max(0, 1 - Math.abs(rng.jitter(1))), -0.5 + rng.jitter(0.5), 0, rng.jitter(0.2), rng.jitter(0.2)), { layer: L.GOLD, detail: 2 });
  skeleton(W, f.wx(cx - 2.2, 0.6), Y + 0.02, f.wz(cx - 2.2, 0.6), f.yaw + PI / 2, 2, false);
  for (let i = 0; i < 12; i++) W.inst('book', lib('book', () => mergeParts([{ g: box(0.26, 0.07, 0.34, 0.012), layer: L.PLASTER, tint: [0.2, 0.06, 0.04] }, { g: box(0.24, 0.05, 0.32, 0.006), m: M(0.015, 0, 0), layer: L.BONE }])), f.mat(cx - 2.6 + rng.jitter(0.45), Y + 0.06 + i * 0.035, -2.6 + rng.jitter(0.3), rng.range(0, 3), rng.jitter(0.05), 0), { detail: 2, color: [1, 1, 1] });
}

// ------------------------------------------------------------ the Drowned Cistern
function buildCistern(W) {
  const C = SITE.cistern;
  const rng = new RNG(1881);
  const { x: cx, z: cz, hx, hz, floor, water } = C;
  const walk = -10.15, springY = -5.7, rise = 2.3;
  const cid = W.interior(cx, (floor - 3) / 2 - 0.2, cz, hx + 0.1, 4.4, hz + 0.1, 0, { sky: 0.0, haze: 0.0105, warm: 0.1, feather: 0.6, name: 'cistern', reverb: 'cistern' });
  const piece = (x0, x1, y0, y1, z0, z1, layer = L.ASHLAR, o = {}) => {
    W.add(chamferBox(x1 - x0, y1 - y0, z1 - z0, 0.04), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), { layer, tint: o.tint, group: 'cistern' });
    if (o.collide !== false) W.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, 0, o.surf || 'stone');
  };
  // bed of the pool (you can wade it) and the stone walks
  piece(cx - hx, cx + hx, floor - 0.6, -10.55, cz - hz, cz + hz, L.FLAG, { surf: 'water', tint: [0.4, 0.42, 0.4] });
  for (const s of [-1, 1]) {
    piece(cx + s * (hx - 1.7) - 1.7, cx + s * (hx - 1.7) + 1.7, -10.6, walk, cz - hz, cz + hz, L.FLAG);
    piece(cx - hx + 3.4, cx + hx - 3.4, -10.6, walk, cz + s * (hz - 1.5) - 1.5, cz + s * (hz - 1.5) + 1.5, L.FLAG);
  }
  piece(cx - 1.35, cx + 1.35, -10.6, walk, cz - hz + 3, cz + hz - 3, L.FLAG);
  W.add(new THREE.PlaneGeometry(2 * hx, 2 * hz), M(cx, water, cz, 0, -PI / 2), { material: waterMaterial(0.0, 0.0, 0.028), cast: false, group: 'water' });
  // walls: south entrance, north exit
  const wallRun = (f, len, openings) => wallSeg(W, f, { w: len, h: 8.4, t: 1.4, openings });
  wallRun(new Frame(cx, floor, cz + hz + 0.7, PI), 2 * hx + 2.8, [{ x: -(-101 - cx), y: 0, w: 3.2, jamb: 3.0, rise: 1.7 }]);
  wallRun(new Frame(cx, floor, cz - hz - 0.7, 0), 2 * hx + 2.8, [{ x: -108 - cx, y: 0, w: 3.2, jamb: 3.0, rise: 1.7 }]);
  wallRun(new Frame(cx - hx - 0.7, floor, cz, PI / 2), 2 * hz, []);
  wallRun(new Frame(cx + hx + 0.7, floor, cz, -PI / 2), 2 * hz, [{ x: 9, y: 0, w: 3.0, jamb: 3.3, rise: 1.5 }]);
  buildIllusoryWall(W, rng);
  for (const s of [-1, 1]) for (let z = cz - hz + 3; z < cz + hz; z += 6) archMold(W, new Frame(cx + s * (hx - 0.02), floor, z, -s * PI / 2), { x: 0, y: 0, w: 4.4, jamb: 4.4, rise: 2.4, z: 0.05, width: 0.36, proj: 0.26 });
  // the forest of columns and the vaults they carry
  const xs = [-12, -6, 0, 6, 12].map((v) => cx + v);
  const zs = [-18, -12, -6, 0, 6, 12, 18].map((v) => cz + v);
  for (const x of xs) for (const z of zs) {
    if (x === cx) {
      // the middle row steps aside for the causeway
      for (const s of [-1, 1]) column(W, new Frame(x + s * 2.1, floor, z, 0), { h: springY - floor, r: 0.34, shafts: 0 });
      continue;
    }
    const tilt = (x === cx + 6 && z === cz - 6);
    if (tilt) {
      W.add(lathe([[0.46, 0], [0.46, 3.6]], 10), M(x, floor, z), { layer: L.DRESSED });
      W.add(lathe([[0.42, 0], [0.42, 3.4]], 10), M(x + 1.6, -10.25, z + 0.4, 0.3, 0, PI / 2 - 0.12), { layer: L.DRESSED });
      W.cyl(x, z, 0.55, floor, floor + 3.6, 'stone');
    } else column(W, new Frame(x, floor, z, 0), { h: springY - floor, r: 0.4, shafts: (Math.abs(x - cx) === 6 && Math.abs(z - cz) === 12) ? 8 : 0 });
    // green tide-line on every shaft
    W.add(lathe([[0.62, -10.32 - floor], [0.6, -10.08 - floor]], 14), M(x, floor, z), { layer: L.BARK, tint: [0.35, 0.52, 0.3], detail: 2, cast: false });
  }
  const ex = [cx - hx, ...xs, cx + hx], ez = [cz - hz, ...zs, cz + hz];
  for (let i = 0; i < ex.length - 1; i++) for (let j = 0; j < ez.length - 1; j++) {
    const w = ex[i + 1] - ex[i], d = ez[j + 1] - ez[j];
    const hole = i === 1 && j === 3;
    groinVault(W, new Frame(ex[i] + w / 2, 0, ez[j] + d / 2, 0), { w, d, spring: springY, rise, ribR: 0.13, boss: false, damage: hole ? 0.22 : 0, tint: [0.66, 0.68, 0.66] });
  }
  piece(cx - hx - 1, cx + hx + 1, -3.25, -2.85, cz - hz - 1, cz + hz + 1, L.BLOCKS, { collide: false });
  // daylight through a broken drain overhead
  W.light({ kind: 'window', pos: V3((ex[1] + ex[2]) / 2, -4.1, (ez[3] + ez[4]) / 2), color: [0.42, 0.56, 0.8], intensity: 9, radius: 13, interior: cid, flicker: 0, haze: 2.6 });
  // lamps along the walks; most have gone out
  const spots = [[cx - hx + 0.4, cz + 14, PI / 2, true], [cx - hx + 0.4, cz - 2, PI / 2, false], [cx - hx + 0.4, cz - 16, PI / 2, true], [cx + hx - 0.4, cz + 8, -PI / 2, true], [cx + hx - 0.4, cz - 10, -PI / 2, false], [-103.4, cz + hz - 0.4, PI, true], [-110.6, cz - hz + 0.4, 0, true]];
  for (const [x, z, yaw, lit] of spots) torch(W, new Frame(x, -7.9, z, yaw), { intensity: 13, radius: 12, interior: cid, lit, tag: 'cistern' });
  // pale blooms of lantern light on the causeway
  for (const z of [cz + 9, cz - 9]) candleCluster(W, cx - 0.9, walk + 0.02, z, { count: 7, radius: 0.22, interior: cid, intensity: 3.4, lightRadius: 7.5, shadow: z > cz });
  // a stone head spews the aqueduct's seepage into the pool
  placeStatue(W, 'gargoyle0', M(cx + 8.5, -6.4, cz - hz + 0.05, 0, 0.25, 0, 1.7), { lodDist: 30 });
  W.waterfalls.push({ top: V3(cx + 8.5, -5.9, cz - hz + 2.7), bottom: water, width: 0.34, depth: 0.2, drift: V3(0, 0, 0.5), strength: 0.7, interior: true });
  for (let i = 0; i < 9; i++) { const x = cx + rng.jitter(hx - 2), z = cz + rng.jitter(hz - 2); rubblePile(W, x, -10.62, z, 1.2, rng.int(6, 16), { rng, size: 0.46 }); }
  for (let i = 0; i < 5; i++) skeleton(W, cx + rng.sign() * rng.range(hx - 3, hx - 1), walk + 0.02, cz + rng.jitter(hz - 4), rng.range(0, 6), rng.int(0, 2) === 2 ? 0 : 1, false);
  barrel(W, cx - hx + 1.4, walk, cz + 19); crate(W, cx - hx + 2.4, walk, cz + 20.4); barrel(W, cx + hx - 1.5, walk, cz - 20, { tip: true });
  // ----- stair in from the cloister (descending north)
  const stairRun = (x, zTop, zBottom, yBottom, dirSign) => {
    const len = Math.abs(zTop - zBottom);
    stairFlight(W, new Frame(x, yBottom, zBottom, dirSign > 0 ? 0 : PI), { w: 3.2, height: -yBottom, length: len, collide: false });
    W.rampAB(V3(x, yBottom, zBottom), V3(x, 0.02, zTop), 3.2, 'stone', 0.7);
  };
  stairRun(-101, -23.0, -43.6, walk, 1);
  piece(-102.7, -99.3, -10.6, walk, -46.2, -43.55, L.FLAG);
  floorHole(-101, -32.4, 1.7, 9.4);
  stairRun(-108, -115.6, -96.4, walk, -1);
  piece(-109.7, -106.3, -10.6, walk, -96.5, -93.9, L.FLAG);
  floorHole(-108, -107.0, 1.7, 8.7);
  for (const [x, za, zb] of [[-101, -22.8, -45.4], [-108, -115.8, -94.6]]) {
    const z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    for (const s of [-1, 1]) {
      W.add(box(0.55, 12.6, z1 - z0, 0.06), M(x + s * 1.9, -5.0, (z0 + z1) / 2), { layer: L.ASHLAR });
      W.box(x + s * 1.9, -4.9, (z0 + z1) / 2, 0.28, 6.2, (z1 - z0) / 2, 0, 'stone');
      W.add(chamferBox(0.75, 0.2, z1 - z0 + 0.2, 0.07), M(x + s * 1.9, 1.38, (z0 + z1) / 2), { layer: L.DRESSED });
    }
  }
  // roofed mouths where the stairs meet the ground
  for (const [x, z, yaw, open] of [[-101, -22.6, 0, true], [-108, -116.0, PI, true]]) {
    const f = new Frame(x, 0, z, yaw);
    wallSeg(W, f, { w: 5.2, h: 4.6, t: 0.7, openings: [{ x: 0, y: 0, w: 3.0, jamb: 2.4, rise: 1.7 }] });
    for (let i = 0; i < 2; i++) archMold(W, f, { x: 0, y: 0, w: 3.1 + i * 0.46, jamb: 2.4, rise: 1.7 + i * 0.26, z: 0.37 + i * 0.07, width: 0.24, proj: 0.18 });
    gableWall(W, new Frame(f.x, 4.6, f.z, yaw), { w: 5.2, h: 2.3, t: 0.7 });
    for (const s of [-1, 1]) pinnacle(W, f.at(s * 2.75, 4.6, 0), { s: 0.46, h: 2.4, detail: 1, rng });
    torch(W, f.at(2.05, 2.3, 0.36), { intensity: 13, radius: 11 });
  }
  W.interior(-101, -4.6, -38, 1.7, 6.2, 8.4, 0, { sky: 0.08, haze: 0.004, warm: 0.2, feather: 1.2, name: 'stairS', reverb: 'passage' });
  W.interior(-108, -4.6, -101.5, 1.7, 6.2, 8.4, 0, { sky: 0.08, haze: 0.004, warm: 0.2, feather: 1.2, name: 'stairN', reverb: 'passage' });
  paving(W, [[W.cloisterNorthDoor.x, W.cloisterNorthDoor.z], [-96, -16], [-101, -21]], 3.2, { layer: L.FLAG, y: 0.027 });
  paving(W, [[-108, -117], [-100, -113], [-86, -113], [-70, -108], [-52, -104], [-30, -101], [-8, -102], [8, -106], [8, -113]], 5.2, { y: 0.029 });
  W.minimap.water.push({ x: cx, z: cz, w: 2 * hx, d: 2 * hz, yaw: 0, under: true });
}

// ------------------------------------------------------------ the wall that is not there
function buildIllusoryWall(W, rng) {
  const C = SITE.cistern;
  const face = C.x + C.hx, z = C.z + 9, Y = -10.15;
  const x0 = face + 1.4, x1 = face + 7.8;
  // it wears the same stone as its neighbours, but it rings hollow
  const geo = extrudeXY(openingOutline({ x: 0, y: 0, w: 3.06, jamb: 3.3, rise: 1.5 }, 12), 0.22);
  const mat = surfaceMaterial({ dissolve: true });
  const mesh = W.mesh(geo, { layer: L.ASHLAR, material: mat, matrix: M(face + 0.12, C.floor, z, -PI / 2), maxCascade: 1, tint: [1.04, 1.04, 1.06] });
  const col = W.box(face + 0.2, C.floor + 2.4, z, 0.3, 2.5, 1.55, 0, 'stone', { dynamic: true });
  const apply = (v) => {
    mat.uniforms.uDissolve.value = v;
    mesh.visible = v < 0.995;
    col.on = v < 0.45;
  };
  const mech = W.mech.add('illusion', { value: 0, duration: 2.4, apply, ease: false, sound: 'illusion', pos: V3(face, -8.6, z) });
  W.illusion = { pos: V3(face - 0.2, -8.7, z), mesh, mech };
  interactable(W, {
    id: 'illusion', pos: V3(face - 0.3, -8.7, z), radius: 3.2, meshes: [], strikeOnly: true,
    enabled: () => mech.target < 0.5, prompt: () => 'This stone sounds hollow.  Strike it  [F or click]',
    strike: () => mech.go(1),
  });
  const piece = (a, b, y0, y1, c, d, layer = L.ASHLAR, collide = true) => {
    W.add(chamferBox(b - a, y1 - y0, d - c, 0.03), M((a + b) / 2, (y0 + y1) / 2, (c + d) / 2), { layer, group: 'treasury' });
    if (collide) W.box((a + b) / 2, (y0 + y1) / 2, (c + d) / 2, (b - a) / 2, (y1 - y0) / 2, (d - c) / 2, 0, 'stone');
  };
  piece(face + 0.1, x1, Y - 0.6, Y, z - 3.6, z + 3.6, L.FLAG);
  piece(x0, x1, Y, -4.9, z - 4.1, z - 3.4);
  piece(x0, x1, Y, -4.9, z + 3.4, z + 4.1);
  piece(x1 - 0.1, x1 + 0.7, Y, -4.9, z - 4.1, z + 4.1);
  piece(x0 - 0.1, x1 + 0.7, -5.4, -4.9, z - 4.1, z + 4.1, L.DRESSED, false);
  const mid = (x0 + x1) / 2;
  groinVault(W, new Frame(mid, 0, z, 0), { w: x1 - x0, d: 6.8, spring: -7.7, rise: 2.1, ribR: 0.1 });
  const tid = W.interior(mid + 0.1, -7.6, z, (x1 - x0) / 2 + 0.2, 2.8, 3.55, 0, { sky: 0, haze: 0.012, warm: 0.9, name: 'reliquary', reverb: 'crypt' });
  // what the keepers hid
  W.add(chamferBox(1.2, 0.8, 1.6, 0.09), M(x1 - 1.1, Y + 0.4, z), { layer: L.MARBLE, group: 'treasury' });
  W.box(x1 - 1.1, Y + 0.45, z, 0.62, 0.45, 0.82, 0, 'stone');
  W.add(lathe([[0.001, 0], [0.22, 0], [0.08, 0.1], [0.06, 0.34], [0.26, 0.5], [0.3, 0.72], [0.22, 0.68], [0.001, 0.52]], 16), M(x1 - 1.1, Y + 0.8, z), { layer: L.GOLD, group: 'treasury' });
  for (let i = 0; i < 420; i++) {
    const a = rng.range(0, TAU), r = Math.pow(rng.next(), 0.6) * 1.5;
    const cx_ = x1 - 1.4 + Math.cos(a) * r * 0.6, cz_ = z + 1.9 + Math.sin(a) * r * 0.7;
    W.inst('coin', lib('coin', () => mergeParts([{ g: cylinder(0.045, 0.009, 8), layer: L.GOLD }])), M(cx_, Y + 0.012 + Math.max(0, 1.5 - r) * 0.14 * rng.next(), cz_, rng.range(0, 6), rng.jitter(0.5), rng.jitter(0.5)), { detail: 2, color: tintRand(rng, 1.25, 0.2), cast: false });
  }
  for (const [dx, dz, ry] of [[-1.5, -2.5, 0.2], [-3.0, -2.7, -0.15], [-1.2, 2.7, 1.5]]) {
    W.add(chamferBox(1.15, 0.6, 0.7, 0.07), M(x1 + dx, Y + 0.31, z + dz, ry), { layer: L.WOOD, group: 'treasury' });
    W.add(cylinder(0.35, 1.15, 12), M(x1 + dx - Math.cos(ry) * 0.575, Y + 0.58, z + dz + Math.sin(ry) * 0.575, ry, 0, -PI / 2), { layer: L.WOOD, group: 'treasury' });
    for (const k of [-0.36, 0.36]) W.add(new THREE.TorusGeometry(0.36, 0.028, 5, 18), M(x1 + dx + Math.cos(ry) * k, Y + 0.58, z + dz - Math.sin(ry) * k, ry + PI / 2), { layer: L.IRON, group: 'treasury' });
    W.box(x1 + dx, Y + 0.45, z + dz, 0.62, 0.45, 0.4, ry, 'wood');
  }
  banner(W, new Frame(x1 - 0.2, -6.6, z, -PI / 2), { w: 2.2, h: 3.2, design: 3, amp: 0.03 });
  W.inst('sword', swordGeo(), M(x1 - 2.3, Y + 1.35, z - 1.5, 0.5, PI, 0.12, 1.4), { detail: 1, color: [1.6, 1.4, 0.9] });
  rubblePile(W, x1 - 2.3, Y, z - 1.5, 0.55, 12, { rng, size: 0.45 });
  skeleton(W, x0 + 1.0, Y + 0.02, z - 2.2, 1.2, 2, true);
  candleCluster(W, x1 - 1.1, Y + 0.82, z - 0.55, { count: 6, radius: 0.16, interior: tid, intensity: 4.4, lightRadius: 8, shadow: true });
}

// ------------------------------------------------------------ the Weeping Aqueduct
function buildAqueduct(W) {
  const rng = new RNG(2929);
  const Z = -126, TOP = 16.2;
  const span = 13.2;
  const arcade = (x0, x1, base, o = {}) => {
    const len = x1 - x0, mid = (x0 + x1) / 2;
    const clear = len - (o.pierW ?? 3.0);
    // lower tier: one tall arch
    const sh = (yLo, yHi, springY, archRise, w, xc) => {
      const a = archPts(w, archRise, 14);
      const s = new THREE.Shape();
      s.moveTo(-w / 2, yLo); s.lineTo(-w / 2 - 0.02, yHi); s.lineTo(w / 2 + 0.02, yHi); s.lineTo(w / 2, yLo);
      for (let i = a.length - 1; i >= 0; i--) s.lineTo(a[i].x, springY + a[i].y);
      return s;
    };
    const lowRise = Math.min(clear * 0.52, 7.1);
    const g = new THREE.ExtrudeGeometry(sh(2.0, 9.6, 2.0, lowRise, clear), { depth: 4.0, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -2.0);
    W.add(g, M(mid, 0, Z), { layer: L.BLOCKS, group: 'aqueduct' });
    for (const face of [1, -1]) archMold(W, new Frame(mid, 0, Z, 0), { x: 0, y: 2.0, w: clear + 0.1, jamb: 0, rise: lowRise, z: face * 2.0, face, width: 0.5, proj: 0.24, jambs: false });
    // upper tier: three little ones
    const uw = len / 3;
    for (let k = 0; k < 3; k++) {
      if (o.ruinTop && k === 1) continue;
      const g2 = new THREE.ExtrudeGeometry(sh(11.4, 15.2, 11.4, (uw - 1.0) * 0.62, uw - 1.0), { depth: 3.0, bevelEnabled: false, curveSegments: 1 });
      g2.translate(0, 0, -1.5);
      W.add(g2, M(x0 + uw * (k + 0.5), 0, Z), { layer: L.ASHLAR, group: 'aqueduct' });
      for (const face of [1, -1]) archMold(W, new Frame(x0 + uw * (k + 0.5), 0, Z, 0), { x: 0, y: 11.4, w: uw - 0.95, jamb: 0, rise: (uw - 1.0) * 0.62, z: face * 1.5, face, width: 0.24, proj: 0.16, jambs: false, detail: 1 });
    }
    for (let k = 0; k <= 3; k++) W.add(chamferBox(1.05, 1.85, 3.05, 0.1), M(x0 + uw * k, 10.5, Z), { layer: L.ASHLAR, group: 'aqueduct' });
    W.add(chamferBox(len + 0.1, 0.5, 4.5, 0.12), M(mid, 9.75, Z), { layer: L.DRESSED, group: 'aqueduct' });
    W.add(chamferBox(len + 0.1, 0.55, 3.7, 0.12), M(mid, 15.45, Z), { layer: L.DRESSED, group: 'aqueduct' });
    // the channel
    W.add(box(len + 0.05, 0.55, 3.5, 0.03), M(mid, TOP - 0.3, Z), { layer: L.BLOCKS, group: 'aqueduct' });
    for (const s of [-1, 1]) {
      for (let x = x0; x < x1 - 0.01; x += 2.2) {
        const w = Math.min(2.2, x1 - x);
        const broken = rng.chance(0.1);
        const h = broken ? rng.range(0.3, 0.75) : 1.25;
        W.add(chamferBox(w + 0.02, h, 0.42, 0.06, 0.02, rng), M(x + w / 2, TOP + h / 2 - 0.05, Z + s * 1.52), { layer: L.ASHLAR, group: 'aqueduct' });
        if (!broken) W.add(chamferBox(w - 0.03, 0.16, 0.6, 0.06), M(x + w / 2, TOP + 1.26, Z + s * 1.52), { layer: L.DRESSED, group: 'aqueduct', detail: 1 });
      }
      if (rng.chance(0.55)) ivy(W, new Frame(mid + rng.jitter(3), rng.range(9.8, 11), Z + s * 2.03, s > 0 ? 0 : PI), { w: 4, h: 5.2, vines: 6, leaves: 150, rng });
    }
    corbelRow(W, V3(x0, 15.2, Z + 1.75), V3(x1, 15.2, Z + 1.75), V3(0, 0, 1), { spacing: 1.1, proj: 0.34, height: 0.5, rng });
    corbelRow(W, V3(x0, 15.2, Z - 1.75), V3(x1, 15.2, Z - 1.75), V3(0, 0, -1), { spacing: 1.1, proj: 0.34, height: 0.5, rng });
    if (o.walk !== false) {
      W.box(mid, TOP - 0.3, Z, len / 2 + 0.05, 0.3, 1.5, 0, 'water');
      for (const s of [-1, 1]) W.box(mid, TOP + 0.75, Z + s * 1.52, len / 2 + 0.05, 0.75, 0.22, 0, 'stone');
      W.add(new THREE.PlaneGeometry(len + 0.1, 2.64), M(mid, TOP + 0.2, Z, 0, -PI / 2), { material: W.channelWater, cast: false, group: 'water' });
    }
  };
  const pier = (x, base, depth = 5.0, width = 3.0) => {
    const bottom = base;
    W.add(taperBlock(width, depth, width + Math.max(0, -bottom) * 0.025, depth + Math.max(0, -bottom) * 0.05, 9.6 - bottom), M(x, bottom, Z), { layer: L.BLOCKS, group: 'aqueduct' });
    for (const y of [2.0, bottom < -20 ? -22 : 0.4]) W.add(chamferBox(width + 0.5, 0.5, depth + 0.5, 0.12), M(x, y, Z), { layer: L.DRESSED, group: 'aqueduct' });
    W.add(chamferBox(1.7, 5.9, 3.6, 0.1), M(x, 12.6, Z), { layer: L.ASHLAR, group: 'aqueduct' });
    for (const s of [-1, 1]) pinnacle(W, new Frame(x, TOP + 1.25, Z + s * 1.75, 0), { s: 0.42, h: 2.2, detail: 1, rng });
    if (base > -1) W.box(x, 4.8, Z, 1.5, 4.8, depth / 2, 0, 'stone');
  };
  // the walkable run from the water tower out over the abyss
  let x = -91;
  for (let i = 0; i < 8; i++) {
    const x1 = x - span;
    arcade(x1, x, 0, { ruinTop: false });
    pier(x1, x1 < -140 ? -150 : 0);
    x = x1;
  }
  pier(-91, 0);
  const endX = x;
  W.aqueductEnd = V3(endX, TOP, Z);
  // the break: jagged teeth of masonry, and the water leaping out
  for (let k = 0; k < 40; k++) W.inst('block' + (k % 3), blockGeo(k % 3), M(endX - rng.next() * 2.2, rng.range(9.6, TOP - 0.2) - rng.next() * 1.4, Z + rng.sign() * rng.range(1.25, 2.1), rng.range(0, 3), rng.jitter(0.5), rng.jitter(0.5), rng.range(0.5, 1.5), rng.range(0.35, 0.7), rng.range(0.4, 1.0)), { layer: L.BLOCKS, color: tintRand(rng, 0.95, 0.2), detail: 0 });
  chainRun(W, V3(endX + 0.4, TOP + 1.2, Z - 1.4), V3(endX + 0.4, TOP + 1.2, Z + 1.4), { size: 0.18, sag: 0.1 });
  W.box(endX + 0.35, TOP + 0.75, Z, 0.16, 0.75, 1.5, 0, 'stone');
  W.waterfalls.push({ top: V3(endX - 0.2, TOP + 0.1, Z), bottom: -150, width: 2.5, depth: 0.8, drift: V3(-13, 0, 0), strength: 1.0, mist: true });
  // broken spans striding away toward the western crag
  {
    const bays = 15, step = span * 1.62;
    // how high each pier still stands: null is whole, a number is the height of the stump
    // two real collapses; everywhere else the run is unbroken, so it reads as a viaduct and not as posts
    const stumps = { 5: -30, 11: -46 };
    const px = (i) => endX - 21 - i * step;
    const stands = (i, y) => stumps[i] === undefined || stumps[i] > y;
    for (let i = 0; i <= bays; i++) {
      const x = px(i);
      if (stumps[i] === undefined) {
        if (i < 2) pier(x, -190, 5.8, 4.6);
        else {
          W.add(taperBlock(4.8, 5.6, 4.8 + 190 * 0.024, 5.6 + 190 * 0.045, 205.2), M(x, -190, Z), { layer: L.BLOCKS, group: 'aqueduct' });
          for (const y of [-24, -4]) W.add(chamferBox(5.5, 0.8, 6.4 - y * 0.04, 0.16), M(x, y, Z), { layer: L.DRESSED, group: 'aqueduct' });
        }
        continue;
      }
      const top = stumps[i];
      W.add(taperBlock(4.6, 5.8, 4.6 + (190 + top) * 0.024, 5.8 + (190 + top) * 0.045, top + 190), M(x, -190, Z), { layer: L.BLOCKS, group: 'aqueduct' });
      for (let k = 0; k < 11; k++) W.inst('block' + (k % 3), blockGeo(k % 3), M(x + rng.jitter(1.3), top + rng.range(-0.4, 1.9) * (k < 6 ? 1 : 0.3), Z + rng.jitter(2.1), rng.range(0, 3), rng.jitter(0.5), rng.jitter(0.5), rng.range(0.8, 2.4), rng.range(0.6, 2.2), rng.range(0.8, 2.0)), { layer: L.BLOCKS, color: tintRand(rng, 0.95, 0.2), detail: 0 });
    }
    // two storeys of great arches below the water channel
    const tier = (x0, x1, spring) => {
      const w = x1 - x0 - 4.5, rise = w * 0.56, yTop = spring + rise + 5.4;
      const curve = archPts(w, rise, 14);
      const s = new THREE.Shape();
      s.moveTo(-w / 2, spring); s.lineTo(-w / 2 - 0.02, yTop); s.lineTo(w / 2 + 0.02, yTop); s.lineTo(w / 2, spring);
      for (let k = curve.length - 1; k >= 0; k--) s.lineTo(curve[k].x, spring + curve[k].y);
      const g = new THREE.ExtrudeGeometry(s, { depth: 4.4, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -2.2);
      W.add(g, M((x0 + x1) / 2, 0, Z), { layer: L.BLOCKS, group: 'aqueduct' });
      W.add(chamferBox(x1 - x0 + 0.1, 0.7, 4.6, 0.14), M((x0 + x1) / 2, yTop + 0.25, Z), { layer: L.DRESSED, group: 'aqueduct' });
    };
    for (let i = 0; i < bays; i++) {
      const hi = px(i), lo = px(i + 1);
      for (const spring of [-62, -34]) if (stands(i, spring + 12) && stands(i + 1, spring + 12)) tier(lo, hi, spring);
      const whole = stumps[i] === undefined && stumps[i + 1] === undefined;
      if (i < 2) { if (whole) arcade(lo, hi, -190, { walk: false, ruinTop: i % 5 === 2, pierW: 4.4 }); continue; }
      if (stands(i, 4) && stands(i + 1, 4)) tier(lo, hi, -6);
      if (!whole) continue;
      // the water channel, with its parapets broken here and there
      const mid = (lo + hi) / 2;
      W.add(box(step + 0.1, 6.2, 3.6, 0.1), M(mid, 10.6, Z), { layer: L.ASHLAR, group: 'aqueduct' });
      for (const face of [1, -1]) {
        for (let k = 0; k < 3; k++) if (rng.chance(0.78)) W.add(chamferBox(step / 3 + 0.04, rng.range(0.6, 1.5), 0.6, 0.08), M(lo + (k + 0.5) * (step / 3), 14.3, Z + face * 1.6), { layer: L.ASHLAR, group: 'aqueduct' });
        archMold(W, new Frame(mid, 0, Z, 0), { x: 0, y: -6, w: step - 4.4, jamb: 0, rise: (step - 4.5) * 0.56, z: face * 2.2, face, width: 0.6, proj: 0.3, jambs: false });
      }
    }
  }
  // ----- the water tower and the stair around it
  const tx = -84.5;
  roundTower(W, new Frame(tx, 0, Z, 0), { r: 3.35, h: 15.7, roofH: 0, sides: 20, machic: false, crown: false, windows: true, slits: [5, 10.5], lit: 0.2, collide: false, rng });
  W.cyl(tx, Z, 3.5, -1, TOP - 0.05, 'stone');
  W.add(lathe([[0.001, 0], [3.7, 0], [3.7, 0.3], [0.001, 0.3]], 20), M(tx, TOP - 0.34, Z), { layer: L.FLAG });
  spiralStair(W, { x: tx, z: Z, r0: 3.45, r1: 5.5, y0: 0, y1: TOP, pitch: 11.2, a0: PI - ((TOP / 11.2) % 1) * TAU, dir: 1, rail: true });
  // a pavilion over the basin at the top
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.35;
    if (Math.abs(Math.atan2(Math.sin(a - PI), Math.cos(a - PI))) < 0.6) continue;
    column(W, new Frame(tx + Math.cos(a) * 3.0, TOP, Z + Math.sin(a) * 3.0, 0), { h: 3.4, r: 0.2, shafts: 0, collide: false });
    W.cyl(tx + Math.cos(a) * 3.0, Z + Math.sin(a) * 3.0, 0.34, TOP, TOP + 3.4, 'stone');
  }
  W.add(lathe([[3.25, 3.4], [3.6, 3.55], [3.6, 3.85], [3.1, 4.0]], 24), M(tx, TOP, Z), { layer: L.DRESSED });
  coneRoof(W, new Frame(tx, TOP + 4.0, Z, 0), { r: 3.35, h: 6.4, sides: 20, damage: 0.45, rng });
  W.box((tx - 5.2 - 91.5) / 2, TOP - 0.3, Z, (tx - 5.2 + 91.5) / 2, 0.3, 1.5, 0, 'stone');
  W.add(box(3.6, 0.55, 3.3, 0.04), M((tx - 3.2 - 91) / 2 - 0.1, TOP - 0.33, Z), { layer: L.FLAG });
  brazier(W, endX + 2.6, TOP + 0.2, Z - 0.75, { lit: false, intensity: 22, scale: 0.7, tag: 'aqueduct-brazier' });
  W.perches.push(V3(-120, TOP + 1.42, Z + 1.52), V3(-139, TOP + 1.42, Z - 1.52), V3(-160, TOP + 1.42, Z + 1.52));
  W.minimap.walls.push([-84, Z, endX, Z, 3.4]);
  W.minimap.towers.push([tx, Z, 4.5]);
}
