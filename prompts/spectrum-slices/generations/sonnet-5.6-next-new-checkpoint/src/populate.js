// ───────────────────────── what grows and stands in each land ─────────────────────────
const NV = { maple: 7, jungle: 9, palm: 4, house: 7, tower: 14, hoodoo: 5, boulder: 4, pumpkin: 5 };

function defineAssets() {
  for (let i = 0; i < NV.maple; i++) defAsset('maple' + i, [0, 1, 2].map((l) => mapleTree(100 + i, l, i)), [150, 560, 14000], 2);
  for (let i = 0; i < NV.jungle; i++) {
    const bloom = i >= 6 ? i - 6 : (i === 5 ? 3 : -1);
    defAsset('jungle' + i, [0, 1, 2].map((l) => jungleTree(200 + i, l, bloom)), [140, 560, 14000], 2);
  }
  for (let i = 0; i < NV.palm; i++) defAsset('palm' + i, [0, 1, 2].map((l) => palmTree(300 + i, l)), [170, 700, 9000], 2);
  for (let i = 0; i < 3; i++) defAsset('fern' + i, [0, 1].map((l) => fernClump(320 + i, l)), [60, 150], 1);
  defAsset('banana', [bananaPlant(331)], [320], 1);
  for (let i = 0; i < 3; i++) defAsset('jacaranda' + i, [0, 1, 2].map((l) => jacarandaTree(340 + i, l)), [170, 600, 12000], 2);
  for (let i = 0; i < 3; i++) defAsset('juniper' + i, [0, 1].map((l) => juniper(350 + i, l)), [140, 3500], 1);
  for (let i = 0; i < 2; i++) defAsset('olive' + i, [0, 1].map((l) => oliveTree(360 + i, l)), [130, 3000], 1);
  for (let i = 0; i < 2; i++) defAsset('cypress' + i, [0, 1].map((l) => cypress(370 + i, l)), [220, 5000], 1);
  defAsset('sage', [shrub(380, [0x8a9a5a, 0x6a8040, 0xa8a860], T_JUNIPER, 0.8)], [320], 1);
  defAsset('shrubRed', [shrub(381, [0xc8481a, 0xe87a14, 0xa82a14], T_SHRUB, 1.0)], [420], 1);
  defAsset('shrubGold', [shrub(382, [0xe8a814, 0xf0c428, 0xc87c10], T_SHRUB, 0.9)], [420], 1);
  defAsset('shrubGreen', [shrub(383, [0x3a8a22, 0x58a82a, 0x2a6a22], T_SHRUB, 1.2)], [420], 1);
  defAsset('shrubFlower', [shrub(384, [0x4a8a2a, 0x6aa832], T_SHRUB, 0.9, 0xff4a8a)], [380], 1);
  defAsset('shrubFlower2', [shrub(385, [0x5a8a3a, 0x7aa842], T_SHRUB, 0.8, 0xffd21a)], [380], 1);
  for (let i = 0; i < 3; i++) defAsset('grass' + i, [grassTuft(390 + i, [0xffffff, 0xe8f0d0, 0xf8e8c0][i], 0.9, 0.55)], [75], 0);
  for (let i = 0; i < 3; i++) defAsset('wheat' + i, [wheatClump(400 + i)], [150], 0);
  for (let i = 0; i < 4; i++) defAsset('sun' + i, [sunflower(410 + i, 0), sunflower(410 + i, 1)], [55, 190], 1);
  for (let i = 0; i < 2; i++) defAsset('sunfar' + i, [sunflowerFar(420 + i)], [520], 0);
  defAsset('poppy', [poppyClump(430)], [90], 0);
  for (let i = 0; i < 3; i++) defAsset('lav' + i, [lavenderBush(440 + i, 0), lavenderBush(440 + i, 1)], [55, 300], 0);
  for (let i = 0; i < NV.pumpkin; i++) defAsset('pumpkin' + i, [pumpkin(450 + i, 0), pumpkin(450 + i, 1)], [90, 420], 1);
  for (let i = 0; i < NV.boulder; i++) {
    defAsset('rockRed' + i, [boulder(460 + i, 0xb4502a, 1)], [900], 1);
    defAsset('rockGrey' + i, [boulder(470 + i, 0x8a8072, 1)], [900], 1);
  }
  for (let i = 0; i < NV.hoodoo; i++) defAsset('hoodoo' + i, [hoodoo(480 + i, 0), hoodoo(480 + i, 1)], [330, 14000], 2);
  for (let i = 0; i < 4; i++) defAsset('coral' + i, [coralHead(490 + i * 3)], [170], 0);
  defAsset('pebble', [boulder(498, 0xd8c8a8, 0.16, M_PLAIN)], [45], 0);
  for (let i = 0; i < NV.house; i++) defAsset('house' + i, [timberHouse(500 + i, 0), timberHouse(500 + i, 1)], [380, 14000], 2);
  defAsset('chapel', [chapel()], [14000]);
  defAsset('barn', [barn(520)], [14000]);
  defAsset('farmhouse', [farmhouse()], [14000]);
  defAsset('windmillTower', [windmillTower()], [14000]);
  for (let i = 0; i < 6; i++) defAsset('adobe' + i, [adobeBlock(530 + i)], [14000]);
  defAsset('terrace', [gardenTerrace(540, 12)], [900]);
  defAsset('stonewall', [stoneWall(545, 8)], [420]);
  defAsset('fence', [railFence(8)], [380]);
  defAsset('temple', [temple(550)], [14000]);
  defAsset('monastery', [monastery(560)], [14000]);
  defAsset('lighthouse', [lighthouse()], [14000]);
  for (let i = 0; i < NV.tower; i++) defAsset('tower' + i, [tower(600 + i * 7, 0), tower(600 + i * 7, 1)], [650, 14000], 2);
  for (let i = 0; i < 3; i++) defAsset('rows' + i, [rowHouses(620 + i)], [14000]);
  defAsset('domed', [domedHall(630)], [14000]);
  defAsset('lamp', [lampPost()], [300], 0);
  defAsset('viaduct', [viaductSpan(15)], [14000]);
  defAsset('bridge', [cityBridge(30)], [14000]);
  for (let i = 0; i < 3; i++) defAsset('wisteria' + i, [wisteriaBay(640 + i)], [700]);
  defAsset('arch0', [rockArch(650, 31, 17, 2.4, 0.5)], [14000]);
  defAsset('arch1', [rockArch(651, 22, 15, 2.2, 0.55)], [14000]);
}

