// ===================== food, tableware and hand props =====================
// roast turkey, about 2.2 long, sitting on y = 0, drumsticks towards +x
function turkey(glossyK = 1) {
  const g = new THREE.Group();
  const geo = cached('turkeyGeo', () => {
    const f = (x, y, z) => {
      const az = Math.abs(z);
      // plump body with a double breast
      let d = sdE(x, y, z, 0.18, 0.46, 0, 0.82, 0.5, 0.66);
      d = smin(d, sdE(x, y, az, 0.2, 0.66, 0.2, 0.6, 0.36, 0.36), 0.06);
      d = smax(d, -sdC(x, y, z, -0.45, 1.08, 0, 0.7, 1.08, 0, 0.04), 0.1);
      // two drumsticks reaching out to the left, one on each side
      d = smin(d, sdE(x, y, az, -0.42, 0.33, 0.48, 0.42, 0.29, 0.27), 0.06);
      d = smin(d, sdC(x, y, az, -0.6, 0.31, 0.54, -1.04, 0.3, 0.6, 0.2, 0.09), 0.05);
      d = smin(d, sdC(x, y, az, -1.04, 0.3, 0.6, -1.2, 0.34, 0.57, 0.08, 0.06), 0.03);
      // folded wings on the far end
      d = smin(d, sdC(x, y, az, 0.3, 0.36, 0.62, 0.86, 0.27, 0.56, 0.17, 0.1), 0.035);
      d = smin(d, sdC(x, y, az, 0.86, 0.27, 0.56, 0.62, 0.14, 0.72, 0.09, 0.05), 0.03);
      return smax(d, -y, 0.06);
    };
    const gold = lin('#c25c14'), brown = lin('#862a06'), dark = lin('#3c1004'), pale = lin('#e0922c');
    return surfaceNets(f, [-1.34, -0.05, -0.9], [1.12, 1.14, 0.9], 0.028, (x, y, z) => {
      const n = noise3(x * 3.4, y * 3.4, z * 3.4), n2 = noise3(x * 8, y * 8, z * 8), n3 = noise3(x * 17, y * 17, z * 17);
      let c = mixc(gold, brown, clamp(n * 2.4 - 0.7));
      c = mixc(c, dark, clamp(n2 * 2.6 - 1.55 + smooth(0.4, 0.06, y) + smooth(-0.95, -1.15, x)));
      c = mixc(c, dark, clamp(n3 * 3 - 2.05));
      // blistered, charred blotches where the skin caught
      c = mixc(c, dark, clamp(noise3(x * 5.2 + 3, y * 5.2, z * 5.2 + 11) * 4.2 - 2.15) * smooth(0.25, 0.7, y));
      return mixc(c, pale, clamp(noise3(x * 2.2, y * 2.2, z * 2.2 + 7) * 2.8 - 1.5) * smooth(0.45, 0.9, y));
    });
  });
  const skin = mcached('turkeySkin' + glossyK, () => patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: glossyK > 1 ? 0.3 : 0.46, clearcoat: glossyK > 1 ? 0.85 : 0.45, clearcoatRoughness: 0.2, envMapIntensity: 1.1 }), { bump: 0.055, bumpScale: 13, mottle: 0.42, mottleScale: 5.5, rim: 0.5, rimBase: 0.05 }));
  mesh(geo, skin, g);
  const bone = mcached('bone', () => std('#e8d8bc', { roughness: 0.5 }));
  for (const s of [-1, 1]) {
    mesh(CAP(0.04, 0.08, 4, 8), bone, g, -1.24, 0.36, s * 0.565, { r: [0, 0, 1.25] });
    mesh(SPH(0.055, 10, 8), bone, g, -1.3, 0.385, s * 0.565, { s: [0.9, 1.1, 1] });
  }
  return g;
}

