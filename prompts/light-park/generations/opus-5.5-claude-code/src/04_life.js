
// ============================================================================
//  LIFE: visitors, boats, swans, owl, fireflies, moths, sky lanterns,
//  floating islets, rim vines, fireworks
// ============================================================================
const PERSON_GEO = (() => {
  const setCol = (g, v) => { const n = g.getAttribute('position').count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(v), 3)); return g; };
  const legs = setCol(new THREE.BoxGeometry(0.25, 0.3, 0.17).translate(0, 0.15, 0).toNonIndexed(), 0.3);
  const torso = setCol(new RoundedBoxGeometry(0.32, 0.34, 0.21, 1, 0.05).translate(0, 0.47, 0).toNonIndexed(), 1.0);
  return mergeGeometries([legs, torso]);
})();
const HEAD_GEO = new RoundedBoxGeometry(0.25, 0.25, 0.25, 1, 0.05).translate(0, 0.77, 0);
const PEOPLE_B = new DynBatch(PERSON_GEO, matVoxV, 1500, { cast: true });
const HEAD_B = new DynBatch(HEAD_GEO, matVox, 1500, { cast: true });
const PROPS_E = new DynBatch(GEO_BOX, matBulb, 600);       // glow sticks, phones
const BALLOONS = new DynBatch(GEO_BULB, matBulb, 200);
const BALLOON_LINES = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(200 * 6), 3).setUsage(THREE.DynamicDrawUsage));
  g.setDrawRange(0, 0);
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0.25, 0.25, 0.28) }));
  m.frustumCulled = false; scene.add(m);
  return m;
})();
const SHIRTS = [[0.35, 0.06, 0.05], [0.05, 0.1, 0.3], [0.3, 0.28, 0.25], [0.08, 0.22, 0.12], [0.4, 0.3, 0.06], [0.22, 0.08, 0.28], [0.06, 0.25, 0.3], [0.45, 0.42, 0.38], [0.12, 0.12, 0.14], [0.4, 0.15, 0.2], [0.2, 0.3, 0.45], [0.5, 0.48, 0.45]];
const SKINS = [[0.42, 0.27, 0.19], [0.3, 0.18, 0.12], [0.17, 0.1, 0.07], [0.5, 0.36, 0.28], [0.08, 0.06, 0.05], [0.12, 0.08, 0.06]];
const BALLOON_COLS = [[2.6, 0.35, 1.2], [0.3, 1.6, 2.6], [2.6, 2.0, 0.3], [0.5, 2.5, 0.6], [1.6, 0.4, 2.6]];
const STICK_COLS = [[0.4, 2.8, 0.5], [2.8, 0.4, 1.8], [0.4, 1.4, 2.8], [2.8, 2.2, 0.3]];

function addPerson(x, y, z, yaw, sc, shirt, skin) {
  PEOPLE_B.add(x, y, z, sc, sc, sc, shirt[0], shirt[1], shirt[2], yaw);
  HEAD_B.add(x, y, z, sc, sc, sc, skin[0], skin[1], skin[2], yaw);
}
let _bl = 0;
function addBalloon(hx, hy, hz, t, ph, col, on) {
  const bx = hx + 0.25 * Math.sin(t * 1.3 + ph), bz = hz + 0.2 * Math.cos(t * 1.1 + ph), by = hy + 1.5 + 0.06 * Math.sin(t * 2 + ph);
  BALLOONS.add(bx, by, bz, 0.24, 0.28, 0.24, col[0] * on + 0.04, col[1] * on + 0.04, col[2] * on + 0.04);
  const a = BALLOON_LINES.geometry.attributes.position.array;
  if (_bl < 200) { const o = _bl * 6; a[o] = hx; a[o + 1] = hy; a[o + 2] = hz; a[o + 3] = bx; a[o + 4] = by - 0.27; a[o + 5] = bz; _bl++; }
  if (on > 0) LM.add(bx, bz, 2.6, col[0] * 0.45 * on, col[1] * 0.45 * on, col[2] * 0.45 * on, by - 1);
}
function addStick(hx, hy, hz, nx, nz, t, ph, col, on, over = false) {
  const ang = Math.sin(t * 7 + ph) * (over ? 0.9 : 1.2);
  const dx = nx * Math.sin(ang), dy = Math.cos(ang), dz = nz * Math.sin(ang);
  quatFromDir(dx, dy, dz);
  PROPS_E.addQ(hx + dx * 0.2, hy + dy * 0.2, hz + dz * 0.2, 0.05, 0.42, 0.05, _q, col[0] * on + 0.02, col[1] * on + 0.02, col[2] * on + 0.02);
  if (on > 0) LM.add(hx, hz, 1.8, col[0] * 0.3 * on, col[1] * 0.3 * on, col[2] * 0.3 * on, hy);
}

// ---------------------------------------------------------------- walkers
const WALKERS = [];
function spawnWalkers(P, density, latMax, opts = {}) {
  const n = Math.round(P.L * density);
  for (let i = 0; i < n; i++) {
    const dir = rnd() < 0.5 ? 1 : -1;
    const w = { P, s0: rnd(0, P.L * (P.closed ? 1 : 2)), v: dir * rnd(0.75, 1.3) * (opts.speed || 1), lat: rnd(-latMax, latMax), sc: rnd(0.95, 1.1), shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU), y: opts.y };
    WALKERS.push(w);
    const r = rnd();
    if (r < 0.15 && !opts.noKids) {
      const nk = rndi(1, 2);
      w.lat = clamp(w.lat, -latMax + 0.5, latMax - 0.5);
      for (let k = 0; k < nk; k++) {
        const kid = { ...w, lat: w.lat + (k ? -0.45 : 0.45), s0: w.s0 + (k * 0.25 - 0.3) * Math.sign(w.v), sc: 0.66, shirt: pick(SHIRTS), ph: rnd(0, TAU), kid: true };
        if (rnd() < 0.65) kid.balloon = pick(BALLOON_COLS); else kid.stick = pick(STICK_COLS);
        WALKERS.push(kid);
      }
    } else if (r < 0.22) w.stick = pick(STICK_COLS);
    else if (r < 0.27) w.balloon = pick(BALLOON_COLS);
  }
}
spawnWalkers(PROM, 1.25, 1.3);
spawnWalkers(TUNNEL_P, 1.7, 1.6);
spawnWalkers(P_WEST, 0.6, 1.0);
spawnWalkers(P_NW, 0.8, 1.0);
spawnWalkers(P_WHEEL, 0.9, 1.0);
spawnWalkers(P_CAROUSEL, 0.9, 1.0);
spawnWalkers(P_HILL, 0.6, 0.8);
spawnWalkers(P_EAST, 0.8, 0.8);
spawnWalkers(P_NORTH, 0.6, 0.8);
spawnWalkers(CW_POLY, 0.55, 0.5, { y: CW_Y + 0.08, noKids: true, speed: 0.7 });