const hit = (list, u, v, pad = 0) => list.some((h) => Math.abs(u - h[0]) < h[2] + pad && Math.abs(v - h[1]) < h[3] + pad);

// jittered grid over a land between v0 and v1
function gridScatter(land, v0, v1, spacing, seed, fn) {
  const r = rng(seed);
  for (let v = v0; v < v1; v += spacing) {
    const hw = halfWidth(land, v);
    for (let u = -hw + spacing * 0.3; u < hw - spacing * 0.2; u += spacing) {
      const uu = u + r.range(-0.45, 0.45) * spacing, vv = v + r.range(-0.45, 0.45) * spacing;
      if (Math.abs(uu) > halfWidth(land, vv) - 1.2) continue;
      fn(uu, vv, r);
    }
  }
}
// density bands: dense along the flight, thinner far from it
const BANDS_V = [[R_TIP + 20, 2600, 2.2], [2600, 3900, 1.55], [3900, 6100, 1.0], [6100, 8200, 1.7], [8200, R_END, 3.0]];

function placeRed(S) {
  const L = RED;
  const village = [[canyonU(4525) - 19, 4525, 7, 26]];
  const arches = [[4497, 'arch0', 1.0], [4618, 'arch1', 1.05], [4720, 'arch0', 0.9], [4140, 'arch1', 1.3], [5200, 'arch0', 1.2], [5900, 'arch1', 1.6], [3300, 'arch0', 1.5], [2400, 'arch1', 1.4], [7300, 'arch0', 2.0]];
  for (const [v, name, s] of arches) S.add(L, name, canyonU(v), v, { y: v === 4497 ? -3.5 : -13, s, rot: -LANDS[L].azc - canyonU(v) / v });
  for (const [v0, v1, m] of BANDS_V) {
    gridScatter(L, v0, v1, 13 * m, 11, (u, v, r) => {
      const d = Math.abs(u - canyonU(v));
      const h = heightAt(L, u, v);
      if (d < 12 || hit(village, u, v, 3)) return;
      const p = r();
      if (p < 0.34) S.add(L, 'juniper' + r.int(0, 2), u, v, { rot: r() * TAU, s: r.range(0.55, 1.15) });
      else if (p < 0.52) S.add(L, 'rockRed' + r.int(0, 3), u, v, { rot: r() * TAU, s: r.range(0.7, 2.6) * Math.sqrt(m), dy: -0.2 });
      else if (p < 0.63 && d > 17) {
        const s = r.range(0.55, 1.25) * Math.sqrt(m);
        const [x, z] = world(L, u, v);
        if (clearOfCamera(x, z, h + 15 * s, 3 * s)) S.add(L, 'hoodoo' + r.int(0, NV.hoodoo - 1), u, v, { rot: r() * TAU, s, dy: -1 });
      }
    });
    gridScatter(L, v0, v1, 6.5 * m, 12, (u, v, r) => {
      const d = Math.abs(u - canyonU(v));
      if (d < 7 || hit(village, u, v, 2)) return;
      if (r() < 0.45) S.add(L, r() < 0.7 ? 'sage' : 'shrubGreen', u, v, { rot: r() * TAU, s: r.range(0.45, 1.0) });
    });
  }
  // hoodoo gardens framing the canyon mouth
  const r = rng(13);
  for (let i = 0; i < 90; i++) {
    const v = r.range(4300, 4760), side = r.sign();
    const u = canyonU(v) + side * r.range(19, 36);
    if (Math.abs(u) > halfWidth(L, v) - 2 || hit(village, u, v, 5)) continue;
    const s = r.range(0.4, 1.05);
    const [x, z] = world(L, u, v);
    if (clearOfCamera(x, z, heightAt(L, u, v) + 14 * s, 3 * s)) S.add(L, 'hoodoo' + r.int(0, 4), u, v, { rot: r() * TAU, s, dy: -1.2 });
  }
  // cliff village stepped into the western wall
  const rv = rng(14);
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 9 - row; k++) {
      const v = 4503 + k * 5.4 + row * 2.2 + rv.range(-0.6, 0.6);
      const du = -(10.5 + row * 4.3);
      const u = canyonU(v) + du;
      if (Math.abs(u) > halfWidth(L, v) - 3) continue;
      const y = -19 + row * 7.4;
      const [x, z] = world(L, u, v);
      const a = LANDS[L].azc + u / v;
      S.addWorld('adobe' + rv.int(0, 5), x, y, z, { rot: -a + Math.PI / 2 + rv.range(-0.18, 0.18), s: rv.range(0.9, 1.1) });
      // ledge under each dwelling
      S.addWorld('rockRed' + rv.int(0, 3), x - 0.4, y - 2.0, z, { rot: rv() * TAU, sx: 3.6, sy: 2.6, sz: 3.6 });
    }
  }
  for (let k = 0; k < 7; k++) {
    const v = 4550 + k * 12.5;
    for (let row = 0; row < 3; row++) {
      const u = canyonU(v) + 9.5 + row * 3.6;
      const a = LANDS[L].azc + u / v;
      S.add(L, 'terrace', u, v, { y: -20.4 + row * 3.3, rot: -a - Math.PI / 2 });
    }
  }
}

