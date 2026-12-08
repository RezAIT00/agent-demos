// ===================== the cast =====================
// UVs for sculpted (SDF) meshes so knit textures can be applied
function sphericalUV(geo, cy = 0, su = 8, sv = 4) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i);
    uv[i * 2] = (Math.atan2(x, z) / (Math.PI * 2) + 0.5) * su;
    uv[i * 2 + 1] = (Math.atan2(y, Math.hypot(x, z)) / Math.PI + 0.5) * sv;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
// remove a V or straight opening from the front of a torso
function openFront(geo, gap) {
  const uv = geo.attributes.uv, idx = geo.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    const u = (uv.getX(idx[i]) + uv.getX(idx[i + 1]) + uv.getX(idx[i + 2])) / 3;
    const v = (uv.getY(idx[i]) + uv.getY(idx[i + 1]) + uv.getY(idx[i + 2])) / 3;
    if (Math.abs(u - 0.5) > gap(v)) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  geo.setIndex(keep);
  return geo;
}

const charcoal = () => mcached('charcoalKnit', () => knit(yarnTex('#27222a', { repeat: [3, 3], heather: 0.3 }), { nRepeat: [6, 6], rim: 1.5 }));
const santaMat = () => mcached('santaMat', () => knit(santaSweaterTex(), { nRepeat: [24, 16], nScale: 0.55, rim: 1.5, side: THREE.DoubleSide }));

function santaKid(head, { rows, hip, foot, legR = 0.34, armR = 0.34, hand = 0.8 }) {
  const p = makePuppet({
    head,
    torso: { mat: santaMat(), rows, fuzz: { color: '#4a3c3a', count: 5000, length: 0.09 } },
    collar: { mat: charcoal(), r: 0.46, h: 0.46, y: -1.04, fuzz: '#4a3c3a' },
    arm: { mat: charcoal(), r: armR, cuff: 1.12, hand },
    legs: { mat: mcached('greyTrouser', () => knit(yarnTex('#77716f', { repeat: [3, 5] }), { nRepeat: [5, 10], rim: 1.2 })), hipX: 0.4, hipY: hip, footX: 0.46, footY: foot, r: legR, shoe: shoeBuilder('#3a2a24', '#c9b49a') },
  });
  for (const a of Object.values(p.arms)) addFuzz(a.cuff, { count: 200, length: 0.06, color: '#4a3c3a' });
  return p;
}

function droneKid() {
  return santaKid({
    seed: 11, skin: '#6f3620', lip: '#7e352c',
    cranium: { y: 0.2, z: -0.06, r: [0.84, 0.84, 0.86] },
    face: { y: -0.24, z: 0.1, r: [0.66, 0.62, 0.66] },
    jaw: { w: 0.44, y: -0.5, r: 0.19 },
    chin: { y: -0.72, z: 0.46, r: 0.19 },
    eye: { x: 0.315, y: 0.03, z: 0.625, r: 0.205 },
    nose: { y: -0.23, tip: 0.148, wing: 0.12, wingX: 0.17, z: 0.85 },
    mouth: { y: -0.5, w: 0.25, z: 0.73, curve: 0.0 },
    brow: { y: 0.34, thick: 0.034, len: 0.18 },
    ear: { x: 0.85, y: -0.05, size: 0.25, out: 0.85 },
    neck: { r: 0.28 },
    paintHair: [0.56, 0.1, -0.45],
    hair: { kind: 'buzz', color: '#1b100c', thick: 0.014 },
  }, {
    rows: [[-0.9, 0.36, 0.34, -0.1], [-1.15, 0.72, 0.48, -0.1], [-1.55, 1.0, 0.56, -0.08], [-2.4, 1.02, 0.62, -0.03], [-3.3, 1.08, 0.66, 0], [-3.6, 0.98, 0.6, 0]],
    hip: -3.4, foot: -5.3, armR: 0.33,
  });
}

function sister() {
  return santaKid({
    seed: 12, skin: '#8c4327', lip: '#96392f',
    cranium: { y: 0.18, z: -0.06, r: [0.77, 0.82, 0.82] },
    face: { y: -0.24, z: 0.11, r: [0.62, 0.66, 0.65] },
    jaw: { w: 0.4, y: -0.54, r: 0.18 },
    chin: { y: -0.78, z: 0.46, r: 0.16 },
    eye: { x: 0.3, y: 0.06, z: 0.615, r: 0.19 },
    nose: { y: -0.22, tip: 0.115, wing: 0.085, wingX: 0.12, z: 0.85 },
    mouth: { y: -0.5, w: 0.22, z: 0.735, upper: 0.058, lower: 0.072, curve: -0.015 },
    brow: { y: 0.36, thick: 0.028, len: 0.18, arch: 0.07 },
    ear: { x: 0.77, size: 0.17, out: 0.2 },
    neck: { r: 0.28 },
    hair: { kind: 'bob', color: '#2a120b', rough: 0.45 },
  }, {
    rows: [[-0.9, 0.34, 0.32, -0.1], [-1.2, 0.74, 0.46, -0.1], [-1.65, 1.02, 0.55, -0.06], [-2.6, 0.94, 0.58, -0.02], [-3.7, 1.1, 0.66, 0], [-4.05, 1.0, 0.6, 0]],
    hip: -3.8, foot: -6.2, armR: 0.31, legR: 0.34,
  });
}

