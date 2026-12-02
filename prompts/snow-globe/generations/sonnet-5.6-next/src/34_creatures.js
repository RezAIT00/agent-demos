// ── fox, curled asleep ───────────────────────────────────────────────────────
function buildFox(village) {
  reseed(1212);
  const { x, z } = PLACE.fox;
  const y = gy(x, z) - 0.002;
  const orange = 0xc9561a, deep = 0xa8400f, white = 0xf4eadc, dark = 0x24100a;
  const parts = [];
  const arc = (a, rx, rz, h) => [Math.cos(a) * rx, h, -Math.sin(a) * rz];
  // curled body
  for (let i = 0; i < 9; i++) {
    const a0 = 0.25 + (i / 9) * 3.9, a1 = 0.25 + ((i + 1) / 9) * 3.9;
    const r = (u) => 0.0135 + 0.0072 * Math.sin(PI * clamp(u * 0.85 + 0.08, 0, 1));
    parts.push({ a: arc(a0, 0.0255, 0.023, 0.0165), b: arc(a1, 0.0255, 0.023, 0.0165), ra: r(i / 9), rb: r((i + 1) / 9), c: i % 3 ? orange : deep, k: 0.007 });
  }
  parts.push({ a: [-0.019, 0.0215, -0.012], s: [0.021, 0.0185, 0.02], c: orange, k: 0.008 });
  // head resting on paws
  parts.push({ a: [0.0245, 0.0195, 0.015], s: [0.0155, 0.0135, 0.0142], c: orange, k: 0.0035 });
  parts.push({ a: [0.029, 0.016, 0.022], b: [0.0398, 0.0108, 0.0352], ra: 0.0086, rb: 0.0031, c: orange, k: 0.004 });
  parts.push({ a: [0.0318, 0.0118, 0.0235], b: [0.0396, 0.0088, 0.0345], ra: 0.0066, rb: 0.0027, c: white, k: 0.0026 });
  parts.push({ a: [0.0185, 0.0125, 0.0245], s: [0.0072, 0.0058, 0.0062], c: white, k: 0.003 });
  parts.push({ a: [0.0385, 0.0125, 0.0135], s: [0.0058, 0.0058, 0.0072], c: white, k: 0.003 });
  parts.push({ a: [0.0408, 0.0112, 0.0366], r: 0.0027, c: 0x0c0605, k: 0.0006 });
  for (const [bx, bz, tx, tz] of [[0.0158, 0.0138, 0.0098, 0.0118], [0.033, 0.0062, 0.0372, -0.001]]) {
    parts.push({ a: [bx, 0.0285, bz], b: [tx, 0.0462, tz], ra: 0.0068, rb: 0.0007, c: orange, k: 0.0025 });
    parts.push({ a: [tx * 0.82 + bx * 0.18, 0.043, tz * 0.82 + bz * 0.18], b: [tx, 0.0468, tz], ra: 0.0023, rb: 0.0009, c: dark, k: 0.001 });
    parts.push({ a: [bx + 0.0015, 0.0305, bz + 0.0038], b: [tx * 0.85 + bx * 0.15 + 0.0008, 0.0405, tz * 0.85 + bz * 0.15 + 0.0022], ra: 0.0029, rb: 0.0006, c: 0xf0c9a8, k: 0.0008, paint: 0.0008 });
  }
  // tucked paws
  for (const [px, pz] of [[0.027, 0.0285], [0.014, 0.031]]) parts.push({ a: [px - 0.008, 0.0065, pz - 0.003], b: [px + 0.004, 0.005, pz + 0.0035], ra: 0.0055, rb: 0.0043, c: dark, k: 0.0028 });
  // brush wrapped around the front
  const tail = [[-0.027, 0.0125, 0.0095, 0.0098], [-0.0245, 0.0125, 0.0235, 0.0128], [-0.0125, 0.0128, 0.033, 0.0142], [0.002, 0.0118, 0.0372, 0.0126], [0.0155, 0.0098, 0.0385, 0.0092], [0.0265, 0.0082, 0.0368, 0.0042]];
  for (let i = 0; i < tail.length - 1; i++) parts.push({ a: tail[i].slice(0, 3), b: tail[i + 1].slice(0, 3), ra: tail[i][3], rb: tail[i + 1][3], c: i >= 3 ? white : i === 0 ? orange : deep, k: 0.0042 });
  const geo = meshSDF(parts, 0.00175, { blend: 0.0009, tint: 0.09 });
  const fox = new THREE.Group();
  fox.position.set(x, y, z); fox.rotation.y = -0.5; fox.scale.setScalar(1.46);
  village.add(fox);
  const body = rig((b) => {
    b.add('fur', geo, null, null);
    // sleeping eyes, whiskers and fluff
    for (const [ex, ey, ez, ry] of [[0.0262, 0.0232, 0.0292, 0.2], [0.0382, 0.0222, 0.0222, 1.1]]) b.add('matte', Gtorus(0.0031, 0.00058, 5, 14, PI), dark, M4([ex, ey, ez], [0.25, ry, PI]));
    for (let i = 0; i < 70; i++) {
      const u = i / 70, seg = Math.min(tail.length - 2, Math.floor(u * (tail.length - 1))), f = u * (tail.length - 1) - seg;
      const A = tail[seg], C = tail[seg + 1];
      const a = rr(-1.2, 2.2);
      const r = lerp(A[3], C[3], f) * 0.9;
      const dir = V3(rr(-0.4, 0.4), Math.sin(a), Math.cos(a)).normalize();
      const p = V3(lerp(A[0], C[0], f), lerp(A[1], C[1], f), lerp(A[2], C[2], f)).addScaledVector(dir, r);
      b.add('fur', Gcone(0.0016, 0.0066, 4), seg >= 3 ? white : seg === 0 ? orange : deep, M4Between(p, p.clone().add(dir.clone().add(V3(-0.9, 0, 0)).normalize().multiplyScalar(0.0062))), 0.15);
    }
    for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) b.add('matte', Gcyl(0.00012, 0.00005, 0.014, 3), 0xf8f0e4, M4([0.0385 + s * 0.0045, 0.011 + k * 0.0016, 0.0335 - s * 0.002], [k * 0.25, 0, s * (1.45 + k * 0.12)]));
  }, fox);
  ANIM.push((t) => {
    body.scale.set(1, 1 + 0.03 * Math.sin(t * TAU / 3.1), 1 + 0.012 * Math.sin(t * TAU / 3.1));
  });
  collSphere(x - 0.008, y + 0.016, z, 0.036);
}

