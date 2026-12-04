// ---------- Haussmann buildings ----------
const bldBatch = new Batch(BOX, MAT.plaster);
const roofBatch = new Batch(BOX, MAT.zinc);
const winBatch = new Batch(BOX, MAT.window);
const chimBatch = new Batch(BOX, MAT.stone);

function addBuilding(cx, cz, w, d, h, facing) {
  // facing: radians, direction the facade looks
  const ry = facing;
  const tint = pick(PLASTER_TINTS);
  // main block
  dummy.position.set(cx, h / 2, cz); dummy.rotation.set(0, ry, 0); dummy.scale.set(w, h, d);
  dummy.updateMatrix(); bldBatch.add(dummy.matrix.clone(), tint);
  // cornice
  dummy.position.set(cx, h + 0.15, cz); dummy.scale.set(w + 0.5, 0.5, d + 0.5);
  dummy.updateMatrix(); bldBatch.add(dummy.matrix.clone(), pick(PLASTER_TINTS));
  // mansard zinc roof
  dummy.position.set(cx, h + 1.1, cz); dummy.scale.set(w * 0.92, 1.7, d * 0.92);
  dummy.updateMatrix(); roofBatch.add(dummy.matrix.clone(), pick(ZINC_TINTS));
  dummy.position.set(cx, h + 2.15, cz); dummy.scale.set(w * 0.7, 0.7, d * 0.7);
  dummy.updateMatrix(); roofBatch.add(dummy.matrix.clone(), pick(ZINC_TINTS));
  // chimneys on the roof
  const nCh = 2 + Math.floor(rnd() * 2);
  for (let k = 0; k < nCh; k++) {
    const lx = rr(-w * 0.32, w * 0.32), lz = rr(-d * 0.25, d * 0.25);
    const wx = cx + lx * Math.cos(ry) + lz * Math.sin(ry);
    const wz = cz - lx * Math.sin(ry) + lz * Math.cos(ry);
    chimBatch.addBox(wx, h + 2.9, wz, 0.55, 1.5, 0.55, pick(STONE_TINTS), ry);
    chimBatch.addBox(wx, h + 3.7, wz, 0.75, 0.25, 0.75, pick(STONE_TINTS), ry);
  }
  // windows on the facade (front face) + both sides
  const floors = Math.max(3, Math.floor(h / 2.6));
  const fw = Math.max(3, Math.floor(w / 2.4));
  for (let f = 1; f <= floors; f++) {
    const y = f * (h / (floors + 0.6)) - 0.5;
    const nFront = fw;
    for (let k = 0; k < nFront; k++) {
      const lx = (k - (nFront - 1) / 2) * (w / (nFront + 0.4));
      const wx = cx + lx * Math.cos(ry) + (d / 2 + 0.06) * Math.sin(ry);
      const wz = cz - lx * Math.sin(ry) + (d / 2 + 0.06) * Math.cos(ry);
      winBatch.addBox(wx, y, wz, 0.85, 1.35, 0.18, undefined, ry);
      if (rnd() < 0.3) winBatch.addBox(wx, y, wz, 1.05, 0.18, 0.22, undefined, ry); // lintel
    }
    const sideN = Math.max(2, Math.floor(d / 3));
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < sideN; k++) {
        const lz = (k - (sideN - 1) / 2) * (d / (sideN + 0.4));
        const wx = cx + (w / 2 + 0.06) * sgn * Math.cos(ry) + lz * Math.sin(ry);
        const wz = cz - (w / 2 + 0.06) * sgn * Math.sin(ry) + lz * Math.cos(ry);
        winBatch.addBox(wx, y, wz, 0.18, 1.35, 0.85, undefined, ry);
      }
    }
  }
  // ground-floor arcade hint: darker band
  dummy.position.set(cx + (d / 2 + 0.04) * Math.sin(ry), 1.0, cz + (d / 2 + 0.04) * Math.cos(ry));
  dummy.rotation.set(0, ry, 0); dummy.scale.set(w * 0.98, 0.5, 0.12);
  dummy.updateMatrix(); bldBatch.add(dummy.matrix.clone(), 0x8a7a63);
}

// rows around the island: back, left, right, front strip
{
  // back row (facing +z, toward tower)
  let x = -50;
  while (x < 46) {
    const w = rr(9, 14), d = rr(6.5, 8.5), h = rr(10.5, 13.5);
    const cx = x + w / 2, cz = -47 + rr(-1.5, 1.5);
    if (inIsland(cx, cz, 2)) addBuilding(cx, cz, w, d, h, 0);
    x += w + rr(1.5, 4.5);
  }
  // left row (facing +x)
  let z = -36;
  while (z < 22) {
    const w = rr(8, 12), d = rr(6.5, 8), h = rr(10, 13);
    const cx = -55 + rr(-1.5, 1.5), cz = z + w / 2;
    if (inIsland(cx, cz, 2)) addBuilding(cx, cz, d, w, h, Math.PI / 2);
    z += w + rr(1.5, 4);
  }
  // right row (facing -x)
  z = -34;
  while (z < 18) {
    const w = rr(8, 12), d = rr(6.5, 8), h = rr(10, 13);
    const cx = 55 + rr(-1.5, 1.5), cz = z + w / 2;
    if (inIsland(cx, cz, 2)) addBuilding(cx, cz, d, w, h, -Math.PI / 2);
    z += w + rr(1.5, 4);
  }
  // front strip buildings (far bank), facing -z
  for (const bx of [-42, -28, 34, 47]) {
    const w = rr(8, 11), d = rr(6, 7.5), h = rr(9.5, 12);
    if (inIsland(bx, 49.5, 1)) addBuilding(bx, 49.5 + rr(-0.8, 0.8), w, d, h, Math.PI);
  }
  // a couple of institutional buildings flanking the tower (palais de Chaillot style, far side)
  addBuilding(-38, -20, 16, 7, 12.5, Math.PI / 2.6);
  addBuilding(36, -24, 15, 7, 12, -Math.PI / 3);
}