function teen() {
  return santaKid({
    seed: 13, skin: '#7c3a22', lip: '#82372e',
    cranium: { y: 0.18, z: -0.07, r: [0.74, 0.82, 0.8] },
    face: { y: -0.28, z: 0.1, r: [0.6, 0.72, 0.65] },
    jaw: { w: 0.43, y: -0.6, r: 0.19 },
    chin: { y: -0.86, z: 0.47, r: 0.18 },
    eye: { x: 0.29, y: 0.07, z: 0.61, r: 0.175 },
    nose: { y: -0.26, tip: 0.14, wing: 0.1, wingX: 0.15, z: 0.85 },
    mouth: { y: -0.57, w: 0.27, z: 0.74, curve: -0.02 },
    brow: { y: 0.34, thick: 0.045, len: 0.18, arch: 0.04 },
    ear: { x: 0.75, size: 0.2, out: 0.5 },
    neck: { r: 0.32 },
    paintHair: [0.55, 0.1, -0.42],
    hair: { kind: 'flattop', color: '#180e0a', dye: '#a8491a' },
  }, {
    rows: [[-1.0, 0.38, 0.34, -0.1], [-1.3, 0.85, 0.48, -0.08], [-1.75, 1.18, 0.56, -0.06], [-2.8, 0.98, 0.56, -0.02], [-4.1, 1.0, 0.6, 0], [-4.4, 0.92, 0.55, 0]],
    hip: -4.2, foot: -7.4, armR: 0.33, legR: 0.36, hand: 0.9,
  });
}

// scarf wound twice round the neck
function makeScarf(parent) {
  const mat = mcached('scarfMat', () => knit(plaidTex(), { nRepeat: [14, 3], nScale: 1.2, rim: 1.3, fuzz: 0.35 }));
  const loop = (y, rx, rz, r, tilt, seed, z = 0) => {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push([Math.sin(a) * rx, y + Math.cos(a) * -tilt + wob(i * 0.9, seed) * 0.07, Math.cos(a) * rz + z]);
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), true), 90, r, 18, true);
    const m = mesh(g, mat, parent);
    addFuzz(m, { count: 2600, length: 0.075, color: '#6f9a1c', seed });
    return m;
  };
  loop(-0.98, 0.72, 0.7, 0.28, 0.12, 3, -0.02);
  loop(-1.34, 0.92, 0.76, 0.3, 0.34, 4, 0.04);
  loop(-1.66, 0.62, 0.5, 0.24, 0.5, 5, 0.38);
}

function auntie() {
  const cardiganMat = mcached('auntieCardigan', () => knit(yarnTex('#2a302e', { repeat: [4, 4], heather: 0.16 }), { nRepeat: [12, 12], nScale: 1.3, rim: 0.8, side: THREE.DoubleSide }));
  const p = makePuppet({
    head: {
      seed: 21, skin: '#a8482a', lip: '#a83a34',
      cranium: { y: 0.2, z: -0.06, r: [0.82, 0.8, 0.84] },
      face: { y: -0.22, z: 0.1, r: [0.76, 0.66, 0.68] },
      jaw: { w: 0.56, y: -0.52, r: 0.25 },
      chin: { y: -0.74, z: 0.46, r: 0.24 },
      cheek: { x: 0.45, y: -0.24, z: 0.46, r: 0.3 },
      eye: { x: 0.31, y: 0.09, z: 0.65, r: 0.17 },
      nose: { y: -0.19, tip: 0.15, wing: 0.11, wingX: 0.16, z: 0.88 },
      mouth: { y: -0.47, w: 0.27, z: 0.77, upper: 0.068, lower: 0.085 },
      brow: { y: 0.4, thick: 0.034, len: 0.2, arch: 0.08, color: '#3a1a12' },
      ear: { x: 0.82, size: 0.19, out: 0.2 },
      neck: { r: 0.46 },
      hair: { kind: 'short', color: '#2c1710', rough: 0.5 },
      glasses: 'cat',
      earring: 'gold',
    },
    torso: {
      mat: mcached('uglyMat', () => knit(uglyTex(), { nRepeat: [20, 16], nScale: 0.6 })),
      rows: [[-0.95, 0.55, 0.48, -0.1], [-1.35, 1.1, 0.72, -0.1], [-2.0, 1.52, 0.9, -0.05], [-3.0, 1.6, 1.05, 0.02], [-4.3, 1.75, 1.1, 0], [-4.8, 1.6, 1.0, 0]],
      opts: { segU: 80 },
    },
    arm: { mat: cardiganMat, r: 0.48, cuff: 1.05, hand: 0.95 },
    legs: { mat: charcoal(), hipX: 0.7, hipY: -4.5, footX: 0.75, footY: -6.5, r: 0.55, shoe: shoeBuilder('#2a1c1c', '#555') },
  });
  const coat = openFront(torsoGeo([[-1.02, 0.7, 0.58, -0.14], [-1.4, 1.28, 0.82, -0.12], [-2.0, 1.68, 1.0, -0.06], [-3.0, 1.75, 1.14, 0], [-4.4, 1.9, 1.2, -0.02], [-4.9, 1.8, 1.1, -0.02]], { segU: 96, seed: 5 }), (v) => 0.035 + 0.075 * smooth(0.35, 1, v));
  const c = mesh(coat, cardiganMat, p.body);
  addFuzz(c, { count: 9000, length: 0.11, color: '#5a4642', seed: 22 });
  for (const a of Object.values(p.arms)) { addFuzz(a.cuff, { count: 250, length: 0.1, color: '#5a4642' }); }
  makeScarf(p.body);
  return p;
}

function tealUncle() {
  const teal = mcached('teal', () => knit(yarnTex('#0f6f6c', { repeat: [4, 4], heather: 0.35 }), { nRepeat: [14, 14], nScale: 1.4 }));
  return makePuppet({
    head: {
      seed: 31, skin: '#7b3a22',
      cranium: { y: 0.18, z: -0.06, r: [0.76, 0.82, 0.82] },
      face: { y: -0.28, z: 0.1, r: [0.6, 0.68, 0.64] },
      jaw: { w: 0.42, y: -0.56, r: 0.19 }, chin: { y: -0.84, z: 0.46, r: 0.18 },
      mouth: { y: -0.54, w: 0.27 },
      hair: { kind: 'swoop', color: '#1c100c' },
      beard: { kind: 'moustache', color: '#1c100c' },
      glasses: 'round', earring: 'gold',
    },
    torso: { mat: teal, rows: [[-0.95, 0.42, 0.38, -0.1], [-1.3, 0.9, 0.52, -0.1], [-1.75, 1.18, 0.6, -0.08], [-2.8, 0.98, 0.58, 0], [-3.9, 0.96, 0.6, 0]], fuzz: { color: '#2a8a86', count: 3000 } },
    collar: { mat: teal, r: 0.52, h: 0.55, y: -1.06 },
    arm: { mat: teal, r: 0.34, hand: 0.85 },
    legs: { mat: charcoal(), hipX: 0.5, hipY: -3.7, footX: 0.8, footY: -5.4, r: 0.42 },
  });
}