// ── reindeer ─────────────────────────────────────────────────────────────────
function buildReindeer(village) {
  reseed(1313);
  const { x, z } = PLACE.deer;
  const y = gy(x, z) - 0.004;
  const coat = 0x82502c, darkc = 0x4a2c18, cream = 0xe9dac0, hoof = 0x1c120c;
  const body = [
    { a: [-0.031, 0.067, 0], b: [0.02, 0.069, 0], ra: 0.0228, rb: 0.0244, c: coat },
    { a: [0.026, 0.067, 0], r: 0.0232, c: coat, k: 0.008 },
    { a: [-0.034, 0.069, 0], r: 0.0225, c: coat, k: 0.008 },
    { a: [-0.0525, 0.071, 0], s: [0.0085, 0.0135, 0.0132], c: cream, k: 0.003 },
    { a: [0.043, 0.065, 0], s: [0.0098, 0.0185, 0.0138], c: cream, k: 0.006 },
    { a: [-0.002, 0.0515, 0], s: [0.03, 0.0085, 0.015], c: 0xb59470, k: 0.006 },
    { a: [-0.052, 0.077, 0], b: [-0.064, 0.085, 0], ra: 0.0062, rb: 0.0028, c: darkc, k: 0.003 },
  ];
  for (const s of [-1, 1]) {
    const f = s > 0 ? 0.006 : -0.002;
    body.push(
      { a: [0.024, 0.062, s * 0.0135], b: [0.03 + f, 0.031, s * 0.0148], ra: 0.0112, rb: 0.0052, c: coat, k: 0.006 },
      { a: [0.03 + f, 0.031, s * 0.0148], b: [0.029 + f, 0.0068, s * 0.0148], ra: 0.005, rb: 0.0036, c: darkc, k: 0.002 },
      { a: [0.0292 + f, 0.0042, s * 0.0148], b: [0.0308 + f, 0.0042, s * 0.0148], ra: 0.0048, rb: 0.0045, c: hoof, k: 0.0006 },
      { a: [-0.034, 0.064, s * 0.0145], b: [-0.047 - f, 0.034, s * 0.016], ra: 0.0128, rb: 0.0054, c: coat, k: 0.006 },
      { a: [-0.047 - f, 0.034, s * 0.016], b: [-0.0385 - f, 0.0068, s * 0.016], ra: 0.0052, rb: 0.0036, c: darkc, k: 0.002 },
      { a: [-0.0382 - f, 0.0042, s * 0.016], b: [-0.0366 - f, 0.0042, s * 0.016], ra: 0.0048, rb: 0.0045, c: hoof, k: 0.0006 });
  }
  const deer = new THREE.Group();
  deer.position.set(x, y, z); deer.rotation.y = -2.12; deer.scale.setScalar(0.98);
  village.add(deer);
  rig((b) => b.add('fur', meshSDF(body, 0.0021, { blend: 0.0014, tint: 0.07 }), null, null), deer);
  const neck = new THREE.Group();
  neck.position.set(0.033, 0.075, 0);
  deer.add(neck);
  rig((b) => {
    const head = [
      { a: [-0.003, -0.002, 0], b: [0.021, 0.035, 0], ra: 0.0158, rb: 0.0098, c: coat },
      { a: [0.007, 0.006, 0], b: [0.027, 0.03, 0], ra: 0.0108, rb: 0.0068, c: cream, k: 0.004 },
      { a: [0.0285, 0.043, 0], s: [0.0155, 0.012, 0.0112], c: coat, k: 0.004 },
      { a: [0.034, 0.04, 0], b: [0.0535, 0.0325, 0], ra: 0.0095, rb: 0.0064, c: coat, k: 0.004 },
      { a: [0.05, 0.0295, 0], s: [0.0078, 0.0048, 0.0064], c: cream, k: 0.002 },
    ];
    for (const s of [-1, 1]) {
      head.push({ a: [0.0215, 0.0505, s * 0.0085], b: [0.0108, 0.062, s * 0.022], ra: 0.0049, rb: 0.0009, c: coat, k: 0.0022 });
      head.push({ a: [0.019, 0.0535, s * 0.0128], b: [0.0125, 0.06, s * 0.0206], ra: 0.0024, rb: 0.0006, c: 0xd9a58a, k: 0.0007, paint: 0.0014 });
    }
    b.add('fur', meshSDF(head, 0.0017, { blend: 0.001, tint: 0.07 }), null, null);
    b.add('gloss', Gsph(0.00505, 14, 10), 0x9c0f12, M4([0.0582, 0.0333, 0]));
    b.add('glow', Gsph(0.00515, 14, 10), new THREE.Color(1.0, 0.08, 0.03).multiplyScalar(1.15), M4([0.0583, 0.0333, 0]));
    for (const s of [-1, 1]) {
      b.add('gloss', Gsph(0.0025, 10, 8), 0x060404, M4([0.037, 0.0472, s * 0.0097]));
      b.add('glow', Gsph(0.0006, 6, 4), new THREE.Color(1.8, 1.8, 2), M4([0.0383, 0.0486, s * 0.0117]));
      const A = (pts, r) => b.add('wood', Gtube(pts.map((p) => V3(p[0], p[1], p[2] * s)), (u) => r * (1 - u * 0.62), 20, 6), 0xd2b68a, null);
      A([[0.0242, 0.052, 0.0055], [0.0125, 0.07, 0.0165], [0.0135, 0.0875, 0.028], [0.027, 0.0985, 0.0318], [0.039, 0.0995, 0.029]], 0.0031);
      A([[0.0185, 0.0615, 0.0108], [0.031, 0.069, 0.0135], [0.0395, 0.0785, 0.014]], 0.0022);
      A([[0.0127, 0.0782, 0.0218], [0.0005, 0.0885, 0.029], [-0.004, 0.0995, 0.031]], 0.0022);
      A([[0.0165, 0.092, 0.0302], [0.0195, 0.1045, 0.034], [0.017, 0.112, 0.036]], 0.0019);
      A([[0.0275, 0.0985, 0.0318], [0.033, 0.109, 0.0345]], 0.0016);
    }
    // collar with sleigh bells
    b.add('gloss', Gtorus(0.0138, 0.0032, 8, 40), 0xb3141c, M4([0.0075, 0.0135, 0], [PI / 2, -0.55, 0], [1, 1, 1], 'YXZ'));
    b.add('metal', Gsph(0.0043, 14, 10), 0xf0c24e, M4([0.0235, 0.0045, 0]));
    b.add('iron', Gbox(0.0052, 0.00065, 0.001), 0x201004, M4([0.0275, 0.003, 0]));
    for (const s of [-1, 1]) b.add('metal', Gsph(0.0028, 10, 8), 0xf0c24e, M4([0.017, 0.0072, s * 0.0108]));
  }, neck);
  ANIM.push((t) => {
    neck.rotation.y = 0.24 * Math.sin(t * 0.55 + 0.7) + 0.07 * Math.sin(t * 1.31);
    neck.rotation.z = 0.07 * Math.sin(t * 0.83 + 2.0) - 0.02;
  });
  collSphere(x, y + 0.066, z, 0.034); collSphere(x - 0.022, y + 0.07, z - 0.028, 0.022); collSphere(x + 0.022, y + 0.07, z + 0.028, 0.022);
}