// ---------------------------------------------------------------- standing crowds
const STANDERS = [];
(() => {
  // lakeshore crowd watching the fountains (south shore)
  for (let x = -16; x <= 22; x += 0.72) {
    let zl = LAKE.z; while (zl < 45 && isWater(x, zl)) zl += 0.25;
    for (let z = zl + 0.55; z < zl + 6; z += 0.72) {
      if (!isLand(x, z) || isWater(x, z + 0.4) || rnd() < 0.25) continue;
      const onProm = pathDist(x, z) <= 0;
      if (onProm && rnd() < 0.55) continue;
      if (pathDist(x, z, PROM) < -1.2) continue;
      const px = x + rnd(-0.22, 0.22), pz = z + rnd(-0.2, 0.2);
      const kid = rnd() < 0.15;
      STANDERS.push({ x: px, z: pz, y: topAt(px, pz), face: [2 - px, 19 - pz], sc: kid ? 0.66 : rnd(0.95, 1.1), shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU), phone: !kid && rnd() < 0.18, stick: kid && rnd() < 0.6 ? pick(STICK_COLS) : null, balloon: kid && rnd() < 0.3 ? pick(BALLOON_COLS) : null });
    }
  }
  // north shore (silhouettes against the lake)
  for (let i = 0; i < 70; i++) {
    const x = rnd(-14, 18); let z = LAKE.z; while (z > 0 && isWater(x, z)) z -= 0.25;
    const pz = z - rnd(0.5, 2.2);
    if (!isLand(x, pz)) continue;
    STANDERS.push({ x, z: pz, y: topAt(x, pz), face: [x * 0.8, 25 - pz], sc: rnd(0.95, 1.1), shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU), phone: rnd() < 0.15 });
  }
  // plaza crowd looking up at the tower
  for (let i = 0; i < 44; i++) {
    const a = rnd(0, TAU), r = rnd(5.2, 8.3), x = TOWER_X + Math.cos(a) * r, z = TOWER_Z + Math.sin(a) * r;
    STANDERS.push({ x, z, y: topAt(x, z), face: [TOWER_X - x, TOWER_Z - z], sc: rnd() < 0.15 ? 0.66 : rnd(0.95, 1.1), shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU), phone: rnd() < 0.3 });
  }
  // food stall queues
  for (const S of STALLS) for (let k = 0; k < 4; k++) {
    const x = S.x + rnd(-1.1, 1.1), z = S.z - 2.1 - k * 0.72;
    STANDERS.push({ x, z, y: topAt(x, z), face: [0, 1], sc: rnd() < 0.2 ? 0.66 : rnd(0.95, 1.1), shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU) });
  }
  // people around the field of light, carousel and wheel
  for (let i = 0; i < 26; i++) {
    const a = rnd(0, TAU), r = rnd(2, HILL.r - 2), x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r;
    if (!isLand(x, z) || islandF(x, z) > 0.9) continue;
    STANDERS.push({ x, z, y: topAt(x, z), face: [rnd(-1, 1), rnd(-1, 1)], sc: rnd() < 0.2 ? 0.66 : 1, shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU), phone: rnd() < 0.3 });
  }
  for (let i = 0; i < 18; i++) {
    const a = rnd(0, TAU), r = rnd(6.4, 8), x = CAR_X + Math.cos(a) * r, z = CAR_Z + Math.sin(a) * r;
    if (!isLand(x, z) || TRACK.dist(x, z) < 1.2) continue;
    STANDERS.push({ x, z, y: topAt(x, z), face: [CAR_X - x, CAR_Z - z], sc: rnd() < 0.3 ? 0.66 : 1, shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU) });
  }
  for (let i = 0; i < 16; i++) {
    const x = WHEEL_X + rnd(-4.5, 4.5), z = WHEEL_Z + rnd(3.2, 4.8);
    STANDERS.push({ x, z, y: topAt(x, z) + 0.24, face: [0, -1], sc: rnd() < 0.3 ? 0.66 : 1, shirt: pick(SHIRTS), skin: pick(SKINS), ph: rnd(0, TAU), phone: rnd() < 0.2 });
  }
})();
// couples on the footbridge
const COUPLES = [];
(() => {
  const b = BRIDGES.slice().sort((p, q) => { const a1 = PROM.at((p.s0 + p.s1) / 2), a2 = PROM.at((q.s0 + q.s1) / 2); return a1[0] - a2[0]; })[0];
  if (!b) return;
  const mid = (b.s0 + b.s1) / 2;
  const a = [0, 0, 0, 0];
  for (const [ds, sd] of [[-1.0, 1], [0.6, 1], [0.2, -1]]) {
    const s = mid + ds; PROM.at(s, a);
    const y = bridgeDeckY(s);
    for (const off of [-0.2, 0.2]) {
      const x = a[0] + a[3] * 1.25 * sd + a[2] * off, z = a[1] - a[2] * 1.25 * sd + a[3] * off;
      COUPLES.push({ x, z, y, face: [a[3] * sd, -a[2] * sd], sc: rnd(0.95, 1.08), shirt: pick(SHIRTS), skin: pick(SKINS), ph: s * 3 + off });
    }
  }
})();

const _wp = [0, 0, 0, 0];
UPDATERS.push((t) => {
  PEOPLE_B.begin(); HEAD_B.begin(); PROPS_E.begin(); BALLOONS.begin(); _bl = 0;
  for (const w of WALKERS) {
    const P = w.P;
    let s = w.s0 + w.v * t, dir = Math.sign(w.v);
    if (!P.closed) { const L = P.L; let u = ((s % (2 * L)) + 2 * L) % (2 * L); if (u > L) { u = 2 * L - u; dir = -dir; } s = u; }
    P.at(s, _wp);
    const tx = _wp[2] * dir, tz = _wp[3] * dir;
    const x = _wp[0] + _wp[3] * w.lat, z = _wp[1] - _wp[2] * w.lat;
    let y;
    if (w.y !== undefined) y = w.y;
    else if (P === PROM && bridgeDeckY(s) !== null) y = bridgeDeckY(s);
    else { if (!isLand(x, z)) continue; y = topAt(x, z); }
    const bob = 0.035 * Math.abs(Math.sin(t * 7.5 * Math.abs(w.v) + w.ph));
    const yw = yawZ(tx, tz) + 0.06 * Math.sin(t * 7.5 * Math.abs(w.v) + w.ph);
    addPerson(x, y + bob, z, yw, w.sc, w.shirt, w.skin);
    if (w.balloon || w.stick) {
      const on = onAt(t, x, z, w.ph);
      const hx = x - tz * 0.2 * w.sc, hz = z + tx * 0.2 * w.sc, hy = y + 0.5 * w.sc;
      if (w.balloon) addBalloon(hx, hy, hz, t, w.ph, w.balloon, on);
      if (w.stick) addStick(hx, hy + 0.05, hz, -tz, tx, t, w.ph, w.stick, on);
    }
  }
  for (const p of STANDERS) {
    const yw = yawZ(p.face[0], p.face[1]) + 0.18 * Math.sin(t * 0.5 + p.ph);
    const bob = 0.02 * Math.sin(t * 1.7 + p.ph);
    addPerson(p.x, p.y + Math.max(0, bob), p.z, yw, p.sc, p.shirt, p.skin);
    if (p.phone || p.stick || p.balloon) {
      const on = onAt(t, p.x, p.z, p.ph);
      const fl = Math.hypot(p.face[0], p.face[1]) || 1, fx = p.face[0] / fl, fz = p.face[1] / fl;
      if (p.phone) PROPS_E.add(p.x + fx * 0.25, p.y + 1.05 * p.sc, p.z + fz * 0.25, 0.11, 0.17, 0.11, 0.9 * on + 0.03, 1.1 * on + 0.03, 1.5 * on + 0.05, yawZ(fx, fz));
      if (p.stick) addStick(p.x + fz * 0.15, p.y + 0.85 * p.sc, p.z - fx * 0.15, fz, -fx, t, p.ph, p.stick, on, true);
      if (p.balloon) addBalloon(p.x - fz * 0.2, p.y + 0.5 * p.sc, p.z + fx * 0.2, t, p.ph, p.balloon, on);
    }
  }
  for (const p of COUPLES) {
    const yw = yawZ(p.face[0], p.face[1]) + 0.08 * Math.sin(t * 0.7 + p.ph);
    addPerson(p.x, p.y + 0.01 * Math.sin(t * 1.3 + p.ph), p.z, yw, p.sc, p.shirt, p.skin);
  }
  for (const r of CAR_RIDERS) addPerson(r[0], r[1], r[2], r[3], 0.7, SHIRTS[2], SKINS[0]);
});
UPDATERS.push(() => {
  // closing for the people batches happens after boats/islets add their passengers
});