function villageHouses() {
  const out = [];
  const r = rng(21);
  for (let v = 4652; v < 4884; v += 12.5) {
    for (const side of [-1, 1]) {
      const vv = v + (side > 0 ? 5 : 0) + r.range(-1.5, 1.5);
      const u = roadU(vv) + side * r.range(7.6, 10.5);
      if (Math.abs(u) > halfWidth(ORANGE, vv) - 4.5) continue;
      if (pumpkinPatch(u, vv) > 0.1 || pumpkinPatch(u, vv + 4) > 0.1 || pumpkinPatch(u, vv - 4) > 0.1) continue;
      out.push([u, vv, 5, 5.6, side, r.int(0, NV.house - 1), r.range(-0.2, 0.2)]);
    }
  }
  return out;
}
function placeOrange(S) {
  const L = ORANGE;
  const houses = villageHouses();
  const chapelAt = [roadU(4812) - 11, 4814, 6, 12];
  const blocks = houses.concat([chapelAt]).concat(PUMPKIN_PATCHES.map((p) => [p[0], p[1], p[2], p[3]]));
  for (const [u, v, , , side, k, jr] of houses) {
    if (Math.abs(u - chapelAt[0]) < 9 && Math.abs(v - chapelAt[1]) < 13) continue;
    const a = LANDS[L].azc + u / v;
    const rot = -a + (side > 0 ? Math.PI : 0) + jr;
    S.add(L, 'house' + k, u, v, { rot, dy: 0.05 });
    const an = ASSETS['house' + k].anchor;
    if (an) {
      const [x, z] = world(L, u, v);
      CHIMNEYS.push([x + an[0] * Math.cos(rot) + an[2] * Math.sin(rot), heightAt(L, u, v) + 0.05 + an[1], z - an[0] * Math.sin(rot) + an[2] * Math.cos(rot)]);
    }
  }
  S.add(L, 'chapel', chapelAt[0], chapelAt[1], { rot: -LANDS[L].azc - chapelAt[0] / chapelAt[1] });
  // hamlets further along the road
  const rh = rng(22);
  for (const vc of [2300, 3350, 3900, 5500, 6300, 7600]) {
    for (let k = 0; k < 9; k++) {
      const v = vc + rh.range(-40, 40), u = rh.range(-0.6, 0.6) * halfWidth(L, v);
      S.add(L, 'house' + rh.int(0, 6), u, v, { rot: rh() * TAU });
      blocks.push([u, v, 6, 6]);
    }
  }
  const nv = NV.maple;
  for (const [v0, v1, m] of BANDS_V) {
    gridScatter(L, v0, v1, 5.6 * m, 23, (u, v, r) => {
      if (Math.abs(u - roadU(v)) < 4.6 && v > 3400 && v < 6600) return;
      if (hit(blocks, u, v, 2.6)) return;
      // colour grows in groves
      const grove = noise2(u / 26 + 5, v / 34);
      let k = Math.floor((grove + 1) * 5 + r() * 1.7) % nv;
      const s = r.range(0.62, 1.12) * (m > 1.5 ? 1.35 : 1);
      const [x, z] = world(L, u, v);
      const h = heightAt(L, u, v);
      if (!clearOfCamera(x, z, h + 11 * s, 4 * s)) return;
      if (r() < 0.04) S.add(L, 'cypress' + r.int(0, 1), u, v, { rot: r() * TAU, s: r.range(0.7, 1) });
      else S.add(L, 'maple' + k, u, v, { rot: r() * TAU, s, sy: r.range(0.85, 1.18), dy: -0.25 });
    });
    if (m < 2) gridScatter(L, v0, v1, 5.2 * m, 24, (u, v, r) => {
      if (Math.abs(u - roadU(v)) < 3.4 || hit(blocks, u, v, 1)) return;
      const p = r();
      if (p < 0.3) S.add(L, 'shrubRed', u, v, { rot: r() * TAU, s: r.range(0.5, 1.1) });
      else if (p < 0.5) S.add(L, 'shrubGold', u, v, { rot: r() * TAU, s: r.range(0.5, 1.1) });
      else if (p < 0.53) S.add(L, 'rockGrey' + r.int(0, 3), u, v, { rot: r() * TAU, s: r.range(0.4, 0.9) });
    });
  }
  // stone walls and fences line the road through the village
  for (let v = 4620; v < 4900; v += 8) {
    for (const side of [-1, 1]) {
      if (hash2i(Math.round(v), side, 3) < 0.35) continue;
      const u = roadU(v) + side * 3.4;
      const ang = Math.atan((roadU(v + 4) - roadU(v - 4)) / 8);
      const a = LANDS[L].azc + u / v;
      S.add(L, hash2i(Math.round(v), side, 4) < 0.55 ? 'stonewall' : 'fence', u, v, { rot: -a + Math.PI / 2 - ang });
    }
  }
  // the pumpkin harvest
  const rp = rng(25);
  for (const [pu, pv, hu, hv] of PUMPKIN_PATCHES) {
    for (let v = pv - hv; v < pv + hv; v += 1.25) for (let u = pu - hu; u < pu + hu; u += 1.15) {
      if (rp() < 0.28) continue;
      S.add(L, 'pumpkin' + rp.int(0, 4), u + rp.range(-0.35, 0.35), v + rp.range(-0.35, 0.35), { rot: rp() * TAU, s: rp.range(0.6, 1.15) });
    }
    // gathered heaps
    for (let h = 0; h < 2; h++) {
      const cu = pu + (h ? hu - 1 : -hu + 1) * 0.8, cv = pv + rp.range(-hv * 0.7, hv * 0.7);
      for (let i = 0; i < 26; i++) {
        const lv = i < 15 ? 0 : i < 23 ? 1 : 2;
        S.add(L, 'pumpkin' + rp.int(0, 3), cu + rp.range(-1.4, 1.4) * (1 - lv * 0.3), cv + rp.range(-1.4, 1.4) * (1 - lv * 0.3), { rot: rp() * TAU, dy: lv * 0.52, s: rp.range(0.8, 1.2) });
      }
    }
  }
  S.addDetail(L, 14, [0, 75], (r, u0, v0, size, emit) => {
    for (let i = 0; i < 55; i++) {
      const u = u0 + r() * size, v = v0 + r() * size;
      if (Math.abs(u - roadU(v)) < 2.6) continue;
      emit('grass' + r.int(0, 2), u, v, { rot: r() * TAU, s: r.range(0.45, 1.0), col: r() < 0.5 ? lin(0xd8a82a) : r() < 0.5 ? lin(0xb86a1a) : lin(0x8a9a2a) });
    }
  });
}