// ── little people ────────────────────────────────────────────────────────────
const SKIN = 0xf2b894;
function headParts(o, hy) {
  return [
    { a: [0, hy, 0], r: 0.0116, c: SKIN, k: 0.0014 },
    { a: [0.0062, hy - 0.0035, 0.0052], r: 0.0043, c: 0xee9078, k: 0.003, paint: -0.0006 },
    { a: [0.0062, hy - 0.0035, -0.0052], r: 0.0043, c: 0xee9078, k: 0.003, paint: -0.0006 },
    { a: [0.0118, hy - 0.0012, 0], r: 0.00205, c: 0xeda383, k: 0.001 },
    { a: [-0.0035, hy + 0.0012, 0], s: [0.0112, 0.0112, 0.0122], c: o.hair, k: 0.0008 },
  ];
}
function face(b, hy) {
  for (const s of [-1, 1]) {
    b.add('gloss', Gsph(0.0015, 8, 6), 0x1a0e0a, M4([0.01085, hy + 0.0016, s * 0.0044]));
    b.add('glow', Gsph(0.00036, 5, 4), new THREE.Color(1.5, 1.5, 1.6), M4([0.0122, hy + 0.0023, s * 0.0047]));
  }
  b.add('matte', Gtorus(0.0023, 0.00045, 4, 10, PI), 0x8a2e24, M4([0.0108, hy - 0.0046, 0], [0, PI / 2, PI]));
}
function woolHat(b, hy, color, trim) {
  b.add('cloth', meshSDF([{ a: [-0.0014, hy + 0.0074, 0], s: [0.0128, 0.0097, 0.013], c: color }, { a: [-0.004, hy + 0.0135, 0], r: 0.0058, c: color, k: 0.006 }], 0.0019), null, null);
  b.add('cloth', Gtorus(0.0116, 0.0027, 8, 30), trim, M4([-0.0012, hy + 0.0064, 0], [PI / 2, 0.12, 0]));
  b.add('cloth', Gblob(0.0056, 0.0056, 0.0056, { detail: 2, noise: 0.35, freq: 4 }), trim, M4([-0.007, hy + 0.0195, 0]));
}
function limb(pivotPos, parent, parts, extra) {
  const g = new THREE.Group();
  g.position.set(...pivotPos);
  parent.add(g);
  rig((b) => { b.add('cloth', meshSDF(parts, 0.00155, { blend: 0.0006 }), null, null); if (extra) extra(b); }, g);
  return g;
}