// ---------------------------------------------------------------- rowboats with lanterns
const BOATS = [
  { cx: -12, cz: 27.5, a: 5, b: 2.0, sp: 0.2, ph: 0, col: [0.4, 0.38, 0.34] },
  { cx: 14, cz: 28, a: 6, b: 2, sp: -0.16, ph: 2, col: [0.3, 0.08, 0.06] },
  { cx: -15, cz: 14.5, a: 4, b: 1.6, sp: 0.22, ph: 4, col: [0.08, 0.15, 0.3] },
  { cx: 20, cz: 15, a: 2.5, b: 1.5, sp: -0.25, ph: 1, col: [0.35, 0.3, 0.1] },
];
const BOAT_B = new DynBatch(GEO_RBOX, matVox, 64, { cast: true });
UPDATERS.push((t) => {
  BOAT_B.begin();
  BOATS.forEach((B, i) => {
    const th = B.ph + B.sp * t;
    const x = B.cx + B.a * Math.cos(th), z = B.cz + B.b * Math.sin(th);
    let tx = -B.a * Math.sin(th) * Math.sign(B.sp), tz = B.b * Math.cos(th) * Math.sign(B.sp);
    const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const yw = yawX(tx, tz), nx = -tz, nz = tx;
    const y = WATER_Y + 0.02 * Math.sin(t * 1.6 + i);
    BOAT_B.add(x, y + 0.02, z, 2.3, 0.25, 0.85, B.col[0] * 0.6, B.col[1] * 0.6, B.col[2] * 0.6, yw);
    for (const sd of [-1, 1]) BOAT_B.add(x + nx * 0.42 * sd, y + 0.24, z + nz * 0.42 * sd, 2.2, 0.32, 0.12, B.col[0], B.col[1], B.col[2], yw);
    BOAT_B.add(x + tx * 1.2, y + 0.22, z + tz * 1.2, 0.5, 0.32, 0.55, B.col[0], B.col[1], B.col[2], yw);
    BOAT_B.add(x - tx * 1.15, y + 0.22, z - tz * 1.15, 0.12, 0.32, 0.85, B.col[0], B.col[1], B.col[2], yw);
    const row = Math.sin(t * 2.6 + i);
    for (const sd of [-1, 1]) BOAT_B.add(x + nx * 0.85 * sd + tx * row * 0.3, y + 0.32, z + nz * 0.85 * sd + tz * row * 0.3, 0.08, 0.05, 1.1, 0.15, 0.1, 0.06, yw + row * 0.5 * sd);
    addPerson(x - tx * 0.2, y - 0.08, z - tz * 0.2, yawZ(-tx, -tz), 0.95, SHIRTS[(i * 3) % SHIRTS.length], SKINS[i % SKINS.length]);
    if (i % 2 === 0) addPerson(x + tx * 0.55, y - 0.08, z + tz * 0.55, yawZ(-tx, -tz), 0.9, SHIRTS[(i * 5 + 2) % SHIRTS.length], SKINS[(i + 2) % SKINS.length]);
    const on = onAt(t, x, z, i * 3.3);
    const lx = x + tx * 1.25, lz = z + tz * 1.25;
    BOAT_B.add(lx, y + 0.8, lz, 0.05, 1.1, 0.05, 0.08, 0.06, 0.04, 0);
    PROPS_E.add(lx, y + 1.35, lz, 0.26, 0.32, 0.26, 2.6 * on + 0.02, 1.3 * on + 0.01, 0.35 * on, yw);
    if (on > 0) {
      SPR_GLOW.add(lx, y + 1.35, lz, 1.6, 1.0, 0.5, 0.14, 0.9 * on);
      LM.add(lx, lz, 4.8, 1.5 * on, 0.75 * on, 0.22 * on, y + 1.2);
    }
    WU.uWakes.value[i].set(x - tx * 1.2, z - tz * 1.2, 1, i);
  });
  BOAT_B.end();
});

// ---------------------------------------------------------------- swans
const SWANS = [
  { cx: -7, cz: 30.2, r: 2.2, sp: 0.13, ph: 0 }, { cx: -7, cz: 30.2, r: 2.2, sp: 0.13, ph: 0.55 },
  { cx: 21, cz: 23, r: 2.3, sp: -0.11, ph: 2 }, { cx: -19, cz: 23, r: 1.6, sp: 0.15, ph: 4 },
];
const SWAN_B = new DynBatch(GEO_RBOX, matVox, 40, { cast: true });
UPDATERS.push((t) => {
  SWAN_B.begin();
  SWANS.forEach((S, i) => {
    const th = S.ph + S.sp * t, x = S.cx + S.r * Math.cos(th), z = S.cz + S.r * 0.7 * Math.sin(th);
    let tx = -Math.sin(th) * Math.sign(S.sp), tz = 0.7 * Math.cos(th) * Math.sign(S.sp); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const yw = yawX(tx, tz), y = WATER_Y + 0.02;
    const w = [0.72, 0.72, 0.7];
    SWAN_B.add(x, y + 0.16, z, 0.86, 0.36, 0.5, w[0], w[1], w[2], yw);
    SWAN_B.add(x - tx * 0.45, y + 0.3, z - tz * 0.45, 0.3, 0.18, 0.36, w[0], w[1], w[2], yw);
    const nb = 0.04 * Math.sin(t * 1.2 + i);
    SWAN_B.add(x + tx * 0.34, y + 0.62, z + tz * 0.34, 0.13, 0.62, 0.13, w[0], w[1], w[2], yw);
    SWAN_B.add(x + tx * (0.44 + nb), y + 0.92, z + tz * (0.44 + nb), 0.3, 0.14, 0.14, w[0], w[1], w[2], yw);
    SWAN_B.add(x + tx * (0.64 + nb), y + 0.9, z + tz * (0.64 + nb), 0.14, 0.07, 0.07, 0.6, 0.2, 0.02, yw);
    WU.uWakes.value[4 + i].set(x - tx * 0.5, z - tz * 0.5, 0.6, i * 2);
  });
  SWAN_B.end();
});

