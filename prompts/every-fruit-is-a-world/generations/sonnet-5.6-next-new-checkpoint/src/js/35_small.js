// ---------------------------------------------------------------- FIG (reef), PASSION FRUIT (lagoon), LIME (tea terraces)
const roundOutline = (R, w = 0.01, k = 5) => (a) => [Math.cos(a) * R * (1 + w * Math.sin(k * a)), Math.sin(a) * R * (1 + w * Math.cos(3 * a))];
const rimLip = (outline, height, mat, n = 220) => new THREE.Mesh(gridSurface(n, 3, (u, v) => { const [ox, oz] = outline(u * TAU); return V3(ox, lerp(height(ox, oz), -0.05, v), oz); }, { closedU: true, flip: true }), mat);

// ---------- fig: Ficus carica, an inside-out cluster of tiny flowers
const FIG = { R: 25, H: 29 };
const figOutline = roundOutline(FIG.R, 0.018, 3);
function figHeight(x, z) {
  const r = Math.hypot(x, z) / FIG.R;
  let h = -2.8 + 1.5 * fbm2(x * 0.14, z * 0.14, 3) + 0.4 * noise2(x * 0.8, z * 0.8) + 1.4 * smooth(0.35, 0.05, r) * -1;
  h = lerp(h, 2.2 + 0.4 * noise2(x * 0.7, z * 0.7), smooth(0.66, 0.76, r + 0.04 * noise2(x * 0.3, z * 0.3)));
  return lerp(h, 0, smooth(0.94, 0.999, r));
}
function buildFigHalf() {
  const face = new THREE.Mesh(faceGeom(figOutline, figHeight, 110, 300), makeMaterial({
    name: 'figFlesh',
    surface: `
      vec3 p = vObj; float r = length(p.xz)/${FIG.R.toFixed(1)};
      vec3 c = voronoi3(p*1.6);
      vec3 col = mix(vec3(0.55,0.015,0.07), vec3(0.88,0.15,0.17), smoothstep(0.2,0.7,fbm(p*0.2)));
      col = mix(col, vec3(0.92,0.62,0.18), smoothstep(0.3,0.12,c.x)*step(0.6,c.z));
      col = mix(col, vec3(0.95,0.78,0.62), smoothstep(0.66,0.75,r));
      col = mix(col, vec3(0.55,0.62,0.18), smoothstep(0.84,0.9,r));
      col = mix(col, vec3(0.11,0.012,0.07), smoothstep(0.93,0.97,r));
      s.albedo = col; s.rough = 0.4; s.coat = 0.6; s.coatRough = 0.1;
      s.N = bumpNormal(s.Ng, vWPos, c.x*0.25 + vnoise(p*4.0)*0.06, 1.0); s.coatN = s.N;
      s.trans = 0.5; s.transColor = col*1.4; s.wrap = 0.35;
    `,
  }));
  const skin = pbr({ color: '#4a0e3a', rough: 0.45, coat: 0.4, surface: 'float f = fbm(vObj*0.2); s.albedo = mix(vec3(0.07,0.004,0.045), vec3(0.20,0.08,0.015), smoothstep(0.45,0.75,f)); s.albedo = mix(s.albedo, vec3(0.45,0.3,0.12), smoothstep(0.13,0.04,voronoi3(vObj*0.9).x)); s.N = bumpNormal(s.Ng, vWPos, vnoise(vec3(vObj.x*1.4, vObj.y*0.15, vObj.z*1.4))*0.3, 1.0);' });
  const shell = [
    new THREE.Mesh(skinGeom(figOutline, FIG.H, { noise: 0.025, seed: 31, bulge: 0.75 }), skin),
    rimLip(figOutline, figHeight, skin),
  ];
  const world = new THREE.Group(), r = rng(717), fx = { updaters: [] };
  const inReef = (x, z) => Math.hypot(x, z) < FIG.R * 0.66;
  // corals grown from the florets
  const coral = [0, 1, 2].map((seed) => {
    const q = rng(seed + 3), parts = [];
    const branch = (p, dir, len, rad, depth) => {
      const end = p.clone().addScaledVector(dir, len);
      parts.push(paint(tubeGeom([p, p.clone().lerp(end, 0.5).add(V3(q.range(-0.06, 0.06), 0, q.range(-0.06, 0.06))), end], (t) => rad * (1 - 0.35 * t), 5), WHITE, [0.45, 0.5, 0.3, TINTED]));
      parts.push(paint(xform(sphereG(rad * 0.8, 6, 5), { p: [end.x, end.y, end.z] }), WHITE, [0.4, 0.6, 0.4, TINTED]));
      if (depth > 0) for (let i = 0; i < 2; i++) branch(end, dir.clone().add(V3(q.range(-0.8, 0.8), q.range(0.1, 0.6), q.range(-0.8, 0.8))).normalize(), len * 0.75, rad * 0.72, depth - 1);
    };
    for (let i = 0; i < 4; i++) branch(V3(q.range(-0.2, 0.2), 0, q.range(-0.2, 0.2)), V3(q.range(-0.5, 0.5), 1, q.range(-0.5, 0.5)).normalize(), 0.42, 0.11, 2);
    return merged(parts);
  });
  const cl = [[], [], []];
  for (const [x, z] of poisson(r, -17, -17, 17, 17, 1.5, inReef)) cl[r.int(0, 2)].push({ p: V3(x, figHeight(x, z) - 0.1, z), r: [0, r.range(0, 6), 0], s: r.range(0.8, 1.7), tint: C3(r.pick(['#ff3d6e', '#ff7a2f', '#ffd23a', '#c83aa0', '#ff5a4a', '#ffb0a0'])), ph: r.range(0, 6) });
  const cm = propMaterial({ grain: 9, name: 'coral' });
  coral.forEach((g, i) => world.add(instanced(g, cm, cl[i], { attrs: TINT_ATTR })));
  const seeds = [];
  for (let i = 0; i < 520; i++) { const a = r.range(0, TAU), rr = Math.sqrt(r()) * 17; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; seeds.push({ p: V3(x, figHeight(x, z) + 0.15, z), r: [r.range(-1, 1), r.range(0, 6), r.range(-1, 1)], s: [0.55, 0.42, 0.45] }); }
  world.add(instanced(sphereG(1, 8, 6), pbr({ color: '#e8b13a', rough: 0.3, coat: 0.8 }), seeds));
  // the lagoon fills only the fig's central cavity, so the pink floret flesh stays visible around it
  const LAGOON = -2.35;
  // schools of tiny fish
  const fish = merged([
    paint(xform(sphereG(0.28, 10, 8), { s: [1.6, 0.8, 0.45] }), WHITE, [0.3, 0.3, 0.6, TINTED]),
    paint(xform(new THREE.ConeGeometry(0.22, 0.35, 4), { p: [-0.55, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.25] }), WHITE, [0.4, 0.6, 0.3, TINTED]),
    paint(xform(sphereG(0.05, 6, 5), { p: [0.3, 0.05, 0.1] }), C3('#101010'), [0.2, 0, 1, 0]),
  ]);
  const schools = [];
  for (let k = 0; k < 5; k++) {
    const c = V3(r.range(-3, 3), LAGOON - r.range(0.35, 0.9), r.range(-3, 3)), rad = r.range(2, 5), col = C3(['#ffd21c', '#0aa8ff', '#ffffff', '#ff7a12', '#23d6a0'][k]);
    for (let i = 0; i < 11; i++) schools.push({ c: c.clone().add(V3(r.range(-0.8, 0.8), r.range(-0.3, 0.3), r.range(-0.8, 0.8))), rx: rad, rz: rad * 0.75, a0: k * 1.3 + i * 0.1 + r.range(-0.05, 0.05), w: 1.8 / rad * (k % 2 ? 1 : -1), bob: 0.15, phase: r.range(0, 6), s: r.range(0.7, 1.0), col });
  }
  const fl = new Flock(fish, propMaterial({ grain: 12, name: 'fish' }), schools);
  const tint = fl.mesh.geometry.attributes.itint; schools.forEach((s, i) => tint.setXYZ(i, s.col.r, s.col.g, s.col.b));
  world.add(fl.mesh); fx.updaters.push(fl);
  const sea = faceGeom((a) => [Math.cos(a) * FIG.R * 0.48, Math.sin(a) * FIG.R * 0.48], () => LAGOON, 60, 200);
  addWaterAttrs(sea, (x, y, z) => smooth(0.5, 0.0, LAGOON - figHeight(x, z)) * 0.6, (x, y, z) => Math.max(0.05, LAGOON - figHeight(x, z)));
  const wm = new THREE.Mesh(sea, waterMaterial({ name: 'reefSea', deep: '#0a6a8a', scatter: '#48e0d0', absorb: [0.18, 0.04, 0.03], depth: 4.0, waveAmp: 0.35 }));
  wm.layers.set(1); world.add(wm);
  return { face, shell, world, fx, R: FIG.R, H: FIG.H, height: figHeight };
}