function buildSledChild(village) {
  reseed(1414);
  const root = new THREE.Group();
  village.add(root);
  const coat = 0xc01a22, pants = 0x1e2a4a, boot = 0x4a2a16, mitt = 0x1f5c3a, scarf = 0xf0b428;
  const body = new THREE.Group();
  root.add(body);
  rig((b) => {
    b.add('cloth', meshSDF([
      { a: [0, 0.034, 0], b: [0.0012, 0.055, 0], ra: 0.0164, rb: 0.0115, c: coat },
      { a: [0, 0.0325, 0], s: [0.0166, 0.0082, 0.0172], c: coat, k: 0.004 },
      { a: [0, 0.0275, 0], s: [0.0168, 0.0032, 0.0175], c: 0xf0e6d4, k: 0.001 },
    ].concat(headParts({ hair: 0x6a3a16 }, 0.0715)), 0.00158, { blend: 0.00055 }), null, null);
    face(b, 0.0715);
    woolHat(b, 0.0715, 0x2450a8, 0xf4efe4);
    b.add('cloth', Gtorus(0.0092, 0.0038, 8, 28), scarf, M4([0.0006, 0.0594, 0], [PI / 2, -0.1, 0]));
    b.add('cloth', Gtube([V3(-0.006, 0.0595, -0.006), V3(-0.017, 0.062, -0.009), V3(-0.028, 0.058, -0.008), V3(-0.037, 0.0605, -0.011)], (u) => 0.0033 - u * 0.0008, 20, 6), scarf, null);
    for (const y of [0.0395, 0.047]) b.add('metal', Gsph(0.00185, 8, 6), 0xf0c24e, M4([0.0148 - (y - 0.0395) * 0.35, y, 0]));
  }, body);
  const legs = [-1, 1].map((s) => limb([0, 0.031, s * 0.0065], body, [
    { a: [0, 0, 0], b: [0.001, -0.022, 0], ra: 0.0062, rb: 0.0048, c: pants },
    { a: [0.0004, -0.0245, 0], b: [0.0082, -0.0258, 0], ra: 0.0058, rb: 0.0047, c: boot, k: 0.0014 },
  ], (b) => b.add('cloth', Gtorus(0.0052, 0.0018, 6, 18), 0xf0e6d4, M4([0.0006, -0.0195, 0], [PI / 2, 0, 0]))));
  const armBack = limb([-0.0005, 0.0528, 0.0128], body, [
    { a: [0, 0, 0], b: [-0.0185, -0.0135, 0.0022], ra: 0.0056, rb: 0.0044, c: coat },
    { a: [-0.0215, -0.0158, 0.0025], r: 0.0049, c: mitt, k: 0.0008 },
  ]);
  const armFront = limb([-0.0005, 0.0528, -0.0128], body, [
    { a: [0, 0, 0], b: [0.0085, -0.02, -0.004], ra: 0.0056, rb: 0.0044, c: coat },
    { a: [0.01, -0.0235, -0.0048], r: 0.0049, c: mitt, k: 0.0008 },
  ]);
  const sled = new THREE.Group();
  sled.position.set(-0.084, 0, 0.004);
  root.add(sled);
  rig((b) => {
    for (const s of [-1, 1]) {
      b.add('gloss', Gtube([V3(-0.033, 0.0036, s * 0.0148), V3(-0.01, 0.0032, s * 0.0148), V3(0.018, 0.0034, s * 0.0148), V3(0.034, 0.0075, s * 0.0148), V3(0.0395, 0.0172, s * 0.0148), V3(0.033, 0.0225, s * 0.0148), V3(0.0275, 0.019, s * 0.0148)], 0.0023, 40, 6), 0xb3141c, null);
      for (const ux of [-0.022, 0.014]) b.add('wood', Gbox(0.0042, 0.0125, 0.0036, 0.001), 0x8a5a30, M4([ux, 0.0098, s * 0.0142]));
      b.add('wood', Gbox(0.062, 0.0032, 0.0042, 0.001), 0x9a6a3a, M4([-0.003, 0.0188, s * 0.0158]));
    }
    for (let k = -2; k <= 2; k++) b.add('wood', Gbox(0.063, 0.0028, 0.0052, 0.001), 0xb07a44, M4([-0.003, 0.0166, k * 0.0063]), 0.12);
    for (const ux of [-0.022, 0.014]) b.add('wood', Gbox(0.0048, 0.0032, 0.033, 0.001), 0x8a5a30, M4([ux, 0.0148, 0]));
    // cargo: a wrapped parcel and an armful of firewood
    b.add('gloss', Gbox(0.02, 0.0165, 0.021, 0.002), 0x1d6b43, M4([-0.019, 0.0265, 0], [0, 0.2, 0]));
    b.add('metal', Gbox(0.0215, 0.0176, 0.0036, 0.0006), 0xf1c65a, M4([-0.019, 0.0265, 0], [0, 0.2, 0]));
    b.add('metal', Gbox(0.0036, 0.0176, 0.0224, 0.0006), 0xf1c65a, M4([-0.019, 0.0265, 0], [0, 0.2, 0]));
    for (const s of [-1, 1]) b.add('metal', Gtorus(0.0035, 0.001, 5, 12), 0xf1c65a, M4([-0.019 + s * 0.0032, 0.037, 0], [0, 0.2, s * 0.6], [1, 0.7, 1]));
    for (const [yy, zz] of [[0.023, -0.007], [0.023, 0.001], [0.023, 0.0085], [0.0295, -0.003], [0.0295, 0.005]]) {
      const L = M4([0.011 + rr(-0.002, 0.002), yy, zz], [0, rr(-0.14, 0.14), PI / 2]);
      b.add('bark', Gcyl(0.0038, 0.0038, 0.028, 8, true), 0x5a3a20, L, 0.15);
      for (const s of [-1, 1]) b.add('wood', new THREE.CircleGeometry(0.0038, 10), 0xd7ab72, mm(L, M4([0, s * 0.014, 0], [-s * PI / 2, 0, 0])));
    }
    b.add('cloth', Gtorus(0.0102, 0.0009, 5, 24), 0xc9a45a, M4([0.011, 0.026, 0.001], [0, PI / 2, 0], [1, 0.82, 1]));
    b.add('cloth', Gtube([V3(0.036, 0.019, 0.0145), V3(0.047, 0.016, 0.014), V3(0.0625, 0.0362, 0.0125)], 0.00082, 20, 5), 0xd2ac62, null);
    b.add('cloth', Gtube([V3(0.036, 0.019, -0.0145), V3(0.05, 0.0145, 0.002), V3(0.0625, 0.0362, 0.0125)], 0.00082, 20, 5), 0xd2ac62, null);
  }, sled);
  ANIM.push((t) => {
    const path = (tt) => 0.168 - 0.026 * Math.sin(tt * 0.105 - 1.05);
    const x = path(t), z = 0.534 + 0.003 * Math.sin(t * 0.105);
    const y = gy(x, z) - 0.0035, ys = gy(x + 0.084, z) - 0.0045;
    root.position.set(x, y, z);
    root.rotation.y = PI + 0.06;
    const dist = -path(t) * 260;
    body.position.y = Math.abs(Math.sin(dist)) * 0.0016;
    body.rotation.z = -0.07 + Math.sin(dist * 2) * 0.012;
    body.rotation.x = Math.sin(dist) * 0.028;
    legs[0].rotation.z = Math.sin(dist) * 0.4;
    legs[1].rotation.z = -Math.sin(dist) * 0.4;
    armFront.rotation.z = Math.sin(dist) * 0.34;
    armBack.rotation.z = Math.sin(dist * 2) * 0.03;
    sled.position.y = ys - y;
    sled.rotation.z = Math.atan2(ys - y, 0.084) * 0.3;
  });
}