const WINDMILL = { u: 6.0, v: 4942 };
const FAR_MILLS = [];   // {u, v, rot, s} of the other windmills, so their sails can turn
const FARM = { u: -8.5, v: 4978 };
function placeYellow(S) {
  const L = YELLOW;
  S.add(L, 'windmillTower', WINDMILL.u, WINDMILL.v, { rot: -LANDS[L].azc - WINDMILL.u / WINDMILL.v, dy: -0.2 });
  S.add(L, 'farmhouse', FARM.u, FARM.v, { rot: -LANDS[L].azc - FARM.u / FARM.v + 0.35 });
  S.add(L, 'barn', 7.5, 5004, { rot: -LANDS[L].azc - 7.5 / 5004 - 0.2 });
  const r = rng(31);
  for (const vc of [2000, 3100, 3900, 5600, 6800, 8400]) {
    const u = r.range(-0.4, 0.4) * halfWidth(L, vc);
    S.add(L, 'farmhouse', u, vc, { rot: r() * TAU });
    S.add(L, 'barn', u + (u > 0 ? -12 : 12), vc + 16, { rot: r() * TAU });
    if (vc < 5000 || vc > 6000) {
      const mill = { u: -u * 0.5, v: vc + 90, rot: r() * TAU, s: 0.85 };
      FAR_MILLS.push(mill);
      S.add(L, 'windmillTower', mill.u, mill.v, { rot: mill.rot, s: mill.s });
    }
  }
  // windbreaks and hay
  for (let v = 4990; v < 5010; v += 3.2) S.add(L, 'cypress' + r.int(0, 1), -halfWidth(L, v) + 2.2, v, { s: r.range(0.7, 0.95) });
  gridScatter(L, 900, 11000, 46, 32, (u, v, rr) => {
    if (v > 4780 && v < 5030) return;
    if (rr() < 0.25) S.add(L, rr() < 0.5 ? 'cypress' + rr.int(0, 1) : 'shrubGreen', u, v, { rot: rr() * TAU, s: rr.range(0.8, 1.4) });
  });
  const clearYellow = (u, v) => Math.hypot(u - WINDMILL.u, v - WINDMILL.v) < 7 || Math.hypot(u - FARM.u, v - FARM.v) < 10 || Math.hypot(u - 7.5, v - 5004) < 9;
  // sunflowers
  S.addDetail(L, 12, [0, 190], (rr, u0, v0, size, emit) => {
    for (let u = u0; u < u0 + size; u += 0.92) for (let v = v0; v < v0 + size; v += 0.72) {
      const uu = u + rr.range(-0.16, 0.16), vv = v + rr.range(-0.28, 0.28);
      if (yellowField(uu, vv) !== 0 || clearYellow(uu, vv)) continue;
      const a = LANDS[L].azc + uu / vv;
      emit('sun' + rr.int(0, 3), uu, vv, { rot: -a + rr.range(-0.3, 0.3), s: rr.range(0.85, 1.12) });
    }
  });
  S.addDetail(L, 12, [185, 520], (rr, u0, v0, size, emit) => {
    for (let u = u0; u < u0 + size; u += 2.2) for (let v = v0; v < v0 + size; v += 2.2) {
      const uu = u + rr.range(-0.5, 0.5), vv = v + rr.range(-0.5, 0.5);
      if (yellowField(uu, vv) !== 0 || clearYellow(uu, vv)) continue;
      const a = LANDS[L].azc + uu / vv;
      emit('sunfar' + rr.int(0, 1), uu, vv, { rot: -a + rr.range(-0.5, 0.5), s: rr.range(0.9, 1.1), margin: 1.0 });
    }
  });
  // ripe wheat; the vertex shader mows whatever the combine has passed over
  S.addDetail(L, 12, [0, 150], (rr, u0, v0, size, emit) => {
    for (let u = u0; u < u0 + size; u += 0.95) for (let v = v0; v < v0 + size; v += 0.95) {
      const uu = u + rr.range(-0.35, 0.35), vv = v + rr.range(-0.35, 0.35);
      if (yellowField(uu, vv) !== 1 || clearYellow(uu, vv)) continue;
      emit('wheat' + rr.int(0, 2), uu, vv, { rot: rr() * TAU, s: rr.range(0.85, 1.1) });
    }
  });
  S.addDetail(L, 10, [0, 90], (rr, u0, v0, size, emit) => {
    for (let i = 0; i < 90; i++) {
      const u = u0 + rr() * size, v = v0 + rr() * size;
      const t = yellowField(u, v);
      if (t === 4) { if (rr() < 0.55) emit('poppy', u, v, { rot: rr() * TAU, s: rr.range(0.7, 1.15) }); else emit('grass' + rr.int(0, 2), u, v, { rot: rr() * TAU, s: rr.range(0.7, 1.3), col: lin(0x6aa82a) }); }
      else if (t === 3 && Math.abs(u - trackU(v)) > 1.2) emit('grass' + rr.int(0, 2), u, v, { rot: rr() * TAU, s: rr.range(0.3, 0.7), col: lin(0x9ab02a) });
    }
  });
}