// garnish: leaves, cranberries and orange slices around radius rx x rz
function garnish(parent, rx, rz, y, seed = 3, n = 26) {
  const r = rng(seed);
  const leaf = leafMat();
  const ms = [], cs = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.2;
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(Math.cos(a) * 0.8 + (r() - 0.5), 0.15 + r() * 0.3, Math.sin(a) * 0.8 + (r() - 0.5)).normalize());
    ms.push(new THREE.Matrix4().compose(V3(Math.cos(a) * rx, y, Math.sin(a) * rz), q, V3(0.42, 0.4, 0.42)));
    cs.push(new THREE.Color(['#3f8a2a', '#2f6a22', '#6a9a30'][i % 3]));
  }
  parent.add(instanced(frondGeo('fern'), leaf, ms, cs));
  const bm = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    bm.push(mtx(Math.cos(a) * rx * (0.86 + r() * 0.2), y + 0.07 + r() * 0.06, Math.sin(a) * rz * (0.86 + r() * 0.2)));
  }
  parent.add(instanced(SPH(0.065, 10, 8), mcached('berry', () => glossy('#b0101c', { rough: 0.22 })), bm));
  const orange = mcached('orange', () => glossy('#e8860c', { rough: 0.4 }));
  const pith = mcached('pith', () => std('#f6d48a', { roughness: 0.5 }));
  for (let i = 0; i < 5; i++) {
    const a = 0.7 + i * 1.27;
    const o = group(parent, Math.cos(a) * rx * 0.92, y + 0.1, Math.sin(a) * rz * 0.92);
    o.rotation.set(-1.0 + r() * 0.4, -a, 0);
    mesh(CYL(0.16, 0.16, 0.05, 18), orange, o, 0, 0, 0, { r: [Math.PI / 2, 0, 0] });
    mesh(CYL(0.13, 0.13, 0.056, 18), pith, o, 0, 0, 0, { r: [Math.PI / 2, 0, 0] });
  }
}

// oval wooden serving platter with the bird and garnish
function turkeyPlatter({ glossyK = 1, wood = true } = {}) {
  const g = new THREE.Group();
  const tray = mcached('platter' + wood, () => wood ? glossy('#6a2c10', { rough: 0.3, map: woodTex('#9a4a1c', false) }) : metal('#d8d8dc', 0.22));
  const t = group(g);
  t.scale.set(1.45, 1, 0.95);
  mesh(CYL(1.0, 0.9, 0.1, 48), tray, t, 0, -0.05, 0);
  mesh(TOR(0.99, 0.07, 10, 64), tray, t, 0, 0.0, 0, { r: [Math.PI / 2, 0, 0] });
  const bird = turkey(glossyK);
  bird.scale.setScalar(0.98);
  g.add(bird);
  garnish(g, 1.2, 0.74, 0.04, 5);
  return { g, bird };
}

// chafing dish: a steel pan on a wire stand with a blue sterno flame underneath
function chafer(parent, x, y, z, { w = 1.7, fill = '#7a3a18', lid = false, seed = 1 } = {}) {
  const g = group(parent, x, y, z);
  const steel = mcached('steel', () => metal('#c8c4bc', 0.24, { env: 1.5 }));
  const wire = mcached('wireSteel', () => metal('#a8a49c', 0.34));
  mesh(RBOX(w, 0.3, 1.0, 0.1), steel, g, 0, 0.82, 0);
  mesh(RBOX(w * 1.08, 0.07, 1.1, 0.03), steel, g, 0, 0.98, 0);
  const r = rng(seed);
  const food = mcached('chafFood' + fill, () => patch(new THREE.MeshPhysicalMaterial({ color: fill, roughness: 0.35, clearcoat: 0.6 }), { bump: 0.08, bumpScale: 9, mottle: 0.3, mottleScale: 7, rim: 0.3 }));
  for (let i = 0; i < 18; i++) mesh(SPH(0.13 + r() * 0.08, 12, 10), food, g, (r() - 0.5) * (w - 0.35), 1.0 + r() * 0.07, (r() - 0.5) * 0.6, { s: [1, 0.78, 1] });
  for (const sx of [-1, 1]) {
    mesh(curveTube([[sx * w * 0.5, 0.74, 0.48], [sx * w * 0.52, 0.3, 0.52], [sx * w * 0.56, 0.0, 0.56]], 0.035, 16, 6), wire, g);
    mesh(curveTube([[sx * w * 0.5, 0.74, -0.48], [sx * w * 0.52, 0.3, -0.52], [sx * w * 0.56, 0.0, -0.56]], 0.035, 16, 6), wire, g);
    mesh(TOR(0.12, 0.028, 8, 20, Math.PI), wire, g, sx * (w * 0.54 + 0.02), 0.92, 0, { r: [0, Math.PI / 2, 0] });
  }
  mesh(curveTube([[-w * 0.56, 0.04, 0.56], [0, 0.04, 0.56], [w * 0.56, 0.04, 0.56]], 0.028, 12, 6), wire, g);
  mesh(CYL(0.24, 0.26, 0.2, 20), steel, g, 0, 0.12, 0.1);
  if (lid) {
    mesh(new THREE.SphereGeometry(0.5, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), steel, g, 0, 0.98, 0, { s: [w * 1.0, 0.8, 1.05] });
    mesh(CYL(0.05, 0.05, 0.5, 8), steel, g, 0, 1.44, 0, { r: [0, 0, Math.PI / 2] });
  }
  const flameList = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(bulbGeo(), bulbMatFor('#2f7bff', 7));
    m.scale.set(0.1, 0.22, 0.1);
    m.position.set((i - 1) * 0.1, 0.32, 0.14);
    g.add(m);
    flameList.push(m);
  }
  const h = haloSprite('#3a7aff', 0.9, 1.2, 0.5);
  h.position.set(0, 0.34, 0.3);
  g.add(h);
  return {
    g,
    tick(t) { flameList.forEach((m, i) => { m.scale.y = 0.2 + 0.07 * wob(t * 11, seed + i); m.position.x = (i - 1) * 0.1 + 0.015 * wob(t * 9, i); }); },
  };
}

