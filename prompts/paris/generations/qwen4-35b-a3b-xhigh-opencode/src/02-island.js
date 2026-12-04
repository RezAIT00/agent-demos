// ---------- island layout constants ----------
const ISLE = { rx: 62, rz: 52 };          // superellipse radii of the island top
const TOWER_POS = new THREE.Vector3(-2, 0, -8);

// river centerline (front of island, +z side), gentle S curve
const riverCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-100, 0, 24),
  new THREE.Vector3(-62, 0, 36),
  new THREE.Vector3(-25, 0, 42),
  new THREE.Vector3(8, 0, 37),
  new THREE.Vector3(38, 0, 41),
  new THREE.Vector3(66, 0, 33),
  new THREE.Vector3(100, 0, 22),
]);
const RIVER_HALF = 6.0;   // water half width
const QUAY_W = 1.6;       // quay wall thickness

function riverFrame(u) {
  const p = riverCurve.getPointAt(u);
  const tan = riverCurve.getTangentAt(u);
  const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize(); // left normal
  return { p, tan, nrm };
}
// signed distance-ish from river centerline (approx via sampling)
const riverSamples = [];
for (let i = 0; i <= 160; i++) riverSamples.push(riverCurve.getPointAt(i / 160));
function distToRiver(x, z) {
  let best = 1e9;
  for (let i = 0; i < riverSamples.length; i++) {
    const s = riverSamples[i];
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < best) best = d;
  }
  return best;
}
function inIsland(x, z, margin = 0) {
  const ax = Math.abs(x) / (ISLE.rx - margin), az = Math.abs(z) / (ISLE.rz - margin);
  return Math.pow(ax, 3) + Math.pow(az, 3) <= 1;
}

// ---------- top tiles ----------
const tileBatch = new Batch(BOX, MAT.stone);
{
  const TS = 3.4; // tile size
  for (let gx = -19; gx <= 19; gx++) {
    for (let gz = -16; gz <= 16; gz++) {
      const x = gx * TS + rr(-0.15, 0.15), z = gz * TS + rr(-0.15, 0.15);
      if (!inIsland(x, z, 0.5)) continue;
      const dR = distToRiver(x, z);
      if (dR < RIVER_HALF + QUAY_W + 0.6) continue; // river channel
      // zone-based tint
      let col;
      const yard = (Math.abs(x + 2) < 44 && z > -46 && z < 12);
      const quayZone = dR < RIVER_HALF + QUAY_W + 4.2;
      if (quayZone) col = pick(STONE_TINTS);
      else if (yard) col = rnd() < 0.9 ? pick([0x9d7f57, 0x92744e, 0xa6875e, 0x8a6d49]) : pick([0x977a52, 0x8f7450]);
      else if (rnd() < 0.26) col = pick([0x9a938a, 0x8d867d]); // boulevard paving
      else col = pick([0x77854e, 0x6f7d49, 0x82904f, 0x74814d]); // grass
      tileBatch.addBox(x, -0.75 + rr(-0.06, 0.06), z, TS * 1.07, 1.5, TS * 1.07, col);
    }
  }
}

// ---------- layered rock underside ----------
const rockBatch = new Batch(BOX, MAT.rock);
{
  const layers = 13;
  for (let i = 0; i < layers; i++) {
    const f = i / (layers - 1);
    const y = -1.5 - i * 1.85;
    const shrink = 1 - Math.pow(f, 1.25) * 0.92;
    // ring of chunky boxes following the island outline
    const steps = Math.max(8, Math.round(30 * shrink));
    for (let a = 0; a < steps; a++) {
      const ang = (a / steps) * Math.PI * 2 + i * 0.37;
      const rad = (0.55 + 0.45 * Math.pow(1 - f, 0.8));
      const x = Math.sign(Math.cos(ang)) * Math.pow(Math.abs(Math.cos(ang)), 0.66) * ISLE.rx * shrink * rad + rr(-1.2, 1.2);
      const z = Math.sign(Math.sin(ang)) * Math.pow(Math.abs(Math.sin(ang)), 0.66) * ISLE.rz * shrink * rad + rr(-1.2, 1.2);
      if (!inIsland(x * 0.9, z * 0.9, 1)) continue;
      const s = rr(3.2, 5.4) * (0.5 + shrink * 0.6);
      rockBatch.addBox(x, y + rr(-0.5, 0.5), z, s, rr(1.6, 2.6), s * rr(0.8, 1.2), pick(ROCK_TINTS), rr(-0.2, 0.2));
    }
    // filler mass toward center for deeper layers
    if (f > 0.25) {
      const n = Math.round(10 * shrink);
      for (let k = 0; k < n; k++) {
        const x = rr(-ISLE.rx * shrink, ISLE.rx * shrink), z = rr(-ISLE.rz * shrink, ISLE.rz * shrink);
        const s = rr(3, 5.5) * (0.5 + shrink * 0.5);
        rockBatch.addBox(x, y + rr(-0.5, 0.5), z, s, rr(1.6, 2.8), s, pick(ROCK_TINTS));
      }
    }
  }
  // a few detached floating chunks below
  for (let k = 0; k < 6; k++) {
    const x = rr(-28, 28), z = rr(-24, 24);
    rockBatch.addBox(x, rr(-26, -16), z, rr(2, 4.2), rr(1.5, 3), rr(2, 4.2), pick(ROCK_TINTS), rr(-0.4, 0.4));
  }
}

