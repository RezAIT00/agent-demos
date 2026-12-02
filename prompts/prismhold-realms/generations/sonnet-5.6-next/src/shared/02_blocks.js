// ---------------------------------------------------------------------------------------------
// MATERIAL SPECS + BLOCK REGISTRY
// A material spec is the single description of a surface. Each Lens compiles every spec into its
// own texture arrays; the texture-array layer index of a spec is its position in PH.SPECS.
// ---------------------------------------------------------------------------------------------
(function () {
  'use strict';
  // pattern families (shared numbering with the GPU baker and the CPU pixel-art painter)
  const FAM = PH.FAM = {
    speckle: 0, strata: 1, cobble: 2, bricks: 3, planks: 4, bark: 5, rings: 6, leaves: 7, dirt: 8, sand: 9,
    grasstop: 10, grassside: 11, ore: 12, crystal: 13, fabric: 14, metal: 15, water: 16, tiles: 17, snow: 18,
    ice: 19, plant: 20, device: 21, thatch: 22, plaster: 23, coral: 24, capskin: 25, portal: 26, pale: 27,
    glass: 28, moss: 29, lava: 30, columns: 31,
  };
  const PLANT = PH.PLANT = {
    grass: 0, fern: 1, deadbush: 2, flower: 3, mushroom: 4, sapling: 5, crop: 6, reeds: 7, kelp: 8, seagrass: 9,
    vine: 10, lichen: 11, fan: 12, torch: 13, fire: 14, web: 15, bush: 16, bamboo: 17, lily: 18, cluster: 19,
    drip: 20, carpet: 21, roots: 22, wire: 23, rail: 24, ladder: 25, stem: 26,
  };
  const DEV = PH.DEV = {
    furnaceFront: 0, furnaceLit: 1, furnaceSide: 2, furnaceTop: 3, kilnFront: 4, kilnLit: 5, craftTop: 6,
    craftSide: 7, chestFront: 8, chestSide: 9, chestTop: 10, barrelTop: 11, barrelSide: 12, bookshelf: 13,
    anvil: 14, inscriberTop: 15, inscriberSide: 16, brewer: 17, loom: 18, masonTop: 19, mapTop: 20,
    lectern: 21, sawTop: 22, shearSide: 23, herbSide: 24, composter: 25, notice: 26, lampOff: 27,
    lampOn: 28, pistonFace: 29, pistonSide: 30, pistonBack: 31, stickyFace: 32, dispenser: 33,
    hopper: 34, noteblock: 35, daylight: 36, kegSide: 37, kegTop: 38, spawner: 39, tablet: 40,
    socket: 41, lantern: 42, prismLantern: 43, keystone: 44, tidelamp: 45, pumpkinFace: 46,
    pumpkinSide: 47, pumpkinTop: 48, melonSide: 49, haySide: 50, hayTop: 51, door: 52, doorTop: 53,
    trapdoor: 54, bedTop: 55, bedHead: 56, bedSide: 57, sign: 58, hearth: 59, bell: 60, cactusSide: 61,
    cactusTop: 62, farmland: 63, farmwet: 64, path: 65, nest: 66, spire: 67, gate: 68, relic1: 69,
    relic2: 70, relic3: 71, jackLit: 72, whitewash: 73, rope: 74, bonepile: 75, honeycomb: 76, hive: 77,
    sparktorch: 78, relayTop: 79, relayTopOn: 80,
  };

  const SPECS = PH.SPECS = [];
  const SPEC_ID = PH.SPEC_ID = {};
  // S(name, family, [dark, mid, light, accent], opts)
  function S(name, fam, pal, o = {}) {
    if (SPEC_ID[name] !== undefined) return name;
    const s = {
      name, id: SPECS.length, fam: FAM[fam], pal,
      p: o.p || [0, 0, 0, 0], rough: o.rough === undefined ? 0.88 : o.rough, metal: o.metal || 0,
      emit: o.emit || 0, trans: o.trans || 0, height: o.height === undefined ? 0.5 : o.height,
      hue: o.hue || null, cut: !!o.cut || fam === 'plant' || fam === 'leaves', anim: o.anim || 0,
      mat: o.mat || null,
    };
    SPEC_ID[name] = s.id;
    SPECS.push(s);
    return name;
  }

  // ---- stone family -------------------------------------------------------------------------
  S('stone', 'strata', ['#5f5f66', '#7a7a80', '#8f8e92', '#a3a29f'], { p: [3, 0.4, 0, 0], height: 0.55 });
  S('cobble', 'cobble', ['#47474c', '#6d6c70', '#8b8a8a', '#a8a6a1'], { p: [4, 0, 0, 0], height: 0.9 });
  S('mossycobble', 'cobble', ['#3f4a38', '#66695f', '#87897c', '#5f7d34'], { p: [4, 1, 0, 0], height: 0.9 });
  S('stonebricks', 'bricks', ['#505055', '#74747a', '#8d8c90', '#9c9b98'], { p: [2, 2, 0, 0], height: 0.8 });
  S('mossybricks', 'bricks', ['#3d4a33', '#6e7066', '#868a7a', '#5a7a30'], { p: [2, 2, 1, 0], height: 0.8 });
  S('crackedbricks', 'bricks', ['#4a4a4f', '#6c6c72', '#838287', '#94938f'], { p: [2, 2, 0, 1], height: 0.8 });
  S('chiseled', 'tiles', ['#4d4d54', '#75757b', '#8f8e93', '#b0aca2'], { p: [1, 1, 0, 0], height: 0.7 });
  S('slate', 'strata', ['#2e3138', '#434751', '#555a65', '#6b6f78'], { p: [6, 0.7, 0, 0], height: 0.6, rough: 0.8 });
  S('slatebricks', 'bricks', ['#262930', '#3f434d', '#525762', '#666b75'], { p: [4, 2, 0, 0], height: 0.75 });
  S('granite', 'speckle', ['#6e4a43', '#946457', '#b0836f', '#d1b3a1'], { p: [9, 0.6, 0, 0] });
  S('limestone', 'strata', ['#a79e87', '#c2b99f', '#d4ccb4', '#e5dfca'], { p: [4, 0.25, 0, 0] });
  S('marble', 'speckle', ['#9aa0a8', '#c9ccd0', '#e4e5e4', '#f5f3ee'], { p: [3, 0.2, 1, 0], rough: 0.3 });
  S('bedrock', 'cobble', ['#18181b', '#2c2b30', '#45434a', '#5a5760'], { p: [5, 0, 0, 0], height: 1 });
  S('gravel', 'cobble', ['#55504d', '#7d756e', '#9b938a', '#b7ada1'], { p: [7, 0, 0, 0], height: 0.8, mat: 'gravel' });
  S('dirt', 'dirt', ['#4a3322', '#6a4a30', '#83603f', '#9e7c55'], { height: 0.55 });
  S('coarsedirt', 'dirt', ['#42301f', '#5e442d', '#775b3d', '#a08a6a'], { p: [1, 0, 0, 0], height: 0.65 });
  S('mud', 'dirt', ['#2a2522', '#3b332e', '#4a423b', '#5f574d'], { p: [2, 0, 0, 0], rough: 0.45 });
  S('clay', 'speckle', ['#8a8f9b', '#9da2ae', '#adb2bd', '#bdc1ca'], { p: [4, 0.15, 0, 0] });
  S('podzoltop', 'dirt', ['#3b2512', '#5c3a1c', '#7a5228', '#9a7038'], { p: [3, 0, 0, 0] });
  S('podzolside', 'grassside', ['#4a3322', '#6a4a30', '#5c3a1c', '#8a6030']);
  S('grass_top', 'grasstop', ['#7d9066', '#9fb07f', '#b7c795', '#d3dfae'], { height: 0.35, hue: '#3dff7a' });
  S('grass_side', 'grassside', ['#4a3322', '#6a4a30', '#8aa35a', '#b0c97c'], { p: [1, 0, 0, 0], hue: '#3dff7a' });
  S('snowgrass_side', 'grassside', ['#4a3322', '#6a4a30', '#dfe9f2', '#ffffff'], { p: [0, 0, 0, 0], hue: '#bfe8ff' });
  S('sand', 'sand', ['#c7ae7c', '#d9c391', '#e6d3a4', '#f1e3bb'], { height: 0.25, hue: '#ffe27a' });
  S('redsand', 'sand', ['#9c5326', '#b5652f', '#c9773b', '#da8b4a'], { height: 0.25 });
  S('sandstone', 'strata', ['#b39a68', '#cbb280', '#d9c393', '#e8d6aa'], { p: [5, 0.1, 1, 0] });
  S('sandstonetop', 'speckle', ['#bda573', '#cfb884', '#dbc796', '#e6d4a8'], { p: [3, 0.1, 0, 0] });
  S('cutsandstone', 'tiles', ['#a98f5f', '#c9b07f', '#dbc595', '#ead9ae'], { p: [2, 2, 0, 0] });
  S('redsandstone', 'strata', ['#8e4620', '#a9582a', '#bd6b35', '#d08045'], { p: [5, 0.1, 1, 0] });
  S('snow', 'snow', ['#c9d6e6', '#e3ebf5', '#f2f6fb', '#ffffff'], { height: 0.2, rough: 0.7, hue: '#cfefff' });
  S('ice', 'ice', ['#6f9fd1', '#8fbbe3', '#acd0ee', '#e4f4ff'], { rough: 0.08, trans: 0.7, hue: '#7fe9ff', height: 0.2 });
  S('packedice', 'ice', ['#6c8fc4', '#86a9d6', '#a0c0e4', '#d4e9fb'], { p: [1, 0, 0, 0], rough: 0.15, hue: '#7fe9ff' });
  S('blueice', 'ice', ['#3f6fc0', '#5a8cd8', '#74a6e8', '#bcdcfa'], { p: [2, 0, 0, 0], rough: 0.1, hue: '#4fc3ff' });
  // banded terracotta + the 16 dye colours
  S('terracotta', 'plaster', ['#8a5038', '#9c5c40', '#a96749', '#b57354'], { p: [1, 0, 0, 0] });
  const DYES = PH.DYES = [
    ['white', '#e8e6de'], ['lightgray', '#a3a29c'], ['gray', '#55585c'], ['black', '#242329'],
    ['brown', '#6b4527'], ['red', '#a8322b'], ['orange', '#df7119'], ['yellow', '#ecbe2c'],
    ['lime', '#74b81f'], ['green', '#4a6b1e'], ['cyan', '#1f8a8d'], ['lightblue', '#4aa9d9'],
    ['blue', '#33449b'], ['purple', '#6f2f9e'], ['magenta', '#b4429f'], ['pink', '#e58aa4']];
  const shade = PH.shade = function (hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  };
  const mixHex = PH.mixHex = (a, b, t) => {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map(s => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const pal4 = (c) => [shade(c, -0.22), c, shade(c, 0.1), shade(c, 0.24)];
  for (const [n, c] of DYES) {
    S('wool_' + n, 'fabric', pal4(c), { mat: 'wool', height: 0.45 });
    S('tc_' + n, 'plaster', pal4(mixHex(c, '#96593f', 0.38)), { p: [1, 0, 0, 0] });
    S('sglass_' + n, 'glass', pal4(c), { p: [1, 0, 0, 0], trans: 0.6, rough: 0.05, hue: c });
  }
  S('glass', 'glass', ['#a8cbd6', '#cfe6ec', '#e8f6f8', '#ffffff'], { trans: 0.9, rough: 0.03, cut: true, hue: '#9af6ff' });

  // ---- wood ----------------------------------------------------------------------------------
  const WOODS = PH.WOODS = [
    // name, bark dark/light, plank colour, ring colour, leaf colour, leaf tinted, leaf shape
    ['oak', '#4a3620', '#6e5333', '#b08a54', '#c4a06a', '#5c8c2e', 1, 0],
    ['birch', '#b9b6aa', '#e2ded0', '#d6c795', '#e2d4a6', '#7fa844', 1, 0],
    ['gloam', '#1f1a22', '#3a2f3d', '#4d3a47', '#6a5160', '#33513f', 0, 1],
    ['redwood', '#4a2214', '#7a3b22', '#9a4f33', '#bf7350', '#2f5434', 0, 2],
    ['spruce', '#2f2216', '#4c3924', '#7c5c36', '#9a784a', '#33553f', 0, 2],
    ['acacia', '#5a544c', '#7c7468', '#b45f2d', '#cc7a42', '#7c922c', 1, 3],
    ['jungle', '#45351c', '#6b542c', '#a8774a', '#c0915e', '#3f8f21', 1, 4],
    ['baobab', '#6b5848', '#92796a', '#b99472', '#d0ad8a', '#839b35', 1, 3],
    ['mangrove', '#3d2b22', '#5c4234', '#833a2e', '#a1503f', '#4c7d2a', 1, 4],
    ['cherry', '#35212a', '#553643', '#dda0a4', '#efbcbc', '#f2a7c8', 0, 5],
  ];
  for (const [n, bd, bl, plank, ring, leaf, , shp] of WOODS) {
    S(n + '_bark', 'bark', [shade(bd, -0.2), bd, bl, shade(bl, 0.18)], { p: [n === 'birch' ? 1 : n === 'redwood' ? 2 : 0, 0, 0, 0], height: 0.8, hue: '#ffb02e' });
    S(n + '_rings', 'rings', [shade(ring, -0.35), shade(ring, -0.12), ring, bd], { height: 0.3, hue: '#ffb02e' });
    S(n + '_planks', 'planks', [shade(plank, -0.35), shade(plank, -0.1), plank, shade(plank, 0.15)], { p: [4, 0, 0, 0], height: 0.4, rough: 0.75, hue: '#ffb02e' });
    S(n + '_leaves', 'leaves', [shade(leaf, -0.42), shade(leaf, -0.14), leaf, shade(leaf, n === 'gloam' || n === 'redwood' || n === 'spruce' ? 0.1 : 0.22)], { p: [shp, 0, 0, 0], trans: 0.6, hue: n === 'cherry' ? '#ff7ac8' : '#2bff9a', height: 0.6, rough: 0.7 });
    S(n + '_sapling', 'plant', [bd, shade(leaf, -0.25), leaf, shade(leaf, 0.2)], { p: [PLANT.sapling, shp, 0, 0] });
    S(n + '_door', 'device', [shade(plank, -0.35), shade(plank, -0.1), plank, '#3a3a40'], { p: [DEV.door, 0, 0, 0] });
    S(n + '_doortop', 'device', [shade(plank, -0.35), shade(plank, -0.1), plank, '#3a3a40'], { p: [DEV.doorTop, 0, 0, 0], cut: true });
    S(n + '_trapdoor', 'device', [shade(plank, -0.35), shade(plank, -0.1), plank, '#3a3a40'], { p: [DEV.trapdoor, 0, 0, 0], cut: true });
  }
  S('thatch', 'thatch', ['#7d6427', '#a58a3b', '#c2a752', '#dcc574'], { height: 0.7 });
  S('whitewash', 'plaster', ['#c9c1ac', '#dcd5c1', '#e7e1cf', '#f2eddc'], { height: 0.25 });
  S('adobe', 'plaster', ['#a8754c', '#bc8a5e', '#c9996c', '#d6a97d'], { height: 0.4 });
  S('shingles', 'bricks', ['#4a2a24', '#6d3c32', '#874b3c', '#a05d49'], { p: [4, 3, 0, 0], height: 0.7 });
  S('slateshingles', 'bricks', ['#262b36', '#394051', '#475063', '#59637a'], { p: [4, 3, 0, 0], height: 0.7 });
  S('hay_side', 'device', ['#8a6f1e', '#b89a30', '#d2b646', '#8c3b22'], { p: [DEV.haySide, 0, 0, 0] });
  S('hay_top', 'device', ['#8a6f1e', '#b89a30', '#d2b646', '#e4cc6a'], { p: [DEV.hayTop, 0, 0, 0] });

  // ---- ores & gems ---------------------------------------------------------------------------
  const ORES = PH.ORES = [
    // name, fleck colour, light, shape, min tier
    ['coal', '#17171b', '#3b3b44', 0, 1], ['copper', '#c4693a', '#f0a067', 1, 2], ['tin', '#a9b6bd', '#e2eef2', 1, 2],
    ['iron', '#b88b6c', '#e6c1a3', 1, 2], ['silver', '#c3cddb', '#f6faff', 2, 3], ['gold', '#e8b21e', '#ffe36b', 2, 4],
    ['sapphire', '#2552d6', '#7aa8ff', 3, 4], ['ruby', '#c4143c', '#ff6a86', 3, 4], ['amber', '#e08a0c', '#ffc94d', 4, 1],
    ['quartz', '#e8dfe6', '#ffffff', 3, 2], ['sparkdust', '#14b8ac', '#8cfff0', 4, 4]];
  for (const [n, c, l, shp] of ORES) {
    const base = n === 'amber' ? ['#8d826a', '#a79b80', '#b7ac92', c] : ['#5f5f66', '#7a7a80', '#8f8e92', c];
    S(n + '_ore', 'ore', [base[0], base[1], c, l], { p: [shp, n === 'amber' ? 1 : 0, 0, 0], height: 0.65, emit: n === 'sparkdust' ? 0.55 : (n === 'sapphire' || n === 'ruby') ? 0.12 : 0, hue: l, rough: 0.7 });
    if (n !== 'amber') S('deep_' + n + '_ore', 'ore', ['#2e3138', '#444852', c, l], { p: [shp, 0, 0, 0], height: 0.65, hue: l });
  }
  const metals = [['copper', '#c97042'], ['tin', '#b9c6cc'], ['iron', '#c7c9cc'], ['silver', '#dfe6ef'], ['gold', '#f2c12e'], ['bronze', '#a8763a'], ['embersteel', '#8a2f24'], ['prismite', '#9fe8e0']];
  for (const [n, c] of metals) S(n + '_block', 'metal', pal4(c), { metal: 1, rough: n === 'gold' || n === 'silver' ? 0.22 : 0.38, p: [n === 'prismite' ? 1 : n === 'embersteel' ? 2 : 0, 0, 0, 0], hue: c, emit: n === 'prismite' ? 0.25 : 0 });
  S('sapphire_block', 'crystal', ['#122a7a', '#2552d6', '#4d7ef0', '#b4ccff'], { rough: 0.08, metal: 0.3, hue: '#6aa0ff' });
  S('ruby_block', 'crystal', ['#6a061e', '#c4143c', '#e43a5c', '#ffb0bf'], { rough: 0.08, metal: 0.3, hue: '#ff5a7a' });
  S('amber_block', 'crystal', ['#8a4a02', '#d07c08', '#f0a52a', '#ffe0a0'], { rough: 0.12, emit: 0.15, trans: 0.4, hue: '#ffbe3d' });
  S('quartz_block', 'tiles', ['#cfc6cc', '#e4dce1', '#efe9ec', '#ffffff'], { p: [1, 1, 0, 0], rough: 0.2, hue: '#ffd9f4' });
  S('coal_block', 'speckle', ['#0e0e11', '#1c1c21', '#2a2a31', '#44444e'], { p: [5, 0.8, 0, 0], rough: 0.5 });
  S('geode_crystal', 'crystal', ['#3b1f6e', '#6c3fc0', '#9a6ee8', '#e0ccff'], { rough: 0.05, emit: 0.55, trans: 0.5, hue: '#c07aff' });
  S('quartz_cluster', 'plant', ['#9c7ab0', '#d9c4e4', '#f2e8f6', '#ffffff'], { p: [PLANT.cluster, 0, 0, 0], emit: 0.4, hue: '#ffd9f4' });
  S('geode_cluster', 'plant', ['#43208a', '#8250d8', '#b48cf4', '#efe4ff'], { p: [PLANT.cluster, 1, 0, 0], emit: 0.8, hue: '#c07aff' });
  S('geode_shell', 'speckle', ['#1f2128', '#33353f', '#484a57', '#7a6aa0'], { p: [7, 0.7, 0, 0] });
  S('dripstone', 'strata', ['#6b5544', '#876e59', '#9d836b', '#b79d83'], { p: [8, 0.5, 0, 0] });
  S('dripspike', 'plant', ['#5a4638', '#826a55', '#9d836b', '#c0a88e'], { p: [PLANT.drip, 0, 0, 0] });

  // ---- liquids -------------------------------------------------------------------------------
  S('water', 'water', ['#b4c6dc', '#cfdcec', '#e6eef8', '#ffffff'], { rough: 0.02, trans: 1, anim: 1, hue: '#18e8ff' });
  S('lava', 'lava', ['#7a1c04', '#d44a08', '#f98a12', '#ffe27a'], { emit: 1, anim: 1, hue: '#ff3d8a', rough: 0.6 });

  // ---- ground plants -------------------------------------------------------------------------
  S('tallgrass', 'plant', ['#5d7340', '#8aa35f', '#aac47a', '#d0e29a'], { p: [PLANT.grass, 0, 0, 0], hue: '#3dff7a' });
  S('fern', 'plant', ['#4c6a34', '#729250', '#8fb066', '#b3d184'], { p: [PLANT.fern, 0, 0, 0], hue: '#3dff7a' });
  S('deadbush', 'plant', ['#4a3418', '#6f5026', '#8d6a36', '#a8854c'], { p: [PLANT.deadbush, 0, 0, 0] });
  S('bushleaf', 'leaves', ['#2a4a1c', '#3f6a28', '#56883a', '#7aac52'], { p: [0, 0, 0, 0], trans: 0.5, hue: '#2bff9a' });
  const FLOWERS = PH.FLOWERS = [
    // name, label, petal, centre, head shape, dye
    ['sunpetal', 'Sunpetal', '#ffd52e', '#c46a10', 0, 'yellow'], ['redwick', 'Redwick Tulip', '#d8362c', '#5a1210', 1, 'red'],
    ['bluecup', 'Bluecup', '#4c6fe0', '#1d2a70', 2, 'blue'], ['snowdrop', 'Snowdrop', '#f4f6ff', '#9fd27a', 2, 'white'],
    ['foxspire', 'Foxspire', '#b457d6', '#5b1f76', 3, 'purple'], ['emberlily', 'Ember Lily', '#f2731c', '#6a2306', 5, 'orange'],
    ['rosemallow', 'Rose Mallow', '#f08cb4', '#fbe36a', 0, 'pink'], ['cornstar', 'Cornstar', '#58b8e8', '#1c3f66', 4, 'lightblue'],
    ['whitedaisy', 'Field Daisy', '#f7f4e8', '#f0b81c', 0, 'lightgray'], ['violet', 'Wood Violet', '#7347c9', '#f2d64a', 6, 'magenta'],
    ['goldpuff', 'Gold Puff', '#f0a81c', '#8c5a06', 4, 'brown'], ['marshbell', 'Marsh Bell', '#58d0c0', '#0e5c54', 2, 'cyan'],
    ['inkbloom', 'Inkbloom', '#34303f', '#9a86c8', 4, 'black'], ['mintsprig', 'Mintsprig', '#9fe05a', '#3d6a14', 3, 'lime']];
  for (const [n, , petal, centre, shp] of FLOWERS) S(n, 'plant', ['#3c6a22', petal, shade(petal, 0.25), centre], { p: [PLANT.flower, shp, 0, 0], hue: petal });
  S('brownshroom', 'plant', ['#cbbfa6', '#8a6242', '#a67c58', '#e4d8bf'], { p: [PLANT.mushroom, 0, 0, 0] });
  S('redshroom', 'plant', ['#d9d0bc', '#b8312a', '#d84a3a', '#f4ead8'], { p: [PLANT.mushroom, 1, 0, 0] });
  S('glowcap', 'plant', ['#b8d8d0', '#18b8a8', '#4cf0d8', '#d8fff6'], { p: [PLANT.mushroom, 2, 0, 0], emit: 0.8, hue: '#3cffe0' });
  S('reeds', 'plant', ['#3d6a1c', '#6a9c34', '#8cc04c', '#c8b064'], { p: [PLANT.reeds, 0, 0, 0] });
  S('bamboo', 'plant', ['#4a6b16', '#77a024', '#9cc43a', '#c8e060'], { p: [PLANT.bamboo, 0, 0, 0] });
  S('kelp', 'plant', ['#22401a', '#3c6628', '#588638', '#7aa84c'], { p: [PLANT.kelp, 0, 0, 0] });
  S('seagrass', 'plant', ['#1f5230', '#348048', '#4aa05a', '#76c47a'], { p: [PLANT.seagrass, 0, 0, 0] });
  S('lilypad', 'plant', ['#1f5216', '#327a22', '#4a9a30', '#f2a8c4'], { p: [PLANT.lily, 0, 0, 0] });
  S('vine', 'plant', ['#2f4a1c', '#4d7230', '#668c42', '#88ac5a'], { p: [PLANT.vine, 0, 0, 0], hue: '#2bff9a' });
  S('glowlichen', 'plant', ['#2a6a5a', '#4aa890', '#70d8b8', '#c0fff0'], { p: [PLANT.lichen, 0, 0, 0], emit: 0.7, hue: '#5affd0' });
  S('mossblock', 'moss', ['#33521a', '#4c7424', '#628c30', '#82ac44'], { height: 0.6, hue: '#5cff4a' });
  S('hangroots', 'plant', ['#5a4a2a', '#7c683c', '#9a8650', '#d8e87a'], { p: [PLANT.roots, 0, 0, 0] });
  S('cobweb', 'plant', ['#b8bcc4', '#d4d8de', '#e8ecf0', '#ffffff'], { p: [PLANT.web, 0, 0, 0] });
  S('cactus_side', 'device', ['#2f5c1e', '#447c2a', '#589636', '#e4e0b0'], { p: [DEV.cactusSide, 0, 0, 0], hue: '#6aff5a' });
  S('cactus_top', 'device', ['#2f5c1e', '#447c2a', '#6caa48', '#b8d880'], { p: [DEV.cactusTop, 0, 0, 0] });
  S('shroomstem', 'bark', ['#b8ae98', '#cfc6b0', '#ded6c2', '#ece6d6'], { p: [3, 0, 0, 0] });
  S('shroomcap_red', 'capskin', ['#7a1a14', '#a82a20', '#c23a2c', '#f2e8d8'], { p: [1, 0, 0, 0] });
  S('shroomcap_brown', 'capskin', ['#5c3c26', '#7c5636', '#926a46', '#c8a880'], { p: [0, 0, 0, 0] });
  S('shroomcap_gloam', 'capskin', ['#1c1440', '#2e2468', '#43358c', '#8af0d8'], { p: [2, 0, 0, 0], emit: 0.35, hue: '#8a6aff' });
  const CORALS = PH.CORALS = [['rose', '#e8598c'], ['sun', '#f0b32a'], ['violet', '#8e55d8'], ['flame', '#e04a2a'], ['teal', '#1fb8b0']];
  for (const [n, c] of CORALS) {
    S('coral_' + n, 'coral', pal4(c), { height: 0.8, hue: c });
    S('coralfan_' + n, 'plant', pal4(c), { p: [PLANT.fan, 0, 0, 0], hue: c });
  }

  // ---- crops & farming -----------------------------------------------------------------------
  const CROPS = PH.CROPS = [['grain', '#d8b83c', 4], ['carrot', '#e8761c', 4], ['potato', '#c8a86a', 4], ['beet', '#a82848', 4], ['berry', '#c8284c', 4]];
  for (let i = 0; i < CROPS.length; i++) {
    const [n, c] = CROPS[i];
    for (let st = 0; st < 4; st++) S(n + '_stage' + st, 'plant', ['#3f6a1e', st === 3 && n === 'grain' ? '#b89a34' : '#5a8c2a', st === 3 && n === 'grain' ? '#e0c050' : '#7cac3a', c], { p: [PLANT.crop, i, st, 0], hue: c });
  }
  S('stem', 'plant', ['#4a6a1c', '#6a8c2a', '#8aac3c', '#c8c050'], { p: [PLANT.stem, 0, 0, 0] });
  S('farmland', 'device', ['#3c281a', '#5a3e28', '#735236', '#8a6844'], { p: [DEV.farmland, 0, 0, 0] });
  S('farmland_wet', 'device', ['#221610', '#33231a', '#443024', '#58402f'], { p: [DEV.farmwet, 0, 0, 0], rough: 0.55 });
  S('path_top', 'device', ['#6e5a36', '#8c744a', '#a28a5c', '#b8a272'], { p: [DEV.path, 0, 0, 0] });
  S('pumpkin_side', 'device', ['#9a4c08', '#c86a10', '#e0841c', '#f29c30'], { p: [DEV.pumpkinSide, 0, 0, 0] });
  S('pumpkin_top', 'device', ['#9a4c08', '#c86a10', '#e0841c', '#5a6a1c'], { p: [DEV.pumpkinTop, 0, 0, 0] });
  S('jack_face', 'device', ['#9a4c08', '#c86a10', '#2a1402', '#ffd23c'], { p: [DEV.jackLit, 0, 0, 0], emit: 0.7 });
  S('melon_side', 'device', ['#3a5c14', '#577e20', '#78a030', '#b8cc60'], { p: [DEV.melonSide, 0, 0, 0] });
  S('melon_top', 'speckle', ['#4a6c1a', '#628624', '#7c9e32', '#a8c058'], { p: [5, 0.5, 0, 0] });
  S('composter', 'device', ['#4a3420', '#6e5030', '#8c6a40', '#5a7a2a'], { p: [DEV.composter, 0, 0, 0] });
  S('hive_side', 'device', ['#8a621c', '#b8862a', '#d8a53c', '#4a3410'], { p: [DEV.hive, 0, 0, 0] });
  S('honeycomb', 'device', ['#b87408', '#e09a14', '#f8bc30', '#ffe080'], { p: [DEV.honeycomb, 0, 0, 0], rough: 0.4 });

  // ---- utility blocks ------------------------------------------------------------------------
  const woodPal = ['#4a3018', '#7a5430', '#a87c4a', '#33333a'];
  const stonePal = ['#47474c', '#6d6c70', '#8b8a8a', '#26262a'];
  const dev = (n, d, pal, o = {}) => S(n, 'device', pal, Object.assign({ p: [d, 0, 0, 0] }, o));
  dev('furnace_front', DEV.furnaceFront, stonePal); dev('furnace_lit', DEV.furnaceLit, ['#47474c', '#6d6c70', '#8b8a8a', '#ff9a24'], { emit: 0.6 });
  dev('furnace_side', DEV.furnaceSide, stonePal); dev('furnace_top', DEV.furnaceTop, stonePal);
  dev('kiln_front', DEV.kilnFront, ['#5a2c20', '#8a4432', '#a85a42', '#26262a']); dev('kiln_lit', DEV.kilnLit, ['#5a2c20', '#8a4432', '#a85a42', '#ffb030'], { emit: 0.6 });
  S('kiln_side', 'bricks', ['#4a2418', '#7e3e2c', '#964c36', '#ac6048'], { p: [4, 2, 0, 0], height: 0.7 });
  dev('craft_top', DEV.craftTop, woodPal); dev('craft_side', DEV.craftSide, woodPal);
  dev('chest_front', DEV.chestFront, ['#4a2e10', '#8a5a22', '#aa7430', '#d8b040']); dev('chest_side', DEV.chestSide, ['#4a2e10', '#8a5a22', '#aa7430', '#33333a']);
  dev('chest_top', DEV.chestTop, ['#4a2e10', '#8a5a22', '#aa7430', '#33333a']);
  dev('barrel_top', DEV.barrelTop, woodPal); dev('barrel_side', DEV.barrelSide, woodPal);
  dev('bookshelf', DEV.bookshelf, ['#4a3018', '#9a3c2c', '#2c5a8a', '#c8a838']);
  dev('anvil', DEV.anvil, ['#232428', '#3a3c42', '#55585f', '#7a7e86'], { metal: 0.8, rough: 0.45 });
  dev('inscriber_top', DEV.inscriberTop, ['#16122a', '#2a2248', '#43376c', '#7af0e8'], { emit: 0.4 });
  dev('inscriber_side', DEV.inscriberSide, ['#16122a', '#2a2248', '#43376c', '#d0a838']);
  dev('brewer', DEV.brewer, ['#33262a', '#5a4448', '#7a6064', '#58e0a8'], { emit: 0.2 });
  dev('loom_front', DEV.loom, ['#4a3018', '#a87c4a', '#d8d0c0', '#b8362c']);
  dev('mason_top', DEV.masonTop, ['#47474c', '#8b8a8a', '#b8b6b0', '#7a5430']);
  dev('map_top', DEV.mapTop, ['#4a3018', '#d8c898', '#6a9a58', '#4a78b0']);
  dev('lectern_side', DEV.lectern, ['#3a2414', '#6e4a2a', '#e8dcbc', '#7a2c24']);
  dev('saw_top', DEV.sawTop, ['#4a3018', '#a87c4a', '#c8a070', '#9aa0a8']);
  dev('shear_side', DEV.shearSide, ['#4a3018', '#a87c4a', '#e8e4d8', '#9aa0a8']);
  dev('herb_side', DEV.herbSide, ['#4a3018', '#a87c4a', '#5a8c2a', '#c8588c']);
  dev('notice_board', DEV.notice, ['#4a3018', '#8c6438', '#e8dcbc', '#a83028']);
  dev('lamp_off', DEV.lampOff, ['#3a2a18', '#6a4a2c', '#8a6a48', '#c89858'], { rough: 0.3 });
  dev('lamp_on', DEV.lampOn, ['#a86a18', '#e8a838', '#ffd878', '#fff8d8'], { emit: 1, rough: 0.3 });
  dev('piston_face', DEV.pistonFace, ['#5a3c1c', '#9a7038', '#b88c50', '#55585f']);
  dev('piston_side', DEV.pistonSide, ['#4a4a50', '#6d6c70', '#a87c4a', '#33333a']);
  dev('piston_back', DEV.pistonBack, stonePal);
  dev('sticky_face', DEV.stickyFace, ['#5a3c1c', '#9a7038', '#b88c50', '#6ac82a']);
  dev('dispenser_front', DEV.dispenser, stonePal);
  dev('hopper_top', DEV.hopper, ['#232428', '#3a3c42', '#55585f', '#111215'], { metal: 0.7, rough: 0.5 });
  dev('noteblock', DEV.noteblock, ['#3a2010', '#6e4224', '#8c5a34', '#e8c868']);
  dev('daylight_top', DEV.daylight, ['#3a2a18', '#8c744a', '#78a8e0', '#e0f0ff']);
  dev('keg_side', DEV.kegSide, ['#3a1c10', '#8a2c20', '#b84030', '#e8d8b0']); dev('keg_top', DEV.kegTop, ['#3a1c10', '#7a4a28', '#a87040', '#18181c']);
  dev('spawner', DEV.spawner, ['#0c0e14', '#252a38', '#3c4458', '#9a4ae8'], { cut: true, metal: 0.6, emit: 0.2 });
  dev('lore_tablet', DEV.tablet, ['#4a5058', '#79828c', '#99a2ac', '#70e8ff'], { emit: 0.25 });
  dev('relic_socket', DEV.socket, ['#2a2c34', '#484c58', '#646a78', '#b8a8ff'], { emit: 0.15 });
  dev('relic_heartwood', DEV.relic1, ['#2a2c34', '#484c58', '#646a78', '#8cff4a'], { emit: 0.7, hue: '#8cff4a' });
  dev('relic_tidepearl', DEV.relic2, ['#2a2c34', '#484c58', '#646a78', '#4ae0ff'], { emit: 0.7, hue: '#4ae0ff' });
  dev('relic_emberCrown', DEV.relic3, ['#2a2c34', '#484c58', '#646a78', '#ff7a2a'], { emit: 0.7, hue: '#ff7a2a' });
  dev('lantern', DEV.lantern, ['#2a2018', '#5a4020', '#ffb848', '#fff0c0'], { emit: 0.85, cut: true });
  dev('prism_lantern', DEV.prismLantern, ['#c8d8e8', '#ff8ac8', '#7ad8ff', '#ffffff'], { emit: 0.9, rough: 0.05, hue: '#ffffff' });
  dev('keystone_core', DEV.keystone, ['#241c3a', '#4a3a78', '#9a6ee8', '#c8fff4'], { emit: 0.65, hue: '#9affe8' });
  dev('tide_lamp', DEV.tidelamp, ['#3a8a9a', '#7ac8d0', '#c0f0f0', '#ffffff'], { emit: 0.9, hue: '#8afff4' });
  dev('sign', DEV.sign, woodPal);
  dev('hearth_logs', DEV.hearth, ['#1c120a', '#4a2c16', '#e8681c', '#ffd24a'], { emit: 0.6 });
  dev('bell', DEV.bell, ['#7a5410', '#b8821c', '#e0ac34', '#fff0a0'], { metal: 1, rough: 0.3 });
  dev('bed_foot', DEV.bedTop, ['#7a1c20', '#a82c30', '#c0444a', '#e8e0d0']); dev('bed_head', DEV.bedHead, ['#7a1c20', '#a82c30', '#c0444a', '#f0ece0']);
  dev('bed_side', DEV.bedSide, ['#4a3018', '#8a6238', '#c0444a', '#e8e0d0']);
  dev('nest_block', DEV.nest, ['#241a10', '#43301c', '#5c442a', '#c8b898']);
  dev('rope', DEV.rope, ['#5a4420', '#8a6c34', '#b89850', '#d8bc74']);
  dev('bone_block', DEV.bonepile, ['#a89c7c', '#c8bc9c', '#ded4b8', '#7a6c50']);
  dev('gate_frame', DEV.gate, ['#18101c', '#34243c', '#4c3858', '#ff7a2a'], { emit: 0.2 });
  S('torch', 'plant', ['#5a3c1c', '#8a6030', '#ff9a24', '#fff2a8'], { p: [PLANT.torch, 0, 0, 0], emit: 0.9, hue: '#ffb02e' });
  S('sparktorch', 'plant', ['#4a3a30', '#7a6050', '#2ad8c8', '#d0fff8'], { p: [PLANT.torch, 1, 0, 0], emit: 0.7, hue: '#30fff0' });
  S('sparktorch_off', 'plant', ['#4a3a30', '#7a6050', '#2a5a58', '#4a8884'], { p: [PLANT.torch, 2, 0, 0] });
  S('fire', 'plant', ['#8a1c04', '#e8500c', '#ffa21c', '#ffec88'], { p: [PLANT.fire, 0, 0, 0], emit: 1, anim: 1, hue: '#ff6a1a' });
  S('soulfire', 'plant', ['#0c3a6a', '#1c78c8', '#4ac0f0', '#d0f8ff'], { p: [PLANT.fire, 1, 0, 0], emit: 1, anim: 1, hue: '#4ae8ff' });
  S('wire', 'plant', ['#1c4a48', '#2a8c84', '#38d8c8', '#d0fff8'], { p: [PLANT.wire, 0, 0, 0], hue: '#30fff0' });
  S('rail', 'plant', ['#4a3018', '#6e4a28', '#9a9ea8', '#d0d4dc'], { p: [PLANT.rail, 0, 0, 0], metal: 0.5, rough: 0.4, hue: '#d0e0ff' });
  S('rail_curve', 'plant', ['#4a3018', '#6e4a28', '#9a9ea8', '#d0d4dc'], { p: [PLANT.rail, 1, 0, 0], metal: 0.5, rough: 0.4, hue: '#d0e0ff' });
  S('powerrail', 'plant', ['#4a3018', '#6e4a28', '#e8b02c', '#5a2c24'], { p: [PLANT.rail, 2, 0, 0], metal: 0.6, rough: 0.35, hue: '#ffd02c' });
  S('powerrail_on', 'plant', ['#4a3018', '#6e4a28', '#ffd048', '#30fff0'], { p: [PLANT.rail, 3, 0, 0], metal: 0.6, rough: 0.35, emit: 0.3, hue: '#30fff0' });
  S('ladder', 'plant', ['#4a3018', '#7a5430', '#a87c4a', '#c89c64'], { p: [PLANT.ladder, 0, 0, 0] });
  S('scaffold', 'device', ['#6e5420', '#a88838', '#d0b058', '#8a6c28'], { p: [DEV.rope, 1, 0, 0], cut: true });
  dev('relay_top', DEV.relayTop, ['#47474c', '#8b8a8a', '#2a5a58', '#4a8884']);
  dev('relay_top_on', DEV.relayTopOn, ['#47474c', '#8b8a8a', '#2ad8c8', '#d0fff8'], { emit: 0.4 });

  // ---- dimension materials -------------------------------------------------------------------
  S('basalt', 'columns', ['#17151a', '#2a272e', '#3a3640', '#4c4854'], { height: 0.75, hue: '#8a6aff' });
  S('basalt_top', 'cobble', ['#19171c', '#2c2930', '#3c3842', '#4e4a56'], { p: [6, 0, 0, 0], height: 0.6, hue: '#8a6aff' });
  S('basaltbricks', 'bricks', ['#100e13', '#262229', '#36313b', '#4a434f'], { p: [4, 2, 0, 0], height: 0.8, hue: '#a06aff' });
  S('cinderrock', 'cobble', ['#2a0e0c', '#4c1c16', '#652a20', '#8a3c2a'], { p: [6, 0, 0, 0], height: 0.8, hue: '#ff4a3a' });
  S('ash', 'sand', ['#55504e', '#6a6562', '#7c7774', '#928d89'], { height: 0.2, mat: 'ash', hue: '#b0a8c0' });
  S('ashbricks', 'bricks', ['#3c3836', '#625c5a', '#7a7472', '#928c8a'], { p: [4, 2, 0, 0] });
  S('magma', 'cobble', ['#ffb030', '#2c1410', '#4a2018', '#ff6a14'], { p: [4, 2, 0, 0], emit: 0.6, anim: 1, height: 0.8, hue: '#ff3d8a' });
  S('ember_ore', 'ore', ['#2a0e0c', '#4c1c16', '#ff5a14', '#ffd24a'], { p: [2, 0, 0, 0], emit: 0.55, hue: '#ff7a2a' });
  S('fungus_stem', 'bark', ['#1a4a4a', '#2a6e68', '#3c8c82', '#58b0a0'], { p: [3, 0, 0, 0] });
  S('fungus_cap', 'capskin', ['#8a1a5a', '#c82a7a', '#e84a94', '#ffd0a0'], { p: [2, 0, 0, 0], emit: 0.45, hue: '#ff4ab0' });
  S('shroomlight', 'moss', ['#c86a18', '#f0942c', '#ffc050', '#fff0b0'], { emit: 1, hue: '#ffc050' });
  S('ash_moss', 'moss', ['#0e3a3c', '#17585a', '#217876', '#3aa89c'], { hue: '#2affd8' });
  S('citadel_tile', 'tiles', ['#140c12', '#2c1c26', '#3e2a36', '#b8762c'], { p: [2, 2, 1, 0], metal: 0.2, rough: 0.35 });
  S('glassrock', 'crystal', ['#07050c', '#130e1f', '#221a35', '#5a4880'], { rough: 0.06, metal: 0.2, hue: '#7a4aff' });
  S('palestone', 'pale', ['#a9a8b8', '#c6c4d2', '#d9d7e2', '#8d7ac8'], { height: 0.45, hue: '#d8ccff' });
  S('palebricks', 'bricks', ['#8b8a9e', '#bab8c8', '#d0ceda', '#e4e2ee'], { p: [2, 2, 0, 0], hue: '#d8ccff' });
  S('palepillar', 'columns', ['#8e8da2', '#b4b2c4', '#cccad8', '#e2e0ec'], { p: [1, 0, 0, 0], hue: '#d8ccff' });
  S('voidcrystal', 'crystal', ['#0c0620', '#2a146a', '#5a36c8', '#c8b0ff'], { emit: 0.55, rough: 0.05, trans: 0.4, hue: '#9a6aff' });
  S('spire_core_off', 'device', ['#5a5870', '#8a88a0', '#b0aec4', '#6a5a9a'], { p: [DEV.spire, 0, 0, 0] });
  S('spire_core_on', 'device', ['#ffd870', '#ffe8a0', '#fff4d0', '#ffffff'], { p: [DEV.spire, 1, 0, 0], emit: 1, hue: '#fff0a0' });
  S('palemoss', 'moss', ['#6c7c98', '#8a9cb8', '#a4b8d2', '#c8e0f4'], { hue: '#a8d8ff' });
  S('cinder_portal', 'portal', ['#5a0c02', '#c8380a', '#ff8a1c', '#ffe890'], { emit: 1, anim: 1, trans: 0.7, hue: '#ff5a2a' });
  S('pale_portal', 'portal', ['#0a0a28', '#2c2c80', '#8a8cf0', '#ffffff'], { p: [1, 0, 0, 0], emit: 1, anim: 1, trans: 0.7, hue: '#b8b8ff' });
  S('bramble', 'bark', ['#14100a', '#2a2012', '#3e3018', '#6a8c2a'], { p: [4, 0, 0, 0], height: 1, hue: '#a8ff3a' });
  S('thornvine', 'plant', ['#1c2a0c', '#34481a', '#4c6226', '#c84a5a'], { p: [PLANT.deadbush, 1, 0, 0], hue: '#ff4a7a' });
  S('tide_brick', 'bricks', ['#0e4048', '#1c6a70', '#2c8a8c', '#58b8ac'], { p: [2, 2, 0, 0], hue: '#2affe8' });
  S('tide_pillar', 'columns', ['#12505a', '#227c80', '#349c9a', '#6ac8b8'], { p: [1, 0, 0, 0], hue: '#2affe8' });
  S('colossus_crystal', 'crystal', ['#0c4a5a', '#18a8b8', '#5ae0e8', '#e0ffff'], { emit: 0.85, rough: 0.05, hue: '#5affff' });

  // =============================================================================================
  // BLOCKS
  // =============================================================================================
  const R = PH.R = { AIR: 0, CUBE: 1, CUTOUT: 2, TRANS: 3, CROSS: 4, BOXES: 5, LIQUID: 6, FLAT: 7, CROP: 8, WALL: 9, FIRE: 10 };
  const BLOCKS = PH.BLOCKS = [];
  const ID = PH.ID = {};
  function B(name, label, o = {}) {
    const r = o.r === undefined ? R.CUBE : o.r;
    const cube = r === R.CUBE;
    const b = {
      id: BLOCKS.length, name, label, r,
      solid: o.solid !== undefined ? o.solid : (r === R.CUBE || r === R.CUTOUT || r === R.TRANS || r === R.BOXES),
      opaque: o.opaque !== undefined ? o.opaque : cube,
      lop: o.lop !== undefined ? o.lop : (cube ? 15 : 0),
      t: o.t || name, h: o.h === undefined ? 1.5 : o.h, tool: o.tool || null, tier: o.tier || 0,
      drop: o.drop === undefined ? name : o.drop, snd: o.snd || 'stone', light: o.light || null,
      tint: o.tint || 0, wave: o.wave || 0, grav: !!o.grav, flam: o.flam || 0, repl: !!o.repl,
      climb: !!o.climb, boxes: o.boxes || null, orient: o.orient || null, cat: o.cat || 'building',
      support: o.support || null, interact: o.interact || null, noItem: !!o.noItem, col: o.col || null,
      emitFn: o.emitFn || null, faceFn: o.faceFn || null, fluid: o.fluid || 0, maxStack: o.maxStack || 64,
    };
    if (BLOCKS.length >= 1024) throw new Error('too many blocks');
    ID[name] = b.id; BLOCKS.push(b); return b;
  }
  const pick = (tier, h, o = {}) => Object.assign({ tool: 'pick', tier, h }, o);
  const axe = (h, o = {}) => Object.assign({ tool: 'axe', h, snd: 'wood' }, o);
  const dirtish = (h, o = {}) => Object.assign({ tool: 'shovel', h, snd: 'dirt' }, o);
  const plant = (o = {}) => Object.assign({ r: R.CROSS, h: 0.02, snd: 'grass', support: 'soil', wave: 2, cat: 'nature', repl: false }, o);

  B('air', 'Air', { r: R.AIR, solid: false, h: 0, drop: null, repl: true, noItem: true });
  B('stone', 'Stone', pick(1, 1.5, { drop: 'cobblestone' }));
  B('cobblestone', 'Cobblestone', pick(1, 2, { t: 'cobble' }));
  B('mossy_cobblestone', 'Mossy Cobblestone', pick(1, 2, { t: 'mossycobble' }));
  B('stone_bricks', 'Stone Bricks', pick(1, 2, { t: 'stonebricks' }));
  B('mossy_stone_bricks', 'Mossy Stone Bricks', pick(1, 2, { t: 'mossybricks' }));
  B('cracked_stone_bricks', 'Cracked Stone Bricks', pick(1, 2, { t: 'crackedbricks' }));
  B('chiseled_stone', 'Chiselled Stone', pick(1, 2, { t: 'chiseled' }));
  B('slate', 'Slate', pick(1, 2.6, { drop: 'cobbled_slate' }));
  B('cobbled_slate', 'Cobbled Slate', pick(1, 3, { t: 'slatebricks' }));
  B('slate_bricks', 'Slate Bricks', pick(1, 3, { t: 'slatebricks' }));
  B('granite', 'Granite', pick(1, 1.8));
  B('limestone', 'Limestone', pick(1, 1.4));
  B('marble', 'Marble', pick(1, 1.6));
  B('bedrock', 'Foundstone', { h: -1, drop: null });
  B('gravel', 'Gravel', dirtish(0.7, { grav: true, snd: 'gravel' }));
  B('dirt', 'Dirt', dirtish(0.6));
  B('coarse_dirt', 'Coarse Dirt', dirtish(0.65, { t: 'coarsedirt', snd: 'gravel' }));
  B('mud', 'Mud', dirtish(0.6, { snd: 'mud' }));
  B('clay_block', 'Clay', dirtish(0.7, { t: 'clay', drop: ['clay_ball', 4, 4], snd: 'mud' }));
  B('grass_block', 'Grass Block', dirtish(0.7, { t: { top: 'grass_top', bottom: 'dirt', side: 'grass_side' }, tint: 1, drop: 'dirt', snd: 'grass', cat: 'nature' }));
  B('snowy_grass', 'Snowy Grass', dirtish(0.7, { t: { top: 'snow', bottom: 'dirt', side: 'snowgrass_side' }, drop: 'dirt', snd: 'snow', cat: 'nature' }));
  B('podzol', 'Podzol', dirtish(0.6, { t: { top: 'podzoltop', bottom: 'dirt', side: 'podzolside' }, drop: 'dirt', cat: 'nature' }));
  B('moss_block', 'Moss Block', dirtish(0.3, { t: 'mossblock', snd: 'grass', cat: 'nature' }));
  B('path', 'Trodden Path', dirtish(0.65, { r: R.BOXES, opaque: false, lop: 15, t: { top: 'path_top', side: 'dirt', bottom: 'dirt' }, drop: 'dirt', boxes: () => [[0, 0, 0, 16, 15, 16]] }));
  B('farmland', 'Farmland', dirtish(0.6, { r: R.BOXES, opaque: false, lop: 15, t: { top: 'farmland', side: 'dirt', bottom: 'dirt' }, drop: 'dirt', boxes: () => [[0, 0, 0, 16, 15, 16]], faceFn: (b, f, s) => f === 2 ? (s & 1 ? 'farmland_wet' : 'farmland') : 'dirt' }));
  B('sand', 'Sand', dirtish(0.6, { grav: true, snd: 'sand' }));
  B('red_sand', 'Red Sand', dirtish(0.6, { grav: true, snd: 'sand', t: 'redsand' }));
  B('sandstone', 'Sandstone', pick(1, 1, { t: { top: 'sandstonetop', side: 'sandstone', bottom: 'sandstonetop' } }));
  B('cut_sandstone', 'Cut Sandstone', pick(1, 1, { t: { top: 'sandstonetop', side: 'cutsandstone', bottom: 'sandstonetop' } }));
  B('red_sandstone', 'Red Sandstone', pick(1, 1, { t: 'redsandstone' }));
  B('snow_block', 'Snow Block', dirtish(0.3, { t: 'snow', snd: 'snow' }));
  B('snow_layer', 'Snow', { r: R.BOXES, opaque: false, solid: false, h: 0.12, tool: 'shovel', t: 'snow', snd: 'snow', drop: 'snowball', support: 'solid', repl: true, cat: 'nature', boxes: (s) => [[0, 0, 0, 16, 2 * ((s & 7) + 1), 16]], col: (s) => (s & 7) >= 4 ? [[0, 0, 0, 16, 8, 16]] : [] });
  B('ice', 'Ice', pick(0, 0.5, { r: R.TRANS, opaque: false, lop: 1, snd: 'glass', drop: null, cat: 'nature' }));
  B('packed_ice', 'Packed Ice', pick(0, 0.7, { t: 'packedice', snd: 'glass' }));
  B('blue_ice', 'Blue Ice', pick(0, 1.2, { t: 'blueice', snd: 'glass' }));
  B('terracotta', 'Terracotta', pick(1, 1.25));
  for (const [n] of PH.DYES) {
    const cn = n.replace('light', 'light ');
    const L = cn.replace(/\b\w/g, c => c.toUpperCase());
    B(n + '_terracotta', L + ' Terracotta', pick(1, 1.25, { t: 'tc_' + n, cat: 'colour' }));
    B(n + '_wool', L + ' Wool', { h: 0.8, tool: 'sword', t: 'wool_' + n, snd: 'wool', flam: 0.5, cat: 'colour' });
    B(n + '_glass', L + ' Glass', { r: R.TRANS, opaque: false, lop: 0, h: 0.3, t: 'sglass_' + n, snd: 'glass', drop: null, cat: 'colour' });
  }
  B('glass', 'Glass', { r: R.CUTOUT, opaque: false, lop: 0, h: 0.3, snd: 'glass', drop: null });

  for (const [n, , , , , , tinted] of PH.WOODS) {
    const L = n[0].toUpperCase() + n.slice(1);
    B(n + '_log', L + ' Log', axe(2, { t: { top: n + '_rings', bottom: n + '_rings', side: n + '_bark' }, orient: 'axis', flam: 0.25, cat: 'nature' }));
    B(n + '_planks', L + ' Planks', axe(2, { t: n + '_planks', flam: 0.4 }));
    B(n + '_leaves', L + ' Leaves', { r: R.CUTOUT, opaque: false, lop: 1, h: 0.2, tool: 'sword', t: n + '_leaves', snd: 'leaves', tint: tinted ? 2 : 0, wave: 1, flam: 0.6, drop: 'leaves:' + n, cat: 'nature' });
    B(n + '_sapling', L + ' Sapling', plant({ t: n + '_sapling', flam: 0.4 }));
    B(n + '_door', L + ' Door', axe(2, { r: R.BOXES, opaque: false, t: n + '_door', orient: 'door', interact: 'door', maxStack: 16, boxes: doorBoxes, faceFn: (b, f, s) => (s & 16) ? n + '_doortop' : n + '_door', cat: 'utility' }));
    B(n + '_trapdoor', L + ' Trapdoor', axe(2, { r: R.BOXES, opaque: false, t: n + '_trapdoor', orient: 'trapdoor', interact: 'door', boxes: trapBoxes, climb: false, cat: 'utility' }));
  }
  function rotBox(b, face) { // base boxes face +Z (face id 4)
    const [x0, y0, z0, x1, y1, z1] = b;
    if (face === 4) return b;
    if (face === 5) return [16 - x1, y0, 16 - z1, 16 - x0, y1, 16 - z0, b[6]];
    if (face === 0) return [z0, y0, 16 - x1, z1, y1, 16 - x0, b[6]];
    return [16 - z1, y0, x0, 16 - z0, y1, x1, b[6]];
  }
  PH.rotBox = rotBox;
  function doorBoxes(s) {
    const f = s & 7, open = s & 8;
    // closed: slab on the side the door faces; open: swung 90 degrees against the left jamb
    const base = open ? [0, 0, 0, 2.5, 16, 16] : [0, 0, 13, 16, 16, 16];
    return [rotBox(base, f)];
  }
  function trapBoxes(s) {
    const f = s & 7, open = s & 8, top = s & 16;
    if (open) return [rotBox([0, 0, 0, 16, 16, 3], f)];
    return [top ? [0, 13, 0, 16, 16, 16] : [0, 0, 0, 16, 3, 16]];
  }
  B('thatch', 'Thatch', axe(0.6, { t: 'thatch', snd: 'grass', flam: 0.8, tool: 'hoe' }));
  B('whitewash', 'Whitewash', pick(0, 0.9));
  B('adobe', 'Adobe', pick(0, 1));
  B('roof_tiles', 'Clay Roof Tiles', pick(1, 1.4, { t: 'shingles' }));
  B('slate_tiles', 'Slate Roof Tiles', pick(1, 1.6, { t: 'slateshingles' }));
  B('hay_bale', 'Hay Bale', { h: 0.5, tool: 'hoe', t: { top: 'hay_top', bottom: 'hay_top', side: 'hay_side' }, snd: 'grass', flam: 0.7, orient: 'axis' });

  for (const [n, , , , tier] of PH.ORES) {
    const L = n[0].toUpperCase() + n.slice(1);
    const drop = n === 'coal' ? 'coal' : n === 'sapphire' ? 'sapphire' : n === 'ruby' ? 'ruby' : n === 'amber' ? ['amber', 1, 3] : n === 'quartz' ? ['quartz', 1, 3] : n === 'sparkdust' ? ['sparkdust', 3, 5] : 'raw_' + n;
    B(n + '_ore', n === 'amber' ? 'Fossil Amber' : L + ' Ore', pick(tier, 3, { drop, cat: 'nature' }));
    if (n !== 'amber') B('deep_' + n + '_ore', 'Deep ' + L + ' Ore', pick(tier, 4, { drop, cat: 'nature' }));
  }
  for (const n of ['copper', 'tin', 'iron', 'silver', 'gold', 'bronze', 'embersteel', 'prismite']) {
    B(n + '_block', 'Block of ' + n[0].toUpperCase() + n.slice(1), pick(2, 4, { snd: 'metal', light: n === 'prismite' ? [4, 7, 7] : null }));
  }
  B('sapphire_block', 'Block of Sapphire', pick(4, 4, { snd: 'crystal' }));
  B('ruby_block', 'Block of Ruby', pick(4, 4, { snd: 'crystal' }));
  B('amber_block', 'Block of Amber', pick(1, 2, { snd: 'crystal', light: [5, 3, 1] }));
  B('quartz_block', 'Quartz Block', pick(1, 1.5, { snd: 'crystal' }));
  B('coal_block', 'Block of Coal', pick(1, 3, { flam: 0.2 }));
  B('geode_crystal', 'Geode Crystal', pick(2, 1.5, { snd: 'crystal', light: [8, 5, 12] }));
  B('geode_shell', 'Geode Rind', pick(1, 2.2));
  B('quartz_cluster', 'Quartz Cluster', { r: R.CROSS, solid: false, h: 0.4, tool: 'pick', snd: 'crystal', drop: ['quartz', 2, 4], light: [5, 4, 6], support: 'solid', cat: 'nature' });
  B('geode_cluster', 'Geode Cluster', { r: R.CROSS, solid: false, h: 0.4, tool: 'pick', snd: 'crystal', drop: ['geode_shard', 1, 3], light: [7, 4, 11], support: 'solid', cat: 'nature' });
  B('dripstone', 'Dripstone', pick(1, 1.5));
  B('dripstone_spike', 'Dripstone Spike', { r: R.CROSS, solid: false, h: 0.5, tool: 'pick', t: 'dripspike', snd: 'stone', cat: 'nature' });

  B('water', 'Water', { r: R.LIQUID, solid: false, opaque: false, lop: 1, h: -1, drop: null, repl: true, tint: 3, snd: 'liquid', fluid: 1, noItem: true });
  B('lava', 'Lava', { r: R.LIQUID, solid: false, opaque: false, lop: 3, h: -1, drop: null, repl: true, snd: 'liquid', fluid: 2, light: [15, 9, 3], noItem: true });

  B('short_grass', 'Tall Grass', plant({ t: 'tallgrass', tint: 1, repl: true, drop: 'seeds_chance', flam: 0.6 }));
  B('fern', 'Fern', plant({ tint: 1, repl: true, drop: 'seeds_chance', flam: 0.6 }));
  B('dead_bush', 'Dry Bush', plant({ t: 'deadbush', repl: true, drop: ['stick', 0, 2], wave: 0, flam: 0.8, support: 'sandy' }));
  B('bush', 'Bush', { r: R.CUTOUT, opaque: false, lop: 0, solid: false, h: 0.2, t: 'bushleaf', snd: 'leaves', wave: 1, flam: 0.6, cat: 'nature', support: 'soil' });
  for (const [n, label] of PH.FLOWERS) B(n, label, plant({ flam: 0.5, cat: 'nature' }));
  B('brown_mushroom', 'Brown Mushroom', plant({ t: 'brownshroom', wave: 0, support: 'solid' }));
  B('red_mushroom', 'Red Mushroom', plant({ t: 'redshroom', wave: 0, support: 'solid' }));
  B('glowcap', 'Glowcap', plant({ light: [3, 10, 9], wave: 0, support: 'solid' }));
  B('cactus', 'Cactus', { r: R.BOXES, opaque: false, h: 0.5, t: { top: 'cactus_top', bottom: 'cactus_top', side: 'cactus_side' }, snd: 'wool', support: 'sandy', cat: 'nature', boxes: () => [[1, 0, 1, 15, 16, 15]] });
  B('reeds', 'Reeds', plant({ support: 'reed' }));
  B('bamboo', 'Bamboo', plant({ support: 'bamboo', flam: 0.5, solid: false }));
  B('kelp', 'Kelp', plant({ support: 'water', fluid: 1, drop: 'kelp', cat: 'nature' }));
  B('seagrass', 'Seagrass', plant({ support: 'water', fluid: 1, repl: true, drop: null }));
  B('lily_pad', 'Lily Pad', { r: R.FLAT, solid: false, h: 0.02, t: 'lilypad', snd: 'grass', support: 'onwater', cat: 'nature', tint: 0 });
  B('vine', 'Vine', { r: R.WALL, solid: false, h: 0.2, t: 'vine', snd: 'leaves', climb: true, tint: 2, wave: 1, flam: 0.7, cat: 'nature' });
  B('glow_lichen', 'Glow Lichen', { r: R.WALL, solid: false, h: 0.2, t: 'glowlichen', snd: 'grass', light: [2, 7, 6], cat: 'nature' });
  B('hanging_roots', 'Cave Vines', plant({ t: 'hangroots', light: [6, 6, 1], support: 'ceiling', drop: ['glow_berries', 0, 2], climb: true }));
  B('moss_carpet', 'Moss Carpet', { r: R.BOXES, opaque: false, solid: false, h: 0.1, t: 'mossblock', snd: 'grass', support: 'solid', cat: 'nature', boxes: () => [[0, 0, 0, 16, 1, 16]] });
  B('cobweb', 'Cobweb', { r: R.CROSS, solid: false, h: 0.8, tool: 'sword', t: 'cobweb', snd: 'wool', drop: 'string' });
  B('mushroom_stem', 'Giant Mushroom Stem', axe(0.8, { t: 'shroomstem', drop: ['brown_mushroom', 0, 1] }));
  B('red_cap', 'Red Mushroom Cap', axe(0.5, { t: 'shroomcap_red', drop: ['red_mushroom', 0, 1] }));
  B('brown_cap', 'Brown Mushroom Cap', axe(0.5, { t: 'shroomcap_brown', drop: ['brown_mushroom', 0, 1] }));
  B('gloam_cap', 'Gloam Cap', axe(0.5, { t: 'shroomcap_gloam', light: [2, 2, 5], drop: ['glowcap', 0, 1] }));
  for (const [n] of PH.CORALS) {
    const L = n[0].toUpperCase() + n.slice(1);
    B(n + '_coral', L + ' Coral Block', pick(1, 1.2, { t: 'coral_' + n, snd: 'coral', cat: 'nature' }));
    B(n + '_coral_fan', L + ' Coral Fan', plant({ t: 'coralfan_' + n, support: 'water', fluid: 1, snd: 'coral' }));
  }
  // crops: state = age 0..7 (4 visual stages)
  const crop = (name, label, spec, drop) => B(name, label, { r: R.CROP, solid: false, h: 0.02, t: spec + '_stage0', snd: 'grass', support: 'farm', drop, noItem: true, cat: 'nature', faceFn: (b, f, s) => spec + '_stage' + Math.min(3, (s & 7) >> 1), wave: 2 });
  crop('grain_crop', 'Grain', 'grain', 'crop:grain');
  crop('carrot_crop', 'Carrots', 'carrot', 'crop:carrot');
  crop('potato_crop', 'Potatoes', 'potato', 'crop:potato');
  crop('beet_crop', 'Beets', 'beet', 'crop:beet');
  B('berry_bush', 'Berry Bush', plant({ t: 'berry_stage0', support: 'soil', drop: 'crop:berry', wave: 0, h: 0.2, faceFn: (b, f, s) => 'berry_stage' + Math.min(3, (s & 7) >> 1) }));
  B('pumpkin_stem', 'Pumpkin Stem', { r: R.CROP, solid: false, h: 0.02, t: 'stem', snd: 'grass', support: 'farm', drop: 'pumpkin_seeds', noItem: true, tint: 0 });
  B('melon_stem', 'Melon Stem', { r: R.CROP, solid: false, h: 0.02, t: 'stem', snd: 'grass', support: 'farm', drop: 'melon_seeds', noItem: true });
  B('pumpkin', 'Pumpkin', axe(1, { t: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side' } }));
  B('jack_lantern', 'Pumpkin Lantern', axe(1, { t: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side', front: 'jack_face' }, orient: 'facing', light: [15, 11, 5] }));
  B('melon', 'Melon', axe(1, { t: { top: 'melon_top', bottom: 'melon_top', side: 'melon_side' }, drop: ['melon_slice', 3, 6] }));
  B('composter', 'Composter', axe(0.8, { r: R.BOXES, opaque: false, t: { top: 'composter', side: 'barrel_side', bottom: 'barrel_top' }, interact: 'composter', cat: 'utility', boxes: () => [[0, 0, 0, 16, 2, 16], [0, 2, 0, 2, 14, 16], [14, 2, 0, 16, 14, 16], [2, 2, 0, 14, 14, 2], [2, 2, 14, 14, 14, 16]] }));
  B('bee_hive', 'Bee Hive', axe(0.8, { t: { top: 'hay_top', bottom: 'hay_top', side: 'hive_side' }, interact: 'hive', cat: 'utility' }));
  B('honeycomb_block', 'Honeycomb Block', axe(0.6, { t: 'honeycomb', snd: 'wool' }));

  // ---- utility ---------------------------------------------------------------------------------
  const facingFaces = (front, side, top) => ({ top, bottom: top, side, front });
  B('crafting_table', 'Crafting Table', axe(2.5, { t: { top: 'craft_top', side: 'craft_side', bottom: 'oak_planks' }, interact: 'craft', flam: 0.2, cat: 'utility' }));
  B('furnace', 'Furnace', pick(1, 3.5, { t: facingFaces('furnace_front', 'furnace_side', 'furnace_top'), orient: 'facing', interact: 'furnace', cat: 'utility', faceFn: (b, f, s) => f === (s & 7) ? (s & 8 ? 'furnace_lit' : 'furnace_front') : null, emitFn: (s) => (s & 8) ? [13, 8, 3] : null }));
  B('kiln', 'Kiln', pick(1, 3.5, { t: facingFaces('kiln_front', 'kiln_side', 'furnace_top'), orient: 'facing', interact: 'kiln', cat: 'utility', faceFn: (b, f, s) => f === (s & 7) ? (s & 8 ? 'kiln_lit' : 'kiln_front') : null, emitFn: (s) => (s & 8) ? [13, 8, 3] : null }));
  const chestBoxes = () => [[1, 0, 1, 15, 14, 15]];
  B('chest', 'Chest', axe(2.5, { r: R.BOXES, opaque: false, t: facingFaces('chest_front', 'chest_side', 'chest_top'), orient: 'facing', interact: 'chest', boxes: chestBoxes, cat: 'utility' }));
  B('barrel', 'Barrel', axe(2.5, { t: { top: 'barrel_top', bottom: 'barrel_top', side: 'barrel_side' }, interact: 'chest', cat: 'utility' }));
  B('bookshelf', 'Bookshelf', axe(1.5, { t: { top: 'oak_planks', bottom: 'oak_planks', side: 'bookshelf' }, flam: 0.4, drop: ['book', 3, 3] }));
  B('anvil', 'Anvil', pick(2, 5, { r: R.BOXES, opaque: false, t: 'anvil', snd: 'metal', interact: 'anvil', cat: 'utility', boxes: (s) => [[2, 0, 2, 14, 4, 14], [5, 4, 4, 11, 10, 12], [2, 10, 0, 14, 16, 16]].map(b => rotBox(b, (s & 7) || 4)), orient: 'facing' }));
  B('inscribing_table', 'Inscribing Table', pick(2, 5, { r: R.BOXES, opaque: false, t: { top: 'inscriber_top', side: 'inscriber_side', bottom: 'glassrock' }, interact: 'inscribe', light: [3, 6, 7], cat: 'utility', boxes: () => [[0, 0, 0, 16, 12, 16]] }));
  B('alchemy_stand', 'Alchemy Stand', pick(1, 1, { r: R.BOXES, opaque: false, t: 'brewer', interact: 'alchemy', light: [2, 5, 3], cat: 'utility', boxes: () => [[1, 0, 1, 15, 2, 15], [7, 2, 7, 9, 14, 9], [2, 2, 6, 6, 8, 10], [10, 2, 6, 14, 8, 10], [6, 2, 2, 10, 8, 6]] }));
  B('loom', 'Loom', axe(2, { t: { top: 'oak_planks', bottom: 'oak_planks', side: 'craft_side', front: 'loom_front' }, orient: 'facing', interact: 'station', cat: 'utility' }));
  B('mason_bench', "Mason's Bench", pick(1, 2, { t: { top: 'mason_top', bottom: 'stone', side: 'stonebricks' }, interact: 'station', cat: 'utility' }));
  B('map_table', 'Map Table', axe(2, { t: { top: 'map_top', bottom: 'oak_planks', side: 'craft_side' }, interact: 'station', cat: 'utility' }));
  B('lectern', 'Lectern', axe(2, { r: R.BOXES, opaque: false, t: 'lectern_side', interact: 'station', cat: 'utility', boxes: () => [[1, 0, 1, 15, 2, 15], [5, 2, 5, 11, 11, 11], [1, 11, 3, 15, 15, 13]] }));
  B('sawhorse', 'Sawbench', axe(2, { r: R.BOXES, opaque: false, t: { top: 'saw_top', side: 'oak_planks', bottom: 'oak_planks' }, interact: 'station', cat: 'utility', boxes: () => [[0, 9, 2, 16, 12, 14], [1, 0, 3, 4, 9, 6], [12, 0, 3, 15, 9, 6], [1, 0, 10, 4, 9, 13], [12, 0, 10, 15, 9, 13]] }));
  B('shearing_post', 'Shearing Post', axe(2, { t: { top: 'oak_rings', bottom: 'oak_rings', side: 'shear_side' }, interact: 'station', cat: 'utility' }));
  B('herb_rack', 'Herb Rack', axe(2, { t: { top: 'oak_planks', bottom: 'oak_planks', side: 'herb_side' }, interact: 'station', cat: 'utility' }));
  B('notice_board', 'Notice Board', axe(2, { r: R.BOXES, opaque: false, t: 'notice_board', orient: 'facing', interact: 'notice', cat: 'utility', boxes: (s) => [[0, 5, 7, 16, 16, 9], [1, 0, 7, 3, 5, 9], [13, 0, 7, 15, 5, 9]].map(b => rotBox(b, (s & 7) || 4)) }));
  B('smith_anvil', "Smith's Block", pick(2, 4, { r: R.BOXES, opaque: false, t: 'anvil', snd: 'metal', boxes: () => [[3, 0, 3, 13, 4, 13], [5, 4, 5, 11, 9, 11], [1, 9, 4, 15, 13, 12]], cat: 'utility' }));
  B('bed', 'Bed', axe(0.4, { r: R.BOXES, opaque: false, t: 'bed_side', snd: 'wool', orient: 'bed', interact: 'bed', maxStack: 1, cat: 'utility', boxes: () => [[0, 3, 0, 16, 9, 16], [0, 0, 0, 3, 3, 3], [13, 0, 0, 16, 3, 3], [0, 0, 13, 3, 3, 16], [13, 0, 13, 16, 3, 16]], faceFn: (b, f, s) => f === 2 ? (s & 8 ? 'bed_head' : 'bed_foot') : 'bed_side' }));
  B('torch', 'Torch', { r: R.BOXES, solid: false, opaque: false, h: 0.02, t: 'torch', snd: 'wood', light: [15, 11, 6], support: 'torch', cat: 'utility', boxes: torchBoxes, col: () => [] });
  function torchBoxes(s) {
    const a = s & 7;
    if (a === 2 || a === 3) return [[7, 0, 7, 9, 10, 9]];
    return [rotBox([7, 3, 11, 9, 13, 13], a)];
  }
  B('lantern', 'Lantern', pick(0, 1, { r: R.BOXES, solid: true, opaque: false, t: 'lantern', snd: 'metal', light: [15, 12, 7], cat: 'utility', boxes: (s) => (s & 8) ? [[5, 7, 5, 11, 15, 11], [7, 15, 7, 9, 16, 9]] : [[5, 0, 5, 11, 8, 11], [6, 8, 6, 10, 10, 10]] }));
  B('tide_lamp', 'Tide Lamp', pick(0, 0.8, { light: [9, 15, 14], snd: 'crystal', cat: 'utility' }));
  B('hearth', 'Hearth Fire', axe(1.5, { r: R.BOXES, opaque: false, t: 'hearth_logs', light: [15, 10, 4], cat: 'utility', boxes: () => [[0, 0, 1, 16, 4, 5], [0, 0, 11, 16, 4, 15], [1, 3, 0, 5, 7, 16], [11, 3, 0, 15, 7, 16], [4, 0, 4, 12, 2, 12]] }));
  B('bell', 'Village Bell', pick(1, 2, { r: R.BOXES, opaque: false, t: 'bell', snd: 'metal', interact: 'bell', cat: 'utility', boxes: () => [[4, 3, 4, 12, 11, 12], [3, 3, 3, 13, 5, 13], [7, 11, 7, 9, 16, 9]] }));
  B('ladder', 'Ladder', { r: R.WALL, solid: false, h: 0.4, tool: 'axe', t: 'ladder', snd: 'wood', climb: true, cat: 'utility' });
  B('scaffolding', 'Scaffolding', { r: R.CUTOUT, opaque: false, lop: 0, h: 0.1, t: 'scaffold', snd: 'wood', climb: true, solid: false, cat: 'utility' });
  B('sign', 'Sign', axe(0.8, { r: R.BOXES, solid: false, opaque: false, t: 'sign', orient: 'facing', interact: 'sign', maxStack: 16, cat: 'utility', boxes: (s) => ((s & 8) ? [[0, 5, 14, 16, 13, 16]] : [[0, 7, 7, 16, 15, 9], [7, 0, 7, 9, 7, 9]]).map(b => rotBox(b, (s & 7) || 4)), col: () => [] }));
  B('rope_block', 'Rope Coil', axe(0.4, { t: 'rope', snd: 'wool' }));
  B('bone_block', 'Bone Block', pick(1, 1.2, { snd: 'bone' }));
  for (const n of ['oak', 'spruce', 'birch', 'gloam', 'acacia', 'jungle', 'cherry', 'mangrove']) {
    const L = n[0].toUpperCase() + n.slice(1);
    B(n + '_fence', L + ' Fence', axe(2, { r: R.BOXES, opaque: false, t: n + '_planks', flam: 0.4, boxes: fenceBoxes, col: (s, c) => fenceBoxes(s, c).map(b => [b[0], 0, b[2], b[3], 24, b[5]]) }));
  }
  function fenceBoxes(s, conn) { // conn: bit0 +X, bit1 -X, bit2 +Z, bit3 -Z
    const out = [[6, 0, 6, 10, 16, 10]];
    const c = conn || 0;
    for (const y of [6, 12]) {
      if (c & 1) out.push([10, y, 7, 16, y + 3, 9]);
      if (c & 2) out.push([0, y, 7, 6, y + 3, 9]);
      if (c & 4) out.push([7, y, 10, 9, y + 3, 16]);
      if (c & 8) out.push([7, y, 0, 9, y + 3, 6]);
    }
    return out;
  }
  PH.isFence = (id) => BLOCKS[id].boxes === fenceBoxes;
  function paneBoxes(s, conn) {
    let c = conn || 0; if (!c) c = 15;
    const out = [[7, 0, 7, 9, 16, 9]];
    if (c & 1) out.push([9, 0, 7, 16, 16, 9]);
    if (c & 2) out.push([0, 0, 7, 7, 16, 9]);
    if (c & 4) out.push([7, 0, 9, 9, 16, 16]);
    if (c & 8) out.push([7, 0, 0, 9, 16, 7]);
    return out;
  }
  B('glass_pane', 'Glass Pane', { r: R.BOXES, opaque: false, lop: 0, h: 0.3, t: 'glass', snd: 'glass', drop: null, boxes: paneBoxes });
  PH.isPane = (id) => BLOCKS[id].boxes === paneBoxes;
  const stairBoxes = (s) => {
    const f = s & 7 || 4, up = s & 8;
    const a = up ? [[0, 8, 0, 16, 16, 16], [0, 0, 0, 16, 8, 8]] : [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 8]];
    return a.map(b => rotBox(b, f));
  };
  const slabBoxes = (s) => (s & 1) ? [[0, 8, 0, 16, 16, 16]] : [[0, 0, 0, 16, 8, 16]];
  const SHAPED = PH.SHAPED = [['oak', 'oak_planks', 'axe'], ['spruce', 'spruce_planks', 'axe'], ['birch', 'birch_planks', 'axe'], ['gloam', 'gloam_planks', 'axe'], ['acacia', 'acacia_planks', 'axe'], ['cherry', 'cherry_planks', 'axe'], ['mangrove', 'mangrove_planks', 'axe'], ['jungle', 'jungle_planks', 'axe'], ['redwood', 'redwood_planks', 'axe'], ['cobblestone', 'cobblestone', 'pick'], ['stone_brick', 'stone_bricks', 'pick'], ['sandstone', 'sandstone', 'pick'], ['thatch', 'thatch', 'axe'], ['roof_tile', 'roof_tiles', 'pick'], ['slate_tile', 'slate_tiles', 'pick'], ['pale_brick', 'pale_bricks', 'pick'], ['basalt_brick', 'basalt_bricks', 'pick']];
  // the pale/basalt bases are declared below, so shaped variants are added after them

  // ---- Sparkdust engineering ---------------------------------------------------------------------
  const flatDev = (name, label, spec, o = {}) => B(name, label, Object.assign({ r: R.FLAT, solid: false, h: 0.02, t: spec, snd: 'stone', support: 'solid', cat: 'engineering' }, o));
  flatDev('spark_wire', 'Sparkdust Wire', 'wire', { drop: 'sparkdust', noItem: true, emitFn: (s) => (s & 15) > 0 ? [0, 2 + ((s & 15) >> 3), 2 + ((s & 15) >> 3)] : null });
  B('spark_torch', 'Glimmer Torch', { r: R.BOXES, solid: false, opaque: false, h: 0.02, t: 'sparktorch', snd: 'wood', support: 'torch', cat: 'engineering', boxes: torchBoxes, col: () => [], faceFn: (b, f, s) => (s & 8) ? 'sparktorch_off' : 'sparktorch', emitFn: (s) => (s & 8) ? null : [2, 9, 8] });
  B('lever', 'Lever', { r: R.BOXES, solid: false, opaque: false, h: 0.4, t: 'cobble', snd: 'wood', cat: 'engineering', interact: 'lever', col: () => [], boxes: (s) => attachBoxes(s & 7, [[5, 0, 4, 11, 3, 12], (s & 8) ? [7, 2, 9, 9, 11, 11] : [7, 2, 5, 9, 11, 7]]) });
  B('stone_button', 'Button', { r: R.BOXES, solid: false, opaque: false, h: 0.4, t: 'stone', snd: 'stone', cat: 'engineering', interact: 'button', col: () => [], boxes: (s) => attachBoxes(s & 7, [[5, 0, 6, 11, (s & 8) ? 1 : 3, 10]]) });
  function attachBoxes(face, boxes) { // boxes defined sitting on a floor (attach face 2 = support below)
    return boxes.map(([x0, y0, z0, x1, y1, z1]) => {
      if (face === 3) return [x0, 16 - y1, z0, x1, 16 - y0, z1];
      if (face === 0) return [16 - y1, z0, x0, 16 - y0, z1, x1];
      if (face === 1) return [y0, z0, x0, y1, z1, x1];
      if (face === 4) return [x0, z0, 16 - y1, x1, z1, 16 - y0];
      if (face === 5) return [x0, z0, y0, x1, z1, y1];
      return [x0, y0, z0, x1, y1, z1];
    });
  }
  B('pressure_plate', 'Pressure Plate', { r: R.BOXES, solid: false, opaque: false, h: 0.5, tool: 'pick', t: 'stone', snd: 'stone', support: 'solid', cat: 'engineering', col: () => [], boxes: (s) => [[1, 0, 1, 15, (s & 8) ? 0.5 : 1.5, 15]] });
  B('daylight_sensor', 'Daylight Sensor', axe(0.5, { r: R.BOXES, opaque: false, t: { top: 'daylight_top', side: 'oak_planks', bottom: 'oak_planks' }, cat: 'engineering', boxes: () => [[0, 0, 0, 16, 6, 16]] }));
  B('relay', 'Relay', { r: R.BOXES, opaque: false, h: 0.1, t: 'relay_top', snd: 'stone', support: 'solid', cat: 'engineering', interact: 'relay', orient: 'facing', col: () => [[0, 0, 0, 16, 2, 16]], boxes: (s) => [[0, 0, 0, 16, 2, 16], rotBox([7, 2, 11, 9, 6, 13], s & 7 || 4), rotBox([7, 2, 9 - 2 * ((s >> 3) & 3), 9, 5, 11 - 2 * ((s >> 3) & 3)], s & 7 || 4)], faceFn: (b, f, s) => f === 2 ? ((s & 32) ? 'relay_top_on' : 'relay_top') : 'stone' });
  B('spark_lamp', 'Spark Lamp', { h: 0.4, t: 'lamp_off', snd: 'glass', cat: 'engineering', faceFn: (b, f, s) => (s & 1) ? 'lamp_on' : 'lamp_off', emitFn: (s) => (s & 1) ? [15, 13, 8] : null });
  const pistonDef = (name, label, face) => B(name, label, pick(0, 0.8, { r: R.BOXES, opaque: false, lop: 0, t: 'piston_side', orient: 'facing6', cat: 'engineering', boxes: (s) => pistonBoxes(s), faceFn: (b, f, s) => f === (s & 7) ? ((s & 8) ? 'piston_back' : face) : f === ((s & 7) ^ 1) ? 'piston_back' : 'piston_side' }));
  function pistonBoxes(s) {
    if (!(s & 8)) return [[0, 0, 0, 16, 16, 16]];
    const f = s & 7;
    const cut = [[0, 0, 0, 12, 16, 16], [4, 0, 0, 16, 16, 16], [0, 0, 0, 16, 12, 16], [0, 4, 0, 16, 16, 16], [0, 0, 0, 16, 16, 12], [0, 0, 4, 16, 16, 16]];
    return [cut[f]];
  }
  pistonDef('piston', 'Piston', 'piston_face');
  pistonDef('sticky_piston', 'Sticky Piston', 'sticky_face');
  B('piston_head', 'Piston Head', pick(0, 0.8, { r: R.BOXES, opaque: false, lop: 0, t: 'piston_face', drop: null, noItem: true, boxes: (s) => headBoxes(s), faceFn: (b, f, s) => f === (s & 7) ? ((s & 8) ? 'sticky_face' : 'piston_face') : 'oak_planks' }));
  function headBoxes(s) {
    const f = s & 7;
    const plate = [[12, 0, 0, 16, 16, 16], [0, 0, 0, 4, 16, 16], [0, 12, 0, 16, 16, 16], [0, 0, 0, 16, 4, 16], [0, 0, 12, 16, 16, 16], [0, 0, 0, 16, 16, 4]];
    const arm = [[-4, 6, 6, 12, 10, 10], [4, 6, 6, 20, 10, 10], [6, -4, 6, 10, 12, 10], [6, 4, 6, 10, 20, 10], [6, 6, -4, 10, 10, 12], [6, 6, 4, 10, 10, 20]];
    return [plate[f], arm[f]];
  }
  B('dispenser', 'Dispenser', pick(1, 3, { t: facingFaces('dispenser_front', 'furnace_side', 'furnace_top'), orient: 'facing', interact: 'chest', cat: 'engineering' }));
  B('hopper', 'Hopper', pick(1, 3, { r: R.BOXES, opaque: false, t: { top: 'hopper_top', side: 'anvil', bottom: 'anvil' }, snd: 'metal', interact: 'chest', cat: 'engineering', orient: 'facing6', boxes: (s) => { const f = s & 7; const base = [[0, 10, 0, 16, 16, 16], [4, 4, 4, 12, 10, 12]]; const sp = { 0: [12, 4, 6, 16, 8, 10], 1: [0, 4, 6, 4, 8, 10], 3: [6, 0, 6, 10, 4, 10], 4: [6, 4, 12, 10, 8, 16], 5: [6, 4, 0, 10, 8, 4] }; base.push(sp[f] || sp[3]); return base; } }));
  B('note_block', 'Chime Block', axe(0.8, { t: 'noteblock', interact: 'note', cat: 'engineering' }));
  const railBoxes = () => [[0, 0, 0, 16, 1, 16]];
  flatDev('rail', 'Rail', 'rail', { snd: 'metal', h: 0.7, tool: 'pick', faceFn: (b, f, s) => ((s & 15) >= 2 && (s & 15) <= 5) ? 'rail_curve' : 'rail' });
  flatDev('powered_rail', 'Powered Rail', 'powerrail', { snd: 'metal', h: 0.7, tool: 'pick', faceFn: (b, f, s) => (s & 16) ? 'powerrail_on' : 'powerrail' });
  B('powder_keg', 'Powder Keg', axe(0.2, { t: { top: 'keg_top', bottom: 'keg_top', side: 'keg_side' }, flam: 1, interact: 'keg', cat: 'engineering' }));
  B('fire', 'Fire', { r: R.FIRE, solid: false, h: 0.01, t: 'fire', drop: null, light: [15, 10, 4], repl: true, noItem: true, snd: 'wool' });
  B('pale_fire', 'Pale Fire', { r: R.FIRE, solid: false, h: 0.01, t: 'soulfire', drop: null, light: [5, 11, 15], repl: true, noItem: true, snd: 'wool' });

  // ---- structures & lairs -----------------------------------------------------------------------
  B('monster_nest', 'Monster Nest', pick(1, 5, { r: R.CUTOUT, opaque: false, lop: 1, t: 'spawner', snd: 'metal', drop: null, light: [4, 1, 7], cat: 'utility' }));
  B('nest_mound', 'Nest Mound', dirtish(1, { t: 'nest_block' }));
  B('lore_tablet', 'Lore Tablet', pick(1, 6, { t: 'lore_tablet', interact: 'tablet', light: [2, 5, 6], cat: 'utility' }));
  B('relic_socket', 'Relic Socket', { h: -1, t: 'relic_socket', interact: 'socket', drop: null, cat: 'utility', faceFn: (b, f, s) => ['relic_socket', 'relic_heartwood', 'relic_tidepearl', 'relic_emberCrown'][s & 3], emitFn: (s) => (s & 3) ? [8, 8, 10] : null });
  B('keystone', 'Resonant Keystone', pick(4, 8, { t: 'keystone_core', light: [8, 12, 13], snd: 'crystal', drop: 'resonant_core', cat: 'utility' }));
  B('prism_lantern', 'Prism Lantern', pick(0, 1.5, { t: 'prism_lantern', light: [15, 15, 15], snd: 'crystal', interact: 'prism', cat: 'utility', r: R.BOXES, opaque: false, boxes: () => [[3, 0, 3, 13, 2, 13], [4, 2, 4, 12, 12, 12], [5, 12, 5, 11, 14, 11], [7, 14, 7, 9, 16, 9]] }));
  B('bramble', 'Bramble', axe(1.2, { t: 'bramble', snd: 'wood', flam: 0.6, cat: 'nature' }));
  B('thorns', 'Thorns', { r: R.CROSS, solid: false, h: 0.8, tool: 'sword', t: 'thornvine', snd: 'leaves', flam: 0.7, drop: null, cat: 'nature' });
  B('tide_bricks', 'Tide Bricks', pick(2, 4, { t: 'tide_brick' }));
  B('tide_pillar', 'Tide Pillar', pick(2, 4, { t: 'tide_pillar', orient: 'axis' }));
  B('colossus_crystal', 'Colossus Crystal', pick(1, 2, { light: [5, 12, 13], snd: 'crystal', drop: ['geode_shard', 1, 2] }));
  B('basalt', 'Basalt', pick(1, 2, { t: { top: 'basalt_top', bottom: 'basalt_top', side: 'basalt' }, orient: 'axis' }));
  B('basalt_bricks', 'Basalt Bricks', pick(1, 3, { t: 'basaltbricks' }));
  B('cinder_rock', 'Cinder Rock', pick(1, 0.8, { t: 'cinderrock' }));
  B('ash_block', 'Ash', dirtish(0.5, { t: 'ash', snd: 'sand' }));
  B('ash_bricks', 'Ash Bricks', pick(1, 2, { t: 'ashbricks' }));
  B('magma_rock', 'Magma Rock', pick(1, 1, { t: 'magma', light: [7, 3, 1] }));
  B('ember_ore', 'Ember Ore', pick(4, 5, { drop: 'raw_ember', light: [8, 4, 1], cat: 'nature' }));
  B('fungus_stem', 'Cinder Fungus Stem', axe(1.5, { t: 'fungus_stem', cat: 'nature' }));
  B('fungus_cap', 'Cinder Fungus Cap', axe(0.6, { t: 'fungus_cap', light: [9, 3, 7], cat: 'nature' }));
  B('shroomlight', 'Sporelamp', axe(0.6, { light: [15, 12, 6], snd: 'wool', cat: 'nature' }));
  B('ash_moss', 'Teal Ashmoss', dirtish(0.5, { t: 'ash_moss', snd: 'grass', cat: 'nature' }));
  B('citadel_tile', 'Citadel Tile', pick(2, 6, { t: 'citadel_tile' }));
  B('glassrock', 'Glassrock', pick(4, 25));
  B('gate_frame', 'Gate Frame', pick(2, 6, { t: 'gate_frame' }));
  B('pale_stone', 'Pale Stone', pick(1, 3, { t: 'palestone' }));
  B('pale_bricks', 'Pale Bricks', pick(1, 3, { t: 'palebricks' }));
  B('pale_pillar', 'Pale Pillar', pick(1, 3, { t: 'palepillar', orient: 'axis' }));
  B('pale_moss', 'Pale Moss', dirtish(0.5, { t: 'palemoss', snd: 'grass' }));
  B('void_crystal', 'Void Crystal', pick(4, 4, { t: 'voidcrystal', light: [6, 4, 12], snd: 'crystal' }));
  B('prismite_ore', 'Prismite Ore', pick(5, 8, { t: 'voidcrystal', light: [5, 12, 11], drop: 'raw_prismite', faceFn: () => 'prismite_ore_face', cat: 'nature' }));
  S('prismite_ore_face', 'ore', ['#a9a8b8', '#c6c4d2', '#40e0d0', '#e8fffb'], { p: [3, 0, 0, 0], emit: 0.5, hue: '#7affee' });
  B('spire_core', 'Lantern Spire Core', { h: -1, t: 'spire_core_off', interact: 'spire', drop: null, faceFn: (b, f, s) => (s & 1) ? 'spire_core_on' : 'spire_core_off', emitFn: (s) => (s & 1) ? [15, 14, 10] : [3, 3, 5] });
  B('cinder_portal', 'Cinder Gate Portal', { r: R.TRANS, solid: false, opaque: false, h: -1, drop: null, light: [11, 6, 2], noItem: true, snd: 'glass' });
  B('pale_portal', 'Pale Gate Portal', { r: R.TRANS, solid: false, opaque: false, h: -1, drop: null, light: [8, 8, 15], noItem: true, snd: 'glass' });

  for (const [n, base, tool] of SHAPED) {
    const bb = BLOCKS[ID[base]];
    const L = n.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
    const o = { r: R.BOXES, opaque: false, lop: 0, t: bb.t, h: bb.h, tool, tier: bb.tier, snd: bb.snd, flam: bb.flam, cat: 'building' };
    B(n + '_stairs', L + ' Stairs', Object.assign({ orient: 'stairs', boxes: stairBoxes }, o));
    B(n + '_slab', L + ' Slab', Object.assign({ orient: 'slab', boxes: slabBoxes }, o));
  }

  // ---- flattened lookup tables used by the hot loops --------------------------------------------
  const N = 1024;
  PH.T_R = new Uint8Array(N); PH.T_OPAQUE = new Uint8Array(N); PH.T_LOP = new Uint8Array(N); PH.T_SOLID = new Uint8Array(N);
  PH.T_EMIT = new Uint16Array(N); PH.T_FLUID = new Uint8Array(N);
  const packEmit = (e) => e ? (e[0] << 8) | (e[1] << 4) | e[2] : 0;
  PH.packEmit = packEmit;
  for (const b of BLOCKS) {
    PH.T_R[b.id] = b.r; PH.T_OPAQUE[b.id] = b.opaque ? 1 : 0; PH.T_LOP[b.id] = b.lop; PH.T_SOLID[b.id] = b.solid ? 1 : 0;
    PH.T_EMIT[b.id] = packEmit(b.light); PH.T_FLUID[b.id] = b.fluid;
  }
  PH.emitOf = function (v) {
    const id = v & 1023, b = BLOCKS[id];
    if (b.emitFn) { const e = b.emitFn(v >> 10); return e ? packEmit(e) : 0; }
    return PH.T_EMIT[id];
  };
  PH.V = (name, state = 0) => { const id = ID[name]; if (id === undefined) throw new Error('unknown block ' + name); return id | (state << 10); };
  // face ids: 0 +X, 1 -X, 2 +Y, 3 -Y, 4 +Z, 5 -Z
  PH.DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

  // resolve texture layer for a face of a block value
  const faceCache = new Int32Array(1024 * 64 * 6).fill(-1);
  PH.faceLayer = function (v, face) {
    const key = ((v & 1023) * 64 + (v >> 10)) * 6 + face;
    let r = faceCache[key];
    if (r >= 0) return r;
    const id = v & 1023, s = v >> 10, b = BLOCKS[id];
    let name = null;
    if (b.faceFn) name = b.faceFn(b, face, s);
    if (!name) {
      const t = b.t;
      if (typeof t === 'string') name = t;
      else {
        let f = face;
        if (b.orient === 'axis') {
          const ax = s & 3;
          const end = ax === 0 ? (face === 2 || face === 3) : ax === 1 ? (face === 0 || face === 1) : (face === 4 || face === 5);
          name = end ? t.top : t.side;
        } else if (b.orient === 'facing' && t.front && f === ((s & 7) || 4)) name = t.front;
        else name = f === 2 ? (t.top || t.all || t.side) : f === 3 ? (t.bottom || t.all || t.side) : (t.side || t.all);
      }
    }
    r = SPEC_ID[name];
    if (r === undefined) throw new Error('missing spec ' + name + ' for block ' + b.name);
    faceCache[key] = r;
    return r;
  };
})();