function baldUncle() {
  const purple = mcached('purpleZip', () => knit(yarnTex('#522247', { repeat: [4, 4], heather: 0.25 }), { nRepeat: [20, 20], nScale: 0.6 }));
  const p = makePuppet({
    head: {
      seed: 32, skin: '#8a3f27',
      cranium: { y: 0.2, z: -0.06, r: [0.82, 0.86, 0.86] },
      face: { y: -0.24, z: 0.1, r: [0.68, 0.64, 0.66] },
      mouth: { y: -0.5, w: 0.3 }, brow: { y: 0.37, thick: 0.04, color: '#4a3a34' },
      ear: { size: 0.22, out: 0.5 },
      beard: { kind: 'moustache', color: '#2a1a16' },
    },
    torso: { mat: purple, rows: [[-0.95, 0.46, 0.4, -0.1], [-1.3, 1.1, 0.6, -0.1], [-1.8, 1.38, 0.74, -0.08], [-2.9, 1.25, 0.8, 0], [-3.9, 1.2, 0.74, 0]] },
    collar: { mat: purple, r: 0.5, h: 0.34, y: -1.08 },
    arm: { mat: purple, r: 0.42, hand: 0.9 },
    legs: { mat: mcached('jeans', () => knit(yarnTex('#3a3c44', { repeat: [3, 5] }), { nScale: 0.4 })), hipX: 0.55, hipY: -3.7, footX: 0.9, footY: -5.4, r: 0.48 },
  });
  const silver = metal('#c8c8cc', 0.3);
  mesh(RBOX(0.05, 0.75, 0.05, 0.01), silver, p.body, 0, -1.55, 0.56, { r: [-0.35, 0, 0] });
  mesh(RBOX(0.14, 0.34, 0.06, 0.03), silver, p.body, 0.02, -1.55, 0.62, { r: [-0.3, 0, 0.1] });
  return p;
}

function jacketMan(seed = 33, skin = '#5c2c1c', jacket = '#3c1420') {
  const m = mcached('jk' + jacket, () => knit(yarnTex(jacket, { repeat: [4, 4] }), { nScale: 0.5 }));
  return makePuppet({
    head: { seed, skin, mouth: { y: -0.5, w: 0.3 }, paintHair: [0.62, 0.15, -0.4], res: 0.032 },
    torso: { mat: m, rows: [[-0.95, 0.45, 0.4, -0.1], [-1.35, 1.05, 0.6, -0.1], [-1.8, 1.32, 0.7, -0.08], [-3.9, 1.1, 0.7, 0]] },
    collar: { mat: mcached('shirtW', () => std('#d8d0c4')), r: 0.4, h: 0.3, y: -1.08 },
    arm: { mat: m, r: 0.4, hand: 0.85 },
  });
}

function buffetWoman() {
  const dress = mcached('dress', () => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = '#6a4a8e';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#9677b4';
    g.fillRect(104, 0, 48, 256);
    g.fillRect(0, 170, 256, 22);
    speckle(g, 256, 256, 2500, 0.12, 55);
    return knit(toTex(c), { nRepeat: [30, 30], nScale: 0.35, rim: 1, fuzz: 0.1 });
  });
  const p = makePuppet({
    head: {
      seed: 41, skin: '#8f4526', lip: '#a0362e',
      cranium: { y: 0.16, z: -0.07, r: [0.74, 0.8, 0.8] },
      face: { y: -0.26, z: 0.1, r: [0.58, 0.66, 0.63] },
      jaw: { w: 0.36, y: -0.54, r: 0.17 }, chin: { y: -0.8, z: 0.45, r: 0.15 },
      eye: { x: 0.3, y: 0.08, z: 0.6, r: 0.2 },
      nose: { y: -0.2, tip: 0.1, wing: 0.075, wingX: 0.11, z: 0.82 },
      mouth: { y: -0.5, w: 0.22, z: 0.715, upper: 0.06, lower: 0.075 },
      brow: { y: 0.4, thick: 0.024, len: 0.19, arch: 0.1 },
      ear: { x: 0.74, size: 0.16 },
      neck: { r: 0.24 },
      hair: { kind: 'bun', color: '#26120c', rough: 0.4, bunY: 1.1, bunR: 0.4 },
      earring: 'hoop',
    },
    torso: { mat: dress, rows: [[-1.18, 0.34, 0.3, -0.12], [-1.55, 0.92, 0.42, -0.12], [-2.0, 1.08, 0.5, -0.08], [-3.1, 0.7, 0.44, -0.05], [-4.2, 1.02, 0.62, 0], [-6.5, 1.05, 0.66, 0]] },
    arm: { mat: dress, r: 0.33, hand: 0.82, bare: true, cuff: 0.9 },
  });
  const gold = metal('#e0b25a', 0.2);
  for (const side of ['R', 'L']) {
    const a = p.arms[side];
    const set = a.set.bind(a);
    const b1 = mesh(TOR(0.2, 0.045, 8, 28), gold, p.body), b2 = mesh(TOR(0.19, 0.035, 8, 28), gold, p.body);
    a.set = (sh, el, wr, ...rest) => {
      set(sh, el, wr, ...rest);
      const W = V3(...wr), f = W.clone().sub(V3(...el)).normalize();
      for (const [b, o] of [[b1, 0.12], [b2, 0.26]]) { b.position.copy(W).addScaledVector(f, -o); b.quaternion.setFromUnitVectors(V3(0, 0, 1), f); }
      b1.visible = true;
      b2.visible = side === 'R';
    };
  }
  return p;
}