function buildSkaters(village) {
  reseed(1515);
  const make = (o) => {
    const root = new THREE.Group();
    village.add(root);
    const lean = new THREE.Group(); root.add(lean);
    const torso = new THREE.Group(); torso.position.y = 0.0315; lean.add(torso);
    rig((b) => {
      const parts = [{ a: [0, 0.001, 0], b: [0.001, 0.022, 0], ra: 0.0122, rb: 0.0092, c: o.coat }];
      if (o.skirt) parts.push({ a: [0, 0.0015, 0], s: [0.0178, 0.0056, 0.0178], c: o.coat, k: 0.006 }, { a: [0, -0.0022, 0], s: [0.0182, 0.0022, 0.0182], c: 0xf4ecdc, k: 0.001 });
      b.add('cloth', meshSDF(parts.concat(headParts(o, 0.0382)), 0.00155, { blend: 0.00052 }), null, null);
      face(b, 0.0382);
      woolHat(b, 0.0382, o.hat, 0xf6f1e8);
      b.add('cloth', Gtorus(0.0079, 0.0033, 8, 24), o.scarf, M4([0.0008, 0.0262, 0], [PI / 2, -0.08, 0]));
      for (const y of [0.007, 0.015]) b.add('metal', Gsph(0.0016, 8, 6), 0xf0e0b0, M4([0.0112 - y * 0.12, y, 0]));
      if (o.braid) for (let i = 0; i < 4; i++) b.add('fur', Gsph(0.0037 - i * 0.0005, 8, 6), o.hair, M4([-0.012 - i * 0.0024, 0.0345 - i * 0.0048, 0]));
    }, torso);
    const tail = new THREE.Group(); tail.position.set(-0.0065, 0.0265, 0.0025); torso.add(tail);
    rig((b) => b.add('cloth', Gtube([V3(0, 0, 0), V3(-0.011, 0.002, 0.003), V3(-0.022, -0.001, 0.001), V3(-0.031, 0.002, 0.004)], (u) => 0.0032 - u * 0.0009, 18, 6), o.scarf, null), tail);
    const legs = [-1, 1].map((s) => limb([0, 0.032, s * 0.0062], lean, [
      { a: [0, 0, 0], b: [0.0006, -0.0212, 0], ra: 0.0056, rb: 0.0043, c: o.legs },
      { a: [0.0002, -0.0228, 0], b: [0.0072, -0.0245, 0], ra: 0.0054, rb: 0.0042, c: o.boot, k: 0.0012 },
    ], (b) => {
      b.add('metal', Gbox(0.019, 0.0026, 0.0011, 0.0004), 0xd8dde6, M4([0.0028, -0.0307, 0]));
      b.add('metal', Gtorus(0.0023, 0.00062, 5, 12, PI / 2), 0xd8dde6, M4([0.012, -0.0283, 0], [0, 0, -PI / 2]));
      for (const ux of [-0.001, 0.0065]) b.add('metal', Gbox(0.0014, 0.0035, 0.001), 0xb8bfca, M4([ux, -0.0285, 0]));
    }));
    const arms = [-1, 1].map((s) => limb([0, 0.019, s * 0.0108], torso, [
      { a: [0, 0, 0], b: [0.0025, -0.006, s * 0.019], ra: 0.0048, rb: 0.0036, c: o.coat },
      { a: [0.003, -0.007, s * 0.022], r: 0.0042, c: o.mitt, k: 0.0007 },
    ]));
    return { root, lean, torso, legs, arms, tail };
  };
  const girl = make({ coat: 0x8c1f6a, skirt: true, hair: 0x7a3e12, braid: true, hat: 0xf0488a, scarf: 0x5ad0e0, legs: 0xf1e8da, boot: 0xf6f3ee, mitt: 0xf6f1e8 });
  const boy = make({ coat: 0x12705e, skirt: false, hair: 0x2a1708, braid: false, hat: 0xd8341c, scarf: 0xf4b020, legs: 0x1c2440, boot: 0x2a160c, mitt: 0xd8341c });
  const W = 1.62;
  const eight = (a) => [POND.x + 0.128 * Math.sin(a), POND.z + 0.062 * Math.sin(2 * a)];
  [[girl, 0.3], [boy, 0.3 - 2.25]].forEach(([k, off], i) => {
    ANIM.push((t) => {
      const a = t * W + off;
      const [x, z] = eight(a);
      const vx = 0.128 * Math.cos(a), vz = 0.124 * Math.cos(2 * a);
      const ax = -0.128 * Math.sin(a), az = -0.248 * Math.sin(2 * a);
      const heading = Math.atan2(-vz, vx);
      k.root.position.set(x, POND.y + 0.0004, z);
      k.root.rotation.y = heading;
      const curv = (vx * az - vz * ax) / Math.pow(vx * vx + vz * vz, 1.5);
      const bank = clamp(curv * 0.018, -0.34, 0.34);
      k.lean.rotation.x = bank;
      const stride = t * 6.2 + i * 1.7;
      k.torso.rotation.z = -0.2 - 0.04 * Math.sin(stride * 2);
      k.torso.rotation.y = 0.12 * Math.sin(stride);
      k.legs[0].rotation.z = 0.36 * Math.sin(stride) + 0.04;
      k.legs[1].rotation.z = -0.36 * Math.sin(stride) + 0.04;
      k.legs[0].rotation.x = 0.2 * Math.max(0, -Math.sin(stride));
      k.legs[1].rotation.x = -0.2 * Math.max(0, Math.sin(stride));
      k.arms[0].rotation.y = 0.34 * Math.sin(stride) - 0.12;
      k.arms[1].rotation.y = 0.34 * Math.sin(stride) + 0.12;
      k.arms[0].rotation.x = 0.16 + 0.12 * Math.sin(stride + 0.8) - bank * 0.5;
      k.arms[1].rotation.x = -0.16 - 0.12 * Math.sin(stride + 2.2) - bank * 0.5;
      k.tail.rotation.y = 0.28 * Math.sin(t * 7.3 + i) - bank;
      k.tail.rotation.z = 0.14 * Math.sin(t * 9.1 + i * 2);
    });
  });
}
