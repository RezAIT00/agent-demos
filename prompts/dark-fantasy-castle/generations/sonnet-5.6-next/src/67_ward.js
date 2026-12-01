// ---------------------------------------------------------------- the Sootmarket Ward
function timber(W, f, a, b, t = 0.16, detail = 1) {
  W.add(box(t, 1, t * 0.8, t * 0.14), new THREE.Matrix4().multiplyMatrices(f.m, MAlong(a, b)), { layer: L.WOOD, tint: [0.42, 0.34, 0.27], detail, group: 'house' });
}

// a house window: wooden frame set into the wall, cross mullions, sometimes a hanging shutter
function houseWindow(W, f, x, y, w, h, z, o) {
  const rng = o.rng;
  const wood = { layer: L.WOOD, tint: [0.4, 0.31, 0.24], detail: 1, group: 'house' };
  W.add(box(w + 0.24, 0.12, 0.3, 0.025), f.mat(x, y - 0.06, z), wood);
  W.add(box(w + 0.28, 0.14, 0.26, 0.025), f.mat(x, y + h + 0.06, z), wood);
  for (const s of [-1, 1]) W.add(box(0.11, h, 0.26, 0.022), f.mat(x + s * (w / 2 + 0.05), y + h / 2, z), wood);
  W.add(box(0.06, h, 0.08, 0.012), f.mat(x, y + h / 2, z - 0.04), { ...wood, detail: 2 });
  W.add(box(w, 0.06, 0.08, 0.012), f.mat(x, y + h * 0.55, z - 0.04), { ...wood, detail: 2 });
  const pane = new THREE.PlaneGeometry(w, h);
  if (o.glow) W.add(pane, f.mat(x, y + h / 2, z - 0.12), { material: W.windowGlow, detail: 0, cast: false, group: 'houseglow', tint: [0.75, 0.75, 0.75] });
  else W.add(pane, f.mat(x, y + h / 2, z - 0.12), { layer: L.IRON, tint: [0.025, 0.028, 0.035], detail: 1, cast: false, group: 'house' });
  if (rng.chance(0.55)) {
    const s = rng.sign();
    const hang = rng.chance(0.35);
    for (let i = 0; i < 3; i++) W.add(box(w * 0.16, h * 0.96, 0.05, 0.012), f.mat(x + s * (w * 0.62 + 0.12 + i * w * 0.17) - (hang ? s * 0.08 : 0), y + h / 2 - (hang ? 0.2 : 0), z + 0.12, hang ? rng.jitter(0.3) : s * rng.jitter(0.1), 0, hang ? s * 0.3 : rng.jitter(0.03)), { ...wood, tint: [0.36, 0.3, 0.26] });
  }
}