// ---------- passion fruit: honey-gold pulp and black seeds
const PASS = { R: 27, H: 27 };
const passOutline = roundOutline(PASS.R, 0.01, 4);
function passHeight(x, z) {
  const r = Math.hypot(x, z) / PASS.R;
  let h = -2.4 + 1.0 * fbm2(x * 0.2, z * 0.2, 3);
  h = lerp(h, 2.4 + 0.25 * noise2(x * 0.8, z * 0.8), smooth(0.72, 0.8, r + 0.03 * noise2(x * 0.4, z * 0.4)));
  return lerp(h, 0, smooth(0.95, 0.999, r));
}
function buildPassionHalf() {
  const face = new THREE.Mesh(faceGeom(passOutline, passHeight, 100, 300), makeMaterial({
    name: 'passFlesh',
    surface: `
      vec3 p = vObj; float r = length(p.xz)/${PASS.R.toFixed(1)};
      vec3 col = mix(vec3(0.85,0.38,0.0), vec3(1.0,0.66,0.04), fbm(p*0.3));
      float pith = smoothstep(0.73,0.8,r + (vnoise(p*1.3)-0.5)*0.03);
      vec3 white = mix(vec3(0.92,0.86,0.62), vec3(0.96,0.93,0.82), fbm(p*0.6));
      white = mix(white, vec3(0.72,0.28,0.35), smoothstep(0.88,0.93,r));
      col = mix(col, white, pith);
      col = mix(col, vec3(0.14,0.008,0.07), smoothstep(0.93,0.97,r));
      s.albedo = col; s.rough = mix(0.2, 0.6, pith); s.coat = 1.0 - 0.7*pith; s.coatRough = 0.05;
      s.N = bumpNormal(s.Ng, vWPos, voronoi3(p*2.0).x*0.1, 1.0); s.coatN = s.N;
      s.trans = 0.4*(1.0-pith); s.transColor = col*1.4;
    `,
  }));
  const skin = pbr({ color: '#5a1244', rough: 0.35, coat: 0.7, surface: 'float f = fbm(vObj*0.15); s.albedo = mix(vec3(0.06,0.003,0.045), vec3(0.22,0.02,0.10), smoothstep(0.35,0.7,f)); s.albedo = mix(s.albedo, vec3(0.45,0.3,0.28), smoothstep(0.11,0.04,voronoi3(vObj*0.8).x)*0.7); s.N = bumpNormal(s.Ng, vWPos, fbm(vObj*0.35)*0.7, 1.0); s.coatN = s.N;' });
  const shell = [new THREE.Mesh(skinGeom(passOutline, PASS.H, { noise: 0.012, seed: 41 }), skin), rimLip(passOutline, passHeight, skin)];
  const world = new THREE.Group(), r = rng(818), fx = { updaters: [] };
  const seeds = poisson(r, -20, -20, 20, 20, 3.9, (x, z) => Math.hypot(x, z) < PASS.R * 0.68).map(([x, z]) => ({ x, z, len: r.range(3.4, 4.4) }));
  world.add(instanced(kiwiSeedGeom(), pbr({ color: '#0c0804', rough: 0.25, coat: 1, surface: 'vec3 v = voronoi3(vObj*14.0); s.N = bumpNormal(s.Ng, vWPos, v.x*0.05, 1.0);' }), seeds.map((s) => ({ p: V3(s.x, 0.15, s.z), r: [r.range(-0.4, 0.4), r.range(0, 6), r.range(-0.5, 0.5)], s: s.len }))));
  const sacs = [];
  for (const s of seeds) for (let i = 0; i < 4; i++) sacs.push({ p: V3(s.x + r.range(-1.6, 1.6), r.range(-1.1, -0.3), s.z + r.range(-1.6, 1.6)), r: [r.range(-1, 1), r.range(0, 6), r.range(-1, 1)], s: [r.range(0.9, 1.5), r.range(0.6, 0.9), r.range(0.7, 1.0)] });
  world.add(instanced(sphereG(1, 12, 10), pbr({ color: '#ffb000', rough: 0.1, coat: 1, trans: 0.9, transColor: '#ffc21a' }), sacs));
  const lag = faceGeom((a) => [Math.cos(a) * PASS.R * 0.775, Math.sin(a) * PASS.R * 0.775], () => 0.25, 60, 200);
  addWaterAttrs(lag, (x, y, z) => { let f = 0; for (const s of seeds) { const d = Math.hypot(s.x - x, s.z - z); if (d < 3) f = Math.max(f, 0.5 * Math.exp(-(((d - s.len * 0.42) / 0.35) ** 2))); } return f; }, (x, y, z) => Math.max(0.1, 0.25 - passHeight(x, z)));
  const wm = new THREE.Mesh(lag, waterMaterial({ name: 'honey', deep: '#a34a00', scatter: '#ffc21a', absorb: [0.02, 0.16, 0.9], depth: 2.5, waveAmp: 0.7, skyTint: [1.2, 1.0, 0.8], mirror: 0.05 }));
  wm.layers.set(1); world.add(wm);
  const boats = [];
  const bg = ['#e8362a', '#0a7fd1', '#12a06a'].map((c, i) => boatGeom(['#7a3414', '#5a2a10', '#8a4a1a'][i], c));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, rr = r.range(5, 15);
    const path = Array.from({ length: 10 }, (_, k) => V3(Math.cos(a + k * 0.09) * rr, 0.25, Math.sin(a + k * 0.09) * rr));
    boats.push({ path, speed: r.range(0.8, 1.4), phase: r.range(0, 6), tint: WHITE, s: r.range(0.9, 1.15), k: i % 3 });
  }
  for (let k = 0; k < 3; k++) {
    const w = new Walkers(bg[k], propMaterial({ grain: 8, name: 'lagBoat' + k, vertexPars: 'attribute float ispeed;', side: THREE.DoubleSide }), boats.filter((b) => b.k === k));
    world.add(w.mesh); fx.updaters.push(w);
  }
  return { face, shell, world, fx, R: PASS.R, H: PASS.H, height: passHeight };
}