// ---------------------------------------------------------------- owl
const OWL = (() => {
  const tr = TREES.filter(t => t.style === 'round').sort((a, b) => Math.hypot(a.x + 20, a.z - 6) - Math.hypot(b.x + 20, b.z - 6))[0];
  if (!tr) return null;
  const y = tr.y0 + tr.trunkH - 0.3, z1 = tr.z + tr.rz + 0.55;
  SB_VOX.addBeam([tr.x, y, tr.z], [tr.x + 0.2, y + 0.1, z1 + 0.3], 0.18, C_TRUNK);
  const ox = tr.x + 0.15, oz = z1, oy = y + 0.1;
  SB_VOX.add(ox, oy + 0.32, oz, 0.42, 0.5, 0.38, [0.16, 0.12, 0.09]);
  SB_VOX.add(ox, oy + 0.25, oz + 0.12, 0.3, 0.3, 0.2, [0.3, 0.26, 0.2]);
  return { x: ox, y: oy + 0.72, z: oz };
})();
const OWL_B = new DynBatch(GEO_RBOX, matVox, 8, { cast: true });
const OWL_E = new DynBatch(GEO_BOX, matBulb, 4);
UPDATERS.push((t) => {
  if (!OWL) return;
  OWL_B.begin(); OWL_E.begin();
  const steps = [0, 0.9, 0.9, -0.7, -0.7, 0.2, 0.2];
  const k = Math.floor(t / 2.1), f = smooth(0, 0.25, t / 2.1 - k);
  const yw = lerp(steps[k % 7], steps[(k + 1) % 7], f);
  const fx = Math.sin(yw), fz = Math.cos(yw), nx = fz, nz = -fx;
  OWL_B.add(OWL.x, OWL.y, OWL.z, 0.42, 0.36, 0.38, 0.18, 0.14, 0.1, yw);
  for (const sd of [-1, 1]) OWL_B.add(OWL.x + nx * 0.14 * sd, OWL.y + 0.22, OWL.z + nz * 0.14 * sd, 0.08, 0.14, 0.08, 0.14, 0.1, 0.07, yw);
  const blink = (fract(t * 0.31) < 0.03) ? 0.05 : 1;
  for (const sd of [-1, 1]) OWL_E.add(OWL.x + nx * 0.1 * sd + fx * 0.2, OWL.y + 0.04, OWL.z + nz * 0.1 * sd + fz * 0.2, 0.08, 0.08, 0.04, 2.0 * blink, 1.5 * blink, 0.2 * blink, yw);
  OWL_B.end(); OWL_E.end();
});

// ---------------------------------------------------------------- reeds + fireflies
const REEDS = [];
(() => {
  const a = [0, 0, 0, 0];
  for (let i = 0; i < 2000 && REEDS.length < 52; i++) {
    const ang = rnd(0, TAU);
    let x = LAKE.x + Math.cos(ang) * LAKE.a * 0.8, z = LAKE.z + Math.sin(ang) * LAKE.b * 0.8;
    let g = 0; while (isWater(x, z) && g++ < 200) { x += Math.cos(ang) * 0.25; z += Math.sin(ang) * 0.25 * LAKE.b / LAKE.a; }
    x += Math.cos(ang) * 0.4; z += Math.sin(ang) * 0.4;
    if (!isLand(x, z) || pathDist(x, z) < 0.3 || (z > 29 && x > -17 && x < 23) || REEDS.some(r => Math.hypot(r.x - x, r.z - z) < 1.6)) continue;
    REEDS.push({ x, z, y: topAt(x, z) });
  }
  for (let s = 1.5; s < STREAM.L; s += 2.0) {
    STREAM.at(s, a);
    for (const sd of [-1, 1]) {
      const x = a[0] + a[3] * 1.9 * sd, z = a[1] - a[2] * 1.9 * sd;
      if (!isLand(x, z) || pathDist(x, z) < 0.3 || rnd() < 0.35) continue;
      REEDS.push({ x, z, y: topAt(x, z) });
    }
  }
  for (const R of REEDS) for (let k = 0; k < 8; k++) {
    const h = rnd(0.6, 1.5), x = R.x + rnd(-0.45, 0.45), z = R.z + rnd(-0.45, 0.45);
    SB_LEAF.add(x, R.y + h / 2, z, 0.07, h, 0.07, [0.035, 0.08, 0.03]);
    if (k % 3 === 0) SB_LEAF.add(x, R.y + h + 0.1, z, 0.1, 0.24, 0.1, [0.07, 0.04, 0.02]);
  }
})();
const FIREFLIES = Array.from({ length: 300 }, (_, i) => {
  const R = REEDS[i % REEDS.length];
  return { x: R.x + rnd(-1.6, 1.6), z: R.z + rnd(-1.6, 1.6), y: R.y + rnd(0.4, 2.0), p1: rnd(0, TAU), p2: rnd(0, TAU), p3: rnd(0, TAU), w: rnd(1.2, 2.6), sp: rnd(0.5, 1.1) };
});
UPDATERS.push((t) => {
  for (const F of FIREFLIES) {
    const x = F.x + 0.9 * Math.sin(t * 0.6 * F.sp + F.p1) + 0.3 * Math.sin(t * 1.9 + F.p2);
    const z = F.z + 0.9 * Math.cos(t * 0.5 * F.sp + F.p2) + 0.3 * Math.sin(t * 1.7 + F.p3);
    const y = F.y + 0.45 * Math.sin(t * 0.8 * F.sp + F.p3);
    const b = 0.1 + 1.6 * Math.pow(Math.max(0, Math.sin(t * F.w + F.p1)), 6);
    SPR_SPARK.add(x, y, z, 0.36, 0.7, 1.0, 0.16, b * 1.6);
    if (b > 0.6) LM.add(x, z, 1.1, 0.25 * b, 0.38 * b, 0.05 * b, y);
  }
});

// ---------------------------------------------------------------- moths around lamps
const MOTH_LAMPS = LAMPS.slice().sort((a, b) => b.z - a.z).slice(0, 10);
UPDATERS.push((t) => {
  MOTH_LAMPS.forEach((L, li) => {
    const on = onAt(t, L.x, L.z, L.seed);
    if (on <= 0) return;
    for (let k = 0; k < 5; k++) {
      const th = t * (5 + k * 0.9) + k * 2.1 + li, r = 0.32 + 0.18 * Math.sin(t * 3.3 + k * 1.7);
      SPR_SPARK.add(L.x + Math.cos(th) * r, L.y + 0.12 * Math.sin(t * 7 + k) + 0.05, L.z + Math.sin(th) * r, 0.1, 1.0, 0.92, 0.75, 0.9 * on);
    }
  });
});