// o: {w, d, floors, roof: damage 0..1, ruin: 0 whole / 1 gutted, door: x offset, open, seed}
function house(W, x, z, yaw, o) {
  const f = new Frame(x, 0, z, yaw);
  const rng = new RNG(o.seed);
  const { w = 7, d = 8, ruin = 0 } = o;
  const g = 3.25, up = o.floors === 1 ? 0 : 2.9, jet = up ? 0.42 : 0;
  const t = 0.42;
  const doorX = o.door ?? rng.pick([-1, 1]) * (w / 2 - 1.35);
  const doorW = 1.35, doorJ = 1.95, doorR = 0.72;
  const winX = doorX > 0 ? -w / 2 + 1.7 : w / 2 - 1.7;
  const jagTop = (width, hh, amount) => {
    if (amount <= 0) return null;
    const pts = [];
    const n = Math.max(4, Math.round(width / 0.8));
    for (let i = n; i >= 0; i--) {
      const px = -width / 2 + (i / n) * width;
      const k = sat(fbm3(px * 0.55 + o.seed, amount * 3, 0.4, 3) * 1.7 + 0.5);
      pts.push([px, Math.max(0.5, hh * (1 - amount * k) + rng.jitter(0.14))]);
    }
    return pts;
  };
  const groundWall = (frame, width, openings, amount) => wallSeg(W, frame, { w: width, h: g, t, openings, layer: L.ASHLAR, top: jagTop(width, g, amount), tint: [0.95, 0.93, 0.9] });
  const gut = ruin;
  // ground floor in stone
  const frontOpen = [{ x: doorX, y: 0, w: doorW, jamb: doorJ, rise: doorR }, { type: 'rect', x: winX, y: 1.05, w: 1.15, h: 1.2 }];
  groundWall(f.at(0, 0, d / 2 - t / 2), w, gut > 0.7 ? [frontOpen[0]] : frontOpen, gut > 0.5 ? gut * 0.55 : 0);
  groundWall(f.at(0, 0, -d / 2 + t / 2, PI), w, [{ type: 'rect', x: 0.8, y: 1.1, w: 0.9, h: 1.1 }], gut * 0.6);
  groundWall(f.at(-w / 2 + t / 2, 0, 0, -PI / 2), d - t * 2, [{ type: 'rect', x: 0.6, y: 1.1, w: 0.9, h: 1.1 }], gut * 0.72);
  groundWall(f.at(w / 2 - t / 2, 0, 0, PI / 2), d - t * 2, [], gut * 0.4);
  archMold(W, f, { x: doorX, y: 0, w: doorW + 0.1, jamb: doorJ, rise: doorR, z: d / 2 + 0.02, width: 0.2, proj: 0.12, detail: 1 });
  if (!(gut > 0.7)) houseWindow(W, f, winX, 1.05, 1.15, 1.2, d / 2 - 0.02, { rng, glow: rng.chance(o.lit ?? 0.1) });
  // quoins and a plinth
  for (const [cx, cz] of [[-w / 2, d / 2], [w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2]]) {
    const qh = gut > 0.5 ? g * rng.range(0.35, 0.9) : g;
    for (let y = 0.2; y < qh; y += 0.4) {
      const long = Math.floor(y / 0.4) % 2;
      W.inst('block' + (long ? 1 : 2), blockGeo(long ? 1 : 2), f.mat(cx - Math.sign(cx) * (long ? 0.24 : 0.1), y, cz - Math.sign(cz) * (long ? 0.1 : 0.24), 0, 0, 0, long ? 0.62 : 0.34, 0.36, long ? 0.34 : 0.62), { layer: L.BLOCKS, color: tintRand(rng, 1.06, 0.18), detail: 1 });
    }
  }
  // upper storey: jettied plaster in a timber frame
  if (up && gut < 0.75) {
    const y0 = g, hw = w / 2 + jet * 0.35, front = d / 2 + jet;
    for (let jx = -w / 2 + 0.35; jx <= w / 2 - 0.3; jx += 0.72) W.add(box(0.2, 0.22, jet + 0.55, 0.035), f.mat(jx, y0 - 0.02, d / 2 + jet / 2 - 0.15), { layer: L.WOOD, tint: [0.4, 0.32, 0.25], detail: 1, group: 'house' });
    const faces = [
      { fr: f.at(0, y0, front - 0.12), width: hw * 2, gut: gut * 0.8, wins: [-w * 0.24, w * 0.24] },
      { fr: f.at(0, y0, -d / 2 + 0.12, PI), width: hw * 2, gut: gut, wins: [0] },
      { fr: f.at(-hw + 0.12, y0, jet / 2, -PI / 2), width: d + jet - 0.2, gut: gut * 1.1, wins: gut > 0.3 ? [] : [d * 0.2] },
      { fr: f.at(hw - 0.12, y0, jet / 2, PI / 2), width: d + jet - 0.2, gut: gut * 0.5, wins: [-d * 0.18] },
    ];
    for (const face of faces) {
      const top = jagTop(face.width, up, face.gut > 0.18 ? face.gut : 0);
      wallSeg(W, face.fr, { w: face.width, h: up, t: 0.22, openings: face.wins.map((wx) => ({ type: 'rect', x: wx, y: 0.85, w: 0.95, h: 1.15 })), layer: L.PLASTER, top, collide: false, tint: tintRand(rng, 1, 0.14) });
      const topAt = (px) => { if (!top) return up; let best = top[0]; for (const p of top) if (Math.abs(p[0] - px) < Math.abs(best[0] - px)) best = p; return best[1]; };
      const n = Math.max(2, Math.round(face.width / 1.35));
      timber(W, face.fr, V3(-face.width / 2, 0.1, 0.12), V3(face.width / 2, 0.1, 0.12), 0.2);
      if (!top) timber(W, face.fr, V3(-face.width / 2, up - 0.08, 0.12), V3(face.width / 2, up - 0.08, 0.12), 0.2);
      for (let i = 0; i <= n; i++) {
        const px = -face.width / 2 + (i / n) * face.width;
        timber(W, face.fr, V3(px, 0, 0.115), V3(px, topAt(px) + rng.range(-0.1, face.gut > 0.18 ? 0.55 : 0.0), 0.115), i === 0 || i === n ? 0.22 : 0.14);
        if (i < n && rng.chance(0.55) && !face.wins.some((wx) => Math.abs(wx - (px + face.width / n / 2)) < 0.8)) {
          const flip = rng.chance(0.5);
          timber(W, face.fr, V3(px + (flip ? face.width / n : 0), 0.15, 0.11), V3(px + (flip ? 0 : face.width / n), Math.min(topAt(px), up) * 0.92, 0.11), 0.12, 2);
        }
      }
      for (const wx of face.wins) if (topAt(wx) > up * 0.8) houseWindow(W, face.fr, wx, 0.85, 0.95, 1.15, 0.14, { rng, glow: rng.chance(o.lit ?? 0.1) });
    }
    W.add(box(w - 0.3, 0.14, d - 0.3, 0.02), f.mat(0, g - 0.1, 0), { layer: L.WOOD, tint: [0.35, 0.28, 0.22], detail: 1, group: 'house' });
  }
  // roof
  const eaves = g + (up && gut < 0.75 ? up : 0);
  const rise = (w / 2) * rng.range(1.0, 1.25);
  if (gut < 0.5) {
    gableRoof(W, f.at(0, eaves, jet / 2), { w: w + jet * 0.7, d: d + jet + 0.5, rise, damage: o.roof ?? 0.2, rng });
    for (const s of [1, -1]) {
      const gz = s > 0 ? d / 2 + jet - 0.12 : -d / 2 + 0.12;
      const gf = f.at(0, eaves, gz, s > 0 ? 0 : PI);
      if (!(s < 0 && (o.roof ?? 0.2) > 0.55)) {
        W.add(wallGeo(w + jet * 0.7, 0, 0.2, [{ type: 'rect', x: 0, y: rise * 0.2, w: 0.7, h: 0.8 }], { top: [[0, rise - 0.12]] }), gf.m, { layer: L.PLASTER, group: 'house' });
        houseWindow(W, gf, 0, rise * 0.2, 0.7, 0.8, 0.12, { rng, glow: rng.chance((o.lit ?? 0.1) * 0.6) });
        timber(W, gf, V3(-(w + jet * 0.7) / 2, 0.05, 0.12), V3(0, rise - 0.1, 0.12), 0.18);
        timber(W, gf, V3((w + jet * 0.7) / 2, 0.05, 0.12), V3(0, rise - 0.1, 0.12), 0.18);
        timber(W, gf, V3(-w * 0.26, rise * 0.48, 0.115), V3(w * 0.26, rise * 0.48, 0.115), 0.14);
        timber(W, gf, V3(0, rise * 0.5, 0.115), V3(0, rise - 0.15, 0.115), 0.14);
      }
    }
    W.perches.push(f.pt(rng.jitter(0.1), eaves + rise + 0.14, rng.jitter(d * 0.4)), f.pt(rng.jitter(0.1), eaves + rise + 0.14, rng.jitter(d * 0.4)));
  } else {
    // collapsed: charred rafters standing and fallen
    for (let i = 0; i < 9; i++) {
      const zz = rng.jitter(d / 2 - 0.4);
      const fallen = rng.chance(0.6);
      const a = fallen ? V3(rng.jitter(w / 2 - 0.5), rng.range(0.2, 1.2), zz) : V3(rng.sign() * (w / 2 - 0.2), g * (1 - gut * 0.4), zz);
      const b = fallen ? V3(rng.jitter(w / 2), rng.range(1.0, g + 1.5), zz + rng.jitter(2.0)) : V3(rng.jitter(1.0), g + rng.range(1.2, 3.2), zz + rng.jitter(0.8));
      W.add(box(0.2, 1, 0.22, 0.03), new THREE.Matrix4().multiplyMatrices(f.m, MAlong(a, b)), { layer: L.WOOD, tint: [0.13, 0.1, 0.085], group: 'house' });
    }
    const p = f.pt(rng.jitter(w * 0.2), 0, rng.jitter(d * 0.2));
    rubblePile(W, p.x, 0, p.z, Math.min(w, d) * 0.36, 70, { rng, size: 0.62, heap: 1.1 });
    W.cyl(p.x, p.z, Math.min(w, d) * 0.2, 0, 0.8, 'gravel');
  }
  // chimney
  if (rng.chance(0.75)) {
    const cx = rng.sign() * (w / 2 - 0.7), cz = -d / 2 + 1.2;
    const top = gut < 0.5 ? eaves + rise * 0.95 + 0.9 : eaves + rng.range(0.6, 2.4);
    W.add(chamferBox(0.85, top, 0.75, 0.07, 0.025, rng), f.mat(cx, top / 2, cz, 0, 0, rng.jitter(0.025)), { layer: L.ASHLAR, group: 'house' });
    W.add(chamferBox(1.04, 0.2, 0.94, 0.06), f.mat(cx, top + 0.05, cz), { layer: L.DRESSED, group: 'house', detail: 1 });
    for (const s of [-0.2, 0.2]) W.add(cylinder(0.12, 0.42, 7), f.mat(cx + s, top + 0.12, cz), { layer: L.PLASTER, tint: [0.34, 0.16, 0.1], group: 'house', detail: 1 });
  }
  // threshold, debris, growth
  W.add(chamferBox(doorW + 0.6, 0.12, 0.55, 0.04), f.mat(doorX, 0.05, d / 2 + 0.24), { layer: L.DRESSED, detail: 1, group: 'house' });
  const dbg = f.pt(rng.jitter(w * 0.4), 0, -d / 2 - 0.6);
  rubblePile(W, dbg.x, 0, dbg.z, 1.1, 14 + Math.floor(gut * 30), { rng, size: 0.4 });
  if (rng.chance(0.5)) ivy(W, f.at(-w / 2 - 0.02, 0, rng.jitter(d * 0.25), -PI / 2), { w: 3.2, h: rng.range(2.5, 5), vines: 5, leaves: 110, rng });
  if (rng.chance(0.6)) grassTufts(W, f.wx(0, d / 2 + 0.3), 0, f.wz(0, d / 2 + 0.3), 2.5, 2.5, 14, { rng, scale: 0.7 });
  W.minimap.buildings.push({ x, z, w, d, yaw, ruin: gut });
  return { f, doorX, d, w };
}