function beretGuy() {
  const sweater = mcached('beretSweater', () => knit(bandsTex([[0.52, '#d9d4cc'], [0.48, '#23527c']]), { nRepeat: [22, 18], nScale: 1.1 }));
  const blue = mcached('blueSleeve', () => knit(yarnTex('#2a5a86', { repeat: [4, 5] }), { nRepeat: [8, 14], nScale: 1.2 }));
  const p = makePuppet({
    head: {
      seed: 42, skin: '#6a2e1c', lip: '#8c3630',
      face: { y: -0.24, z: 0.12, r: [0.66, 0.68, 0.66] },
      nose: { y: -0.19, tip: 0.15, wing: 0.115, wingX: 0.17, z: 0.87 },
      mouth: { y: -0.49, w: 0.33, upper: 0.065, lower: 0.085 },
      brow: { y: 0.37, thick: 0.045 },
      hair: { kind: 'locs', color: '#160c09', len: 2.5, count: 30 },
      beard: { kind: 'full', color: '#1a0f0c' },
      glasses: 'snow',
    },
    torso: { mat: sweater, rows: [[-0.95, 0.46, 0.42, -0.1], [-1.4, 1.2, 0.64, -0.1], [-2.0, 1.5, 0.76, -0.08], [-3.2, 1.35, 0.8, 0], [-4.6, 1.35, 0.8, 0]], fuzz: { color: '#8a94a8', count: 4500, length: 0.09 } },
    collar: { mat: mcached('creamRib', () => knit(yarnTex('#d9d4cc'), { nScale: 1.2 })), r: 0.5, h: 0.3, y: -1.08 },
    arm: { mat: blue, r: 0.44, hand: 0.92 },
    legs: { mat: charcoal(), hipX: 0.55, hipY: -4.4, footX: 0.6, footY: -6.5, r: 0.5 },
  });
  // dusty blue beret
  const blueKnit = mcached('beretKnit', () => knit(yarnTex('#3f628c', { repeat: [1, 1] }), { nRepeat: [6, 6], nScale: 1.3, fuzz: 0.35 }));
  const f = (x, y, z) => {
    const yy = y - x * 0.14;
    let d = sdE(x, yy, z, 0.04, 0.95, -0.14, 0.98, 0.5, 0.95);
    d = smin(d, sdE(x, yy, z, -0.18, 1.12, -0.3, 0.8, 0.45, 0.72), 0.2);
    return smax(d, (0.52 - z * 0.03) - yy, 0.07);
  };
  const beret = mesh(sphericalUV(surfaceNets(f, [-1.3, 0.2, -1.3], [1.3, 1.8, 1.1], 0.045), 0.9, 3, 1.5), blueKnit, p.head.g);
  addFuzz(beret, { count: 2500, length: 0.07, color: '#7c94b8' });
  mesh(curveTube(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283; return [Math.sin(a) * 0.85, 0.56 + Math.sin(a) * 0.11, Math.cos(a) * 0.86 - 0.07]; }), 0.1, 70, 10, true), blueKnit, p.head.g);
  const gold = metal('#e0b25a', 0.2);
  const w = mesh(TOR(0.22, 0.07, 8, 28), gold, p.body);
  const set = p.arms.L.set.bind(p.arms.L);
  p.arms.L.set = (sh, el, wr, ...rest) => {
    set(sh, el, wr, ...rest);
    const f2 = V3(...wr).sub(V3(...el)).normalize();
    w.position.copy(V3(...wr)).addScaledVector(f2, -0.16);
    w.quaternion.setFromUnitVectors(V3(0, 0, 1), f2);
  };
  return p;
}

function cardiganGuy() {
  const brown = mcached('brownCardigan', () => knit(yarnTex('#6a3c1c', { repeat: [4, 4], heather: 0.5 }), { nRepeat: [14, 14], nScale: 1.3, side: THREE.DoubleSide }));
  const p = makePuppet({
    head: {
      seed: 43, skin: '#a65b34', lip: '#9c4636',
      cranium: { y: 0.18, z: -0.06, r: [0.84, 0.82, 0.84] },
      face: { y: -0.2, z: 0.1, r: [0.76, 0.64, 0.68] },
      jaw: { w: 0.55, y: -0.5, r: 0.24 }, chin: { y: -0.72, z: 0.46, r: 0.22 },
      eye: { x: 0.33, y: 0.07, z: 0.65, r: 0.165 },
      mouth: { y: -0.46, w: 0.24, z: 0.76 },
      brow: { y: 0.34, thick: 0.035 },
      hair: { kind: 'swoop', color: '#3a1c0f', rough: 0.4 },
      beard: { kind: 'goatee', color: '#2a160e' },
    },
    torso: { mat: mcached('whiteShirt', () => std('#e2dbd0', { roughness: 0.75 })), rows: [[-0.95, 0.5, 0.45, -0.1], [-1.35, 1.2, 0.64, -0.1], [-1.9, 1.46, 0.76, -0.08], [-3.0, 1.34, 0.82, 0], [-4.4, 1.34, 0.8, 0]] },
    arm: { mat: brown, r: 0.46, hand: 0.85 },
    legs: { mat: charcoal(), hipX: 0.55, hipY: -4.2, footX: 0.6, footY: -6.3, r: 0.5 },
  });
  const coat = openFront(torsoGeo([[-1.02, 0.58, 0.52, -0.12], [-1.4, 1.3, 0.72, -0.1], [-1.95, 1.56, 0.84, -0.08], [-3.0, 1.45, 0.9, 0], [-4.5, 1.45, 0.88, 0]], { segU: 96, seed: 9 }), (v) => 0.012 + 0.11 * smooth(0.45, 1, v));
  const c = mesh(coat, brown, p.body);
  addFuzz(c, { count: 5000, length: 0.09, color: '#a8723c' });
  const tie = glossy('#a01258', { rough: 0.45 });
  mesh(RBOX(0.2, 0.2, 0.12, 0.05), tie, p.body, 0, -1.3, 0.6);
  mesh(taperTube([[0, -1.36, 0.62], [0, -1.9, 0.76], [0, -2.5, 0.8]], (u) => 0.1 + u * 0.09, 16, 8), tie, p.body, 0, 0, 0, { s: [1, 1, 0.9] });
  for (const side of [-1, 1]) {
    mesh(taperTube([[side * 0.16, -1.1, 0.46], [side * 0.34, -1.38, 0.62], [side * 0.1, -1.34, 0.66]], () => 0.07, 10, 6), std('#ece6da'), p.body);
    mesh(curveTube([[side * 0.62, -1.1, 0.36], [side * 0.38, -1.9, 0.82], [side * 0.14, -3.0, 0.92], [side * 0.12, -4.3, 0.9]], 0.1, 30, 8), brown, p.body);
  }
  for (let i = 0; i < 3; i++) mesh(SPH(0.09, 10, 8), std('#3a1c0c', { roughness: 0.35 }), p.body, 0.24, -2.9 - i * 0.5, 0.94);
  return p;
}