function plateGeo() {
  return cached('plateGeo', () => new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.4, 0.03], [0.55, 0.09], [0.56, 0.11], [0.53, 0.115], [0.38, 0.055], [0, 0.05]].map((p) => new THREE.Vector2(...p)), 48));
}
const china = () => mcached('china', () => glossy('#d8d4cc', { rough: 0.2, env: 0.8 }));
function plate(parent, x, y, z, s = 1) {
  const m = mesh(plateGeo(), china(), parent, x, y, z);
  m.scale.setScalar(s);
  return m;
}
function plateStack(parent, x, y, z, n = 7, s = 1) {
  const g = group(parent, x, y, z, s);
  for (let i = 0; i < n; i++) plate(g, Math.sin(i * 7) * 0.012, i * 0.075, Math.cos(i * 5) * 0.012);
  return g;
}
function dish(parent, x, y, z, w, h, d, color) {
  const g = group(parent, x, y, z);
  const m = mcached('dish' + color, () => glossy(color, { rough: 0.25 }));
  mesh(RBOX(w, h * 0.35, d, 0.08), m, g, 0, h * 0.18, 0);
  for (const s of [-1, 1]) {
    mesh(RBOX(w, h, 0.09, 0.04), m, g, 0, h / 2, (s * d) / 2);
    mesh(RBOX(0.09, h, d, 0.04), m, g, (s * w) / 2, h / 2, 0);
    mesh(TOR(0.12, 0.035, 8, 18, Math.PI), m, g, s * (w / 2 + 0.03), h * 0.75, 0, { r: [Math.PI / 2, 0, -s * Math.PI / 2] });
  }
  return g;
}
// heaps of instanced food inside a dish
function heap(parent, geo, mat, n, w, h, d, seed, scale = [1, 1, 1], colors) {
  const r = rng(seed);
  const ms = [], cs = [];
  for (let i = 0; i < n; i++) {
    const u = (r() - 0.5), v = (r() - 0.5);
    ms.push(mtx(u * w, r() * h * (1 - 2 * Math.max(Math.abs(u), Math.abs(v)) * 0.7), v * d, r() * 6, r() * 6, r() * 6, scale[0] * (0.8 + r() * 0.5), scale[1] * (0.8 + r() * 0.5), scale[2] * (0.8 + r() * 0.5)));
    if (colors) cs.push(new THREE.Color(colors[(r() * colors.length) | 0]));
  }
  const im = instanced(geo, mat, ms, colors ? cs : null);
  parent.add(im);
  return im;
}
const foodMat = (rough = 0.4) => mcached('food' + rough, () => patch(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: rough, clearcoat: 0.5, clearcoatRoughness: 0.25 }), { rim: 0.3, mottle: 0.15, mottleScale: 8 }));