function buildHouses(W) {
  // [x, z, yaw (front faces +Z), options]
  const list = [
    [-13.5, 82, PI / 2, { w: 7, d: 8, roof: 0.2, seed: 11 }],
    [14, 80.5, -PI / 2, { w: 7.5, d: 8.5, roof: 0.55, ruin: 0.25, seed: 12 }],
    [-14.5, 71, PI / 2, { w: 6.5, d: 8, ruin: 0.8, seed: 13 }],
    [15.5, 70, -PI / 2, { w: 6.5, d: 7.5, roof: 0.1, seed: 14, lit: 0.35 }],
    [-29, 77, PI * 0.44, { w: 8, d: 9, roof: 0.4, seed: 15 }],
    [31, 76, -PI * 0.42, { w: 8, d: 7.5, ruin: 0.65, seed: 16 }],
    [-27.5, 61, PI / 2 + 0.14, { w: 7, d: 8.5, roof: 0.25, seed: 17 }],
    [46.5, 66.5, -PI * 0.6, { w: 7, d: 8, roof: 0.35, seed: 18 }],
    [29, 64, -PI / 2 - 0.1, { w: 6.5, d: 7, ruin: 0.9, floors: 1, seed: 19 }],
    [-45, 68, PI * 0.38, { w: 8, d: 9, ruin: 0.55, seed: 20 }],
    [-46, 52, PI * 0.58, { w: 7, d: 8, roof: 0.3, seed: 21 }],
    [-33.5, 39, PI * 0.72, { w: 6.5, d: 7.5, roof: 0.6, ruin: 0.3, seed: 22 }],
    [62, 56, -PI * 0.55, { w: 7.5, d: 8, ruin: 0.5, seed: 23 }],
    [21.5, 29.5, -PI * 0.34, { w: 6.4, d: 7, roof: 0.2, seed: 24, floors: 1 }],
    [15.5, 8, -PI * 0.5 + 0.55, { w: 6.8, d: 7.6, roof: 0.5, ruin: 0.2, seed: 25 }],
    [24, -12, -PI * 0.38, { w: 7.2, d: 8.2, ruin: 0.75, seed: 26 }],
    [60, 71, PI, { w: 7, d: 7, roof: 0.45, seed: 27 }],
    [-62, 62, PI * 0.45, { w: 7.4, d: 8, roof: 0.2, seed: 28 }],
    [27, -34, -PI * 0.3, { w: 8, d: 9, roof: 0.35, seed: 29 }],
    [45, -30, -PI * 0.52, { w: 7, d: 8, ruin: 0.6, seed: 30 }],
    [96, 40, -PI * 0.62, { w: 7.5, d: 8, roof: 0.3, seed: 31 }],
    [92, 62, -PI * 0.75, { w: 6.5, d: 7, ruin: 0.45, seed: 32 }],
    [-80, 56, PI * 0.35, { w: 7, d: 8, ruin: 0.35, roof: 0.4, seed: 33 }],
  ];
  const doors = [];
  for (const [x, z, yaw, o] of list) {
    const h = house(W, x, z, yaw, o);
    doors.push(h);
  }
  // two houses whose doors still swing
  for (const [idx, id] of [[0, 'house-door-a'], [3, 'house-door-b'], [10, 'house-door-c']]) {
    const { f, doorX, d } = doors[idx];
    const hinge = f.pt(doorX - 0.66, 0, d / 2 - 0.25);
    makeDoor(W, id, { leaves: [{ x: hinge.x, z: hinge.z, yaw: f.yaw, w: 1.32, h: 2.66, rise: 0.72, span: 1.32, open: 1.9 }], label: 'the door', center: f.pt(doorX, 1.3, d / 2) });
    W.interior(f.wx(0, 0), 1.6, f.wz(0, 0), doors[idx].w / 2 - 0.35, 1.7, d / 2 - 0.35, f.yaw, { sky: 0.22, haze: 0.002, warm: 0.6, name: 'house', reverb: 'small' });
    candleCluster(W, f.wx(-doorX * 0.6, -1.2), 0.9, f.wz(-doorX * 0.6, -1.2), { count: 3, radius: 0.1, intensity: 2.6, lightRadius: 5, lit: idx !== 10 });
    W.add(box(1.4, 0.1, 0.8, 0.02), f.mat(-doorX * 0.6, 0.86, -1.2), { layer: L.WOOD, detail: 2 });
    W.add(box(0.12, 0.86, 0.12, 0.02), f.mat(-doorX * 0.6, 0.43, -1.2), { layer: L.WOOD, detail: 2 });
    skeleton(W, f.wx(0.5, 0.6), 0.03, f.wz(0.5, 0.6), f.yaw + 2.2, 1, false);
  }
  // the others are shut or boarded
  doors.forEach((h, i) => {
    if (i === 0 || i === 3 || i === 10 || i === 6) return;
    const o = list[i][3];
    if ((o.ruin ?? 0) > 0.5) return;
    const hinge = h.f.pt(h.doorX - 0.66, 0, h.d / 2 - 0.26);
    W.add(doorLeafGeo(1.32, 2.66, { rise: 0.72, span: 1.32, seed: i }), M(hinge.x, 0, hinge.z, h.f.yaw), { keepMat: true, detail: 1, group: 'house' });
    W.fbox(h.f, h.doorX, 1.35, h.d / 2 - 0.26, 0.68, 1.35, 0.14, 'wood');
  });
  buildBarricadedDoor(W, doors[6]);
}

