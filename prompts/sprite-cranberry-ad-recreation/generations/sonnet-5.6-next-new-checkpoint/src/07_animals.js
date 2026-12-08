// ===================== bulldog, cat, drone =====================
const furMat = () => mcached('animalFur', () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  return patch(m, { wrap: 0.5, wrapTint: [1, 0.7, 0.5], bump: 0.03, bumpScale: 24, rim: 0.55, mottle: 0.2, mottleScale: 9, fuzz: 0.07 });
});

// ---------- English bulldog; head half-width = 1 ----------
function bulldogHead() {
  const g = new THREE.Group();
  const tan = lin('#9a5524'), tan2 = lin('#6e3414'), white = lin('#bcb0a6'), black = lin('#120c0c'), pink = lin('#8a5252'), mouthDark = lin('#2a0a10');
  const mouthSlit = (x, y, z) => sdE(x, y + 0.34 * x * x, z, 0, -0.56, 0.9, 0.56, 0.045, 0.42);
  const f = (x, y, z) => {
    const ax = Math.abs(x);
    let d = sdE(x, y, z, 0, 0.12, -0.08, 0.92, 0.74, 0.74);
    d = smin(d, sdE(ax, y, z, 0.42, -0.1, 0.18, 0.55, 0.52, 0.52), 0.18);
    // muzzle and hanging jowls
    d = smin(d, sdE(x, y, z, 0, -0.2, 0.56, 0.52, 0.36, 0.4), 0.13);
    d = smin(d, sdE(ax - (y + 0.5) * -0.2, y, z, 0.48, -0.52, 0.62, 0.34, 0.52, 0.34), 0.06);
    // lower jaw
    d = smin(d, sdE(x, y, z, 0, -0.76, 0.5, 0.45, 0.2, 0.36), 0.08);
    // wrinkles over the nose and brows
    d = smin(d, sdC(ax, y, z, 0.02, 0.0, 0.82, 0.38, -0.08, 0.76, 0.085, 0.05), 0.04);
    d = smin(d, sdC(ax, y, z, 0.12, 0.45, 0.56, 0.52, 0.36, 0.5, 0.1, 0.07), 0.07);
    d = smax(d, -sdS(ax, y, z, 0.34, 0.2, 0.66, 0.16), 0.05);
    d = smax(d, -sdC(x, y, z, 0, 0.34, 0.8, 0, 0.62, 0.55, 0.025), 0.05);
    // nose pad
    d = smin(d, sdE(x, y, z, 0, -0.06, 0.94, 0.34, 0.2, 0.16), 0.035);
    d = smax(d, -sdE(ax, y, z, 0.15, -0.07, 1.1, 0.075, 0.055, 0.09), 0.02);
    d = smax(d, -sdC(x, y, z, 0, -0.18, 1.02, 0, -0.42, 0.94, 0.022), 0.025);
    d = smax(d, -mouthSlit(x, y, z), 0.025);
    return d;
  };
  const color = (x, y, z) => {
    const ax = Math.abs(x);
    let c = mixc(tan, tan2, clamp(noise3(x * 3, y * 3, z * 3) * 1.4 - 0.4));
    const blaze = 0.1 + smooth(0.55, -0.2, y) * 0.62 + (noise3(x * 5, y * 5, 2) - 0.5) * 0.09;
    c = mixc(c, white, smooth(blaze + 0.04, blaze - 0.04, ax) * smooth(-0.2, 0.2, z));
    if (y < -0.5) c = mixc(c, white, smooth(-0.45, -0.7, y));
    if (sdE(x, y, z, 0, -0.05, 0.97, 0.36, 0.22, 0.21) < 0.015) c = lin('#3a3236');
    if (Math.hypot(ax - 0.34, y - 0.2, z - 0.66) < 0.2) c = mixc(c, lin('#4a2414'), 0.6);
    const ms = mouthSlit(x, y, z);
    if (ms < 0.02) c = mouthDark;
    else if (ms < 0.09) c = mixc(pink, c, smooth(0.04, 0.09, ms));
    return c;
  };
  const geo = surfaceNets(f, [-1.25, -1.1, -0.95], [1.25, 1.0, 1.25], 0.032, color);
  // snarl: lower jaw drops, upper lip curls
  const pos = geo.attributes.position;
  const jaw = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const line = -0.56 - 0.34 * x * x;
    const lat = 1 - smooth(0.42, 0.85, Math.abs(x));
    const front = smooth(0.15, 0.55, z);
    const below = smooth(0.02, -0.02, y - line);
    jaw[i * 3 + 1] = (-0.36 * below + 0.12 * (1 - below) * smooth(0.45, 0.0, y - line)) * lat * front;
    jaw[i * 3 + 2] = -0.03 * below * lat * front;
  }
  geo.morphAttributes.position = [new THREE.BufferAttribute(jaw, 3)];
  geo.morphTargetsRelative = true;
  const head = mesh(geo, furMat(), g);
  addFuzz(head, { count: 2200, length: 0.022, color: '#8a5434', seed: 71 });

  // mouth contents
  const inside = group(g);
  mesh(SPH(1, 24, 16), std('#240610', { roughness: 0.9 }), inside, 0, -0.66, 0.56, { s: [0.46, 0.2, 0.24] });
  const tongue = mesh(SPH(1, 24, 16), glossy('#6a2a78', { rough: 0.35 }), inside, 0, -0.76, 0.74, { s: [0.28, 0.07, 0.26] });
  const tooth = glossy('#e8ddc4', { rough: 0.3 });
  const upperTeeth = group(inside), lowerTeeth = group(inside);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.085, z = 0.99 - x * x * 0.8;
    const big = Math.abs(i) === 3;
    mesh(new THREE.ConeGeometry(big ? 0.04 : 0.028, big ? 0.17 : 0.07, 8), tooth, upperTeeth, x, -0.52 - x * x * 0.3 - (big ? 0.05 : 0), z, { r: [Math.PI, 0, 0] });
    mesh(new THREE.ConeGeometry(big ? 0.045 : 0.028, big ? 0.2 : 0.06, 8), tooth, lowerTeeth, x, -0.72 - x * x * 0.2 + (big ? 0.07 : 0), z - 0.03);
  }
  // eyes with heavy lids
  const eyes = [];
  const lidMat = mcached('dogLid', () => std('#9a5a2e', { roughness: 0.7 }));
  for (const s of [-1, 1]) {
    const eg = group(g, s * 0.36, 0.24, 0.68);
    eg.scale.setScalar(1.14);
    const ball = mesh(SPH(0.135, 24, 18), eyeMaterial('#6a8098'), eg);
    const up = mesh(new THREE.SphereGeometry(0.148, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), lidMat, eg, 0, 0, 0, { cast: false });
    const lo = mesh(new THREE.SphereGeometry(0.146, 24, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), lidMat, eg, 0, 0, 0, { cast: false });
    eyes.push({ ball, up, lo, s });
  }
  // folded ears
  const ears = [];
  for (const s of [-1, 1]) {
    const eg = group(g, s * 0.72, 0.62, -0.1);
    const ef = (x, y, z) => {
      let d = sdC(x, y, z, 0, 0, 0, 0.38, 0.04, 0.02, 0.22, 0.1);
      d = smin(d, sdC(x, y, z, 0.3, 0.04, 0.02, 0.46, -0.36, 0.16, 0.12, 0.05), 0.1);
      return smax(d, Math.abs(z - x * 0.18) - 0.085, 0.04);
    };
    const eGeo = surfaceNets(ef, [-0.3, -0.5, -0.25], [0.65, 0.3, 0.35], 0.03, (x, y) => mixc(lin('#7a3c18'), lin('#9a5524'), clamp(y * 2 + 0.6)));
    const ear = mesh(s > 0 ? eGeo : mirrorX(eGeo), furMat(), eg);
    ears.push({ g: eg, s });
    ear.rotation.z = s * 0.1;
  }
  return {
    g,
    set({ jaw: j = 0, open = 1, lookY = 0, lookX = 0, ear = 0 }) {
      head.morphTargetInfluences[0] = j;
      inside.visible = j > 0.05;
      lowerTeeth.position.y = -j * 0.26;
      upperTeeth.position.y = j * 0.08;
      tongue.position.y = -0.74 - j * 0.15;
      for (const e of eyes) {
        e.ball.rotation.set(-lookY * 0.5, lookX * 0.5, 0);
        e.up.rotation.x = lerp(0.38, -0.55, open);
        e.lo.rotation.x = lerp(-0.1, 0.5, open);
      }
      for (const e of ears) e.g.rotation.z = e.s * ear;
    },
  };
}