// ---------- lime: jade terraces with tea pickers
const LIME = { R: 26, H: 26, n: 10 };
const limeOutline = roundOutline(LIME.R, 0.007, 6);
const limeSeg = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); return angDist(a * LIME.n, 0) / LIME.n * r; };
function limeHeight(x, z) {
  const r = Math.hypot(x, z);
  const inner = LIME.R * 0.82;
  const t = sat(r / inner);
  let h = -2.6 + terrace(3.8 * t * t + 0.35 * noise2(x * 0.2, z * 0.2), 0.62, 0.8);
  h = lerp(h, 2.0, smooth(0.75, 0.35, limeSeg(x, z)) * smooth(2.5, 5, r));
  h = lerp(h, 2.4, smooth(inner - 0.8, inner + 0.4, r));
  h = lerp(h, 1.8, smooth(2.8, 1.8, r));
  return lerp(h, 0, smooth(LIME.R * 0.96, LIME.R * 0.999, r));
}
function buildLimeHalf() {
  const face = new THREE.Mesh(faceGeom(limeOutline, limeHeight, 130, 360), makeMaterial({
    name: 'limeFlesh',
    surface: `
      vec3 p = vObj; float r = length(p.xz), a = atan(p.z, p.x);
      float seg = abs(fract(a*${LIME.n.toFixed(1)}/6.2831853 + 0.5) - 0.5)*6.2831853/${LIME.n.toFixed(1)}*r;
      vec3 ves = voronoi2(vec2(a*16.0, r*0.38));
      vec3 col = mix(vec3(0.16,0.42,0.02), vec3(0.55,0.74,0.10), ves.z);
      col = mix(col, vec3(0.75,0.85,0.35), smoothstep(0.12,0.0,ves.y-ves.x)*0.7);
      float pith = max(max(smoothstep(0.8,0.5,seg)*step(2.5,r), smoothstep(${(LIME.R * 0.81).toFixed(1)}, ${(LIME.R * 0.84).toFixed(1)}, r)), smoothstep(2.8,2.0,r));
      col = mix(col, vec3(0.86,0.88,0.62)*(0.85+0.3*vnoise(p*3.0)), pith);
      col = mix(col, vec3(0.04,0.18,0.003), smoothstep(${(LIME.R * 0.925).toFixed(1)}, ${(LIME.R * 0.945).toFixed(1)}, r));
      s.albedo = col; s.rough = 0.35; s.coat = 0.8*(1.0-pith); s.coatRough = 0.08;
      s.N = bumpNormal(s.Ng, vWPos, (1.0-ves.x)*0.12 + vnoise(p*5.0)*0.03, 1.0); s.coatN = s.N;
      s.trans = 0.5*(1.0-pith); s.transColor = col*1.5; s.wrap = 0.3;
    `,
  }));
  const skin = pbr({ color: '#2f7a10', rough: 0.35, coat: 0.6, surface: 'vec3 v = voronoi3(vObj*1.3); s.albedo = mix(vec3(0.025,0.14,0.002), vec3(0.13,0.34,0.004), smoothstep(0.3,0.75,fbm(vObj*0.12))); s.albedo *= 1.0 - 0.3*smoothstep(0.3,0.1,v.x); s.N = bumpNormal(s.Ng, vWPos, smoothstep(0.05,0.45,v.x)*0.17, 1.0); s.coatN = s.N;' });
  const shell = [new THREE.Mesh(skinGeom(limeOutline, LIME.H, { noise: 0.01, seed: 51 }), skin), rimLip(limeOutline, limeHeight, skin)];
  const world = new THREE.Group(), r = rng(919), fx = { updaters: [] };
  const bushes = [], people = [];
  for (let ring = 4.2; ring < LIME.R * 0.8; ring += 1.55) {
    const n = Math.floor((TAU * ring) / 0.8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring;
      const x = Math.cos(a) * ring, z = Math.sin(a) * ring;
      if (limeSeg(x, z) < 1.1) continue;
      bushes.push({ p: V3(x, limeHeight(x, z) + 0.18, z), r: [0, r.range(0, 6), 0], s: r.range(0.36, 0.5), tint: C3(r.pick(['#1c6a14', '#2f8a1e', '#4a9c20'])), ph: r.range(0, 6) });
      if (i % 23 === 5) people.push({ path: [V3(x * 1.04, limeHeight(x * 1.04, z * 1.04) + 0.02, z * 1.04)], speed: 0, phase: i, tint: C3(r.pick(['#e8362a', '#ffffff', '#0a7fd1', '#ffb81c'])), yaw: r.range(0, 6), s: 1 });
    }
  }
  world.add(instanced(crownGeom(777, { leaves: 150, leaf: 0.34, lumps: 4, flat: 0.5 }), leafPropMaterial({ name: 'tea' }), bushes, { attrs: TINT_ATTR }));
  const w = new Walkers(personGeom({ hat: 'cone', basket: true }), peopleMaterial(), people);
  world.add(w.mesh); fx.updaters.push(w);
  const house = new THREE.Mesh(hutGeom(61, { wall: '#f2e2c0', roof: '#c9472a', roofKind: 'gable', stilts: false }), propMaterial({ grain: 7, name: 'teaHouse' }));
  house.position.set(0, 1.8, 0); house.scale.setScalar(1.7); world.add(house);
  return { face, shell, world, fx, R: LIME.R, H: LIME.H, height: limeHeight };
}

function buildSmall(scene, kind, opts) {
  const p = { fig: buildFigHalf, passion: buildPassionHalf, lime: buildLimeHalf }[kind]();
  const f = new SplitFruit(Object.assign({ name: kind, H: p.H, R: p.R, kin: [{ th0: 0.5, om0: 9, opt: { settle: 55 } }, { th0: 0.5, om0: 9, opt: { settle: 55 } }] }, opts));
  attachHalves(scene, f, { shell: p.shell, face: [p.face], world: p.world });
  f.fx = p.fx;
  return f;
}

// another whole fruit sharing all geometry with an existing one (for the bowl)
function cloneFruit(scene, src, opts) {
  const f = new SplitFruit(Object.assign({}, src.opts, opts));
  for (let i = 0; i < 2; i++) {
    for (const c of src.halves[i].children) if (c !== src.faces[i]) f.halves[i].add(cloneWorld(c));
    for (const c of src.faces[i].children) if (c !== src.worlds[i]) f.faces[i].add(cloneWorld(c));
    for (const c of src.worlds[i].children) f.worlds[i].add(cloneWorld(c));
    scene.add(f.halves[i]);
  }
  f.source = src;
  return f;
}