function grandma() {
  const beige = mcached('beigeCardigan', () => knit(cardiganTex(), { nRepeat: [14, 14], nScale: 1.2, side: THREE.DoubleSide }));
  const lilac = mcached('lilac', () => knit(yarnTex('#7a4a6e', { repeat: [5, 5], heather: 0.15 }), { nScale: 0.4 }));
  const p = makePuppet({
    head: {
      seed: 51, skin: '#80391f', lip: '#9a443a',
      cranium: { y: 0.16, z: -0.06, r: [0.8, 0.8, 0.82] },
      face: { y: -0.24, z: 0.12, r: [0.72, 0.64, 0.66] },
      jaw: { w: 0.52, y: -0.54, r: 0.23 }, chin: { y: -0.74, z: 0.48, r: 0.21 },
      cheek: { x: 0.42, y: -0.26, z: 0.48, r: 0.28 },
      eye: { x: 0.3, y: 0.08, z: 0.62, r: 0.16 },
      nose: { y: -0.17, tip: 0.15, wing: 0.11, wingX: 0.16, z: 0.88 },
      mouth: { y: -0.48, w: 0.3, upper: 0.05, lower: 0.07, curve: 0.04 },
      brow: { y: 0.34, thick: 0.03, color: '#8a6a58' },
      hair: { kind: 'swept', color: '#b09a84', rough: 0.45 },
      glasses: 'grandma', earring: 'pearl',
    },
    torso: { mat: lilac, rows: [[-0.95, 0.46, 0.42, -0.1], [-1.35, 1.0, 0.68, -0.08], [-2.1, 1.32, 0.95, -0.02], [-3.2, 1.3, 0.9, 0], [-4.8, 1.35, 0.9, 0]] },
    arm: { mat: beige, r: 0.44, hand: 0.88 },
    legs: { mat: mcached('gmSkirt', () => knit(yarnTex('#8a7a6a'), { nScale: 0.5 })), hipX: 0.55, hipY: -4.6, footX: 0.6, footY: -6.6, r: 0.5 },
  });
  const coat = openFront(torsoGeo([[-1.0, 0.66, 0.55, -0.14], [-1.4, 1.2, 0.8, -0.1], [-2.1, 1.5, 1.04, -0.04], [-3.2, 1.48, 1.0, 0], [-4.9, 1.55, 1.0, 0]], { segU: 96, seed: 13 }), (v) => 0.075 + 0.05 * smooth(0.5, 1, v));
  const c = mesh(coat, beige, p.body);
  addFuzz(c, { count: 5000, length: 0.1, color: '#c8ac84' });
  for (const side of [-1, 1]) mesh(curveTube([[side * 0.58, -1.06, 0.3], [side * 0.62, -1.7, 0.9], [side * 0.55, -3.0, 1.0], [side * 0.6, -4.8, 0.95]], 0.14, 40, 10), beige, p.body);
  // pearl necklace and spectacle chain
  const pearl = mcached('pearl', () => new THREE.MeshPhysicalMaterial({ color: '#d8d2cc', roughness: 0.18, metalness: 0.15, clearcoat: 1, envMapIntensity: 1.6 }));
  for (let i = 0; i <= 14; i++) {
    const u = (i / 14) * 2 - 1;
    mesh(SPH(0.135, 16, 12), pearl, p.body, u * 0.8, -1.22 - (1 - u * u) * 0.52, 0.36 + (1 - u * u) * 0.52);
  }
  const bead = metal('#e8dcc0', 0.25);
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([V3(side * 0.62, -0.06, 0.8), V3(side * 0.99, -0.55, 0.5), V3(side * 0.94, -1.05, 0.28), V3(side * 0.62, -1.35, 0.35)]);
    for (let i = 0; i < 34; i++) mesh(SPH(0.027, 6, 5), bead, p.head.g, ...curve.getPoint(i / 33).toArray(), { cast: false });
  }
  return p;
}