// ---------- water ribbon ----------
// clip the ribbon to the island footprint so water never floats in the void
const WATER_U0 = (() => {
  for (let i = 0; i <= 400; i++) { const p = riverCurve.getPointAt(i / 400); if (inIsland(p.x, p.z, -1.5)) return i / 400; }
  return 0.1;
})();
const WATER_U1 = (() => {
  for (let i = 400; i >= 0; i--) { const p = riverCurve.getPointAt(i / 400); if (inIsland(p.x, p.z, -1.5)) return i / 400; }
  return 0.9;
})();
const WATER_SEGS = 150;
const waterGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array((WATER_SEGS + 1) * 2 * 3);
  const idx = [];
  for (let i = 0; i < WATER_SEGS; i++) {
    const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
    idx.push(a, c, b, b, c, d);
  }
  waterGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  waterGeo.setIndex(idx);
  waterGeo.computeVertexNormals();
}
const water = new THREE.Mesh(waterGeo, MAT.water);
water.receiveShadow = true;
water.frustumCulled = false;

function poseWater(t) {
  const pos = waterGeo.attributes.position;
  const w = RIVER_HALF + QUAY_W + 0.4;
  for (let i = 0; i <= WATER_SEGS; i++) {
    const u = WATER_U0 + (WATER_U1 - WATER_U0) * (i / WATER_SEGS);
    const f = riverFrame(u);
    const lx = f.p.x + f.nrm.x * w, lz = f.p.z + f.nrm.z * w;
    const rx = f.p.x - f.nrm.x * w, rz = f.p.z - f.nrm.z * w;
    const wave = (x, z) => -0.55 + 0.07 * Math.sin(x * 0.55 + t * 2.1) * Math.cos(z * 0.5 - t * 1.6) + 0.04 * Math.sin((x + z) * 0.9 - t * 3.1);
    pos.setXYZ(i * 2, lx, wave(lx, lz), lz);
    pos.setXYZ(i * 2 + 1, rx, wave(rx, rz), rz);
  }
  pos.needsUpdate = true;
  waterGeo.computeVertexNormals();
}

// ---------- quays ----------
const quayBatch = new Batch(BOX, MAT.stone);
{
  const N = 96;
  for (let i = 0; i <= N; i++) {
    const f = riverFrame(i / N);
    if (!inIsland(f.p.x, f.p.z, -1)) continue;
    for (const side of [1, -1]) {
      const x = f.p.x + f.nrm.x * side * (RIVER_HALF + QUAY_W * 0.5);
      const z = f.p.z + f.nrm.z * side * (RIVER_HALF + QUAY_W * 0.5);
      // skip where the bridge crosses (bridge at x ~ 18)
      if (Math.abs(x - 18) < 4.2 && Math.abs(z - 38) < 12) continue;
      const ang = Math.atan2(f.tan.x, f.tan.z);
      quayBatch.addBox(x, -0.35, z, QUAY_W, 2.1, 2.35, pick(STONE_TINTS), ang);
      // coping stones
      quayBatch.addBox(x, 0.62, z, QUAY_W + 0.35, 0.42, 2.4, pick(STONE_TINTS), ang);
    }
  }
  // end caps where the channel meets the island silhouette
  for (const [u, s] of [[WATER_U0, -1], [WATER_U1, 1]]) {
    const f = riverFrame(u);
    const ang = Math.atan2(f.tan.x, f.tan.z);
    const ex = f.p.x + f.tan.x * s * 0.5, ez = f.p.z + f.tan.z * s * 0.5;
    quayBatch.addBox(ex, -0.35, ez, (RIVER_HALF + QUAY_W) * 2 + 1.4, 2.3, 1.1, pick(STONE_TINTS), ang);
    quayBatch.addBox(ex, 0.75, ez, (RIVER_HALF + QUAY_W) * 2 + 1.8, 0.4, 1.4, pick(STONE_TINTS), ang);
  }
}