function bulldogBody(pose) {
  const g = new THREE.Group();
  const tan = lin('#98541f'), tan2 = lin('#6e3412'), white = lin('#b8ada2');
  let f, whiteness, bounds;
  if (pose === 'lie') {
    // lying flat, hindquarters towards +x (screen right)
    f = (x, y, z) => {
      let d = sdE(x, y, z, 1.15, -0.28, -0.85, 1.25, 0.82, 0.85);
      d = smin(d, sdE(x, y, z, 0.35, -0.45, -0.55, 0.85, 0.62, 0.75), 0.25);
      d = smin(d, sdE(x, y, z, 2.2, -0.45, -0.75, 0.85, 0.66, 0.8), 0.25);
      // front legs and paws
      d = smin(d, sdC(x, y, z, 0.95, -0.7, -0.15, 1.45, -0.98, 0.42, 0.3, 0.2), 0.1);
      d = smin(d, sdE(x, y, z, 1.62, -1.03, 0.55, 0.32, 0.16, 0.26), 0.07);
      d = smin(d, sdC(x, y, z, -0.55, -0.75, -0.5, -1.0, -1.0, 0.05, 0.28, 0.18), 0.1);
      d = smin(d, sdE(x, y, z, -1.08, -1.04, 0.12, 0.28, 0.15, 0.24), 0.07);
      // hind leg
      d = smin(d, sdE(x, y, z, 2.35, -0.72, -0.2, 0.55, 0.45, 0.35), 0.12);
      d = smin(d, sdC(x, y, z, 2.45, -1.0, -0.05, 3.2, -1.05, 0.1, 0.17, 0.14), 0.08);
      d = smin(d, sdC(x, y, z, 2.9, -0.55, -0.9, 3.15, -0.35, -1.0, 0.1, 0.05), 0.06);
      return smax(d, -1.18 - y, 0.04);
    };
    whiteness = (x, y, z) => clamp(smooth(-0.55, -0.95, y) + smooth(0.55, 0.15, Math.hypot((x - 0.1) * 0.8, y + 0.7, z + 0.2) - 0.45));
    bounds = [[-1.55, -1.25, -1.9], [3.45, 0.75, 1.0]];
  } else {
    // sitting up, front legs straight, head above
    f = (x, y, z) => {
      const ax = Math.abs(x);
      let d = sdE(x, y, z, 0, -1.25, -0.35, 0.95, 1.1, 0.8);
      d = smin(d, sdE(x, y, z, 0.15, -2.1, -0.8, 1.05, 0.9, 0.95), 0.3);
      d = smin(d, sdC(ax, y, z, 0.5, -1.4, 0.15, 0.55, -2.75, 0.4, 0.32, 0.22), 0.1);
      d = smin(d, sdE(ax, y, z, 0.57, -2.82, 0.55, 0.27, 0.17, 0.34), 0.07);
      d = smin(d, sdE(ax, y, z, 0.95, -2.4, -0.55, 0.45, 0.6, 0.65), 0.15);
      d = smin(d, sdC(ax, y, z, 0.95, -2.75, -0.3, 1.2, -2.85, 0.35, 0.22, 0.15), 0.08);
      return smax(d, -2.95 - y, 0.04);
    };
    whiteness = (x, y, z) => clamp(smooth(-0.35, 0.3, z - Math.abs(x) * 0.35) + smooth(-2.5, -2.8, y));
    bounds = [[-1.6, -3.0, -1.85], [1.65, -0.1, 1.0]];
  }
  const color = (x, y, z) => mixc(mixc(tan, tan2, clamp(noise3(x * 2.3, y * 2.3, z * 2.3) * 1.5 - 0.5)), white, whiteness(x, y, z));
  const body = mesh(surfaceNets(f, bounds[0], bounds[1], 0.05, color), furMat(), g);
  addFuzz(body, { count: 4500, length: 0.028, color: '#8a5a36', seed: 72 });
  return g;
}