function littleGirl() {
  const red = mcached('girlRed', () => knit(yarnTex('#a2122a', { repeat: [4, 4] }), { nScale: 0.8 }));
  const p = makePuppet({
    head: {
      seed: 52, skin: '#78321c', lip: '#8a332c',
      cranium: { y: 0.18, z: -0.06, r: [0.82, 0.82, 0.84] },
      face: { y: -0.24, z: 0.1, r: [0.68, 0.6, 0.65] },
      jaw: { w: 0.42, y: -0.5, r: 0.19 }, chin: { y: -0.7, z: 0.45, r: 0.17 },
      eye: { x: 0.32, y: 0.02, z: 0.62, r: 0.2 },
      nose: { y: -0.23, tip: 0.11, wing: 0.085, wingX: 0.13, z: 0.82 },
      mouth: { y: -0.48, w: 0.21, z: 0.72 },
      brow: { y: 0.32, thick: 0.025 },
      neck: { r: 0.26 },
      hair: { kind: 'bun', color: '#22100a', rough: 0.4, bunY: 1.18, bunZ: -0.22, bunR: 0.5 },
    },
    torso: { mat: red, rows: [[-0.9, 0.36, 0.34, -0.1], [-1.2, 0.72, 0.45, -0.1], [-1.6, 0.98, 0.55, -0.06], [-3.2, 1.05, 0.65, 0]] },
    arm: { mat: red, r: 0.32, hand: 0.72, cuff: 1.1 },
  });
  const fur = mcached('whiteFur', () => std('#e8ddd0', { roughness: 0.95 }));
  const collar = mesh(TOR(0.66, 0.16, 12, 44), fur, p.body, 0, -1.2, 0.02, { r: [Math.PI / 2 + 0.2, 0, 0] });
  addFuzz(collar, { count: 3500, length: 0.1, color: '#f0e6da' });
  for (const a of Object.values(p.arms)) { a.cuff.material = fur; addFuzz(a.cuff, { count: 400, length: 0.1, color: '#f0e6da' }); }
  const pink = glossy('#c2356a', { rough: 0.5 });
  mesh(curveTube(Array.from({ length: 9 }, (_, i) => { const a = -1.75 + (i / 8) * 3.5; return [Math.sin(a) * 0.9, Math.cos(a) * 0.86 + 0.12, 0.2]; }), 0.075, 50, 10), pink, p.head.g);
  const bow = group(p.head.g, 0.66, 0.74, 0.32);
  for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.17, 0.36, 12), pink, bow, s * 0.18, 0, 0, { r: [0, 0, s * Math.PI / 2], s: [1, 1, 0.5] });
  mesh(SPH(0.08), pink, bow);
  return p;
}