// something is still in this house
function buildBarricadedDoor(W, h) {
  const rng = new RNG(666);
  const { f, doorX, d } = h;
  const z = d / 2;
  // the door itself, which shudders when struck from inside
  const holder = new THREE.Group();
  const hp = f.pt(doorX - 0.66, 0, z - 0.2);
  holder.position.copy(hp); holder.rotation.y = f.yaw;
  W.scene.add(holder);
  const leaf = doorLeafGeo(1.32, 2.66, { rise: 0.72, span: 1.32, seed: 66, tone: 0.5 });
  const mesh = movingMesh(W, leaf, holder);
  W.fbox(f, doorX, 1.35, z - 0.2, 0.68, 1.35, 0.16, 'wood');
  // planks nailed across, from outside
  const planks = [];
  for (const [y, tilt] of [[0.55, 0.1], [1.15, -0.2], [1.62, 0.07], [2.1, -0.05]]) {
    W.add(box(2.05, 0.2, 0.08, 0.02), f.mat(doorX + rng.jitter(0.08), y, z + 0.06, 0, 0, tilt), { layer: L.WOOD, tint: tintRand(rng, 0.85, 0.2), group: 'barricade' });
    for (const s of [-0.85, 0.85]) W.add(new THREE.SphereGeometry(0.035, 6, 4), f.mat(doorX + s, y + s * tilt, z + 0.11), { layer: L.IRON, detail: 2 });
  }
  // furniture heaped against it
  W.add(box(1.7, 0.1, 0.95, 0.025), f.mat(doorX - 0.5, 0.62, z + 0.75, 0.2, 0.0, 1.15), { layer: L.WOOD, group: 'barricade' });
  barrel(W, f.wx(doorX + 0.9, z + 0.7), 0, f.wz(doorX + 0.9, z + 0.7));
  crate(W, f.wx(doorX + 0.3, z + 1.05), 0, f.wz(doorX + 0.3, z + 1.05));
  crate(W, f.wx(doorX + 0.55, z + 0.75), 0.86, f.wz(doorX + 0.55, z + 0.75), { scale: 0.7, collide: false, rx: 0.3 });
  for (let i = 0; i < 7; i++) timber(W, f, V3(doorX + rng.jitter(1.6), 0.05, z + rng.range(0.4, 1.7)), V3(doorX + rng.jitter(0.9), rng.range(0.5, 1.9), z + 0.15), 0.11, 1);
  chainRun(W, f.pt(doorX - 0.95, 1.9, z + 0.14), f.pt(doorX + 0.95, 0.75, z + 0.14), { size: 0.15, sag: 0.08 });
  chainRun(W, f.pt(doorX - 0.95, 0.8, z + 0.15), f.pt(doorX + 0.95, 1.95, z + 0.15), { size: 0.15, sag: 0.08 });
  // claw marks scored into the jamb, from the inside edge outward
  for (let k = 0; k < 4; k++) W.add(box(0.016, 0.7, 0.03, 0.004), f.mat(doorX + 0.86 + k * 0.07, 1.35 - k * 0.04, z + 0.02, 0, 0, 0.42), { layer: L.IRON, tint: [0.04, 0.025, 0.02], detail: 2, cast: false });
  // the light beneath, and two things looking out between the boards
  const under = W.mesh(new THREE.PlaneGeometry(1.25, 0.075), { material: glowMaterial(3.6, 0.55, 0.12, 0.8), matrix: f.mat(doorX, 0.05, z - 0.07), cast: false });
  const eyeMat = glowMaterial(7.0, 1.1, 0.1, 0.1);
  const eyes = new THREE.Group();
  for (const s of [-1, 1]) { const e = W.mesh(new THREE.SphereGeometry(0.022, 8, 6), { parent: eyes, material: eyeMat, cast: false }); e.position.set(s * 0.075, 0, 0); }
  eyes.position.copy(f.pt(doorX + 0.1, 1.86, z - 0.085)); eyes.rotation.y = f.yaw;
  W.scene.add(eyes);
  eyes.visible = false;
  const light = W.light({ kind: 'spirit', pos: f.pt(doorX, 0.22, z + 0.25), color: [1.0, 0.2, 0.05], intensity: 2.4, radius: 4.5, flicker: 0.55, shadow: false });
  W.barricade = { pos: f.pt(doorX, 1.4, z + 0.3), mesh, holder, eyes, under, light, yaw: f.yaw, knockT: -99 };
  interactable(W, { id: 'barricaded-door', pos: f.pt(doorX, 1.4, z + 1.0), radius: 3.4, meshes: [mesh], prompt: () => 'Listen at the barricaded door', use: (game) => { if (game) game.knock(); } });
}
function poseBarricade(W, t) {
  const b = W.barricade;
  if (!b) return;
  const k = t - b.knockT;
  let shake = 0, eyes = false;
  if (k >= 0 && k < 3.4) {
    for (const hit of [0.1, 0.62, 1.05, 2.1]) if (k > hit && k < hit + 0.45) shake += Math.sin((k - hit) * 52) * Math.exp(-(k - hit) * 11) * (hit > 2 ? 0.075 : 0.045);
    eyes = k > 1.5 && k < 3.0 && !(k > 2.2 && k < 2.32);
  }
  b.holder.rotation.y = b.yaw + shake;
  b.holder.updateMatrixWorld(true);
  b.eyes.visible = eyes;
  // something paces behind the door, crossing the light
  const pass = Math.max(0, Math.sin(t * 0.53) - 0.72) * 3.4;
  b.light.power = 1 - sat(pass) * 0.85;
  b.under.visible = pass < 0.55 || Math.sin(t * 9) > 0.4;
}