function placeGreen(S) {
  const L = GREEN;
  S.add(L, 'temple', TEMPLE.u, TEMPLE.v, { y: TEMPLE.base - 0.2, rot: -LANDS[L].azc - TEMPLE.u / TEMPLE.v - 0.62 });
  const nearTemple = (u, v, d) => Math.hypot(u - TEMPLE.u, v - TEMPLE.v) < d;
  for (const [v0, v1, m] of BANDS_V) {
    gridScatter(L, v0, v1, 6.4 * m, 41, (u, v, r) => {
      const dr = v < FALL.v + 4 ? Math.abs(u - greenRiverU(v)) - greenRiverW(v) * 1.15 : 99;
      if (dr < 9.5 || nearTemple(u, v, 25)) return;
      if (Math.hypot(u - FALL.u, v - (FALL.v - 6)) < 24) return;
      const pl = greenPlateau(u, v);
      if (pl > 0.05 && pl < 0.95) return;
      const h = heightAt(L, u, v);
      const emergent = r() < 0.035;
      const s = r.range(0.62, 1.08) * (emergent ? 1.5 : 1) * (m > 1.5 ? 1.4 : 1);
      const [x, z] = world(L, u, v);
      if (!clearOfCamera(x, z, h + 13 * s, 5 * s)) {
        const s2 = s * 0.45;
        if (clearOfCamera(x, z, h + 13 * s2, 5 * s2)) S.add(L, 'jungle' + r.int(0, 4), u, v, { rot: r() * TAU, s: s2, dy: -0.4 });
        return;
      }
      if (r() < 0.07) { S.add(L, 'palm' + r.int(0, 3), u, v, { rot: r() * TAU, s: r.range(0.9, 1.4) }); return; }
      const grove = noise2(u / 31 + 2, v / 40);
      let k = Math.floor((grove + 1) * 4 + r() * 2.2) % 6;
      if (r() < 0.06) k = 6 + r.int(0, 2);
      S.add(L, 'jungle' + k, u, v, { rot: r() * TAU, s, sy: r.range(0.85, 1.2), dy: -0.5 });
    });
    if (m < 2) gridScatter(L, v0, v1, 5.5 * m, 42, (u, v, r) => {
      const dr = v < FALL.v + 4 ? Math.abs(u - greenRiverU(v)) - greenRiverW(v) * 1.15 : 99;
      if (dr < 6.5 || nearTemple(u, v, 21)) return;
      const p = r();
      if (p < 0.3) S.add(L, 'shrubGreen', u, v, { rot: r() * TAU, s: r.range(0.7, 1.6) });
      else if (p < 0.38) S.add(L, 'banana', u, v, { rot: r() * TAU, s: r.range(0.8, 1.2) });
      else if (p < 0.43) S.add(L, 'shrubFlower', u, v, { rot: r() * TAU, s: r.range(0.8, 1.3) });
    });
  }
  // river banks: palms leaning over the water, rocks
  const r = rng(43);
  for (let v = 4300; v < FALL.v - 20; v += 4.5) {
    for (const side of [-1, 1]) {
      const u = greenRiverU(v) + side * (r.range(7.5, 11) + greenRiverW(v));
      const [x, z] = world(L, u, v);
      if (r() < 0.5 && clearOfCamera(x, z, heightAt(L, u, v) + 11, 4)) S.add(L, 'palm' + r.int(0, 3), u, v, { rot: r() * TAU, s: r.range(0.55, 0.95) });
      else S.add(L, r() < 0.5 ? 'rockGrey' + r.int(0, 3) : 'banana', u + side * -1.5, v + r.range(-2, 2), { rot: r() * TAU, s: r.range(0.6, 1.2) });
    }
  }
  // the waterfall: boulders in the plunge pool, forest crowding the lip
  for (let i = 0; i < 70; i++) {
    const a = r() * TAU, d = r.range(9, 18);
    const u = FALL.u + Math.cos(a) * d, v = FALL.v - 12 + Math.sin(a) * d * 0.8;
    if (v > FALL.v - 2) continue;
    S.add(L, 'rockGrey' + r.int(0, 3), u, v, { y: Math.max(-1.2, heightAt(L, u, v) - 0.3), rot: r() * TAU, s: r.range(0.8, 2.4) });
  }
  for (let i = 0; i < 150; i++) {
    const u = FALL.u + r.range(-34, 30), v = FALL.v + r.range(4, 60);
    if (Math.abs(u - FALL.u) < 8 && v < FALL.v + 50) continue;
    if (greenPlateau(u, v) < 0.9) continue;
    S.add(L, r() < 0.2 ? 'banana' : 'shrubGreen', u, v, { rot: r() * TAU, s: r.range(0.9, 2.0), dy: -0.3 });
  }
  // plants hanging on the cliff face
  for (let i = 0; i < 620; i++) {
    const u = FALL.u + r.range(-50, 38);
    if (Math.abs(u - FALL.u) < 7.5) continue;
    let v = FALL.v - 14;
    const target = r.range(4, FALL.top - 5);
    while (v < FALL.v + 40 && heightAt(L, u, v) < target) v += 0.6;
    S.add(L, r() < 0.5 ? 'fern' + r.int(0, 2) : 'shrubGreen', u, v - 0.7, { y: target - 0.5, rot: r() * TAU, s: r.range(0.8, 1.7), tx: -0.5 });
  }
  S.addDetail(L, 12, [0, 120], (rr, u0, v0, size, emit) => {
    for (let i = 0; i < 34; i++) {
      const u = u0 + rr() * size, v = v0 + rr() * size;
      const dr = v < FALL.v + 4 ? Math.abs(u - greenRiverU(v)) - greenRiverW(v) * 1.15 : 99;
      if (dr < 5.5 || nearTemple(u, v, 18)) continue;
      if (rr() < 0.4) emit('fern' + rr.int(0, 2), u, v, { rot: rr() * TAU, s: rr.range(0.6, 1.2) });
      else emit('grass' + rr.int(0, 2), u, v, { rot: rr() * TAU, s: rr.range(0.7, 1.6), col: lin(rr() < 0.5 ? 0x4a9a22 : 0x7ab82a) });
    }
  });
}