// ---------- trees along boulevards ----------
const trunkBatch = new Batch(BOX, MAT.wood);
const leafBatch = new Batch(BOX, MAT.leaf);
function addTree(x, z, s = 1) {
  trunkBatch.addBox(x, 0.9 * s, z, 0.45 * s, 1.8 * s, 0.45 * s, pick(WOOD_TINTS));
  const n = 1 + Math.floor(rnd() * 2);
  for (let k = 0; k < n; k++) {
    leafBatch.addBox(x + rr(-0.5, 0.5) * s, (2.1 + k * 0.9) * s, z + rr(-0.5, 0.5) * s,
      rr(1.6, 2.4) * s, rr(1.4, 2.0) * s, rr(1.6, 2.4) * s, pick(LEAF_TINTS), rr(0, 1.5));
  }
}
{
  // boulevard trees: ring between buildings and yard/quay
  const treeSpots = [];
  for (let a = 0; a < 26; a++) { // back & sides arc
    const ang = Math.PI * (0.08 + 0.84 * (a / 25));
    treeSpots.push([Math.cos(ang) * -52, Math.sin(ang) * -44]);
  }
  for (let i = 0; i < 8; i++) treeSpots.push([-40 + i * 10.5, 47.5]); // front strip
  for (let i = 0; i < 7; i++) treeSpots.push([-46 + i * 3.4, -14 + i * 8]); // left avenue
  for (let i = 0; i < 7; i++) treeSpots.push([45 - i * 3.2, -16 + i * 8.2]); // right avenue
  for (const [x, z] of treeSpots) {
    if (!inIsland(x, z, 3)) continue;
    if (distToRiver(x, z) < RIVER_HALF + 3.5) continue;
    if (Math.hypot(x - TOWER_POS.x, z - TOWER_POS.z) < 17) continue;
    addTree(x + rr(-1, 1), z + rr(-1, 1), rr(0.85, 1.25));
  }
}

// ---------- yard props: girder stacks, sheds, steam engine, forge ----------
const girderBatch = new Batch(BOX, MAT.iron);
const propBatch = new Batch(BOX, MAT.wood);
{
  // girder stacks: long rusty beams in tidy piles
  const stacks = [[-34, -26, 0.3], [-26, -34, 0.15], [22, -30, -0.2], [30, -18, 0.5], [-40, -6, 0.1], [14, -42, 0]];
  for (const [sx, sz, ry] of stacks) {
    const rows = 3, cols = 4 + Math.floor(rnd() * 3);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols - r; c++) {
        const len = rr(6, 9);
        const lx = (c - (cols - 1) / 2) * 1.15 + rr(-0.1, 0.1);
        const wx = sx + lx * Math.cos(ry), wz = sz - lx * Math.sin(ry);
        girderBatch.addBox(wx, 0.45 + r * 0.62, wz, len, 0.5, 0.5, pick(IRON_TINTS), ry);
        girderBatch.addBox(wx, 0.45 + r * 0.62, wz, len, 0.14, 0.75, pick(IRON_TINTS), ry); // flange
      }
    }
  }
  // wooden sheds
  const sheds = [[-18, -38, 0.2], [26, -40, -0.3], [-44, -30, 0.9], [40, -34, 0.4]];
  for (const [sx, sz, ry] of sheds) {
    const w = rr(5, 7.5), d = rr(4, 5.5), h = rr(2.6, 3.4);
    dummy.position.set(sx, h / 2, sz); dummy.rotation.set(0, ry, 0); dummy.scale.set(w, h, d);
    dummy.updateMatrix(); propBatch.add(dummy.matrix.clone(), pick(WOOD_TINTS));
    // gable roof: two tilted slabs
    for (const s of [-1, 1]) {
      dummy.position.set(sx + s * w * 0.24 * Math.cos(ry), h + 0.55, sz - s * w * 0.24 * Math.sin(ry));
      dummy.rotation.set(0, ry, s * 0.62); dummy.scale.set(w * 0.62, 0.3, d + 0.8);
      dummy.updateMatrix(); propBatch.add(dummy.matrix.clone(), pick([0x6f5a40, 0x7d6748, 0x5f4c36]));
    }
  }
  // steam engine: body, boiler, big flywheel, chimney
  {
    const ex = 6, ez = -30;
    propBatch.addBox(ex, 1.1, ez, 3.4, 2.2, 2.2, 0x4a4640);           // body
    girderBatch.addBox(ex - 2.6, 0.9, ez, 1.6, 1.8, 1.8, 0x55504a);   // boiler
    girderBatch.addBox(ex - 2.6, 2.6, ez, 0.55, 2.2, 0.55, 0x3d3a36); // chimney
    girderBatch.addBox(ex - 2.6, 3.85, ez, 0.8, 0.3, 0.8, 0x33302d);
    propBatch.addBox(ex + 1.9, 0.8, ez + 1.35, 0.4, 1.6, 0.4, 0x5a544c); // wheel post
    girderBatch.addBox(ex + 0.9, 1.2, ez + 2.0, 0.35, 0.35, 1.2, 0x4c4741);
  }
  // forge / brazier with glowing coals
  propBatch.addBox(-8, 0.6, -22, 2.6, 1.2, 1.8, 0x5c5348);
}
const forgeCoals = new Batch(BOX, MAT.coal);
forgeCoals.addBox(-8, 1.28, -22, 1.9, 0.25, 1.2, undefined);