// ---------------------------------------------------------------- sky lanterns
const SKYL = [];
for (let i = 0; i < 48; i++) {
  let x, z, g = 0;
  do { x = LAKE.x + rnd(-1, 1) * LAKE.a * 0.85; z = LAKE.z + rnd(-1, 1) * LAKE.b * 0.8; } while ((!isWater(x, z) || lakeV(x, z) > 0.8 || JETS.some(J => Math.hypot(J.x - x, J.z - z) < 1.5)) && g++ < 200);
  SKYL.push({ x, z, tl: lerp(1.9, 12.8, i / 47) + rnd(-0.3, 0.3), rise: rnd(1.6, 2.4), ph: rnd(0, TAU), wx: rnd(-0.3, 0.5), wz: rnd(0.4, 1.1) });
}
const NEARL = [5.2, 6.6, 7.9, 9.0, 10.1, 11.2, 12.3, 13.4].map((tp, i) => ({ tp, D: rnd(17, 30), L: (i % 2 ? 1 : -1) * rnd(7, 13), ph: rnd(0, TAU), vy: rnd(2.0, 2.6) }));
const GEO_PLANT = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 3, 1).toNonIndexed();
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), s = 1 + 0.22 * y;
    p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s);
    const k = 0.5 - y; // 0 top .. 1 bottom
    col.push(0.38 + 0.62 * k * k, 0.32 + 0.68 * k * k, 0.3 + 0.7 * k * k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
})();
const matLantern = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
const SKYL_B = new DynBatch(GEO_PLANT, matLantern, 80);
const _cp2 = new THREE.Vector3(), _ct2 = new THREE.Vector3(), _fw = new THREE.Vector3(), _rt = new THREE.Vector3();
UPDATERS.push((t) => {
  SKYL_B.begin();
  for (const S of SKYL) {
    const on = onAt(t, S.x, S.z, S.ph);
    let x = S.x, z = S.z, y = WATER_Y + 0.22 + 0.03 * Math.sin(t * 1.5 + S.ph);
    if (t > S.tl) {
      const a = t - S.tl;
      y += S.rise * (a - (1 - Math.exp(-1.5 * a)) / 1.5);
      x += S.wx * a + 0.3 * Math.sin(a * 1.2 + S.ph) * Math.min(a, 1);
      z += S.wz * a;
    }
    const fl = 0.85 + 0.15 * Math.sin(t * 11 + S.ph * 5);
    const b = on * fl;
    SKYL_B.add(x, y, z, 0.42, 0.56, 0.42, 1.9 * b + 0.03, 0.62 * b + 0.02, 0.12 * b + 0.02, S.ph);
    if (on > 0) {
      SPR_GLOW.add(x, y - 0.18, z, 1.3, 1.0, 0.42, 0.1, 0.6 * b);
      if (y < 14) LM.add(x, z, 2.8, 0.9 * b, 0.4 * b, 0.1 * b, y);
    }
  }
  for (const N of NEARL) {
    camAt(N.tp, _cp2, _ct2);
    _fw.subVectors(_ct2, _cp2).normalize(); _rt.crossVectors(_fw, _up).normalize();
    const dt = t - N.tp;
    const x = _cp2.x + _fw.x * N.D + _rt.x * N.L + 0.35 * dt + 0.25 * Math.sin(t * 0.9 + N.ph);
    const y = _cp2.y + _fw.y * N.D - 1.5 + N.vy * dt;
    const z = _cp2.z + _fw.z * N.D + _rt.z * N.L + 0.2 * dt;
    const vis = smooth(-4.5, -3.5, dt) * (1 - smooth(3.5, 4.5, dt));
    const on = vis * clamp((t - 1.6) / 0.5) * (0.85 + 0.15 * Math.sin(t * 10 + N.ph * 5));
    if (on <= 0.01) continue;
    SKYL_B.add(x, y, z, 0.42, 0.58, 0.42, 1.1 * on, 0.36 * on, 0.07 * on, N.ph + t * 0.2);
    SPR_GLOW.add(x, y - 0.25, z, 1.2, 1.0, 0.42, 0.1, 0.35 * on);
  }
  SKYL_B.end();
});