function placeBlue(S) {
  const L = BLUE;
  const r = rng(51);
  S.add(L, 'lighthouse', LIGHTHOUSE.u, LIGHTHOUSE.v, { dy: -0.4, rot: -LANDS[L].azc });
  for (const [iu, iv, R, H] of ISLANDS) {
    const isLight = Math.abs(iu - LIGHTHOUSE.u) < 1 && Math.abs(iv - LIGHTHOUSE.v) < 1;
    const n = Math.round(R * R * 0.17);
    for (let i = 0; i < n && !isLight; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.85;
      const u = iu + Math.cos(a) * d, v = iv + Math.sin(a) * d;
      const h = heightAt(L, u, v);
      if (h < 0.7 || Math.abs(u) > halfWidth(L, v) - 2) continue;
      const [x, z] = world(L, u, v);
      const palm = d > R * 0.58 || r() < 0.18;
      if (palm) { const s = r.range(0.6, 1.15); if (clearOfCamera(x, z, h + 11 * s, 4)) S.add(L, 'palm' + r.int(0, 3), u, v, { rot: r() * TAU, s, dy: -0.3 }); }
      else { const s = r.range(0.35, 0.65); if (clearOfCamera(x, z, h + 12 * s, 3)) S.add(L, 'jungle' + r.int(0, 8), u, v, { rot: r() * TAU, s, dy: -0.8 }); }
    }
    for (let i = 0; i < n * 2.2; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.95;
      const u = iu + Math.cos(a) * d, v = iv + Math.sin(a) * d;
      const h = heightAt(L, u, v);
      if (h < 1.1 || Math.abs(u) > halfWidth(L, v) - 1) continue;
      const k = r();
      S.add(L, k < 0.46 ? 'shrubGreen' : k < 0.60 ? 'shrubFlower' : k < 0.70 ? 'shrubRed' : k < 0.76 ? 'shrubFlower2' : k < 0.86 ? 'banana' : 'fern' + r.int(0, 2), u, v, { rot: r() * TAU, s: r.range(0.6, 1.45), dy: -0.2 });
    }
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU, d = R * r.range(0.9, 1.15);
      const u = iu + Math.cos(a) * d, v = iv + Math.sin(a) * d;
      if (Math.abs(u) > halfWidth(L, v) - 1.5) continue;
      S.add(L, 'rockGrey' + r.int(0, 3), u, v, { rot: r() * TAU, s: r.range(0.4, 1.5) });
    }
  }
  S.addDetail(L, 16, [0, 170], (rr, u0, v0, size, emit) => {
    for (let i = 0; i < 52; i++) {
      const u = u0 + rr() * size, v = v0 + rr() * size;
      const h = heightAt(L, u, v);
      const reef = fbm2(u / 28 + 9, v / 36, 3);
      if (h < -0.9 && reef > -0.02) emit('coral' + rr.int(0, 3), u, v, { rot: rr() * TAU, s: rr.range(0.5, Math.min(1.7, -h * 0.4 + 0.3)), dy: -0.15, margin: 1.4 });
    }
  });
  S.addDetail(L, 8, [0, 45], (rr, u0, v0, size, emit) => {
    for (let i = 0; i < 26; i++) {
      const u = u0 + rr() * size, v = v0 + rr() * size;
      const h = heightAt(L, u, v);
      if (h > 0.05 && h < 1.4) emit('pebble', u, v, { rot: rr() * TAU, s: rr.range(0.4, 1.4) });
      else if (h > 1.6) emit('grass' + rr.int(0, 2), u, v, { rot: rr() * TAU, s: rr.range(0.7, 1.4), col: lin(0x58a42a) });
    }
  });
}