// ---------- the hero ----------
function vestTex() {
  return cached('vest', () => {
    const [c, g] = canvas(1024, 1024);
    g.fillStyle = '#dcd5cb';
    g.fillRect(0, 0, 1024, 1024);
    speckle(g, 1024, 1024, 16000, 0.08, 91);
    g.strokeStyle = '#5a3418';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.setLineDash([20, 16]);
    const line = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    for (const s of [-1, 1]) {
      const X = (du) => 512 + s * du * 1024;
      line([[X(0.074), 20], [X(0.066), 400], [X(0.052), 1000]]);
      line([[X(0.175), 20], [X(0.19), 220], [X(0.2), 420], [X(0.18), 480]]);
      line([[X(0.055), 975], [X(0.5), 985]]);
    }
    g.setLineDash([]);
    g.strokeStyle = 'rgba(120,100,80,0.35)';
    g.lineWidth = 9;
    for (const y of [380, 590, 800]) { line([[0, y], [440, y + 6]]); line([[584, y + 6], [1024, y]]); }
    // original embroidered patch on the wearer's left chest: a cranberry sprig
    g.save();
    g.translate(512 + 0.122 * 1024, 300);
    g.scale(0.9, 1.3);
    g.strokeStyle = '#34180a';
    g.lineWidth = 7;
    g.setLineDash([12, 9]);
    g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    for (const [rot, x, y] of [[-0.7, -18, -20], [0.55, 22, -24]]) {
      g.fillStyle = '#2f7a2a';
      g.beginPath(); g.ellipse(x, y, 28, 13, rot, 0, Math.PI * 2); g.fill();
    }
    for (const [x, y] of [[-17, 12], [17, 10], [1, 31]]) {
      g.fillStyle = '#a80f2a';
      g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,220,220,0.7)';
      g.beginPath(); g.arc(x - 5, y - 6, 4, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return toTex(c, { wrap: false });
  });
}

function hero() {
  const hoodie = mcached('hoodie', () => knit(snowflakeKnitTex(), { nRepeat: [16, 16], nScale: 1, rim: 1, side: THREE.DoubleSide }));
  const sleeve = mcached('hoodieSleeve', () => { const t = snowflakeKnitTex().clone(); t.repeat.set(1.6, 1.4); t.needsUpdate = true; return knit(t, { nRepeat: [18, 26], nScale: 1 }); });
  const joggers = mcached('joggers', () => knit(yarnTex('#b9b1ac', { repeat: [3, 6], heather: 0.55 }), { nRepeat: [9, 20], nScale: 1.1 }));
  const p = makePuppet({
    head: {
      seed: 61, skin: '#7c3c22', lip: '#8e3c32', res: 0.0215,
      cranium: { y: 0.18, z: -0.06, r: [0.79, 0.8, 0.82] },
      face: { y: -0.22, z: 0.1, r: [0.7, 0.67, 0.66] },
      jaw: { w: 0.46, y: -0.52, r: 0.23 }, chin: { y: -0.77, z: 0.47, r: 0.19 },
      cheek: { x: 0.43, y: -0.24, z: 0.47, r: 0.29 },
      eye: { x: 0.3, y: 0.09, z: 0.62, r: 0.17 },
      nose: { y: -0.19, tip: 0.135, wing: 0.095, wingX: 0.14, z: 0.86, bridge: 0.065 },
      mouth: { y: -0.48, w: 0.34, z: 0.75, upper: 0.056, lower: 0.078, curve: 0.065 },
      brow: { y: 0.39, thick: 0.034, len: 0.2, arch: 0.12 },
      ear: { x: 0.79, y: -0.02, size: 0.18, out: 0.4 },
      neck: { r: 0.42 },
      paintHair: [0.66, 0.14, -0.42, 0.05],
      hair: { kind: 'twists', color: '#1c0f0a' },
      beard: { kind: 'moustache', color: '#2a160e' },
    },
    torso: { mat: hoodie, rows: [[-1.1, 0.55, 0.5, -0.12], [-1.45, 1.3, 0.66, -0.12], [-1.95, 1.72, 0.8, -0.08], [-3.0, 1.34, 0.76, -0.02], [-4.2, 1.08, 0.7, 0], [-4.9, 1.1, 0.7, 0]], opts: { segU: 90, lump: 0.006 }, fuzz: { color: '#d84a5a', count: 5000, length: 0.065 } },
    arm: { mat: sleeve, r: 0.45, cuff: 0.86, hand: 1.0, cuffMat: mcached('redRib', () => knit(yarnTex('#b01a30'), { nScale: 1.4 })) },
    legs: { mat: joggers, hipX: 0.56, hipY: -4.75, footX: 1.0, footY: -8.9, r: 0.56, fuzz: '#e8e2dc', shoe: shoeBuilder('#3a1020', '#1c0c10', '#b98450') },
  });
  // quilted puffer vest
  const vgeo = openFront(torsoGeo([[-1.2, 0.8, 0.66, -0.14], [-1.55, 1.34, 0.82, -0.13], [-2.05, 1.5, 0.96, -0.1], [-3.0, 1.36, 0.94, -0.03], [-3.75, 1.3, 0.9, -0.02]], { segU: 128, segV: 80, lump: 0.004 }), (v) => 0.05 + 0.035 * smooth(0.55, 1, v));
  {
    const pos = vgeo.attributes.position, uv = vgeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const v = uv.getY(i), u = uv.getX(i);
      const puff = 1 + 0.07 * Math.pow(Math.abs(Math.sin(v * Math.PI * 4.6)), 0.45) * smooth(0.0, 0.03, Math.abs(Math.abs(u - 0.5) - 0.06));
      const z = pos.getZ(i) + 0.05;
      pos.setXYZ(i, pos.getX(i) * puff, pos.getY(i), z * puff - 0.05);
    }
    vgeo.computeVertexNormals();
  }
  const vest = mesh(vgeo, patch(new THREE.MeshStandardMaterial({ map: vestTex(), roughness: 0.62, side: THREE.DoubleSide, normalMap: knitNormalTex([60, 60]), normalScale: new THREE.Vector2(0.25, 0.25) }), { rim: 0.9, wrap: 0.4, wrapTint: [0.9, 0.9, 1] }), p.body);
  const white = mcached('vestWhite', () => std('#ded6cc', { roughness: 0.6 }));
  // rolled edges round the arm holes and hem
  p.loose = []; // pieces that only read well on the standing hero
  for (const s of [-1, 1]) p.loose.push(mesh(curveTube([[s * 0.86, -1.24, 0.2], [s * 1.4, -1.55, 0.42], [s * 1.55, -2.15, 0.4], [s * 1.36, -2.6, 0.5]], 0.13, 30, 10), white, p.body));
  // zip
  const silver = metal('#b8b8bc', 0.28);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      const y = -1.55 - i * 0.073;
      const x = s * lerp(0.46, 0.35, smooth(0, 18, i));
      const z = spline(-y, [[1.5, [0.74]], [2.05, [0.92]], [3.0, [0.97]], [3.75, [0.94]]])[0];
      mesh(BOX(0.075, 0.05, 0.06), silver, p.body, x, y, z, { cast: false });
    }
  }
  mesh(RBOX(0.16, 0.4, 0.07, 0.03), silver, p.body, -0.37, -3.5, 1.02);
  // hood collar with white fleece lining
  const fleece = mcached('fleece', () => std('#e6ddd2', { roughness: 0.95 }));
  const redM = mcached('hoodRed', () => knit(yarnTex('#c0203a', { repeat: [5, 1] }), { nRepeat: [30, 4], nScale: 1 }));
  const hoodPts = [[0, -1.78, 0.7], [-0.5, -1.38, 0.62], [-0.82, -0.98, 0.18], [-0.62, -0.72, -0.5], [0, -0.66, -0.72], [0.62, -0.72, -0.5], [0.82, -0.98, 0.18], [0.5, -1.38, 0.62]].map((q) => V3(...q));
  const hood = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoodPts, true), 90, 0.22, 14, true), redM, p.body);
  addFuzz(hood, { count: 2000, length: 0.06, color: '#d84a5a' });
  const lining = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoodPts.map((q) => q.clone().multiplyScalar(0.9).add(V3(0, -0.04, 0.02))), true), 90, 0.11, 10, true), fleece, p.body);
  addFuzz(lining, { count: 2600, length: 0.07, color: '#f4ece0' });
  // drawstrings and wooden toggles
  const cord = std('#c8a880', { roughness: 0.8 });
  const wood = std('#8a4a22', { roughness: 0.5 });
  for (const s of [-1, 1]) {
    p.loose.push(
      mesh(curveTube([[s * 0.5, -1.5, 0.82], [s * 0.54, -2.0, 1.04], [s * 0.5, -2.5, 1.08]], 0.035, 20, 6), cord, p.body),
      mesh(CYL(0.1, 0.09, 0.28, 12), wood, p.body, s * 0.5, -2.58, 1.1, { r: [0, 0, s * 0.35] }),
      mesh(SPH(0.06, 8, 6), cord, p.body, s * 0.54, -2.8, 1.09, { s: [1, 1.8, 1] }),
    );
    mesh(TOR(0.085, 0.03, 6, 16), silver, p.body, s * 0.5, -1.5, 0.84, { cast: false });
  }
  // waist rib and joggers' tie
  const rib = mcached('redRib', () => knit(yarnTex('#b01a30'), { nScale: 1.4 }));
  mesh(torsoGeo([[-4.5, 1.1, 0.72, 0], [-4.95, 1.04, 0.68, 0]], { segV: 6, lump: 0.004 }), rib, p.body);
  for (const s of [-1, 1]) mesh(curveTube([[s * 0.12, -4.9, 0.7], [s * 0.34, -5.3, 0.78], [s * 0.3, -5.75, 0.74]], 0.055, 20, 8), rib, p.body);
  p.vest = vest;
  return p;
}