function buildMarket(W) {
  const rng = new RNG(888);
  // the well
  const wx = -0.5, wz = 52;
  W.add(lathe([[1.75, 0], [1.75, 0.2], [1.45, 0.28], [1.45, 0.92], [1.62, 0.98], [1.62, 1.14], [1.1, 1.14], [1.1, -3], [0.001, -3]], 16, { smooth: false }), M(wx, 0, wz), { layer: L.BLOCKS });
  W.add(new THREE.CircleGeometry(1.1, 20), M(wx, 0.3, wz, 0, -PI / 2), { material: W.stillWater, cast: false, group: 'water' });
  W.cyl(wx, wz, 1.66, 0, 1.14, 'stone');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; W.inst('block0', blockGeo(0), M(wx + Math.cos(a) * 1.52, 1.19, wz + Math.sin(a) * 1.52, -a, 0, 0, 0.34, 0.14, 0.62), { layer: L.DRESSED, color: tintRand(rng, 1, 0.2), detail: 1 }); }
  for (const s of [-1, 1]) W.add(box(0.2, 2.7, 0.2, 0.04), M(wx + s * 1.5, 2.2, wz), { layer: L.WOOD });
  W.add(cylinder(0.13, 3.1, 8), M(wx - 1.55, 2.75, wz, 0, 0, -PI / 2), { layer: L.WOOD });
  gableRoof(W, new Frame(wx, 3.4, wz, PI / 2), { w: 2.2, d: 3.6, rise: 1.0, damage: 0.35, rng });
  chainRun(W, V3(wx + 0.2, 2.62, wz), V3(wx + 0.2, 1.75, wz), { size: 0.1 });
  W.add(lathe([[0.001, 0], [0.22, 0], [0.28, 0.4], [0.24, 0.4], [0.2, 0.05], [0.001, 0.05]], 10), M(wx + 0.2, 1.34, wz), { layer: L.WOOD, detail: 1 });
  W.perches.push(V3(wx - 0.4, 4.46, wz), V3(wx + 0.7, 4.46, wz), V3(wx - 1.52, 1.26, wz + 0.2));
  for (const [x, z, yaw] of [[-9.5, 60, 0.3], [9, 61.5, -0.45], [-10.5, 44, 1.9], [10.5, 45, -1.7], [-3, 66.5, 0.05], [12.5, 54, -PI / 2]]) {
    marketStall(W, x, 0, z, yaw);
    W.perches.push(V3(x + rng.jitter(1), 2.66, z + rng.jitter(0.5)));
  }
  cart(W, 6.2, 0, 41.5, 2.1, { load: true });
  cart(W, -7.5, 0, 54.5, -0.9, { broken: true });
  cart(W, -17.5, 0, 66.5, 1.2, { tipped: true, broken: true });
  for (const [x, z] of [[-13, 50], [-12.2, 50.9], [-13.1, 51.6], [13.8, 40], [14.6, 41], [7.6, 65], [-6, 39.5], [4, 74], [-5.5, 78], [20, 50]]) barrel(W, x, 0, z, { tip: rng.chance(0.25) });
  for (const [x, z] of [[12.8, 39.2], [-14.2, 48.8], [8.4, 64], [-5, 38.8], [5.2, 76], [21, 51]]) crate(W, x, 0, z);
  for (let i = 0; i < 26; i++) { const x = rng.jitter(15), z = 52 + rng.jitter(15); if (Math.hypot(x - wx, z - wz) > 2.4) rubblePile(W, x, 0, z, 0.7, rng.int(3, 8), { rng, size: 0.22, rockLayer: L.PLASTER }); }
  weaponsScatter(W, 2, 0, 71, 6, 7, { spears: 3, shields: 3, swords: 2, arrows: 22, helmets: 2, rng });
  for (const [x, z, yaw, p] of [[-2.8, 57.5, 0.7, 1], [4.6, 47.2, 2.7, 0], [-12.6, 55.5, 1.2, 0], [2.4, 75.4, 3.9, 1]]) skeleton(W, x, 0.02, z, yaw, p, false);
  deadTree(W, 14.6, 0, 63.8, { variant: 3, scale: 1.05 });
  // a gibbet cage that still turns in the wind
  W.add(box(0.28, 5.2, 0.28, 0.05), M(-13.4, 2.6, 63.4), { layer: L.WOOD });
  W.add(box(2.1, 0.22, 0.22, 0.04), M(-12.5, 5.05, 63.4), { layer: L.WOOD });
  W.add(box(0.16, 1.6, 0.16, 0.03), M(-12.9, 4.5, 63.4, 0, 0, -0.75), { layer: L.WOOD });
  W.cyl(-13.4, 63.4, 0.2, 0, 5.2, 'wood');
  {
    const group = new THREE.Group();
    group.position.set(-11.6, 4.95, 63.4);
    W.scene.add(group);
    const parts = chainMatrices(V3(0, 0, 0), V3(0, -0.7, 0), 0.16).map((m) => ({ g: linkGeo(), m, layer: L.IRON, keepMat: true }));
    for (const y of [-0.75, -1.4, -2.05]) parts.push({ g: new THREE.TorusGeometry(0.42, 0.028, 5, 18), m: M(0, y, 0, 0, PI / 2), layer: L.IRON });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; parts.push({ g: box(0.032, 1.32, 0.032, 0.006), m: M(Math.cos(a) * 0.42, -1.4, Math.sin(a) * 0.42), layer: L.IRON }); parts.push({ g: box(0.42, 0.03, 0.03, 0.006), m: sub(M(0, -0.74, 0, a), 0.21, 0.0, 0), layer: L.IRON }); }
    parts.push({ g: statueGeo('skull'), m: M(0.05, -1.95, 0.05, 0.7, 0.3, 0.2), layer: L.BONE });
    W.mesh(mergeParts(parts), { parent: group, maxCascade: 1, noPointShadow: true });
    W.swingers.push(new Swinger(group.position.clone(), group, { amp: 0.09, speed: 1.05, phase: 2.2 }));
  }
  // lamps that someone still tends
  for (const [x, z, yaw, lit] of [[-6.5, 83, 0.6, true], [7.5, 68, -2.2, true], [-11.5, 39, 0.9, true], [8.5, 36.5, -2.4, false], [-9, 25, 0.4, true]]) lanternPost(W, x, 0, z, yaw, { lit, intensity: 15, radius: 13 });
  for (const [x, y, z, yaw] of [[-9.85, 2.9, 82.6, PI / 2], [10.1, 2.9, 69.2, -PI / 2]]) torch(W, new Frame(x, y, z, yaw), { intensity: 17, radius: 12 });
  // perches on open ground
  for (let i = 0; i < 22; i++) { const x = rng.jitter(12), z = 52 + rng.jitter(13); if (Math.hypot(x - wx, z - wz) > 2.6) W.perches.push(V3(x, 0.02, z)); }
}