// ---------- arched bridge (crosses river at x=18) ----------
const bridgeBatch = new Batch(BOX, MAT.stone);
const BR = { x: 18, z0: 26.5, z1: 49.5, deckY: 1.15 };
function bridgeDeckY(z) {
  const u = (z - BR.z0) / (BR.z1 - BR.z0);
  if (u <= 0 || u >= 1) return 0.1;
  return BR.deckY * Math.pow(Math.sin(Math.PI * u), 0.55);
}
{
  const N = 42;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const z = BR.z0 + (BR.z1 - BR.z0) * u;
    const y = bridgeDeckY(z);
    bridgeBatch.addBox(BR.x, y + 0.1, z, 5.4, 0.55, 0.78, pick(STONE_TINTS));
    bridgeBatch.addBox(BR.x - 2.5, y + 0.62, z, 0.45, 0.8, 0.78, pick(STONE_TINTS));
    bridgeBatch.addBox(BR.x + 2.5, y + 0.62, z, 0.45, 0.8, 0.78, pick(STONE_TINTS));
    bridgeBatch.addBox(BR.x - 2.5, y + 1.08, z, 0.62, 0.2, 0.78, pick(STONE_TINTS));
    bridgeBatch.addBox(BR.x + 2.5, y + 1.08, z, 0.62, 0.2, 0.78, pick(STONE_TINTS));
  }
  // three arch rings with spandrel walls filling up to the deck
  const archZ = [31.0, 38.0, 45.0];
  for (const cz of archZ) {
    const R = 2.8;
    for (let a = 0; a <= 20; a++) {
      const th = Math.PI * (a / 20);
      const zz = cz + Math.cos(th) * R;
      const yy = -0.75 + Math.sin(th) * (R * 0.62);
      for (const sx of [-2.2, 2.2]) {
        bridgeBatch.addBox(BR.x + sx, yy, zz, 0.9, 0.8, 0.8, pick(STONE_TINTS));
        const top = bridgeDeckY(zz) - 0.12;
        const hgt = top - yy;
        if (hgt > 0.45) bridgeBatch.addBox(BR.x + sx, yy + hgt / 2, zz, 0.8, hgt, 0.72, pick(STONE_TINTS));
      }
    }
  }
  // piers between the arch openings
  for (const pz of [34.5, 41.5]) {
    const top = bridgeDeckY(pz) - 0.1;
    bridgeBatch.addBox(BR.x, (top - 0.9) / 2, pz, 4.6, top + 0.9, 1.0, pick(STONE_TINTS));
  }
  // abutments / ramps
  for (const [zz, dir] of [[BR.z0 - 1.2, -1], [BR.z1 + 1.2, 1]]) {
    for (let k = 0; k < 4; k++) {
      bridgeBatch.addBox(BR.x, 0.55 - k * 0.28, zz + dir * k * 1.1, 5.6, 0.6, 1.2, pick(STONE_TINTS));
    }
  }
}

// ---------- water glints ----------
const glints = new DynBatch(BOX, MAT.glint, 60, { shadow: false, receive: false });
const glintData = [];
for (let i = 0; i < 60; i++) {
  const u = rnd();
  const f = riverFrame(u);
  const off = rr(-RIVER_HALF + 1, RIVER_HALF - 1);
  glintData.push({ x: f.p.x + f.nrm.x * off, z: f.p.z + f.nrm.z * off, ph: rr(0, 6.28), s: rr(0.5, 1.1) });
}
function poseGlints(t) {
  for (let i = 0; i < glintData.length; i++) {
    const g = glintData[i];
    const k = Math.max(0, Math.sin(t * 1.8 + g.ph));
    const s = Math.pow(k, 3) * g.s;
    if (s < 0.05) { glints.hide(i); continue; }
    glints.set(i, g.x, -0.42 + 0.05 * Math.sin(t * 2 + g.ph), g.z, s * 1.6, 0.06, s * 0.5, 0.4);
  }
  glints.flush();
}