const VIADUCT_VS = [5292, 5368];
// bridges sit on three of the north-south streets so the traffic can cross
const BRIDGE_US = [-59.4, -13.4, 32.6];
const CHIMNEYS = [];
function placeIndigo(S) {
  const L = INDIGO;
  const r = rng(61);
  const placeBlock = (iu, iv, far) => {
    const u = (iu + 0.5) * CITY_BU - 200 + CITY_STREET / 2, v = (iv + 0.5) * CITY_BV + CITY_STREET / 2;
    if (Math.abs(u) > halfWidth(L, v) - 6) return;
    if (Math.abs(v - indigoRiverV(u)) < 26) return;
    for (const vv of VIADUCT_VS) if (Math.abs(v - vv) < 18) {
      S.add(L, 'rows' + r.int(0, 2), u, v + (v < vv ? -5 : 5), { rot: -LANDS[L].azc, s: 0.82 });
      return;
    }
    if (isPark(iu, iv)) {
      for (let i = 0; i < 18; i++) S.add(L, r() < 0.5 ? 'jacaranda' + r.int(0, 2) : r() < 0.5 ? 'jungle' + r.int(6, 8) : 'cypress0', u + r.range(-8, 8), v + r.range(-12, 12), { rot: r() * TAU, s: r.range(0.45, 0.75) });
      return;
    }
    const a = LANDS[L].azc + u / v;
    const h = hash2i(iu, iv, 9);
    const [x, z] = world(L, u, v);
    if (h < 0.1) { S.add(L, 'domed', u, v, { rot: -a, s: 1.05 }); return; }
    if (h < 0.24) { for (const d of [-7.5, 7.5]) S.add(L, 'rows' + r.int(0, 2), u, v + d, { rot: -a, s: 0.9 }); return; }
    const k = r.int(0, NV.tower - 1);
    let s = r.range(0.82, 1.08);
    let sy = r.range(0.8, 1.2) * (1 + 0.35 * smooth(0.1, 0.7, noise2(u / 70, v / 160)));
    if (!clearOfCamera(x, z, 2 + 64 * s * sy, 9)) { sy *= 0.62; if (!clearOfCamera(x, z, 2 + 58 * s * sy, 9)) { S.add(L, 'rows' + r.int(0, 2), u, v, { rot: -a, s: 0.9 }); return; } }
    S.add(L, 'tower' + k, u, v, { rot: -a + (r.int(0, 3) * Math.PI / 2) * (hash2i(iu, iv, 2) < 0.2 ? 1 : 0), s, sy, dy: -0.1 });
  };
  for (let iv = Math.floor((R_TIP + 80) / CITY_BV); iv < Math.floor(R_END / CITY_BV); iv++) {
    const v = (iv + 0.5) * CITY_BV;
    const hw = halfWidth(L, v);
    for (let iu = Math.floor((200 - hw) / CITY_BU) - 1; iu <= Math.floor((200 + hw) / CITY_BU) + 1; iu++) placeBlock(iu, iv, v > 6500);
  }
  // viaducts across the whole slice
  for (const v of VIADUCT_VS) {
    const hw = halfWidth(L, v);
    for (let u = -hw + 8; u <= hw - 7; u += 16) {
      const a = LANDS[L].azc + u / v;
      S.add(L, 'viaduct', u, v, { y: 2.0, rot: -a });
    }
  }
  // bridges over the river
  for (const u of BRIDGE_US) {
    const v = indigoRiverV(u);
    S.add(L, 'bridge', u, v, { y: 0.0, rot: -LANDS[L].azc - u / v });
  }
  S.addDetail(L, 24, [0, 300], (rr, u0, v0, size, emit) => {
    for (let k = Math.floor((u0 + 200) / CITY_BU); k * CITY_BU - 200 < u0 + size; k++) {
      const su = k * CITY_BU - 200 + 0.5;
      if (su < u0 || su >= u0 + size) continue;
      for (let v = Math.ceil(v0 / 12.5) * 12.5; v < v0 + size; v += 12.5) {
        if (Math.abs(v - indigoRiverV(su)) < 13) continue;
        emit('lamp', su, v - 4, { rot: -LANDS[L].azc });
        emit('lamp', su + 4.2, v + 2, { rot: -LANDS[L].azc + Math.PI });
      }
    }
    for (let i = 0; i < 40; i++) {
      const u = u0 + rr() * size, v = v0 + rr() * size;
      const bu = ((u + 200) % CITY_BU + CITY_BU) % CITY_BU, bv = v % CITY_BV;
      if (Math.abs(v - indigoRiverV(u)) < 15 || Math.abs(v - indigoRiverV(u)) > 20) { if (!(bu > 5.4 && bu < 6.6) && !(bv > 5.4 && bv < 6.6)) continue; }
      emit(rr() < 0.5 ? 'shrubGreen' : rr() < 0.5 ? 'shrubFlower' : 'cypress0', u, v, { rot: rr() * TAU, s: rr.range(0.35, 0.65) });
    }
  });
}