function buildChapel(W) {
  const rng = new RNG(4040);
  const cx = 39, cz = 45;
  const f = new Frame(cx, 0, cz, -PI / 2 - 0.12); // front faces the square
  f.m = M(cx, -0.05, cz, f.yaw, 0, 0.028);       // it has settled out of true
  const w = 8.4, d = 14, h = 6.4, t = 0.8;
  const door = { x: 0, y: 0, w: 2.0, jamb: 2.5, rise: 1.5 };
  wallSeg(W, f.at(0, 0, d / 2), { w, h, t, openings: [door] });
  const front = new Frame(f.wx(0, d / 2), 0, f.wz(0, d / 2), f.yaw);
  for (let i = 0; i < 3; i++) archMold(W, front, { x: 0, y: 0, w: 2.1 + i * 0.46, jamb: 2.5, rise: 1.5 + i * 0.24, z: t / 2 + i * 0.07, width: 0.22, proj: 0.16 });
  gableWall(W, new Frame(front.x, h, front.z, f.yaw), { w, h: 5.6, t, openings: [{ type: 'circle', x: 0, y: 1.9, r: 0.95 }], cross: false });
  roseWindow(W, new Frame(front.x, h, front.z, f.yaw), { y: 1.9, r: 0.95, t, broken: 0.55, seed: 11 });
  const backF = f.at(0, 0, -d / 2, PI);
  wallSeg(W, backF, { w, h, t, openings: [{ x: 0, y: 1.6, w: 2.4, jamb: 2.6, rise: 1.6 }] });
  windowUnit(W, backF, { x: 0, y: 1.6, w: 2.4, jamb: 2.6, rise: 1.6, t, lights: 2, broken: 0.5, seed: 12 });
  gableWall(W, new Frame(backF.x, h, backF.z, backF.yaw), { w, h: 5.6, t, cross: true });
  for (const s of [-1, 1]) {
    const side = f.at(s * (w / 2), 0, 0, s * PI / 2);
    const wins = [-4.1, 0, 4.1].map((x) => ({ x, y: 1.9, w: 1.15, jamb: 2.2, rise: 1.0 }));
    wallSeg(W, side, { w: d, h, t, openings: wins });
    wins.forEach((win, i) => windowUnit(W, side, { ...win, t, lights: 1, broken: s > 0 ? 0.65 : 0.3, seed: i * 5 + s + 20 }));
    for (const x of [-6.4, -2.05, 2.05, 6.4]) buttress(W, side.at(x, 0, t / 2 - 0.05), { w: 0.75, d: 1.15, h: 5.4, stages: 2, cap: Math.abs(x) > 5, pinH: 2.2 });
    stringCourse(W, side.pt(-d / 2, h - 0.15, t / 2), side.pt(d / 2, h - 0.15, t / 2), side.dir(0, 0, 1), { size: 0.26 });
  }
  gableRoof(W, f.at(0, h, 0), { w, d: d - 0.5, rise: 5.4, damage: 0.55, over: 0.55, rng });
  // bell-cote, leaning further than the walls under it
  const bc = new Frame(f.wx(0, d / 2 - 0.9), h + 4.7, f.wz(0, d / 2 - 0.9), f.yaw);
  bc.m = M(bc.x, bc.y, bc.z, f.yaw, -0.03, 0.115);
  for (const s of [-1, 1]) W.add(chamferBox(0.55, 3.2, 0.8, 0.08), bc.mat(s * 0.85, 1.6, 0), { layer: L.ASHLAR });
  W.add(chamferBox(2.5, 0.4, 0.95, 0.1), bc.mat(0, 0.1, 0), { layer: L.DRESSED });
  archMold(W, bc, { x: 0, y: 1.2, w: 1.15, jamb: 1.0, rise: 0.8, z: 0.42, width: 0.22, proj: 0.14 });
  gableWall(W, new Frame(bc.x, bc.y + 3.15, bc.z, bc.yaw), { w: 2.4, h: 1.7, t: 0.75, crockets: false });
  W.add(lathe([[0.001, 0.62], [0.14, 0.6], [0.24, 0.4], [0.3, 0.12], [0.42, 0], [0.34, 0.0], [0.001, 0.4]], 14), bc.mat(0, 1.25, 0), { layer: L.GOLD, tint: [0.6, 0.55, 0.45] });
  // inside
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    if (rng.chance(0.2)) continue;
    const m = f.mat(s * 2.15, 0, -2.6 + i * 1.75, PI + rng.jitter(0.12), 0, rng.chance(0.15) ? 0.5 : 0, 0.55, 1, 1);
    W.inst('pew', pewGeo(), m, { detail: 2, color: tintRand(rng, 0.9, 0.2) });
    W.fbox(f, s * 2.15, 0.55, -2.6 + i * 1.75, 1.15, 0.55, 0.3, 'wood');
  }
  const alt = f.pt(0, 0, -d / 2 + 1.5);
  W.add(chamferBox(2.2, 1.05, 0.9, 0.08), f.mat(0, 0.52, -d / 2 + 1.5), { layer: L.MARBLE });
  W.fbox(f, 0, 0.55, -d / 2 + 1.5, 1.1, 0.55, 0.45, 'stone');
  candleCluster(W, alt.x, 1.07, alt.z, { count: 7, radius: 0.35, lit: false, intensity: 5, lightRadius: 8 });
  paving(W, [[f.wx(0, d / 2), f.wz(0, d / 2)], [f.wx(0, -d / 2 + 0.5), f.wz(0, -d / 2 + 0.5)]], w - 1.2, { layer: L.FLAG, y: 0.016, ragged: 0.05 });
  W.interior(cx, 3.6, cz, w / 2 - 0.45, 3.9, d / 2 - 0.45, f.yaw, { sky: 0.3, haze: 0.005, warm: 0.4, name: 'chapel', reverb: 'chapel' });
  makeDoor(W, 'chapel-door', { leaves: [{ x: front.wx(-1.0, 0.1), z: front.wz(-1.0, 0.1), yaw: f.yaw, w: 2.0, h: 4.0, rise: 1.5, span: 2.0, open: 1.8 }], label: 'the chapel door', center: front.pt(0, 1.4, 0.4) });
  for (const s of [-1, 1]) ivy(W, f.at(s * (w / 2 + t / 2 + 0.01), 0, s * 2.0, s * PI / 2), { w: 8, h: 6.2, vines: 12, leaves: 360, rng });
  W.perches.push(f.pt(0, h + 5.55, 1.5), f.pt(0, h + 5.55, -3.5), bc.pt(-0.4, 4.9, 0));
  W.minimap.buildings.push({ x: cx, z: cz, w, d, yaw: f.yaw, ruin: 0, kind: 'chapel' });
}

