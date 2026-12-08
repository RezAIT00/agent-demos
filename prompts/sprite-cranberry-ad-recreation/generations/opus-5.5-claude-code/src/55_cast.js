// ============================================================================
//  CAST — original clay-puppet designs built from the parametric kit
// ============================================================================
function smoothMat(key, hex, { rough = 0.6, sheen = 0.4, rim = 0.5, map = null } = {}) {
  return cm('smooth' + key, () => withRim(new THREE.MeshPhysicalMaterial({ color: hex, roughness: rough, sheen, sheenColor: C('#ffffff'), sheenRoughness: 0.6, map }), rim));
}
function dressTex() {
  return ctex('dress', () => {
    const w = 512, h = 256, c = mkCanvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#1f7a5a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#17604a';
    for (const u of [0.18, 0.82]) x.fillRect(u * w - 40, 0, 80, h);   // side panels
    x.fillRect(0.5 * w - 18, 0, 36, h * 0.45);
    return toTex(c);
  });
}
const CAST_SPECS = {
  droneKid: () => ({
    height: 1.12, headSize: 0.16, skin: '#6e4129', eyeSize: 0.2, eyeSpread: 0.33, eyeY: 0.08, ears: 1.35,
    head: { w: 0.9, h: 1.0, d: 0.9, jaw: 0.3, nose: 0.2, noseW: 0.2, lips: 0.08, cheek: 0.04 },
    shoulderW: 0.15, chestR: 0.13, waistR: 0.125, hipR: 0.12, legR: 0.042, armR: 0.056,
    top: { tex: tSweaterKids('mustard'), key: 'kidMustard' }, legs: { color: '#3a4a6a' }, shoes: { color: '#e8e4dc' },
    hair: { type: 'buzz', color: '#140c08' }, acc: [{ type: 'beanie', color: '#c8322e' }],
  }),
  sister: () => ({
    height: 1.44, headSize: 0.16, skin: '#7a4a30', eyeSize: 0.21, eyeSpread: 0.32, ears: 0.9,
    head: { w: 0.84, h: 1.05, d: 0.88, jaw: 0.35, nose: 0.15, lips: 0.07 },
    shoulderW: 0.16, chestR: 0.145, waistR: 0.14, hipR: 0.13, legR: 0.045, armR: 0.058,
    top: { tex: tSweaterKids('teal'), key: 'kidTeal' }, legs: { color: '#5a4a3a' }, shoes: { color: '#7a3a2a' },
    hair: { type: 'bob', color: '#2b1810' }, acc: [{ type: 'headband', color: '#e8b830' }],
  }),
  teen: () => ({
    height: 1.66, headSize: 0.15, skin: '#6a3d26', eyeSize: 0.2, eyeSpread: 0.31, ears: 1.0,
    head: { w: 0.82, h: 1.08, d: 0.88, jaw: 0.25, nose: 0.17, lips: 0.07, chin: 0.05 },
    shoulderW: 0.17, chestR: 0.145, waistR: 0.135, hipR: 0.12, legR: 0.045, armR: 0.056, armLen: 1.05,
    top: { tex: tSweaterKids('forest'), key: 'kidForest' }, legs: { color: '#2a2a32' }, shoes: { color: '#f0ece4' },
    hair: { type: 'short', color: '#150d08' }, acc: [{ type: 'glasses', color: '#1a1a1a', round: true, w: 0.25 }],
  }),
  auntie: () => ({
    height: 1.6, headSize: 0.19, skin: '#a8714a', eyeSize: 0.19, eyeSpread: 0.31, ears: 0.9, eyeCol: '#2a1a10',
    head: { w: 0.92, h: 1.0, d: 0.92, jaw: 0.12, nose: 0.17, noseW: 0.2, cheek: 0.1, lips: 0.08, chin: 0.02 },
    shoulderW: 0.22, chestR: 0.21, waistR: 0.21, hipR: 0.2, belly: 0.02, legR: 0.06, armR: 0.065,
    top: { tex: tAuntieSweater(), key: 'auntieSweater' }, legs: { color: '#3a3438' }, shoes: { color: '#2a2a2a' },
    hair: { type: 'short', color: '#1a120c' },
    acc: [{ type: 'beret', color: '#d9a531' }, { type: 'glasses', color: '#6a3a1a', round: true, w: 0.27, h: 0.17 }, { type: 'earring', hoop: true, size: 0.045 }],
  }),
  uncleTeal: () => ({
    height: 1.72, headSize: 0.16, skin: '#6a3c26', eyeSize: 0.19, eyeSpread: 0.31,
    head: { w: 0.84, h: 1.04, d: 0.9, jaw: 0.25, nose: 0.17 },
    shoulderW: 0.18, chestR: 0.14, waistR: 0.13, hipR: 0.13, legR: 0.05,
    top: { tex: tPlainKnit('rust', '#b0522a'), key: 'rust' }, legs: { color: '#33302e' }, shoes: { color: '#2a2018' },
    hair: { type: 'short', color: '#120a06' },
    acc: [{ type: 'collar' }, { type: 'beard', color: '#120a06' }],
  }),
  uncleBald: () => ({
    height: 1.74, headSize: 0.17, skin: '#7a4a32', eyeSize: 0.18, eyeSpread: 0.31,
    head: { w: 0.9, h: 1.04, d: 0.92, jaw: 0.15, nose: 0.18, cheek: 0.06 },
    shoulderW: 0.2, chestR: 0.17, waistR: 0.17, hipR: 0.16, belly: 0.02, legR: 0.055,
    top: { tex: tStripedKnit('oliveStripe', '#5a6a2a', '#e8dcc0', 8), key: 'oliveStripe' }, legs: { color: '#3a3a40' }, shoes: { color: '#222' },
    hair: { type: 'bald' }, acc: [{ type: 'moustache' }],
  }),
  purpleWoman: () => ({
    height: 1.72, headSize: 0.15, skin: '#7a4a30', eyeSize: 0.21, eyeSpread: 0.31,
    head: { w: 0.8, h: 1.08, d: 0.86, jaw: 0.35, nose: 0.14, lips: 0.07, chin: 0.04 },
    shoulderW: 0.16, chestR: 0.13, waistR: 0.11, hipR: 0.14, legR: 0.045, armR: 0.04,
    top: { mat: smoothMat('dressE', '#ffffff', { map: dressTex(), rim: 0.6 }) }, sleeve: { mat: smoothMat('dressSlE', '#1f7a5a', { rim: 0.6 }) },
    legs: { mat: smoothMat('dress2E', '#17604a') }, shoes: { color: '#2a2a2a' },
    hair: { type: 'short', color: '#1a100a' }, acc: [{ type: 'earring', pearl: true, size: 0.04 }],
  }),
  beretGuy: () => ({
    height: 1.82, headSize: 0.17, skin: '#4a2a1a', eyeSize: 0.18, eyeSpread: 0.31,
    head: { w: 0.86, h: 1.06, d: 0.9, jaw: 0.2, nose: 0.18, lips: 0.1 },
    shoulderW: 0.22, chestR: 0.18, waistR: 0.17, hipR: 0.16, legR: 0.055, armR: 0.06,
    top: { tex: knitTex('nordicRC', 64, 64, (i, j) => (j >= 24 && j <= 30) ? (fairIsleRow(i, j, 'cross') ? '#f0e8d8' : '#a8202a') : jitterColor('#a8202a', 0.04, i, j)), key: 'nordicRC' },
    legs: { color: '#3a3a3a' }, shoes: { color: '#222' },
    hair: { type: 'locs', color: '#151010' },
    acc: [{ type: 'beard', color: '#151010' }, { type: 'beanie', color: '#8a8a8a' }],
  }),
  cardiganGuy: () => ({
    height: 1.7, headSize: 0.18, skin: '#c08a62', eyeSize: 0.19, eyeSpread: 0.3, eyeCol: '#3a2414',
    head: { w: 0.9, h: 1.04, d: 0.92, jaw: 0.1, nose: 0.15, cheek: 0.09, lips: 0.05 },
    shoulderW: 0.2, chestR: 0.17, waistR: 0.17, hipR: 0.16, belly: 0.02, legR: 0.055,
    top: { tex: tPlainKnit('navyKnit', '#24304e'), key: 'navyKnit' },
    legs: { color: '#8a7a64' }, shoes: { color: '#3a2418' },
    hair: { type: 'short', color: '#4a2a18' },
    acc: [{ type: 'collar' }, { type: 'glasses', color: '#1a1a1a', w: 0.26, h: 0.14 }],
  }),
  grandma: () => ({
    height: 1.55, headSize: 0.18, skin: '#5a3220', eyeSize: 0.17, eyeSpread: 0.3,
    head: { w: 0.9, h: 1.02, d: 0.92, jaw: 0.15, nose: 0.19, noseW: 0.21, cheek: 0.09, lips: 0.08 },
    shoulderW: 0.2, chestR: 0.19, waistR: 0.19, hipR: 0.19, belly: 0.02, legR: 0.055,
    top: { mat: smoothMat('redVelvet', '#8e1a2a', { rough: 0.7, sheen: 0.8 }) }, sleeve: { tex: tPlainKnit('creamShawl', '#ece2cc'), key: 'creamShawlS' },
    legs: { color: '#3a3030' }, shoes: { color: '#3a2a20' },
    hair: { type: 'grey', color: '#a8a39c' },
    acc: [{ type: 'cardigan', mat: matKnit(tPlainKnit('creamShawl', '#ece2cc'), { key: 'creamShawlM', rim: 1.2 }), gap: 0.7 },
      { type: 'glasses', color: '#c89a3a', mat: MAT.gold, round: true, w: 0.27 }],
  }),
  littleGirl: () => ({
    height: 1.05, headSize: 0.15, skin: '#4e2c1c', eyeSize: 0.24, eyeSpread: 0.33, ears: 0.8,
    head: { w: 0.88, h: 1.0, d: 0.9, jaw: 0.3, nose: 0.14, lips: 0.06 },
    shoulderW: 0.12, chestR: 0.1, waistR: 0.1, hipR: 0.1, legR: 0.036, armR: 0.038,
    top: { tex: tPlainKnit('girlYellow', '#e8b830'), key: 'girlYellow' }, legs: { color: '#5a3a6a' }, shoes: { color: '#2a2a2a' },
    hair: { type: 'bob', color: '#1e120c' }, acc: [],
  }),
  hero: () => ({
    height: 2.02, headSize: 0.15, skin: '#5a3220', eyeSize: 0.16, eyeSpread: 0.3, eyeY: 0.12, eyeCol: '#2a1a0e',
    head: { w: 0.84, h: 1.1, d: 0.92, jaw: 0.05, cranium: 0.02, nose: 0.17, noseW: 0.2, brow: 0.08, cheek: 0.05, lips: 0.09, chin: 0.06 },
    shoulderW: 0.26, chestR: 0.2, waistR: 0.16, hipR: 0.15, legR: 0.06, armR: 0.062, ellip: 0.68, neckLen: 0.08,
    top: { tex: tHeroHoodie(), key: 'heroKnit' },
    legs: { tex: tPlainKnit('charcoal', '#3a3a3e', 48, 64, 0.05), color: '#ffffff' }, shoes: { color: '#eeeae2' },
    hair: { type: 'buzz', color: '#120a06' },
    acc: [{ type: 'beard', color: '#120a06' }, { type: 'vest', color: '#c8965e' }],
    mouthW: 0.4,
  }),
  turkeyGuy: () => ({
    height: 1.7, headSize: 0.16, skin: '#7a4a2c', eyeSize: 0.21, eyeSpread: 0.31,
    head: { w: 0.84, h: 1.06, d: 0.88, jaw: 0.3, nose: 0.16 },
    shoulderW: 0.17, chestR: 0.14, waistR: 0.13, hipR: 0.13, legR: 0.05,
    top: { tex: knitTex('checkShirt', 48, 48, (i, j) => ((i % 6 < 1) || (j % 6 < 1)) ? '#b8b0b8' : '#f2eef0'), key: 'checkShirt' },
    legs: { color: '#2a2a3a' }, hair: { type: 'short', color: '#120a06' },
  }),
};
const ELDER_COLORS = ['#7a5a8a', '#4a6a8a', '#8a4a3a', '#5a7a4a', '#8a7a5a', '#6a3a4a'];
function makeExtra(seed, { grey = false, beanie = null, female = false } = {}) {
  const r = RNG(seed);
  const skin = r.pick(['#5a3220', '#6a3c26', '#7a4a30', '#8a5638', '#a06a44']);
  const top = r.pick(ELDER_COLORS);
  const spec = {
    height: r.range(1.55, 1.8), headSize: r.range(0.15, 0.18), skin, eyeSize: r.range(0.17, 0.21), eyeSpread: 0.31,
    head: { w: r.range(0.82, 0.92), h: r.range(0.98, 1.08), d: 0.9, jaw: r.range(0.1, 0.3), nose: r.range(0.14, 0.2), cheek: r.range(0.03, 0.08) },
    shoulderW: r.range(0.16, 0.21), chestR: r.range(0.13, 0.19), waistR: r.range(0.13, 0.18), hipR: 0.15,
    top: { tex: tPlainKnit('extra' + top, top), key: 'extra' + top }, legs: { color: '#3a3a3a' },
    hair: { type: grey ? 'grey' : r.pick(['short', 'buzz', 'bun', 'bald']), color: grey ? '#b8b4ae' : '#1a120c' },
    acc: [],
  };
  if (beanie) spec.acc.push({ type: 'beanie', color: beanie });
  if (r() < 0.3) spec.acc.push({ type: 'glasses', color: '#2a2a2a', w: 0.25 });
  return makePuppet(spec);
}
const castCache = {};
function makeCast(name) { return makePuppet(CAST_SPECS[name]()); }

// a neutral standing pose
const POSE_STAND = {
  hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  rSh: [0.05, 0, 0.12], rEl: [-0.25, 0, 0], lSh: [0.05, 0, 0.12], lEl: [-0.25, 0, 0], rWr: [0, 0, 0], lWr: [0, 0, 0],
  rHip: [0, 0, 0], rKnee: [0, 0, 0], lHip: [0, 0, 0], lKnee: [0, 0, 0], handL: [0.3, 0.08, 0.3], handR: [0.3, 0.08, 0.3],
  look: [0, 0], lid: 0.28, mouth: { open: 0, smile: 0 },
};
const POSE_SIT = Object.assign({}, POSE_STAND, { rHip: [-1.5, 0, 0.08], lHip: [-1.5, 0, 0.08], rKnee: [1.5, 0, 0], lKnee: [1.5, 0, 0] });
function pose(base, over) { return Object.assign({}, base, over); }