// the young man carrying the turkey: white shirt sleeves under a blue argyle vest, glasses
function server() {
  const argyle = mcached('argyle', () => {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#1e3a6a';
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? '#3f6ca8' : '#9ab4d4';
      g.beginPath();
      g.moveTo(x * 16 + 8, y * 16);
      g.lineTo(x * 16 + 16, y * 16 + 8);
      g.lineTo(x * 16 + 8, y * 16 + 16);
      g.lineTo(x * 16, y * 16 + 8);
      g.fill();
    }
    speckle(g, 64, 64, 300, 0.15, 8, 1.2);
    return knit(toTex(knitify(c, 8, 0.45), { repeat: [3, 2] }), { nRepeat: [20, 14], nScale: 1 });
  });
  const shirt = mcached('serverShirt', () => knit(yarnTex('#d8d2ca', { repeat: [4, 5], heather: 0.12 }), { nRepeat: [20, 28], nScale: 0.3 }));
  return makePuppet({
    head: { seed: 36, skin: '#8a4428', mouth: { y: -0.5, w: 0.3 }, paintHair: [0.62, 0.15, -0.4], hair: { kind: 'swoop', color: '#1a0f0a' }, glasses: 'round', res: 0.032 },
    torso: { mat: argyle, rows: [[-0.95, 0.4, 0.36, -0.1], [-1.35, 0.9, 0.52, -0.1], [-1.8, 1.1, 0.6, -0.08], [-3.9, 0.9, 0.58, 0]] },
    collar: { mat: shirt, r: 0.38, h: 0.28, y: -1.06 },
    arm: { mat: shirt, r: 0.34, hand: 0.85 },
  });
}

// a lightweight relative for crowd shots
function extra(i, opts = {}) {
  const skins = ['#8a4527', '#6a2f1c', '#a05a36', '#7c3d24', '#955030'];
  const tops = ['#7a1a1a', '#1f5a3a', '#3a3a5a', '#8a6a4a', '#5a2a4a', '#2a4a6a'];
  const r = rng(200 + i);
  const style = opts.style || ['grey', 'beanie', 'short', 'bun', 'santa'][i % 5];
  const top = mcached('exTop' + (opts.top || tops[i % tops.length]), () => knit(yarnTex(opts.top || tops[i % tops.length], { repeat: [4, 4] }), { nScale: 1 }));
  const head = {
    seed: 200 + (i % 4), skin: opts.skin || skins[i % skins.length], res: 0.04,
    mouth: { y: -0.49, w: 0.22 + 0.08 * ((i % 3) / 2) },
    face: { y: -0.24, z: 0.11, r: [0.62 + 0.08 * (i % 3), 0.66, 0.66] },
  };
  if (style === 'grey') { head.hair = { kind: 'swept', color: '#9a928c' }; head.glasses = 'thin'; }
  else if (style === 'short') head.hair = { kind: 'short', color: '#2a1810' };
  else if (style === 'bun') head.hair = { kind: 'bun', color: '#24120c' };
  else if (style === 'flattop') head.hair = { kind: 'flattop', color: '#180e0a', dye: '#180e0a' };
  else head.paintHair = [0.6, 0.1, -0.4];
  const p = makePuppet({
    head,
    torso: { mat: top, rows: [[-0.95, 0.45, 0.4, -0.1], [-1.35, 1.0, 0.58, -0.1], [-1.9, 1.25, 0.68, -0.08], [-4.0, 1.2, 0.7, 0]], opts: { segU: 40, segV: 24 } },
    collar: { mat: top, r: 0.48, h: 0.4, y: -1.06 },
    arm: opts.arms ? { mat: top, r: 0.38, hand: 0.85 } : {},
  });
  if (style === 'beanie' || style === 'santa') {
    const santa = style === 'santa';
    const m = mcached('beanie' + santa, () => knit(yarnTex(santa ? '#a81420' : '#6a6460', { repeat: [1, 1] }), { nRepeat: [6, 6], nScale: 1.3 }));
    const f = (x, y, z) => smax(sdE(x, y, z, 0, 0.55, -0.1, 0.88, 0.8, 0.9), 0.45 - y, 0.06);
    mesh(sphericalUV(surfaceNets(f, [-1.1, 0.2, -1.2], [1.1, 1.5, 1.0], 0.06), 0.8, 3, 1.5), m, p.head.g);
    const brim = mesh(TOR(0.82, 0.15, 10, 40), santa ? mcached('fleece', () => std('#e6ddd2', { roughness: 0.95 })) : m, p.head.g, 0, 0.52, -0.09, { r: [Math.PI / 2, 0, 0] });
    if (santa) { addFuzz(brim, { count: 1200, length: 0.1, color: '#f4ece0' }); mesh(SPH(0.22), mcached('fleece', () => std('#e6ddd2')), p.head.g, 0.55, 1.25, -0.3); }
  }
  p.phase = r() * 10;
  return p;
}

// generic idle: blinks, eye darts, breathing and tiny head motion, stepped on twos
function idle(p, t, seed, face = {}, head = [0, 0, 0], k = 1) {
  const s = onTwos(t);
  const dart = Math.floor(s * 1.4 + hash1(seed) * 5);
  p.face({
    blink: face.blink ?? blinkAt(s, seed),
    lookX: (face.lookX ?? 0) + (hash1(dart * 13.1 + seed) - 0.5) * 0.22 * k,
    lookY: (face.lookY ?? 0) + (hash1(dart * 7.7 + seed) - 0.5) * 0.12 * k,
    jaw: face.jaw ?? 0, smile: face.smile ?? 0, brow: face.brow ?? 0, browIn: face.browIn ?? 0,
    droop: face.droop ?? 0.24, wide: face.wide ?? 0, squint: face.squint ?? 0,
  });
  p.look(head[0] + wob(s * 0.7, seed) * 0.035 * k, head[1] + wob(s * 0.6, seed + 5) * 0.025 * k, head[2] + wob(s * 0.5, seed + 9) * 0.02 * k);
  const br = Math.sin(s * 2.1 + seed) * 0.5 + 0.5;
  p.body.scale.set(1 + br * 0.008, 1 + br * 0.004, 1 + br * 0.014);
}