// ---------------------------------------------------------------- floating islets
function buildIsletTerrain(R, seed) {
  const n = Math.ceil(R) * 2 + 3, o = -Math.floor(n / 2);
  const TOP = new Int16Array(n * n).fill(NOCOL), BOT = new Int16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = o + i + 0.5, z = o + j + 0.5;
    const d = Math.hypot(x, z) / (R * (1 + 0.24 * (vnoise2(x * 0.45 + seed, z * 0.45, 9) - 0.5)));
    if (d >= 1) continue;
    TOP[j * n + i] = 0;
    BOT[j * n + i] = -Math.round(2 + R * 1.7 * Math.pow(1 - d, 0.8) + (ih3(i, seed, j) > 0.85 ? rnd(1, 4) : 0));
  }
  const fn = (i, y, j, isTop) => {
    if (y === -1) {
      const h = ih3(i, j, seed), jit = 0.86 + 0.28 * h, k = isTop ? 1 : 0.8;
      _tc[0] = C_GRASS[0] * jit * k; _tc[1] = C_GRASS[1] * jit * k; _tc[2] = C_GRASS[2] * jit * k; _tc[3] = _tc[4] = _tc[5] = 0; return _tc;
    }
    return strataColor(i + seed * 37, y, j - seed * 11, 0, _tc);
  };
  return buildVoxelMesh(n, n, TOP, BOT, fn, o, o);
}
const ISLETS = [];
function makeIslet(bx, by, bz, R, seed) {
  const g = new THREE.Group(); g.position.set(bx, by, bz); scene.add(g);
  const m = new THREE.Mesh(buildIsletTerrain(R, seed), matTerrain); m.castShadow = m.receiveShadow = true; g.add(m);
  const I = { g, bx, by, bz, R, ph: rnd(0, TAU), sb: new StaticBatch(GEO_RBOX, matVox), mb: new StaticBatch(GEO_BOX, matMetal), bulbs: new BulbSet(GEO_BULB, matBulb), lants: new BulbSet(GEO_RBOX, matBulb) };
  ISLETS.push(I);
  return I;
}
// A: glowing lantern tree
const ISL_A = makeIslet(-92, 4, 16, 5.5, 3);
(() => {
  const I = ISL_A;
  for (let y = 0; y < 3; y++) I.sb.add(0.5, y + 0.5, 0.5, 0.6, 1, 0.6, C_TRUNK);
  for (let dx = -3; dx <= 3; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -3; dz <= 3; dz++) {
    const q = (dx / 2.8) ** 2 + (dy / 2) ** 2 + (dz / 2.8) ** 2; if (q > 1 || q < 0.45) continue;
    const sh = 0.6 + 0.4 * (dy + 2) / 4;
    I.sb.add(0.5 + dx, 4.5 + dy, 0.5 + dz, 1, 1, 1, [0.03 * sh, 0.075 * sh, 0.025 * sh]);
  }
  I.lantList = [];
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * TAU + 0.3, r = 2.3 + (k % 2) * 0.5;
    I.lantList.push({ bi: I.lants.add(0.5 + Math.cos(a) * r, 2.0 - (k % 3) * 0.3, 0.5 + Math.sin(a) * r, 0.34, 0.44, 0.34), c: [[2.6, 0.35, 0.12], [2.6, 1.0, 0.15], [2.5, 1.7, 0.3]][k % 3] });
  }
  for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) I.sb.add(sd * 3, 0.25, k * 2 - 1, 0.9, 0.5, 0.9, [0.12, 0.11, 0.12]);
})();
// B: lighthouse with a turning beam
const ISL_B = makeIslet(90, -3, -26, 5, 7);
const LH_BEAMS = [makeBeam(GEO_CONE, 1.5, 1.1, 0.02), makeBeam(GEO_CONE, 1.5, 1.1, 0.02)];
(() => {
  const I = ISL_B;
  for (let y = 0; y < 7; y++) {
    const r = 1.05 - y * 0.05;
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; I.sb.add(Math.cos(a) * r, y + 0.5, Math.sin(a) * r, 0.7, 1.0, 0.7, y % 2 ? [0.45, 0.05, 0.04] : [0.5, 0.5, 0.5]); }
  }
  I.sb.add(0, 7.1, 0, 2.0, 0.2, 2.0, [0.08, 0.08, 0.09]);
  I.lampBi = I.lants.add(0, 7.75, 0, 1.0, 1.0, 1.0);
  I.sb.add(0, 8.45, 0, 1.4, 0.4, 1.4, [0.35, 0.04, 0.03]);
  I.sb.add(0, 8.85, 0, 0.7, 0.4, 0.7, [0.35, 0.04, 0.03]);
  I.sb.add(2.2, 0.6, 1.4, 1.6, 1.2, 1.4, [0.42, 0.4, 0.38]);
  I.sb.add(2.2, 1.35, 1.4, 1.8, 0.3, 1.6, [0.25, 0.05, 0.04]);
})();
// C: bench under a lamp post
const ISL_C = makeIslet(-50, 9, -84, 4.5, 13);
(() => {
  const I = ISL_C;
  I.sb.add(0, 0.45, 0, 2.2, 0.12, 0.6, C_WOOD2); I.sb.add(0, 0.85, 0.3, 2.2, 0.5, 0.1, C_WOOD2);
  for (const sx of [-0.95, 0.95]) I.mb.add(sx, 0.22, 0, 0.1, 0.44, 0.55, C_DARK);
  I.mb.add(1.7, 1.5, 0.2, 0.12, 3.0, 0.12, C_DARK); I.mb.add(1.7, 3.25, 0.2, 0.45, 0.08, 0.45, C_DARK);
  I.lampBi = I.bulbs.add(1.7, 3.0, 0.2, 0.26);
  for (let k = 0; k < 6; k++) { const a = rnd(0, TAU), r = rnd(1.8, 3.3); I.sb.add(Math.cos(a) * r, 0.3, Math.sin(a) * r, 0.6, 0.6, 0.6, [0.03, 0.07, 0.025]); }
})();
// D: swing hung with neon
const ISL_D = makeIslet(64, 7, 60, 5, 21);
const SWING_E = new DynBatch(GEO_BOX, matBulb, 8);
(() => {
  const I = ISL_D;
  for (const sx of [-1.7, 1.7]) for (const sz of [-1, 1]) I.mb.addBeam([sx, 0, sz * 1.1], [sx, 4.3, 0], 0.16, [0.06, 0.06, 0.07]);
  I.mb.addBeam([-1.8, 4.3, 0], [1.8, 4.3, 0], 0.16, [0.06, 0.06, 0.07]);
  I.neon = [];
  for (const sx of [-1.7, 1.7]) for (const sz of [-1, 1]) for (let k = 1; k < 10; k++) {
    const u = k / 10; I.neon.push({ bi: I.bulbs.add(sx + 0.02, u * 4.3, sz * 1.1 * (1 - u), 0.07), u, sz });
  }
  for (let k = 0; k <= 16; k++) I.neon.push({ bi: I.bulbs.add(-1.75 + k * 3.5 / 16, 4.45, 0, 0.07), u: k / 16, sz: 0 });
  for (let k = 0; k < 5; k++) { const a = rnd(0, TAU), r = rnd(2.4, 3.6); I.sb.add(Math.cos(a) * r, 0.3, Math.sin(a) * r, 0.6, 0.6, 0.6, [0.03, 0.07, 0.025]); }
})();
for (const I of ISLETS) { I.sb.build(I.g); I.mb.build(I.g); I.bulbs.build(I.g); I.lants.build(I.g); }
const _iq = new THREE.Quaternion();
UPDATERS.push((t) => {
  for (const I of ISLETS) I.g.position.set(I.bx + 1.3 * Math.sin(t * 0.21 + I.ph), I.by + 0.7 * Math.sin(t * 0.45 + I.ph), I.bz + 1.3 * Math.cos(t * 0.17 + I.ph));
  // A
  { const I = ISL_A, p = I.g.position, on = onAt(t, p.x, p.z, 1);
    for (const L of I.lantList) { const fl = 0.85 + 0.15 * Math.sin(t * 9 + L.bi); I.lants.set(L.bi, L.c[0] * on * fl, L.c[1] * on * fl, L.c[2] * on * fl); }
    I.lants.flush();
    if (on > 0) { LM.add(p.x + 0.5, p.z + 0.5, 7, 1.6 * on, 0.6 * on, 0.15 * on, p.y + 2); SPR_GLOW.add(p.x, p.y + 3, p.z, 10, 0.12, 0.05, 0.01, on); } }
  // B
  { const I = ISL_B, p = I.g.position, on = onAt(t, p.x, p.z, 2);
    I.lants.set(I.lampBi, 2.8 * on, 2.5 * on, 1.8 * on); I.lants.flush();
    const a = t * 1.1;
    for (let k = 0; k < 2; k++) {
      const dx = Math.cos(a + k * Math.PI), dz = Math.sin(a + k * Math.PI);
      poseBeam(LH_BEAMS[k], p.x + dx * 0.4, p.y + 7.75, p.z + dz * 0.4, dx, -0.02, dz, 70, 5, [1.0, 0.88, 0.6], 0.2 * on);
    }
    if (on > 0) { LM.add(p.x, p.z, 7, 1.4 * on, 1.25 * on, 0.9 * on, p.y + 3); SPR_GLOW.add(p.x, p.y + 7.75, p.z, 6, 0.4, 0.36, 0.25, on); } }
  // C
  { const I = ISL_C, p = I.g.position, on = onAt(t, p.x, p.z, 3);
    I.bulbs.set(I.lampBi, 2.6 * on, 1.75 * on, 0.85 * on); I.bulbs.flush();
    if (on > 0) { LM.add(p.x + 1.7, p.z + 0.2, 5, 1.1 * on, 0.7 * on, 0.32 * on, p.y + 2); SPR_GLOW.add(p.x + 1.7, p.y + 3, p.z + 0.2, 1.6, 1.0, 0.62, 0.28, 0.6 * on); }
    addPerson(p.x - 0.45, p.y + 0.18, p.z + 0.05, Math.PI, 1, SHIRTS[1], SKINS[0]);
    addPerson(p.x + 0.45, p.y + 0.18, p.z + 0.05, Math.PI, 1, SHIRTS[0], SKINS[3]); }
  // D
  { const I = ISL_D, p = I.g.position, on = onAt(t, p.x, p.z, 4);
    for (const N of I.neon) { const c = N.sz === 0 ? [2.6, 0.3, 1.6] : (N.sz > 0 ? [0.2, 2.2, 2.6] : [2.6, 0.3, 1.6]); const b = on * (0.8 + 0.2 * Math.sin(t * 20 + N.u * 30)); I.bulbs.set(N.bi, c[0] * b, c[1] * b, c[2] * b); }
    I.bulbs.flush();
    const phi = 0.6 * Math.sin(t * 1.9);
    SWING_E.begin();
    _e.set(phi, 0, 0); _iq.setFromEuler(_e);
    const L = 3.1, sx = p.x, sy = p.y + 4.3, sz = p.z;
    for (const ox of [-0.5, 0.5]) SWING_E.addQ(sx + ox, sy - Math.cos(phi) * L / 2, sz + Math.sin(phi) * L / 2, 0.05, L, 0.05, _iq, 2.6 * on + 0.03, 0.3 * on, 1.6 * on + 0.02);
    const seatY = sy - Math.cos(phi) * L, seatZ = sz + Math.sin(phi) * L;
    SWING_E.addQ(sx, seatY, seatZ, 1.15, 0.08, 0.42, _iq, 0.2 * on, 2.2 * on + 0.03, 2.6 * on + 0.03);
    SWING_E.end();
    addPerson(sx, seatY - 0.2, seatZ, 0, 0.68, SHIRTS[4], SKINS[1]);
    if (on > 0) { LM.add(p.x, p.z, 6.5, 1.4 * on, 0.5 * on, 1.3 * on, p.y + 2); SPR_GLOW.add(p.x, p.y + 3, p.z, 9, 0.15, 0.06, 0.15, on); } }
  // all passengers added: close the people batches
  PEOPLE_B.end(); HEAD_B.end(); PROPS_E.end(); BALLOONS.end();
  BALLOON_LINES.geometry.setDrawRange(0, _bl * 2); BALLOON_LINES.geometry.attributes.position.needsUpdate = true;
});