function mausoleum(W, x, z, yaw, o = {}) {
  const f = new Frame(x, 0, z, yaw);
  const rng = new RNG(Math.floor(x * 31 + z * 7) | 3);
  const w = o.w ?? 4.2, d = o.d ?? 4.8, h = 3.4;
  W.add(chamferBox(w + 0.9, 0.4, d + 0.9, 0.1), f.mat(0, 0.18, 0), { layer: L.BLOCKS });
  wallSeg(W, f.at(0, 0.35, d / 2 - 0.25), { w, h, t: 0.5, openings: [{ x: 0, y: 0, w: 1.4, jamb: 1.8, rise: 1.0 }], layer: L.DRESSED });
  wallSeg(W, f.at(0, 0.35, -d / 2 + 0.25, PI), { w, h, t: 0.5, layer: L.ASHLAR });
  for (const s of [-1, 1]) wallSeg(W, f.at(s * (w / 2 - 0.25), 0.35, 0, s * PI / 2), { w: d - 1, h, t: 0.5, layer: L.ASHLAR });
  archMold(W, f, { x: 0, y: 0.35, w: 1.5, jamb: 1.8, rise: 1.0, z: d / 2 + 0.02, width: 0.3, proj: 0.22 });
  for (const s of [-1, 1]) { column(W, f.at(s * (w / 2 - 0.35), 0.35, d / 2 + 0.28), { h: 3.4, r: 0.17, shafts: 0, collide: false }); pinnacle(W, f.at(s * (w / 2 - 0.2), h + 0.5, d / 2 - 0.2), { s: 0.34, h: 1.8, detail: 1, rng }); }
  W.add(chamferBox(w + 0.4, 0.34, d + 0.4, 0.12), f.mat(0, h + 0.5, 0), { layer: L.DRESSED });
  gableRoof(W, f.at(0, h + 0.66, 0), { w: w - 0.2, d: d - 0.2, rise: 1.5, damage: o.damage ?? 0.1, over: 0.2, rng, slates: false });
  for (const s of [-1, 1]) gableWall(W, f.at(0, h + 0.66, s * (d / 2 - 0.2), s > 0 ? 0 : PI), { w: w - 0.2, h: 1.6, t: 0.3, crockets: true });
  W.add(chamferBox(0.85, 0.7, 2.2, 0.08), f.mat(0, 0.72, -0.4), { layer: L.STATUE });
  W.add(chamferBox(0.96, 0.16, 2.35, 0.06), f.mat(o.open ? 0.35 : 0, 1.14, -0.4, o.open ? 0.22 : 0), { layer: L.MARBLE });
  if (o.glow) candleCluster(W, f.wx(0.0, 0.9), 0.38, f.wz(0.0, 0.9), { count: 4, radius: 0.16, intensity: 2.4, lightRadius: 4.5 });
  ivy(W, f.at(-w / 2 - 0.02, 0.3, 0, -PI / 2), { w: d - 0.4, h: h, vines: 6, leaves: 150, rng });
  W.minimap.buildings.push({ x, z, w, d, yaw, ruin: 0 });
}