function greenBeans(parent, x, y, z) {
  const g = dish(parent, x, y, z, 1.45, 0.2, 0.8, '#d8d0c4');
  heap(g, CAP(0.035, 0.42, 4, 8), foodMat(0.35), 110, 1.15, 0.26, 0.58, 21, [1, 1, 1], ['#4a8a1e', '#5a9a28', '#3a741a']).position.y = 0.14;
  return g;
}
function cranberries(parent, x, y, z) {
  const g = dish(parent, x, y, z, 1.45, 0.24, 0.8, '#e0dcd4');
  heap(g, SPH(0.06, 10, 8), foodMat(0.18), 170, 1.2, 0.2, 0.6, 22, [1, 1, 1], ['#b0101e', '#8a0a18', '#c81c28']).position.y = 0.14;
  return g;
}
function cornbread(parent, x, y, z) {
  const g = group(parent, x, y, z);
  mesh(RBOX(1.25, 0.08, 0.9, 0.03), china(), g, 0, 0.04, 0);
  const m = mcached('cornbread', () => patch(new THREE.MeshStandardMaterial({ color: '#d8921e', roughness: 0.75 }), { bump: 0.07, bumpScale: 14, mottle: 0.28, mottleScale: 9, rim: 0.4 }));
  const r = rng(23);
  for (let layer = 0; layer < 3; layer++) {
    const nx = 3 - layer, nz = layer < 2 ? 2 : 1;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) mesh(RBOX(0.34, 0.24, 0.32, 0.05), m, g, (i - (nx - 1) / 2) * 0.36 + (r() - 0.5) * 0.03, 0.2 + layer * 0.24, (k - (nz - 1) / 2) * 0.34, { r: [0, (r() - 0.5) * 0.22, 0] });
  }
  return g;
}
function macCheese(parent, x, y, z) {
  const g = group(parent, x, y, z);
  mesh(new THREE.LatheGeometry([[0, 0], [0.5, 0.02], [0.72, 0.34], [0.75, 0.38], [0.69, 0.38], [0.5, 0.1], [0, 0.08]].map((p) => new THREE.Vector2(...p)), 40), china(), g);
  heap(g, TOR(0.07, 0.035, 8, 14, Math.PI * 1.2), foodMat(0.3), 190, 1.1, 0.24, 1.1, 24, [1, 1, 1], ['#e8a81c', '#f2bc30', '#d89414']).position.y = 0.3;
  return g;
}
function cutleryCaddy(parent, x, y, z) {
  const g = group(parent, x, y, z);
  const steel = mcached('steel', () => metal('#c8c4bc', 0.24, { env: 1.5 }));
  mesh(CYL(0.36, 0.32, 0.55, 32, true), mcached('caddy', () => new THREE.MeshStandardMaterial({ color: '#b8b4ac', metalness: 1, roughness: 0.3, side: THREE.DoubleSide })), g, 0, 0.28, 0);
  for (const h of [0.02, 0.28, 0.55]) mesh(TOR(0.35, 0.03, 8, 36), steel, g, 0, h, 0, { r: [Math.PI / 2, 0, 0] });
  const r = rng(25);
  for (let i = 0; i < 9; i++) {
    const u = utensil(['fork', 'spoon', 'knife'][i % 3]);
    u.position.set((r() - 0.5) * 0.4, 0.62, (r() - 0.5) * 0.4);
    u.rotation.set((r() - 0.5) * 0.35, r() * 3, (r() - 0.5) * 0.45);
    u.scale.setScalar(0.62);
    g.add(u);
  }
  return g;
}
// utensil, handle at the bottom, length about 1.2
function utensil(kind) {
  const g = new THREE.Group();
  const steel = mcached('steel', () => metal('#c8c4bc', 0.24, { env: 1.5 }));
  mesh(RBOX(0.1, 0.7, 0.05, 0.025), steel, g, 0, -0.1, 0);
  if (kind === 'fork') {
    mesh(RBOX(0.22, 0.16, 0.045, 0.02), steel, g, 0, 0.3, 0);
    for (let i = -1; i <= 1; i++) mesh(CAP(0.022, 0.24, 3, 8), steel, g, i * 0.08, 0.48, 0);
  } else if (kind === 'knife') {
    mesh(taperTube([[0, 0.24, 0], [0.04, 0.55, 0], [0.02, 0.86, 0]], (u) => 0.075 * (1 - u * u * 0.7), 14, 8), steel, g, 0, 0, 0, { s: [1, 1, 0.25] });
  } else if (kind === 'spoon') {
    mesh(SPH(0.15, 20, 14), steel, g, 0, 0.44, 0, { s: [0.85, 1.2, 0.25] });
  } else if (kind === 'ladle') {
    mesh(CYL(0.035, 0.035, 0.9, 8), steel, g, 0, 0.5, 0);
    mesh(new THREE.SphereGeometry(0.26, 24, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), mcached('ladleCup', () => new THREE.MeshStandardMaterial({ color: '#d0ccc4', metalness: 1, roughness: 0.2, side: THREE.DoubleSide })), g, 0, 1.12, 0);
  } else if (kind === 'tongs') {
    for (const s of [-1, 1]) mesh(curveTube([[0, -0.45, 0], [s * 0.14, 0.2, 0], [s * 0.1, 0.62, 0], [s * 0.04, 0.78, 0]], 0.035, 20, 8), steel, g);
  }
  return g;
}
function broccoli(seed = 1, white = false) {
  const g = new THREE.Group();
  const r = rng(seed);
  const head = mcached('floret' + white, () => patch(new THREE.MeshStandardMaterial({ color: white ? '#e0d8b8' : '#3a7a1c', roughness: 0.8 }), { bump: 0.15, bumpScale: 14, mottle: 0.2, mottleScale: 10, rim: 0.5 }));
  const stem = mcached('floretStem' + white, () => std(white ? '#c8c090' : '#7aa040', { roughness: 0.7 }));
  mesh(CYL(0.07, 0.1, 0.32, 10), stem, g, 0, -0.1, 0);
  for (let i = 0; i < 9; i++) mesh(SPH(0.12 + r() * 0.05, 12, 10), head, g, (r() - 0.5) * 0.26, 0.1 + r() * 0.14, (r() - 0.5) * 0.26);
  return g;
}
// lumpy orange chunk (the food that lands on the woman's plate)
function sweetPotato(seed) {
  const m = new THREE.Mesh(
    cached('yamGeo' + (seed % 3), () => surfaceNets((x, y, z) => sdE(x, y, z, 0, 0, 0, 0.2, 0.16, 0.18) + (noise3(x * 9 + seed, y * 9, z * 9) - 0.5) * 0.07, [-0.3, -0.26, -0.28], [0.3, 0.26, 0.28], 0.028)),
    mcached('yam', () => glossy('#e87a10', { rough: 0.35 })));
  m.castShadow = true;
  return m;
}