function bulldog(pose) {
  const g = new THREE.Group();
  const body = bulldogBody(pose);
  const head = bulldogHead();
  const neck = group(g);
  neck.add(head.g);
  g.add(body);
  // red collar with a bow
  const red = mcached('dogCollar', () => glossy('#a4101c', { rough: 0.45 }));
  const collar = group(g, 0, pose === 'lie' ? -0.3 : -0.74, pose === 'lie' ? -0.4 : -0.1);
  mesh(TOR(0.86, 0.1, 10, 50), red, collar, 0, 0, 0, { r: pose === 'lie' ? [0.15, 1.2, 0] : [Math.PI / 2 - 0.12, 0, 0] });
  const bow = group(collar, pose === 'lie' ? 0.8 : 0.45, pose === 'lie' ? -0.45 : -0.05, pose === 'lie' ? 0.35 : 0.74);
  for (const s of [-1, 1]) {
    mesh(new THREE.ConeGeometry(0.17, 0.38, 14), red, bow, s * 0.19, 0, 0, { r: [0, 0, s * Math.PI / 2], s: [1, 1, 0.45] });
    mesh(RBOX(0.1, 0.34, 0.05, 0.02), red, bow, s * 0.07, -0.22, 0, { r: [0, 0, s * 0.35] });
  }
  mesh(SPH(0.09), red, bow);
  return { g, body, head, neck };
}