function buildGraveyard(W) {
  const rng = new RNG(1666);
  const x0 = 37, x1 = 79, z0 = -9, z1 = 29;
  const wallRun = (ax, az, bx, bz, gate) => {
    const { f, len } = frameAlong(ax, az, bx, bz, 0);
    const n = Math.ceil(len / 2.4);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * (len / n);
      if (gate && Math.abs(x - gate) < 2.0) continue;
      const broken = rng.chance(0.12);
      const hh = broken ? rng.range(0.2, 0.5) : 0.9;
      W.add(chamferBox(len / n + 0.03, hh, 0.5, 0.07, 0.03, rng), f.mat(x, hh / 2, 0, rng.jitter(0.015)), { layer: L.ASHLAR, group: 'graveyard' });
      W.fbox(f, x, 0.8, 0, len / n / 2, 0.8, 0.25, 'stone');
      if (broken) continue;
      W.add(chamferBox(len / n, 0.14, 0.66, 0.05), f.mat(x, 0.96, 0), { layer: L.DRESSED, detail: 1, group: 'graveyard' });
      for (let k = -4; k <= 4; k++) W.inst('railing', lib('railing', () => mergeParts([{ g: box(0.035, 0.9, 0.035, 0.008), m: M(0, 0.45, 0), layer: L.IRON }, { g: new THREE.ConeGeometry(0.045, 0.2, 4), m: M(0, 1.0, 0), layer: L.IRON }])), f.mat(x + k * 0.25, 1.0, 0, 0, rng.jitter(0.07), rng.jitter(0.09)), { detail: 2, color: [1, 1, 1], far: 120 });
      W.add(box(len / n, 0.05, 0.06, 0.01), f.mat(x, 1.72, 0), { layer: L.IRON, detail: 2, group: 'graveyard' });
      if (rng.chance(0.14)) W.perches.push(f.pt(x, 1.08, 0));
    }
    const pillar = (x) => { W.add(chamferBox(0.75, 2.2, 0.75, 0.1), f.mat(x, 1.1, 0), { layer: L.BLOCKS }); pinnacle(W, f.at(x, 2.2, 0), { s: 0.45, h: 1.6, detail: 1, rng }); W.fbox(f, x, 1.1, 0, 0.38, 1.1, 0.38, 'stone'); };
    pillar(-len / 2); pillar(len / 2);
    if (gate !== undefined && gate !== null) { pillar(gate - 2.3); pillar(gate + 2.3); }
  };
  wallRun(x0, z1, x1, z1, -9);
  wallRun(x1, z1, x1, z0, null);
  wallRun(x1, z0, x0, z0, null);
  wallRun(x0, z0, x0, z1, 4);
  paving(W, [[26, 40], [39, 36], [49, 29.5], [49, 14], [58, 10.5], [66, 10], [72.5, 5.5]], 2.4, { layer: L.FLAG, y: 0.014 });
  paving(W, [[32, 14], [49, 14]], 2.2, { layer: L.FLAG, y: 0.017 });
  for (let gz = z0 + 3; gz < z1 - 2; gz += 3.1) for (let gx = x0 + 3; gx < x1 - 2.5; gx += 2.35) {
    const x = gx + rng.jitter(0.5), z = gz + rng.jitter(0.6);
    // keep the paths, the shrine and the mausolea clear
    if ((Math.abs(x - 49) < 2.2 && z > 8) || (Math.abs(z - 14) < 1.9 && x < 51) || (Math.abs(z - 10.6) < 2.0 && x > 47 && x < 71) || (x > 69 && z < 11) || (x > 61 && z < 3.5) || (x > 65.5 && z > 17) || (x < 47.5 && z < 1.5) || rng.chance(0.14)) continue;
    headstone(W, x, 0, z, PI / 2, rng);
    if (rng.chance(0.55)) W.add(chamferBox(1.9, 0.14, 0.8, 0.06, 0.05, rng), M(x - 1.0, 0.03, z, rng.jitter(0.12)), { layer: L.GROUND, tint: [0.8, 0.74, 0.68], detail: 2, group: 'graveyard', cast: false });
    if (rng.chance(0.07)) W.perches.push(V3(x, 1.36, z));
  }
  mausoleum(W, 71.5, 22.5, -PI / 2 - 0.2, { w: 4.6, d: 5.4, glow: false, damage: 0.4 });
  mausoleum(W, 66.5, -1.5, -0.2, { w: 4.0, d: 4.6, open: true, glow: true });
  mausoleum(W, 43, -3.5, 0.35, { w: 3.8, d: 4.2, damage: 0.65 });
  for (const [x, z, v, s] of [[44, 22, 1, 1.0], [75, 13, 4, 1.2], [57, -5, 2, 0.9], [62.5, 25.5, 3, 0.8]]) { deadTree(W, x, 0, z, { variant: v, scale: s }); for (let k = 0; k < 3; k++) W.perches.push(V3(x + rng.jitter(1.2), s * rng.range(3.0, 4.4), z + rng.jitter(1.2))); }
  // the one living thing in the ward: fresh candles on an altar among the dead
  const sx = 74.6, sz = 5.2;
  const f = new Frame(sx, 0, sz, -PI / 2);
  W.add(chamferBox(4.4, 0.22, 2.8, 0.07), f.mat(0, 0.1, 0.1), { layer: L.FLAG });
  W.add(chamferBox(2.3, 0.2, 1.25, 0.05), f.mat(0, 1.06, -0.25), { layer: L.MARBLE });
  W.add(chamferBox(1.9, 0.92, 0.95, 0.07), f.mat(0, 0.54, -0.25), { layer: L.DRESSED });
  wallSeg(W, f.at(0, 0, -1.15), { w: 3.4, h: 2.7, t: 0.4, openings: [{ x: 0, y: 1.25, w: 1.7, jamb: 0.7, rise: 1.0 }], layer: L.ASHLAR });
  archMold(W, f, { x: 0, y: 1.25, w: 1.75, jamb: 0.7, rise: 1.0, z: -0.93, width: 0.24, proj: 0.2 });
  gableWall(W, f.at(0, 2.7, -1.15), { w: 3.4, h: 1.5, t: 0.4 });
  placeStatue(W, 'mourner', f.mat(0, 1.28, -1.06, 0, 0, 0, 0.62), { lodDist: 30 });
  W.fbox(f, 0, 0.7, -0.5, 1.2, 0.7, 0.8, 'stone');
  const c1 = f.pt(-0.7, 1.17, -0.15), c2 = f.pt(0.72, 1.17, -0.2);
  candleCluster(W, c1.x, c1.y, c1.z, { count: 13, radius: 0.26, intensity: 6, lightRadius: 8, shadow: true, group: 'shrine' });
  candleCluster(W, c2.x, c2.y, c2.z, { count: 11, radius: 0.24, intensity: 4.5, lightRadius: 6.5, group: 'shrine' });
  const c3 = f.pt(1.35, 0.23, 0.6), c4 = f.pt(-1.45, 0.23, 0.45);
  candleCluster(W, c3.x, c3.y, c3.z, { count: 8, radius: 0.22, intensity: 2.2, lightRadius: 4 });
  candleCluster(W, c4.x, c4.y, c4.z, { count: 7, radius: 0.2, intensity: 2.0, lightRadius: 4 });
  // fresh flowers, red against the grey
  for (let i = 0; i < 170; i++) {
    const p = f.pt(rng.jitter(0.75), rng.chance(0.4) ? 1.19 : 0.235, rng.chance(0.4) ? -0.02 + rng.jitter(0.3) : 0.75 + rng.jitter(0.45));
    const s = rng.range(0.05, 0.11);
    W.inst('deadleaf', leafQuad(), M(p.x, p.y + rng.next() * 0.04, p.z, rng.range(0, TAU), -PI / 2 + rng.jitter(0.5), rng.jitter(0.5), s), { material: W.ivyMat, detail: 3, cast: false, far: 55, color: rng.chance(0.78) ? [0.42, 0.012, 0.018] : [0.1, 0.16, 0.04] });
  }
  W.add(lathe([[0.001, 0], [0.1, 0], [0.07, 0.06], [0.2, 0.16], [0.22, 0.18], [0.001, 0.12]], 12), f.mat(0.05, 1.16, -0.1), { layer: L.GOLD, detail: 2 });
  grassTufts(W, 58, 0, 10, 20, 18, 520, { rng });
  grassTufts(W, 50, 0, 22, 12, 6, 160, { rng });
  groundLeaves(W, 58, 0, 10, 19, 17, 700);
  W.minimap.walls.push([x0, z0, x1, z0, 0.5], [x1, z0, x1, z1, 0.5], [x1, z1, x0, z1, 0.5], [x0, z1, x0, z0, 0.5]);
  for (let i = 0; i < 90; i++) W.minimap.graves ? W.minimap.graves.push([rng.range(x0 + 2, x1 - 2), rng.range(z0 + 2, z1 - 2)]) : 0;
}

function buildWard(W) {
  const rng = new RNG(2121);
  paving(W, [[0, 96], [0.5, 82], [-0.5, 68], [0, 64]], 9, {});
  paving(W, [[0, 66], [0, 38]], 30, { ragged: 1.6, y: 0.014 });
  paving(W, [[-1, 41], [-7, 31], [-11, 22], [-12, 14.5]], 6.4, { y: 0.017 });
  paving(W, [[12, 46], [24, 42], [31, 44], [34.5, 46]], 4.2, { y: 0.019 });
  paving(W, [[-12, 52], [-24, 51], [-38, 59], [-56, 58], [-72, 50]], 3.8, { y: 0.021 });
  paving(W, [[10, 34], [17, 20], [19, 2], [30, -22], [36, -40], [30, -56]], 4.2, { y: 0.023 });
  buildHouses(W);
  buildMarket(W);
  buildChapel(W);
  buildGraveyard(W);
  // overgrowth and litter between the houses
  for (const [x, z, rx, rz, n] of [[-22, 84, 7, 8, 90], [22, 86, 8, 7, 80], [-40, 80, 12, 10, 120], [42, 80, 10, 9, 90], [-58, 40, 12, 14, 150], [82, 50, 10, 14, 110], [-20, 28, 7, 8, 70], [50, 60, 8, 8, 60], [100, 12, 10, 16, 110], [-100, 40, 14, 18, 140], [40, -14, 6, 8, 50], [-76, 74, 12, 8, 80]]) {
    grassTufts(W, x, 0, z, rx, rz, n, { rng });
    groundLeaves(W, x, 0, z, rx, rz, Math.floor(n * 1.2));
    for (let i = 0; i < 4; i++) rubblePile(W, x + rng.jitter(rx), 0, z + rng.jitter(rz), 1.2, rng.int(6, 18), { rng, size: 0.42 });
  }
  for (const [x, z, s] of [[-55, 45, 1.1], [85, 56, 1.0], [-104, 38, 1.25], [102, 4, 0.95], [-72, 78, 0.9], [52, 82, 1.05], [-21, 20, 0.8]]) deadTree(W, x, 0, z, { scale: s });
}