// compact camera held by Auntie; about 1.2 wide, lens towards +z
function compactCamera() {
  const g = new THREE.Group();
  const silver = mcached('camSilver', () => metal('#d4d0c8', 0.28, { env: 1.5 }));
  const black = mcached('camBlack', () => glossy('#151212', { rough: 0.42 }));
  mesh(RBOX(1.2, 0.66, 0.34, 0.09), black, g, 0, -0.04, 0);
  mesh(RBOX(1.22, 0.2, 0.36, 0.07), silver, g, 0, 0.28, 0);
  mesh(CYL(0.1, 0.1, 0.12, 20), silver, g, -0.34, 0.4, 0);
  mesh(RBOX(0.24, 0.12, 0.1, 0.03), silver, g, 0.28, 0.42, 0);
  mesh(RBOX(0.17, 0.09, 0.05, 0.02), mcached('flashGlass', () => glossy('#e8ecf4', { rough: 0.1 })), g, -0.4, 0.14, 0.18);
  mesh(CYL(0.31, 0.34, 0.2, 36), silver, g, 0.08, -0.06, 0.24, { r: [Math.PI / 2, 0, 0] });
  mesh(TOR(0.24, 0.045, 10, 40), silver, g, 0.08, -0.06, 0.35);
  mesh(SPH(0.2, 28, 20), mcached('lensGlass', () => glossy('#c8701c', { rough: 0.05, metal: 0.6, env: 2 })), g, 0.08, -0.06, 0.3, { s: [1, 1, 0.45] });
  mesh(SPH(0.085, 20, 14), black, g, 0.08, -0.06, 0.375, { s: [1, 1, 0.4] });
  return g;
}
// grey twin-stick drone remote
function remoteControl() {
  const g = new THREE.Group();
  const grey = mcached('remoteGrey', () => glossy('#a8acb0', { rough: 0.45 }));
  const dark = mcached('remoteDark', () => glossy('#24262a', { rough: 0.35 }));
  mesh(RBOX(1.25, 0.66, 0.24, 0.12), grey, g);
  for (const s of [-1, 1]) {
    mesh(CAP(0.17, 0.3, 6, 14), grey, g, s * 0.58, -0.2, -0.02, { r: [0, 0, s * 0.5] });
    mesh(CYL(0.15, 0.17, 0.08, 20), dark, g, s * 0.32, 0.06, 0.14, { r: [Math.PI / 2, 0, 0] });
    mesh(CYL(0.035, 0.035, 0.2, 8), dark, g, s * 0.32, 0.06, 0.22, { r: [Math.PI / 2, 0, 0] });
    mesh(SPH(0.07, 12, 10), dark, g, s * 0.32, 0.06, 0.33);
    mesh(CYL(0.025, 0.025, 0.4, 6), dark, g, s * 0.4, 0.46, -0.05, { r: [0, 0, -s * 0.35] });
  }
  mesh(RBOX(0.26, 0.14, 0.03, 0.02), mcached('remoteScreen', () => glow('#58c0ff', 1.6)), g, 0, 0.17, 0.125);
  mesh(CYL(0.035, 0.035, 0.04, 10), mcached('remoteRed', () => glossy('#d02020')), g, 0, -0.1, 0.13, { r: [Math.PI / 2, 0, 0] });
  return g;
}
// printed paper of the fan: black lacework over deep red, u runs across the ribs, v from hub to rim
function fanTex() {
  return cached('fanTex', () => {
    const [c, x] = canvas(1024, 384);
    x.fillStyle = '#9a0e16';
    x.fillRect(0, 0, 1024, 384);
    const r = rng(612);
    for (let i = 0; i < 150; i++) {
      const cx = r() * 1024, cy = 30 + r() * 300, s = 9 + r() * 17;
      x.fillStyle = r() > 0.35 ? '#2a0406' : '#e04a34';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + i;
        x.beginPath(); x.ellipse(cx + Math.cos(a) * s * 0.7, cy + Math.sin(a) * s * 0.7, s * 0.55, s * 0.3, a, 0, 7); x.fill();
      }
      x.fillStyle = '#d8a040';
      x.beginPath(); x.arc(cx, cy, s * 0.22, 0, 7); x.fill();
    }
    x.fillStyle = '#1c0305';
    x.fillRect(0, 0, 1024, 38); // scalloped outer border (canvas top = rim)
    x.fillRect(0, 352, 1024, 32);
    for (let i = 0; i < 32; i++) { x.beginPath(); x.arc(i * 32 + 16, 38, 15, 0, 7); x.fill(); }
    for (let i = 0; i <= 14; i++) x.fillRect((i / 14) * 1024 - 3, 0, 6, 384);
    return toTex(c, { wrap: false });
  });
}
// folding fan, pivot at the origin, spread upwards
function foldingFan() {
  const g = new THREE.Group();
  const paper = mcached('fanPaper', () => patch(new THREE.MeshPhysicalMaterial({ map: fanTex(), roughness: 0.34, clearcoat: 0.6, side: THREE.DoubleSide }), { rim: 0.7 }));
  const n = 14, a0 = -1.15, a1 = 1.15, R = 1.6, r0 = 0.5;
  const pos = [], idx = [], uvs = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = lerp(a0, a1, i / (n * 2));
    const z = (i % 2) * 0.09;
    pos.push(Math.sin(a) * r0, Math.cos(a) * r0, z * 0.4, Math.sin(a) * R, Math.cos(a) * R, z);
    uvs.push(i / (n * 2), 0, i / (n * 2), 1);
    if (i < n * 2) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  mesh(flat, paper, g);
  const stick = mcached('fanStick', () => glossy('#5a0a10', { rough: 0.3 }));
  for (let i = 0; i <= n; i += 2) {
    const a = lerp(a0, a1, i / n);
    mesh(RBOX(0.045, R, 0.025, 0.01), stick, g, Math.sin(a) * R * 0.5, Math.cos(a) * R * 0.5, -0.02, { r: [0, 0, -a] });
  }
  mesh(SPH(0.07), mcached('capGold', () => metal('#e0bc60', 0.3)), g);
  return g;
}
function smartphone() {
  const g = new THREE.Group();
  mesh(RBOX(0.56, 1.05, 0.09, 0.06), mcached('phoneBody', () => glossy('#c8206a', { rough: 0.3 })), g);
  mesh(RBOX(0.48, 0.92, 0.02, 0.02), mcached('phoneScreen', () => glow('#9ac0ff', 1.1)), g, 0, 0, -0.05);
  return g;
}
// basketball of radius r
function basketball(r = 0.5) {
  const m = new THREE.Mesh(SPH(r, 40, 28), mcached('bball', () => patch(new THREE.MeshStandardMaterial({ map: basketballTex(), roughness: 0.7 }), { bump: 0.03, bumpScale: 38, rim: 0.7 })));
  m.castShadow = m.receiveShadow = true;
  return m;
}