function placeViolet(S) {
  const L = VIOLET;
  const r = rng(71);
  S.add(L, 'monastery', MONASTERY.u, MONASTERY.v, { rot: -LANDS[L].azc + 0.5, dy: 0.1 });
  const nearMon = (u, v, d) => Math.hypot(u - MONASTERY.u, v - MONASTERY.v) < d;
  for (let i = 0; i < 60; i++) {
    const a = r() * TAU, d = r.range(31, 52);
    const u = MONASTERY.u + Math.cos(a) * d, v = MONASTERY.v + Math.sin(a) * d;
    if (violetPaths(u, v) < 3) continue;
    const [x, z] = world(L, u, v);
    if (clearOfCamera(x, z, heightAt(L, u, v) + 11, 2)) S.add(L, r() < 0.55 ? 'cypress' + r.int(0, 1) : 'olive' + r.int(0, 1), u, v, { rot: r() * TAU, s: r.range(0.7, 1.1) });
  }
  // jacaranda avenue
  for (let k = -16; k <= 16; k++) {
    const u0 = JACARANDA_AVENUE.u + k * 7.4;
    const v0 = JACARANDA_AVENUE.v + 0.35 * (u0 - JACARANDA_AVENUE.u);
    for (const side of [-1, 1]) {
      const u = u0 - side * 0.35 * 5.4, v = v0 + side * 5.4;
      if (Math.abs(u) > halfWidth(L, v) - 4 || violetPaths(u, v) < 3 || distToPath(u, v, WISTERIA) < 9 || nearMon(u, v, 34)) continue;
      const s = r.range(0.75, 1.05);
      const [x, z] = world(L, u, v);
      if (clearOfCamera(x, z, heightAt(L, u, v) + 9 * s, 4.5 * s)) S.add(L, 'jacaranda' + r.int(0, 2), u, v, { rot: r() * TAU, s });
    }
  }
  // wisteria tunnels laid along the camera's low pass
  let acc = 0;
  for (let t = 30.42; t < 31.48; t += 0.004) {
    const a = CAM(t).pos, b = CAM(t + 0.004).pos;
    acc += Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (acc < 3) continue;
    acc -= 3;
    const dir = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const [u, v] = toLocal(L, a[0], a[2]);
    S.addWorld('wisteria' + r.int(0, 2), a[0], Math.max(Math.min(heightAt(L, u, v), a[1] - 2.2), a[1] - 3.3), a[2], { rot: dir });
  }
  // two more tunnels beside it
  for (const off of [-26, 31]) {
    for (let k = 0; k < 16; k++) {
      const t = 30.3 + k * 0.105;
      const p = relToCam(t, 14, off, 0);
      const [u, v] = toLocal(L, p[0], p[2]);
      if (Math.abs(u) > halfWidth(L, v) - 6 || nearMon(u, v, 36)) continue;
      const q = CAM(31.1).yaw;
      if (clearOfCamera(p[0], p[2], heightAt(L, u, v) + 5.5, 5)) S.addWorld('wisteria' + r.int(0, 2), p[0], heightAt(L, u, v), p[2], { rot: -q });
    }
  }
  for (const [v0, v1, m] of BANDS_V) {
    gridScatter(L, v0, v1, 13 * m, 72, (u, v, rr) => {
      const h = heightAt(L, u, v);
      if (h > 120 || violetPaths(u, v) < 5 || nearMon(u, v, 56)) return;
      const w = violetWeights(u, v, h);
      const p = rr();
      if (h > 22) { if (p < 0.55) S.add(L, 'cypress' + rr.int(0, 1), u, v, { rot: rr() * TAU, s: rr.range(0.8, 1.8) * Math.sqrt(m) }); return; }
      if (w.lav > 0.4) return;
      const [x, z] = world(L, u, v);
      const s = rr.range(0.65, 1.1);
      if (!clearOfCamera(x, z, h + 10 * s, 4.5)) return;
      if (p < 0.34) S.add(L, 'jacaranda' + rr.int(0, 2), u, v, { rot: rr() * TAU, s });
      else if (p < 0.62) S.add(L, 'olive' + rr.int(0, 1), u, v, { rot: rr() * TAU, s: rr.range(0.8, 1.3) });
      else if (p < 0.72) S.add(L, 'cypress' + rr.int(0, 1), u, v, { rot: rr() * TAU, s });
      else if (p < 0.8) S.add(L, 'house' + rr.int(0, 6), u, v, { rot: rr() * TAU, s: 0.8 });
    });
  }
  const inLav = (u, v) => violetWeights(u, v, heightAt(L, u, v)).lav > 0.5;
  S.addDetail(L, 14, [0, 300], (rr, u0, v0, size, emit) => {
    // walk the planting rows that cross this cell
    const ca = Math.cos(LAV_ANGLE), sa = Math.sin(LAV_ANGLE);
    const corners = [[u0, v0], [u0 + size, v0], [u0, v0 + size], [u0 + size, v0 + size]];
    const rows = corners.map(([u, v]) => lavRowCoord(u, v));
    const along = corners.map(([u, v]) => u * sa + (v - 5360) * ca);
    for (let k = Math.floor(Math.min(...rows)) - 1; k <= Math.ceil(Math.max(...rows)); k++) {
      const q = (k + 0.5) * LAV_SPACING;
      for (let s = Math.floor(Math.min(...along) / 0.62) * 0.62; s <= Math.max(...along); s += 0.62) {
        const u = q * ca + s * sa, v = 5360 - q * sa + s * ca;
        if (u < u0 || u >= u0 + size || v < v0 || v >= v0 + size) continue;
        const uu = u + rr.range(-0.1, 0.1), vv = v + rr.range(-0.12, 0.12);
        if (!inLav(uu, vv)) continue;
        emit('lav' + rr.int(0, 2), uu, vv, { rot: rr() * TAU, s: rr.range(0.82, 1.15), dy: -0.05 });
      }
    }
  });
  S.addDetail(L, 12, [0, 85], (rr, u0, v0, size, emit) => {
    for (let i = 0; i < 46; i++) {
      const u = u0 + rr() * size, v = v0 + rr() * size;
      if (inLav(u, v) || violetPaths(u, v) < 2.6 || nearMon(u, v, 30) || heightAt(L, u, v) > 40) continue;
      if (rr() < 0.18) emit('poppy', u, v, { rot: rr() * TAU, s: rr.range(0.5, 0.9) });
      else emit('grass' + rr.int(0, 2), u, v, { rot: rr() * TAU, s: rr.range(0.5, 1.1), col: lin(rr() < 0.5 ? 0x8aa82a : 0x5a9a3a) });
    }
  });
}