// ---------- tabby cat ----------
function cat(pose) {
  const g = new THREE.Group();
  const base = lin('#5d3b20'), stripe = lin('#241408'), white = lin('#d8ccb8'), rust = lin('#9a6030');
  const colorFn = (whiteFn, axis) => (x, y, z) => {
    let c = mixc(base, rust, clamp(noise3(x * 2, y * 2, z * 2) * 2 - 1));
    const a = axis === 'x' ? x : y;
    c = mixc(c, stripe, smooth(0.25, 0.75, Math.sin(a * 12 + noise3(x * 4, y * 4, z * 4) * 4) * 0.5 + 0.5) * 0.8);
    return mixc(c, white, whiteFn(x, y, z));
  };
  // head
  const head = group(g);
  const hf = (x, y, z) => {
    const ax = Math.abs(x);
    let d = sdE(x, y, z, 0, 0, 0, 0.68, 0.58, 0.56);
    d = smin(d, sdE(ax, y, z, 0.3, -0.18, 0.2, 0.36, 0.28, 0.32), 0.12);
    d = smin(d, sdE(ax, y, z, 0.14, -0.22, 0.46, 0.2, 0.16, 0.18), 0.07);
    // ears
    let e = sdC(ax, y, z, 0.38, 0.38, -0.02, 0.6, 0.88, -0.08, 0.22, 0.02);
    e = smax(e, -sdC(ax, y, z, 0.4, 0.46, 0.16, 0.57, 0.8, 0.04, 0.12, 0.01), 0.02);
    return smin(d, e, 0.06);
  };
  const hm = mesh(surfaceNets(hf, [-0.85, -0.65, -0.65], [0.85, 1.0, 0.75], 0.032, colorFn((x, y, z) => clamp(smooth(0.3, 0.12, Math.hypot(x * 1.2, y + 0.3, z - 0.55) - 0.1) + smooth(0.07, 0.0, Math.abs(x)) * smooth(0.3, 0.5, z) * smooth(0.45, 0.0, y)), 'x')), furMat(), head);
  addFuzz(hm, { count: 1800, length: 0.06, color: '#8a6444', seed: 73 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const eg = group(head, s * 0.27, 0.08, 0.44);
    mesh(SPH(0.235, 28, 20), glossy('#e8e4da', { rough: 0.15 }), eg);
    const pupil = group(eg);
    mesh(SPH(0.1, 20, 14), glossy('#6a7a1a', { rough: 0.1 }), pupil, 0, 0, 0.165, { s: [1, 1, 0.75] });
    mesh(SPH(0.062, 16, 12), glossy('#050505', { rough: 0.05 }), pupil, 0, 0, 0.222, { s: [1, 1.15, 0.5] });
    mesh(SPH(0.018, 8, 6), glow('#ffffff', 2), pupil, -0.03, 0.035, 0.255);
    eyes.push(pupil);
  }
  mesh(SPH(0.09, 16, 12), glossy('#c4566a', { rough: 0.35 }), head, 0, -0.12, 0.64, { s: [1.15, 0.75, 0.8] });
  const mouthHole = mesh(SPH(0.14, 16, 12), std('#3a0a10'), head, 0, -0.34, 0.5, { s: [1, 0.7, 0.5] });
  const whisker = std('#e8ddc8', { roughness: 0.5 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) mesh(curveTube([[s * 0.2, -0.2 - i * 0.05, 0.56], [s * 0.55, -0.14 - i * 0.1, 0.55], [s * 0.88, -0.17 - i * 0.14, 0.42]], 0.008, 12, 4), whisker, head, 0, 0, 0, { cast: false });

  // body per pose
  let bf, wf, bounds, axis = 'y', tail, headPos;
  if (pose === 'sit') {
    bf = (x, y, z) => {
      const ax = Math.abs(x);
      let d = sdE(x, y, z, 0, -1.15, -0.2, 0.52, 0.78, 0.46);
      d = smin(d, sdE(x, y, z, 0, -1.75, -0.3, 0.68, 0.55, 0.62), 0.2);
      d = smin(d, sdC(ax, y, z, 0.23, -1.0, 0.1, 0.26, -2.18, 0.36, 0.2, 0.13), 0.08);
      d = smin(d, sdE(ax, y, z, 0.27, -2.2, 0.44, 0.17, 0.11, 0.2), 0.05);
      d = smin(d, sdC(x, y, z, 0, -0.6, -0.1, 0, -0.1, -0.05, 0.3, 0.3), 0.1);
      return d;
    };
    wf = (x, y, z) => clamp(smooth(0.45, 0.2, Math.hypot(x, (y + 0.95) * 0.7, z - 0.25) - 0.1) + smooth(-2.0, -2.15, y));
    bounds = [[-0.85, -2.35, -1.0], [0.85, 0.2, 0.75]];
    tail = [[0.3, -1.95, -0.7], [0.9, -2.1, -0.4], [1.05, -2.2, 0.25], [0.7, -2.22, 0.6]];
    headPos = [0, 0, 0.1];
  } else if (pose === 'leap') {
    // horizontal, spread-eagled, head towards -x
    bf = (x, y, z) => {
      let d = sdE(x, y, z, 1.15, -0.2, 0, 1.0, 0.45, 0.45);
      d = smin(d, sdC(x, y, z, 0.2, -0.1, 0, 0.8, -0.2, 0, 0.34, 0.4), 0.15);
      for (const [a, b] of [[[0.5, -0.3, 0.22], [-0.45, -0.85, 0.36]], [[0.55, -0.3, -0.22], [-0.05, -1.05, -0.36]], [[1.8, -0.25, 0.22], [2.7, -0.7, 0.4]], [[1.75, -0.3, -0.22], [2.3, -1.05, -0.4]]]) {
        d = smin(d, sdC(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], 0.2, 0.11), 0.09);
        d = smin(d, sdS(x, y, z, b[0], b[1], b[2], 0.14), 0.04);
      }
      return d;
    };
    wf = (x, y, z) => clamp(smooth(-0.75, -0.9, y) + smooth(-0.35, -0.55, y) * smooth(1.4, 0.8, x) + smooth(-0.3, -0.4, x) + smooth(2.55, 2.68, x));
    bounds = [[-0.7, -1.3, -0.65], [2.9, 0.4, 0.65]];
    axis = 'x';
    tail = [[2.0, -0.1, 0], [2.6, 0.2, 0], [3.1, 0.15, 0.1], [3.4, -0.25, 0.15]];
    headPos = [-0.1, 0.1, 0.05];
  } else {
    // dangling: front paws up gripping, hind legs and tail hanging
    bf = (x, y, z) => {
      const ax = Math.abs(x);
      let d = sdE(x, y, z, 0, -1.15, 0, 0.55, 0.95, 0.46);
      d = smin(d, sdC(ax, y, z, 0.3, -0.6, 0, 0.6, 0.5, -0.1, 0.2, 0.13), 0.09);
      d = smin(d, sdC(ax, y, z, 0.3, -1.8, 0.05, 0.62, -2.3, 0.25, 0.25, 0.16), 0.1);
      d = smin(d, sdC(ax, y, z, 0.62, -2.3, 0.25, 0.5, -2.95, 0.3, 0.16, 0.1), 0.06);
      d = smin(d, sdS(ax, y, z, 0.5, -3.0, 0.33, 0.14), 0.04);
      return d;
    };
    wf = (x, y, z) => clamp(smooth(-2.7, -2.85, y) + smooth(0.45, 0.2, Math.hypot(x, (y + 1.0) * 0.5, z - 0.4) - 0.1));
    bounds = [[-0.9, -3.2, -0.7], [0.9, 0.7, 0.75]];
    tail = [[0, -1.9, -0.2], [0.3, -2.5, -0.35], [0.9, -2.8, -0.2], [1.35, -2.5, -0.1]];
    headPos = [0, 0.05, 0.35];
  }
  const body = mesh(surfaceNets(bf, bounds[0], bounds[1], 0.04, colorFn(wf, axis)), furMat(), g);
  addFuzz(body, { count: 3500, length: 0.075, color: '#8a6444', seed: 74 });
  head.position.set(...headPos);
  const tm = mesh(taperTube(tail, (u) => 0.14 - u * 0.05, 40, 10), mcached('catTail', () => std('#4a2e18', { roughness: 0.8 })), g);
  addFuzz(tm, { count: 900, length: 0.09, color: '#8a6444', seed: 75 });
  const bell = mesh(SPH(0.09), metal('#e0b25a', 0.2), g, headPos[0], headPos[1] - 0.62, headPos[2] + 0.36);
  bell.visible = pose === 'sit';
  return {
    g, head, tail: tm,
    set({ lookX = 0, lookY = 0, yowl = 0, yaw = 0, pitch = 0, roll = 0 }) {
      for (const p of eyes) p.rotation.set(-lookY * 0.55, lookX * 0.55, 0);
      head.rotation.set(pitch, yaw, roll);
      mouthHole.visible = yowl > 0.05;
      mouthHole.scale.set(0.7 + yowl * 0.7, 0.3 + yowl * 1.1, 0.5);
    },
  };
}

// ---------- the drone and its mistletoe; arm span about 2 units ----------
function drone() {
  const g = new THREE.Group();
  const white = glossy('#ccd2da', { rough: 0.3 });
  const grey = glossy('#70767e', { rough: 0.35 });
  const dark = glossy('#14161a', { rough: 0.2 });
  const led = mcached('droneLed', () => glow('#3aa8ff', 7));
  mesh(RBOX(0.78, 0.3, 0.9, 0.14), white, g);
  mesh(SPH(1, 24, 16), white, g, 0, 0.12, -0.02, { s: [0.34, 0.14, 0.42] });
  mesh(CYL(0.17, 0.2, 0.2, 24), white, g, 0, -0.04, 0.5, { r: [Math.PI / 2, 0, 0] });
  mesh(TOR(0.13, 0.03, 8, 32), led, g, 0, -0.04, 0.61);
  mesh(SPH(0.12, 24, 16), dark, g, 0, -0.04, 0.58, { s: [1, 1, 0.55] });
  const rotors = [];
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#dfe3e8', roughness: 0.35, transparent: true, opacity: 0.95, depthWrite: false });
  const ghost1 = bladeMat.clone(), ghost2 = bladeMat.clone();
  ghost1.opacity = 0.4;
  ghost2.opacity = 0.18;
  const discMat = new THREE.MeshBasicMaterial({ color: '#d8e4f4', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const bladeGeo = SPH(1, 18, 8);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const x = sx * 0.82, z = sz * 0.6;
    mesh(taperTube([[sx * 0.28, 0.02, sz * 0.25], [sx * 0.55, 0.08, sz * 0.46], [x, 0.04, z]], () => 0.07, 10, 8), white, g);
    mesh(CYL(0.11, 0.12, 0.26, 20), grey, g, x, 0.02, z);
    mesh(SPH(0.07, 12, 10), led, g, x, -0.13, z, { s: [1, 0.7, 1] });
    const rot = group(g, x, 0.2, z);
    mesh(CYL(0.035, 0.035, 0.1, 8), grey, rot, 0, -0.03, 0);
    for (const [m, a] of [[bladeMat, 0], [ghost1, 0.42], [ghost2, 0.85]]) {
      for (const s of [-1, 1]) {
        const b = mesh(bladeGeo, m, null, 0, 0, 0, { s: [0.23, 0.012, 0.062], cast: false, recv: false });
        const arm = group(rot);
        arm.rotation.y = a + (s > 0 ? 0 : Math.PI);
        b.position.x = 0.23;
        b.rotation.x = 0.12;
        arm.add(b);
      }
    }
    mesh(new THREE.CircleGeometry(0.47, 32), discMat, rot, 0, 0, 0, { r: [-Math.PI / 2, 0, 0], cast: false, recv: false });
    rotors.push({ rot, dir: sx * sz, base: rng(sx * 3 + sz + 10)() * 6 });
  }
  const halo = new THREE.Sprite(spriteMat(glowTex(), '#4aa8ff', 1.3, 0.55));
  halo.scale.setScalar(0.9);
  halo.position.set(0, -0.05, 0.75);
  g.add(halo);
  const light = new THREE.PointLight('#4aa0ff', 0, 4, 1.6);
  light.position.set(0, -0.2, 0.9);
  g.add(light);
  // mistletoe on a thread
  const hang = group(g, 0, -0.18, 0.28);
  mesh(CYL(0.01, 0.01, 0.62, 6), std('#d8cfc0'), hang, 0, -0.31, 0, { cast: false });
  const sprig = group(hang, 0, -0.66, 0);
  const leafM = mcached('mistleLeaf', () => glossy('#2e7a2a', { rough: 0.45 }));
  const r = rng(77);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, el = r() * 1.5 - 1.2, L = 0.14 + r() * 0.1;
    const lf = mesh(bladeGeo, leafM, sprig, Math.cos(a) * L * 0.8, el * 0.13 - 0.08, Math.sin(a) * L * 0.8, { s: [0.11, 0.018, 0.048], cast: false });
    lf.rotation.set(r() * 0.8 - 0.4, -a, -0.35 - r() * 0.7);
  }
  for (let i = 0; i < 8; i++) mesh(SPH(0.032, 8, 6), glossy('#f0ead8'), sprig, (r() - 0.5) * 0.22, -0.1 - r() * 0.12, (r() - 0.5) * 0.22);
  const bowM = mcached('mistleBow', () => glossy('#d0245a', { rough: 0.4 }));
  const bow = group(sprig, 0, 0.07, 0.05);
  for (const s of [-1, 1]) {
    mesh(new THREE.ConeGeometry(0.1, 0.24, 12), bowM, bow, s * 0.12, 0, 0, { r: [0, 0, s * Math.PI / 2], s: [1, 1, 0.5], cast: false });
    mesh(RBOX(0.06, 0.24, 0.03, 0.01), bowM, bow, s * 0.05, -0.14, 0.01, { r: [0, 0, s * 0.45], cast: false });
  }
  mesh(SPH(0.05), bowM, bow);
  return {
    g, light,
    // t: spin phase; swingX/Z: pendulum angles
    set(t, swingX = 0, swingZ = 0, spinning = 1) {
      for (const ro of rotors) ro.rot.rotation.y = ro.base + ro.dir * t * 53 * spinning;
      hang.rotation.set(swingZ + Math.sin(t * 6.1) * 0.05, 0, swingX + Math.sin(t * 7.3 + 1) * 0.08);
    },
  };
}

// fly a drone along a function pos(t) with banking and a lagging pendulum
function flyDrone(d, t, pos, { yaw = 0, tiltK = 0.12, swingK = 0.22, lightI = 2 } = {}) {
  const p = pos(t), q = pos(t - 0.09), q2 = pos(t - 0.18);
  const vx = (p[0] - q[0]) / 0.09, vz = (p[2] - q[2]) / 0.09, vx2 = (q[0] - q2[0]) / 0.09;
  d.g.position.set(p[0] + wob(t * 3, 3) * 0.015, p[1] + Math.sin(t * 9) * 0.012 + wob(t * 4, 8) * 0.015, p[2]);
  d.g.rotation.set(clamp(vz * tiltK * 0.3, -0.4, 0.4) + 0.06, yaw, clamp(-vx * tiltK * 0.25, -0.5, 0.5), 'YXZ');
  d.set(t, clamp(vx2 * swingK * 0.25, -0.9, 0.9), clamp(-vz * swingK * 0.15, -0.6, 0.6));
  d.light.intensity = lightI * d.g.scale.x * d.g.scale.x;
  d.light.distance = 6 * d.g.scale.x;
}