// ---------------------------------------------------------------- vines with fairy lights over the rim
const VINES = [];
(() => {
  const cand = [];
  for (let j = 1; j < GNZ - 1; j++) for (let i = 1; i < GNX - 1; i++) {
    const k = j * GNX + i; if (T_TOP[k] === NOCOL || T_WATER[k]) continue;
    const z = GZ0 + j + 0.5, x = GX0 + i + 0.5;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (T_TOP[(j + dj) * GNX + i + di] === NOCOL) { cand.push({ x, z, nx: di, nz: dj, top: T_TOP[k] }); break; }
    }
  }
  const sel = [];
  for (let n = 0; n < 4000 && sel.length < 80; n++) {
    const c = cand[Math.floor(rnd() * cand.length)];
    if (c.z < -25 && rnd() < 0.7) continue;
    if (sel.some(s => Math.hypot(s.x - c.x, s.z - c.z) < 2.4)) continue;
    sel.push(c);
  }
  for (const c of sel) {
    const L = rnd(2.5, 11), n = Math.floor(L / 0.32);
    const x0 = c.x + c.nx * 0.62, z0 = c.z + c.nz * 0.62;
    const v = { list: [], x: x0, z: z0, seed: rnd(0, 100), warm: rnd() < 0.7 };
    for (let k = 0; k < n; k++) {
      const y = c.top - 0.15 - k * 0.32;
      const ox = Math.sin(k * 0.9 + v.seed) * 0.12, oz = Math.cos(k * 0.7 + v.seed) * 0.12;
      SB_LEAF.add(x0 + ox + c.nx * 0.1, y, z0 + oz + c.nz * 0.1, 0.22, 0.22, 0.22, [0.03, 0.075, 0.025]);
      if (k % 2 === 1) v.list.push({ bi: BULBS.add(x0 + ox + c.nx * 0.22, y, z0 + oz + c.nz * 0.22, 0.07), k });
    }
    VINES.push(v);
  }
})();
UPDATERS.push((t) => {
  for (const v of VINES) {
    const on = onAt(t, v.x, v.z, v.seed);
    for (const B of v.list) {
      const tw = (0.55 + 0.45 * Math.sin(t * 2.7 + B.k * 1.3 + v.seed)) * on;
      if (v.warm) BULBS.set(B.bi, 2.4 * tw, 1.5 * tw, 0.55 * tw); else BULBS.set(B.bi, 1.2 * tw, 1.6 * tw, 2.6 * tw);
    }
  }
});

// ---------------------------------------------------------------- FIREWORKS FINALE
const FW_SPECS = [
  [11.0, -26, 34, -52, 'peony', 0.0], [11.22, 22, 38, -58, 'ring', 0.55], [11.45, 0, 46, -66, 'willow', 0.11],
  [11.65, -40, 30, -36, 'peony', 0.83], [11.9, 36, 31, -40, 'crackle', 0.33], [12.1, -12, 41, -48, 'peony', 0.6],
  [12.3, 12, 33, -32, 'ring', 0.95], [12.48, -30, 43, -70, 'willow', 0.12], [12.64, 30, 45, -64, 'peony', 0.72],
  [12.8, -4, 29, -28, 'crackle', 0.15], [12.95, -20, 36, -40, 'peony', 0.45], [13.1, 18, 38, -46, 'peony', 0.0],
  [13.25, 0, 50, -56, 'willow', 0.1], [13.4, -38, 35, -56, 'ring', 0.8], [13.5, 40, 37, -50, 'peony', 0.5],
];
const FW_TYPES = {
  peony: { n: 230, v: 17, k: 1.8, g: 5, life: 1.9, J: 6, dt: 0.035 },
  ring: { n: 130, v: 19, k: 1.8, g: 4, life: 1.7, J: 6, dt: 0.035 },
  willow: { n: 190, v: 11.5, k: 1.3, g: 7, life: 3.0, J: 11, dt: 0.06 },
  crackle: { n: 170, v: 14, k: 2.0, g: 5, life: 1.6, J: 4, dt: 0.035 },
};
const FWS = FW_SPECS.map(([tb, x, y, z, type, hue], idx) => {
  const T = FW_TYPES[type], dirs = [];
  const fr = mulberry32(1000 + idx);
  if (type === 'ring') {
    const ax = fr() * TAU, tilt = 0.5 + fr() * 0.6;
    for (let i = 0; i < T.n; i++) {
      const a = i / T.n * TAU; let dx = Math.cos(a), dy = Math.sin(a) * Math.cos(tilt), dz = Math.sin(a) * Math.sin(tilt);
      const cx = Math.cos(ax), sx = Math.sin(ax); const ndx = dx * cx - dz * sx, ndz = dx * sx + dz * cx; dirs.push([ndx, dy, ndz, 0.96 + fr() * 0.08]);
    }
  } else {
    for (let i = 0; i < T.n; i++) {
      const yy = 1 - 2 * (i + 0.5) / T.n, r = Math.sqrt(1 - yy * yy), a = i * 2.39996 + fr() * 0.3;
      dirs.push([Math.cos(a) * r, yy, Math.sin(a) * r, 0.88 + fr() * 0.16]);
    }
  }
  const lx = x * 0.55 + (fr() - 0.5) * 10, lz = z * 0.45 + (fr() - 0.5) * 8;
  const ly = Math.max(topAt(lx, lz), GROUND_Y);
  return { tb, x, y, z, type, T, hue, dirs, lx, ly: ly < 0 ? GROUND_Y : ly, lz, two: fr() < 0.4, seed: idx * 7.7 };
});
UPDATERS.push((t) => {
  const lights = [];
  const fwLight = [0, 0, 0];
  for (const F of FWS) {
    const T = F.T;
    // rocket
    const tl = F.tb - 0.95;
    if (t > tl && t < F.tb) {
      const u = (t - tl) / 0.95, e = 1 - (1 - u) * (1 - u);
      for (let j = 0; j < 10; j++) {
        const uj = Math.max(0, u - j * 0.025), ej = 1 - (1 - uj) * (1 - uj);
        const x = lerp(F.lx, F.x, ej), y = lerp(F.ly, F.y, ej), z = lerp(F.lz, F.z, ej);
        SPR_SPARK.add(x + Math.sin(j * 3 + t * 20) * 0.08 * j, y, z, 0.32 - j * 0.02, 2.4, 1.5, 0.5, (1 - j / 10) * 1.2);
      }
      if (u < 0.15) SPR_GLOW.add(F.lx, F.ly + 0.5, F.lz, 3, 1.0, 0.6, 0.2, 1 - u / 0.15);
    }
    const tau = t - F.tb;
    if (tau < 0 || tau > T.life + 2.5) continue;
    const col = hueRGB(F.hue, 0.85, 1), col2 = hueRGB(F.hue + 0.5, 0.85, 1);
    if (tau < T.life) {
      for (let i = 0; i < F.dirs.length; i++) {
        const D = F.dirs[i], v = T.v * D[3];
        const c = (F.two && i % 2) ? col2 : col;
        for (let j = 0; j < T.J; j++) {
          const tj = tau - j * T.dt; if (tj < 0) break;
          const fall = (1 - Math.exp(-T.k * tj)) / T.k;
          const x = F.x + D[0] * v * fall, y = F.y + D[1] * v * fall - 0.5 * T.g * tj * tj, z = F.z + D[2] * v * fall;
          let b = Math.pow(1 - tau / T.life, 1.3) * Math.pow(0.72, j);
          b *= 0.06 + 0.94 * Math.pow(smooth(0.02, 0.3, tau), 1.5);
          if (tj < 0.08) b *= 1.4;
          if (F.type === 'crackle' && tau > T.life * 0.55) b *= hash1(i * 13 + Math.floor(t * 30)) > 0.5 ? 2.2 : 0.05;
          const wm = smooth(0, 0.28, tj);
          const r = lerp(2.2, c[0] * 2.4, wm), g = lerp(2.1, c[1] * 2.4, wm), bb = lerp(1.9, c[2] * 2.4, wm);
          if (F.type === 'willow') SPR_SPARK.add(x, y, z, 0.34 - j * 0.015, 2.6, 1.5, 0.45, b * 0.9);
          else SPR_SPARK.add(x, y, z, 0.38 - j * 0.03, r, g, bb, b);
        }
      }
    }
    // flash + light
    const fl = Math.exp(-tau * 2.6);
    const lc = F.type === 'willow' ? [1.0, 0.6, 0.2] : col;
    if (tau < 0.25) SPR_GLOW.add(F.x, F.y, F.z, 5 + 12 * tau, lc[0] * 0.7 + 0.12, lc[1] * 0.7 + 0.12, lc[2] * 0.7 + 0.12, (1 - tau / 0.25) * 0.45);
    if (tau < T.life) SPR_GLOW.add(F.x, F.y, F.z, 24, lc[0] * 0.06, lc[1] * 0.06, lc[2] * 0.06, fl);
    lights.push({ F, I: fl, c: lc });
    fwLight[0] += lc[0] * fl; fwLight[1] += lc[1] * fl; fwLight[2] += lc[2] * fl;
  }
  // smoke lit by the bursts
  for (const F of FWS) {
    const tau = t - F.tb; if (tau < 0.05) continue;
    const own = F.type === 'willow' ? [1.0, 0.6, 0.2] : hueRGB(F.hue, 0.85, 1);
    const fl = Math.exp(-tau * 1.8) * 0.9 + Math.exp(-tau * 7) * 1.5;
    for (let j = 0; j < 18; j++) {
      const D = F.dirs[(j * 13) % F.dirs.length];
      const spread = F.T.v * 0.5 * (1 - Math.exp(-0.9 * tau));
      const x = F.x + D[0] * spread + 0.9 * tau, y = F.y + D[1] * spread * 0.8 + 0.25 * tau - 1, z = F.z + D[2] * spread;
      const a = 0.2 * smooth(0, 0.4, tau);
      const r = 0.012 + own[0] * fl * 0.25 + fwLight[0] * 0.03, g = 0.012 + own[1] * fl * 0.25 + fwLight[1] * 0.03, b = 0.02 + own[2] * fl * 0.25 + fwLight[2] * 0.03;
      SPR_SMOKE.add(x, y, z, 5 + 3.5 * tau, Math.min(r, 1.5), Math.min(g, 1.5), Math.min(b, 1.5), a);
    }
  }
  lights.sort((a, b) => b.I - a.I);
  for (let k = 0; k < 3; k++) {
    const L = lights[k];
    if (!L) { setPL(13 + k, 0, -100, 0, [0, 0, 0], 0, 1); continue; }
    setPL(13 + k, L.F.x, L.F.y, L.F.z, L.c, 3800 * L.I, 190);
    LM.add(L.F.x * 0.6, L.F.z * 0.5, 50, L.c[0] * 0.08 * L.I, L.c[1] * 0.08 * L.I, L.c[2] * 0.08 * L.I, 6);
  }
});
